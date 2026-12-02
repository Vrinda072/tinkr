// When do the bot's checks run? Only when somebody is working on a bot in this project: its state folder exists
// and changed since the last check, or the AI's message says something about the bot. A folder nobody touches
// never shows bot results. The decision is pure; the folder and the "last seen" file are read by the helpers.

import { createHash } from "node:crypto";
import { readdir, readFile, stat, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const BOT_DIR = ".tinkr/bot-state";
export const BOT_SEEN = ".tinkr/bot-seen.json";
export const LOG_SEEN = ".tinkr/bot-log-seen.json";
const MAX_FILES = 200;

export interface GateInput {
  folderExists: boolean;
  /** What the folder looks like now (see botSignature). */
  signature: string;
  /** What it looked like at the last check, or null when there was no last check. */
  lastSignature: string | null;
  /** The AI's message makes a claim about the bot. */
  messageHasBotClaim: boolean;
  /** An assistant log outside the state folder is new or changed since the last check (see readBotLogs). */
  logChanged?: boolean;
}

export function shouldRunBot(i: GateInput): boolean {
  if (i.messageHasBotClaim || i.logChanged === true) return true;
  if (!i.folderExists) return false;
  // The first time Tinkr sees a folder it only notes it down: nothing proves anyone is working on it yet.
  return i.lastSignature !== null && i.signature !== i.lastSignature;
}

/** A short fingerprint of file names, sizes and modification times. Pure. */
export function signatureOf(files: readonly { name: string; size: number; mtimeMs: number }[]): string {
  const lines = files.map((f) => `${f.name}:${f.size}:${Math.floor(f.mtimeMs)}`).sort();
  return createHash("sha1").update(lines.join("\n")).digest("hex").slice(0, 16);
}

async function listFiles(dir: string, base = dir): Promise<{ name: string; size: number; mtimeMs: number }[]> {
  const out: { name: string; size: number; mtimeMs: number }[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (out.length >= MAX_FILES) break;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full, base)));
    else {
      const s = await stat(full).catch(() => null);
      if (s) out.push({ name: path.relative(base, full), size: s.size, mtimeMs: s.mtimeMs });
    }
  }
  return out.slice(0, MAX_FILES);
}

export async function readBotFolder(dir = BOT_DIR): Promise<{ folderExists: boolean; signature: string }> {
  const s = await stat(dir).catch(() => null);
  if (!s?.isDirectory()) return { folderExists: false, signature: "" };
  return { folderExists: true, signature: signatureOf(await listFiles(dir)) };
}

export async function readLastSignature(file = BOT_SEEN): Promise<string | null> {
  try {
    const j = JSON.parse(await readFile(file, "utf-8")) as { signature?: unknown };
    return typeof j.signature === "string" ? j.signature : null;
  } catch {
    return null;
  }
}

export async function writeLastSignature(signature: string, file = BOT_SEEN): Promise<void> {
  try {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify({ signature }) + "\n", "utf-8");
  } catch {
    // Remembering is a bonus; failing to means the bot is simply checked again next time.
  }
}

/**
 * The assistant's own logs (logs/, transcripts/, a configured path) are different from the state folder: nobody
 * writes them for Tinkr, so a log Tinkr has not seen yet is worth reading. Files inside the state folder follow
 * the folder rule above. Returns the fingerprint of the logs and whether it differs from the last check.
 */
export async function readLogChange(files: readonly { file: string; size: number; mtimeMs: number }[], seenFile = LOG_SEEN): Promise<{ signature: string; changed: boolean }> {
  const own = files.filter((f) => !f.file.split(path.sep).join("/").startsWith(`${BOT_DIR}/`));
  if (own.length === 0) return { signature: "", changed: false };
  const signature = signatureOf(own.map((f) => ({ name: f.file, size: f.size, mtimeMs: f.mtimeMs })));
  return { signature, changed: signature !== (await readLastSignature(seenFile)) };
}
