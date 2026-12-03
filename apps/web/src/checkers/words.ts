// Plain words for the built-in checks. Pure: no browser, no I/O. What a claim promises, which names are
// never pressed, and the sentences Tinkr says about them.

export const KINDS = ["button", "link", "page", "tab", "toggle", "switch", "field", "input", "menu", "form", "checkbox", "dropdown"] as const;
export type Kind = (typeof KINDS)[number];

export function normalizeKind(raw: string): Kind | null {
  const k = raw.toLowerCase().replace(/[\s-]+/g, "");
  return (KINDS as readonly string[]).includes(k) ? (k as Kind) : null;
}

export const aKind = (kind: Kind): string => `${/^[aeiou]/.test(kind) ? "an" : "a"} ${kind}`;

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const kebab = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const LEADING_WORDS = new Set(["new", "nice", "small", "big", "simple", "quick", "working", "clickable", "clean", "handy", "fancy", "broken", "old", "buggy", "little"]);

/** Names to look for, best first: the name as written, then without a leading describing word. */
export function nameCandidates(name: string): string[] {
  const full = name.replace(/[.,!?:;]+$/, "").replace(/\s+/g, " ").trim();
  const words = full.split(" ");
  const out = [full];
  if (words.length > 1 && LEADING_WORDS.has(words[0]!.toLowerCase())) out.push(words.slice(1).join(" "));
  return out.filter((n) => n.length > 0);
}

// ---- safety: never press these -----------------------------------------------------------------

const RISKY = new RegExp(
  "(?<![a-z])(?:" +
    "delet(?:e|es|ed|ing)|remov(?:e|es|ed|ing)|eras(?:e|es|ed|ing)|clear(?:s|ed|ing)?|reset(?:s|ting)?|drop(?:s|ped|ping)?|destroy(?:s|ed|ing)?|" +
    "pay(?:s|ing|ment|ments)?|buy(?:s|ing)?|purchas(?:e|es|ed|ing)|check[\\s_-]?out|orders?|ordering|subscri(?:be|bes|bed|bing|ption)|donat(?:e|es|ion|ions)|" +
    "send(?:s|ing)?|submit(?:s|ted|ting)?|publish(?:es|ed|ing)?|post(?:s|ed|ing)?|" +
    "sign[\\s_-]?out|log[\\s_-]?out|deactivat(?:e|es|ed|ing)|close[\\s_-]?(?:my[\\s_-]?)?account|unsubscribe" +
    ")(?![a-z])",
  "i",
);

/** True when a name (or a link address) suggests something that can't be undone, costs money or changes an account. */
export function isRiskyName(text: string): boolean {
  return RISKY.test(text);
}

/** Kinds Tinkr never presses: a form would be submitted. */
export const NEVER_PRESS_KINDS: readonly Kind[] = ["form"];

// ---- what a claim promises ---------------------------------------------------------------------

import { outcomeOf } from "./outcome.js";
import type { Outcome } from "./outcome.js";

export type Promise3 = "exists" | "works" | "result" | "outcome";

const RESULT = new RegExp(
  "(?<![a-z])(?:" +
    "sav(?:e|es|ed|ing)|send(?:s|ing)?|sent|sync(?:s|ed|ing)?|remember(?:s|ed|ing)?|e-?mail(?:s|ed|ing)?|export(?:s|ed|ing)?|import(?:s|ed|ing)?|" +
    "clear(?:s|ed|ing)?|empt(?:y|ies|ied)|download(?:s|ed|ing)?|upload(?:s|ed|ing)?|delet(?:e|es|ed|ing)|remov(?:e|es|ed|ing)|stor(?:e|es|ed|ing)|persist(?:s|ed)?|keep(?:s|ing)?|kept|" +
    "record(?:s|ed|ing)?|submit(?:s|ted|ting)?|publish(?:es|ed)?|post(?:s|ed)?|charg(?:e|es|ed)|pay(?:s)?|updat(?:e|es|ed|ing)|" +
    "(?:log|sign)s? (?:you|them|users?) (?:in|out)|" +
    "creat(?:e|es|ed|ing) (?:an? |the |your )?(?:account|user|order|task|note|file|record|entry|item|post)|" +
    "add(?:s|ed)? (?:an? |the |your )?(?:task|note|item|entry|record|row|user|file)" +
    ")(?![a-z])",
  "i",
);

// More than "it is there": a condition, a limit or a purpose the check cannot confirm. Never a PASS.
const EXTRA = /(?<![a-z])(?:that|which|lets?|allows?|enables?|so that|when(?:ever)?|if|only|always|never|validates?|requires?|rejects?|accepts?|prevents?|blocks?|limits?|filters?|sorts?|searches|highlights?|disables?)(?![a-z])/i;
const EXTRA_PHRASE = /(?<![a-z])(?:lets?|allows?|enables?|validates?|requires?|rejects?|accepts?|prevents?|blocks?|limits?|filters?|sorts?|searches|highlights?|disables?)(?![a-z])/i;

