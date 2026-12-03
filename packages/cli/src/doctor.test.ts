import { describe, expect, it } from "vitest";
import { diagnose, hookRuns } from "./doctor.js";
import type { Facts } from "./doctor.js";
import { parseArgs } from "./args.js";
import { HELP } from "./help.js";

const good: Facts = {
  node: "20.20.2", appUrl: "http://localhost:5173", answering: "http://localhost:5173", tried: ["http://localhost:5173"],
  chromium: true, configFound: true, botLog: null, companion: true,
  hooks: [{ tool: "claude", file: ".claude/settings.json", command: "npx --yes github:Vrinda072/tinkr hook claude", runs: true }],
};

describe("tinkr doctor", () => {
  it("all good: ok lines, exit 0", () => {
    const r = diagnose(good);
    expect(r.ok).toBe(true);
    expect(r.lines.some((l) => l.startsWith("PROBLEM"))).toBe(false);
    expect(r.lines.join("\n")).toContain("Your app answers at http://localhost:5173.");
    expect(r.lines.join("\n")).toContain("Chromium is installed.");
    expect(r.lines.join("\n")).toContain("Claude (.claude/settings.json): the hook runs");
    expect(r.lines.join("\n")).toContain("No assistant log found");
    expect(r.lines.join("\n")).toContain("companion island is on");
    expect(r.lines.at(-1)).toBe("All good. Tinkr is ready.");
  });

  const table: [string, Partial<Facts>, RegExp][] = [
    ["app not answering", { answering: null, tried: ["http://localhost:5173", "http://localhost:3000"] }, /PROBLEM  Nothing answers at http:\/\/localhost:5173 or on the usual ports \(5173, 3000\)\. Start your app/],
    ["chromium missing", { chromium: false }, /PROBLEM  Chromium isn't installed\. Run: npx playwright@1\.63 install chromium/],
    ["old node", { node: "18.19.0" }, /PROBLEM  Node 18\.19\.0 is too old/],
    ["no hook", { hooks: [{ tool: "kiro", file: ".kiro/hooks/tinkr.json", command: null, runs: false }] }, /PROBLEM  No AI tool hook is installed in this project\. Run: tinkr init/],
    ["hook points at nothing", { hooks: [{ tool: "claude", file: ".claude/settings.json", command: "node /gone/tinkr.mjs hook claude", runs: false, why: "/gone/tinkr.mjs doesn't exist" }] }, /PROBLEM  Claude .*but \/gone\/tinkr\.mjs doesn't exist/],
  ];
  it.each(table)("%s: exit 1", (_l, change, line) => {
    const r = diagnose({ ...good, ...change });
    expect(r.ok).toBe(false);
    expect(r.lines.join("\n")).toMatch(line);
    expect(r.lines.at(-1)).toBe("Tinkr isn't ready yet. Fix the PROBLEM lines above.");
  });

  it("another port answering is fine and says so", () => {
    const r = diagnose({ ...good, answering: "http://localhost:3000" });
    expect(r.ok).toBe(true);
    expect(r.lines.join("\n")).toContain("something answers at http://localhost:3000");
  });
  it("a bot log is listed", () => {
    expect(diagnose({ ...good, botLog: ["logs/chat.json"] }).lines.join("\n")).toContain("Assistant log found: logs/chat.json.");
  });
});

describe("hookRuns", () => {
  const yes = () => true; const no = () => false;
  it("checks the file for node, and the program for npx and tinkr", () => {
    expect(hookRuns("node /a/tinkr.mjs hook kiro", yes, no)).toEqual({ runs: true });
    expect(hookRuns("node /a/tinkr.mjs hook kiro", no, yes).runs).toBe(false);
    expect(hookRuns('node "/my dir/tinkr.mjs" hook kiro', (p) => p === "/my dir/tinkr.mjs", no)).toEqual({ runs: true });
    expect(hookRuns("npx --yes github:Vrinda072/tinkr hook kiro", no, yes).runs).toBe(true);
    expect(hookRuns("npx --yes github:Vrinda072/tinkr hook kiro", yes, no).why).toBe("npx isn't on your PATH");
    expect(hookRuns("tinkr hook kiro", yes, no).why).toBe("tinkr isn't on your PATH");
  });
});

describe("doctor in the command table and help", () => {
  it("is a command that takes no options", () => {
    expect(parseArgs(["doctor"]).error).toBeUndefined();
    expect(parseArgs(["doctor", "--x"]).error).toBe("Unknown option for doctor: --x. doctor takes no options.");
    expect(HELP).toContain("doctor");
  });
});
