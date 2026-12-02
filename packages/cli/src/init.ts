// `tinkr init`: write config, checks, hooks and skill for each tool. Merges, never overwrites, and is
// idempotent. `tinkr uninstall`: remove the hooks and skill files that init added.

import { existsSync } from "node:fs";
import { mkdir, readFile, rm, rmdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CONFIG_PATH, detectConfig, readPackageJson, writeConfig } from "./config.js";
import { SKILL_MD } from "./embedded.js";
import { SEED_README, seedChecks } from "./seed.js";
import { AGENT_NAME, TOOL_DEFS, TOOL_NAMES, detectTools, hookCommand, onPath } from "./tools.js";
import type { ToolName } from "./tools.js";

export interface InitOptions {
  cwd: string;
  home: string;
  /** From --tools. Undefined: detect. */
  tools?: ToolName[];
  /** Prefix for the hook command instead of npx, e.g. `node /abs/dist/tinkr.mjs`. */
  commandPrefix?: string;
  which?: (bin: string) => boolean;
}

const GITIGNORE_LINE = ".tinkr/";

async function readText(file: string): Promise<string | null> {
  try {
    return await readFile(file, "utf-8");
  } catch {
    return null;
  }
}

/** Write only when the content changes. Returns true if it wrote. */
async function writeIfChanged(file: string, content: string): Promise<boolean> {
  if ((await readText(file)) === content) return false;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content, "utf-8");
  return true;
}

const asJson = (v: unknown): string => JSON.stringify(v, null, 2) + "\n";

type Parsed = { ok: true; json: Record<string, unknown> | null } | { ok: false };

async function readJsonFile(file: string): Promise<Parsed> {
  const text = await readText(file);
  if (text === null) return { ok: true, json: null };
  if (text.trim() === "") return { ok: true, json: {} };
  try {
    const v: unknown = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? { ok: true, json: v as Record<string, unknown> } : { ok: false };
  } catch {
    return { ok: false };
  }
}

export async function runInit(opts: InitOptions): Promise<string[]> {
  const { cwd } = opts;
  const lines: string[] = [];
  const which = opts.which ?? ((b: string) => onPath(b));

  // 1. Config and checks (never overwritten).
  const config = detectConfig(await readPackageJson(cwd));
  if (existsSync(path.join(cwd, CONFIG_PATH))) {
    lines.push(`${CONFIG_PATH}: kept as it is`);
  } else {
    await writeConfig(cwd, { ...config, companion: true });
    lines.push(`${CONFIG_PATH}: created (app ${config.appUrl}, tests ${config.testCommand ?? "none found"})`);
  }
  const checksFile = path.join(cwd, "tinkr/checks.json");
  if (existsSync(checksFile)) lines.push("tinkr/checks.json: kept as it is");
  else {
    await writeIfChanged(checksFile, seedChecks(config));
    lines.push("tinkr/checks.json: created with examples");
  }
  const readmeFile = path.join(cwd, "tinkr/README.md");
  if (!existsSync(readmeFile)) await writeIfChanged(readmeFile, SEED_README);

  // 2. .gitignore
  const ignoreFile = path.join(cwd, ".gitignore");
  const ignore = await readText(ignoreFile);
  if (ignore === null || !ignore.split(/\r?\n/).some((l) => l.trim() === GITIGNORE_LINE || l.trim() === ".tinkr")) {
    const base = ignore === null ? "" : ignore.endsWith("\n") || ignore === "" ? ignore : ignore + "\n";
    await writeFile(ignoreFile, `${base}${GITIGNORE_LINE}\n`, "utf-8");
    lines.push(`.gitignore: added ${GITIGNORE_LINE}`);
  }

  // 3. Tools
  let tools = opts.tools;
  let detectedNote = "";
  if (!tools || tools.length === 0) {
    const found = detectTools({ cwd, home: opts.home, which, exists: existsSync });
    tools = found.length > 0 ? found : [...TOOL_NAMES];
    detectedNote = found.length > 0 ? "" : "no AI tool found, so all four are set up";
  }
  if (detectedNote) lines.push(detectedNote);

  for (const name of TOOL_NAMES.filter((n) => tools!.includes(n))) {
    const def = TOOL_DEFS[name];
    const label = AGENT_NAME[name];
    const hookPath = path.join(cwd, def.hookFile);
    const parsed = await readJsonFile(hookPath);
    if (!parsed.ok) {
      lines.push(`${label}: left alone, ${def.hookFile} is not valid JSON. Fix it and run init again.`);
      continue;
    }
    const next = def.install(parsed.json ?? {}, hookCommand(name, opts.commandPrefix));
    const hookChanged = await writeIfChanged(hookPath, asJson(next));
    const skillChanged = await writeIfChanged(path.join(cwd, def.skillFile), SKILL_MD);
    const where = `${def.hookFile} and ${def.skillFile}`;
    lines.push(
      hookChanged || skillChanged
        ? `${label}: added the ${name === "gemini" ? "AfterAgent" : "Stop"} hook and the skill (${where})`
        : `${label}: already set up (${where})`,
    );
    if (name === "codex") lines.push("Codex: it will ask you to trust the new hook once. Say yes.");
  }
  lines.push("Next: start your app, then run: npx --yes github:Vrinda072/tinkr check");
  lines.push("The Tinkr island will appear in the bottom-right corner of your screen the first time your AI finishes. To see it now, run: npx github:Vrinda072/tinkr companion");
  return lines;
}

export async function runUninstall(cwd: string): Promise<string[]> {
  const lines: string[] = [];
  for (const name of TOOL_NAMES) {
    const def = TOOL_DEFS[name];
    const hookPath = path.join(cwd, def.hookFile);
    const parsed = await readJsonFile(hookPath);
    if (!parsed.ok || parsed.json === null) continue;
    const before = asJson(parsed.json);
    const next = def.remove(parsed.json);
    if (next === null) {
      await rm(hookPath, { force: true });
      lines.push(`${AGENT_NAME[name]}: removed ${def.hookFile}`);
    } else if (asJson(next) !== before) {
      await writeFile(hookPath, asJson(next), "utf-8");
      lines.push(`${AGENT_NAME[name]}: removed the Tinkr hook from ${def.hookFile}`);
    }
  }
  const seen = new Set<string>();
  for (const name of TOOL_NAMES) {
    const file = TOOL_DEFS[name].skillFile;
    if (seen.has(file)) continue;
    seen.add(file);
    const full = path.join(cwd, file);
    const text = await readText(full);
    if (text === null || !/^---\s*\nname:\s*tinkr\s*\n/.test(text)) continue;
    await rm(full, { force: true });
    await rmdir(path.dirname(full)).catch(() => undefined);
    lines.push(`removed ${file}`);
  }
  if (lines.length === 0) lines.push("Nothing to remove: Tinkr's hooks and skill files were not found.");
  else lines.push("Kept tinkr/ and .tinkr/.");
  return lines;
}
