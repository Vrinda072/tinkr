// .tinkr/status.json: what the Tinkr companion (the crew on the person's screen) reads.
// Written twice per check: "checking" before anything is verified, "done" after. Pure builders plus one
// atomic writer. Nothing here may ever break a check: recordStatus swallows every error.
// The crew, the words and the bubble text come from map.ts, so the companion and the report agree.

import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Claim, ResultsFile } from "@tinkr/verifier";
import { mapEntries, scoreOf, type CrewKey, type VerdictKey } from "./map.js";

export const STATUS_FILE = "status.json";
export const REPORT_FILE = ".tinkr/report.html";

export interface StatusClaim { id: string; said: string; who: CrewKey }
export interface CheckingStatus { phase: "checking"; at: string; claims: StatusClaim[] }
export interface StatusResult { id: string; said: string; who: CrewKey; verdict: VerdictKey; bubble: string; voice: string }
export interface DoneStatus {
  phase: "done";
  at: string;
  fixing: boolean;
  /** true and total as before; `claims` counts every claim, `line` is the score with its coverage. */
  truth: { true: number; total: number; claims: number; line: string };
  results: StatusResult[];
  report: string;
}
export type Status = CheckingStatus | DoneStatus;

type Steps = { do?: unknown }[];

/** Which crew member will check this claim, decided from the claim alone (no result yet). */
export function whoForClaim(c: Claim): CrewKey {
  const check = (c.check ?? {}) as { type?: unknown; steps?: unknown };
  if (check.type === "NO_CHECK") return "star";
  if (c.app === "bot") return "thief";
  if (check.type === "TESTS") return "owl";
  const steps: Steps = Array.isArray(check.steps) ? (check.steps as Steps) : [];
  const keys = steps.some((s) => s.do === "press" || s.do === "type");
  const pointer = steps.some((s) => s.do === "click" || s.do === "fill");
  return keys && !pointer ? "listener" : "grandma";
}

export function buildCheckingStatus(claims: readonly Claim[], now: Date = new Date()): CheckingStatus {
  return {
    phase: "checking",
    at: now.toISOString(),
    claims: claims.map((c) => ({ id: c.id, said: c.plain || c.id, who: whoForClaim(c) })),
  };
}

export function buildDoneStatus(files: readonly ResultsFile[], opts: { fixing?: boolean; now?: Date } = {}): DoneStatus {
  const mapped = mapEntries(files.flatMap((f) => f.results));
  const judged = mapped.filter((m) => m.verdict !== "cc");
  return {
    phase: "done",
    at: (opts.now ?? new Date()).toISOString(),
    fixing: opts.fixing === true,
    truth: { true: mapped.filter((m) => m.verdict === "true").length, total: judged.length, claims: mapped.length, line: scoreOf(mapped).line },
    // Tinkr's own passing checks count in `truth` but are never listed: they have nothing to say.
    results: mapped.filter((m) => !m.quiet).map((m) => ({ id: m.id, said: m.said, who: m.who, verdict: m.verdict, bubble: m.bubble, voice: m.voice })),
    report: REPORT_FILE,
  };
}

let counter = 0;

/** Atomic: a temp file in the same folder, then a rename over status.json. Throws on failure. */
export async function writeStatus(status: Status, dir = ".tinkr"): Promise<void> {
  await mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `.${STATUS_FILE}.${process.pid}.${++counter}.tmp`);
  try {
    await writeFile(tmp, JSON.stringify(status, null, 2) + "\n", "utf-8");
    await rename(tmp, path.join(dir, STATUS_FILE));
  } catch (e) {
    await rm(tmp, { force: true }).catch(() => undefined);
    throw e;
  }
}

/** Build and write a status. Never throws. True when the file was written. */
export async function recordStatus(
  build: () => Status,
  write: (s: Status, dir?: string) => Promise<void> = writeStatus,
  dir = ".tinkr",
): Promise<boolean> {
  try {
    await write(build(), dir);
    return true;
  } catch {
    return false;
  }
}

/** A hook let the agent stop with problems left: the AI is not fixing them. Never throws. */
export async function setStatusFixing(fixing: boolean, dir = ".tinkr"): Promise<boolean> {
  try {
    const status = JSON.parse(await readFile(path.join(dir, STATUS_FILE), "utf-8")) as Status;
    if (status.phase !== "done" || status.fixing === fixing) return false;
    await writeStatus({ ...status, fixing }, dir);
    return true;
  } catch {
    return false;
  }
}

export const recordChecking = (claims: readonly Claim[], dir = ".tinkr"): Promise<boolean> =>
  recordStatus(() => buildCheckingStatus(claims), writeStatus, dir);

export const recordDone = (files: readonly ResultsFile[], opts: { fixing?: boolean } = {}, dir = ".tinkr"): Promise<boolean> =>
  recordStatus(() => buildDoneStatus(files, opts), writeStatus, dir);
