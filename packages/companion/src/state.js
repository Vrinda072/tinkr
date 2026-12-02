// The companion's brain, as pure functions. No Electron, no DOM, no timers, no clock: time is an argument,
// state is a plain object and every function returns a new one. The renderer draws `view(state, now)`.
//
// Modes (what the tiny island is doing):
//   quiet      nothing to say
//   watching   files changed: the star pulses brighter (8s after the last change)
//   checking   Tinkr is checking: the star spins, "Checking..." under the island
//   alert      someone found a new problem: they come out (`page` says who, 20s each, then back into the island),
//              then the island shows a red "!" for 2 minutes. After that the island looks quiet, but the latest
//              problems stay in `latest`: clicking the island brings them out again on demand.
//              A problem already shown on the previous check (same claim id) only gets the "!", it never pops out again.
//   open       the person clicked the island: the crew stand around it (`after` is the mode to go back to)
//   allGood    everything was true: sparkles and "All N check out" for 5 seconds

export const WATCH_MS = 8000;
export const PAGE_MS = 20_000;
export const BANG_MS = 2 * 60 * 1000;
export const ALL_GOOD_MS = 5000;
export const CLICK_MS = 4000;
export const CHECKING_TIMEOUT_MS = 5 * 60 * 1000;
export const STALE_CHECKING_MS = 2 * 60 * 1000;
export const STALE_DONE_MS = 30 * 60 * 1000;

export const CREW = ["grandma", "thief", "listener", "owl", "trickster", "star"];
export const NAMES = { grandma: "Grandma", thief: "Thief", listener: "Listener", owl: "Night Owl", trickster: "Trickster", star: "Tinkr" };
/** The report's idle lines (template.html, CREW[...].idle). The star's comes from starIdleLine. */
export const IDLE_LINES = {
  grandma: "I try your app like someone using it for the first time.",
  listener: "I use your app with only a keyboard.",
  owl: "I run your tests to see if they pass.",
  trickster: "I look for tests that were bent to pass.",
  thief: "I sneak a look at what your bot really saved.",
};
const VERDICTS = ["true", "false", "misleading", "cc"];
const isProblem = (r) => r.verdict === "false" || r.verdict === "misleading";

const plural = (n, one, many) => (n === 1 ? one : many);

export function createState() {
  return {
    mode: "quiet", after: "quiet", lastKey: "", claims: [], results: [], fixing: false,
    problems: [], latest: [], seen: [], bangUntil: 0, page: 0, pageSince: 0, auto: true, dismissed: false,
    speaking: null, watchUntil: 0, allGoodUntil: 0, allGoodText: "", checkingSince: 0, burst: 0, cue: { sound: null, n: 0 },
  };
}

// ---- reading a status ------------------------------------------------------------------------

/** A clean status, or null when `raw` is not one. Unknown crew become the star, unknown verdicts "cc". */
export function parseStatus(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.at !== "string" || Number.isNaN(Date.parse(raw.at))) return null;
  const who = (w) => (CREW.includes(w) ? w : "star");
  const text = (v) => (typeof v === "string" ? v : "");
  if (raw.phase === "checking" && Array.isArray(raw.claims)) {
    return {
      phase: "checking", at: raw.at,
      claims: raw.claims.filter((c) => c && typeof c === "object").map((c) => ({ id: text(c.id), said: text(c.said), who: who(c.who) })),
    };
  }
  if (raw.phase === "done" && Array.isArray(raw.results)) {
    return {
      phase: "done", at: raw.at, fixing: raw.fixing === true, report: text(raw.report) || ".tinkr/report.html",
      results: raw.results.filter((r) => r && typeof r === "object").map((r) => ({
        id: text(r.id), said: text(r.said), who: who(r.who), verdict: VERDICTS.includes(r.verdict) ? r.verdict : "cc",
        bubble: text(r.bubble), voice: text(r.voice),
      })),
    };
  }
  return null;
}

// ---- words -----------------------------------------------------------------------------------

/** The problems, as crew members, in the order they were found, each once. */
export function problemsOf(results) {
  const out = [];
  for (const r of results) if (isProblem(r) && !out.includes(r.who)) out.push(r.who);
  return out;
}

/** What the star says when all results are in. Never says "check out" about something that was not checked. */
export function summaryText(results, fixing) {
  const n = results.length;
  if (n === 0) return "Nothing to check this turn.";
  const bad = results.filter(isProblem).length;
  const cc = results.filter((r) => r.verdict === "cc").length;
  if (bad === 0 && cc === 0) return n === 1 ? "It checks out." : `All ${n} check out.`;
  const said = `Your AI said ${n} ${plural(n, "thing", "things")}.`;
  if (bad === 0) return `${said} ${cc} couldn\u2019t be checked yet.`;
  const untrue = bad === 1 ? "1 isn\u2019t true." : `${bad} aren\u2019t true.`;
  return `${said} ${untrue} ${fixing ? `Your AI is fixing ${bad === 1 ? "it" : "them"}.` : "The report has the details."}`;
}

