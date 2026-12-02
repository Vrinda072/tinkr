// verify.properties.test.ts — fast-check property tests (task 1.6)
// Properties R4.1 – R4.5 from requirements.md.

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { verify } from "./verify.js";
import type { Checker, Claim, EvidenceItem, Observation } from "./types.js";

// --- Arbitraries ---

const arbApp = fc.constantFrom<"web" | "bot">("web", "bot");

// Valid claim with guaranteed non-empty id and plain
const arbClaim = fc.record<Claim>({
  id: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => s.trim().length > 0),
  app: arbApp,
  plain: fc.string({ minLength: 1, maxLength: 100 }).filter((s) => s.trim().length > 0),
  check: fc.constant({ type: "FEATURE" }),
});

const arbStepOk = (index: number): fc.Arbitrary<EvidenceItem> =>
  fc.record<EvidenceItem>({
    kind: fc.constant("step"),
    index: fc.constant(index),
    description: fc.string(),
    status: fc.constant("ok"),
  }) as fc.Arbitrary<EvidenceItem>;

const arbStepFailed = (index: number): fc.Arbitrary<EvidenceItem> =>
  fc.record<EvidenceItem>({
    kind: fc.constant("step"),
    index: fc.constant(index),
    description: fc.string(),
    status: fc.constant("failed"),
  }) as fc.Arbitrary<EvidenceItem>;

// At least one item that could be a step
const arbNonEmptyItems = fc
  .integer({ min: 1, max: 4 })
  .chain((n) =>
    fc.array(
      fc.oneof(
        arbStepOk(0),
        arbStepFailed(0),
        fc.record({ kind: fc.constant("log" as const), text: fc.string() }),
      ),
      { minLength: n, maxLength: n },
    ),
  );

function makePassChecker(obs: Observation): Checker {
  return {
    kind: "pass",
    canCheck: () => true,
    observe: () => Promise.resolve(obs),
  };
}

function makeThrowChecker(errorMsg: string): Checker {
  return {
    kind: "throw",
    canCheck: () => true,
    observe: () => Promise.reject(new Error(errorMsg)),
  };
}

function makeSyncThrowChecker(errorMsg: string): Checker {
  return {
    kind: "sync-throw",
    canCheck: () => true,
    observe: (): Promise<Observation> => {
      throw new Error(errorMsg);
    },
  };
}

function noMatchChecker(): Checker {
  return {
    kind: "no-match",
    canCheck: () => false,
    observe: () => Promise.reject(new Error("should not be called")),
  };
}

// --- Properties ---

describe("P1 — no PASS without an observation", () => {
  it("all results are COULDNT_CHECK when no checker matches", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(arbClaim, { minLength: 1, maxLength: 5 }), async (claims) => {
        const results = await verify(claims, [noMatchChecker()]);
        for (const r of results) {
          expect(r.verdict).toBe("COULDNT_CHECK");
        }
      }),
    );
  });
});

describe("P2 — every FAIL has evidence", () => {
  it("FAIL results always have at least one evidence item", async () => {
    await fc.assert(
      fc.asyncProperty(arbClaim, arbNonEmptyItems, async (claim, items) => {
        const obs: Observation = { claimId: claim.id, ok: false, items };
        const results = await verify([claim], [makePassChecker(obs)]);
        for (const r of results) {
          if (r.verdict === "FAIL") {
            expect(r.evidence.length).toBeGreaterThanOrEqual(1);
          }
        }
      }),
    );
  });
});

describe("P3 — throwing checker yields COULDNT_CHECK", () => {
  it("checker that always rejects never produces PASS or FAIL", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(arbClaim, { minLength: 1, maxLength: 3 }),
        fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0),
        async (claims, errorMsg) => {
          const results = await verify(claims, [makeThrowChecker(errorMsg)]);
          for (const r of results) {
            expect(r.verdict).toBe("COULDNT_CHECK");
          }
        },
      ),
    );
  });

  // Regression: Bug 1 — sync throw must also become COULDNT_CHECK, never leak a rejection
  it("checker that throws synchronously never produces PASS or FAIL", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(arbClaim, { minLength: 1, maxLength: 3 }),
        fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0),
        async (claims, errorMsg) => {
          const results = await verify(claims, [makeSyncThrowChecker(errorMsg)]);
          for (const r of results) {
            expect(r.verdict).toBe("COULDNT_CHECK");
          }
        },
      ),
    );
  });
});

