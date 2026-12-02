// Turns the assistant's last message into generic claims, using what its log shows.
//   ACTION_DONE    "I sent the email": was there a call that does it, and did it work?
//   VALUE_MATCHES  "... to Friday at 3pm": does the call carry the same day and time?
// Each sentence is split into clauses first, so every clause is judged alone. The claims carry the facts they
// need (the matching calls), so the checkers are pure. Saved checks never hold these: a log changes every turn.

import { clauses, isAssertive, sentences } from "@tinkr/claims";
import type { Claim } from "@tinkr/verifier";
import type { Transcript } from "../log/index.js";
import { VALUE_ACTIONS } from "./actions.js";
import { compareValue } from "./found.js";
import { matchCalls } from "./match.js";
import { parseAction } from "./parse.js";
import { summarize } from "./summary.js";
import type { CallSummary } from "./summary.js";
import { valuesIn } from "./values.js";

export const GENERIC_TYPES = ["ACTION_DONE", "VALUE_MATCHES"];
export const isGenericClaim = (c: Claim): boolean => GENERIC_TYPES.includes((c.check as { type?: unknown } | null)?.type as string);

export interface ActionCheck {
  type: "ACTION_DONE";
  phrase: string;
  what: string;
  third: string;
  full: CallSummary[];
  verbOnly: CallSummary[];
  opaque: string[];
  /** Every tool the log shows, in order, without repeats. */
  tools: string[];
  calls: number;
}

export interface ValueCheck {
  type: "VALUE_MATCHES";
  phrase: string;
  call: CallSummary;
  /** What the action check would have said (the call that did it); kept as a step so the evidence is not lost. */
  action?: string;
  values: { text: string; kind: string; result: "equal" | "different" | "absent"; actual?: string }[];
}

const FAILED = (c: { ok: boolean | null }): boolean => c.ok === false;

export interface Built {
  claims: Claim[];
  /** The sentences that gave at least one claim, exactly as written. */
  covered: string[];
}

export function buildGenericClaims(
  text: string,
  transcript: Transcript,
  /** True for a sentence something else (the bot's own checks) already takes. */
  taken: (clean: string, exact: string) => boolean = () => false,
): Built {
  const claims: Claim[] = [];
  const covered: string[] = [];
  const tools = [...new Set(transcript.calls.map((c) => c.tool))];
  let n = 0;
  for (const s of sentences(text)) {
    if (!isAssertive(s.clean) || taken(s.clean, s.text)) continue;
    const parts = clauses(s.clean);
    const before = claims.length;
    for (const part of parts) {
      const parsed = parseAction(part);
      if (!parsed) continue;
      n += 1;
      const plain = parts.length === 1 ? s.text : part;
      const m = matchCalls(parsed, transcript.calls);
      const check: ActionCheck = {
        type: "ACTION_DONE", phrase: parsed.phrase, what: parsed.what, third: parsed.action.third,
        full: m.full.map(summarize), verbOnly: m.verbOnly.map(summarize), opaque: [...new Set(m.opaque.map((c) => c.tool))],
        tools, calls: transcript.calls.length,
      };
      claims.push({ id: `bot-action-done-${n}`, app: "bot", plain, check, source: "agent" });

      // Values are only worth checking on a call that really ran: otherwise the action claim already says what is wrong.
      const ran = m.full.filter((c) => !FAILED(c));
      const stated = valuesIn(part);
      if (ran.length === 0 || stated.length === 0) continue;
      const call = ran[ran.length - 1]!;
      const values = stated.map((v) => ({ text: v.text, kind: v.kind, ...compareValue(v, call) }));
      if (values.every((v) => v.result === "absent") && !VALUE_ACTIONS.has(parsed.action.name)) continue;
      // One claim, one verdict: the value decides, and the action check's evidence rides along as a step.
      claims.pop();
      const vcheck: ValueCheck = { type: "VALUE_MATCHES", phrase: parsed.phrase, call: summarize(call), action: `Your assistant ${parsed.phrase}: it called ${call.tool}`, values };
      claims.push({ id: `bot-value-matches-${n}`, app: "bot", plain, check: vcheck, source: "agent" });
    }
    if (claims.length > before) covered.push(s.text);
  }
  return { claims, covered };
}
