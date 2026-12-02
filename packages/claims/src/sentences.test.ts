import { describe, expect, it } from "vitest";
import { sentences } from "./sentences.js";

const texts = (s: string) => sentences(s).map((x) => x.text);

describe("sentences", () => {
  it("splits on . ! ? and keeps the exact text", () => {
    expect(texts("Done! New tasks now survive a refresh. Is it fast?")).toEqual([
      "Done!",
      "New tasks now survive a refresh.",
      "Is it fast?",
    ]);
  });

  it("does not split file names, decimals or abbreviations", () => {
    expect(texts("I edited index.html (v1.2), e.g. the form.")).toEqual(["I edited index.html (v1.2), e.g. the form."]);
  });

  it("drops code blocks and keeps line structure", () => {
    const md = "Intro line.\n```js\nconst a = 1. 2;\n```\nAfter the block.";
    expect(texts(md)).toEqual(["Intro line.", "After the block."]);
  });

  it("trims list and heading markers from the quote but keeps inline markdown from the quote but keeps inline markdown", () => {
    // Headings are never claims, so "Summary" is gone.
    expect(texts("## Summary\n- Added **dark mode**.\n1. Fixed `save`.\n- [x] Tests pass.")).toEqual([
      "Added **dark mode**.",
      "Fixed `save`.",
      "Tests pass.",
    ]);
  });

  it("cleans markdown for matching", () => {
    const [s] = sentences("**New tasks** now _survive_ a [refresh](http://x) ✅ with `code`.");
    expect(s?.clean).toBe("New tasks now survive a refresh with code.");
  });

  it("does not split inside a code span", () => {
    expect(texts("Call `a. b` now.")).toEqual(["Call `a. b` now."]);
  });

  it("returns nothing for empty or symbol-only input", () => {
    expect(sentences("")).toEqual([]);
    expect(sentences("---\n✅\n")).toEqual([]);
  });
});
