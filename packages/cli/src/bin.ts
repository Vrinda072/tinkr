// The `tinkr` command. Everything the user types lands here.

import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "./args.js";
import { messageFileProblem, runCheck } from "./check.js";
import { startCompanion, stopCompanion } from "./companion.js";
import { runDoctor } from "./doctor.js";
import { HELP, VERSION } from "./help.js";
import { howRun, setHow } from "./how.js";
import { runHook } from "./hook.js";
import { runInit, runUninstall } from "./init.js";
import { runReport } from "./report-cmd.js";
import { TOOL_NAMES, isToolName, onPath } from "./tools.js";
import type { ToolName } from "./tools.js";
import { cmd } from "./how.js";

function write(stream: NodeJS.WriteStream, text: string): Promise<void> {
  return text === "" ? Promise.resolve() : new Promise((resolve) => stream.write(text, () => resolve()));
}

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return "";
  const chunks: Buffer[] = [];
  const read = (async () => {
    for await (const c of process.stdin) chunks.push(c as Buffer);
  })();
  await Promise.race([read, new Promise((r) => setTimeout(r, 3000))]);
  return Buffer.concat(chunks).toString("utf-8");
}

/** The text before `hook <tool>` in the commands init writes. */
function commandPrefix(env: NodeJS.ProcessEnv, local: boolean): string | undefined {
  if (env.TINKR_BIN) return env.TINKR_BIN;
  if (!local) return undefined;
  const file = fileURLToPath(import.meta.url);
  return `node ${/[\s"'$`\\]/.test(file) ? JSON.stringify(file) : file}`;
}

async function main(argv: string[]): Promise<number> {
  setHow(howRun({ env: process.env, script: process.argv[1] ?? "", onPath: (b) => onPath(b) }));
  const args = parseArgs(argv);
  if (args.error) {
    await write(process.stderr, args.error + "\n");
    return 1;
  }
  const out = (lines: string[]) => write(process.stdout, lines.join("\n") + "\n");

  if (args.switches.has("version") || args.command === "version") {
    await write(process.stdout, VERSION + "\n");
    return 0;
  }
  if (args.switches.has("help") || args.command === "help" || args.command === undefined) {
    await write(process.stdout, HELP);
    return 0;
  }

  const cwd = process.cwd();
  switch (args.command) {
    case "init": {
      let tools: ToolName[] | undefined;
      if (args.values.tools !== undefined) {
        const asked = args.values.tools.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
        const bad = asked.filter((t) => !isToolName(t));
        if (bad.length > 0) {
          await write(process.stderr, `Unknown tool: ${bad.join(", ")}. Use any of: ${TOOL_NAMES.join(", ")}.\n`);
          return 1;
        }
        tools = asked as ToolName[];
      }
      await out(await runInit({ cwd, home: homedir(), tools, commandPrefix: commandPrefix(process.env, args.switches.has("local")) }));
      return 0;
    }
    case "uninstall":
      await out(await runUninstall(cwd));
      return 0;
    case "check": {
      const problem = args.values.message === undefined ? null : await messageFileProblem(args.values.message);
      if (problem) {
        await write(process.stderr, problem + "\n");
        return 1;
      }
      await out(await runCheck({ cwd, message: args.values.message, appUrl: args.values["app-url"] }));
      return 0;
    }
    case "companion":
      if (args.positional[0] === "stop") await out([await stopCompanion(cwd)]);
      else if (args.positional.length > 0) {
        await write(process.stderr, `Unknown option: ${args.positional[0]}. Use: ${cmd("companion")}, or ${cmd("companion stop")}.\n`);
        return 1;
      } else await out([(await startCompanion(cwd)).line]);
      return 0;
    case "doctor": {
      const r = await runDoctor(cwd);
      await out(r.lines);
      return r.ok ? 0 : 1;
    }
    case "report": {
      const r = runReport(cwd);
      await write(r.ok ? process.stdout : process.stderr, r.line + "\n");
      return r.ok ? 0 : 1;
    }
    case "hook": {
      const tool = args.positional[0];
      if (!tool || !isToolName(tool)) {
        await write(process.stderr, `${cmd("hook")} needs a tool: ${TOOL_NAMES.join(", ")}.\n`);
        return 1;
      }
      const result = await runHook(tool, { stdin: await readStdin(), cwd });
      await write(process.stdout, result.stdout);
      await write(process.stderr, result.stderr);
      return result.exitCode;
    }
    default:
      await write(process.stderr, `Unknown command: ${args.command}\n\n${HELP}`);
      return 1;
  }
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  async (error: unknown) => {
    await write(process.stderr, `Tinkr crashed: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  },
);