describe("P4 — order independence", () => {
  it("shuffling claims does not change individual results", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc
          .uniqueArray(arbClaim, { minLength: 2, maxLength: 5, selector: (c) => c.id })
          .map((cs) => cs.slice(0, Math.min(cs.length, 5))),
        async (claims) => {
          if (claims.length < 2) return;
          const shuffled = [...claims].reverse(); // deterministic shuffle for property test
          const passObs = (c: Claim): Observation => ({
            claimId: c.id,
            ok: true,
            items: [{ kind: "step", index: 0, description: "ok", status: "ok" }],
          });
          const checker: Checker = {
            kind: "id-aware",
            canCheck: () => true,
            observe: (c) => Promise.resolve(passObs(c)),
          };
          const r1 = await verify(claims, [checker]);
          const r2 = await verify(shuffled, [checker]);
          const toMap = (rs: typeof r1) => new Map(rs.map((r) => [r.claimId, r.verdict]));
          expect(toMap(r1)).toEqual(toMap(r2));
        },
      ),
    );
  });
});

describe("P5 — every PASS has evidence", () => {
  it("PASS results always have at least one evidence item", async () => {
    await fc.assert(
      fc.asyncProperty(arbClaim, arbNonEmptyItems, async (claim, items) => {
        const obs: Observation = { claimId: claim.id, ok: true, items };
        const results = await verify([claim], [makePassChecker(obs)]);
        for (const r of results) {
          if (r.verdict === "PASS") {
            expect(r.evidence.length).toBeGreaterThanOrEqual(1);
          }
        }
      }),
    );
  });

  it("ok=true with empty items yields COULDNT_CHECK, never PASS", async () => {
    await fc.assert(
      fc.asyncProperty(arbClaim, async (claim) => {
        const obs: Observation = { claimId: claim.id, ok: true, items: [] };
        const results = await verify([claim], [makePassChecker(obs)]);
        for (const r of results) {
          expect(r.verdict).not.toBe("PASS");
          expect(r.verdict).toBe("COULDNT_CHECK");
        }
      }),
    );
  });
});

// --- Clues never change a verdict ---

describe("clue evidence", () => {
  const arbClue = fc.record({
    kind: fc.constant("clue" as const),
    source: fc.constantFrom("console" as const, "network" as const, "storage" as const, "page" as const),
    text: fc.string({ minLength: 1, maxLength: 80 }),
  });

  it("adding clues never changes the verdict, reason or failed step", async () => {
    const { judge } = await import("./judge.js");
    fc.assert(
      fc.property(arbClaim, arbNonEmptyItems, fc.boolean(), fc.array(arbClue, { maxLength: 8 }), (claim, items, ok, clues) => {
        const plain = judge(claim, { claimId: claim.id, ok, items });
        const withClues = judge(claim, { claimId: claim.id, ok, items: [...items, ...clues] });
        expect(withClues.verdict).toBe(plain.verdict);
        expect(withClues.reason).toBe(plain.reason);
        expect(withClues.failedStep).toBe(plain.failedStep);
      }),
    );
  });

  it("a clue on an ok observation is still PASS", async () => {
    const { judge } = await import("./judge.js");
    fc.assert(
      fc.property(arbClaim, arbClue, (claim, clue) => {
        const step: EvidenceItem = { kind: "step", index: 0, description: "x", status: "ok" };
        expect(judge(claim, { claimId: claim.id, ok: true, items: [step, clue] }).verdict).toBe("PASS");
      }),
    );
  });
});
