// A plain JSONL tool log: one { "tool", "args", "result", "ok" } per line (what the demo bot writes).
// "error" on the line also counts as a failure. Lines of another shape are left to the message readers.

import { isObject, outcome, parseArgs, parseResult } from "./common.js";
import type { ToolCall } from "./types.js";

export const isToolLine = (v: unknown): v is Record<string, unknown> => isObject(v) && typeof v.tool === "string" && v.tool !== "" && v.role === undefined;

export function readToolLog(lines: readonly unknown[]): ToolCall[] {
  const calls: ToolCall[] = [];
  for (const line of lines) {
    if (!isToolLine(line)) continue;
    const raw = line.result ?? line.output;
    const result = raw === undefined ? undefined : parseResult(raw);
    const call: ToolCall = {
      tool: String(line.tool),
      args: parseArgs(line.args ?? line.arguments ?? line.input),
      ...(result === undefined ? {} : { result }),
      ...outcome(result, { ok: typeof line.ok === "boolean" ? line.ok : undefined, error: line.error }),
    };
    calls.push(call);
  }
  return calls;
}
