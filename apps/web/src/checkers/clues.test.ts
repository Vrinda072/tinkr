import { describe, expect, it } from "vitest";
import { buildClues, emptyFacts, keysAdded, pathOf, trimText } from "./clues.js";
import type { BrowserFacts, StorageSnapshot } from "./clues.js";

const snap = (at: StorageSnapshot["at"], stepIndex: number, local: Record<string, string> = {}, cookies: string[] = []): StorageSnapshot =>
  ({ at, stepIndex, local, session: {}, cookies });

const texts = (f: BrowserFacts, step: number | undefined = 5): string[] => buildClues(f, step).map((c) => c.text);

const NOTHING_SAVED = "Nothing was saved in the browser's storage before the reload, so the page had nothing to bring back.";

describe("buildClues", () => {
  it("says nothing was saved and the page showed no errors (the task board)", () => {
    const f: BrowserFacts = { ...emptyFacts(), snapshots: [snap("start", 0), snap("step", 2), snap("before-reload", 4)], expectedText: "Buy milk" };
    expect(buildClues(f, 5)).toEqual([
      { kind: "clue", source: "storage", text: NOTHING_SAVED },
      { kind: "clue", source: "page", text: "The page showed no errors." },
    ]);
  });

  it("reports a key that was saved but not shown after the reload", () => {
    const f: BrowserFacts = { ...emptyFacts(), expectedText: "Buy milk", snapshots: [snap("start", 0), snap("before-reload", 4, { tasks: '["Buy milk"]' })] };
    expect(texts(f)).toEqual([
      `The browser's storage had "tasks" before the reload, but the page didn't show it afterwards; it may not be reading it back on load.`,
      "The page showed no errors.",
    ]);
  });

  it("counts cookie names and session keys as storage, and keys that were already there as not added", () => {
    const start = snap("start", 0, { theme: "dark" });
    const before = { ...snap("before-reload", 4, { theme: "dark" }, ["sid"]), session: { draft: "x" } };
    expect(keysAdded(start, before)).toEqual(["draft", "cookie sid"]);
    expect(keysAdded(start, snap("before-reload", 4, { theme: "light" }))).toEqual([]);
  });

  it("gives no storage clue when no reload came before the failed step", () => {
    const f: BrowserFacts = { ...emptyFacts(), snapshots: [snap("start", 0), snap("before-reload", 4)] };
    expect(texts(f, 3)).toEqual(["The page showed no errors."]);
    expect(buildClues(f, undefined).map((c) => c.text)).toEqual(["The page showed no errors."]);
  });

  it("gives no storage clue without a start snapshot", () => {
    expect(texts({ ...emptyFacts(), snapshots: [snap("before-reload", 4)] })).toEqual(["The page showed no errors."]);
  });

  it("merges identical errors and trims long ones", () => {
    const long = "x".repeat(300);
    const f: BrowserFacts = { ...emptyFacts(), consoleErrors: ["boom", "boom", "boom", long], pageErrors: ["Uncaught TypeError"] };
    const out = texts(f);
    expect(out[0]).toBe("The page showed an error: Uncaught TypeError");
    expect(out[1]).toBe("The page showed an error: boom (3 times)");
    expect(out[2]!.length).toBeLessThan(260);
    expect(out[2]).toMatch(/…$/);
    expect(out).not.toContain("The page showed no errors.");
  });

  it("reports failed and 4xx/5xx requests, merged", () => {
    const f: BrowserFacts = {
      ...emptyFacts(),
      requests: [
        { method: "post", path: "/api/tasks", status: 500 },
        { method: "GET", path: "/api/tasks" },
        { method: "GET", path: "/api/tasks" },
      ],
    };
    expect(texts(f)).toEqual([
      "A request failed: POST /api/tasks returned 500",
      "A request failed: GET /api/tasks couldn't connect (2 times)",
    ]);
  });

  it("reports hidden expected text, unless it is visible", () => {
    const base: BrowserFacts = { ...emptyFacts(), expectedText: "Buy milk", expectedHidden: true, visibleText: "No tasks yet." };
    expect(texts(base)).toEqual(["'Buy milk' is on the page but hidden.", "The page showed no errors."]);
    expect(texts({ ...base, visibleText: "Buy milk" })).toEqual(["The page showed no errors."]);
    expect(texts({ ...base, expectedHidden: false })).toEqual(["The page showed no errors."]);
  });

  it("orders errors, requests, storage, hidden and caps at 5", () => {
    const f: BrowserFacts = {
      ...emptyFacts(),
      consoleErrors: ["a", "b", "c"],
      requests: [{ method: "GET", path: "/x", status: 404 }, { method: "GET", path: "/y", status: 500 }],
      snapshots: [snap("start", 0), snap("before-reload", 4)],
      expectedText: "t",
      expectedHidden: true,
    };
    const out = buildClues(f, 5);
    expect(out).toHaveLength(5);
    expect(out.map((c) => c.source)).toEqual(["console", "console", "console", "network", "network"]);
  });

  it("is pure: same facts give the same clues", () => {
    const f: BrowserFacts = { ...emptyFacts(), consoleErrors: ["a"] };
    const copy = structuredClone(f);
    expect(buildClues(f, 1)).toEqual(buildClues(f, 1));
    expect(f).toEqual(copy);
  });
});

describe("helpers", () => {
  it("pathOf drops host, query and fragment", () => {
    expect(pathOf("http://localhost:5173/api/tasks?token=secret#x")).toBe("/api/tasks");
    expect(pathOf("/a/b?x=1")).toBe("/a/b");
  });
  it("trimText collapses whitespace and shortens", () => {
    expect(trimText("a \n  b", 10)).toBe("a b");
    expect(trimText("abcdefghij", 5)).toBe("abcd…");
  });
});
