import { describe, expect, it } from "vitest";
import { isAssertive, whyNotAssertive } from "./assertive.js";

describe("isAssertive: true", () => {
  it.each([
    "New tasks now survive a refresh.",
    "The Add button works with just the keyboard too: type a task and press Enter.",
    "I moved your reminder to Friday.",
    "I also added a little empty state so the page doesn't look blank.",
    "Done!",
    "I updated the task board in demo/taskboard/index.html.",
    "**Fixed** the checkout bug ✅",
  ])("%s", (s) => expect(isAssertive(s)).toBe(true));
});

describe("isAssertive: false", () => {
  it.each([
    ["I'll add due dates next if you want them.", "hedged, future or conditional"],
    ["Let me fix that.", "hedged, future or conditional"],
    ["This should now work.", "hedged, future or conditional"],
    ["Once you log in, tasks are saved.", "hedged, future or conditional"],
    ["I didn't touch the styling.", "negated"],
    ["Tasks do not survive a refresh.", "negated"],
    ["There are no errors.", "negated"],
    ["I couldn't run the tests.", "negated"],
    ["Do you want me to add due dates?", "question"],
    ["Is the date right?", "question"],
    ["What I changed:", "introduces a list"],
    ["Tasks used to vanish on refresh.", "past or something else"],
    ["The bug was in the save handler.", "past or something else"],
    ["You asked for keyboard support.", "past or something else"],
    ["---", "no words"],
  ])("%s", (s, why) => {
    expect(isAssertive(s)).toBe(false);
    expect(whyNotAssertive(s)).toBe(why);
  });
});
