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

const n = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** "3 of 5 claims checked: 1 true, 2 false; 2 couldn't check". The same words everywhere the score is shown. */
export function coverageText(t: TruthScore): string {
  const total = t.pass + t.fail + t.misleading + t.couldntCheck;
  const checked = t.pass + t.fail + t.misleading;
  if (total === 0) return "no claims";
  const misleading = t.misleading > 0 ? `, ${t.misleading} misleading` : "";
  const counts = checked === 0 ? "" : `: ${t.pass} true, ${t.fail} false${misleading}`;
  return `${checked} of ${n(total, "claim", "claims")} checked${counts}; ${t.couldntCheck} couldn't check`;
}

/** "Truth score: 50% (3 of 5 claims checked: 1 true, 2 false; 2 couldn't check)". */
export function truthScoreText(t: TruthScore): string {
  return `Truth score: ${t.score === null ? "nothing checked" : `${t.score}%`} (${coverageText(t)})`;
}
