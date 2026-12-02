// Words for the Thief's generic bot checks (ACTION_DONE, VALUE_MATCHES). Built only from the checker's own
// reason and evidence; anything else returns null and map.ts falls back to its usual lines.

import type { EvidenceItem, ResultEntry } from "@tinkr/verifier";

export interface BotWords { voice: string; bubble: string }

const PEEK = "I peeked at what your assistant really did.";
const toolOf = (e: ResultEntry): string | null => {
  for (const i of e.evidence) {
    const m = i.kind === "log" ? /^tool call: (\S+?)\(/.exec(i.text) : null;
    if (m) return m[1]!;
  }
  return null;
};
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
type Value = Extract<EvidenceItem, { kind: "value" }>;

export function botWords(e: ResultEntry): BotWords | null {
  if (e.verdict === "COULDNT_CHECK") return null;
  const tool = toolOf(e);

  if (e.checker === "action-done") {
    if (e.verdict === "PASS") return tool ? { voice: `${PEEK} It called ${tool} and it worked.`, bubble: `It really called ${tool}.` } : null;
    if (e.verdict !== "FAIL") return null;
    const why = /, but (.+)$/.exec(e.reason)?.[1];
    if (!why) return null;
    return {
      voice: `${PEEK} ${cap(why)}`,
      bubble: /^it never called/.test(why) ? "It never called anything for this." : tool ? `${tool} failed.` : "The call failed.",
    };
  }

  if (e.checker === "value-matches") {
    const values = e.evidence.filter((i): i is Value => i.kind === "value");
    if (e.verdict === "PASS") {
      const said = values.map((v) => v.expected).join(" and ");
      return said ? { voice: `I peeked at the call${tool ? ` to ${tool}` : ""} and it used the same value: ${said}.`, bubble: "The call used the same value." } : null;
    }
    const v = values[0];
    if (e.verdict !== "FAIL" || !v) return null;
    return { voice: `${PEEK} ${e.reason}`, bubble: `Said ${v.expected}, saved ${v.actual}.` };
  }
  return null;
}
