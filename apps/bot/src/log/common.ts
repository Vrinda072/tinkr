// Small readers shared by the three log formats. Pure; none of them throws.

import type { ToolCall } from "./types.js";

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Arguments arrive as an object or as a JSON string (OpenAI). Anything else is no arguments. */
export function parseArgs(v: unknown): Record<string, unknown> {
  if (isObject(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    try {
      const parsed: unknown = JSON.parse(v);
      return isObject(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

/** Text of a message `content`: a string, or blocks like { type: "text", text }. */
export function textOf(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .map((b) => (typeof b === "string" ? b : isObject(b) && typeof b.text === "string" ? b.text : ""))
    .filter((t) => t !== "")
    .join("\n")
    .trim();
}

/** A tool result is often JSON inside a string. Parse it when it is. */
export function parseResult(v: unknown): unknown {
  const text = Array.isArray(v) ? textOf(v) : v;
  if (typeof text !== "string") return text;
  const t = text.trim();
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      return JSON.parse(t) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

const ERROR_TEXT = /^\s*(?:error|exception|traceback|failed|failure)\b/i;

function messageOf(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (isObject(v)) {
    for (const k of ["message", "detail", "description", "error"]) {
      const m = v[k];
      if (typeof m === "string" && m.trim()) return m.trim();
    }
  }
  return null;
}

/** Did the tool work? Reads the flags and error fields the formats use. Never guesses from silence. */
export function outcome(result: unknown, flags: { isError?: boolean; ok?: boolean; error?: unknown } = {}): Pick<ToolCall, "ok" | "error"> {
  const errorText = (): string | undefined => {
    const own = messageOf(flags.error);
    if (own) return own;
    if (isObject(result)) return messageOf(result.error) ?? messageOf(result) ?? undefined;
    if (typeof result === "string" && result.trim()) return result.trim();
    return undefined;
  };
  const failed = (): Pick<ToolCall, "ok" | "error"> => ({ ok: false, error: errorText() ?? "the tool reported an error" });

  if (flags.isError === true || flags.ok === false || (flags.error !== undefined && flags.error !== null && flags.error !== false && flags.error !== "")) return failed();
  if (isObject(result)) {
    if (result.error !== undefined && result.error !== null && result.error !== false && result.error !== "") return failed();
    if (result.ok === false || result.success === false) return failed();
    if (typeof result.status === "string" && /^(?:error|failed|failure)$/i.test(result.status)) return failed();
    const code = typeof result.status === "number" ? result.status : typeof result.statusCode === "number" ? result.statusCode : 0;
    if (code >= 400) return failed();
  }
  if (typeof result === "string" && ERROR_TEXT.test(result)) return failed();
  if (flags.ok === true) return { ok: true };
  if (result !== undefined && result !== null && result !== "") return { ok: true };
  return { ok: null };
}
