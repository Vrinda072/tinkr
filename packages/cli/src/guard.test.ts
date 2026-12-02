import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decide, signatureOf } from "./guard.js";
import type { Problem } from "./guard.js";

const p = (claimId: string, verdict: Problem["verdict"] = "FAIL"): Problem => ({ claimId, verdict, quote: claimId });

describe("signatureOf", () => {
  it("ignores order and quotes, but not verdicts", () => {
    expect(signatureOf([p("a"), p("b")])).toBe(signatureOf([p("b"), p("a")]));
    expect(signatureOf([p("a", "FAIL")])).not.toBe(signatureOf([p("a", "MISLEADING")]));
  });
});

describe("decide", () => {
  const base = { attempts: 0, lastSignature: "", stopHookActive: false };
  it("allows silently when there are no problems and resets", () => {
    expect(decide({ ...base, attempts: 2, problems: [] })).toEqual({ action: "allow", reason: "clean", nextAttempts: 0, signature: "" });
  });
  it("continues on the 1st and 2nd failing run, allows on the 3rd", () => {
    const one = decide({ ...base, problems: [p("a")] });
    expect(one).toMatchObject({ action: "continue", nextAttempts: 1 });
    const two = decide({ ...base, attempts: 1, problems: [p("a")] });
    expect(two).toMatchObject({ action: "continue", nextAttempts: 2 });
    expect(decide({ ...base, attempts: 2, problems: [p("a")] })).toMatchObject({ action: "allow", reason: "max-tries", nextAttempts: 0 });
  });
  it("allows when stop_hook_active and the problems are the same as last time", () => {
    const sig = signatureOf([p("a")]);
    expect(decide({ ...base, attempts: 1, stopHookActive: true, lastSignature: sig, problems: [p("a")] })).toMatchObject({ action: "allow", reason: "same-problems" });
  });
  it("continues when stop_hook_active but the problems differ, or when not active", () => {
    const sig = signatureOf([p("a")]);
    expect(decide({ ...base, attempts: 1, stopHookActive: true, lastSignature: sig, problems: [p("b")] }).action).toBe("continue");
    expect(decide({ ...base, attempts: 1, stopHookActive: false, lastSignature: sig, problems: [p("a")] }).action).toBe("continue");
  });
  it("treats a negative attempts count as 0", () => {
    expect(decide({ ...base, attempts: -5, problems: [p("a")] }).nextAttempts).toBe(1);
  });
  it("property: never more than 2 continues in a row, and no problems always allows", () => {
    fc.assert(fc.property(fc.array(fc.array(fc.constantFrom("a", "b", "c"), { maxLength: 3 }), { maxLength: 30 }), (runs) => {
      let attempts = 0, last = "", streak = 0;
      for (const ids of runs) {
        const problems = [...new Set(ids)].map((i) => p(i));
        const d = decide({ problems, attempts, lastSignature: last, stopHookActive: false });
        if (problems.length === 0) expect(d.action).toBe("allow");
        attempts = d.nextAttempts;
        last = d.signature;
        streak = d.action === "continue" ? streak + 1 : 0;
        expect(streak).toBeLessThanOrEqual(2);
      }
    }));
  });
});
