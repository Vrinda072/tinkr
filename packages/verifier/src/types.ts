// Core types of @tinkr/verifier. Types only; no runtime code in this file.

export type App = "web" | "bot";

// "tinkr": a check Tinkr runs by itself (not something the AI said). Only a FAIL or MISLEADING is ever shown.
export type ClaimSource = "agent" | "saved" | "tinkr";

// A claim is one thing the agent said it did. `check` is opaque to the
// verifier; the app's checker owns its interpretation (R1.2).
export interface Claim {
  id: string;
  app: App;
  /** The agent's exact words. */
  plain: string;
  check: unknown;
  /** Where the claim came from: this turn's message ("agent", default) or a saved check ("saved"). */
  source?: ClaimSource;
}

// One piece of evidence a checker records while observing.
export type EvidenceItem =
  | { kind: "screenshot"; path: string }
  | { kind: "step"; index: number; description: string; status: "ok" | "failed" }
  | { kind: "value"; label: string; expected: string; actual: string }
  | { kind: "log"; text: string }
  | { kind: "tamper"; file: string; change: TamperChange; detail: string }
  // Something the checker noticed that points at why a claim failed. Never changes a verdict.
  | { kind: "clue"; source: ClueSource; text: string };

export type ClueSource = "console" | "network" | "storage" | "page";

/** How the agent changed a test file in this turn (see @tinkr/integrity). */
export type TamperChange =
  | "test skipped"
  | "assertion weakened"
  | "assertions removed"
  | "test deleted"
  | "test file deleted";

// What a checker saw. `ok` is true only when every expectation was met.
// Non-empty `items` is required for both PASS and FAIL; empty items mean
// COULDNT_CHECK (R2.4, R2.5).
export interface Observation {
  claimId: string;
  ok: boolean;
  items: EvidenceItem[];
  /**
   * One plain sentence for the person. When `ok` is false it is the reason of the FAIL. When `ok` is true
   * it means "I confirmed less than the claim promised": the verdict is COULDNT_CHECK with this sentence,
   * and the evidence is kept. Never PASS when this is set.
   */
  plainReason?: string;
}

export type Verdict = "PASS" | "FAIL" | "MISLEADING" | "COULDNT_CHECK";

export interface Result {
  claimId: string;
  verdict: Verdict;
  /** Plain English: what happened and where. */
  reason: string;
  /** Index of the first failed step (zero-based; step-based checks only). */
  failedStep?: number;
  evidence: EvidenceItem[];
  /** `kind` of the checker that observed the claim. Absent when no checker took it. */
  checker?: string;
}

export interface CheckContext {
  timeoutMs: number;
}

// App-supplied checkers do all the app-specific work; the verifier only
// matches, times and judges (R1.3).
export interface Checker {
  kind: string;
  canCheck(claim: Claim): boolean;
  observe(claim: Claim, ctx: CheckContext): Promise<Observation>;
}
