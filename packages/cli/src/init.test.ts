import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setHow } from "./how.js";
import { SKILL_MD } from "./embedded.js";
import { runInit, runUninstall } from "./init.js";
import { removeDir, tmp } from "./test-helpers.js";

const NPX = "npx --yes github:Vrinda072/tinkr";
let dir: string;
let home: string;
beforeEach(async () => {
  dir = await tmp();
  home = await tmp("tinkr-home-");
});
afterEach(async () => {
  await removeDir(dir);
  await removeDir(home);
});

const init = (tools?: Parameters<typeof runInit>[0]["tools"], prefix?: string) =>
  runInit({ cwd: dir, home, tools, commandPrefix: prefix, which: () => false });
const read = (f: string) => readFile(path.join(dir, f), "utf-8");
const json = async (f: string) => JSON.parse(await read(f)) as Record<string, unknown>;

/** Every file under dir, as { relative path: content }. */
async function snapshot(root = dir, rel = ""): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const e of await readdir(path.join(root, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (e.isDirectory()) Object.assign(out, await snapshot(root, r));
    else out[r] = await readFile(path.join(root, r), "utf-8");
  }
  return out;
}

describe("init: tool files", () => {
  it("writes each tool's hook in its exact format when its folder exists", async () => {
    for (const f of [".kiro", ".claude", ".codex", ".gemini"]) await mkdir(path.join(dir, f));
    const lines = await init();
    expect(await json(".kiro/hooks/tinkr.json")).toEqual({
      version: "v1",
      hooks: [{ name: "Tinkr checks the agent's claims", trigger: "Stop", timeout: 180, action: { type: "command", command: `${NPX} hook kiro` } }],
    });
    expect(await json(".claude/settings.json")).toEqual({
      hooks: { Stop: [{ hooks: [{ type: "command", command: `${NPX} hook claude`, timeout: 180 }] }] },
    });
    expect(await json(".codex/hooks.json")).toEqual({
      hooks: { Stop: [{ hooks: [{ type: "command", command: `${NPX} hook codex`, timeout: 180 }] }] },
    });
    expect(await json(".gemini/settings.json")).toEqual({
      hooks: { AfterAgent: [{ hooks: [{ name: "tinkr", type: "command", command: `${NPX} hook gemini`, timeout: 180000 }] }] },
    });
    for (const f of [".kiro", ".claude", ".agents"]) expect(await read(`${f}/skills/tinkr/SKILL.md`)).toBe(SKILL_MD);
    for (const name of ["Kiro", "Claude", "Codex", "Gemini"]) expect(lines.filter((l) => l.startsWith(`${name}:`)).length).toBeGreaterThan(0);
    expect(lines.join("\n")).toMatch(/Codex: .*trust/);
  });

  it("only sets up the detected tools", async () => {
    await mkdir(path.join(dir, ".claude"));
    await init();
    expect(existsSync(path.join(dir, ".claude/settings.json"))).toBe(true);
    for (const f of [".kiro/hooks/tinkr.json", ".codex/hooks.json", ".gemini/settings.json", ".agents"]) expect(existsSync(path.join(dir, f))).toBe(false);
  });

  it("detects a tool on PATH, and Codex by ~/.codex", async () => {
    await mkdir(path.join(home, ".codex"));
    await runInit({ cwd: dir, home, which: (b) => b === "gemini" });
    expect(existsSync(path.join(dir, ".gemini/settings.json"))).toBe(true);
    expect(existsSync(path.join(dir, ".codex/hooks.json"))).toBe(true);
    expect(existsSync(path.join(dir, ".claude"))).toBe(false);
  });

  it("installs all four when nothing is detected", async () => {
    const lines = await init();
    for (const f of [".kiro/hooks/tinkr.json", ".claude/settings.json", ".codex/hooks.json", ".gemini/settings.json"]) expect(existsSync(path.join(dir, f))).toBe(true);
    expect(lines.join("\n")).toContain("all four");
  });

  it("--tools overrides detection", async () => {
    await mkdir(path.join(dir, ".kiro"));
    await init(["gemini"]);
    expect(existsSync(path.join(dir, ".gemini/settings.json"))).toBe(true);
    expect(existsSync(path.join(dir, ".kiro/hooks/tinkr.json"))).toBe(false);
  });

  it("uses a local command prefix instead of npx", async () => {
    await init(["claude"], "node /abs/dist/tinkr.mjs");
    const s = await json(".claude/settings.json");
    expect(JSON.stringify(s)).toContain("node /abs/dist/tinkr.mjs hook claude");
    expect(JSON.stringify(s)).not.toContain("npx");
  });
});

