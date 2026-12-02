// Readers: get the agent's last message as text. None of them throw; missing or
// unreadable input gives null.

import { readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export function fromText(text: string): string {
  return text;
}

type Role = "assistant" | "other";

const ROLES = "assistant|agent|ai|user|human|system";
// "## Assistant", "### User:"
const HEADING = new RegExp(`^\\s*#{1,6}\\s*(${ROLES})\\s*:?\\s*$`, "i");
// "**Assistant:**", "**Assistant**:", "**Assistant:** text on the same line", "**Assistant**"
const BOLD = new RegExp(`^\\s*\\*\\*(${ROLES})(?::\\*\\*|\\*\\*:?)\\s*(.*)$`, "i");

function roleOf(name: string): Role {
  return /^(assistant|agent|ai)$/i.test(name) ? "assistant" : "other";
}

function lastAssistantFromMarkdown(text: string): string | null {
  const sections: { role: Role; lines: string[] }[] = [];
  let inFence = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    const h = inFence ? null : HEADING.exec(line);
    const b = inFence || h ? null : BOLD.exec(line);
    if (h || b) {
      const rest = (b?.[2] ?? "").trim();
      sections.push({ role: roleOf((h ?? b)![1] ?? ""), lines: rest ? [rest] : [] });
    } else if (sections.length > 0) {
      sections[sections.length - 1]!.lines.push(line);
    }
  }
  if (sections.length === 0) return text.trim() || null; // a plain message file
  const last = [...sections].reverse().find((s) => s.role === "assistant" && s.lines.join("").trim() !== "");
  return last ? last.lines.join("\n").trim() : null;
}

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((b) => (typeof b === "string" ? b : b && typeof b === "object" && typeof (b as { text?: unknown }).text === "string" ? (b as { text: string }).text : ""))
      .filter(Boolean)
      .join("\n\n");
  }
  return "";
}

function parseJsonLines(text: string): unknown[] {
  const out: unknown[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      // skip a malformed line
    }
  }
  return out;
}

function lastAssistantFromJsonl(text: string): string | null {
  for (const rec of parseJsonLines(text).reverse()) {
    if (!rec || typeof rec !== "object") continue;
    const r = rec as { role?: unknown; content?: unknown };
    if (r.role !== "assistant") continue;
    const t = contentToText(r.content).trim();
    if (t) return t;
  }
  return null;
}

/** Last assistant message of a markdown or JSONL transcript. */
export async function fromTranscript(file: string): Promise<string | null> {
  let text: string;
  try {
    text = await readFile(file, "utf-8");
  } catch {
    return null;
  }
  const jsonl = /\.(jsonl|ndjson)$/i.test(file) || /^\s*\{"role"/.test(text);
  return jsonl ? lastAssistantFromJsonl(text) : lastAssistantFromMarkdown(text);
}

/** Say-texts of the last turn that has any, from a Kiro CLI messages.jsonl. */
export function sayTextOfLastTurn(jsonl: string): string | null {
  const turns: { id: string | null; closed: boolean; says: string[] }[] = [];
  const find = (id: string | null) => (id === null ? undefined : turns.find((t) => t.id === id));
  for (const rec of parseJsonLines(jsonl)) {
    const p = (rec as { payload?: Record<string, unknown> } | null)?.payload;
    if (!p || typeof p !== "object") continue;
    const turnId = typeof p.turnId === "string" ? p.turnId : null;
    if (p.type === "turn_start") {
      if (!find(turnId)) turns.push({ id: turnId, closed: false, says: [] });
    } else if (p.type === "turn_end") {
      const t = find(turnId) ?? turns.at(-1);
      if (t) t.closed = true;
    } else if (p.type === "assistant" && p.operationType === "Say") {
      const text = contentToText(p.content).trim();
      if (!text || text === "...") continue;
      let t = find(turnId) ?? (turnId === null ? turns.at(-1) : undefined);
      if (!t || (turnId === null && t.closed)) {
        t = { id: turnId, closed: false, says: [] };
        turns.push(t);
      }
      t.says.push(text);
    }
  }
  const last = [...turns].reverse().find((t) => t.says.length > 0);
  return last ? last.says.join("\n\n") : null;
}

/** The agent's words in the last turn of a Kiro CLI session, or null if not found. */
export async function fromKiroSession(sessionId: string, home: string = os.homedir()): Promise<string | null> {
  if (!/^[\w.-]+$/.test(sessionId) || sessionId.startsWith(".")) return null;
  try {
    const root = path.join(home, ".kiro", "sessions");
    for (const dir of await readdir(root)) {
      const file = path.join(root, dir, sessionId, "messages.jsonl");
      let text: string;
      try {
        text = await readFile(file, "utf-8");
      } catch {
        continue;
      }
      return sayTextOfLastTurn(text);
    }
  } catch {
    // no sessions folder
  }
  return null;
}
