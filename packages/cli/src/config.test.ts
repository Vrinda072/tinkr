import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ConfigSchema, detectAppUrl, detectConfig, detectTestCommand, loadConfig } from "./config.js";
import { removeDir, tmp } from "./test-helpers.js";

describe("detectAppUrl", () => {
  const url = (scripts: Record<string, string>, extra: object = {}) => detectAppUrl({ scripts, ...extra });
  it("reads the port from the dev script", () => {
    expect(url({ dev: "next dev -p 4000" })).toBe("http://localhost:4000");
    expect(url({ dev: "vite --port 8080" })).toBe("http://localhost:8080");
    expect(url({ dev: "vite --port=8081" })).toBe("http://localhost:8081");
    expect(url({ dev: "PORT=3456 node server.js" })).toBe("http://localhost:3456");
  });
  it("falls back to the start script", () => {
    expect(url({ start: "PORT=9000 node ." })).toBe("http://localhost:9000");
  });
  it("uses 5173 for Vite and 3000 otherwise", () => {
    expect(url({ dev: "vite" })).toBe("http://localhost:5173");
    expect(detectAppUrl({ devDependencies: { vite: "^5" } })).toBe("http://localhost:5173");
    expect(url({ dev: "node server.js" })).toBe("http://localhost:3000");
    expect(detectAppUrl(null)).toBe("http://localhost:3000");
  });
});

describe("detectTestCommand", () => {
  it("is npm test when there is a real test script", () => {
    expect(detectTestCommand({ scripts: { test: "vitest run" } })).toBe("npm test");
  });
  it("is null with no test script or npm's placeholder", () => {
    expect(detectTestCommand({ scripts: {} })).toBeNull();
    expect(detectTestCommand({ scripts: { test: 'echo "Error: no test specified" && exit 1' } })).toBeNull();
    expect(detectTestCommand(undefined)).toBeNull();
  });
  it("detectConfig puts it together", () => {
    expect(detectConfig({ scripts: { dev: "vite", test: "vitest" } })).toEqual({ appUrl: "http://localhost:5173", testCommand: "npm test", alerts: "notify", builtins: true });
  });
});

describe("loadConfig", () => {
  it("falls back to defaults for a missing, broken or partial file", async () => {
    const dir = await tmp();
    try {
      expect(await loadConfig(dir)).toEqual({ appUrl: "http://localhost:3000", testCommand: null, alerts: "notify", builtins: true });
      await mkdir(path.join(dir, "tinkr"));
      await writeFile(path.join(dir, "tinkr/config.json"), "{nope");
      expect((await loadConfig(dir)).alerts).toBe("notify");
      await writeFile(path.join(dir, "tinkr/config.json"), '{"appUrl":"http://localhost:5199","alerts":"off"}');
      expect(await loadConfig(dir)).toEqual({ appUrl: "http://localhost:5199", testCommand: null, alerts: "off", builtins: true });
    } finally {
      await removeDir(dir);
    }
  });
});

describe("builtins switch", () => {
  it("is on unless the file says false", () => {
    expect(ConfigSchema.parse({}).builtins).toBe(true);
    expect(ConfigSchema.parse({ builtins: false }).builtins).toBe(false);
  });
});

describe("config: bot.log", () => {
  it("is optional and keeps the path or glob", () => {
    expect(ConfigSchema.parse({}).bot).toBeUndefined();
    expect(ConfigSchema.parse({ bot: { log: "logs/*.jsonl" } }).bot).toEqual({ log: "logs/*.jsonl" });
    expect(() => ConfigSchema.parse({ bot: { log: "" } })).toThrow();
  });
});
