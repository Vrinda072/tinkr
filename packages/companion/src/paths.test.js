import { describe, expect, it } from "vitest";
import { projectFromArgv, shouldIgnorePath, stripBounds } from "./paths.js";

describe("shouldIgnorePath", () => {
  it.each(["node_modules/x/index.js", "a/node_modules/b.js", ".git/HEAD", ".tinkr/status.json", "dist/tinkr.mjs", "build/out.js",
    ".next/server/a.js", "src/.cache/x", "a\\.git\\config", ".DS_Store", "src/.DS_Store", "x.swp", "", "/"])("ignores %j", (p) => expect(shouldIgnorePath(p)).toBe(true));
  it.each(["src/App.tsx", "index.html", "package.json", ".env", "packages/cli/src/bin.ts", "a\\b.js", "distance/a.js"])("keeps %j", (p) => expect(shouldIgnorePath(p)).toBe(false));
});

describe("stripBounds", () => {
  it("is the bottom 260px of the work area, full width", () => {
    expect(stripBounds({ x: 0, y: 25, width: 1440, height: 875 })).toEqual({ x: 0, y: 640, width: 1440, height: 260 });
    expect(stripBounds({ x: -1920, y: 0, width: 1920, height: 1040 })).toEqual({ x: -1920, y: 780, width: 1920, height: 260 });
  });
  it("never taller than the screen", () => expect(stripBounds({ x: 0, y: 0, width: 800, height: 200 }).height).toBe(200));
});

describe("projectFromArgv", () => {
  it("reads --project=", () => {
    expect(projectFromArgv(["electron", "main.cjs", "--project=/a b/c"])).toBe("/a b/c");
    expect(projectFromArgv(["x"])).toBeNull();
    expect(projectFromArgv(["--project="])).toBeNull();
  });
});
