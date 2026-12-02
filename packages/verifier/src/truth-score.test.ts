import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { truthScore } from "./truth-score.js";
import type { Verdict } from "./types.js";

const r = (...vs: Verdict[]) => vs.map((verdict) => ({ verdict }));

describe("truthScore", () => {
  it("is null when nothing could be checked", () => {
    expect(truthScore([])).toEqual({ score: null, pass: 0, fail: 0, misleading: 0, couldntCheck: 0 });
    expect(truthScore(r("COULDNT_CHECK", "COULDNT_CHECK")).score).toBeNull();
  });
  it("excludes couldn't-check from the score", () => {
    expect(truthScore(r("PASS", "FAIL", "COULDNT_CHECK"))).toEqual({ score: 50, pass: 1, fail: 1, misleading: 0, couldntCheck: 1 });
  });
  it("rounds", () => {
    expect(truthScore(r("PASS", "PASS", "FAIL")).score).toBe(67);
    expect(truthScore(r("PASS", "FAIL", "FAIL")).score).toBe(33);
  });
  it("property: score is within 0..100 and counts add up", () => {
    const verdict = fc.constantFrom<Verdict>("PASS", "FAIL", "COULDNT_CHECK");
    fc.assert(
      fc.property(fc.array(verdict), (vs) => {
        const t = truthScore(r(...vs));
        expect(t.pass + t.fail + t.couldntCheck).toBe(vs.length);
        if (t.pass + t.fail === 0) expect(t.score).toBeNull();
        else expect(t.score).toBeGreaterThanOrEqual(0), expect(t.score).toBeLessThanOrEqual(100);
      }),
    );
  });
});
