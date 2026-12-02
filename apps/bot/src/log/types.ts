// What an assistant did, read from its log: tool calls with their results, and its last words.

export type LogFormat = "openai" | "anthropic" | "tool-log";

export interface ToolCall {
  tool: string;
  args: Record<string, unknown>;
  /** What the tool sent back, as the log recorded it (parsed JSON when it was JSON). */
  result?: unknown;
  /** true: the log shows it worked. false: the log shows it failed. null: the log does not say. */
  ok: boolean | null;
  /** The error text, when ok is false. */
  error?: string;
}

export interface Transcript {
  format: LogFormat;
  calls: ToolCall[];
  /** The last thing the assistant said, or null when the log has no assistant text. */
  finalMessage: string | null;
}