/** The star's idle line, from the real counts (the same rule as the report's starIdle). */
export function starIdleLine(results) {
  if (results.length === 0) return "Nothing to check this turn.";
  const judged = results.filter((r) => r.verdict !== "cc");
  const ok = judged.filter((r) => r.verdict === "true").length;
  if (judged.length === 0) return `${results.length} ${plural(results.length, "thing", "things")} said. None could be checked yet.`;
  const all = ok === judged.length ? "All are" : `Only ${ok} ${ok === 1 ? "is" : "are"}`;
  return `${judged.length} ${plural(judged.length, "thing", "things")} checked. ${all} true. The crew has the details.`;
}

/** What a crew member says when clicked: their first problem, else their first finding, else their idle line. */
export function lineFor(state, who) {
  const mine = state.results.filter((r) => r.who === who && r.bubble && r.verdict !== "cc");
  const pick = mine.find(isProblem) ?? mine[0];
  if (pick) return { text: pick.bubble, verdict: pick.verdict };
  return { text: who === "star" ? starIdleLine(state.results) : IDLE_LINES[who] ?? "", verdict: null };
}

// ---- events ----------------------------------------------------------------------------------

/** The mode the island is really in: while open, the one it will go back to. */
const effective = (s) => (s.mode === "open" ? s.after : s.mode);
const setMode = (s, mode) => (s.mode === "open" ? { ...s, after: mode } : { ...s, mode, after: mode });
const cue = (s, sound) => ({ sound, n: s.cue.n + 1 });

/** One entry per crew member with a problem: what they say, in the order found. */
export function problemItems(results) {
  return problemsOf(results).map((who) => {
    const r = results.find((x) => x.who === who && isProblem(x));
    return { who, text: r.bubble || r.voice, verdict: r.verdict, claimId: r.id };
  });
}

/** A status arrived. `initial` is true for the file that was already there when the companion started. */
export function onStatus(state, raw, now, { initial = false } = {}) {
  const status = parseStatus(raw);
  if (!status) return state;
  const key = `${status.phase}|${status.at}`;
  if (key === state.lastKey) return state;
  const age = now - Date.parse(status.at);
  const keep = { lastKey: key, burst: state.burst, cue: state.cue };
  const open = state.mode === "open";

  if (status.phase === "checking") {
    if (initial && age > STALE_CHECKING_MS) return { ...state, lastKey: key };
    const next = { ...createState(), ...keep, seen: state.seen, claims: status.claims, checkingSince: now, mode: "checking", after: "checking" };
    return open ? { ...next, mode: "open" } : next;
  }

  if (initial && age > STALE_DONE_MS) return { ...state, lastKey: key };
  const latest = problemItems(status.results);
  const fresh = latest.filter((p) => !state.seen.includes(p.claimId));
  const allTrue = status.results.length > 0 && status.results.every((r) => r.verdict === "true");
  const base = {
    ...createState(), ...keep, results: status.results, fixing: status.fixing, latest,
    seen: latest.map((p) => p.claimId), problems: fresh.length > 0 ? fresh : latest,
  };
  let next;
  if (latest.length > 0) {
    // At start the answer is already known, and a problem the person already saw is not news: only the "!", then click.
    const pops = !initial && fresh.length > 0;
    next = {
      ...base, mode: "alert", after: "alert", page: 0, pageSince: now, auto: true, dismissed: !pops, bangUntil: now + BANG_MS,
      cue: pops ? cue(state, "pop") : state.cue,
    };
  } else if (allTrue && !initial) {
    next = {
      ...base, mode: "allGood", after: "allGood", allGoodUntil: now + ALL_GOOD_MS, allGoodText: summaryText(status.results, status.fixing).replace(/\.$/, ""),
      burst: state.burst + 1, cue: cue(state, "chime"),
    };
  } else {
    next = { ...base, mode: "quiet", after: "quiet" };
  }
  return open ? { ...next, mode: "open" } : next;
}

/** Project files changed (already debounced). Ignored while checking. */
export function onFiles(state, now) {
  const eff = effective(state);
  if (eff === "checking") return state;
  const s = { ...state, watchUntil: now + WATCH_MS };
  return eff === "quiet" || eff === "allGood" ? setMode(s, "watching") : s;
}

