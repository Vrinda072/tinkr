// The slice of a tool call a claim carries to its checker: small, plain data, and the log line shown as evidence.

import type { ToolCall } from "../log/types.js";

export interface CallSummary { tool: string; args: Record<string, unknown>; ok: boolean | null; error?: string }

export const summarize = (c: ToolCall): CallSummary => ({ tool: c.tool, args: c.args, ok: c.ok, ...(c.error ? { error: c.error } : {}) });

const short = (v: unknown): string => {
  const s = JSON.stringify(v) ?? "null";
  return s.length > 60 ? `${s.slice(0, 57)}...` : s;
};

/** "tool call: update_event({ day: "Thursday" })", the same shape the demo bot's evidence uses. */
export function callLine(c: Pick<CallSummary, "tool" | "args">): string {
  const args = Object.entries(c.args).slice(0, 6).map(([k, v]) => `${k}: ${short(v)}`).join(", ");
  return `tool call: ${c.tool}({ ${args} })`;
}
