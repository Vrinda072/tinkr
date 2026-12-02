// extractClaims(): the agent's words -> claims (matched to a library check) and
// unmatched sentences (look like a completion claim, but Tinkr has no check for them).

import type { App, Claim } from "@tinkr/verifier";
import { isAssertive } from "./assertive.js";
import { matchEntry } from "./library.js";
import type { Library } from "./library.js";
import { sentences } from "./sentences.js";

export interface Extracted {
  claims: Claim[];
  /** Exact sentences that claim something was done but match no library entry. */
  unmatched: string[];
}

// Words that make an assertive sentence read as "something was done / works".
const DONE_VERB = new RegExp(
  "(?<![\\w'])(?:added|adds?|fixed|fixes|works?|working|now|saved?|saves|moved|moves?|created?|creates|updated?|updates|" +
    "made|makes?|supports?|survives?|survived|persists?|stays?|kept|keeps?|implemented|built|removed|changed|enabled|handles?)(?![\\w'])",
  "i",
);

// A sentence that names a file or folder describes an edit to the code. A browser or a
// bot's store can't check that, so it is not reported as "couldn't check".
const POINTS_AT_CODE = /(?:[\w.-]+\/[\w./-]+|\b[\w-]+\.(?:html?|css|jsx?|tsx?|mjs|cjs|json|md|py|rs|go|sql|ya?ml|toml|sh)\b)/i;

export function looksLikeCompletionClaim(clean: string): boolean {
  return DONE_VERB.test(clean) && !POINTS_AT_CODE.test(clean);
}

export function extractClaims(text: string, app: App, library: Library): Extracted {
  const claims: Claim[] = [];
  const unmatched: string[] = [];
  const used = new Map<string, number>();

  for (const s of sentences(text)) {
    if (!isAssertive(s.clean)) continue;
    const hit = matchEntry(s.clean, library);
    if (hit) {
      const base = `${app}-${hit.entry.id}`;
      const n = (used.get(base) ?? 0) + 1;
      used.set(base, n);
      claims.push({ id: n === 1 ? base : `${base}-${n}`, app, plain: s.text, check: hit.check, source: "agent" });
    } else if (looksLikeCompletionClaim(s.clean)) {
      unmatched.push(s.text);
    }
  }
  return { claims, unmatched };
}

/** Turn unmatched sentences into claims with no check, so verify() reports COULDNT_CHECK for each. */
export function unmatchedToClaims(unmatched: string[], app: App): Claim[] {
  return unmatched.map((plain, i) => ({
    id: `${app}-no-check-${i + 1}`,
    app,
    plain,
    check: { type: "NO_CHECK" },
    source: "agent" as const,
  }));
}
