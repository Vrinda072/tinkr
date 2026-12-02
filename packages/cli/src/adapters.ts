// Hook adapters: read each tool's stdin JSON and answer in that tool's own protocol. Pure.
//
//   Kiro    continue: exit 1, handback on stderr                allow: exit 0
//   Claude  continue: exit 2, handback on stderr (exit 1 does   allow: exit 0
//           NOT continue in Claude Code)
//   Codex   continue: exit 0, stdout {"decision":"block","reason":...}   allow: exit 0, empty stdout
//   Gemini  continue: exit 0, stdout {"decision":"deny","reason":...}    allow: exit 0, empty stdout
//
// Where a tool needs JSON on stdout, nothing else is ever written there.

import type { ToolName } from "./tools.js";

export interface HookInput {
  /** The agent's last message, when the tool sends it. Null if absent or blank. */
  message: string | null;
  /** Kiro only: the session to read the message from. */
  sessionId: string | null;
  stopHookActive: boolean;
  cwd: string | null;
}

export type Decision = { kind: "allow"; note?: string } | { kind: "continue"; handback: string };

export interface HookOutput {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);

/** `raw` is the parsed stdin JSON (anything else is treated as an empty object). */
export function parseInput(tool: ToolName, raw: unknown): HookInput {
  const j = isObject(raw) ? raw : {};
  const base = { cwd: str(j.cwd), stopHookActive: j.stop_hook_active === true };
  switch (tool) {
    case "kiro":
      return { ...base, stopHookActive: false, message: null, sessionId: str(j.session_id) };
    case "claude":
    case "codex":
      return { ...base, message: str(j.last_assistant_message), sessionId: null };
    case "gemini":
      return { ...base, message: str(j.prompt_response), sessionId: null };
  }
}

export function respond(tool: ToolName, decision: Decision): HookOutput {
  if (decision.kind === "allow") {
    return { exitCode: 0, stdout: "", stderr: decision.note ? `${decision.note}\n` : "" };
  }
  const { handback } = decision;
  switch (tool) {
    case "kiro":
      return { exitCode: 1, stdout: "", stderr: `${handback}\n` };
    case "claude":
      return { exitCode: 2, stdout: "", stderr: `${handback}\n` };
    case "codex":
      return { exitCode: 0, stdout: JSON.stringify({ decision: "block", reason: handback }) + "\n", stderr: "" };
    case "gemini":
      return { exitCode: 0, stdout: JSON.stringify({ decision: "deny", reason: handback }) + "\n", stderr: "" };
  }
}
