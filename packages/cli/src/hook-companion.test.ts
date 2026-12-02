import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfigSchema } from "./config.js";
import { runHook } from "./hook.js";
import { removeDir, summary, tmp } from "./test-helpers.js";

const here = process.cwd();
afterEach(() => process.chdir(here));

async function project(config: object): Promise<string> {
  const dir = await tmp();
  await mkdir(path.join(dir, "tinkr"));
  await writeFile(path.join(dir, "tinkr/config.json"), JSON.stringify(config));
  return dir;
}
const hook = (dir: string, extra: object) =>
  runHook("claude", { stdin: "{}", cwd: dir, run: async () => summary([]), alert: async () => undefined, ...extra });

describe("config.companion", () => {
  it("is on only when the file says true", () => {
    expect(ConfigSchema.parse({}).companion).toBeUndefined();
    expect(ConfigSchema.parse({ companion: true }).companion).toBe(true);
    expect(ConfigSchema.parse({ companion: false }).companion).toBe(false);
  });
});

describe("tinkr hook and the companion", () => {
  it("starts it when companion is true", async () => {
    const dir = await project({ companion: true });
    try {
      const start = vi.fn();
      const out = await hook(dir, { startCompanion: start });
      expect(out.exitCode).toBe(0);
      expect(start).toHaveBeenCalledTimes(1);
    } finally { process.chdir(here); await removeDir(dir); }
  });

  it("does not start it when the config says false or has no field", async () => {
    for (const config of [{ companion: false }, {}]) {
      const dir = await project(config);
      try {
        const start = vi.fn();
        await hook(dir, { startCompanion: start });
        expect(start).not.toHaveBeenCalled();
      } finally { process.chdir(here); await removeDir(dir); }
    }
  });

  it("never fails the hook when starting throws", async () => {
    const dir = await project({ companion: true });
    try {
      const out = await hook(dir, { startCompanion: () => { throw new Error("no npx"); } });
      expect(out.exitCode).toBe(0);
      expect(out.stderr + out.stdout).not.toContain("no npx");
    } finally { process.chdir(here); await removeDir(dir); }
  });
});
