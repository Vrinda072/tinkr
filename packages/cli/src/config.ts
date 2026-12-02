// tinkr/config.json: the app URL, the test command and the alert mode. `init` detects the first two.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const CONFIG_PATH = "tinkr/config.json";

export const ConfigSchema = z.object({
  appUrl: z.string().min(1).default("http://localhost:3000"),
  testCommand: z.string().min(1).nullable().default(null),
  alerts: z.enum(["notify", "all", "off"]).default("notify"),
  /** Start the desktop island (tinkr companion) from the hook. Written as true by init; absent means off. */
  companion: z.boolean().optional(),
  /** Built-in checks that work on any web app (the app loads, the named button exists and works, tests pass). On by default. */
  builtins: z.boolean().default(true),
  /** Tinkr for assistants: where the assistant's log is (a path or a glob). Absent: Tinkr looks in logs/, .logs/, transcripts/ and .tinkr/bot-state/. */
  bot: z.object({ log: z.string().min(1).optional() }).optional(),
});
export type Config = z.infer<typeof ConfigSchema>;

type Pkg = { scripts?: Record<string, unknown>; dependencies?: Record<string, unknown>; devDependencies?: Record<string, unknown> };

function asPkg(value: unknown): Pkg {
  return value && typeof value === "object" ? (value as Pkg) : {};
}

function scriptText(pkg: Pkg, name: string): string {
  const s = pkg.scripts?.[name];
  return typeof s === "string" ? s : "";
}

/** Port from a dev (or start) script, else 5173 for Vite, else 3000. */
export function detectAppUrl(pkgJson: unknown): string {
  const pkg = asPkg(pkgJson);
  for (const name of ["dev", "start"]) {
    const text = scriptText(pkg, name);
    const m = /(?:--port|-p)(?:=|\s+)(\d{2,5})\b/.exec(text) ?? /\bPORT=(\d{2,5})\b/.exec(text);
    if (m) return `http://localhost:${m[1]}`;
  }
  const usesVite =
    "vite" in (pkg.dependencies ?? {}) ||
    "vite" in (pkg.devDependencies ?? {}) ||
    Object.values(pkg.scripts ?? {}).some((s) => typeof s === "string" && /\bvite\b/.test(s));
  return usesVite ? "http://localhost:5173" : "http://localhost:3000";
}

/** `npm test` when package.json has a real test script, else null. */
export function detectTestCommand(pkgJson: unknown): string | null {
  const test = scriptText(asPkg(pkgJson), "test").trim();
  if (!test || /no test specified/i.test(test)) return null;
  return "npm test";
}

export async function readPackageJson(cwd: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path.join(cwd, "package.json"), "utf-8"));
  } catch {
    return null;
  }
}

export function detectConfig(pkgJson: unknown): Config {
  return { appUrl: detectAppUrl(pkgJson), testCommand: detectTestCommand(pkgJson), alerts: "notify", builtins: true };
}

/** A missing or broken file gives the defaults, so a typo in config never stops a check. */
export async function loadConfig(cwd: string): Promise<Config> {
  try {
    return ConfigSchema.parse(JSON.parse(await readFile(path.join(cwd, CONFIG_PATH), "utf-8")));
  } catch {
    return ConfigSchema.parse({});
  }
}

export async function writeConfig(cwd: string, config: Config): Promise<void> {
  const file = path.join(cwd, CONFIG_PATH);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(config, null, 2) + "\n", "utf-8");
}
