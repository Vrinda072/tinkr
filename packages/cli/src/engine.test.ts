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
});
