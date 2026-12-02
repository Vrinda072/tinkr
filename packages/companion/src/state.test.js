import { describe, expect, it } from "vitest";
import {
  CELEBRATE_MS, CHECKING_TIMEOUT_MS, CLICK_MS, IDLE_LINES, REMIND_GAP_MS, SPEAK_MS, STALE_CHECKING_MS, STALE_DONE_MS, WATCH_MS,
  checkingBubbles, createState, lineFor, onClick, onFiles, onStatus, parseStatus, problemsOf, starIdleLine, summaryText, tick, view,
} from "./state.js";

const T0 = Date.parse("2025-12-03T10:00:00.000Z");
const iso = (ms) => new Date(ms).toISOString();
const checking = (at = T0, claims = [{ id: "a", said: "Sign-up works.", who: "grandma" }, { id: "b", said: "Tests pass.", who: "owl" }]) => ({ phase: "checking", at: iso(at), claims });
const res = (id, who, verdict, bubble = `${who} says ${verdict}`) => ({ id, said: `said ${id}`, who, verdict, bubble, voice: `voice ${id}` });
const done = (results, { at = T0 + 1000, fixing = true } = {}) => ({ phase: "done", at: iso(at), fixing, truth: { true: 0, total: 0 }, results, report: ".tinkr/report.html" });
const MIXED = [res("a", "grandma", "false"), res("b", "owl", "true"), res("c", "trickster", "misleading"), res("d", "listener", "cc")];

/** Run ticks every 100ms until `until`, collecting each distinct speaking bubble. */
function run(state, from, until, opts) {
  const spoken = [];
  for (let t = from; t <= until; t += 100) {
    state = tick(state, t, opts);
    const sp = state.speaking;
    if (sp && !spoken.some((x) => x.sp === sp)) spoken.push({ sp, at: t });
  }
  return { state, spoken };
}

describe("parseStatus", () => {
  it("accepts both shapes and cleans odd values", () => {
    expect(parseStatus(checking())?.claims).toHaveLength(2);
    const d = parseStatus(done([{ id: "x", said: "s", who: "nobody", verdict: "weird", bubble: "b", voice: "v" }]));
    expect(d.results[0]).toMatchObject({ who: "star", verdict: "cc" });
  });
  it.each([null, 5, {}, { phase: "checking" }, { phase: "done", at: "nope", results: [] }, { phase: "other", at: iso(T0) }, { phase: "done", at: iso(T0), results: "x" }])("rejects %j", (raw) => {
    expect(parseStatus(raw)).toBeNull();
  });
});

describe("status transitions", () => {
  it("idle -> checking: clears old results, gathers the named crew", () => {
    const s = onStatus(onStatus(createState(), done(MIXED), T0 + 1000), checking(T0 + 50000), T0 + 50000);
    expect(s.mode).toBe("checking");
    expect(s.results).toEqual([]);
    expect(s.problems).toEqual([]);
    const v = view(s, T0 + 50000);
    expect(v.gather).toBe(true);
    expect(v.bang).toEqual([]);
    expect([...v.hop].sort()).toEqual(["grandma", "owl"]);
  });
  it("checking -> done: queue has one line per result then the summary", () => {
    const s = onStatus(onStatus(createState(), checking(), T0), done(MIXED), T0 + 1000);
    expect(s.mode).toBe("done");
    expect(s.queue.map((q) => q.kind)).toEqual(["result", "result", "result", "result", "summary"]);
    expect(s.problems).toEqual(["grandma", "trickster"]);
    expect(view(s, T0 + 1000).bang).toEqual(["grandma", "trickster"]);
  });
  it("ignores a status it has already handled, and malformed ones", () => {
    const s = onStatus(createState(), done(MIXED), T0 + 1000);
    expect(onStatus(s, done(MIXED), T0 + 2000)).toBe(s);
    expect(onStatus(s, { nope: 1 }, T0 + 2000)).toBe(s);
    const c = onStatus(createState(), checking(), T0);
    expect(onStatus(c, checking(), T0 + 10)).toBe(c);
  });
  it("loads a recent done status silently at start: problems only, no speeches", () => {
    const s = onStatus(createState(), done(MIXED, { at: T0 }), T0 + 60_000, { initial: true });
    expect(s.mode).toBe("done");
    expect(s.queue).toEqual([]);
    expect(s.problems).toEqual(["grandma", "trickster"]);
    expect(view(s, T0 + 60_000).checks).toEqual(["owl"]);
  });
  it("ignores stale statuses at start", () => {
    expect(onStatus(createState(), done(MIXED, { at: T0 }), T0 + STALE_DONE_MS + 1, { initial: true }).mode).toBe("idle");
    expect(onStatus(createState(), checking(T0), T0 + STALE_CHECKING_MS + 1, { initial: true }).mode).toBe("idle");
    expect(onStatus(createState(), checking(T0), T0 + 1000, { initial: true }).mode).toBe("checking");
  });
  it("a checking that never finishes falls back to idle", () => {
    let s = onStatus(createState(), checking(), T0);
    expect(tick(s, T0 + CHECKING_TIMEOUT_MS - 1).mode).toBe("checking");
    s = tick(s, T0 + CHECKING_TIMEOUT_MS + 1);
    expect(s.mode).toBe("idle");
    expect(view(s, T0 + CHECKING_TIMEOUT_MS + 1).gather).toBe(false);
  });
});

