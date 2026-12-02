// Table test: real agent messages. Only real "I did this" statements become claims.
// Every ZERO row is something that once raised a false alarm.

import { describe, expect, it } from "vitest";
import builtins from "../../../apps/web/builtins.json";
import { extractClaims } from "./extract.js";
import { parseLibrary } from "./library.js";

const library = parseLibrary(builtins);
/** Claims plus unmatched sentences: everything Tinkr would show a result for. */
const said = (text: string): string[] => {
  const { claims, unmatched } = extractClaims(text, "web", library);
  return [...claims.map((c) => c.plain), ...unmatched];
};

const NONE: [string, string][] = [
  ["quoted example with italics", `The AI works, then says: *"Done! I added a Save button and the app loads fine."*`],
  ["if your AI says", "If your AI says 'the login works', Tinkr checks it."],
  ["for example, you could", "For example, you could add a Save button."],
  ["run instruction", "Run: npx github:Vrinda072/tinkr init"],
  ["about Tinkr itself", "Tinkr runs by itself and reads the AI's message."],
  ["the person's screen", "Your screen is clear now."],
  ["the island in the corner", "There's now only one island, the recipe project's, in the bottom-right corner."],
  ["fenced code", "Here it is:\n```\nDone! I added a Save button and the app loads fine.\n```"],
  ["inline code sentence", "`Done! I added a Save button and the app loads fine.`"],
  ["block quote", "> I added a Save button and the Settings page works."],
  ["heading", "## I added a Save button"],
  ["double-quoted words", 'The AI might reply "I fixed the Save button and the page works fine" when asked.'],
  ["curly-quoted words", "A message like \u201cI added a Save button and the app loads\u201d is what Tinkr reads."],
  ["italic words", "_I added a Save button and the Settings page works._"],
  ["e.g.", "Claims are sentences, e.g. I added a Save button."],
  ["such as", "It checks things such as the Save button works."],
  ["like when", "Like when the Save button works and the app loads."],
  ["imagine", "Imagine the app loads and the Save button works."],
  ["suppose", "Suppose the Settings page works now."],
  ["say your AI", "Say your AI says the Save button works."],
  ["you can", "You can click the Save button and the app loads."],
  ["you might", "You might see the Settings page works now."],
  ["you'd", "You'd see the Save button now."],
  ["try", "Try the Save button, it works now."],
  ["when you", "The page loads when you refresh."],
  ["to do X, click", "To add a task, click the New task button."],
  ["open instruction", "Open the Settings page and the Save button is there."],
  ["click instruction", "Click the Save button to see it works."],
  ["type instruction", "Type npm test and all tests pass."],
  ["press instruction", "Press the Save button, it works."],
  ["go to", "Go to the Settings page now."],
  ["install", "Install it and the app works."],
  ["cd", "cd demo/taskboard and the app works"],
  ["npm", "npm run dev and the app loads."],
  ["npx", "npx tinkr check and everything works."],
  ["it says", "It says the Save button works now."],
  ["the AI says", "The AI says all tests pass."],
  ["says:", "Your assistant says: the app loads now."],
  ["said:", "He said: I fixed the Save button."],
  ["option list", "You can pick one:\n- Add a Save button\n- The Settings page works now\n- All tests pass"],
  ["step list", "Steps:\n1. The app loads\n2. The Save button works"],
  ["instruction list items", "- Run npm test and all tests pass\n- Open the app, the Settings page works"],
  ["hedged", "I'll add a Save button."],
  ["negated", "The Save button doesn't work yet."],
  ["question", "Do you want me to add a Save button?"],
  ["explanation", "This means the app loads faster."],
  ["no app subject", "Everything on your desktop is tidy now."],
];

const SOME: [string, string][] = [
  ["done + two claims", "Done! I added a Save button and the Settings page works."],
  ["fixed the bug", "Fixed the bug where tasks vanished on refresh."],
  ["tests pass", "All tests pass."],
  ["app loads", "The app loads now."],
  ["bold done", "**Done!** I added a Save button."],
  ["named in quotes", "I added a \u201cDark mode\u201d toggle."],
  ["real list", "Here's what changed:\n- Added a Save button\n- The Settings page works now"],
  ["short italic name", "I added a *Save* button."],
];

describe("only real statements are claims", () => {
  it.each(NONE)("makes no claim: %s", (_name, text) => {
    expect(said(text)).toEqual([]);
  });

  it.each(SOME)("keeps real claims: %s", (_name, text) => {
    expect(said(text).length).toBeGreaterThan(0);
  });

  it("splits 'Done! I added a Save button and the Settings page works.' into the two claims", () => {
    const { claims } = extractClaims("Done! I added a Save button and the Settings page works.", "web", library);
    expect(claims.map((c) => c.id)).toEqual(["web-find-and-try-save", "web-find-and-try-settings"]);
  });

  it("matches the real ones to the built-in checks", () => {
    const type = (t: string) => extractClaims(t, "web", library).claims.map((c) => (c.check as { type: string }).type);
    expect(type("All tests pass.")).toEqual(["TESTS"]);
    expect(type("The app loads now.")).toEqual(["APP_LOADS"]);
  });

  it("keeps the exact sentence as the quote, quotes and all", () => {
    const text = `Done! I added a \u201cDark mode\u201d toggle. For example, you could add an Export button.`;
    expect(said(text)).toEqual(["I added a \u201cDark mode\u201d toggle."]);
  });

  it("never lets a built-in claim a sentence with no app subject", () => {
    // "It's now working" is about "it"; "Your screen is clear now" is about the person's screen.
    expect(said("Your screen is clear now.")).toEqual([]);
    expect(said("It's working now.")).toHaveLength(1);
  });
});
