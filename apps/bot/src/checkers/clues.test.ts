import { describe, expect, it } from "vitest";
import { botClues } from "./clues.js";

describe("botClues", () => {
  it("says what was asked and what was saved", () => {
    expect(botClues({ field: "day", expected: "Friday", actual: "Wednesday" })).toEqual([
      { kind: "clue", source: "storage", text: "The bot was asked to save Friday, but saved Wednesday." },
    ]);
  });
  it("adds a clue when the logged call differs from what was saved", () => {
    const out = botClues({ field: "day", expected: "Friday", actual: "Wednesday", call: { tool: "save_reminder", value: "Friday" } });
    expect(out.map((c) => c.text)).toEqual([
      "The bot was asked to save Friday, but saved Wednesday.",
      "The bot called save_reminder with day Friday, but Wednesday was saved.",
    ]);
  });
  it("adds no second clue when the call matches what was saved, or has no value", () => {
    expect(botClues({ field: "day", expected: "Friday", actual: "Wednesday", call: { tool: "t", value: "Wednesday" } })).toHaveLength(1);
    expect(botClues({ field: "day", expected: "Friday", actual: "Wednesday", call: { tool: "t", value: undefined } })).toHaveLength(1);
  });
  it("handles a missing field", () => {
    expect(botClues({ field: "day", expected: "Friday", actual: "(missing)" })[0]!.text).toBe("The bot was asked to save Friday, but nothing was saved for day.");
  });
  it("gives nothing when the saved value is right", () => {
    expect(botClues({ field: "day", expected: "Friday", actual: "Friday" })).toEqual([]);
  });
});
