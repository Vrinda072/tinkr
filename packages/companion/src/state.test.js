import { describe, expect, it } from "vitest";
import {
  ALL_GOOD_MS, BANG_MS, CHECKING_TIMEOUT_MS, CLICK_MS, IDLE_LINES, PAGE_MS, STALE_CHECKING_MS, STALE_DONE_MS, WATCH_MS,
  createState, lineFor, onClick, onClose, onFiles, onIslandClick, onPage, onStatus, parseStatus, problemsOf, starIdleLine, summaryText, tick, view,
} from "./state.js";

const T0 = Date.parse("2025-12-03T10:00:00.000Z");
const iso = (ms) => new Date(ms).toISOString();
const checking = (at = T0, claims = [{ id: "a", said: "Sign-up works.", who: "grandma" }, { id: "b", said: "Tests pass.", who: "owl" }]) => ({ phase: "checking", at: iso(at), claims });
const res = (id, who, verdict, bubble = `${who} says ${verdict}`) => ({ id, said: `said ${id}`, who, verdict, bubble, voice: `voice ${id}` });
const done = (results, { at = T0 + 1000, fixing = true } = {}) => ({ phase: "done", at: iso(at), fixing, truth: { true: 0, total: 0 }, results, report: ".tinkr/report.html" });
const MIXED = [res("a", "grandma", "false"), res("b", "owl", "true"), res("c", "trickster", "misleading"), res("d", "listener", "cc")];
const THREE = [res("a", "grandma", "false"), res("b", "owl", "misleading"), res("c", "trickster", "false")];
const ALL_TRUE = [res("a", "grandma", "true"), res("b", "owl", "true"), res("c", "listener", "true")];
const doneState = (results, now = T0 + 1000) => onStatus(createState(), done(results), now);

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

describe("quiet and status transitions", () => {
  it("starts quiet: tiny, no label, nobody out", () => {
    const v = view(createState(), T0);
    expect(v).toMatchObject({ mode: "quiet", size: "tiny", label: null, out: [], card: null, islandBang: false, spin: false, pulse: false });
  });
  it("checking: the star spins, the island glows, 'Checking...' shows, nobody is out", () => {
    const s = onStatus(createState(), checking(), T0);
    expect(s.mode).toBe("checking");
    expect(view(s, T0)).toMatchObject({ size: "tiny", spin: true, glow: true, label: "Checking...", out: [], card: null });
  });
  it("a new check clears the old problems and the island '!'", () => {
    const s = onStatus(doneState(MIXED), checking(T0 + 50_000), T0 + 50_000);
    expect(s.results).toEqual([]);
    expect(s.problems).toEqual([]);
    expect(view(s, T0 + 50_000)).toMatchObject({ islandBang: false, bang: [], out: [] });
  });
  it("ignores a status it has already handled, and malformed ones", () => {
    const s = doneState(MIXED);
    expect(onStatus(s, done(MIXED), T0 + 2000)).toBe(s);
    expect(onStatus(s, { nope: 1 }, T0 + 2000)).toBe(s);
    const c = onStatus(createState(), checking(), T0);
    expect(onStatus(c, checking(), T0 + 10)).toBe(c);
  });
  it("ignores stale statuses at start", () => {
    expect(onStatus(createState(), done(MIXED, { at: T0 }), T0 + STALE_DONE_MS + 1, { initial: true }).mode).toBe("quiet");
    expect(onStatus(createState(), checking(T0), T0 + STALE_CHECKING_MS + 1, { initial: true }).mode).toBe("quiet");
    expect(onStatus(createState(), checking(T0), T0 + 1000, { initial: true }).mode).toBe("checking");
  });
  it("loads a recent done with problems silently at start: the island '!', nobody out", () => {
    const s = onStatus(createState(), done(MIXED, { at: T0 }), T0 + 60_000, { initial: true });
    expect(s.mode).toBe("alert");
    expect(s.cue.n).toBe(0);
    expect(view(s, T0 + 60_000)).toMatchObject({ size: "tiny", islandBang: true, out: [], card: null });
    expect(view(onIslandClick(s, T0 + 61_000), T0 + 61_000)).toMatchObject({ size: "alert", islandBang: false, out: ["grandma"] });
  });
  it("loads a recent all-true done at start as quiet, with no celebration", () => {
    const s = onStatus(createState(), done(ALL_TRUE, { at: T0 }), T0 + 1000, { initial: true });
    expect(s.mode).toBe("quiet");
    expect(view(s, T0 + 1000).label).toBeNull();
  });
  it("a check that never finishes falls back to quiet", () => {
    let s = onStatus(createState(), checking(), T0);
    expect(tick(s, T0 + CHECKING_TIMEOUT_MS - 1).mode).toBe("checking");
    s = tick(s, T0 + CHECKING_TIMEOUT_MS + 1);
    expect(s.mode).toBe("quiet");
    expect(view(s, T0 + CHECKING_TIMEOUT_MS + 1)).toMatchObject({ spin: false, label: null });
  });
  it("nothing true or false (only couldn't-check, or no results) stays quiet with no label", () => {
    for (const r of [[], [res("a", "star", "cc")], [res("a", "owl", "true"), res("b", "star", "cc")]]) {
      const s = doneState(r);
      expect(s.mode).toBe("quiet");
      expect(view(s, T0 + 1000).label).toBeNull();
    }
  });
});