describe("checking bubbles", () => {
  it("one per crew member, 'Checking: ' plus the claim cut at 60 characters", () => {
    const long = "x".repeat(100);
    const b = checkingBubbles([{ id: "1", said: long, who: "grandma" }, { id: "2", said: "second", who: "grandma" }, { id: "3", said: "Tests pass.", who: "owl" }]);
    expect(b.map((x) => x.who)).toEqual(["grandma", "owl"]);
    expect(b[0].text).toBe(`Checking: ${"x".repeat(59)}\u2026`);
    expect(b[0].text.length).toBe("Checking: ".length + 60);
    expect(b[1].text).toBe("Checking: Tests pass.");
  });
  it("view shows them while checking", () => {
    const v = view(onStatus(createState(), checking(), T0), T0);
    expect(v.bubbles.map((b) => b.text)).toEqual(["Checking: Sign-up works.", "Checking: Tests pass."]);
  });
});

describe("who speaks next", () => {
  it("one at a time, 3.5s each, in result order, then the star's summary", () => {
    const s0 = onStatus(onStatus(createState(), checking(), T0), done(MIXED), T0 + 1000);
    const { spoken } = run(s0, T0 + 1000, T0 + 1000 + 5 * (SPEAK_MS + 300));
    const first = spoken.slice(0, 5).map((x) => [x.sp.who, x.sp.kind]);
    expect(first).toEqual([["grandma", "result"], ["owl", "result"], ["trickster", "result"], ["listener", "result"], ["star", "summary"]]);
    for (let i = 1; i < 5; i++) expect(spoken[i].at - spoken[i - 1].at).toBeGreaterThanOrEqual(SPEAK_MS);
    expect(first[0]).toEqual(["grandma", "result"]);
    expect(spoken[0].sp.text).toBe("grandma says false");
  });
  it("a true result makes its crew member hop and later keeps a green check", () => {
    let s = onStatus(createState(), done([res("b", "owl", "true", "Tests: 3 passed.")]), T0);
    s = tick(s, T0);
    expect(view(s, T0).hop).toEqual(["owl"]);
    expect(view(s, T0).checks).toEqual(["owl"]);
    expect(view(onStatus(createState(), done([res("b", "owl", "true")]), T0), T0).checks).toEqual([]); // not yet revealed
  });
  it("after the summary, problem crew keep popping up, one after another, with Show me", () => {
    const s0 = onStatus(createState(), done([res("a", "grandma", "false"), res("c", "trickster", "misleading")]), T0);
    const after = T0 + 3 * (SPEAK_MS + 300);
    const { state, spoken } = run(s0, T0, after + 40_000);
    const reminders = spoken.filter((x) => x.sp.kind === "reminder");
    expect(reminders.length).toBeGreaterThanOrEqual(4);
    expect(reminders.slice(0, 4).map((x) => x.sp.who)).toEqual(["grandma", "trickster", "grandma", "trickster"]);
    expect(reminders.every((x) => x.sp.showMe && x.sp.sound === "pop")).toBe(true);
    expect(reminders[1].at - reminders[0].at).toBeGreaterThanOrEqual(SPEAK_MS + REMIND_GAP_MS);
    expect(state.mode).toBe("done");
  });
  it("a new check ends the popping up", () => {
    let s = onStatus(createState(), done([res("a", "grandma", "false")]), T0);
    s = run(s, T0, T0 + 20_000).state;
    s = onStatus(s, checking(T0 + 21_000), T0 + 21_000);
    s = run(s, T0 + 21_000, T0 + 60_000).state;
    expect(s.speaking).toBeNull();
    expect(view(s, T0 + 60_000).bang).toEqual([]);
  });
  it("holds a Show me bubble while the pointer is over it", () => {
    let s = onStatus(createState(), done([res("a", "grandma", "false")]), T0);
    s = tick(s, T0);
    expect(tick(s, T0 + SPEAK_MS + 1, { hovering: true }).speaking?.who).toBe("grandma");
    expect(tick(s, T0 + SPEAK_MS + 1, { hovering: false }).speaking).toBeNull();
  });
  it("a bubble without Show me is never held", () => {
    let s = onStatus(createState(), done([res("b", "owl", "true")]), T0);
    s = tick(s, T0);
    expect(tick(s, T0 + SPEAK_MS + 1, { hovering: true }).speaking?.who).not.toBe("owl");
  });
});

