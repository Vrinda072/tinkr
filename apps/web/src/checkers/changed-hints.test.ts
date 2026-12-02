import { describe, expect, it } from "vitest";
import { collectChanged } from "./changed-hints.js";
import type { GitDeps } from "./git-changes.js";

const deps = (diff: string, untracked: string, files: Record<string, string>): GitDeps => ({
  git: async (args) => (args.includes("ls-files") ? untracked : args.includes("rev-parse") ? "abc" : args.includes("diff") ? diff : null),
  readText: async (p) => files[p] ?? null,
});

describe("collectChanged", () => {
  it("maps changed files to pages and reads their visible words", async () => {
    const c = await collectChanged(deps("about.html\nsrc/util.ts\n", "tinkr/config.json\nsettings.html\n", {
      "about.html": "<h1>About us</h1><button>Contact</button>", "settings.html": "<h1>Settings</h1>",
    }));
    expect(c?.files).toEqual(["about.html", "src/util.ts", "settings.html"]);
    expect(c?.pages).toEqual([["/about", "/about.html"], ["/settings", "/settings.html"]]);
    expect(c?.first).toEqual(["/about", "/about.html", "/settings", "/settings.html"]);
    expect(c?.words).toEqual(["About us", "Contact", "Settings"]);
  });

  it("ignores Tinkr's own files and docs: nothing changed in the app", async () => {
    const c = await collectChanged(deps("README.md\n", "tinkr/config.json\n.tinkr/status.json\n.kiro/hooks/tinkr.json\n", {}));
    expect(c).toEqual({ files: [], pages: [], words: [], first: [] });
  });

  it("is null when git can't say", async () => {
    expect(await collectChanged({ git: async () => null, readText: async () => null })).toBeNull();
  });
});
