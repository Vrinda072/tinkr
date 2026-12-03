// `tinkr doctor`: is this project ready for Tinkr? Plain lines, exit 0 when everything is fine, 1 otherwise.
// diagnose() is pure (facts in, lines out); gatherFacts() does the real looking.

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { findBotLog } from "@tinkr/bot";
import { CHROMIUM_MISSING, FALLBACK_PORTS, chromiumInstalled, probeUrl, resolveAppUrl } from "@tinkr/web";
import { loadConfig } from "./config.js";
import { cmd } from "./how.js";
import { TOOL_DEFS, TOOL_NAMES, AGENT_NAME, isTinkrCommand, onPath } from "./tools.js";
import type { ToolName } from "./tools.js";

export interface HookFact {
  tool: ToolName;
  file: string;
  /** The command the hook runs, or null when the file has no Tinkr hook. */
  command: string | null;
  /** Whether that command points at something that runs, and why not. */
  runs: boolean;
  why?: string;
}

export interface Facts {
  node: string;
  appUrl: string;
  /** The address that answered (the configured one or a common port), or null. */
  answering: string | null;
  tried: string[];
  chromium: boolean;
  hooks: HookFact[];
  botLog: string[] | null;
  companion: boolean;
  configFound: boolean;
}

const ok = (text: string): string => `ok       ${text}`;
const bad = (text: string): string => `PROBLEM  ${text}`;
const info = (text: string): string => `info     ${text}`;

export function diagnose(f: Facts): { lines: string[]; ok: boolean } {
  const lines: string[] = [];
  let fine = true;
  const problem = (text: string): void => { fine = false; lines.push(bad(text)); };

  const major = Number(f.node.split(".")[0]);
  if (major >= 20) lines.push(ok(`Node ${f.node} (Tinkr needs 20 or newer).`));
  else problem(`Node ${f.node} is too old. Tinkr needs Node 20 or newer.`);

  if (!f.configFound) lines.push(info(`No tinkr/config.json yet, so Tinkr guesses your app is at ${f.appUrl}. Run: ${cmd("init")}`));
  if (f.answering === f.appUrl) lines.push(ok(`Your app answers at ${f.appUrl}.`));
  else if (f.answering) lines.push(ok(`Your app isn't answering at ${f.appUrl}, but something answers at ${f.answering}, so Tinkr uses that. Set "appUrl" in tinkr/config.json to stop this.`));
  else problem(`Nothing answers at ${f.appUrl} or on the usual ports (${f.tried.map((t) => t.replace("http://localhost:", "")).join(", ")}). Start your app (for example: npm run dev).`);

  if (f.chromium) lines.push(ok("Chromium is installed."));
  else problem(CHROMIUM_MISSING);

  const installed = f.hooks.filter((h) => h.command !== null);
  if (installed.length === 0) problem(`No AI tool hook is installed in this project. Run: ${cmd("init")}`);
  for (const h of installed) {
    const where = `${AGENT_NAME[h.tool]} (${TOOL_DEFS[h.tool].hookFile})`;
    if (h.runs) lines.push(ok(`${where}: the hook runs "${h.command}".`));
    else problem(`${where}: the hook runs "${h.command}", but ${h.why ?? "that doesn't run here"}. Run: ${cmd("init")}`);
  }

  if (f.botLog === null) lines.push(info("No assistant log found, so Tinkr for AI assistants stays quiet. (It looks in logs/, .logs/, transcripts/ and .tinkr/bot-state/.)"));
  else lines.push(ok(`Assistant log found: ${f.botLog.join(", ")}.`));
  lines.push(info(`The companion island is ${f.companion ? "on" : "off"} (the "companion" setting in tinkr/config.json).`));

  lines.push("", fine ? "All good. Tinkr is ready." : "Tinkr isn't ready yet. Fix the PROBLEM lines above.");
  return { lines, ok: fine };
}

/** Does the command a hook runs point at something that exists? Never runs it. */
export function hookRuns(command: string, exists: (p: string) => boolean, which: (b: string) => boolean): { runs: boolean; why?: string } {
  const words = command.match(/"[^"]*"|\S+/g)?.map((w) => w.replace(/^"|"$/g, "")) ?? [];
  const first = words[0] ?? "";
  if (first === "node") {
    const file = words[1] ?? "";
    return exists(file) ? { runs: true } : { runs: false, why: `${file || "the file"} doesn't exist` };
  }
  if (first === "npx") return which("npx") ? { runs: true } : { runs: false, why: "npx isn't on your PATH" };
  if (first === "tinkr") return which("tinkr") ? { runs: true } : { runs: false, why: "tinkr isn't on your PATH" };
  return exists(first) || which(first) ? { runs: true } : { runs: false, why: `${first || "it"} wasn't found` };
}

async function commandOf(cwd: string, tool: ToolName): Promise<string | null> {
  try {
    const text = await readFile(path.join(cwd, TOOL_DEFS[tool].hookFile), "utf-8");
    const found: string[] = [];
    JSON.parse(text, (_k, v) => { if (typeof v === "string" && isTinkrCommand(v)) found.push(v); return v; });
    return found[0] ?? null;
  } catch {
    return null;
  }
}

export async function gatherFacts(cwd: string): Promise<Facts> {
  const config = await loadConfig(cwd);
  const resolved = await resolveAppUrl(config.appUrl, probeUrl, FALLBACK_PORTS);
  const hooks: HookFact[] = [];
  for (const tool of TOOL_NAMES) {
    const command = await commandOf(cwd, tool);
    hooks.push({ tool, file: TOOL_DEFS[tool].hookFile, command, ...(command ? hookRuns(command, existsSync, (b) => onPath(b)) : { runs: false }) });
  }
  const log = await findBotLog(cwd, config.bot?.log).catch(() => null);
  return {
    node: process.versions.node, appUrl: config.appUrl, answering: resolved.url, tried: resolved.tried,
    chromium: await chromiumInstalled(), hooks, botLog: log ? log.files.map((f) => f.file) : null,
    companion: config.companion === true, configFound: existsSync(path.join(cwd, "tinkr/config.json")),
  };
}

export async function runDoctor(cwd: string): Promise<{ lines: string[]; ok: boolean }> {
  return diagnose(await gatherFacts(cwd));
}
