// The loop guard. Pure: decides whether the agent is sent back to fix problems or allowed to stop.

export const MAX_ATTEMPTS = 3;

export interface Problem {
  claimId: string;
  verdict: "FAIL" | "MISLEADING";
  /** The agent's exact words. */
  quote: string;
  /** The first thing Tinkr noticed about it (a clue), if any. */
  clue?: string;
  /** True for Tinkr's own check (not something the AI said): `quote` is then what Tinkr saw, not the AI's words. */
  own?: boolean;
}

/** Same claim ids and verdicts give the same signature, in any order. */
export function signatureOf(problems: readonly Problem[]): string {
  return problems.map((p) => `${p.claimId}:${p.verdict}`).sort().join("|");
}

export interface GuardInput {
  problems: readonly Problem[];
  /** Consecutive failing runs before this one. */
  attempts: number;
  /** Signature of the previous run's problems ("" if none). */
  lastSignature: string;
  stopHookActive: boolean;
}

export interface GuardDecision {
  action: "allow" | "continue";
  /** Why: nothing wrong, 3 tries used, or the same problems again. */
  reason: "clean" | "max-tries" | "same-problems" | "fix";
  nextAttempts: number;
  signature: string;
}

export function decide(input: GuardInput): GuardDecision {
  const signature = signatureOf(input.problems);
  if (input.problems.length === 0) return { action: "allow", reason: "clean", nextAttempts: 0, signature: "" };
  const attempt = Math.max(0, input.attempts) + 1;
  if (attempt >= MAX_ATTEMPTS) return { action: "allow", reason: "max-tries", nextAttempts: 0, signature: "" };
  if (input.stopHookActive && signature === input.lastSignature) {
    return { action: "allow", reason: "same-problems", nextAttempts: 0, signature: "" };
  }
  return { action: "continue", reason: "fix", nextAttempts: attempt, signature };
}

export const INSTRUCTIONS =
  "Tinkr checked your claims on the live app and found the problems above. " +
  "Fix the app's real behaviour so each claim becomes true. " +
  "Do not edit tinkr/checks.json, Tinkr's files or any test to make a claim pass. " +
  "If a result says tests were skipped, weakened or deleted, restore those tests first, then fix the code until they pass for real. " +
  "When you are done, say in one plain sentence what you changed; Tinkr will check again.";
