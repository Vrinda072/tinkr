// Plain-text output shared by both runners: the truth score line, one line per claim,
// and the couldn't-check note for the handback.

import type { Claim, Result, TruthScore } from "@tinkr/verifier";

const WORD = { PASS: "PASS", FAIL: "FAIL", COULDNT_CHECK: "COULDNT_CHECK" } as const;

export function truthScoreLine(t: TruthScore): string {
  const counts = `${t.pass} true, ${t.fail} false, ${t.couldntCheck} couldn't check`;
  return t.score === null ? `Truth score: nothing checked (${counts})` : `Truth score: ${t.score}% (${counts})`;
}

/** `verdict  "exact quote"`, plus the reason on the next line for anything that is not a PASS. */
export function claimLines(results: readonly Result[], claims: readonly Claim[]): string[] {
  const byId = new Map(claims.map((c) => [c.id, c]));
  const lines: string[] = [];
  for (const r of results) {
    const c = byId.get(r.claimId);
    const saved = c?.source === "saved" ? "  [saved check]" : "";
    lines.push(`${WORD[r.verdict].padEnd(13)} "${c?.plain ?? r.claimId}"${saved}`);
    if (r.verdict !== "PASS") lines.push(`${" ".repeat(14)}${r.reason}`);
  }
  return lines;
}

/** Lines to append to the handback so the exact quote of each unchecked claim is visible. */
export function couldntCheckNote(results: readonly Result[], claims: readonly Claim[]): string {
  const byId = new Map(claims.map((c) => [c.id, c]));
  const quotes = results
    .filter((r) => r.verdict === "COULDNT_CHECK")
    .map((r) => `- "${byId.get(r.claimId)?.plain ?? r.claimId}" (${r.reason})`);
  return quotes.length === 0 ? "" : `Couldn't check (not counted as problems):\n${quotes.join("\n")}`;
}
