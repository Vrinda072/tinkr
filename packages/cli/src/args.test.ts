import { describe, expect, it } from "vitest";
import { parseArgs } from "./args.js";
import { TOOL_DEFS, TOOL_NAMES, hookCommand } from "./tools.js";

const err = (...argv: string[]) => parseArgs(argv).error;

describe("parseArgs: mistakes are reported in plain words", () => {
  const table: [string[], string][] = [
    [["check", "--message-file", "x.md"], "Unknown option for check: --message-file. Did you mean --message? check takes --message <file> and --app-url <url>."],
    [["check", "--message-file=x.md"], "Unknown option for check: --message-file. Did you mean --message? check takes --message <file> and --app-url <url>."],
    [["init", "--tool", "kiro"], "Unknown option for init: --tool. Did you mean --tools? init takes --tools <list> and --local."],
    [["init", "--locl"], "Unknown option for init: --locl. Did you mean --local? init takes --tools <list> and --local."],
    [["check", "--tools", "kiro"], "Unknown option for check: --tools. check takes --message <file> and --app-url <url>."],
    [["check", "-m", "x.md"], "Unknown option for check: -m. check takes --message <file> and --app-url <url>."],
    [["report", "--open"], "Unknown option for report: --open. report takes no options."],
    [["uninstall", "--local"], "Unknown option for uninstall: --local. uninstall takes no options."],
    [["companion", "--port", "1"], "Unknown option for companion: --port. companion takes no options."],
    [["hook", "kiro", "--local"], "Unknown option for hook: --local. hook takes no options."],
    [["--local"], "Unknown option: --local. Run tinkr --help to see the commands and options."],
    [["check", "--message"], "--message needs a file: tinkr check --message reply.md"],
    [["check", "--message="], "--message needs a file: tinkr check --message reply.md"],
    [["check", "--message", "--app-url", "http://localhost:1"], "--message needs a file: tinkr check --message reply.md"],
    [["check", "--app-url"], "--app-url needs a URL: tinkr check --app-url http://localhost:5173"],
    [["init", "--tools"], "--tools needs a list of tools: tinkr init --tools kiro,claude"],
    [["init", "--local=yes"], "--local doesn't take a value: use tinkr init --local."],
    [["check", "--message", "a.md", "--message", "b.md"], "--message was given twice. Give it once: tinkr check --message reply.md"],
    [["check", "--message=a.md", "--message", "b.md"], "--message was given twice. Give it once: tinkr check --message reply.md"],
    [["check", "reply.md"], "Unexpected word for check: reply.md. To check a saved message, use: tinkr check --message reply.md"],
    [["check", "--message", "a.md", "b.md"], "Unexpected word for check: b.md. To check a saved message, use: tinkr check --message b.md"],
    [["init", "kiro"], "Unexpected word for init: kiro. To set up one tool, use: tinkr init --tools kiro"],
    [["init", "now"], "Unexpected word for init: now. init takes --tools <list> and --local."],
    [["report", "now"], "Unexpected word for report: now. report takes no options."],
    [["uninstall", "now"], "Unexpected word for uninstall: now. uninstall takes no options."],
    [["hook", "kiro", "extra"], "Unexpected word for hook: extra. hook takes one tool: kiro, claude, codex or gemini."],
    [["--help=yes"], "--help doesn't take a value: use tinkr --help."],
  ];
  it.each(table)("%j", (argv, message) => {
    expect(err(...argv)).toBe(message);
  });
});

describe("parseArgs: valid command lines", () => {
  it("reads values with a space or =", () => {
    expect(parseArgs(["check", "--message", "r.md", "--app-url=http://localhost:1"]).values).toEqual({ message: "r.md", "app-url": "http://localhost:1" });
  });
  it("reads init options", () => {
    const a = parseArgs(["init", "--tools", "kiro,claude", "--local"]);
    expect(a.error).toBeUndefined();
    expect(a.values.tools).toBe("kiro,claude");
    expect(a.switches.has("local")).toBe(true);
  });
  it("allows a switch twice", () => {
    expect(err("init", "--local", "--local")).toBeUndefined();
  });
  it("keeps companion stop and hook <tool> as words", () => {
    expect(parseArgs(["companion", "stop"])).toMatchObject({ command: "companion", positional: ["stop"] });
    expect(parseArgs(["hook", "claude"])).toMatchObject({ command: "hook", positional: ["claude"] });
    expect(err("companion", "stop")).toBeUndefined();
  });
  it("accepts bare commands", () => {
    for (const c of ["init", "check", "report", "uninstall", "companion", "hook"]) expect(err(c)).toBeUndefined();
    expect(err()).toBeUndefined();
  });
  it("accepts --help/-h and --version/-v anywhere, and they win over other mistakes", () => {
    for (const argv of [["--help"], ["-h"], ["check", "--help"], ["check", "--bogus", "-h"], ["-v"], ["--version"], ["init", "--local=yes", "-v"], ["hook", "-h"]]) {
      expect(err(...argv)).toBeUndefined();
    }
    expect(parseArgs(["check", "-h"]).switches.has("help")).toBe(true);
    expect(parseArgs(["check", "--version"]).switches.has("version")).toBe(true);
  });
  it("leaves an unknown command for bin to report", () => {
    expect(parseArgs(["nope", "--x"]).command).toBe("nope");
    expect(err("nope", "--x")).toBeUndefined();
  });
});

describe("the hook commands init writes still parse", () => {
  const split = (s: string) => (s.match(/"[^"]*"|\S+/g) ?? []).map((t) => t.replace(/^"|"$/g, ""));
  const prefixes = [undefined, "node /abs/dist/tinkr.mjs", 'node "/my dir/dist/tinkr.mjs"', "/usr/local/bin/tinkr"];
  for (const tool of TOOL_NAMES) {
    for (const prefix of prefixes) {
      it(`${tool} with ${prefix ?? "npx"}`, () => {
        const command = hookCommand(tool, prefix);
        const words = split(command);
        const a = parseArgs(words.slice(words.lastIndexOf("hook")));
        expect(a.error).toBeUndefined();
        expect(a).toMatchObject({ command: "hook", positional: [tool] });
      });
    }
    it(`${tool}: the command init writes into its config file parses`, () => {
      for (const prefix of prefixes) {
        const cmd = hookCommand(tool, prefix);
        const written = JSON.stringify(TOOL_DEFS[tool].install({}, cmd));
        const found = [...written.matchAll(/"command":"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`) as string);
        expect(found).toEqual([cmd]);
        const words = split(found[0]!);
        expect(parseArgs(words.slice(words.lastIndexOf("hook"))).error).toBeUndefined();
      }
    });
  }
});
