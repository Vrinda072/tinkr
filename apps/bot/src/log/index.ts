// parseTranscript(text): recognise a log in any of the three formats. Returns null when the text is none of them.
// A file is one JSON value (an array, or an object holding "messages", "input"/"output" or "choices"), or JSONL.
// Lines that are not JSON are skipped.

import { readAnthropic } from "./anthropic.js";
import { isObject } from "./common.js";
import { readOpenAI } from "./openai.js";
import { isToolLine, readToolLog } from "./toollog.js";
import type { Transcript } from "./types.js";

export type { LogFormat, ToolCall, Transcript } from "./types.js";

const ROLES = new Set(["system", "user", "assistant", "tool", "function", "developer"]);
const TYPES = new Set(["message", "function_call", "function_call_output"]);
const isMessage = (v: unknown): boolean => isObject(v) && ((typeof v.role === "string" && ROLES.has(v.role)) || (typeof v.type === "string" && TYPES.has(v.type)));

function unwrap(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (!isObject(value)) return [];
  if (Array.isArray(value.messages)) return value.messages;
  if (Array.isArray(value.output)) return [...(Array.isArray(value.input) ? value.input : []), ...value.output];
  if (Array.isArray(value.input)) return value.input;
  if (Array.isArray(value.choices)) return value.choices.map((c) => (isObject(c) ? c.message : undefined));
  return [value];
}

function toItems(text: string): unknown[] {
  try {
    return unwrap(JSON.parse(text));
  } catch {
    const items: unknown[] = [];
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      try {
        items.push(...unwrap(JSON.parse(line)));
      } catch {
        // a malformed line is log noise, not a reason to stop
      }
    }
    return items;
  }
}

const hasBlock = (items: readonly unknown[]): boolean =>
  items.some((m) => isObject(m) && Array.isArray(m.content) && m.content.some((b) => isObject(b) && (b.type === "tool_use" || b.type === "tool_result")));

export function parseTranscript(text: string): Transcript | null {
  const items = toItems(text);
  const toolLines = items.filter(isToolLine);
  const messages = items.filter(isMessage);
  if (toolLines.length === 0 && messages.length === 0) return null;

  const anthropic = hasBlock(messages);
  const read = anthropic ? readAnthropic(messages) : readOpenAI(messages);
  return {
    format: toolLines.length > 0 ? "tool-log" : anthropic ? "anthropic" : "openai",
    calls: [...readToolLog(toolLines), ...read.calls],
    finalMessage: read.finalMessage,
  };
}

/** Several logs in time order become one: every call, and the last words of the last log that has any. */
export function mergeTranscripts(list: readonly Transcript[]): Transcript | null {
  if (list.length === 0) return null;
  const last = list[list.length - 1]!;
  return {
    format: last.format,
    calls: list.flatMap((t) => t.calls),
    finalMessage: [...list].reverse().find((t) => t.finalMessage !== null)?.finalMessage ?? null,
  };
}
