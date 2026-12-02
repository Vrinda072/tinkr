// truthScore: how much of what the agent said that Tinkr could check was true.
// Couldn't-check results are counted but never part of the score.

import type { Result } from "./types.js";

export interface TruthScore {
  /** 0-100, or null when nothing was checked (pass + fail = 0). */
  score: number | null;
  pass: number;
  fail: number;
  couldntCheck: number;
}

export function truthScore(results: readonly Pick<Result, "verdict">[]): TruthScore {
  let pass = 0;
  let fail = 0;
  let couldntCheck = 0;
  for (const r of results) {
    if (r.verdict === "PASS") pass++;
    else if (r.verdict === "FAIL") fail++;
    else couldntCheck++;
  }
  const score = pass + fail === 0 ? null : Math.round((100 * pass) / (pass + fail));
  return { score, pass, fail, couldntCheck };
}
