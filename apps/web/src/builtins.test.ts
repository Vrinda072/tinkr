import { describe, expect, it } from "vitest";
import { extractClaims } from "@tinkr/claims";
import { builtinLibrary, withBuiltins } from "./builtins.js";

const claimsOf = (text: string) => extractClaims(text, "web", builtinLibrary).claims;
const checkOf = (text: string) => claimsOf(text)[0]?.check as Record<string, string> | undefined;

describe("APP_LOADS patterns", () => {
  const yes = [
    "The app works.", "The app loads now.", "The page loads now.", "It's working now.", "Everything works.", "The site runs.",
    "Done! The app loads now.", "Fixed the crash.", "I fixed the blank page.", "Fixed the white screen.", "Fixed the startup error.",
    "Your app is running.", "It works now.",
  ];
  it.each(yes)("matches: %s", (s) => expect(checkOf(s)?.type).toBe("APP_LOADS"));

  const no = [
    "The app might load.", "Does the app work?", "I'll fix the crash.", "The app doesn't load.", "The app loads with the keyboard.",
    "The page was blank before.", "I updated the README.", "No more errors.", // negated: the shared filter drops it
  ];
  it.each(no)("does not match: %s", (s) => expect(claimsOf(s)).toEqual([]));

  it("matches 'no more errors' at the library level (the filter drops it first)", () => {
    const entry = builtinLibrary.find((e) => e.id === "app-loads")!;
    expect(entry.says.some((p) => new RegExp(p, "i").test("There are no more errors in the console"))).toBe(true);
  });
});

describe("FIND_AND_TRY patterns", () => {
  const table: [string, string, string][] = [
    ["I added a Save button.", "Save", "button"],
    ["There's now a Settings page.", "Settings", "page"],
    ["Added a dark mode toggle.", "dark mode", "toggle"],
    ["The Login button works now.", "Login", "button"],
    ["The Delete link opens a confirm box.", "Delete", "link"],
    ['Added a "Clear all" button.', "Clear all", "button"],
    ["Added a “Clear all” button.", "Clear all", "button"],
    ["I added a new Save button to the toolbar.", "Save", "button"],
    ["Added a button called Save.", "Save", "button"],
    ['Added a link named "Help".', "Help", "link"],
    ["The Settings page works.", "Settings", "page"],
    ["Added Settings page.", "Settings", "page"],
    ["Login button works now.", "Login", "button"],
    ["I added a Search field.", "Search", "field"],
    ["Added a Remember me checkbox.", "Remember me", "checkbox"],
    ["Added a Country dropdown.", "Country", "dropdown"],
    ["The Profile tab now shows your name.", "Profile", "tab"],
    ["Added a theme switch.", "theme", "switch"],
    ["Added a Billing menu.", "Billing", "menu"],
    ["Added a Contact form.", "Contact", "form"],
    ["Added an Email input.", "Email", "input"],
  ];
  it.each(table)("%s", (s, name, kind) => {
    const c = checkOf(s);
    expect(c).toMatchObject({ type: "FIND_AND_TRY", name });
    expect(c?.kind?.toLowerCase()).toBe(kind);
  });

  const no = [
    "Fixed the layout of the whole page.", "Updated src/Settings.tsx and the settings page.", "Added a Button component.",
    "I'll add a Save button.", "Should the Save button work?", "The Save button doesn't work.", "Added tests for the login page code.",
    "The whole page works.", "Fixed the main page.", "Added a new feature.",
  ];
  it.each(no)("does not match: %s", (s) => expect(claimsOf(s).filter((c) => (c.check as { type: string }).type === "FIND_AND_TRY")).toEqual([]));

  it("makes one claim per clause, with a different id each", () => {
    const claims = claimsOf("I added a Save button and the Settings page works.");
    expect(claims.map((c) => c.id)).toEqual(["web-find-and-try-save", "web-find-and-try-settings"]);
  });
});

describe("tests-pass built-in", () => {
  it("asks for an automatic test command", () => {
    expect(checkOf("All tests pass.")).toMatchObject({ type: "TESTS", command: "auto" });
  });
});

describe("precedence", () => {
  const project = [{ id: "mine", says: ["save button"], check: { type: "NO_CHECK" } }];
  it("a project entry wins over a built-in", () => {
    const { claims } = extractClaims("I added a Save button.", "web", withBuiltins(project, true));
    expect(claims.map((c) => (c.check as { type: string }).type)).toEqual(["NO_CHECK"]);
  });
  it("built-ins off means only the project's checks", () => {
    expect(extractClaims("The app loads now.", "web", withBuiltins(project, false)).claims).toEqual([]);
    expect(withBuiltins(project, false)).toBe(project);
  });
});
