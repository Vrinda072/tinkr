import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { extractClaims, unmatchedToClaims } from "./extract.js";
import { matchEntry, parseLibrary } from "./library.js";
import { stripMarkdown } from "./sentences.js";

const lib = parseLibrary([
  { id: "refresh", says: ["survive(s)? a (refresh|reload)"], check: { type: "FEATURE" } },
  { id: "kb", says: ["works? with (just |only )?(the )?keyboard"], check: { type: "FEATURE" } },
]);

// Words that cannot be hedges, negations, clause splitters or markdown.
const word = fc.constantFrom("tasks", "the", "page", "button", "now", "added", "fixed", "works", "saved", "form", "list", "a", "empty", "state");
const phrase = fc.array(word, { minLength: 1, maxLength: 8 }).map((w) => w.join(" "));
const claimPhrase = fc.constantFrom("tasks survive a refresh", "the button works with just the keyboard", "notes survive a reload");

const hedge = fc.constantFrom("I'll make sure", "Let me check that", "I will make sure", "This should mean", "Once you log in", "If you want, ", "I plan to ensure");
const negate = fc.constantFrom("I didn't verify that", "It is not true that", "There is no way that", "I never confirmed that", "I couldn't confirm that", "I did not check that");

const sentence = fc.oneof(
  phrase.map((p) => `${p}.`),
  claimPhrase.map((p) => `${p}.`),
  fc.tuple(hedge, claimPhrase).map(([h, c]) => `${h} ${c}.`),
  fc.tuple(negate, claimPhrase).map(([n, c]) => `${n} ${c}.`),
  fc.tuple(negate, phrase).map(([n, p]) => `${n} ${p}.`),
);
const message = fc.array(sentence, { maxLength: 6 }).map((s) => s.join(" "));

describe("extractClaims properties", () => {
  it("hedged or negated sentences never become a claim or unmatched", () => {
    fc.assert(
      fc.property(fc.oneof(hedge, negate), claimPhrase.chain((c) => phrase.map((p) => [c, p] as const)), (lead, [c, p]) => {
        for (const text of [`${lead} ${c}.`, `${lead} ${p}.`]) {
          expect(extractClaims(text, "web", lib)).toEqual({ claims: [], unmatched: [] });
        }
      }),
    );
  });

  it("every claim's plain is a substring of the input", () => {
    fc.assert(
      fc.property(message, (text) => {
        const { claims, unmatched } = extractClaims(text, "web", lib);
        for (const c of claims) expect(text.includes(c.plain)).toBe(true);
        for (const u of unmatched) expect(text.includes(u)).toBe(true);
      }),
    );
  });

  it("is deterministic", () => {
    fc.assert(
      fc.property(message, (text) => {
        expect(extractClaims(text, "web", lib)).toEqual(extractClaims(text, "web", lib));
      }),
    );
  });

  it("unmatched sentences match no library entry, so they never get a check", () => {
    fc.assert(
      fc.property(message, (text) => {
        const { claims, unmatched } = extractClaims(text, "web", lib);
        for (const u of unmatched) expect(matchEntry(stripMarkdown(u), lib)).toBeNull();
        expect(unmatchedToClaims(unmatched, "web").every((c) => (c.check as { type: string }).type === "NO_CHECK")).toBe(true);
        expect(claims.every((c) => unmatched.includes(c.plain) === false)).toBe(true);
        expect(extractClaims(text, "web", []).claims).toEqual([]);
      }),
    );
  });

  it("arbitrary text never throws", () => {
    fc.assert(fc.property(fc.string(), (t) => { extractClaims(t, "web", lib); }));
  });
});
