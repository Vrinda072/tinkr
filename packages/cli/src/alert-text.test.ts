import { describe, expect, it } from "vitest";
import { alertText } from "./alert-text.js";
import { alertCommand, appleScriptEscape } from "./alert.js";
import type { Problem } from "./guard.js";

const fail = (quote: string, id = "a"): Problem => ({ claimId: id, verdict: "FAIL", quote });
const mis: Problem = { claimId: "t", verdict: "MISLEADING", quote: "All tests pass." };
const base = { mode: "notify", agent: "Kiro", total: 3, fixing: true } as const;

describe("alertText", () => {
  it("one problem names the agent and quotes it", () => {
    expect(alertText({ ...base, problems: [fail("New tasks now survive a refresh.")] }))
      .toBe('Kiro said "New tasks now survive a refresh." It doesn\'t. Kiro is fixing it.');
  });
  it("one problem with a clue appends it when the text stays under 180 characters", () => {
    const clue = "Nothing was saved in the browser's storage before the reload, so the page had nothing to bring back.";
    const text = alertText({ ...base, problems: [{ ...fail("New tasks now survive a refresh."), clue }] })!;
    expect(text).toBe(`Kiro said "New tasks now survive a refresh." It doesn't. Kiro is fixing it. ${clue}`);
    expect(text.length).toBeLessThan(180);
  });
  it("leaves the text unchanged when the clue would make it too long, or with several problems", () => {
    const long = { ...fail("New tasks now survive a refresh."), clue: "x".repeat(120) };
    expect(alertText({ ...base, problems: [long] })).toBe('Kiro said "New tasks now survive a refresh." It doesn\'t. Kiro is fixing it.');
    expect(alertText({ ...base, problems: [{ ...fail("a"), clue: "short" }, fail("b", "b")] })).toBe("2 claims aren't true. Kiro is fixing them. Run: tinkr report");
  });
  it("several problems say how many and point to the report", () => {
    expect(alertText({ ...base, agent: "Claude", problems: [fail("x", "a"), fail("y", "b"), mis] }))
      .toBe("3 claims aren't true. Claude is fixing them. Run: tinkr report");
  });
  it("misleading says the tests were weakened", () => {
    expect(alertText({ ...base, agent: "Claude", fixing: false, problems: [mis] }))
      .toBe('Claude said "All tests pass." Tests were weakened to pass.');
    expect(alertText({ ...base, agent: "Claude", problems: [mis] }))
      .toBe('Claude said "All tests pass." Tests were weakened to pass. Claude is fixing it.');
  });
  it("check mode does not say anyone is fixing it", () => {
    expect(alertText({ ...base, agent: "Your AI", fixing: false, problems: [fail("Sign-up works.")] })).toBe('Your AI said "Sign-up works." It doesn\'t.');
    expect(alertText({ ...base, agent: "Your AI", fixing: false, problems: [fail("a"), fail("b", "b")] })).toBe("2 claims aren't true. Run: tinkr report");
  });
  it("tells when the guard gave up", () => {
    expect(alertText({ ...base, fixing: false, gaveUp: "max-tries", problems: [fail("a"), fail("b", "b")] }))
      .toBe("Tinkr still sees 2 problems after 3 tries. Run: tinkr report");
    expect(alertText({ ...base, fixing: false, gaveUp: "max-tries", problems: [fail("a")] })).toBe("Tinkr still sees 1 problem after 3 tries. Run: tinkr report");
    expect(alertText({ ...base, fixing: false, gaveUp: "same-problems", problems: [fail("a")] })).toContain("the same as last time");
  });
  it("is silent when all is true, unless mode is all", () => {
    expect(alertText({ ...base, problems: [] })).toBeNull();
    expect(alertText({ ...base, mode: "all", problems: [] })).toBe("All 3 claims check out");
    expect(alertText({ ...base, mode: "all", total: 0, problems: [] })).toBeNull();
  });
  it("off never alerts", () => {
    expect(alertText({ ...base, mode: "off", problems: [fail("a")] })).toBeNull();
    expect(alertText({ ...base, mode: "off", problems: [] })).toBeNull();
  });
  it("shortens a very long quote", () => {
    const text = alertText({ ...base, problems: [fail("word ".repeat(80))] })!;
    expect(text.length).toBeLessThan(200);
    expect(text).toContain("…");
  });
});

describe("alertCommand", () => {
  it("macOS uses osascript with the title and the Funk sound, escaping quotes", () => {
    const c = alertCommand("darwin", 'Kiro said "A \\ B" now.', () => false)!;
    expect(c.file).toBe("osascript");
    expect(c.args[0]).toBe("-e");
    expect(c.args[1]).toBe('display notification "Kiro said \\"A \\\\ B\\" now." with title "Tinkr" sound name "Funk"');
  });
  it("escapes so an injected quote cannot end the AppleScript string", () => {
    expect(appleScriptEscape('x" & do shell script "y')).toBe('x\\" & do shell script \\"y');
    expect(appleScriptEscape("a\nb")).toBe("a b");
  });
  it("Linux uses notify-send when present, nothing otherwise", () => {
    expect(alertCommand("linux", "hi", (b) => b === "notify-send")).toEqual({ file: "notify-send", args: ["Tinkr", "hi"] });
    expect(alertCommand("linux", "hi", () => false)).toBeNull();
  });
  it("Windows passes the text in the environment and only toasts with BurntToast", () => {
    const c = alertCommand("win32", "it's \"x\"", () => false)!;
    expect(c.env).toEqual({ TINKR_ALERT_TEXT: "it's \"x\"" });
    expect(c.args.join(" ")).toContain("BurntToast");
    expect(c.args.join(" ")).not.toContain("it's");
    expect(c.args.join(" ")).not.toMatch(/msg|MessageBox/i);
  });
  it("other systems do nothing", () => {
    expect(alertCommand("freebsd", "hi", () => true)).toBeNull();
  });
});
