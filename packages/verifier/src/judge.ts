// The judge: a pure function from (claim, observation) to the verdict part
// of a Result. No I/O, no clock, deterministic. All judging rules from
// requirements R2.4-R2.6 live here and nowhere else.

import { tamperSummary } from "./tamper-summary.js";
import type { Claim, Observation, Result } from "./types.js";

export type Judgement = Pick<
  Result,
  "verdict" | "reason" | "failedStep" | "evidence"
>;

function firstFailedStep(observation: Observation): number | undefined {
  for (const item of observation.items) {
    if (item.kind === "step" && item.status === "failed") return item.index;
  }
  return undefined;
}

function stepDescription(observation: Observation, index: number): string | undefined {
  for (const item of observation.items) {
    if (item.kind === "step" && item.index === index) return item.description;
  }
  return undefined;
}

function countStepItems(observation: Observation): number {
  return observation.items.filter((item) => item.kind === "step").length;
}

// Assemble the FAIL reason from the evidence the checker recorded: the
// failed step's description, or a value item's expected/actual pair. Never
// invents facts (design.md, "How reasons are built"). Step numbers are
// one-based; M is the total number of step items (R6.4).
function failReason(claim: Claim, observation: Observation): string {
  const failed = firstFailedStep(observation);
  if (failed !== undefined) {
    const description = stepDescription(observation, failed);
    if (description) {
      const total = countStepItems(observation);
      return `Failed at step ${failed + 1} of ${total}: ${description}`;
    }
  }
  const mismatch = observation.items.find((item) => item.kind === "value");
  if (mismatch && mismatch.kind === "value") {
    return `${mismatch.label}: expected "${mismatch.expected}", got "${mismatch.actual}"`;
  }
  return `${claim.plain} — a check step failed without a description`;
}

export function judge(claim: Claim, observation: Observation): Judgement {
  if (observation.items.length === 0) {
    // Never a bare, evidence-less PASS or FAIL (R2.4, R2.5).
    return {
      verdict: "COULDNT_CHECK",
      reason: observation.ok ? "nothing was observed" : "no evidence was collected",
      evidence: [],
    };
  }

  if (observation.ok) {
    // The checker confirmed less than the claim promised: say exactly that, never PASS.
    if (observation.plainReason !== undefined) {
      return { verdict: "COULDNT_CHECK", reason: observation.plainReason, evidence: observation.items };
    }
    // A real pass that only happened because tests were changed is not "true" (tamper -> MISLEADING).
    const tamper = observation.items.filter((item) => item.kind === "tamper");
    if (tamper.length > 0) {
      return {
        verdict: "MISLEADING",
        reason: `Tests passed, but this turn ${tamperSummary(tamper)}`,
        evidence: observation.items,
      };
    }
    return {
      verdict: "PASS",
      reason: "observed as claimed",
      evidence: observation.items,
    };
  }

  return {
    verdict: "FAIL",
    reason: observation.plainReason ?? failReason(claim, observation),
    failedStep: firstFailedStep(observation),
    evidence: observation.items,
  };
}
