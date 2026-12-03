// `tinkr companion` and `tinkr companion stop`: start or stop the desktop island for this project.
// Electron is never a dependency: it runs through `npx --yes electron@<ELECTRON>` and is cached after the first start.
// .tinkr/companion.pid holds the launcher's pid at first, then Electron writes its own.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cmd } from "./how.js";

export const ELECTRON = "electron@33.2.1";
export const PID_PATH = ".tinkr/companion.pid";
const command = (): string => cmd("companion");

export interface CompanionDeps {
  platform?: NodeJS.Platform;
  /** Absolute path to packages/companion/main.cjs, or null when it is not shipped. */
  main?: string | null;
  isAlive?: (pid: number) => boolean;
  /** The command line of a process, or null when unknown. */
  commandOf?: (pid: number) => string | null;
  launch?: (file: string, args: string[], cwd: string) => number | undefined;
  kill?: (pid: number, group: boolean) => void;
}

/** packages/companion/main.cjs next to the bundle (dist/ -> ../packages) or next to the source (cli/src -> ../../companion). */
export function findMain(from: string = import.meta.url): string | null {
  const here = path.dirname(fileURLToPath(from));
  for (const rel of ["../packages/companion/main.cjs", "../../companion/main.cjs"]) {
    const file = path.resolve(here, rel);
    if (existsSync(file)) return file;
  }
  return null;
}

export function launchCommand(platform: NodeJS.Platform, main: string, project: string): { file: string; args: string[] } {
  return {
    file: platform === "win32" ? "npx.cmd" : "npx",
    args: ["--yes", ELECTRON, main, `--project=${project}`],
  };
}

const defaultAlive = (pid: number): boolean => {
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; }
};

function defaultCommandOf(pid: number): string | null {
  if (process.platform === "win32") return null;
  const r = spawnSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf-8" });
  return r.status === 0 ? r.stdout.trim() : null;
}

function defaultLaunch(file: string, args: string[], cwd: string): number | undefined {
  const child = spawn(file, args, { cwd, detached: true, stdio: "ignore", windowsHide: true, shell: process.platform === "win32" });
  child.on("error", () => undefined);
  child.unref();
  return child.pid;
}

function defaultKill(pid: number, group: boolean): void {
  if (group && process.platform !== "win32") {
    try { process.kill(-pid, "SIGTERM"); return; } catch { /* not a group leader: signal the pid */ }
  }
  process.kill(pid, "SIGTERM");
}

/** Only processes that look like npx or Electron are ever signalled. Unknown command lines (Windows) are trusted. */
export const looksLikeCompanion = (command: string | null): boolean => command === null || /electron|npx|npm exec|tinkr/i.test(command);

async function readPid(cwd: string): Promise<number | null> {
  try {
    const n = Number.parseInt((await readFile(path.join(cwd, PID_PATH), "utf-8")).trim(), 10);
    return Number.isInteger(n) && n > 1 ? n : null;
  } catch {
    return null;
  }
}

/** The pid of a live companion for this project, else null (a stale file is removed). */
export async function runningPid(cwd: string, deps: CompanionDeps = {}): Promise<number | null> {
  const pid = await readPid(cwd);
  if (pid === null) return null;
  if ((deps.isAlive ?? defaultAlive)(pid) && looksLikeCompanion((deps.commandOf ?? defaultCommandOf)(pid))) return pid;
  await rm(path.join(cwd, PID_PATH), { force: true });
  return null;
}

export async function startCompanion(cwd: string, deps: CompanionDeps = {}): Promise<{ started: boolean; line: string }> {
  if ((await runningPid(cwd, deps)) !== null) {
    return { started: false, line: `The Tinkr companion is already running for this project. To stop it, run: ${command()} stop` };
  }
  const main = deps.main === undefined ? findMain() : deps.main;
  if (main === null) return { started: false, line: "Couldn't find the companion files. Reinstall Tinkr and try again." };
  const cmd = launchCommand(deps.platform ?? process.platform, main, cwd);
  let pid: number | undefined;
  try {
    pid = (deps.launch ?? defaultLaunch)(cmd.file, cmd.args, cwd);
  } catch {
    pid = undefined;
  }
  if (pid === undefined) return { started: false, line: "Couldn't start the companion. Is Node's npx on your PATH?" };
  await mkdir(path.join(cwd, ".tinkr"), { recursive: true });
  await writeFile(path.join(cwd, PID_PATH), `${pid}\n`, "utf-8");
  return {
    started: true,
    line: `The Tinkr island is starting. It will appear in the bottom-right corner of your screen (the first start downloads Electron, so give it a minute). To stop it, run: ${command()} stop`,
  };
}

export async function stopCompanion(cwd: string, deps: CompanionDeps = {}): Promise<string> {
  const pid = await runningPid(cwd, deps);
  if (pid === null) return "The Tinkr companion isn't running for this project.";
  try {
    (deps.kill ?? defaultKill)(pid, true);
  } catch {
    await rm(path.join(cwd, PID_PATH), { force: true });
    return "The Tinkr companion had already stopped.";
  }
  await rm(path.join(cwd, PID_PATH), { force: true });
  return "Stopped the Tinkr companion.";
}

/** For the hook: start the companion when it is not running. Silent, detached, never throws, never waits. */
export function ensureCompanion(cwd: string, deps: CompanionDeps = {}): void {
  void startCompanion(cwd, deps).catch(() => undefined);
}
