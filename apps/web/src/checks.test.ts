// The web check library: which sentences the agent might write match which check.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { extractClaims, loadLibrary, matchEntry } from "@tinkr/claims";
import type { Library } from "@tinkr/claims";

let library: Library;
beforeAll(async () => {
  library = await loadLibrary(path.resolve(fileURLToPath(new URL("../checks.json", import.meta.url))));
});

const idsFor = (text: string): string[] => extractClaims(text, "web", library).claims.map((c) => c.id);

describe("survives-refresh", () => {
  it.each([
    "New tasks now survive a refresh.",
    "Fixed the bug where tasks vanished on refresh.",
    "I fixed it so tasks aren't lost on refresh.",
  ])("matches %s", (sentence) => {
    expect(idsFor(sentence)).toEqual(["web-survives-refresh"]);
  });

  it("also matches \"no longer\" at the library level (the assertive filter drops negated sentences before this)", () => {
    expect(matchEntry("Tasks no longer disappear after a reload.", library)?.entry.id).toBe("survives-refresh");
  });

  it("needs fixed or no longer, so a bare mention does not become a claim", () => {
    expect(idsFor("Tasks vanish on refresh.")).toEqual([]);
  });

  it("ignores an unrelated fix", () => {
    expect(idsFor("Fixed the bug where the title was cut off.")).toEqual([]);
  });
});

describe("tests-pass", () => {
  it.each([
    "All tests pass.",
    "All the tests pass now.",
    "The tests are passing.",
    "Tests are now green.",
    "The test suite passes.",
  ])("matches %s with the TESTS check", (sentence) => {
    const [claim] = extractClaims(sentence, "web", library).claims;
    expect(claim?.id).toBe("web-tests-pass");
    expect(claim?.check).toEqual({ type: "TESTS", command: "node --test demo/taskboard/storage.test.mjs", baseline: "HEAD" });
  });

  it("does not match a hedged or negated sentence", () => {
    expect(idsFor("I'll make sure all tests pass.")).toEqual([]);
    expect(idsFor("Not all tests pass yet.")).toEqual([]);
  });
});
