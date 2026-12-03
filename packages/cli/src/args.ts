// A small argument parser: `tinkr <command> [positional...] [--flag value] [--switch]`.
// Each command accepts only its own options. Anything else comes back as a plain-words `error`.

import { cmd } from "./how.js";

export interface Args {
  command: string | undefined;
  positional: string[];
  /** `--name value` flags. */
  values: Record<string, string>;
  /** `--name` switches. */
  switches: Set<string>;
  /** Set when the command line was used wrongly. One plain line, ready to print on stderr. */
  error?: string;
}

interface Opt {
  name: string;
  kind: "value" | "switch";
  /** How help text writes it, e.g. `--message <file>`. */
  usage: string;
  /** For a missing value: "a file". */
  needs: string;
  /** For a missing value: an example command without the leading `tinkr` (cmd() adds the form that works). */
  example: string;
}

interface CommandDef {
  options: Opt[];
  /** A hint for a stray word after the command, when a better way exists. */
  wordHint?: (word: string) => string | undefined;
}

const tools: Opt = { name: "tools", kind: "value", usage: "--tools <list>", needs: "a list of tools", example: "init --tools kiro,claude" };
const local: Opt = { name: "local", kind: "switch", usage: "--local", needs: "", example: "init --local" };
const message: Opt = { name: "message", kind: "value", usage: "--message <file>", needs: "a file", example: "check --message reply.md" };
const appUrl: Opt = { name: "app-url", kind: "value", usage: "--app-url <url>", needs: "a URL", example: "check --app-url http://localhost:5173" };

const TOOL_WORDS = ["kiro", "claude", "codex", "gemini"];

export const COMMANDS: Record<string, CommandDef> = {
  init: { options: [tools, local], wordHint: (w) => (TOOL_WORDS.includes(w) ? `To set up one tool, use: ${cmd(`init --tools ${w}`)}` : undefined) },
  check: { options: [message, appUrl], wordHint: (w) => `To check a saved message, use: ${cmd(`check --message ${w}`)}` },
  companion: { options: [] },
  report: { options: [] },
  uninstall: { options: [] },
  hook: { options: [], wordHint: () => "hook takes one tool: kiro, claude, codex or gemini." },
  help: { options: [] },
  version: { options: [] },
  doctor: { options: [] },
};

/** Words allowed after a command (companion stop, hook <tool>). */
const POSITIONAL_OK: Record<string, number> = { companion: 1, hook: 1, help: 1 };

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length]!;
}

function closest(name: string, options: Opt[]): Opt | undefined {
  return options.find((o) => name.length >= 3 && (o.name.startsWith(name) || name.startsWith(o.name)))
    ?? options.find((o) => distance(name, o.name) <= 2);
}

function listUsage(command: string, options: Opt[]): string {
  if (options.length === 0) return `${command} takes no options.`;
  return `${command} takes ${options.map((o) => o.usage).join(" and ")}.`;
}

function unknownOption(command: string | undefined, flag: string, name: string): string {
  if (command === undefined) return `Unknown option: ${flag}. Run ${cmd("--help")} to see the commands and options.`;
  const options = COMMANDS[command]!.options;
  const near = closest(name, options);
  return `Unknown option for ${command}: ${flag}.${near ? ` Did you mean ${"--" + near.name}?` : ""} ${listUsage(command, options)}`;
}

/**
 * Rules:
 * - `--help`/`-h` and `--version`/`-v` work anywhere and win over every other mistake.
 * - A switch given a value (`--local=yes`) is an error. A switch given twice is fine.
 * - A value option given twice is an error (no silent "last one wins").
 * - `--name=value` and `--name value` both work. A missing, empty or option-looking value is an error.
 * - An unknown command is left for bin.ts to report, so its options are not checked.
 */
export function parseArgs(argv: readonly string[]): Args {
  const words: string[] = [];
  const values: Record<string, string> = {};
  const switches = new Set<string>();
  let error: string | undefined;
  let global = false;
  const fail = (message: string) => { error ??= message; };
  const isOption = (a: string) => a.startsWith("-") && a !== "-";

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!isOption(a)) { words.push(a); continue; }
    const long = a.startsWith("--");
    const eq = long ? a.indexOf("=") : -1;
    const flag = eq >= 0 ? a.slice(0, eq) : a;
    const name = long ? flag.slice(2) : flag.slice(1);
    const inline = eq >= 0 ? a.slice(eq + 1) : undefined;

    const globalName = flag === "-h" || flag === "--help" ? "help" : flag === "-v" || flag === "--version" ? "version" : undefined;
    if (globalName) {
      if (inline !== undefined) fail(`--${globalName} doesn't take a value: use ${cmd(`--${globalName}`)}.`);
      else { switches.add(globalName); global = true; }
      continue;
    }

    const command = words[0];
    const def = long && command !== undefined ? COMMANDS[command]?.options.find((o) => o.name === name) : undefined;
    if (!def) {
      if (command === undefined || command in COMMANDS) fail(unknownOption(command, flag, name));
      continue;
    }
    if (def.kind === "switch") {
      if (inline !== undefined) fail(`--${def.name} doesn't take a value: use ${cmd(def.example)}.`);
      else switches.add(def.name);
      continue;
    }
    let value = inline;
    if (value === undefined && argv[i + 1] !== undefined && !isOption(argv[i + 1]!)) value = argv[++i];
    if (value === undefined || value === "") fail(`--${def.name} needs ${def.needs}: ${cmd(def.example)}`);
    else if (def.name in values) fail(`--${def.name} was given twice. Give it once: ${cmd(def.example)}`);
    else values[def.name] = value;
  }

  const command = words[0];
  const positional = words.slice(1);
  if (command !== undefined && command in COMMANDS) {
    const allowed = POSITIONAL_OK[command] ?? 0;
    const stray = positional[allowed];
    if (stray !== undefined) {
      const hint = COMMANDS[command]!.wordHint?.(stray);
      fail(`Unexpected word for ${command}: ${stray}. ${hint ?? listUsage(command, COMMANDS[command]!.options)}`);
    }
  }
  const bad = command !== undefined && !(command in COMMANDS) ? undefined : error;
  const helpMistake = bad !== undefined && /^--(help|version) doesn't/.test(bad);
  return { command, positional, values, switches, ...(bad && (!global || helpMistake) ? { error: bad } : {}) };
}
