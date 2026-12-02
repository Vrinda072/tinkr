// truthScore: how much of what the agent said that Tinkr could check was true.
// Misleading counts as not true. Couldn't-check results are counted but never part of the score.

import type { Result } from "./types.js";

export interface TruthScore {
  /** 0-100 = pass / (pass + fail + misleading), or null when that sum is 0. */
  score: number | null;
  pass: number;
  fail: number;
  misleading: number;
  couldntCheck: number;
}

export function truthScore(results: readonly Pick<Result, "verdict">[]): TruthScore {
  let pass = 0;
  let fail = 0;
  let misleading = 0;
  let couldntCheck = 0;
  for (const r of results) {
    if (r.verdict === "PASS") pass++;
    else if (r.verdict === "FAIL") fail++;
    else if (r.verdict === "MISLEADING") misleading++;
    else couldntCheck++;
  }
  const score = pass + fail + misleading === 0 ? null : Math.round((100 * pass) / (pass + fail + misleading));
  return { score, pass, fail, misleading, couldntCheck };
}
