import { describe, expect, it } from "vitest";
import { changedPaths } from "./git-changes.js";
import type { GitDeps } from "./git-changes.js";

const deps = (answers: Record<string, string | null>): GitDeps => ({
  git: async (args) => {
    const key = args.includes("ls-files") ? "untracked" : args.includes("rev-parse") ? "head" : "diff";
    return answers[key] ?? null;
  },
  readText: async () => null,
});

describe("changedPaths", () => {
  it("lists changed tracked files and untracked files, once each", async () => {
    expect(await changedPaths(deps({ head: "abc\n", diff: "about.html\nsrc/App.tsx\n", untracked: "src/new.ts\nabout.html\n" })))
      .toEqual(["about.html", "src/App.tsx", "src/new.ts"]);
  });
  it("works before the first commit: only untracked files", async () => {
    expect(await changedPaths(deps({ untracked: "index.html\n" }))).toEqual(["index.html"]);
  });
  it("is null when git is missing", async () => {
    expect(await changedPaths(deps({}))).toBeNull();
  });
  it("is empty when nothing changed", async () => {
    expect(await changedPaths(deps({ head: "abc", diff: "", untracked: "" }))).toEqual([]);
  });
});