describe("watching", () => {
  it("a change makes the star pulse for 8s after the last change; no bubbles", () => {
    let s = onFiles(createState(), T0);
    expect(s.mode).toBe("watching");
    expect(view(s, T0)).toMatchObject({ pulse: true, bubble: null, card: null, out: [], size: "tiny" });
    s = onFiles(s, T0 + 3000);
    expect(s.watchUntil).toBe(T0 + 3000 + WATCH_MS);
    expect(tick(s, T0 + 3000 + WATCH_MS - 1).mode).toBe("watching");
    s = tick(s, T0 + 3000 + WATCH_MS);
    expect(s.mode).toBe("quiet");
    expect(view(s, T0 + 20_000).pulse).toBe(false);
  });
  it("is ignored while checking", () => {
    const s = onStatus(createState(), checking(), T0);
    expect(onFiles(s, T0 + 10)).toBe(s);
  });
  it("a new check during watching takes over", () => {
    const s = onStatus(onFiles(createState(), T0), checking(T0 + 1000), T0 + 1000);
    expect(s.mode).toBe("checking");
    expect(view(s, T0 + 1000).pulse).toBe(false);
  });
  it("keeps the alert: the star pulses but whoever is out stays out", () => {
    const s = onFiles(doneState(MIXED), T0 + 20_000);
    expect(s.mode).toBe("alert");
    expect(view(s, T0 + 20_000)).toMatchObject({ pulse: true, out: ["grandma"] });
  });
});

describe("all good", () => {
  it("sparkles and 'All N check out' for 5 seconds, then quiet", () => {
    let s = doneState(ALL_TRUE);
    expect(s.mode).toBe("allGood");
    expect(s.burst).toBe(1);
    expect(s.cue).toEqual({ sound: "chime", n: 1 });
    expect(view(s, T0 + 1000)).toMatchObject({ label: "All 3 check out", sparkle: true, size: "tiny", out: [] });
    expect(view(tick(s, T0 + 1000 + ALL_GOOD_MS - 1), T0 + 1000 + ALL_GOOD_MS - 1).label).toBe("All 3 check out");
    s = tick(s, T0 + 1000 + ALL_GOOD_MS);
    expect(s.mode).toBe("quiet");
    expect(view(s, T0 + 1000 + ALL_GOOD_MS)).toMatchObject({ label: null, sparkle: false });
  });
  it("says 'It checks out' for a single result", () => expect(view(doneState([res("a", "owl", "true")]), T0 + 1000).label).toBe("It checks out"));
  it("never when something is false, misleading or couldn't be checked", () => {
    for (const r of [MIXED, [res("a", "owl", "true"), res("b", "star", "cc")]]) {
      const s = doneState(r);
      expect(s.mode).not.toBe("allGood");
      expect(view(s, T0 + 1000).label).toBeNull();
      expect(view(s, T0 + 1000).sparkle).toBe(false);
    }
  });
});

