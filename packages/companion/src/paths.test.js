import { describe, expect, it } from "vitest";
import { anchorOnScreen, defaultAnchor, dragAnchor, projectFromArgv, shouldIgnorePath, windowBounds } from "./paths.js";

describe("shouldIgnorePath", () => {
  it.each(["node_modules/x/index.js", "a/node_modules/b.js", ".git/HEAD", ".tinkr/status.json", "dist/tinkr.mjs", "build/out.js",
    ".next/server/a.js", "src/.cache/x", "a\\.git\\config", ".DS_Store", "src/.DS_Store", "x.swp", "", "/"])("ignores %j", (p) => expect(shouldIgnorePath(p)).toBe(true));
  it.each(["src/App.tsx", "index.html", "package.json", ".env", "packages/cli/src/bin.ts", "a\\b.js", "distance/a.js"])("keeps %j", (p) => expect(shouldIgnorePath(p)).toBe(false));
});

const WA = { x: 0, y: 25, width: 1440, height: 875 };

describe("window bounds", () => {
  it("the tiny island sits 24px from the bottom-right corner of the work area", () => {
    expect(windowBounds(WA, "tiny", defaultAnchor(WA))).toEqual({ x: 1440 - 24 - 200, y: 25 + 875 - 24 - 200, width: 200, height: 200 });
    expect(windowBounds({ x: -1920, y: 0, width: 1920, height: 1040 }, "tiny", defaultAnchor({ x: -1920, y: 0, width: 1920, height: 1040 }))).toEqual({ x: -224, y: 816, width: 200, height: 200 });
  });
  it("grows up and to the left, keeping the same bottom-right corner", () => {
    const a = defaultAnchor(WA);
    for (const size of ["tiny", "alert", "open"]) {
      const b = windowBounds(WA, size, a);
      expect([b.x + b.width, b.y + b.height]).toEqual([a.x, a.y]);
    }
    expect(windowBounds(WA, "alert", a)).toMatchObject({ width: 420, height: 340 });
    expect(windowBounds(WA, "open", a)).toMatchObject({ width: 520, height: 420 });
  });
  it("stays inside the work area when the island was dragged near an edge", () => {
    const b = windowBounds(WA, "open", { x: 230, y: 240 });
    expect(b.x).toBe(0);
    expect(b.y).toBe(25);
    const c = windowBounds(WA, "tiny", { x: 5000, y: 5000 });
    expect([c.x + c.width, c.y + c.height]).toEqual([1440, 900]);
  });
  it("never bigger than a tiny screen", () => expect(windowBounds({ x: 0, y: 0, width: 300, height: 150 }, "open", { x: 300, y: 150 })).toMatchObject({ width: 300, height: 150 }));
  it("an unknown size is the tiny one", () => expect(windowBounds(WA, "huge", defaultAnchor(WA)).width).toBe(200));
});

describe("dragging", () => {
  it("moves the anchor by the drag, and stops at the edge of the work area", () => {
    const a = defaultAnchor(WA);
    expect(dragAnchor(WA, "tiny", a, -100, -50)).toEqual({ x: a.x - 100, y: a.y - 50 });
    expect(dragAnchor(WA, "tiny", a, 500, 500)).toEqual({ x: 1440, y: 900 });
    expect(dragAnchor(WA, "tiny", a, -5000, -5000)).toEqual({ x: 200, y: 225 });
  });
});

describe("anchorOnScreen", () => {
  const areas = [WA, { x: 1440, y: 0, width: 1920, height: 1080 }];
  it("accepts a spot on any display", () => {
    expect(anchorOnScreen(defaultAnchor(WA), areas)).toBe(true);
    expect(anchorOnScreen({ x: 2000, y: 600 }, areas)).toBe(true);
  });
  it("rejects a spot that is gone, off the edge, or not a number", () => {
    expect(anchorOnScreen({ x: 6000, y: 600 }, areas)).toBe(false);
    expect(anchorOnScreen({ x: 100, y: 600 }, areas)).toBe(false);
    expect(anchorOnScreen({ x: Number.NaN, y: 1 }, areas)).toBe(false);
    expect(anchorOnScreen(null, areas)).toBe(false);
    expect(anchorOnScreen({ x: 1, y: 1 }, [])).toBe(false);
  });
});

describe("projectFromArgv", () => {
  it("reads --project=", () => {
    expect(projectFromArgv(["electron", "main.cjs", "--project=/a b/c"])).toBe("/a b/c");
    expect(projectFromArgv(["x"])).toBeNull();
    expect(projectFromArgv(["--project="])).toBeNull();
  });
});