describe("problems set", () => {
  it("is false and misleading only, each crew member once, in order", () => {
    expect(problemsOf(MIXED)).toEqual(["grandma", "trickster"]);
    expect(problemsOf([res("a", "owl", "false"), res("b", "owl", "misleading"), res("c", "star", "cc")])).toEqual(["owl"]);
    expect(problemsOf([res("a", "owl", "true"), res("b", "star", "cc")])).toEqual([]);
    expect(problemsOf([])).toEqual([]);
  });
});

describe("summary text", () => {
  const t = (n) => Array.from({ length: n }, (_, i) => res(`t${i}`, "grandma", "true"));
  it.each([
    [[...t(1), res("f", "owl", "false"), ...t(1)], true, "Your AI said 3 things. 1 isn\u2019t true. Your AI is fixing it."],
    [[...t(3), res("f", "owl", "false"), res("m", "trickster", "misleading")], true, "Your AI said 5 things. 2 aren\u2019t true. Your AI is fixing them."],
    [[res("f", "owl", "false"), res("m", "trickster", "misleading")], false, "Your AI said 2 things. 2 aren\u2019t true. The report has the details."],
    [t(4), true, "All 4 check out."],
    [t(1), true, "It checks out."],
    [[...t(2), res("c", "star", "cc")], true, "Your AI said 3 things. 1 couldn\u2019t be checked yet."],
    [[], true, "Nothing to check this turn."],
  ])("%#", (results, fixing, text) => expect(summaryText(results, fixing)).toBe(text));
  it("never names an agent", () => {
    for (const r of [MIXED, [res("a", "owl", "true")], []]) expect(summaryText(r, true)).not.toMatch(/kiro|claude|codex|gemini|cursor/i);
  });
  it("the star says it, and when all true the crew wave and dance for 4 seconds", () => {
    let s = onStatus(createState(), done([res("a", "grandma", "true"), res("b", "owl", "true")]), T0);
    const { spoken } = run(s, T0, T0 + 3 * (SPEAK_MS + 300));
    const summary = spoken.find((x) => x.sp.kind === "summary");
    expect(summary.sp).toMatchObject({ who: "star", text: "All 2 check out.", sound: "chime" });
    const summaryAt = summary.at;
    s = run(s, T0, summaryAt).state;
    expect(s.celebrateUntil).toBe(summaryAt + CELEBRATE_MS);
    expect(view(s, summaryAt + 1).waving.sort()).toEqual(["grandma", "listener", "owl", "star", "thief", "trickster"]);
    expect(view(s, summaryAt + CELEBRATE_MS).celebrating).toBe(false);
    expect(run(s, summaryAt, summaryAt + CELEBRATE_MS + SPEAK_MS + 600).state.mode).toBe("idle");
  });
  it("no dance when something is not true or not checked", () => {
    for (const r of [MIXED, [res("a", "owl", "true"), res("b", "star", "cc")]]) {
      let s = onStatus(createState(), done(r), T0);
      s = run(s, T0, T0 + 6 * (SPEAK_MS + 300)).state;
      expect(s.celebrateUntil).toBe(0);
    }
  });
});