describe("alert: who is out", () => {
  it("only the crew member with a problem comes out, with their words and a Show me; the window grows", () => {
    const s = doneState([res("a", "grandma", "false", "I couldn\u2019t sign up."), res("b", "owl", "true")]);
    const v = view(s, T0 + 1000);
    expect(s.mode).toBe("alert");
    expect(v).toMatchObject({ size: "alert", out: ["grandma"], bang: ["grandma"], islandBang: false, label: null });
    expect(v.card).toMatchObject({ who: "grandma", name: "Grandma", text: "I couldn\u2019t sign up.", showMe: true, page: 1, count: 1, canPrev: false, canNext: false });
    expect(s.cue).toEqual({ sound: "pop", n: 1 });
  });
  it("misleading looks the same as false", () => {
    const a = view(doneState([res("a", "owl", "false", "x")]), T0 + 1000);
    const b = view(doneState([res("a", "owl", "misleading", "x")]), T0 + 1000);
    expect({ ...b, card: { ...b.card, verdict: "" } }).toEqual({ ...a, card: { ...a.card, verdict: "" } });
    expect(b).toMatchObject({ size: "alert", out: ["owl"] });
  });
  it("uses the voice line when a result has no bubble", () => {
    expect(view(doneState([{ ...res("a", "owl", "false"), bubble: "" }]), T0 + 1000).card.text).toBe("voice a");
  });
  it("the problem set is false and misleading only, each crew member once, in order", () => {
    expect(problemsOf(MIXED)).toEqual(["grandma", "trickster"]);
    expect(problemsOf([res("a", "owl", "false"), res("b", "owl", "misleading"), res("c", "star", "cc")])).toEqual(["owl"]);
    expect(problemsOf([res("a", "owl", "true"), res("b", "star", "cc")])).toEqual([]);
    expect(problemsOf([])).toEqual([]);
  });
});

describe("alert: several problems come out one after another", () => {
  const at = T0 + 1000;
  it("each for 20 seconds, in the order found, then the last one goes back in", () => {
    let s = doneState(THREE, at);
    expect(view(s, at).card).toMatchObject({ who: "grandma", page: 1, count: 3, canPrev: false, canNext: true });
    expect(tick(s, at + PAGE_MS - 1).page).toBe(0);
    s = tick(s, at + PAGE_MS);
    expect(view(s, at + PAGE_MS).out).toEqual(["owl"]);
    expect(view(s, at + PAGE_MS).card).toMatchObject({ page: 2, count: 3 });
    expect(tick(s, at + 2 * PAGE_MS - 1).page).toBe(1);
    s = tick(s, at + 2 * PAGE_MS);
    expect(view(s, at + 2 * PAGE_MS)).toMatchObject({ out: ["trickster"], card: expect.objectContaining({ page: 3, canNext: false, canPrev: true }) });
    expect(tick(s, at + 3 * PAGE_MS - 1).dismissed).toBe(false);
    s = tick(s, at + 3 * PAGE_MS);
    expect(view(s, at + 3 * PAGE_MS)).toMatchObject({ out: [], card: null, size: "tiny", islandBang: true });
    expect(s.page).toBe(2);
  });
  it("each coming out pops (sound cue)", () => {
    let s = doneState(THREE, at);
    const n = s.cue.n;
    s = tick(s, at + PAGE_MS);
    expect(s.cue.n).toBe(n + 1);
  });
  it("next and previous page through them, stop at the ends and stop the automatic advance", () => {
    let s = doneState(THREE, at);
    s = onPage(s, 1, at + 1000);
    expect(view(s, at + 1000).card).toMatchObject({ who: "owl", page: 2 });
    expect(tick(s, at + 1000 + 3 * PAGE_MS).page).toBe(1); // no automatic advance after paging by hand
    s = onPage(s, 1, at + 2000);
    expect(s.page).toBe(2);
    expect(onPage(s, 1, at + 3000)).toBe(s);
    s = onPage(onPage(s, -1, at + 4000), -1, at + 5000);
    expect(view(s, at + 5000).card).toMatchObject({ who: "grandma", page: 1, canPrev: false });
    expect(onPage(s, -1, at + 6000)).toBe(s);
  });
  it("paging does nothing with one problem or nobody out", () => {
    const one = doneState([res("a", "owl", "false")], at);
    expect(onPage(one, 1, at)).toBe(one);
    const gone = onClose(one, at);
    expect(onPage(gone, 1, at)).toBe(gone);
    expect(onPage(createState(), 1, at).mode).toBe("quiet");
  });
});