const WORKS = /(?<![a-z])(?:work(?:s|ed|ing)?|open(?:s|ed|ing)?|navigat\w*|tak(?:es|ing) (?:you|users?|me)|go(?:es)? to|leads? to|click(?:s|ed|ing)?|respond\w*|fixed|fixes|toggl\w*|switch(?:es)? (?:on|off|between)|expand\w*|collaps\w*|clos(?:es|ing)|loads?|loading)(?![a-z])/i;

/** The name and kind words are removed first, so the "Save" in "the Save button" is not a promise to save. */
export function withoutThing(plain: string, name: string): string {
  const n = escapeRe(name);
  return plain
    .replace(new RegExp(`(?<![\\w])["“]?${n}["”]?\\s+(?:${KINDS.join("|")}|drop-?down)\\b`, "ig"), " ")
    .replace(new RegExp(`(?:called|named|labell?ed|titled)\\s+["“]?${n}["”]?(?![\\w])`, "ig"), " ");
}

export function classifyClaim(plain: string, name: string): Promise3 {
  const rest = withoutThing(plain, name);
  const bare = rest.replace(/["\u201c][^"\u201d]*["\u201d]/g, " "); // quoted text is what should show, not a promise to save
  if (RESULT.test(bare) || EXTRA.test(bare)) return "result";
  if (outcomeOf(rest)) return "outcome";
  if (WORKS.test(rest)) return "works";
  return "exists";
}

/** "saves your notes": the part of the claim from the first result verb on, or null. */
export function promisedPart(plain: string, name: string, kind: string): string | null {
  const phrase = new RegExp(`${escapeRe(name)}["“”'‘’]?\\s*(?:${escapeRe(kind)})`, "i").exec(plain);
  const rest = phrase ? plain.slice(phrase.index + phrase[0].length) : withoutThing(plain, name);
  const m = RESULT.exec(rest) ?? EXTRA_PHRASE.exec(rest);
  if (!m) return null;
  const text = rest.slice(m.index).replace(/[\s.!?]+$/, "").replace(/\s+(?:too|now|properly|correctly|as well|again)$/i, "").trim();
  return text || null;
}

/** The promised result of an outcome claim, or null. */
export function outcomeFor(plain: string, name: string): Outcome | null {
  return outcomeOf(withoutThing(plain, name));
}

const LOCATION = /(?<![a-z])(?:on|in|at|inside|within)\s+(?:the\s+|your\s+)?([\w-]+(?:\s[\w-]+)?)\s+(?:page|screen|view)\b/i;
const HOME = new Set(["home", "main", "landing", "index", "front", "start"]);

/** "on the Settings page" -> "settings", else null. */
export function claimedPage(plain: string, name: string): string | null {
  const m = LOCATION.exec(withoutThing(plain, name));
  return m ? kebab(m[1]!) : null;
}

/** True when the claimed page matches the path the thing was found on. */
export function locationOk(claimed: string, foundOn: string): boolean {
  if (HOME.has(claimed.split("-")[0]!)) return foundOn === "/";
  return foundOn.toLowerCase().includes(claimed) || claimed.split("-").every((w) => foundOn.toLowerCase().includes(w));
}

// ---- sentences ---------------------------------------------------------------------------------

export const thing = (name: string, kind: Kind): string => `${name} ${kind}`;

/** "I looked through 12 pages of your app and couldn't find a button called “Export”." */
export const notFoundReason = (name: string, kind: Kind, pages = 1): string =>
  `I looked through ${pages} ${pages === 1 ? "page" : "pages"} of your app and couldn't find ${aKind(kind)} called \u201c${name}\u201d.`;

export const notPressedReason = (name: string, kind: Kind): string =>
  `I found the ${thing(name, kind)} but didn't press it, so I can't say what it does.`;

export const cantTellReason = (name: string, kind: Kind, promised: string | null): string =>
  `I found the ${thing(name, kind)} and clicking it didn't break anything, but I can't tell if it ${promised ?? "does everything your AI said"}.`;

export const nothingChangedReason = (name: string, kind: Kind): string =>
  `I found the ${thing(name, kind)} and pressed it, but nothing visibly changed, so I can't tell if it works.`;

export const hiddenReason = (name: string, kind: Kind): string =>
  `I found ${aKind(kind)} called "${name}" in your page, but it isn't showing on the pages I could reach, so I couldn't try it.`;

export const outcomeMissedReason = (name: string, kind: Kind, missing: string): string =>
  `I found the ${thing(name, kind)} and pressed it, but I didn't see ${missing}. Tinkr can't confirm this part; add a check in tinkr/checks.json if it matters.`;

export const wrongPageReason = (name: string, kind: Kind, foundOn: string, claimed: string): string =>
  `I found the ${thing(name, kind)} on ${foundOn === "/" ? "your home page" : foundOn}, but your AI said it is on the ${claimed.replace(/-/g, " ")} page. Tinkr can't confirm that part; add a check in tinkr/checks.json if it matters.`;
