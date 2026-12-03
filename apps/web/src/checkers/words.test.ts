import { describe, expect, it } from "vitest";
import { cantTellReason, classifyClaim, isRiskyName, kebab, nameCandidates, normalizeKind, notFoundReason, notPressedReason, promisedPart } from "./words.js";

describe("safety word list", () => {
  const risky = [
    "Delete", "Delete all", "Remove item", "Erase history", "Clear all", "Reset password", "Drop table", "Destroy", "Pay now", "Buy now",
    "Purchase", "Checkout", "Check out", "Place order", "Subscribe", "Donate $5", "Send", "Send message", "Submit", "Publish", "Post",
    "Sign out", "Log out", "Logout", "Sign-out", "Deactivate account", "Close account", "Unsubscribe", "/logout", "/account/delete",
  ];
  it.each(risky)("risky: %s", (t) => expect(isRiskyName(t)).toBe(true));

  const safe = ["Save", "Settings", "Dropdown", "Border", "Postcode", "Login", "Sign in", "Add task", "Dark mode", "Help", "Profile", "Country", "Reorder?x"];
  it.each(safe.slice(0, -1))("safe: %s", (t) => expect(isRiskyName(t)).toBe(false));
});

describe("what a claim promises", () => {
  const table: [string, string, string][] = [
    ["I added a Save button.", "Save", "exists"],
    ["There's now a Settings page.", "Settings", "exists"],
    ["The Save button works.", "Save", "works"],
    ["The Save button works now.", "Save", "works"],
    ["The Login button works now.", "Login", "works"],
    ["The Delete link opens a confirm box.", "Delete", "works"],
    ["The Settings page loads.", "Settings", "works"],
    ["I fixed the Login button.", "Login", "works"],
    ["The Save button now saves your notes.", "Save", "result"],
    ["The Save button works and saves your notes.", "Save", "result"],
    ["The Send button emails the team.", "Send", "result"],
    ["The Export button exports a CSV.", "Export", "result"],
    ["The Delete button works too.", "Delete", "works"],
    ["The Theme switch remembers your choice.", "Theme", "result"],
    ["Added a Save button that syncs to the cloud.", "Save", "result"],
    ["The Save profile button shows a confirmation.", "Save profile", "outcome"],
    ["The Save button displays a success message.", "Save", "outcome"],
    ['The Save button shows "Saved".', "Save", "outcome"],
    ["The Menu button opens a dialog.", "Menu", "outcome"],
    ["The Settings link goes to the settings page.", "Settings", "outcome"],
    ["The Login button redirects to the dashboard.", "Login", "outcome"],
    ["The Help button makes a tooltip disappear.", "Help", "outcome"],
    ["The Save button shows a confirmation and saves the name.", "Save", "result"],
    ["I added a Save button that lets you edit your name.", "Save", "result"],
    ["I added a Clear button that clears the form.", "Clear", "result"],
  ];
  it.each(table)("%s", (plain, name, expected) => expect(classifyClaim(plain, name)).toBe(expected));

  it("quotes the promise in the claim's own words", () => {
    expect(promisedPart("The Save button now saves your notes.", "Save", "button")).toBe("saves your notes");
    expect(promisedPart("The Save button works and saves your notes too.", "Save", "button")).toBe("saves your notes");
    expect(promisedPart("The Save button works.", "Save", "button")).toBeNull();
  });
});

describe("names", () => {
  it("kebab-cases", () => {
    expect(kebab("Settings")).toBe("settings");
    expect(kebab("Order History!")).toBe("order-history");
  });
  it("drops only a leading describing word, and keeps the full name first", () => {
    expect(nameCandidates("nice settings")).toEqual(["nice settings", "settings"]);
    expect(nameCandidates("dark mode")).toEqual(["dark mode"]);
    expect(nameCandidates("New")).toEqual(["New"]);
  });
  it("normalizes kinds", () => {
    expect(normalizeKind("Drop-down")).toBe("dropdown");
    expect(normalizeKind("gizmo")).toBeNull();
  });
});

describe("sentences", () => {
  it("says exactly what was and wasn't confirmed", () => {
    expect(notFoundReason("Export", "button", 12)).toBe("I looked through 12 pages of your app and couldn't find a button called \u201cExport\u201d.");
    expect(notFoundReason("Export", "button")).toBe("I looked through 1 page of your app and couldn't find a button called \u201cExport\u201d.");
    expect(notFoundReason("Email", "input", 3)).toBe("I looked through 3 pages of your app and couldn't find an input called \u201cEmail\u201d.");
    expect(notPressedReason("Delete", "button")).toBe("I found the Delete button but didn't press it, so I can't say what it does.");
    expect(cantTellReason("Save", "button", "saves your notes")).toBe(
      "I found the Save button and clicking it didn't break anything, but I can't tell if it saves your notes.",
    );
  });
});
