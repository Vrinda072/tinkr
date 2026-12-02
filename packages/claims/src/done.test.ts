import { describe, expect, it } from "vitest";
import { saysDone } from "./done.js";

describe("saysDone", () => {
  it.each([
    ["Done! I added a Dark mode toggle.", true],
    ["Fixed the bug where tasks vanished on refresh.", true],
    ["All tests pass.", true],
    ["The app loads now.", true],
    ["Done! Run npm test to see it.", true],
    ["For example, you could add a Save button.", false],
    ["Do you want me to add a Save button?", false],
    ["I'll add a Save button next.", false],
    ["", false],
  ])("%s -> %s", (text, expected) => {
    expect(saysDone(text)).toBe(expected);
  });
});
