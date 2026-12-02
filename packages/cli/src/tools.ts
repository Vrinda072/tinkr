// The four AI tools Tinkr hooks into: where each keeps its hook file, how Tinkr's entry looks,
// and how to add or remove it without touching anything else. All merge functions are pure.

import { accessSync, constants } from "node:fs";
import path from "node:path";

export type ToolName = "kiro" | "claude" | "codex" | "gemini";
export const TOOL_NAMES: readonly ToolName[] = ["kiro", "claude", "codex", "gemini"];

export const AGENT_NAME: Record<ToolName, string> = { kiro: "Kiro", claude: "Claude", codex: "Codex", gemini: "Gemini" };

export const HOOK_NAME = "Tinkr checks the agent's claims";
export const NPX_PREFIX = "npx --yes github:Vrinda072/tinkr";
const TIMEOUT_SECONDS = 180;

export function isToolName(s: string): s is ToolName {
  return (TOOL_NAMES as readonly string[]).includes(s);
}

/** The command a hook runs. `prefix` replaces the npx form (--local, or TINKR_BIN). */
export function hookCommand(tool: ToolName, prefix: string = NPX_PREFIX): string {
  return `${prefix} hook ${tool}`;
}

/** True for a command that runs `tinkr hook <tool>` (npx, a local path or tinkr.mjs). */
export function isTinkrCommand(command: unknown): boolean {
  return typeof command === "string" && /\btinkr(?:\.mjs)?["']?\s+hook\s+(?:kiro|claude|codex|gemini)\b/.test(command);
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

export interface ToolDef {
  name: ToolName;
  /** Project-relative hook file. */
  hookFile: string;
  /** Project-relative skill file. */
  skillFile: string;
  /** Folder in the project that means "this tool is used here". */
  folder: string;
  /** Command on PATH that means "this tool is installed" (null: none). */
  binary: string | null;
  /** Home-relative folder that also counts (Codex). */
  homeFolder?: string;
  /** Add (or replace) Tinkr's hook in a parsed hook file. */
  install(file: Json, command: string): Json;
  /** Remove Tinkr's hook. Returns null when nothing but Tinkr was in the file. */
  remove(file: Json): Json | null;
}

// --- Kiro: { version, hooks: [ { name, trigger, timeout, action: { type, command } } ] } -----
const kiro: ToolDef = {
  name: "kiro",
  hookFile: ".kiro/hooks/tinkr.json",
  skillFile: ".kiro/skills/tinkr/SKILL.md",
  folder: ".kiro",
  binary: "kiro-cli",
  install(file, command) {
    const all = Array.isArray(file.hooks) ? file.hooks : [];
    const isOurs = (h: unknown): boolean => isObject(h) && isObject(h.action) && isTinkrCommand(h.action.command);
    const entry = { name: HOOK_NAME, trigger: "Stop", timeout: TIMEOUT_SECONDS, action: { type: "command", command } };
    const mine = all.filter(isOurs);
    if (mine.length === 1 && JSON.stringify(mine[0]) === JSON.stringify(entry)) return file; // already there
    const others = all.filter((h) => !isOurs(h));
    return { version: "v1", ...file, hooks: [...others, entry] };
  },
  remove(file) {
    if (!Array.isArray(file.hooks)) return file;
    const rest = file.hooks.filter((h) => !isTinkrCommand(isObject(h) && isObject(h.action) ? h.action.command : undefined));
    if (rest.length === 0 && Object.keys(file).every((k) => k === "version" || k === "hooks")) return null;
    return { ...file, hooks: rest };
  },
};

// --- Claude Code, Codex, Gemini: { hooks: { <Event>: [ { hooks: [ { type, command, ... } ] } ] } } ---
function groupedHooks(
  name: ToolName, hookFile: string, folder: string, event: string,
  entry: (command: string) => Json,
  extra: Pick<ToolDef, "skillFile" | "binary" | "homeFolder">,
): ToolDef {
  const strip = (file: Json): { groups: unknown[] } => {
    const hooks = isObject(file.hooks) ? file.hooks : {};
    const groups = Array.isArray(hooks[event]) ? (hooks[event] as unknown[]) : [];
    const kept: unknown[] = [];
    for (const g of groups) {
      if (!isObject(g) || !Array.isArray(g.hooks)) { kept.push(g); continue; }
      const inner = g.hooks.filter((h) => !(isObject(h) && isTinkrCommand(h.command)));
      if (inner.length > 0) kept.push({ ...g, hooks: inner });
    }
    return { groups: kept };
  };
  return {
    name, hookFile, folder, ...extra,
    install(file, command) {
      const existing = ((isObject(file.hooks) && Array.isArray(file.hooks[event]) ? file.hooks[event] : []) as unknown[])
        .flatMap((g) => (isObject(g) && Array.isArray(g.hooks) ? g.hooks : []))
        .filter((h) => isObject(h) && isTinkrCommand(h.command));
      if (existing.length === 1 && JSON.stringify(existing[0]) === JSON.stringify(entry(command))) return file; // already there
      const { groups } = strip(file);
      const hooks = isObject(file.hooks) ? file.hooks : {};
      return { ...file, hooks: { ...hooks, [event]: [...groups, { hooks: [entry(command)] }] } };
    },
    remove(file) {
      const { groups } = strip(file);
      const hooks: Json = { ...(isObject(file.hooks) ? file.hooks : {}) };
      if (groups.length > 0) hooks[event] = groups;
      else delete hooks[event];
      const next: Json = { ...file };
      if (Object.keys(hooks).length > 0) next.hooks = hooks;
      else delete next.hooks;
      return Object.keys(next).length === 0 ? null : next;
    },
  };
}

const claude = groupedHooks("claude", ".claude/settings.json", ".claude", "Stop",
  (command) => ({ type: "command", command, timeout: TIMEOUT_SECONDS }),
  { skillFile: ".claude/skills/tinkr/SKILL.md", binary: "claude" });

const codex = groupedHooks("codex", ".codex/hooks.json", ".codex", "Stop",
  (command) => ({ type: "command", command, timeout: TIMEOUT_SECONDS }),
  { skillFile: ".agents/skills/tinkr/SKILL.md", binary: null, homeFolder: ".codex" });

const gemini = groupedHooks("gemini", ".gemini/settings.json", ".gemini", "AfterAgent",
  (command) => ({ name: "tinkr", type: "command", command, timeout: TIMEOUT_SECONDS * 1000 }),
  { skillFile: ".agents/skills/tinkr/SKILL.md", binary: "gemini" });

export const TOOL_DEFS: Record<ToolName, ToolDef> = { kiro, claude, codex, gemini };

/** Is `bin` on PATH? */
export function onPath(bin: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const exts = process.platform === "win32" ? (env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";") : [""];
  for (const dir of (env.PATH ?? "").split(path.delimiter).filter(Boolean)) {
    for (const ext of exts) {
      try {
        accessSync(path.join(dir, bin + ext), constants.X_OK);
        return true;
      } catch {
        // not here
      }
    }
  }
  return false;
}

export interface DetectDeps {
  exists(absolutePath: string): boolean;
  which(bin: string): boolean;
  cwd: string;
  home: string;
}

/** Tools found in this project or on this computer. */
export function detectTools(deps: DetectDeps): ToolName[] {
  return TOOL_NAMES.filter((name) => {
    const t = TOOL_DEFS[name];
    return (
      deps.exists(path.join(deps.cwd, t.folder)) ||
      (t.binary !== null && deps.which(t.binary)) ||
      (t.homeFolder !== undefined && deps.exists(path.join(deps.home, t.homeFolder)))
    );
  });
}
