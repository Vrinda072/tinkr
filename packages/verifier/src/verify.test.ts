// verify.test.ts — unit tests for verify() (task 1.5)
// Covers: no checker, throwing checker, timeout, invalid claim,
// invalid observation, and order-independence spot check.

import { describe, expect, it, vi } from "vitest";
import { verify } from "./verify.js";
import type { Checker, Claim, Observation } from "./types.js";

function makeClaim(id: string, app: "web" | "bot" = "web"): Claim {
  return { id, app, plain: `Claim ${id}`, check: { type: "FEATURE" } };
}

function makeObs(claimId: string, ok: boolean): Observation {
  return {
    claimId,
    ok,
    items: [{ kind: "step", index: 0, description: "Step 0", status: ok ? "ok" : "failed" }],
  };
}

function alwaysPassChecker(kind = "pass"): Checker {
  return {
    kind,
    canCheck: () => true,
    observe: (claim) => Promise.resolve(makeObs(claim.id, true)),
  };
}

describe("verify()", () => {
  // R2.1 — no matching checker
  it("returns COULDNT_CHECK when no checker matches", async () => {
    const claim = makeClaim("x");
    const checker: Checker = {
      kind: "none",
      canCheck: () => false,
      observe: () => Promise.reject(new Error("should not be called")),
    };
    const [result] = await verify([claim], [checker]);
    expect(result?.verdict).toBe("COULDNT_CHECK");
    expect(result?.reason).toBe("Tinkr doesn't have a check for this yet.");
  });

  // R2.2 — checker throws
  it("returns COULDNT_CHECK when checker throws, reason includes error message", async () => {
    const claim = makeClaim("x");
    const checker: Checker = {
      kind: "boom",
      canCheck: () => true,
      observe: () => Promise.reject(new Error("boom")),
    };
    const [result] = await verify([claim], [checker]);
    expect(result?.verdict).toBe("COULDNT_CHECK");
    expect(result?.reason).toContain("boom");
  });

  // R2.3 — checker times out
  it("returns COULDNT_CHECK when checker times out", async () => {
    const claim = makeClaim("x");
    const checker: Checker = {
      kind: "slow",
      canCheck: () => true,
      observe: () => new Promise<Observation>(() => undefined), // never resolves
    };
    const [result] = await verify([claim], [checker], { timeoutMs: 50 });
    expect(result?.verdict).toBe("COULDNT_CHECK");
    expect(result?.reason).toMatch(/timed out/i);
  });

  // R3.1 — invalid claim input
  it("returns COULDNT_CHECK for invalid claim, still runs valid claims", async () => {
    const invalid = { id: "", app: "web", plain: "hi", check: {} } as Claim; // empty id
    const valid = makeClaim("good");
    const results = await verify([invalid, valid], [alwaysPassChecker()]);
    const invalidResult = results.find((r) => r.claimId === "" || r.verdict === "COULDNT_CHECK");
    const validResult = results.find((r) => r.claimId === "good");
    expect(invalidResult?.verdict).toBe("COULDNT_CHECK");
    expect(invalidResult?.reason).toMatch(/invalid claim/i);
    expect(validResult?.verdict).toBe("PASS");
  });

  // R3.2 — checker returns invalid observation
  it("returns COULDNT_CHECK when observation is invalid", async () => {
    const claim = makeClaim("x");
    const checker: Checker = {
      kind: "bad-obs",
      canCheck: () => true,
      observe: () =>
        Promise.resolve({ claimId: "x", ok: "yes", items: [] } as unknown as Observation),
    };
    const [result] = await verify([claim], [checker]);
    expect(result?.verdict).toBe("COULDNT_CHECK");
    expect(result?.reason).toMatch(/invalid observation/i);
  });

  // Happy path PASS
  it("returns PASS for a valid observation with ok=true and items", async () => {
    const claim = makeClaim("x");
    const [result] = await verify([claim], [alwaysPassChecker()]);
    expect(result?.verdict).toBe("PASS");
    expect(result?.evidence.length).toBeGreaterThan(0);
  });

  // Happy path FAIL
  it("returns FAIL for a valid observation with ok=false and items", async () => {
    const claim = makeClaim("x");
    const checker: Checker = {
      kind: "fail",
      canCheck: () => true,
      observe: (c) => Promise.resolve(makeObs(c.id, false)),
    };
    const [result] = await verify([claim], [checker]);
    expect(result?.verdict).toBe("FAIL");
    expect(result?.evidence.length).toBeGreaterThan(0);
  });

  // Regression: Bug 1 — synchronously throwing observe() must become COULDNT_CHECK, not reject verify()
  it("returns COULDNT_CHECK when checker observe() throws synchronously", async () => {
    const claim = makeClaim("x");
    const checker: Checker = {
      kind: "sync-boom",
      canCheck: () => true,
      observe: () => {
        throw new Error("boom");
      },
    };
    const [result] = await verify([claim], [checker]);
    expect(result?.verdict).toBe("COULDNT_CHECK");
    expect(result?.reason).toContain("boom");
  });

  // Regression: Bug 2 — zodMessage must include field names, not "[object Object]"
  it("includes field names in reason when claim fails Zod validation", async () => {
    // A claim missing required `app` and `plain` fields
    const invalid = { id: "x", check: {} } as unknown as Claim;
    const [result] = await verify([invalid], [alwaysPassChecker()]);
    expect(result?.verdict).toBe("COULDNT_CHECK");
    // Should contain the field name, not "[object Object]"
    expect(result?.reason).not.toContain("[object Object]");
    expect(result?.reason).toMatch(/app|plain/i);
  });

  // Regression: Bug 3 — checker returning wrong claimId must become COULDNT_CHECK
  it("returns COULDNT_CHECK when observation claimId does not match claim id", async () => {
    const claim = makeClaim("a");
    const checker: Checker = {
      kind: "wrong-id",
      canCheck: () => true,
      observe: () =>
        Promise.resolve(makeObs("OTHER", true)), // wrong claimId
    };
    const [result] = await verify([claim], [checker]);
    expect(result?.verdict).toBe("COULDNT_CHECK");
    expect(result?.reason).toMatch(/different claim/i);
    expect(result?.reason).toContain("OTHER");
  });

  // Order independence spot check (R4.4)
  it("produces the same per-id results regardless of claim order", async () => {
    const claims = [makeClaim("a"), makeClaim("b"), makeClaim("c")];
    const reversed = [...claims].reverse();
    const checker: Checker = {
      kind: "mixed",
      canCheck: () => true,
      observe: (c) =>
        Promise.resolve(
          makeObs(c.id, c.id === "b" ? false : true),
        ),
    };
    const r1 = await verify(claims, [checker]);
    const r2 = await verify(reversed, [checker]);
    const mapResult = (arr: typeof r1) =>
      new Map(arr.map((r) => [r.claimId, r.verdict]));
    expect(mapResult(r1)).toEqual(mapResult(r2));
  });

  // First checker wins (checkers in registration order)
  it("uses the first checker that matches, skips later ones", async () => {
    const claim = makeClaim("x");
    const first = vi.fn(() => Promise.resolve(makeObs("x", true)));
    const second = vi.fn(() => Promise.resolve(makeObs("x", false)));
    const checkers: Checker[] = [
      { kind: "first", canCheck: () => true, observe: first },
      { kind: "second", canCheck: () => true, observe: second },
    ];
    await verify([claim], checkers);
    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });
});

describe("verify() records which checker took the claim", () => {
  it("sets `checker` when a checker observed, also when it threw, and leaves it off when none matched", async () => {
    const throwing: Checker = { kind: "boom", canCheck: (c) => c.id === "t", observe: () => Promise.reject(new Error("x")) };
    const [ok, threw, none] = await verify([makeClaim("a"), makeClaim("t"), makeClaim("n")], [throwing, { ...alwaysPassChecker("pass"), canCheck: (c) => c.id === "a" }]);
    expect(ok?.checker).toBe("pass");
    expect(threw).toMatchObject({ verdict: "COULDNT_CHECK", checker: "boom" });
    expect(none?.verdict).toBe("COULDNT_CHECK");
    expect(none).not.toHaveProperty("checker");
  });
});
