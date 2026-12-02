// Smoke tests for dist/tinkr.mjs (run `npm run build` first), and the three copies of the skill.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SKILL_MD } from "./embedded.js";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const bundle = path.join(root, "dist/tinkr.mjs");
const node = (...args: string[]) => execFileSync(process.execPath, [bundle, ...args], { encoding: "utf-8", cwd: root });

describe("dist/tinkr.mjs", () => {
  it("exists, starts with a node shebang and is executable", () => {
    expect(existsSync(bundle)).toBe(true);
    expect(readFileSync(bundle, "utf-8").startsWith("#!/usr/bin/env node\n")).toBe(true);
    if (process.platform !== "win32") expect(statSync(bundle).mode & 0o111).not.toBe(0);
  });
  it("prints the version", () => {
    expect(node("--version").trim()).toBe(JSON.parse(readFileSync(path.join(root, "packages/cli/package.json"), "utf-8")).version);
  });
  it("prints plain help with every command and the exit codes", () => {
    const help = node("--help");
    for (const word of ["init", "check", "hook", "report", "uninstall", "companion", "companion stop", "--tools", "--local", "--message", "--app-url", "Exit codes"]) expect(help).toContain(word);
  });
  it("keeps playwright and zod external and inlines the template and skill", () => {
    const code = readFileSync(bundle, "utf-8");
    expect(code).toMatch(/import\("playwright"\)/);
    expect(code).toMatch(/from "zod"/);
    expect(code).toContain("<!doctype html>");
    expect(code).not.toContain("const REVISION"); // three.js is not bundled; the report copies it next to itself
    expect(code).not.toMatch(/new URL\("[^"]*(template\.html|SKILL\.md)"/);
    expect(code).not.toMatch(/from "@tinkr\//);
  });
  it("exits 1 with help on an unknown command", () => {
    const r = spawnSync(process.execPath, [bundle, "nope"], { encoding: "utf-8" });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("Unknown command: nope");
  });
  it("a hook with no input allows the stop silently", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "tinkr-smoke-"));
    try {
      const r = spawnSync(process.execPath, [bundle, "hook", "claude"], { encoding: "utf-8", input: "", cwd: dir });
      expect(r.status).toBe(0);
      expect(r.stdout).toBe("");
      expect(r.stderr).toBe("");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("tinkr check without Chromium", () => {
  it("prints one plain line, reports COULDNT_CHECK and exits 0", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "tinkr-nochromium-"));
    try {
      mkdirSync(path.join(dir, "tinkr"));
      writeFileSync(path.join(dir, "tinkr/checks.json"), JSON.stringify([
        { id: "survives-refresh", says: ["survive(s)? a refresh"], check: { type: "FEATURE", steps: [{ do: "goto", path: "/" }] } },
      ]));
      writeFileSync(path.join(dir, "reply.md"), "## Assistant\nNew tasks now survive a refresh.\n");
      const r = spawnSync(process.execPath, [bundle, "check", "--message", "reply.md", "--app-url", "http://localhost:5199"], {
        encoding: "utf-8", cwd: dir, env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: path.join(dir, "no-browsers") },
      });
      expect(r.status).toBe(0);
      expect(r.stdout).toMatch(/COULDNT_CHECK\s+"New tasks now survive a refresh\."/);
      expect(r.stdout.match(/^Chromium isn't installed\. Run: npx playwright install chromium$/gm)).toHaveLength(1);
      expect(r.stdout).toContain("Truth score: nothing checked");
      expect(existsSync(path.join(dir, ".tinkr/report.html"))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("the skill", () => {
  const copies = ["skills/tinkr/SKILL.md", "integrations/kiro-power/skills/tinkr/SKILL.md"];
  it("is the same text in the repo, the Kiro power and the bundle", () => {
    for (const c of copies) expect(readFileSync(path.join(root, c), "utf-8")).toBe(SKILL_MD);
    expect(readFileSync(path.join(root, "dist/tinkr.mjs"), "utf-8")).toContain(JSON.stringify(SKILL_MD).slice(1, -1).slice(0, 80));
  });
  it("has the required name and description", () => {
    expect(SKILL_MD).toMatch(/^---\nname: tinkr\ndescription: Use before telling the user a feature works, is fixed or tests pass\. Runs Tinkr to check the claim on the live app\.\n---\n/);
    expect(SKILL_MD).toContain("npx --yes github:Vrinda072/tinkr check --message");
    expect(SKILL_MD).toContain(".tinkr/handback.txt");
  });
});
