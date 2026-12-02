// judge.test.ts — unit tests covering every row of the verdict taxonomy table
// from design.md (task 1.4). The judge is a pure function; no I/O needed.

import { describe, expect, it } from "vitest";
import { judge } from "./judge.js";
import type { Claim, EvidenceItem, Observation } from "./types.js";

const baseClaim: Claim = {
  id: "web-1",
  app: "web",
  plain: "Sign-up works.",
  check: { type: "FEATURE" },
};

function stepOk(index: number): EvidenceItem {
  return { kind: "step", index, description: `Step ${index}`, status: "ok" };
}

function stepFailed(index: number): EvidenceItem {
  return { kind: "step", index, description: `Failed step ${index}`, status: "failed" };
}

function obs(ok: boolean, items: EvidenceItem[]): Observation {
  return { claimId: "web-1", ok, items };
}

describe("judge", () => {
  // ok=true, non-empty items → PASS
  it("returns PASS when ok=true and items are present", () => {
    const result = judge(baseClaim, obs(true, [stepOk(0)]));
    expect(result.verdict).toBe("PASS");
    expect(result.evidence.length).toBeGreaterThanOrEqual(1);
  });

  // ok=true, empty items → COULDNT_CHECK ("nothing was observed")  R2.4 / R4.5
  it("returns COULDNT_CHECK when ok=true but items are empty", () => {
    const result = judge(baseClaim, obs(true, []));
    expect(result.verdict).toBe("COULDNT_CHECK");
    expect(result.reason).toMatch(/nothing was observed/i);
  });

  // ok=false, non-empty items → FAIL
  it("returns FAIL when ok=false and items are present", () => {
    const result = judge(baseClaim, obs(false, [stepFailed(0)]));
    expect(result.verdict).toBe("FAIL");
    expect(result.evidence.length).toBeGreaterThanOrEqual(1);
    expect(result.reason.length).toBeGreaterThan(0);
  });

  // ok=false, empty items → COULDNT_CHECK ("no evidence was collected")  R2.5
  it("returns COULDNT_CHECK when ok=false and items are empty", () => {
    const result = judge(baseClaim, obs(false, []));
    expect(result.verdict).toBe("COULDNT_CHECK");
    expect(result.reason).toMatch(/no evidence/i);
  });

  // failedStep is set to index of first "step" item with status "failed"  R2.5
  it("sets failedStep to the index of the first failed step", () => {
    const items: EvidenceItem[] = [stepOk(0), stepOk(1), stepFailed(2), stepFailed(3)];
    const result = judge(baseClaim, obs(false, items));
    expect(result.failedStep).toBe(2);
  });

  it("does not set failedStep when there are no failed step items", () => {
    const items: EvidenceItem[] = [stepOk(0), { kind: "log", text: "something" }];
    const result = judge(baseClaim, obs(false, items));
    expect(result.failedStep).toBeUndefined();
  });

  // FAIL reason from value item when no step failure exists
  it("builds reason from value item when no failed step", () => {
    const items: EvidenceItem[] = [
      { kind: "value", label: "day", expected: "Friday", actual: "Wednesday" },
    ];
    const result = judge(baseClaim, obs(false, items));
    expect(result.verdict).toBe("FAIL");
    expect(result.reason).toContain("Friday");
    expect(result.reason).toContain("Wednesday");
  });

  // FAIL reason from step description
  it("builds reason from the failed step description", () => {
    const items: EvidenceItem[] = [
      stepOk(0),
      { kind: "step", index: 1, description: "Expect Buy milk visible", status: "failed" },
    ];
    const result = judge(baseClaim, obs(false, items));
    expect(result.verdict).toBe("FAIL");
    expect(result.reason).toContain("Expect Buy milk visible");
  });

  // PASS carries all evidence items through
  it("passes all evidence items through on PASS", () => {
    const items: EvidenceItem[] = [stepOk(0), stepOk(1), { kind: "screenshot", path: "a.png" }];
    const result = judge(baseClaim, obs(true, items));
    expect(result.verdict).toBe("PASS");
    expect(result.evidence).toHaveLength(3);
  });

  // FAIL carries all evidence items through
  it("passes all evidence items through on FAIL", () => {
    const items: EvidenceItem[] = [
      stepOk(0),
      stepFailed(1),
      { kind: "screenshot", path: "b.png" },
    ];
    const result = judge(baseClaim, obs(false, items));
    expect(result.verdict).toBe("FAIL");
    expect(result.evidence).toHaveLength(3);
  });

  // Fallback reason when no description or value item
  it("produces a non-empty reason even with only a screenshot item", () => {
    const items: EvidenceItem[] = [{ kind: "screenshot", path: "c.png" }];
    const result = judge(baseClaim, obs(false, items));
    expect(result.verdict).toBe("FAIL");
    expect(result.reason.length).toBeGreaterThan(0);
  });
});

describe("judge: plainReason (zero-setup)", () => {
  it("ok with a plainReason is COULDNT_CHECK with that sentence and keeps the evidence", () => {
    const items = [stepOk(0)];
    const r = judge(baseClaim, { claimId: "web-1", ok: true, items, plainReason: "I can't tell if it saves." });
    expect(r.verdict).toBe("COULDNT_CHECK");
    expect(r.reason).toBe("I can't tell if it saves.");
    expect(r.evidence).toEqual(items);
  });

  it("not ok with a plainReason is a FAIL that uses the sentence", () => {
    const r = judge(baseClaim, { claimId: "web-1", ok: false, items: [stepFailed(0)], plainReason: "I couldn't find it." });
    expect(r.verdict).toBe("FAIL");
    expect(r.reason).toBe("I couldn't find it.");
    expect(r.failedStep).toBe(0);
  });

  it("never PASSes when a plainReason is set", () => {
    for (const items of [[stepOk(0)], [] as EvidenceItem[]]) {
      expect(judge(baseClaim, { claimId: "web-1", ok: true, items, plainReason: "x" }).verdict).not.toBe("PASS");
    }
  });
});
