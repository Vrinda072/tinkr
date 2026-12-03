// Bin-level checks on dist/tinkr.mjs (run `npm run build` first): exit codes and stderr lines.

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { messageFileProblem } from "./check.js";

const bundle = fileURLToPath(new URL("../../../dist/tinkr.mjs", import.meta.url));
let dir: string;
beforeAll(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), "tinkr-opts-"));
  writeFileSync(path.join(dir, "reply.md"), "## Assistant\nHello.\n");
  mkdirSync(path.join(dir, "a-folder"));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// TINKR_BIN fixes the form the hints use, so these lines do not depend on where the repo is checked out.
const run = (...argv: string[]) => spawnSync(process.execPath, [bundle, ...argv], { encoding: "utf-8", cwd: dir, input: "", env: { ...process.env, TINKR_BIN: "tinkr" } });

describe("tinkr with wrong options", () => {
  const table: [string[], string][] = [
    [["check", "--message-file", "reply.md"], "Unknown option for check: --message-file. Did you mean --message? check takes --message <file> and --app-url <url>.\n"],
    [["check", "--message"], "--message needs a file: tinkr check --message reply.md\n"],
    [["check", "--message", "nope.md"], "Can't read nope.md: no such file.\n"],
    [["check", "--message", "a-folder"], "Can't read a-folder: it is a folder, not a file.\n"],
    [["check", "reply.md"], "Unexpected word for check: reply.md. To check a saved message, use: tinkr check --message reply.md\n"],
    [["init", "--local=yes"], "--local doesn't take a value: use tinkr init --local.\n"],
    [["init", "--tool", "kiro"], "Unknown option for init: --tool. Did you mean --tools? init takes --tools <list> and --local.\n"],
    [["report", "--x"], "Unknown option for report: --x. report takes no options.\n"],
    [["hook", "kiro", "--x"], "Unknown option for hook: --x. hook takes no options.\n"],
  ];
  it.each(table)("%j exits 1 with one plain line", (argv, line) => {
    const r = run(...argv);
    expect(r.status).toBe(1);
    expect(r.stderr).toBe(line);
    expect(r.stdout).toBe("");
  });
  it("does not run the check or write anything when the message file is missing", () => {
    run("check", "--message", "nope.md");
    expect(existsSync(path.join(dir, ".tinkr"))).toBe(false);
  });
  it("init with a wrong option writes nothing", () => {
    run("init", "--tool", "kiro");
    expect(existsSync(path.join(dir, ".kiro"))).toBe(false);
    expect(existsSync(path.join(dir, "tinkr"))).toBe(false);
  });
});

describe("tinkr still works", () => {
  it("--help and -v work after a command", () => {
    expect(run("check", "--help").status).toBe(0);
    expect(run("check", "--help").stdout).toContain("Usage: tinkr");
    expect(run("init", "-v").stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });
  it("hooks for every tool allow the stop silently", () => {
    for (const tool of ["kiro", "claude", "codex", "gemini"]) {
      const r = run("hook", tool);
      expect(r.status).toBe(0);
      expect(r.stderr).toBe("");
    }
  });
});

describe("messageFileProblem", () => {
  it("is null for a readable file and plain words otherwise", async () => {
    expect(await messageFileProblem(path.join(dir, "reply.md"))).toBeNull();
    expect(await messageFileProblem("missing.md")).toBe("Can't read missing.md: no such file.");
    expect(await messageFileProblem(dir)).toBe(`Can't read ${dir}: it is a folder, not a file.`);
  });
});

describe("hints use the form that works for how Tinkr was run", () => {
  const bare = (env: NodeJS.ProcessEnv, ...argv: string[]) =>
    spawnSync(process.execPath, [bundle, ...argv], { encoding: "utf-8", cwd: dir, input: "", env: { ...process.env, TINKR_BIN: undefined, ...env } });
  const clean = (env: NodeJS.ProcessEnv) => { const e = { ...process.env, ...env }; if (env.TINKR_BIN === undefined) delete e.TINKR_BIN; return e; };

  it("run from a checkout: node <path>", () => {
    const r = spawnSync(process.execPath, [bundle, "report"], { encoding: "utf-8", cwd: dir, env: clean({}) });
    expect(r.status).toBe(1);
    expect(r.stderr).toBe(`No report yet (.tinkr/report.html). Run: node ${bundle} check\n`);
  });
  it("TINKR_BIN is used as given", () => {
    const r = bare({ TINKR_BIN: "npx --yes github:Vrinda072/tinkr" }, "report");
    expect(r.stderr).toBe("No report yet (.tinkr/report.html). Run: npx --yes github:Vrinda072/tinkr check\n");
    expect(bare({ TINKR_BIN: "npx --yes github:Vrinda072/tinkr" }, "check", "reply.md").stderr).toContain("use: npx --yes github:Vrinda072/tinkr check --message reply.md");
  });
});

describe("tinkr doctor", () => {
  it("in a folder with no hook and nothing running: PROBLEM lines and exit 1", () => {
    const r = run("doctor");
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/^ok {7}Node \d+\./m);
    expect(r.stdout).toMatch(/^PROBLEM {2}No AI tool hook is installed in this project\. Run: tinkr init$/m);
    expect(r.stdout).toContain("Tinkr isn't ready yet.");
  });
});
