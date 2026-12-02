// One sentence, several things said: a check's verdict only ever covers the clause it matched.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { extractClaims } from "./extract.js";
import { parseLibrary } from "./library.js";

const repo = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const read = (p: string) => JSON.parse(readFileSync(repo(p), "utf-8")) as unknown[];
const builtins = read("apps/web/builtins.json") as { id: string }[];
const own = (read("apps/web/checks.json") as { id: string }[]).filter((e) => !builtins.some((b) => b.id === e.id));
const lib = parseLibrary([...own, ...builtins]);

const summary = (text: string) => {
  const { claims, unmatched } = extractClaims(text, "web", lib);
  return { claims: claims.map((c) => [c.id, c.plain]), unmatched };
};

describe("clauses become separate claims even when only one matches", () => {
  it("Dark mode toggle is checked alone; the About part is its own claim with no check", () => {
    expect(summary("I added a Dark mode toggle on the Settings page and refreshed the About page.")).toEqual({
      claims: [["web-find-and-try-dark-mode", "I added a Dark mode toggle on the Settings page."]],
      unmatched: ["I refreshed the About page."],
    });
  });

  it("the About part is checked when something matches it", () => {
    const { claims } = extractClaims("I added a Dark mode toggle and the About page works.", "web", lib);
    expect(claims.map((c) => c.plain)).toEqual(["I added a Dark mode toggle.", "the About page works."]);
    expect(claims.map((c) => (c.check as { type: string }).type)).toEqual(["FIND_AND_TRY", "FIND_AND_TRY"]);
  });

  it("a part that is not about the work is dropped, not blamed on the check", () => {
    const { claims, unmatched } = extractClaims("I added a Dark mode toggle, and it looks great.", "web", lib);
    expect(claims.map((c) => c.plain)).toEqual(["I added a Dark mode toggle."]);
    expect(unmatched).toEqual([]);
  });

  it("with no check matching, each part is its own unmatched claim", () => {
    expect(summary("I refreshed the About page and cleaned the Contact page.").unmatched).toEqual([
      "I refreshed the About page.",
      "I cleaned the Contact page.",
    ]);
  });

  it("keeps one action as one claim", () => {
    expect(summary("Fixed the bug where tasks vanished on refresh.").claims).toHaveLength(1);
    expect(summary("The Add button works with just the keyboard too: type a task and press Enter.").claims).toEqual([
      ["web-keyboard-add", "The Add button works with just the keyboard too: type a task and press Enter."],
    ]);
  });
});