describe("alert: sending the character back", () => {
  const at = T0 + 1000;
  it("close puts them back in the island and the island shows a '!'", () => {
    const s = onClose(doneState(THREE, at), at + 100);
    expect(s.mode).toBe("alert");
    expect(view(s, at + 100)).toMatchObject({ size: "tiny", out: [], card: null, islandBang: true, bang: [] });
  });
  it("the island '!' fades 2 minutes after the check, and the next check clears it", () => {
    let s = onClose(doneState(THREE, at), at + 100);
    expect(view(s, at + BANG_MS - 1).islandBang).toBe(true);
    s = tick(s, at + BANG_MS);
    expect(view(s, at + BANG_MS)).toMatchObject({ islandBang: false, size: "tiny", out: [], label: null });
    s = onFiles(s, at + 60 * 60_000);
    expect(view(s, at + 60 * 60_000).pulse).toBe(true); // the star still reacts to edits
    s = onStatus(s, checking(at + 3_700_000), at + 3_700_000);
    expect(view(s, at + 3_700_000)).toMatchObject({ islandBang: false, label: "Checking..." });
    s = onStatus(s, done(ALL_TRUE, { at: at + 3_800_000 }), at + 3_800_000);
    expect(view(s, at + 3_800_000).islandBang).toBe(false);
  });
  it("a closed character is not brought back by the automatic paging", () => {
    const s = tick(onClose(doneState(THREE, at), at + 100), at + 10 * PAGE_MS);
    expect(s.page).toBe(0);
    expect(view(s, at + 10 * PAGE_MS).out).toEqual([]);
  });
  it("clicking the island brings the latest problems back on demand, even after the '!' faded", () => {
    let s = onClose(doneState(THREE, at), at + 100);
    s = tick(s, at + BANG_MS + 1);
    s = onIslandClick(s, at + BANG_MS + 2);
    expect(view(s, at + BANG_MS + 2)).toMatchObject({ size: "alert", out: ["grandma"], islandBang: false });
    expect(s.cue.sound).toBe("pop");
    s = tick(s, at + BANG_MS + 2 + PAGE_MS);
    expect(view(s, at + BANG_MS + 2 + PAGE_MS).card).toMatchObject({ who: "owl", page: 2, count: 3 });
    s = tick(tick(s, at + BANG_MS + 2 + 2 * PAGE_MS), at + BANG_MS + 2 + 3 * PAGE_MS);
    expect(view(s, at + BANG_MS + 2 + 3 * PAGE_MS)).toMatchObject({ out: [], islandBang: false }); // gets out of the way again
  });
  it("the pointer on the card holds the character out", () => {
    let s = doneState([res("a", "owl", "false")], at);
    s = tick(s, at + PAGE_MS - 1, { hovering: true });
    s = tick(s, at + PAGE_MS + 5000, { hovering: true });
    expect(view(s, at + PAGE_MS + 5000).out).toEqual(["owl"]);
    expect(view(tick(s, at + 2 * PAGE_MS + 5000), at + 2 * PAGE_MS + 5000).out).toEqual([]);
  });
  it("clicking the island while someone is out does nothing", () => {
    const s = doneState(THREE, at);
    expect(onIslandClick(s, at + 10)).toBe(s);
  });
  it("close with nothing to close does nothing", () => {
    const q = createState();
    expect(onClose(q, T0)).toBe(q);
  });
});

