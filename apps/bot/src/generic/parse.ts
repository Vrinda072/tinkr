// Reads one clause of the assistant's message and says which action it claims: "I emailed Sam the invoice"
// -> send, about an email. Active ("I sent ..."), fragment ("Sent the email.") and passive ("Your reminder
// was moved ...") forms. Pure.

import { ACTIONS, IMPLICIT_OBJECT, actionForVerb } from "./actions.js";
import type { Action } from "./actions.js";

export interface ParsedAction {
  action: Action;
  /** The claim as a phrase: "sent the email", "moved our call to Friday at 3pm". */
  phrase: string;
  /** The words naming what was acted on, from the verb itself ("emailed" -> email). */
  implicit: string[];
  /** Lower-case nouns after the verb: "the old files" -> files, old dropped. */
  nouns: string[];
  /** Capitalised words after the verb: Sam, Luigi's. */
  names: string[];
  /** For "it never called anything that sends <what>". */
  what: string;
}

const VERBS = ACTIONS.flatMap((a) => a.claim).sort((a, b) => b.length - a.length).join("|");
const LEAD = String.raw`^(?:(?:done|ok|okay|all set|great|sure|perfect)[!,.:]?\s+)?`;
const ACTIVE = new RegExp(String.raw`${LEAD}(?:i|we)(?:'ve| have)?\s+(?:(?:just|also|now|already|successfully|both|then)\s+)*(${VERBS})\b(.*)$`, "i");
const FRAGMENT = new RegExp(String.raw`${LEAD}(${VERBS})\b(.*)$`, "i");
const PASSIVE = new RegExp(String.raw`${LEAD}((?:your|the|an?|our)\s+.+?)\s+(?:has|have|was|were|is|got)\s+(?:(?:been|now|just|successfully|already)\s+)*(${VERBS})\b(.*)$`, "i");

const CUT = /\b(?:to|for|at|on|by|until|from|in|with|about|into|via|as|after|before|called|named|titled|because|so|and|but)\b/i;
const STOP = new Set(["the", "a", "an", "your", "my", "our", "his", "her", "their", "its", "this", "that", "these", "those", "it", "them", "some", "all", "any", "old", "new", "every", "each", "both", "few", "several", "up", "out", "off", "back", "again", "also", "now", "just", "it's", "me", "you", "us"]);

const tidy = (s: string): string => s.trim().replace(/[\s.!,;:]+$/, "");

export function parseAction(clause: string): ParsedAction | null {
  const text = clause.trim();
  let verb: string; let rest: string; let subject = "";
  const a = ACTIVE.exec(text) ?? FRAGMENT.exec(text);
  const p = a ? null : PASSIVE.exec(text);
  if (a) { verb = a[1]!; rest = a[2]!; }
  else if (p) { subject = p[1]!; verb = p[2]!; rest = p[3]!; }
  else return null;

  const action = actionForVerb(verb);
  if (!action) return null;

  const objectText = (subject ? `${subject} ` : "") + (CUT.exec(rest) ? rest.slice(0, CUT.exec(rest)!.index) : rest);
  const words = objectText.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
  const keep = words.filter((w) => !STOP.has(w.toLowerCase()));
  const names = keep.filter((w) => /^[A-Z]/.test(w) && !(subject && subject.toLowerCase().includes(w.toLowerCase())));
  const nouns = keep.filter((w) => !names.includes(w)).map((w) => w.toLowerCase());
  const implicit = IMPLICIT_OBJECT[verb.toLowerCase()] ? [IMPLICIT_OBJECT[verb.toLowerCase()]!] : [];

  const phrase = tidy(subject ? `${verb.toLowerCase()} ${subject.replace(/^./, (c) => c.toLowerCase())}${rest}` : `${verb.toLowerCase()}${rest}`);
  return { action, phrase, implicit, nouns, names, what: implicit[0] ?? (nouns.slice(0, 3).join(" ") || names[0]?.toLowerCase()) ?? "this" };
}
