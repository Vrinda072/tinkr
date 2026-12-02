import { describe, expect, it } from "vitest";
import { fillPlaceholders, matchEntry, parseLibrary } from "./library.js";

const lib = parseLibrary([
  { id: "a", says: ["survive(s)? a (refresh|reload)"], check: { type: "FEATURE", steps: [{ do: "reload" }] } },
  {
    id: "moved",
    says: ["moved your (?:\\w+ )?reminder to (?<day>Monday|Friday)"],
    check: { type: "BOT_STATE", expectedValue: "{{day}}", nested: ["{{day}}!"] },
  },
]);

describe("library", () => {
  it("matches case-insensitively", () => {
    expect(matchEntry("Tasks SURVIVE A REFRESH", lib)?.entry.id).toBe("a");
  });
  it("fills named groups anywhere in the check", () => {
    expect(matchEntry("I moved your dentist reminder to Friday", lib)?.check).toEqual({
      type: "BOT_STATE",
      expectedValue: "Friday",
      nested: ["Friday!"],
    });
  });
  it("returns null when nothing matches", () => {
    expect(matchEntry("Added dark mode", lib)).toBeNull();
  });
  it("returns null for a placeholder with no captured value", () => {
    expect(fillPlaceholders({ x: "{{nope}}" }, {})).toBeNull();
  });
  it("rejects bad regexes, duplicate ids and bad ids", () => {
    expect(() => parseLibrary([{ id: "x", says: ["("], check: {} }])).toThrow(/bad regex/);
    expect(() => parseLibrary([{ id: "x", says: ["a"], check: {} }, { id: "x", says: ["b"], check: {} }])).toThrow(/duplicate/);
    expect(() => parseLibrary([{ id: "Bad Id", says: ["a"], check: {} }])).toThrow();
  });
});
