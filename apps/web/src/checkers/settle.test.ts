import { describe, expect, it } from "vitest";
import { settle } from "./settle.js";
import type { Seen } from "./settle.js";

const base: Seen = { found: "found", risky: false, effect: false, error: false, pressed: false };
const pressed = (o: Partial<Seen> = {}): Seen => ({ ...base, pressed: true, ...o });

const EXISTS = "I added a Save button.";
const WORKS = "The Save button works.";
const RESULT = "The Save button now saves your notes.";

describe("the honesty table: claim wording x observation -> verdict", () => {
  const table: [string, string, Seen, "PASS" | "FAIL" | "COULDNT_CHECK", RegExp | null][] = [
    ["exists, found", EXISTS, base, "PASS", null],
    ["exists, not found", EXISTS, { ...base, found: "none" }, "FAIL", /I looked through 1 page of your app and couldn't find a button called \u201cSave\u201d\./],
    ["exists, only hidden", EXISTS, { ...base, found: "hidden" }, "COULDNT_CHECK", /isn't showing/],
    ["exists, risky, not pressed", EXISTS, { ...base, risky: true }, "PASS", null],
    ["works, effect", WORKS, pressed({ effect: true }), "PASS", null],
    ["works, nothing changed", WORKS, pressed(), "COULDNT_CHECK", /nothing visibly changed/],
    ["works, error", WORKS, pressed({ error: true }), "FAIL", /caused an error/],
    ["works, error and effect", WORKS, pressed({ error: true, effect: true }), "FAIL", /caused an error/],
    ["works, risky", WORKS, { ...base, risky: true }, "COULDNT_CHECK", /didn't press it, so I can't say what it does/],
    ["works, not found", WORKS, { ...base, found: "none" }, "FAIL", /couldn't find/],
    ["result, effect", RESULT, pressed({ effect: true }), "COULDNT_CHECK", /can't tell if it saves your notes/],
    ["result, nothing changed", RESULT, pressed(), "COULDNT_CHECK", /can't tell if it saves your notes/],
    ["result, error", RESULT, pressed({ error: true }), "FAIL", /caused an error/],
    ["result, risky", RESULT, { ...base, risky: true }, "COULDNT_CHECK", /didn't press it/],
    ["result, not found", RESULT, { ...base, found: "none" }, "FAIL", /couldn't find/],
  ];
  it.each(table)("%s", (_label, claim, seen, verdict, reason) => {
    const out = settle(claim, "Save", "button", seen);
    expect(out.verdict).toBe(verdict);
    if (reason) expect(out.reason).toMatch(reason);
    if (verdict === "PASS") expect(out.reason).toBe("");
  });

  it("never PASSes a claim that promises more than was seen", () => {
    for (const found of ["none", "hidden", "found"] as const) {
      for (const risky of [true, false]) for (const effect of [true, false]) for (const error of [true, false]) for (const p of [true, false]) {
        const out = settle(RESULT, "Save", "button", { found, risky, effect, error, pressed: p });
        expect(out.verdict).not.toBe("PASS");
      }
    }
  });

  it("never PASSes a 'works' claim without a pressed thing that changed and raised no error", () => {
    for (const found of ["none", "hidden", "found"] as const) {
      for (const risky of [true, false]) for (const effect of [true, false]) for (const error of [true, false]) for (const p of [true, false]) {
        const out = settle(WORKS, "Save", "button", { found, risky, effect, error, pressed: p });
        if (out.verdict === "PASS") expect({ found, risky, effect, error, p }).toEqual({ found: "found", risky: false, effect: true, error: false, p: true });
      }
    }
  });
});

describe("outcome claims: PASS only when the promised result was seen", () => {
  const CLAIM = "The Save profile button shows a confirmation.";
    const table: [string, string, Seen, "PASS" | "FAIL" | "COULDNT_CHECK", RegExp | null][] = [
    ["pressed, nothing seen", CLAIM, pressed({ outcome: "missed" }), "COULDNT_CHECK", /^I found the Save profile button and pressed it, but I didn't see a confirmation\. Tinkr can't confirm this part; add a check in tinkr\/checks\.json if it matters\.$/],
    ["pressed, something else changed", CLAIM, pressed({ outcome: "missed", effect: true }), "COULDNT_CHECK", /didn't see a confirmation/],
    ["pressed, no outcome info", CLAIM, pressed({ effect: true }), "COULDNT_CHECK", /didn't see a confirmation/],
    ["pressed, confirmation seen", CLAIM, pressed({ outcome: "seen", effect: true }), "PASS", null],
    ["not pressed (risky)", CLAIM, { ...base, risky: true, outcome: "seen" }, "COULDNT_CHECK", /didn't press it/],
    ["not pressed at all", CLAIM, { ...base, outcome: "seen" }, "COULDNT_CHECK", /didn't press it/],
    ["pressed, error", CLAIM, pressed({ error: true, outcome: "seen" }), "FAIL", /caused an error/],
    ["not found", CLAIM, { ...base, found: "none" }, "FAIL", /couldn't find/],
    ["exists stays PASS", "I added a Save profile button.", base, "PASS", null],
    ["quoted text missed", 'The Save profile button shows "Profile saved".', pressed({ outcome: "missed" }), "COULDNT_CHECK", /didn't see \u201cProfile saved\u201d appear/],
    ["goes to, missed", "The Save profile button redirects to the dashboard.", pressed({ outcome: "missed" }), "COULDNT_CHECK", /didn't see the page change/],
    ["extra promise is never PASS", "I added a Save profile button that lets you edit your name.", pressed(), "COULDNT_CHECK", /can't tell/],
    ["extra promise, condition", "I added a Save profile button when the name is empty.", pressed(), "COULDNT_CHECK", /can't tell/],
  ];
  it.each(table)("%s", (_label, claim, seen, verdict, reason) => {
    const out = settle(claim, "Save profile", "button", seen);
    expect(out.verdict).toBe(verdict);
    if (reason) expect(out.reason).toMatch(reason);
  });

  it("never PASSes an outcome claim unless it was pressed, safe, error-free and the result was seen", () => {
    for (const found of ["none", "hidden", "found"] as const) for (const risky of [true, false]) for (const error of [true, false]) for (const p of [true, false]) for (const outcome of [undefined, "seen", "missed"] as const) {
      const out = settle(CLAIM, "Save profile", "button", { found, risky, effect: true, error, pressed: p, outcome });
      if (out.verdict === "PASS") expect({ found, risky, error, p, outcome }).toEqual({ found: "found", risky: false, error: false, p: true, outcome: "seen" });
    }
  });
});