describe("init: merging", () => {
  const claudeBefore = {
    permissions: { allow: ["Bash(ls)"] },
    hooks: {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo pre" }] }],
      Stop: [{ hooks: [{ type: "command", command: "echo other-stop" }] }],
    },
  };
  const geminiBefore = {
    theme: "dark",
    hooks: { AfterAgent: [{ hooks: [{ name: "mine", type: "command", command: "echo mine", timeout: 5000 }] }], BeforeTool: [] },
  };

  it("keeps other keys and other hooks in .claude/settings.json and .gemini/settings.json", async () => {
    await mkdir(path.join(dir, ".claude"));
    await mkdir(path.join(dir, ".gemini"));
    await writeFile(path.join(dir, ".claude/settings.json"), JSON.stringify(claudeBefore, null, 2));
    await writeFile(path.join(dir, ".gemini/settings.json"), JSON.stringify(geminiBefore, null, 2));
    await init(["claude", "gemini"]);
    const c = (await json(".claude/settings.json")) as typeof claudeBefore & { hooks: { Stop: unknown[] } };
    expect(c.permissions).toEqual(claudeBefore.permissions);
    expect(c.hooks.PreToolUse).toEqual(claudeBefore.hooks.PreToolUse);
    expect(c.hooks.Stop[0]).toEqual(claudeBefore.hooks.Stop[0]);
    expect(c.hooks.Stop).toHaveLength(2);
    const g = (await json(".gemini/settings.json")) as typeof geminiBefore & { hooks: { AfterAgent: unknown[] } };
    expect(g.theme).toBe("dark");
    expect(g.hooks.BeforeTool).toEqual([]);
    expect(g.hooks.AfterAgent[0]).toEqual(geminiBefore.hooks.AfterAgent[0]);
    expect(g.hooks.AfterAgent).toHaveLength(2);
  });

  it("keeps another hook that shares Tinkr's group", async () => {
    await mkdir(path.join(dir, ".codex"));
    const before = { hooks: { Stop: [{ hooks: [{ type: "command", command: "echo a" }, { type: "command", command: "echo b" }] }] } };
    await writeFile(path.join(dir, ".codex/hooks.json"), JSON.stringify(before));
    await init(["codex"]);
    await runUninstall(dir);
    expect(await json(".codex/hooks.json")).toEqual(before);
  });

  it("keeps other Kiro hooks in the same file", async () => {
    await mkdir(path.join(dir, ".kiro/hooks"), { recursive: true });
    const other = { name: "Lint", trigger: "Stop", timeout: 30, action: { type: "command", command: "npm run lint" } };
    await writeFile(path.join(dir, ".kiro/hooks/tinkr.json"), JSON.stringify({ version: "v1", hooks: [other] }));
    await init(["kiro"]);
    const k = (await json(".kiro/hooks/tinkr.json")) as { hooks: unknown[] };
    expect(k.hooks).toHaveLength(2);
    expect(k.hooks[0]).toEqual(other);
  });

  it("running init twice changes nothing, with or without existing settings", async () => {
    await mkdir(path.join(dir, ".claude"));
    await writeFile(path.join(dir, ".claude/settings.json"), JSON.stringify(claudeBefore, null, 2));
    await writeFile(path.join(dir, ".gitignore"), "node_modules\n");
    await writeFile(path.join(dir, "package.json"), JSON.stringify({ scripts: { dev: "vite", test: "vitest" } }));
    await init();
    const first = await snapshot();
    const lines = await init();
    expect(await snapshot()).toEqual(first);
    expect(lines.join("\n")).toContain("already set up");
  });

  it("tells the person where the crew will appear and how to see them now", async () => {
    try {
      for (const how of [NPX, "node /repo/dist/tinkr.mjs", "npx tinkr"]) {
        setHow(how);
        const lines = await init(["claude"]);
        expect(lines).toContain(`Next: start your app, then run: ${how} check`);
        expect(lines).toContain(`The Tinkr island will appear in the bottom-right corner of your screen the first time your AI finishes. To see it now, run: ${how} companion`);
      }
    } finally { setHow("tinkr"); }
  });

  it("replaces an old npx command with the local one, without duplicating", async () => {
    await init(["claude"]);
    await init(["claude"], "node /abs/dist/tinkr.mjs");
    const s = JSON.stringify(await json(".claude/settings.json"));
    expect(s.match(/hook claude/g)).toHaveLength(1);
    expect(s).toContain("node /abs/dist/tinkr.mjs");
  });

  it("leaves a settings file that is not valid JSON alone and says so", async () => {
    await mkdir(path.join(dir, ".gemini"));
    await writeFile(path.join(dir, ".gemini/settings.json"), "{ // comment\n}");
    const lines = await init(["gemini"]);
    expect(await read(".gemini/settings.json")).toBe("{ // comment\n}");
    expect(lines.join("\n")).toContain("not valid JSON");
  });
});