describe("file-change debounce and watching", () => {
  it("a change starts watching for 8s and the star says Your AI is working... once per burst", () => {
    let s = onFiles(createState(), T0);
    expect(s.mode).toBe("watching");
    expect(view(s, T0).facingUp).toBe(true);
    expect(view(s, T0).bubbles).toEqual([expect.objectContaining({ who: "star", text: "Your AI is working..." })]);
    const first = s.speaking;
    s = onFiles(s, T0 + 3000); // same burst
    expect(s.speaking).toBe(first);
    expect(s.watchUntil).toBe(T0 + 3000 + WATCH_MS);
    expect(tick(s, T0 + 3000 + WATCH_MS - 1).mode).toBe("watching");
    s = tick(s, T0 + 3000 + WATCH_MS);
    expect(s.mode).toBe("idle");
    expect(view(s, T0 + 20000).facingUp).toBe(false);
    s = onFiles(s, T0 + 30_000); // a new burst
    expect(s.speaking).not.toBe(first);
    expect(s.speaking.text).toBe("Your AI is working...");
  });
  it("is ignored while checking", () => {
    const s = onStatus(createState(), checking(), T0);
    expect(onFiles(s, T0 + 10)).toBe(s);
  });
  it("keeps the problems: after watching, popping up resumes", () => {
    let s = onStatus(createState(), done([res("a", "grandma", "false")]), T0);
    s = onFiles(s, T0 + 20_000);
    expect(view(s, T0 + 20_000).bang).toEqual(["grandma"]);
    s = tick(s, T0 + 20_000 + WATCH_MS);
    expect(s.mode).toBe("done");
    expect(run(s, T0 + 28_000, T0 + 45_000).spoken.some((x) => x.sp.kind === "reminder")).toBe(true);
  });
  it("a new check during watching takes over", () => {
    const s = onStatus(onFiles(createState(), T0), checking(T0 + 1000), T0 + 1000);
    expect(s.mode).toBe("checking");
    expect(view(s, T0 + 1000).facingUp).toBe(false);
  });
});

describe("click", () => {
  const s0 = onStatus(createState(), done(MIXED), T0);
  it("says the member's problem first, waves, and is held for Show me", () => {
    const s = onClick(s0, "grandma", T0 + 100);
    expect(s.speaking).toMatchObject({ who: "grandma", text: "grandma says false", showMe: true, kind: "click" });
    expect(view(s, T0 + 200).waving).toContain("grandma");
    expect(view(s, T0 + 100 + CLICK_MS).waving).not.toContain("grandma");
  });
  it("says a true finding without Show me, and the idle line when there is none", () => {
    expect(onClick(s0, "owl", T0).speaking).toMatchObject({ text: "owl says true", showMe: false });
    expect(lineFor(s0, "thief")).toEqual({ text: IDLE_LINES.thief, verdict: null });
    expect(onClick(createState(), "grandma", T0).speaking.text).toBe(IDLE_LINES.grandma);
  });
  it("skips couldn't-check findings and uses the star's counts", () => {
    expect(lineFor(s0, "listener").text).toBe(IDLE_LINES.listener);
    expect(lineFor(s0, "star").text).toBe(starIdleLine(MIXED));
    expect(starIdleLine(MIXED)).toBe("3 things checked. Only 1 is true. The crew has the details.");
    expect(starIdleLine([])).toBe("Nothing to check this turn.");
  });
  it("works while checking, and ignores unknown names", () => {
    const c = onStatus(createState(), checking(), T0);
    expect(view(onClick(c, "grandma", T0), T0).bubbles.filter((b) => b.who === "grandma")).toHaveLength(1);
    expect(onClick(c, "ghost", T0)).toBe(c);
  });
});
