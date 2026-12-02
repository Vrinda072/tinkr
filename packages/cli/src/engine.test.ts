import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ConfigSchema } from "./config.js";
import { runChecks } from "./engine.js";
import { removeDir, tmp } from "./test-helpers.js";

const here = process.cwd();
afterEach(() => process.chdir(here));

describe("runChecks writes .tinkr/status.json", () => {
  it("ends with a done status", async () => {
    const dir = await tmp();
    try {
      process.chdir(dir);
      await runChecks({ config: ConfigSchema.parse({}), text: null, source: "test", fixing: true });
      const s = JSON.parse(await readFile(path.join(dir, ".tinkr/status.json"), "utf-8"));
      expect(s).toMatchObject({ phase: "done", fixing: true, truth: { true: 0, total: 0 }, results: [], report: ".tinkr/report.html" });
    } finally { process.chdir(here); await removeDir(dir); }
  });

  it("still succeeds when the status write throws", async () => {
    const dir = await tmp();
    try {
      process.chdir(dir);
      await mkdir(path.join(dir, ".tinkr/status.json"), { recursive: true }); // a folder in the way: every write fails
      const summary = await runChecks({ config: ConfigSchema.parse({}), text: null, source: "test" });
      expect(summary?.problems).toEqual([]);
      expect(summary?.handback).toBe("Tinkr found 0 problems.");
      expect((await readFile(path.join(dir, ".tinkr/handback.txt"), "utf-8")).trim()).toBe("Tinkr found 0 problems.");
    } finally { process.chdir(here); await removeDir(dir); }
  });

  it("uses the built-in checks when builtins is on, and not when it is off", async () => {
    const dir = await tmp();
    try {
      process.chdir(dir);
      // No package.json here, so the built-in "tests pass" check cannot find a test command: no browser is started.
      const on = await runChecks({ config: ConfigSchema.parse({}), text: "All tests pass.", source: "test" });
      expect(on?.claims.map((c) => c.id)).toEqual(["web-tests-pass"]);
      expect(on?.results[0]).toMatchObject({ verdict: "COULDNT_CHECK", reason: expect.stringMatching(/couldn't find how to run your tests/) });

      const off = await runChecks({ config: ConfigSchema.parse({ builtins: false }), text: "All tests pass.", source: "test" });
      expect(off?.claims.filter((c) => (c.check as { type: string }).type !== "NO_CHECK")).toEqual([]);
    } finally { process.chdir(here); await removeDir(dir); }
  });
});
