import { describe, expect, it } from "vitest";
import { clauses } from "./clauses.js";

describe("clauses", () => {
  const table: [string, string[]][] = [
    ["I added a Save button and the Settings page works.", ["I added a Save button.", "the Settings page works."]],
    ["The app loads; the Save button works.", ["The app loads.", "the Save button works."]],
    ["Added Save and Cancel buttons.", ["Added Save and Cancel buttons."]],
    ["It works.", ["It works."]],
    ["Fixed the crash, and it loads now.", ["Fixed the crash.", "it loads now."]],
    // a part with a verb and no subject gets the subject back
    ["I added a Dark mode toggle on the Settings page and refreshed the About page.", ["I added a Dark mode toggle on the Settings page.", "I refreshed the About page."]],
    ["I added a Save button, fixed the crash, then restarted the server.", ["I added a Save button.", "I fixed the crash.", "I restarted the server."]],
    ["We built the form and wrote the tests.", ["We built the form.", "We wrote the tests."]],
    // no subject to give back
    ["Added a toggle and refreshed the About page.", ["Added a toggle.", "refreshed the About page."]],
    // one action, one claim
    ["Fixed the bug where tasks vanished on refresh.", ["Fixed the bug where tasks vanished on refresh."]],
    ["Fixed the bug where tasks vanished and reappeared on refresh.", ["Fixed the bug where tasks vanished and reappeared on refresh."]],
    ["The Add button works: type a task and press Enter.", ["The Add button works: type a task and press Enter."]],
    ["I typed a task and pressed Enter.", ["I typed a task and pressed Enter."]],
    ["I added Save, Cancel and Reset buttons.", ["I added Save, Cancel and Reset buttons."]],
  ];
  it.each(table)("%s", (input, expected) => expect(clauses(input)).toEqual(expected));
});
