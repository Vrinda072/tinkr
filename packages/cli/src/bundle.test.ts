// Smoke tests for dist/tinkr.mjs (run `npm run build` first), and the three copies of the skill.

import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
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

/** Run the bundle without blocking this process, so a test server in it can answer. */
function runAsync(args: string[], cwd: string, env: NodeJS.ProcessEnv): Promise<{ status: number | null; stdout: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [bundle, ...args], { cwd, env });
    let stdout = "";
    child.stdout.on("data", (d: Buffer) => { stdout += d.toString(); });
    child.on("close", (status) => resolve({ status, stdout }));
  });
}

describe("tinkr check without Chromium", () => {
  // The app must really answer, or Tinkr says "your app isn't running" and never reaches the browser. The test
  // serves its own page on a free port instead of relying on something running on this machine.
  it("prints one plain line, reports COULDNT_CHECK and exits 0", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "tinkr-nochromium-"));
    const server = createServer((_req, res) => { res.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><h1>Hi</h1>"); });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      const port = (server.address() as { port: number }).port;
      mkdirSync(path.join(dir, "tinkr"));
      writeFileSync(path.join(dir, "tinkr/checks.json"), JSON.stringify([
        { id: "survives-refresh", says: ["survive(s)? a refresh"], check: { type: "FEATURE", steps: [{ do: "goto", path: "/" }] } },
      ]));
      writeFileSync(path.join(dir, "reply.md"), "## Assistant\nNew tasks now survive a refresh.\n");
      const env: NodeJS.ProcessEnv = {
        PATH: process.env.PATH, HOME: dir, USERPROFILE: dir, TINKR_BIN: "tinkr",
        PLAYWRIGHT_BROWSERS_PATH: path.join(dir, "no-browsers"),
      };
      const r = await runAsync(["check", "--message", "reply.md", "--app-url", `http://localhost:${port}`], dir, env);
      expect(r.status).toBe(0);
      expect(r.stdout).toMatch(/COULDNT_CHECK\s+"New tasks now survive a refresh\."/);
      expect(r.stdout.match(/^Chromium isn't installed\. Run: npx playwright@1\.63 install chromium$/gm)).toHaveLength(1);
      expect(r.stdout).toContain("Truth score: nothing checked");
      expect(existsSync(path.join(dir, ".tinkr/report.html"))).toBe(true);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60000);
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
