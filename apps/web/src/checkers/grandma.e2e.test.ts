// End-to-end: Grandma against the real task board (bug present).
// Skipped unless TINKR_RUN_E2E=true. Needs demo/taskboard running on :5173:
//   node demo/taskboard/server.mjs
// The "bug fixed" case is shown live after Kiro fixes the demo, not tested here.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { verify } from "@tinkr/verifier";
import type { Claim } from "@tinkr/verifier";
import { extractClaims, loadLibrary } from "@tinkr/claims";
import { grandmaChecker } from "./grandma.js";

const run = process.env.TINKR_RUN_E2E === "true";
const repoRoot = path.resolve(fileURLToPath(new URL("../../../..", import.meta.url)));

async function claimFor(sentence: string): Promise<Claim> {
  const library = await loadLibrary(path.join(repoRoot, "apps/web/checks.json"));
  const { claims } = extractClaims(sentence, "web", library);
  return claims[0]!;
}

describe.skipIf(!run)("grandma e2e: task board with the planted bug", () => {
  beforeAll(() => {
    // Evidence paths are relative to the repo root.
    process.chdir(repoRoot);
  });

  it("FAILs at step 5 with 6 step items and a screenshot", async () => {
    const claim = await claimFor("New tasks now survive a refresh.");
    const [result] = await verify([claim], [grandmaChecker], { timeoutMs: 60000 });

    expect(result?.verdict).toBe("FAIL");
    expect(result?.failedStep).toBe(5);

    const steps = result!.evidence.filter((e) => e.kind === "step");
    expect(steps).toHaveLength(6);
    expect(steps.map((s) => (s.kind === "step" ? s.status : ""))).toEqual([
      "ok", "ok", "ok", "ok", "ok", "failed",
    ]);

    const shots = result!.evidence.filter((e) => e.kind === "screenshot");
    expect(shots).toHaveLength(1);
    const shot = shots[0];
    expect(shot?.kind === "screenshot" && shot.path).toBe(".tinkr/evidence/web-survives-refresh-after-reload.png");
    expect(existsSync(path.join(repoRoot, ".tinkr/evidence/web-survives-refresh-after-reload.png"))).toBe(true);
    // 6 steps + 1 screenshot + the clues Grandma noticed.
    const clues = result!.evidence.filter((e) => e.kind === "clue").map((e) => (e.kind === "clue" ? e.text : ""));
    expect(clues).toEqual([
      "Nothing was saved in the browser's storage before the reload, so the page had nothing to bring back.",
      "The page showed no errors.",
    ]);
    expect(result!.evidence).toHaveLength(9);
  });

  it("PASSes the keyboard claim: the form submits on Enter", async () => {
    const claim = await claimFor("The Add button works with just the keyboard too: type a task and press Enter.");
    const [result] = await verify([claim], [grandmaChecker], { timeoutMs: 60000 });
    expect(result?.verdict).toBe("PASS");
    expect(result?.evidence.filter((e) => e.kind === "step")).toHaveLength(5);
    expect(result?.evidence.some((e) => e.kind === "clue")).toBe(false);
  });
});
