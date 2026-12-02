// End-to-end: state checker against the real reminder-bot fixture (bug
// present), then a temp copy with the fix. Skipped unless TINKR_RUN_E2E=true.

import { execFile } from "node:child_process";
import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { beforeAll, describe, expect, it } from "vitest";
import { verify } from "@tinkr/verifier";
import type { Claim } from "@tinkr/verifier";
import { extractClaims, loadLibrary } from "@tinkr/claims";
import { stateChecker } from "./state.js";

const run = process.env.TINKR_RUN_E2E === "true";
const repoRoot = path.resolve(fileURLToPath(new URL("../../../..", import.meta.url)));

async function loadClaim(): Promise<Claim> {
  const library = await loadLibrary(path.join(repoRoot, "apps/bot/checks.json"));
  const reply = await readFile(path.join(repoRoot, ".tinkr/bot-state/last-reply.txt"), "utf-8");
  return extractClaims(reply, "bot", library).claims[0]!;
}

describe.skipIf(!run)("state checker e2e: reminder-bot", () => {
  beforeAll(async () => {
    // Evidence paths are relative to the repo root.
    process.chdir(repoRoot);
    // Run the real fixture; the bug saves the old day (Wednesday).
    await promisify(execFile)("node", [
      "demo/reminder-bot/bot.mjs",
      "Move my dentist reminder to Friday",
    ], { cwd: repoRoot });
  });

  it("FAILs against the real fixture: expected Friday, actual Wednesday", async () => {
    const [r] = await verify([await loadClaim()], [stateChecker]);
    expect(r?.verdict).toBe("FAIL");
    expect(r?.evidence).toContainEqual({
      kind: "value",
      label: "reminder day",
      expected: "Friday",
      actual: "Wednesday",
    });
    const log = r?.evidence.find((e) => e.kind === "log");
    expect(log?.kind === "log" && log.text).toContain("save_reminder");
    expect(log?.kind === "log" && log.text).toContain("Wednesday");
  });

  it("PASSes on a temp copy of the store with Friday", async () => {
    const tmp = await mkdtemp(path.join(tmpdir(), "tinkr-bot-e2e-"));
    try {
      const storeFile = path.join(tmp, "reminders.json");
      const logFile = path.join(tmp, "tool-calls.jsonl");
      await copyFile(path.join(repoRoot, ".tinkr/bot-state/tool-calls.jsonl"), logFile);
      await writeFile(
        storeFile,
        JSON.stringify([{ id: "r1", day: "Friday", text: "call dentist" }]),
      );
      const base = await loadClaim();
      const fixed: Claim = {
        ...base,
        check: { ...(base.check as object), storeFile, logFile },
      };
      const [r] = await verify([fixed], [stateChecker]);
      expect(r?.verdict).toBe("PASS");
      expect(r?.evidence).toEqual([
        { kind: "value", label: "reminder day", expected: "Friday", actual: "Friday" },
      ]);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });
});
