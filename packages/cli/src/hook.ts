// `tinkr hook <tool>`: what each tool's hook calls. Reads the tool's JSON, gets the agent's last
// message, runs the checks, alerts, and answers in the tool's own protocol. Never blocks the agent
// when Tinkr itself fails.

import { existsSync, statSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fromKiroSession } from "@tinkr/claims";
import { setStatusFixing } from "@tinkr/report";
import { sendAlert } from "./alert.js";
import { alertText } from "./alert-text.js";
import { parseInput, respond } from "./adapters.js";
import type { HookOutput } from "./adapters.js";
import { ensureCompanion } from "./companion.js";
import { loadConfig } from "./config.js";
import { REPORT_PATH, runChecks } from "./engine.js";
import type { RunSummary } from "./engine.js";
import { INSTRUCTIONS, decide } from "./guard.js";
import { AGENT_NAME, onPath } from "./tools.js";
import type { ToolName } from "./tools.js";
import { CHROMIUM_MISSING } from "@tinkr/web";

export const ATTEMPTS_PATH = ".tinkr/hook-attempts.json";

export interface HookDeps {
  stdin: string;
  /** Folder to run in when the tool does not send a usable `cwd`. */
  cwd: string;
  home?: string;
  run?: (input: Parameters<typeof runChecks>[0]) => Promise<RunSummary | null>;
  alert?: (text: string) => Promise<void>;
  /** Starts the companion (config.companion). Default: detached `tinkr companion`. */
  startCompanion?: (cwd: string) => void;
  readKiro?: (sessionId: string) => Promise<string | null>;
}

async function readAttempts(): Promise<{ attempts: number; signature: string }> {
  try {
    const j = JSON.parse(await readFile(ATTEMPTS_PATH, "utf-8")) as { attempts?: unknown; signature?: unknown };
    return {
      attempts: Number.isInteger(j.attempts) && (j.attempts as number) >= 0 ? (j.attempts as number) : 0,
      signature: typeof j.signature === "string" ? j.signature : "",
    };
  } catch {
    return { attempts: 0, signature: "" };
  }
}

async function writeAttempts(attempts: number, signature: string): Promise<void> {
  await mkdir(".tinkr", { recursive: true });
  await writeFile(ATTEMPTS_PATH, JSON.stringify({ attempts, signature }) + "\n", "utf-8");
}

const plural = (n: number): string => `${n} problem${n === 1 ? "" : "s"}`;

export async function runHook(tool: ToolName, deps: HookDeps): Promise<HookOutput> {
  try {
    let raw: unknown = {};
    try {
      raw = deps.stdin.trim() === "" ? {} : JSON.parse(deps.stdin);
    } catch {
      raw = {};
    }
    const input = parseInput(tool, raw);

    const dir = input.cwd !== null && existsSync(input.cwd) && statSync(input.cwd).isDirectory() ? input.cwd : deps.cwd;
    process.chdir(dir);

    let message = input.message;
    let source = `the ${AGENT_NAME[tool]} message`;
    if (message === null && tool === "kiro" && input.sessionId !== null) {
      message = await (deps.readKiro ?? ((id: string) => fromKiroSession(id, deps.home)))(input.sessionId);
      source = `Kiro session ${input.sessionId}`;
    }
    const config = await loadConfig(dir);
    if (config.companion === true) {
      try { (deps.startCompanion ?? ensureCompanion)(dir); } catch { /* the crew are a bonus, never block the hook */ }
    }

    const summary = await (deps.run ?? runChecks)({ config, text: message, source, skipWhenNothing: true, fixing: true });
    if (!summary) return respond(tool, { kind: "allow" });

    const before = await readAttempts();
    const guard = decide({
      problems: summary.problems,
      attempts: before.attempts,
      lastSignature: before.signature,
      stopHookActive: input.stopHookActive,
    });
    await writeAttempts(guard.nextAttempts, guard.signature);
    if (guard.action !== "continue" && summary.problems.length > 0) await setStatusFixing(false);

    const text = alertText({
      mode: config.alerts,
      problems: summary.problems,
      total: summary.results.length,
      fixing: guard.action === "continue",
      gaveUp: guard.reason === "max-tries" || guard.reason === "same-problems" ? guard.reason : undefined,
    });
    if (text) {
      await writeFile(".tinkr/last-alert.txt", text + "\n", "utf-8").catch(() => undefined);
      await (deps.alert ?? ((t) => sendAlert(t, (b) => onPath(b))))(text).catch(() => undefined);
    }

    if (guard.action === "continue") {
      return respond(tool, { kind: "continue", handback: `${summary.handback.trim()}\n\n${INSTRUCTIONS}` });
    }
    const n = summary.problems.length;
    const notes: string[] = [];
    if (guard.reason === "max-tries") notes.push(`Tinkr still sees ${plural(n)} after 3 tries, so it let the agent stop. Report: ${REPORT_PATH}`);
    if (guard.reason === "same-problems") notes.push(`Tinkr sees the same ${plural(n)} as last time, so it let the agent stop. Report: ${REPORT_PATH}`);
    if (summary.chromiumMissing) notes.push(CHROMIUM_MISSING);
    return respond(tool, { kind: "allow", note: notes.join("\n") || undefined });
  } catch (e) {
    return respond(tool, { kind: "allow", note: `Tinkr hit a problem and let the agent stop: ${(e as Error).message}` });
  }
}