/** Bring out the latest problems, all of them, from the first. */
function showLatest(state, now) {
  if (state.latest.length === 0) return state;
  return { ...state, mode: "alert", after: "alert", problems: state.latest, page: 0, auto: true, dismissed: false, pageSince: now, cue: cue(state, "pop") };
}

/** The person clicked the island. Opens the crew, or brings back a character they sent away. */
export function onIslandClick(state, now) {
  // The latest problems come out again on demand, even after the "!" has faded.
  if (state.mode === "alert" && state.dismissed) return showLatest(state, now);
  if (state.mode === "open" || state.mode === "alert") return state;
  return { ...state, mode: "open", after: state.mode, speaking: null };
}

/** The close button or Escape: sends the character back (alert) or shrinks the crew back to the island (open). */
export function onClose(state, now) {
  if (state.mode === "alert" && !state.dismissed) return { ...state, dismissed: true };
  if (state.mode === "open") {
    const s = { ...state, mode: state.after, speaking: null };
    return s.mode === "alert" ? { ...s, dismissed: false, pageSince: now } : s;
  }
  return state;
}

/** The "1 of 3" arrows. Paging by hand stops the automatic advance. */
export function onPage(state, delta, now) {
  if (state.mode !== "alert" || state.dismissed) return state;
  const page = Math.max(0, Math.min(state.problems.length - 1, state.page + delta));
  if (page === state.page) return state;
  return { ...state, page, auto: false, pageSince: now, cue: cue(state, "pop") };
}

/** The person clicked a crew member (open mode only): they say their latest finding or idle line. */
export function onClick(state, who, now) {
  if (state.mode !== "open" || !CREW.includes(who)) return state;
  const line = lineFor(state, who);
  const problem = line.verdict === "false" || line.verdict === "misleading";
  return { ...state, speaking: { who, text: line.text, verdict: line.verdict, showMe: problem, until: now + CLICK_MS } };
}

// ---- time ------------------------------------------------------------------------------------

/** Advance the clock. `hovering` is true while the pointer is over a bubble: a "Show me" bubble stays. */
export function tick(state, now, { hovering = false } = {}) {
  let s = state;
  const eff = effective(s);
  if (eff === "checking" && now - s.checkingSince > CHECKING_TIMEOUT_MS) s = setMode({ ...s, claims: [] }, "quiet");
  else if (eff === "watching" && now >= s.watchUntil) s = setMode(s, "quiet");
  else if (eff === "allGood" && now >= s.allGoodUntil) s = setMode(s, "quiet");
  else if (s.mode === "alert" && !s.dismissed) {
    // Whoever is out stays 20s (the pointer on the card holds them), then the next one comes, or they go back in.
    if (hovering) s = { ...s, pageSince: now };
    else if (now - s.pageSince >= PAGE_MS) {
      s = s.auto && s.page < s.problems.length - 1
        ? { ...s, page: s.page + 1, pageSince: now, cue: cue(s, "pop") }
        : { ...s, dismissed: true };
    }
  }
  if (s.speaking && now >= s.speaking.until && !(hovering && s.speaking.showMe)) s = { ...s, speaking: null };
  return s;
}

// ---- what to draw ----------------------------------------------------------------------------

export const OUT_WHEN_OPEN = ["grandma", "thief", "listener", "owl", "trickster"];

export function view(state, now) {
  const open = state.mode === "open";
  const eff = effective(state);
  const showing = state.mode === "alert" && !state.dismissed;
  const item = showing ? state.problems[state.page] : null;
  const label = open ? null
    : eff === "checking" ? "Checking..."
    : eff === "allGood" && now < state.allGoodUntil ? state.allGoodText
    : null;
  return {
    mode: state.mode,
    size: open ? "open" : showing ? "alert" : "tiny",
    pulse: now < state.watchUntil,
    spin: eff === "checking",
    glow: eff === "checking",
    sparkle: eff === "allGood" && now < state.allGoodUntil,
    burst: state.burst,
    label,
    out: open ? OUT_WHEN_OPEN : item ? [item.who] : [],
    card: item ? {
      who: item.who, name: NAMES[item.who], text: item.text, verdict: item.verdict, showMe: true,
      page: state.page + 1, count: state.problems.length, canPrev: state.page > 0, canNext: state.page < state.problems.length - 1,
    } : null,
    islandBang: state.mode === "alert" && state.dismissed && now < state.bangUntil,
    bang: open ? state.latest.map((p) => p.who) : item ? [item.who] : [],
    bubble: open && state.speaking ? { ...state.speaking, name: NAMES[state.speaking.who] } : null,
    cue: state.cue,
  };
}
