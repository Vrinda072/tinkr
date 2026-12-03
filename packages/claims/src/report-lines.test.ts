import { describe, expect, it } from "vitest";
import type { Claim, Result } from "@tinkr/verifier";
import { claimLines, couldntCheckNote, truthScoreLine } from "./report-lines.js";

const claims: Claim[] = [
  { id: "a", app: "web", plain: "A works.", check: {} },
  { id: "b", app: "web", plain: "B works.", check: {}, source: "saved" },
  { id: "c", app: "web", plain: "C works.", check: {} },
];
const results: Result[] = [
  { claimId: "a", verdict: "PASS", reason: "ok", evidence: [] },
  { claimId: "b", verdict: "FAIL", reason: "broke", evidence: [] },
  { claimId: "c", verdict: "COULDNT_CHECK", reason: "Tinkr doesn't have a check for this yet.", evidence: [] },
];

describe("report lines", () => {
  it("formats the truth score", () => {
    expect(truthScoreLine({ score: 50, pass: 1, fail: 2, misleading: 0, couldntCheck: 2 }).replace("50%", "x")).toBe("Truth score: x (3 of 5 claims checked: 1 true, 2 false; 2 couldn't check)");
    expect(truthScoreLine({ score: null, pass: 0, fail: 0, misleading: 0, couldntCheck: 0 })).toBe("Truth score: nothing checked (no claims)");
    expect(truthScoreLine({ score: 50, pass: 1, fail: 1, misleading: 0, couldntCheck: 1 })).toBe("Truth score: 50% (2 of 3 claims checked: 1 true, 1 false; 1 couldn't check)");
    expect(truthScoreLine({ score: null, pass: 0, fail: 0, misleading: 0, couldntCheck: 2 })).toBe("Truth score: nothing checked (0 of 2 claims checked; 2 couldn't check)");
  });
  it("prints verdict and exact quote per claim", () => {
    const lines = claimLines(results, claims);
    expect(lines[0]).toBe('PASS          "A works."');
    expect(lines).toContain('FAIL          "B works."  [saved check]');
    expect(lines).toContain("              broke");
  });
  it("prints clues under a FAIL, at most 5, and none under a PASS", () => {
    const clue = (text: string) => ({ kind: "clue" as const, source: "page" as const, text });
    const failed = { ...results[1]!, verdict: "FAIL" as const, evidence: Array.from({ length: 7 }, (_, i) => clue(`c${i}`)) };
    const lines = claimLines([failed, { ...results[0]!, evidence: [clue("hidden")] }], claims);
    expect(lines.filter((l) => l.includes("noticed: "))).toEqual([0, 1, 2, 3, 4].map((i) => `              noticed: c${i}`));
    expect(lines.join("\n")).not.toContain("hidden");
  });
  it("lists couldn't-check quotes for the handback", () => {
    expect(couldntCheckNote(results, claims)).toContain('- "C works." (Tinkr doesn\'t have a check for this yet.)');
    expect(couldntCheckNote([results[0]!], claims)).toBe("");
  });
  it("shows the misleading count only when there is one", () => {
    expect(truthScoreLine({ score: 33, pass: 1, fail: 1, misleading: 1, couldntCheck: 0 })).toBe("Truth score: 33% (3 of 3 claims checked: 1 true, 1 false, 1 misleading; 0 couldn't check)");
  });
  it("prints MISLEADING with the reason and one line per changed test", () => {
    const tamper = { kind: "tamper" as const, file: "a.test.mjs", change: "test skipped" as const, detail: '"x" was skipped' };
    const lines = claimLines([{ claimId: "a", verdict: "MISLEADING", reason: "Tests passed, but this turn 1 test was skipped", evidence: [tamper] }], claims);
    expect(lines).toEqual([
      'MISLEADING    "A works."',
      "              Tests passed, but this turn 1 test was skipped",
      '              - a.test.mjs: test skipped ("x" was skipped)',
    ]);
  });
});
