// Anthropic Messages: assistant content blocks { type: "tool_use", id, name, input } and, in the next user
// message, { type: "tool_result", tool_use_id, content, is_error }.

import { isObject, outcome, parseResult, textOf } from "./common.js";
import type { Partial } from "./openai.js";
import type { ToolCall } from "./types.js";

export function readAnthropic(items: readonly unknown[]): Partial {
  const calls: ToolCall[] = [];
  const byId = new Map<string, ToolCall>();
  let finalMessage: string | null = null;

  for (const item of items) {
    if (!isObject(item) || (item.role !== "assistant" && item.role !== "user")) continue;
    const blocks = Array.isArray(item.content) ? item.content : [];
    if (item.role === "assistant") {
      const text = textOf(item.content);
      if (text) finalMessage = text;
    }
    for (const b of blocks) {
      if (!isObject(b)) continue;
      if (b.type === "tool_use" && typeof b.name === "string") {
        const call: ToolCall = { tool: b.name, args: isObject(b.input) ? b.input : {}, ok: null };
        calls.push(call);
        if (typeof b.id === "string") byId.set(b.id, call);
      } else if (b.type === "tool_result") {
        const call = byId.get(String(b.tool_use_id));
        if (!call) continue;
        const result = parseResult(b.content);
        call.result = result;
        Object.assign(call, outcome(result, { isError: b.is_error === true }));
      }
    }
  }
  return { calls, finalMessage };
}
