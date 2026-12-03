import { describe, expect, it } from "vitest";
import { NOTHING_SEEN, judgeOutcome, outcomeOf } from "./outcome.js";
import type { Observed } from "./outcome.js";

const seen = (o: Partial<Observed>): Observed => ({ ...NOTHING_SEEN, urlBefore: "http://x/", urlAfter: "http://x/", ...o });

describe("what the claim promises", () => {
  const table: [string, string | null][] = [
    ["shows a confirmation", "confirmation"],
    ["displays a success message", "confirmation"],
    ["pops up a toast", "message"],
    ['shows "Profile saved"', "text"],
    ["goes to the dashboard", "navigation"],
    ["redirects to /login", "navigation"],
    ["opens a dialog", "open"],
    ["makes the banner disappear", "disappear"],
    ["shows your tasks", "appear"],
    ["works", null],
    ["", null],
  ];
  it.each(table)("%s", (rest, kind) => expect(outcomeOf(rest)?.kind ?? null).toBe(kind));
});

describe("what was seen", () => {
  const conf = outcomeOf("shows a confirmation")!;
  it("sees nothing: no match", () => expect(judgeOutcome(conf, seen({})).matched).toBe(false));
  it("new text such as Profile saved", () => {
    const v = judgeOutcome(conf, seen({ added: ["Profile saved"] }));
    expect(v).toEqual({ matched: true, saw: "Saw \u201cProfile saved\u201d appear" });
  });
  it("an error message is not a confirmation", () => expect(judgeOutcome(conf, seen({ added: ["Name is required"], live: ["Name is required"] })).matched).toBe(false));
  it("a new status element is a confirmation", () => expect(judgeOutcome(conf, seen({ live: ["All good"] })).matched).toBe(true));
  it("a native alert saying saved", () => expect(judgeOutcome(conf, seen({ native: ["Saved!"] })).matched).toBe(true));
  it("unrelated text is not a confirmation", () => expect(judgeOutcome(conf, seen({ added: ["12:01:03"] })).matched).toBe(false));
  it("navigation needs the address to change and the target to fit", () => {
    const nav = outcomeOf("goes to the dashboard")!;
    expect(judgeOutcome(nav, seen({})).matched).toBe(false);
    expect(judgeOutcome(nav, seen({ urlAfter: "http://x/settings" })).matched).toBe(false);
    expect(judgeOutcome(nav, seen({ urlAfter: "http://x/dashboard" })).matched).toBe(true);
  });
  it("quoted text must be the text that appeared", () => {
    const t = outcomeOf('shows "Profile saved"')!;
    expect(judgeOutcome(t, seen({ added: ["Saved!"] })).matched).toBe(false);
    expect(judgeOutcome(t, seen({ added: ["Profile saved."] })).matched).toBe(true);
  });
  it("disappear needs something to be gone", () => {
    const g = outcomeOf("makes it disappear")!;
    expect(judgeOutcome(g, seen({})).matched).toBe(false);
    expect(judgeOutcome(g, seen({ removed: ["Welcome banner"] })).matched).toBe(true);
  });
});
