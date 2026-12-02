// extractClaims(): the agent's words -> claims (matched to a library check) and
// unmatched sentences (look like a completion claim, but Tinkr has no check for them).

import type { App, Claim } from "@tinkr/verifier";
import { isAssertive } from "./assertive.js";
import { clauses } from "./clauses.js";
import { matchEntry } from "./library.js";
import type { Library } from "./library.js";
import { sentences } from "./sentences.js";
import { hasAppSubject } from "./subject.js";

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
  return DONE_VERB.test(clean) && !POINTS_AT_CODE.test(clean) && hasAppSubject(clean);
}

// "I refreshed the About page": the work in the first person, in the past tense.
const I_DID = /^(?:(?:done|ok|okay|all set)[!,.]?\s+)?(?:i|we)(?:'ve| have)?\s+(?:just\s+|also\s+|now\s+)?(?:[a-z]{2,}ed|made|built|ran|wrote|sent|kept|rebuilt|rewrote|reran|wired)\b/i;

/** One clause that states something about the work: assertive, about the app, not about a file. */
function isWorkStatement(clean: string): boolean {
  if (!isAssertive(clean) || POINTS_AT_CODE.test(clean) || !hasAppSubject(clean)) return false;
  return looksLikeCompletionClaim(clean) || I_DID.test(clean);
}

/** "Save button" -> "save-button": the part of a claim id that tells two claims from one entry apart. */
function slug(name: string | undefined): string {
  const s = (name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24).replace(/-+$/, "");
  return s ? `-${s}` : "";
}

/** A built-in entry may only claim a sentence about the app; the project's own entries are trusted. */
const acceptFor = (clean: string) => (entry: { builtin?: boolean }): boolean => entry.builtin !== true || hasAppSubject(clean);

export function extractClaims(text: string, app: App, library: Library): Extracted {
  const claims: Claim[] = [];
  const unmatched: string[] = [];
  const used = new Map<string, number>();

  const add = (plain: string, hit: NonNullable<ReturnType<typeof matchEntry>>): void => {
    const base = `${app}-${hit.entry.id}${slug(hit.groups.name)}`;
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    claims.push({ id: n === 1 ? base : `${base}-${n}`, app, plain, check: hit.check, source: "agent" });
  };

  for (const s of sentences(text)) {
    if (!isAssertive(s.clean)) continue;
    // "I added a Save button and the Settings page works", "I added a toggle and refreshed the About page":
    // each part is its own claim, so a check's verdict only ever covers the clause it matched.
    const parts = clauses(s.clean);
    if (parts.length > 1) {
      const hits = parts.map((p) => matchEntry(p, library, acceptFor(p)));
      const work = parts.map((p) => isWorkStatement(p));
      if (hits.some(Boolean) || work.every(Boolean)) {
        parts.forEach((p, i) => {
          const hit = hits[i];
          if (hit) add(p, hit);
          else if (work[i]) unmatched.push(p);
        });
        continue;
      }
    }
    const hit = matchEntry(s.clean, library, acceptFor(s.clean));
    if (hit) add(s.text, hit);
    else if (looksLikeCompletionClaim(s.clean)) unmatched.push(s.text);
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