describe("init: config, checks, .gitignore", () => {
  it("writes config from package.json, a seeded library and a README", async () => {
    await writeFile(path.join(dir, "package.json"), JSON.stringify({ scripts: { dev: "next dev -p 4000", test: "jest" } }));
    await init(["claude"]);
    expect(await json("tinkr/config.json")).toEqual({ appUrl: "http://localhost:4000", testCommand: "npm test", alerts: "notify", companion: true, builtins: true });
    const checks = (await json("tinkr/checks.json")) as unknown as { id: string; check: { type: string; command?: string } }[];
    expect(checks.map((c) => c.id)).toEqual(["tests-pass", "example-feature"]);
    expect(checks[0]!.check).toEqual({ type: "TESTS", command: "npm test", baseline: "HEAD" });
    expect(checks[1]!.check.type).toBe("FEATURE");
    expect(await read("tinkr/README.md")).toContain("New task");
  });

  it("the seeded checks.json is a valid library", async () => {
    const { parseLibrary } = await import("@tinkr/claims");
    await writeFile(path.join(dir, "package.json"), JSON.stringify({ scripts: { test: "vitest" } }));
    await init(["claude"]);
    expect(parseLibrary(await json("tinkr/checks.json")).length).toBe(2);
  });

  it("has no tests-pass check when there is no test script", async () => {
    await init(["claude"]);
    expect((await json("tinkr/config.json")).testCommand).toBeNull();
    expect(((await json("tinkr/checks.json")) as unknown as { id: string }[]).map((c) => c.id)).toEqual(["example-feature"]);
  });

  it("never overwrites an existing config or checks file", async () => {
    await mkdir(path.join(dir, "tinkr"));
    await writeFile(path.join(dir, "tinkr/config.json"), '{"appUrl":"http://localhost:1","testCommand":null,"alerts":"off"}');
    await writeFile(path.join(dir, "tinkr/checks.json"), "[]");
    await init(["claude"]);
    expect(await read("tinkr/config.json")).toContain("localhost:1");
    expect(await read("tinkr/checks.json")).toBe("[]");
  });

  it("adds .tinkr/ to .gitignore once, creating the file if needed", async () => {
    await init(["claude"]);
    expect(await read(".gitignore")).toBe(".tinkr/\n");
    await writeFile(path.join(dir, ".gitignore"), "node_modules");
    await init(["claude"]);
    expect(await read(".gitignore")).toBe("node_modules\n.tinkr/\n");
    await init(["claude"]);
    expect(await read(".gitignore")).toBe("node_modules\n.tinkr/\n");
  });
});

describe("uninstall", () => {
  it("removes only Tinkr's entries and skill files, and keeps tinkr/ and .tinkr/", async () => {
    await mkdir(path.join(dir, ".claude"));
    const before = { model: "x", hooks: { Stop: [{ hooks: [{ type: "command", command: "echo other" }] }] } };
    await writeFile(path.join(dir, ".claude/settings.json"), JSON.stringify(before, null, 2) + "\n");
    await init();
    await mkdir(path.join(dir, ".tinkr"));
    await writeFile(path.join(dir, ".tinkr/report.html"), "x");
    const lines = await runUninstall(dir);
    expect(await json(".claude/settings.json")).toEqual(before);
    for (const f of [".kiro/hooks/tinkr.json", ".codex/hooks.json", ".gemini/settings.json", ".kiro/skills/tinkr", ".claude/skills/tinkr", ".agents/skills/tinkr"]) {
      expect(existsSync(path.join(dir, f)), f).toBe(false);
    }
    expect(existsSync(path.join(dir, "tinkr/config.json"))).toBe(true);
    expect(existsSync(path.join(dir, "tinkr/checks.json"))).toBe(true);
    expect(existsSync(path.join(dir, ".tinkr/report.html"))).toBe(true);
    expect(lines.join("\n")).toContain("Kept tinkr/ and .tinkr/");
  });

  it("does not delete a skill file that is not Tinkr's", async () => {
    await mkdir(path.join(dir, ".claude/skills/tinkr"), { recursive: true });
    await writeFile(path.join(dir, ".claude/skills/tinkr/SKILL.md"), "---\nname: mine\n---\n");
    await runUninstall(dir);
    expect(existsSync(path.join(dir, ".claude/skills/tinkr/SKILL.md"))).toBe(true);
  });

  it("says so when there is nothing to remove, and keeps unrelated hooks", async () => {
    await mkdir(path.join(dir, ".kiro/hooks"), { recursive: true });
    const demo = { version: "v1", hooks: [{ name: "Tinkr checks the agent's claims", trigger: "Stop", timeout: 180, action: { type: "command", command: "node scripts/tinkr.mjs --hook" } }] };
    await writeFile(path.join(dir, ".kiro/hooks/tinkr.json"), JSON.stringify(demo));
    const lines = await runUninstall(dir);
    expect(lines[0]).toContain("Nothing to remove");
    expect(await json(".kiro/hooks/tinkr.json")).toEqual(demo);
  });
});
