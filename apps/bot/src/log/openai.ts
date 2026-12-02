// OpenAI Chat Completions and Responses message lists.
//  Chat:      { role: "assistant", tool_calls: [{ id, function: { name, arguments: "<json>" } }] }
//             { role: "tool", tool_call_id, content }
//  Responses: { type: "function_call", call_id, name, arguments }, { type: "function_call_output", call_id, output },
//             { type: "message", role: "assistant", content: [{ type: "output_text", text }] }

import { isObject, outcome, parseArgs, parseResult, textOf } from "./common.js";
import type { ToolCall } from "./types.js";

export interface Partial { calls: ToolCall[]; finalMessage: string | null }

export function readOpenAI(items: readonly unknown[]): Partial {
  const calls: ToolCall[] = [];
  const byId = new Map<string, ToolCall>();
  let finalMessage: string | null = null;

  const add = (id: unknown, name: unknown, args: unknown): void => {
    if (typeof name !== "string" || name === "") return;
    const call: ToolCall = { tool: name, args: parseArgs(args), ok: null };
    calls.push(call);
    if (typeof id === "string") byId.set(id, call);
  };
  const answer = (call: ToolCall | undefined, raw: unknown): void => {
    if (!call) return;
    const result = parseResult(raw);
    call.result = result;
    Object.assign(call, outcome(result));
  };

  for (const item of items) {
    if (!isObject(item)) continue;
    if (item.type === "function_call") {
      add(item.call_id ?? item.id, item.name, item.arguments);
    } else if (item.type === "function_call_output") {
      answer(byId.get(String(item.call_id)), item.output);
    } else if (item.role === "assistant") {
      const text = textOf(item.content);
      if (text) finalMessage = text;
      if (Array.isArray(item.tool_calls)) {
        for (const tc of item.tool_calls) {
          if (isObject(tc) && isObject(tc.function)) add(tc.id, tc.function.name, tc.function.arguments);
        }
      }
      if (isObject(item.function_call)) add(undefined, item.function_call.name, item.function_call.arguments);
    } else if (item.role === "tool") {
      answer(byId.get(String(item.tool_call_id)) ?? [...calls].reverse().find((c) => c.ok === null), item.content);
    } else if (item.role === "function") {
      answer([...calls].reverse().find((c) => c.tool === item.name && c.ok === null), item.content);
    }
  }
  return { calls, finalMessage };
}
