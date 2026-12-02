import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ELECTRON, ensureCompanion, findMain, launchCommand, looksLikeCompanion, runningPid, startCompanion, stopCompanion } from "./companion.js";
import { removeDir, tmp } from "./test-helpers.js";

const MAIN = "/repo/packages/companion/main.cjs";

describe("launchCommand", () => {
  it("runs Electron through npx with the project folder", () => {
    expect(launchCommand("darwin", MAIN, "/my app")).toEqual({ file: "npx", args: ["--yes", "electron@33.2.1", MAIN, "--project=/my app"] });
    expect(ELECTRON).toBe("electron@33.2.1");
    expect(launchCommand("win32", MAIN, "C:\\p").file).toBe("npx.cmd");
  });
});

describe("findMain", () => {
  it("finds the shipped companion from the source tree", () => {
    const main = findMain();
    expect(main && path.basename(main)).toBe("main.cjs");
    expect(existsSync(main!)).toBe(true);
  });
});

describe("start and stop", () => {
  const pidPath = (dir: string) => path.join(dir, ".tinkr/companion.pid");

  it("starts once, writes the pid, and says so when it is already running", async () => {
    const dir = await tmp();
    try {
      const launch = vi.fn(() => 4242);
      const deps = { main: MAIN, launch, isAlive: () => true, commandOf: () => "node npx electron" };
      const first = await startCompanion(dir, deps);
      expect(first.started).toBe(true);
      expect(launch).toHaveBeenCalledWith("npx", ["--yes", ELECTRON, MAIN, `--project=${dir}`], dir);
      expect((await readFile(pidPath(dir), "utf-8")).trim()).toBe("4242");
      const second = await startCompanion(dir, deps);
      expect(second.started).toBe(false);
      expect(second.line).toContain("already running");
      expect(launch).toHaveBeenCalledTimes(1);
    } finally { await removeDir(dir); }
  });

  it("treats a dead pid as not running and starts again", async () => {
    const dir = await tmp();
    try {
      await mkdir(path.join(dir, ".tinkr"));
      await writeFile(pidPath(dir), "999999\n");
      const launch = vi.fn(() => 7);
      expect((await startCompanion(dir, { main: MAIN, launch, isAlive: () => false })).started).toBe(true);
      expect(launch).toHaveBeenCalledTimes(1);
    } finally { await removeDir(dir); }
  });

  it("does not start when npx cannot be run or the files are missing", async () => {
    const dir = await tmp();
    try {
      expect((await startCompanion(dir, { main: MAIN, launch: () => undefined })).started).toBe(false);
      expect((await startCompanion(dir, { main: MAIN, launch: () => { throw new Error("ENOENT"); } })).started).toBe(false);
      expect((await startCompanion(dir, { main: null })).line).toContain("Couldn't find");
      expect(existsSync(pidPath(dir))).toBe(false);
    } finally { await removeDir(dir); }
  });

  it("stops what it started and removes the pid file", async () => {
    const dir = await tmp();
    try {
      await mkdir(path.join(dir, ".tinkr"));
      await writeFile(pidPath(dir), "4242\n");
      const kill = vi.fn();
      const line = await stopCompanion(dir, { isAlive: () => true, commandOf: () => "/x/Electron.app/Contents/MacOS/Electron main.cjs", kill });
      expect(line).toBe("Stopped the Tinkr companion.");
      expect(kill).toHaveBeenCalledWith(4242, true);
      expect(existsSync(pidPath(dir))).toBe(false);
    } finally { await removeDir(dir); }
  });

  it("says so when nothing is running, and never signals an unrelated process", async () => {
    const dir = await tmp();
    try {
      const kill = vi.fn();
      expect(await stopCompanion(dir, { kill })).toContain("isn't running");
      await mkdir(path.join(dir, ".tinkr"));
      await writeFile(pidPath(dir), "4242\n");
      expect(await stopCompanion(dir, { isAlive: () => true, commandOf: () => "/usr/bin/vim notes.txt", kill })).toContain("isn't running");
      expect(kill).not.toHaveBeenCalled();
      expect(await runningPid(dir, { isAlive: () => true, commandOf: () => "vim" })).toBeNull();
    } finally { await removeDir(dir); }
  });

  it("looksLikeCompanion", () => {
    expect(looksLikeCompanion("npm exec electron@33.2.1")).toBe(true);
    expect(looksLikeCompanion(null)).toBe(true);
    expect(looksLikeCompanion("vim")).toBe(false);
  });

  it("ensureCompanion never throws or waits", () => {
    expect(() => ensureCompanion("/definitely/not/here", { main: MAIN, launch: () => { throw new Error("boom"); } })).not.toThrow();
  });
});
