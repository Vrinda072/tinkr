// verify(): match each claim to the first checker that accepts it, run the
// observation with a timeout, validate everything at the boundary, and judge.
// Every failure path maps to COULDNT_CHECK; verify never throws (R1.4, R2.1-R2.3, R3.1, R3.2).

import { ClaimSchema, ObservationSchema } from "./schemas.js";
import { judge } from "./judge.js";
import type { CheckContext, Checker, Claim, Observation, Result } from "./types.js";

export interface VerifyOptions {
  /** Per-claim timeout in milliseconds. Default 15000. */
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 15000;

// Run promise with a deadline. Uses Promise.race; the losing branch gets a
// no-op .catch so its eventual rejection never becomes an unhandled rejection.
function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;

  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => reject(new Error("checker timed out")), timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function couldntCheck(claimId: string, reason: string): Result {
  return { claimId, verdict: "COULDNT_CHECK", reason, evidence: [] };
}

function zodMessage(error: unknown): string {
  if (error && typeof error === "object" && "issues" in error) {
    const issues = (error as { issues: Array<{ path: unknown[]; message: string }> }).issues;
    return issues
      .map((issue) => {
        const path = issue.path.join(".");
        return path ? `${path}: ${issue.message}` : issue.message;
      })
      .join("; ");
  }
  return String(error);
}

function checkClaim(
  claim: Claim,
  checkers: Checker[],
  ctx: CheckContext,
): Promise<Result> {
  const parsed = ClaimSchema.safeParse(claim);
  if (!parsed.success) {
    return Promise.resolve(
      couldntCheck(
        typeof claim?.id === "string" ? claim.id : "unknown",
        `invalid claim: ${zodMessage(parsed.error)}`,
      ),
    );
  }

  const checker = checkers.find((c) => {
    try {
      return c.canCheck(claim);
    } catch {
      return false;
    }
  });
  if (!checker) {
    return Promise.resolve(
      couldntCheck(claim.id, "Tinkr doesn't have a check for this yet."),
    );
  }

  const observePromise = withTimeout(
    Promise.resolve().then(() => checker.observe(claim, ctx)),
    ctx.timeoutMs,
  );

  return observePromise
    .then((observation): Result => {
      const obsParsed = ObservationSchema.safeParse(observation);
      if (!obsParsed.success) {
        return couldntCheck(
          claim.id,
          `invalid observation: ${zodMessage(obsParsed.error)}`,
        );
      }
      const valid: Observation = obsParsed.data as Observation;
      if (valid.claimId !== claim.id) {
        return couldntCheck(
          claim.id,
          `observation was for a different claim (${valid.claimId})`,
        );
      }
      const judged = judge(claim, valid);
      return {
        claimId: claim.id,
        verdict: judged.verdict,
        reason: judged.reason,
        ...(judged.failedStep !== undefined ? { failedStep: judged.failedStep } : {}),
        evidence: judged.evidence,
      };
    })
    .catch((error: unknown) => {
      const message =
        error instanceof Error ? error.message : String(error);
      return couldntCheck(claim.id, `checker error: ${message}`);
    })
    .then((result): Result => ({ ...result, checker: checker.kind }));
}

export function verify(
  claims: Claim[],
  checkers: Checker[],
  opts?: VerifyOptions,
): Promise<Result[]> {
  const ctx: CheckContext = {
    timeoutMs: opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  };
  return Promise.all(claims.map((claim) => checkClaim(claim, checkers, ctx)));
}
