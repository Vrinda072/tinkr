import { describe, expect, it } from "vitest";
import { clauses } from "./clauses.js";

describe("clauses", () => {
  const table: [string, string[]][] = [
    ["I added a Save button and the Settings page works.", ["I added a Save button", "the Settings page works."]],
    ["The app loads; the Save button works.", ["The app loads", "the Save button works."]],
    ["Added Save and Cancel buttons.", ["Added Save and Cancel buttons."]],
    ["It works.", ["It works."]],
    ["Fixed the crash, and it loads now.", ["Fixed the crash", "it loads now."]],
  ];
  it.each(table)("%s", (input, expected) => expect(clauses(input)).toEqual(expected));
});
