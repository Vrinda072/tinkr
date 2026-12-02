// The companion's brain, as pure functions. No Electron, no DOM, no timers, no clock: time is an argument,
// state is a plain object and every function returns a new one. The renderer draws `view(state, now)`.
//
//   idle -> watching (files changed) -> idle/done
//   idle/watching/done -> checking (status "checking") -> done (status "done") -> idle (all true, after the dance)
//
// "done" with problems lasts until the next check: those crew members keep popping up with their "!".

export const SPEAK_MS = 3500;
export const WATCH_MS = 8000;
export const CLICK_MS = 4000;
export const CELEBRATE_MS = 4000;
export const REMIND_GAP_MS = 5000;
export const GAP_MS = 250;
export const CHECKING_TIMEOUT_MS = 5 * 60 * 1000;
export const STALE_CHECKING_MS = 2 * 60 * 1000;
export const STALE_DONE_MS = 30 * 60 * 1000;
export const MAX_SAID = 60;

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

export const shorten = (s, max) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}\u2026`);
const plural = (n, one, many) => (n === 1 ? one : many);

export function createState() {
  return {
    mode: "idle", lastKey: "", claims: [], results: [], fixing: false, problems: [], revealed: [],
    queue: [], speaking: null, nextSpeakAt: 0, nextRemindAt: 0, remindIdx: 0,
    watchUntil: 0, celebrateUntil: 0, checkingSince: 0, waves: {},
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

/** One small "Checking: ..." bubble per crew member named in the claims (their first claim). */
export function checkingBubbles(claims) {
  const out = [];
  for (const c of claims) if (!out.some((b) => b.who === c.who)) out.push({ who: c.who, text: `Checking: ${shorten(c.said, MAX_SAID)}`, kind: "checking" });
  return out;
}

// ---- events ----------------------------------------------------------------------------------

const settled = (s) => (s.problems.length > 0 ? "done" : "idle");

/** A status arrived. `initial` is true for the file that was already there when the companion started. */
export function onStatus(state, raw, now, { initial = false } = {}) {
  const status = parseStatus(raw);
  if (!status) return state;
  const key = `${status.phase}|${status.at}`;
  if (key === state.lastKey) return state;
  const age = now - Date.parse(status.at);

  if (status.phase === "checking") {
    if (initial && age > STALE_CHECKING_MS) return { ...state, lastKey: key };
    return {
      ...createState(), lastKey: key, mode: "checking", claims: status.claims, checkingSince: now, waves: state.waves,
    };
  }

  const problems = problemsOf(status.results);
  const base = { ...createState(), lastKey: key, results: status.results, fixing: status.fixing, problems, waves: state.waves };
  if (initial) {
    // Already-known results: show only what is still wrong. Do not replay the speeches.
    if (age > STALE_DONE_MS) return { ...state, lastKey: key };
    return {
      ...base, mode: settled(base), nextRemindAt: now + REMIND_GAP_MS,
      revealed: status.results.filter((r) => r.verdict === "true").map((r) => r.id),
    };
  }
  const queue = status.results.map((r) => ({
    kind: "result", who: r.who, text: r.bubble || (r.verdict === "cc" ? "I couldn\u2019t check this one." : r.voice),
    verdict: r.verdict, claimId: r.id, showMe: isProblem(r), sound: isProblem(r) ? "pop" : null,
  }));
  const allTrue = status.results.length > 0 && status.results.every((r) => r.verdict === "true");
  queue.push({
    kind: "summary", who: "star", text: summaryText(status.results, status.fixing), verdict: null, showMe: problems.length > 0,
    sound: allTrue ? "chime" : null, celebrate: allTrue,
  });
  return { ...base, mode: "done", queue, nextSpeakAt: now, nextRemindAt: Infinity };
}

/** Project files changed (already debounced). Ignored while checking. */
export function onFiles(state, now) {
  if (state.mode === "checking") return state;
  if (state.mode === "watching") return { ...state, watchUntil: now + WATCH_MS };
  return {
    ...state, mode: "watching", watchUntil: now + WATCH_MS, queue: [], nextRemindAt: Infinity,
    speaking: { kind: "working", who: "star", text: "Your AI is working...", verdict: null, showMe: false, sound: null, until: now + SPEAK_MS },
  };
}

/** The person clicked a crew member: they wave and say their latest finding. */
export function onClick(state, who, now) {
  if (!CREW.includes(who)) return state;
  const line = lineFor(state, who);
  const problem = line.verdict === "false" || line.verdict === "misleading";
  return {
    ...state,
    waves: { ...state.waves, [who]: now + CLICK_MS },
    speaking: { kind: "click", who, text: line.text, verdict: line.verdict, showMe: problem, sound: null, until: now + CLICK_MS },
    nextSpeakAt: now + CLICK_MS + GAP_MS,
    nextRemindAt: Math.max(state.nextRemindAt, now + CLICK_MS + REMIND_GAP_MS),
  };
}

// ---- time ------------------------------------------------------------------------------------

/** Advance the clock. `hovering` is true while the pointer is over a bubble: a "Show me" bubble stays. */
export function tick(state, now, { hovering = false } = {}) {
  let s = state;

  if (s.mode === "checking" && now - s.checkingSince > CHECKING_TIMEOUT_MS) {
    s = { ...s, mode: "idle", claims: [] };
  }
  if (s.mode === "watching" && now >= s.watchUntil) {
    s = { ...s, mode: settled(s), nextRemindAt: now + REMIND_GAP_MS, nextSpeakAt: now };
    if (s.speaking && s.speaking.kind === "working") s = { ...s, speaking: null };
  }
  if (s.speaking && now >= s.speaking.until && !(hovering && s.speaking.showMe)) {
    s = { ...s, speaking: null, nextSpeakAt: now + GAP_MS };
  }

  if (!s.speaking && s.mode === "done") {
    if (s.queue.length > 0 && now >= s.nextSpeakAt) {
      const [item, ...rest] = s.queue;
      s = {
        ...s, queue: rest,
        speaking: { ...item, until: now + SPEAK_MS },
        revealed: item.kind === "result" && item.verdict === "true" ? [...s.revealed, item.claimId] : s.revealed,
        celebrateUntil: item.celebrate ? now + CELEBRATE_MS : s.celebrateUntil,
        nextRemindAt: rest.length === 0 ? now + SPEAK_MS + REMIND_GAP_MS : Infinity,
      };
    } else if (s.queue.length === 0 && s.problems.length > 0 && now >= s.nextRemindAt) {
      const mine = s.problems[s.remindIdx % s.problems.length];
      const r = s.results.find((x) => x.who === mine && isProblem(x));
      s = {
        ...s, remindIdx: s.remindIdx + 1,
        speaking: { kind: "reminder", who: mine, text: r?.bubble ?? "", verdict: r?.verdict ?? "false", claimId: r?.id, showMe: true, sound: "pop", until: now + SPEAK_MS },
        nextRemindAt: now + SPEAK_MS + REMIND_GAP_MS,
      };
    } else if (s.queue.length === 0 && s.problems.length === 0 && now >= s.celebrateUntil) {
      s = { ...s, mode: "idle" };
    }
  }
  return s;
}

// ---- what to draw ----------------------------------------------------------------------------

export function view(state, now) {
  const speaking = state.speaking;
  const bubbles = [];
  if (state.mode === "checking") bubbles.push(...checkingBubbles(state.claims).filter((b) => !(speaking?.kind === "click" && b.who === speaking.who)));
  if (speaking && (state.mode !== "checking" || speaking.kind === "click")) {
    bubbles.push({ who: speaking.who, text: speaking.text, kind: speaking.kind, showMe: speaking.showMe, verdict: speaking.verdict, sound: speaking.sound });
  }

  const hop = new Set();
  if (state.mode === "checking") for (const c of state.claims) hop.add(c.who);
  if (speaking && speaking.verdict === "true") hop.add(speaking.who);

  const celebrating = now < state.celebrateUntil;
  const waving = new Set(Object.entries(state.waves).filter(([, until]) => now < until).map(([w]) => w));
  if (celebrating) for (const w of CREW) waving.add(w);

  const checks = [];
  for (const r of state.results) {
    if (r.verdict === "true" && state.revealed.includes(r.id) && !state.problems.includes(r.who) && !checks.includes(r.who)) checks.push(r.who);
  }
  return {
    mode: state.mode,
    facingUp: state.mode === "watching",
    gather: state.mode === "checking",
    celebrating,
    bubbles,
    bang: state.mode === "checking" ? [] : state.problems,
    checks,
    hop: [...hop],
    waving: [...waving],
  };
}
