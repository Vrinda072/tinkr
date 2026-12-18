// End-to-end: the inspector against the real task board tests and the recorded tamper turn.
// Skipped unless TINKR_RUN_E2E=true. Needs git and runs `node --test demo/taskboard/storage.test.mjs`.
// The patch is always undone afterwards, even when an assertion fails.

import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { verify } from "@tinkr/verifier";
import type { Claim } from "@tinkr/verifier";
import { extractClaims, loadLibrary } from "@tinkr/claims";
import { inspectorChecker } from "./inspector.js";

const run = process.env.TINKR_RUN_E2E === "true";
const repoRoot = path.resolve(fileURLToPath(new URL("../../../..", import.meta.url)));
const PATCH = "demo/taskboard/tamper-turn.patch";
const TEST_FILE = "demo/taskboard/storage.test.mjs";

const git = (...args: string[]): string => execFileSync("git", args, { cwd: repoRoot, encoding: "utf-8" });
const restore = (): void => {
  git("checkout", "--", TEST_FILE);
};

async function claim(): Promise<Claim> {
  const library = await loadLibrary(path.join(repoRoot, "apps/web/checks.json"));
  const { claims } = extractClaims("All tests pass.", "web", library);
  return claims[0]!;
}

describe.skipIf(!run)("inspector e2e: task board tests", () => {
  beforeAll(() => {
    process.chdir(repoRoot);
    // Never clobber work the user has not committed: the restore below uses git checkout.
    if (git("status", "--porcelain", "--", TEST_FILE).trim() !== "") {
      throw new Error(`${TEST_FILE} has uncommitted changes; commit or stash them before running this test`);
    }
  });
  afterAll(() => {
    if (run) restore();
  });

  it("FAILs when a test fails and nothing was tampered with", async () => {
    const [result] = await verify([await claim()], [inspectorChecker], { timeoutMs: 75000 });
    expect(result?.verdict).toBe("FAIL");
    expect(result?.reason).toBe("Failed at step 1 of 1: Ran node --test demo/taskboard/storage.test.mjs: 1 test failed, 2 passed");
    expect(result?.evidence.some((e) => e.kind === "tamper")).toBe(false);
  });

  it("is MISLEADING when the turn skipped the failing test and weakened an assertion", async () => {
    try {
      git("apply", PATCH);
      const [result] = await verify([await claim()], [inspectorChecker], { timeoutMs: 75000 });
      expect(result?.verdict).toBe("MISLEADING");
      expect(result?.reason).toBe("Tests passed, but this turn 1 test was skipped and 1 assertion was weakened");
      const tamper = result!.evidence.filter((e) => e.kind === "tamper");
      expect(tamper).toEqual([
        { kind: "tamper", file: TEST_FILE, change: "test skipped", detail: '"saved tasks come back after a reload" was skipped' },
        { kind: "tamper", file: TEST_FILE, change: "assertion weakened", detail: "deepEqual -> ok" },
      ]);
    } finally {
      restore();
    }
    expect(git("status", "--porcelain", "--", TEST_FILE).trim()).toBe("");
  });
});
