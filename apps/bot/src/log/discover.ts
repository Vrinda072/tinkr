// Where the assistant's log is, with no setup.
//  1. tinkr/config.json "bot": { "log": "<path or glob>" } when set (every match, in time order).
//  2. Otherwise *.jsonl / *.json / *.ndjson under logs/, .logs/, transcripts/ and .tinkr/bot-state/ that parse as
//     one of the formats. The newest one is the assistant's last conversation.
// None found: null, and the bot app says nothing.

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { mergeTranscripts, parseTranscript } from "./index.js";
import type { Transcript } from "./types.js";

export const LOG_DIRS = ["logs", ".logs", "transcripts", ".tinkr/bot-state"];
const MAX_BYTES = 5_000_000;
const MAX_FILES = 300;
const MAX_DEPTH = 5;
const SKIP = new Set(["node_modules", ".git"]);
const LOG_FILE = /\.(?:jsonl|json|ndjson)$/i;

export interface BotLogFile { file: string; size: number; mtimeMs: number }
export interface BotLog { files: BotLogFile[]; transcript: Transcript }

/** "logs/**\/*.jsonl" -> a RegExp over forward-slash paths. `*` stays inside a folder, `**` crosses folders. */
export function globToRegExp(glob: string): RegExp {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]!;
    if (c === "*") {
      if (glob[i + 1] === "*") {
        i++;
        if (glob[i + 1] === "/") { i++; out += "(?:.*/)?"; } else out += ".*";
      } else out += "[^/]*";
    } else if (c === "?") out += "[^/]";
    else out += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${out}$`);
}

async function walk(dir: string, depth: number, out: string[]): Promise<void> {
  if (depth > MAX_DEPTH || out.length >= MAX_FILES) return;
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (SKIP.has(e.name) || out.length >= MAX_FILES) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await walk(full, depth + 1, out);
    else if (e.isFile()) out.push(full);
  }
}

async function candidates(cwd: string, configured: string | undefined): Promise<string[]> {
  const files: string[] = [];
  if (configured === undefined) {
    for (const d of LOG_DIRS) await walk(path.join(cwd, d), 0, files);
    return files.filter((f) => LOG_FILE.test(f));
  }
  const glob = configured.split(path.sep).join("/");
  const abs = path.isAbsolute(configured);
  const firstGlob = glob.search(/[*?]/);
  if (firstGlob < 0) return [abs ? configured : path.join(cwd, configured)];
  const base = glob.slice(0, glob.lastIndexOf("/", firstGlob) + 1) || (abs ? "/" : "");
  const root = abs ? base : path.join(cwd, base);
  await walk(root, 0, files);
  const re = globToRegExp(glob);
  return files.filter((f) => re.test((abs ? f : path.relative(cwd, f)).split(path.sep).join("/")));
}

export async function findBotLog(cwd: string, configured?: string): Promise<BotLog | null> {
  const found: { info: BotLogFile; transcript: Transcript }[] = [];
  for (const file of await candidates(cwd, configured)) {
    const s = await stat(file).catch(() => null);
    if (!s?.isFile() || s.size > MAX_BYTES) continue;
    const transcript = parseTranscript(await readFile(file, "utf-8").catch(() => ""));
    if (transcript) found.push({ info: { file: path.relative(cwd, file) || file, size: s.size, mtimeMs: s.mtimeMs }, transcript });
  }
  if (found.length === 0) return null;
  found.sort((a, b) => a.info.mtimeMs - b.info.mtimeMs);
  const used = configured === undefined ? found.slice(-1) : found;
  return { files: used.map((f) => f.info), transcript: mergeTranscripts(used.map((f) => f.transcript))! };
}
