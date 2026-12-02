// .tinkr/history.jsonl: one line per check, kept for the whole project (the newest MAX_TURNS).
// The pure part (building a line, reading the file, working out "problems so far") has no clock and no disk.
// recordHistory is the one writer; like the status file it never breaks a check.

import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ResultsFile } from "@tinkr/verifier";
import { mapEntries, type CrewKey, type VerdictKey } from "./map.js";

export const HISTORY_FILE = "history.jsonl";
export const MAX_TURNS = 500;

export interface HistoryResult {
  id: string; said: string; who: CrewKey; verdict: VerdictKey; bubble: string; voice: string;
  /** Path of the screenshot, relative to the report. Never the image itself. */
  shot?: string;
}
export interface HistoryLine { at: string; turn: number; results: HistoryResult[] }

export interface Sighting { turn: number; at: string }
export interface ProblemSoFar {
  id: string; said: string; who: CrewKey; verdict: "false" | "misleading"; bubble: string; voice: string;
  /** The first and the last check that flagged it. who, verdict and words are from the first. */
  firstSeen: Sighting;
  lastSeen: Sighting;
  /** The first later check where the same claim id, or the same sentence, was true. Null while it is still open. */
  fixed: Sighting | null;
}

const CREW_KEYS: readonly string[] = ["grandma", "listener", "owl", "trickster", "thief", "star"];
const VERDICTS: readonly string[] = ["false", "misleading", "true", "cc"];
const isBad = (v: string): boolean => v === "false" || v === "misleading";
const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The line for one check. Tinkr's own passing checks are left out, as they are in status.json. */
export function buildHistoryLine(files: readonly ResultsFile[], turn: number, now: Date): HistoryLine {
  const results = mapEntries(files.flatMap((f) => f.results))
    .filter((c) => !c.quiet)
    .map((c): HistoryResult => ({
      id: c.id, said: c.said, who: c.who, verdict: c.verdict, bubble: c.bubble, voice: c.voice,
      ...(c.shot ? { shot: c.shot.src } : {}),
    }));
  return { at: now.toISOString(), turn, results };
}

function parseResult(r: unknown): HistoryResult | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  const text = (v: unknown): string => (typeof v === "string" ? v : "");
  if (typeof o.id !== "string" || typeof o.verdict !== "string" || !VERDICTS.includes(o.verdict)) return null;
  return {
    id: o.id, said: text(o.said), who: (CREW_KEYS.includes(text(o.who)) ? o.who : "star") as CrewKey, verdict: o.verdict as VerdictKey,
    bubble: text(o.bubble), voice: text(o.voice), ...(typeof o.shot === "string" && o.shot ? { shot: o.shot } : {}),
  };
}

/** Reads the file's text. Lines that are not a history line are skipped, so one bad line never loses the rest. */
export function parseHistory(text: string): HistoryLine[] {
  const lines: HistoryLine[] = [];
  for (const raw of text.split("\n")) {
    if (raw.trim() === "") continue;
    try {
      const o = JSON.parse(raw) as Record<string, unknown>;
      if (typeof o.at !== "string" || Number.isNaN(Date.parse(o.at)) || !Number.isInteger(o.turn) || (o.turn as number) < 1 || !Array.isArray(o.results)) continue;
      lines.push({ at: o.at, turn: o.turn as number, results: o.results.map(parseResult).filter((r): r is HistoryResult => r !== null) });
    } catch { /* skip */ }
  }
  return lines;
}

/** The newest `cap` lines. */
export const trimHistory = (lines: readonly HistoryLine[], cap = MAX_TURNS): HistoryLine[] => lines.slice(Math.max(0, lines.length - cap));

export const serializeHistory = (lines: readonly HistoryLine[]): string => lines.map((l) => JSON.stringify(l)).join("\n") + (lines.length ? "\n" : "");

/** Every false or misleading claim ever seen, grouped by claim id, newest first (by when it was first caught). */
export function problemsSoFar(history: readonly HistoryLine[]): ProblemSoFar[] {
  const lines = [...history].sort((a, b) => a.turn - b.turn);
  const groups = new Map<string, ProblemSoFar>();
  for (const line of lines) {
    for (const r of line.results) {
      if (!isBad(r.verdict)) continue;
      const seen = { turn: line.turn, at: line.at };
      const g = groups.get(r.id);
      if (g) g.lastSeen = seen;
      else groups.set(r.id, { id: r.id, said: r.said, who: r.who, verdict: r.verdict as "false" | "misleading", bubble: r.bubble, voice: r.voice, firstSeen: seen, lastSeen: seen, fixed: null });
    }
  }
  for (const g of groups.values()) {
    for (const line of lines) {
      if (line.turn <= g.lastSeen.turn) continue;
      if (line.results.some((r) => r.verdict === "true" && (r.id === g.id || same(r.said, g.said)))) { g.fixed = { turn: line.turn, at: line.at }; break; }
    }
  }
  return [...groups.values()].sort((a, b) => b.firstSeen.turn - a.firstSeen.turn);
}

export async function readHistory(dir = ".tinkr"): Promise<HistoryLine[]> {
  try {
    return parseHistory(await readFile(path.join(dir, HISTORY_FILE), "utf-8"));
  } catch {
    return [];
  }
}

/** Adds this check to <dir>/history.jsonl. Turns count up per project, and stay unique when old ones are dropped.
 *  Never throws. Returns the line written, or null. */
export async function recordHistory(files: readonly ResultsFile[], dir = ".tinkr", now: Date = new Date()): Promise<HistoryLine | null> {
  try {
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, HISTORY_FILE);
    const old = await readHistory(dir);
    const line = buildHistoryLine(files, Math.max(0, ...old.map((l) => l.turn)) + 1, now);
    // Rewritten whole through a temp file: small, and a half-written line can never be left behind.
    const tmp = path.join(dir, `.${HISTORY_FILE}.${process.pid}.tmp`);
    try {
      await writeFile(tmp, serializeHistory(trimHistory([...old, line])), "utf-8");
      await rename(tmp, file);
    } catch (e) {
      await rm(tmp, { force: true }).catch(() => undefined);
      throw e;
    }
    return line;
  } catch {
    return null;
  }
}