describe("open: the island was clicked", () => {
  it("opens from quiet, watching, checking and allGood; the crew stand around the island", () => {
    for (const s of [createState(), onFiles(createState(), T0), onStatus(createState(), checking(), T0), doneState(ALL_TRUE)]) {
      const o = onIslandClick(s, T0 + 2000);
      expect(o.mode).toBe("open");
      expect(view(o, T0 + 2000)).toMatchObject({ size: "open", out: ["grandma", "thief", "listener", "owl", "trickster"], label: null, card: null });
    }
  });
  it("close and Escape (the same event) shrink back to what it was", () => {
    for (const make of [() => createState(), () => onFiles(createState(), T0), () => onStatus(createState(), checking(), T0)]) {
      const before = make();
      const back = onClose(onIslandClick(before, T0 + 1), T0 + 2);
      expect(back.mode).toBe(before.mode);
      expect(view(back, T0 + 2).size).toBe("tiny");
    }
  });
  it("click a crew member: their problem first, held for Show me, then the finding, then the idle line", () => {
    expect(onIslandClick(doneState(MIXED), T0 + 2000).mode).toBe("alert"); // someone is out: the island does not open
    const q = onStatus(createState(), done([res("b", "owl", "true", "Tests: 3 passed."), res("d", "listener", "cc")]), T0);
    const open = onIslandClick(q, T0 + 100);
    expect(onClick(open, "owl", T0 + 200).speaking).toMatchObject({ who: "owl", text: "Tests: 3 passed.", showMe: false });
    expect(view(onClick(open, "owl", T0 + 200), T0 + 300).bubble).toMatchObject({ name: "Night Owl", text: "Tests: 3 passed.", showMe: false });
    expect(onClick(open, "thief", T0 + 200).speaking.text).toBe(IDLE_LINES.thief);
    expect(onClick(open, "listener", T0 + 200).speaking.text).toBe(IDLE_LINES.listener);
    expect(onClick(open, "star", T0 + 200).speaking.text).toBe(starIdleLine(q.results));
  });
  it("a problem is said with Show me and the crew show their '!' while open", () => {
    let s = onClose(doneState(MIXED), T0 + 1001);
    s = onStatus(onStatus(s, checking(T0 + 5000), T0 + 5000), done([res("a", "grandma", "false", "Sign-up broke.")], { at: T0 + 6000 }), T0 + 6000);
    expect(s.mode).toBe("alert");
    const o = onIslandClick({ ...s, mode: "quiet", dismissed: true }, T0 + 7000);
    expect(onClick(o, "grandma", T0 + 7000).speaking).toMatchObject({ text: "Sign-up broke.", showMe: true });
    expect(view(o, T0 + 7000).bang).toEqual(["grandma"]);
  });
  it("the bubble goes after 4 seconds unless the pointer is on a Show me bubble", () => {
    const open = onIslandClick(createState(), T0);
    const s = onClick(open, "grandma", T0);
    expect(tick(s, T0 + CLICK_MS - 1).speaking).not.toBeNull();
    expect(tick(s, T0 + CLICK_MS).speaking).toBeNull();
    const bad = onClick(onIslandClick({ ...onStatus(createState(), done([res("a", "grandma", "false")]), T0), mode: "quiet", dismissed: true }, T0), "grandma", T0);
    expect(tick(bad, T0 + CLICK_MS + 1, { hovering: true }).speaking?.who).toBe("grandma");
    expect(tick(bad, T0 + CLICK_MS + 1, { hovering: false }).speaking).toBeNull();
  });
  it("clicking a crew member does nothing unless open, and unknown names are ignored", () => {
    const q = createState();
    expect(onClick(q, "grandma", T0)).toBe(q);
    const o = onIslandClick(q, T0);
    expect(onClick(o, "ghost", T0)).toBe(o);
  });
  it("closing clears the bubble", () => {
    const o = onClick(onIslandClick(createState(), T0), "owl", T0);
    expect(onClose(o, T0 + 10).speaking).toBeNull();
  });
  it("events while open are recorded, and closing goes to what they led to", () => {
    let o = onIslandClick(createState(), T0);
    o = onStatus(o, checking(T0 + 10), T0 + 10);
    expect(o.mode).toBe("open");
    expect(onClose(o, T0 + 20).mode).toBe("checking");
    o = onStatus(o, done(THREE, { at: T0 + 1000 }), T0 + 1000);
    expect(o.mode).toBe("open");
    const back = onClose(o, T0 + 2000);
    expect(view(back, T0 + 2000)).toMatchObject({ size: "alert", out: ["grandma"] });
    let w = onFiles(onIslandClick(createState(), T0), T0 + 10);
    expect(w.mode).toBe("open");
    expect(view(w, T0 + 10).pulse).toBe(true);
    w = tick(w, T0 + 10 + WATCH_MS);
    expect(onClose(w, T0 + 20_000).mode).toBe("quiet");
  });
  it("paging and the automatic advance wait while open", () => {
    let s = onStatus(createState(), done(THREE, { at: T0 }), T0);
    s = { ...onIslandClick({ ...s, mode: "quiet", after: "quiet" }, T0 + 10), after: "alert" };
    expect(tick(s, T0 + 10 * PAGE_MS).page).toBe(0);
    expect(onPage(s, 1, T0)).toBe(s);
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
  it("never names an agent, anywhere the companion speaks", () => {
    for (const r of [MIXED, [res("a", "owl", "true")], []]) expect(summaryText(r, true)).not.toMatch(/kiro|claude|codex|gemini|cursor/i);
    for (const who of ["grandma", "thief", "listener", "owl", "trickster", "star"]) expect(lineFor(createState(), who).text).not.toMatch(/kiro|claude|codex|gemini|cursor/i);
  });
});

describe("lineFor", () => {
  const s0 = doneState(MIXED);
  it("says a member's problem first, else a true finding, else the idle line", () => {
    expect(lineFor(s0, "grandma")).toEqual({ text: "grandma says false", verdict: "false" });
    expect(lineFor(s0, "owl")).toEqual({ text: "owl says true", verdict: "true" });
    expect(lineFor(s0, "thief")).toEqual({ text: IDLE_LINES.thief, verdict: null });
  });
  it("skips couldn't-check findings and uses the star's counts", () => {
    expect(lineFor(s0, "listener").text).toBe(IDLE_LINES.listener);
    expect(lineFor(s0, "star").text).toBe(starIdleLine(MIXED));
    expect(starIdleLine(MIXED)).toBe("3 things checked. Only 1 is true. The crew has the details.");
    expect(starIdleLine([])).toBe("Nothing to check this turn.");
  });
});

describe("only a false or misleading result ever brings anyone out", () => {
  const cases = [
    ["nothing at all (a quiet pass is not even listed)", []],
    ["only couldn't-check", [res("a", "star", "cc"), res("b", "grandma", "cc")]],
    ["the app isn't running", [{ ...res("a", "grandma", "cc"), voice: "Your app isn't running, so I couldn't try this." }]],
    ["true and couldn't-check", [res("a", "owl", "true"), res("b", "grandma", "cc")]],
    ["all true", ALL_TRUE],
  ];
  it.each(cases)("%s: no alert, nobody out, no '!' on the island", (_name, results) => {
    const s = doneState(results);
    expect(s.mode).not.toBe("alert");
    expect(s.problems).toEqual([]);
    expect(view(s, T0 + 1000)).toMatchObject({ out: [], card: null, islandBang: false });
    expect(s.cue.sound).not.toBe("pop");
  });

  it("couldn't-check results stay completely quiet, with no sparkle and no label", () => {
    const v = view(doneState([res("a", "star", "cc")]), T0 + 1000);
    expect(v).toMatchObject({ mode: "quiet", label: null, sparkle: false });
  });

  it("a false or misleading result does bring the crew member out", () => {
    for (const verdict of ["false", "misleading"]) {
      const s = doneState([res("a", "grandma", verdict)]);
      expect(view(s, T0 + 1000).out).toEqual(["grandma"]);
    }
  });
});

describe("already-seen problems", () => {
  const at = T0 + 1000;
  const second = (results, now) => onStatus(doneState(THREE, at), done(results, { at: now }), now);
  it("the same claim id failing again does not pop out: only the '!' for 2 minutes", () => {
    const now = at + 30_000;
    const s = second(THREE, now);
    expect(s.cue.n).toBe(doneState(THREE, at).cue.n);
    expect(view(s, now)).toMatchObject({ size: "tiny", out: [], card: null, islandBang: true });
    expect(view(tick(s, now + BANG_MS - 1), now + BANG_MS - 1).islandBang).toBe(true);
    expect(view(tick(s, now + BANG_MS), now + BANG_MS).islandBang).toBe(false);
    expect(view(onIslandClick(s, now + 5), now + 5).card).toMatchObject({ count: 3 }); // on demand: all of them
  });
  it("survives the 'checking' status in between", () => {
    const s = onStatus(onStatus(doneState(THREE, at), checking(at + 1000), at + 1000), done(THREE, { at: at + 5000 }), at + 5000);
    expect(view(s, at + 5000)).toMatchObject({ out: [], islandBang: true });
  });
  it("only the new problems pop out, one after another", () => {
    const now = at + 30_000;
    const s = second([res("a", "grandma", "false"), res("z", "thief", "false"), res("y", "listener", "misleading")], now);
    expect(view(s, now)).toMatchObject({ size: "alert", out: ["thief"], card: expect.objectContaining({ page: 1, count: 2 }) });
    expect(s.cue.sound).toBe("pop");
    expect(view(tick(s, now + PAGE_MS), now + PAGE_MS).out).toEqual(["listener"]);
  });
  it("a problem that was fixed and then broke again is new", () => {
    let s = second(ALL_TRUE, at + 10_000);
    s = onStatus(s, done(THREE, { at: at + 20_000 }), at + 20_000);
    expect(view(s, at + 20_000)).toMatchObject({ size: "alert", out: ["grandma"] });
  });
  it("a problem someone else's fix replaced is new even when the same crew member reports it", () => {
    const s = second([res("q", "grandma", "false")], at + 10_000);
    expect(view(s, at + 10_000).out).toEqual(["grandma"]);
  });
});
