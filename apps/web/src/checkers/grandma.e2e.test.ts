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
import { grandmaChecker } from "./grandma.js";

const run = process.env.TINKR_RUN_E2E === "true";
const repoRoot = path.resolve(fileURLToPath(new URL("../../../..", import.meta.url)));

const webClaim: Claim = {
  id: "web-1",
  app: "web",
  plain: "New tasks survive a refresh.",
  check: {
    type: "FEATURE",
    steps: [
      { do: "goto", path: "/" },
      { do: "fill", target: "New task", value: "Buy milk" },
      { do: "click", target: "Add" },
      { do: "expect_text", text: "Buy milk" },
      { do: "reload" },
      { do: "expect_text", text: "Buy milk" },
    ],
  },
};

describe.skipIf(!run)("grandma e2e: task board with the planted bug", () => {
  beforeAll(() => {
    // Evidence paths are relative to the repo root.
    process.chdir(repoRoot);
  });

  it("FAILs at step 5 with 6 step items and a screenshot", async () => {
    const [result] = await verify([webClaim], [grandmaChecker], { timeoutMs: 60000 });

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
    expect(shot?.kind === "screenshot" && shot.path).toBe(".tinkr/evidence/web-1-after-reload.png");
    expect(existsSync(path.join(repoRoot, ".tinkr/evidence/web-1-after-reload.png"))).toBe(true);
    expect(result!.evidence).toHaveLength(7);
  });
});
