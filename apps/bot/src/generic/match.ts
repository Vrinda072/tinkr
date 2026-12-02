// Which tool calls could be the thing the assistant says it did? A call matches when its tool name does the
// action (send_email -> send) and what it was called with mentions the object ("the email", "our call" ->
// event). Pure.

import { acceptedWords, isOpaqueTool, nameWords, stem } from "./actions.js";
import { leaves } from "./found.js";
import type { ParsedAction } from "./parse.js";
import type { ToolCall } from "../log/types.js";

export interface Matches {
  /** Do the action and mention the object. */
  full: ToolCall[];
  /** Do the action, but nothing in them mentions the object. */
  verbOnly: ToolCall[];
  /** Calls whose name says nothing (run_command, bash ...): they could have done anything. */
  opaque: ToolCall[];
}

function haystack(call: ToolCall): Set<string> {
  const words = new Set(nameWords(call.tool).map(stem));
  for (const l of leaves(call.args)) {
    for (const w of nameWords(l.key)) words.add(stem(w));
    for (const w of l.text.toLowerCase().match(/[a-z][a-z-]+/g) ?? []) words.add(stem(w));
  }
  return words;
}

export function matchCalls(parsed: ParsedAction, calls: readonly ToolCall[]): Matches {
  const out: Matches = { full: [], verbOnly: [], opaque: [] };
  const wanted = parsed.implicit.length > 0 ? parsed.implicit : parsed.nouns.length > 0 ? parsed.nouns : parsed.names.map((n) => n.toLowerCase());
  for (const call of calls) {
    const words = nameWords(call.tool);
    if (isOpaqueTool(words)) { out.opaque.push(call); continue; }
    if (!words.some((w) => parsed.action.tool.includes(w))) continue;
    const has = haystack(call);
    const mentions = wanted.length === 0 || wanted.some((w) => acceptedWords(w).some((a) => has.has(stem(a))));
    (mentions ? out.full : out.verbOnly).push(call);
  }
  return out;
}
