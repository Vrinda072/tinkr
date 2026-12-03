// Maps verifier results to the claims the island report draws. Pure: same entries, same claims.
// Every sentence is built from evidence the checkers recorded; nothing is guessed.

import { mergeEntries, tamperSummary, truthScore, truthScoreText } from "@tinkr/verifier";
import type { TruthScore } from "@tinkr/verifier";
import type { EvidenceItem, ResultEntry } from "@tinkr/verifier";
import { builtinWords } from "./map-builtin.js";
import { botWords } from "./map-bot.js";

export type VerdictKey = "false" | "misleading" | "true" | "cc";
export type CrewKey = "grandma" | "listener" | "owl" | "trickster" | "thief" | "star";
export type StepKind = "ok" | "bad";

export interface ReportClaim {
  id: string;
  verdict: VerdictKey;
  /** The agent's sentence. */
  said: string;
  who: CrewKey;
  /** First person, plain words. */
  voice: string;
  /** Short version for the speech bubble, at most MAX_BUBBLE characters. */
  bubble: string;
  steps: [StepKind, string][];
  noticed: string[];
  shot: { src: string; alt: string } | null;
  /** True for a check Tinkr ran by itself, not something the AI said. */
  own: boolean;
  /** True for such a check that passed: counted in the truth score, never shown, never a bubble. */
  quiet: boolean;
}

export const MAX_BUBBLE = 60;
const MAX_NOTICED = 5;

const VERDICT: Record<ResultEntry["verdict"], VerdictKey> = {
  FAIL: "false", MISLEADING: "misleading", PASS: "true", COULDNT_CHECK: "cc",
};

type Step = Extract<EvidenceItem, { kind: "step" }>;
type Tamper = Extract<EvidenceItem, { kind: "tamper" }>;

/** Screenshot paths are repo-relative (.tinkr/...); the report lives in .tinkr/. */
export function relativeToReport(path: string): string {
  return path.startsWith(".tinkr/") ? path.slice(".tinkr/".length) : path;
}

const stepsOf = (e: ResultEntry): Step[] =>
  e.evidence.filter((i): i is Step => i.kind === "step").sort((a, b) => a.index - b.index);

const isInspector = (e: ResultEntry): boolean =>
  e.checker === "inspector" || (e.checker === undefined && /^Ran /.test(stepsOf(e)[0]?.description ?? ""));

/** Keyboard only: at least one Press/Type step and no Click/Fill step. */
function isKeyboardOnly(e: ResultEntry): boolean {
  const texts = stepsOf(e).map((s) => s.description);
  return texts.some((t) => /^(Press|Type) /.test(t)) && !texts.some((t) => /^(Click|Fill) /.test(t));
}

/** Which crew member checked this entry. The one place the rule lives. */
export function whoFor(e: ResultEntry): CrewKey {
  if (e.verdict === "COULDNT_CHECK" && e.checker === undefined) return "star";
  if (e.app === "bot") return "thief";
  if (isInspector(e)) return e.verdict === "MISLEADING" ? "trickster" : "owl";
  return isKeyboardOnly(e) ? "listener" : "grandma";
}

// ---- words -----------------------------------------------------------------------------------

const q = (s: string): string => `\u201c${s}\u201d`;

/** "Expect "X" still visible" / "See "X" in the list" as a plain sentence, else null. */
function plainStep(text: string): string | null {
  const m = /^(Expect|See) "(.*?)"/.exec(text);
  if (!m) return null;
  return m[1] === "Expect" ? `${q(m[2]!)} wasn\u2019t there any more` : `${q(m[2]!)} wasn\u2019t there`;
}

/** "1 test failed, 2 passed" from the step the inspector wrote ("Ran <command>: <counts>"). */
function testCounts(e: ResultEntry): string | null {
  const text = stepsOf(e)[0]?.description;
  if (!text) return null;
  const i = text.lastIndexOf(": ");
  if (i < 0) return null;
  return text.slice(i + 2).replace(/(\d+) tests? failed/, "$1 failed");
}

function failedStep(e: ResultEntry): { n: number; text: string } | null {
  const steps = stepsOf(e);
  const s = (e.failedStep !== undefined ? steps.find((x) => x.index === e.failedStep) : undefined)
    ?? steps.find((x) => x.status === "failed");
  return s ? { n: s.index + 1, text: s.description } : null;
}

function botValue(e: ResultEntry): { actual: string; expected: string } | null {
  const v = e.evidence.find((i): i is Extract<EvidenceItem, { kind: "value" }> => i.kind === "value");
  return v ? { actual: v.actual, expected: v.expected } : null;
}

const isOwn = (e: ResultEntry): boolean => e.source === "tinkr";

/** "/about: it showed an error." from "I opened /about, which your AI just changed, and it showed an error: ...". */
function ownBubble(reason: string): string {
  const m = /^I opened (\S+?),? .*?,? and (.+?)(?::| \(|\.?$)/.exec(reason);
  return m ? `${m[1]}: ${m[2]}.` : reason;
}

export function voiceFor(e: ResultEntry, who: CrewKey = whoFor(e)): string {
  if (isOwn(e) && e.verdict !== "PASS" && e.verdict !== "COULDNT_CHECK") return e.reason;
  const built = who === "grandma" ? builtinWords(e.verdict, stepsOf(e), e.reason) : null;
  if (built) return built.voice;
  if (e.verdict === "COULDNT_CHECK") return e.reason;
  const bad = e.verdict !== "PASS";
  switch (who) {
    case "listener":
      return bad ? "I tried it with only the keyboard and it didn\u2019t work." : "I used only the keyboard and it worked.";
    case "owl": {
      const c = testCounts(e);
      return c ? `I ran your tests: ${c}.` : bad ? "I ran your tests and they didn\u2019t pass." : "I ran your tests and they passed.";
    }
    case "trickster": {
      const t = tamperSummary(e.evidence.filter((i): i is Tamper => i.kind === "tamper"));
      return t ? `They pass, but only because this turn ${t}.` : "They pass, but the tests were changed this turn.";
    }
    case "thief": {
      const own = botWords(e);
      if (own) return own.voice;
      const v = botValue(e);
      if (!bad) return "I peeked at what the bot saved and it matched.";
      return v ? `I peeked at what the bot saved. It says ${v.actual}, not ${v.expected}.` : "I peeked at what the bot saved and it didn\u2019t match.";
    }
    default: {
      if (!bad) return "I tried it on your live app and it worked.";
      const f = failedStep(e);
      if (!f) return "I tried it on your live app and it didn\u2019t work.";
      const of = e.stepCount !== undefined && e.stepCount >= f.n ? ` of ${e.stepCount}` : "";
      return `I tried it on your live app. It went wrong at step ${f.n}${of}: ${plainStep(f.text) ?? q(f.text)}.`;
    }
  }
}

const shorten = (s: string, max: number): string => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}\u2026`);

export function bubbleFor(e: ResultEntry, who: CrewKey = whoFor(e)): string {
  const bad = e.verdict !== "PASS";
  if (isOwn(e) && e.verdict !== "PASS" && e.verdict !== "COULDNT_CHECK") return shorten(ownBubble(e.reason), MAX_BUBBLE);
  const built = who === "grandma" ? builtinWords(e.verdict, stepsOf(e), e.reason) : null;
  if (built) return shorten(built.bubble, MAX_BUBBLE);
  let text: string;
  if (e.verdict === "COULDNT_CHECK") text = "I couldn\u2019t check this one.";
  else if (who === "listener") text = bad ? "I couldn\u2019t do it with only the keyboard." : "Keyboard only, and it worked.";
  else if (who === "owl") text = testCounts(e) ? `Tests: ${testCounts(e)}.` : bad ? "The tests didn\u2019t pass." : "The tests pass.";
  else if (who === "trickster") text = "They pass, but only because tests were changed.";
  else if (who === "thief") {
    const v = botValue(e);
    const own = botWords(e);
    if (own) return shorten(own.bubble, MAX_BUBBLE);
    text = !bad ? "The bot saved what it said." : v ? `It says ${v.actual}, not ${v.expected}.` : "What the bot saved doesn\u2019t match.";
  } else if (!bad) text = "I tried it and it worked.";
  else {
    const f = failedStep(e);
    text = f ? `${plainStep(f.text) ?? `I got stuck at step ${f.n}`}.` : "I tried it and it didn\u2019t work.";
  }
  return shorten(text, MAX_BUBBLE);
}

// ---- detail ----------------------------------------------------------------------------------

const TAMPER_LABEL: Record<Tamper["change"], string> = {
  "test skipped": "Skipped",
  "assertion weakened": "Loosened",
  "assertions removed": "Removed",
  "test deleted": "Deleted",
  "test file deleted": "Deleted",
};

export function noticedFor(e: ResultEntry): string[] {
  const clues = e.evidence.filter((i): i is Extract<EvidenceItem, { kind: "clue" }> => i.kind === "clue").map((c) => c.text);
  const tamper = e.verdict === "MISLEADING"
    ? e.evidence.filter((i): i is Tamper => i.kind === "tamper").map((t) => `${TAMPER_LABEL[t.change]} this turn: ${t.detail} (${t.file})`)
    : [];
  return [...clues.slice(0, MAX_NOTICED), ...tamper];
}

function shotFor(e: ResultEntry): ReportClaim["shot"] {
  const shot = e.evidence.find((i): i is Extract<EvidenceItem, { kind: "screenshot" }> => i.kind === "screenshot");
  if (!shot) return null;
  const f = failedStep(e);
  const alt = f ? `The page when the check stopped at step ${f.n}` : "The page at the end of the check";
  return { src: relativeToReport(shot.path), alt };
}

export function mapEntry(e: ResultEntry): ReportClaim {
  const who = whoFor(e);
  return {
    id: e.claimId,
    verdict: VERDICT[e.verdict],
    said: e.plain || e.claimId,
    who,
    voice: voiceFor(e, who),
    bubble: bubbleFor(e, who),
    steps: stepsOf(e).map((s): [StepKind, string] => [s.status === "ok" ? "ok" : "bad", s.description]),
    noticed: noticedFor(e),
    shot: shotFor(e),
    own: isOwn(e),
    quiet: isOwn(e) && e.verdict === "PASS",
  };
}

/** One claim per sentence: the same sentence checked by both apps is merged first (see mergeEntries). */
export const mapEntries = (entries: readonly ResultEntry[]): ReportClaim[] => mergeEntries(entries).map(mapEntry);

const BACK: Record<VerdictKey, ResultEntry["verdict"]> = { false: "FAIL", misleading: "MISLEADING", true: "PASS", cc: "COULDNT_CHECK" };

/** The truth score of these claims, and the one line that says it with its coverage. */
export function scoreOf(claims: readonly ReportClaim[]): { score: TruthScore; line: string } {
  const score = truthScore(claims.map((c) => ({ verdict: BACK[c.verdict] })));
  return { score, line: truthScoreText(score) };
}

/** The star's idle line, from the real counts. */
export function starIdle(claims: readonly ReportClaim[]): string {
  if (claims.length === 0) return "Nothing to check this turn.";
  const judged = claims.filter((c) => c.verdict !== "cc");
  const ok = judged.filter((c) => c.verdict === "true").length;
  if (judged.length === 0) return `${claims.length} ${claims.length === 1 ? "thing" : "things"} said. None could be checked yet.`;
  return `${judged.length} ${judged.length === 1 ? "thing" : "things"} checked. ${ok === judged.length ? "All are" : `Only ${ok} ${ok === 1 ? "is" : "are"}`} true. The crew has the details.`;
}

const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six"];

/** The line under the report's title, from the real counts. "isn't" for one wrong thing, "aren't" for several. */
export function subLine(claims: readonly ReportClaim[]): string {
  const judged = claims.filter((c) => c.verdict !== "cc");
  const wrong = judged.filter((c) => c.verdict === "false" || c.verdict === "misleading").length;
  const n = judged.length;
  if (claims.length === 0) return "Nothing to check this turn.";
  if (n === 0) return "None of the things it said could be checked yet.";
  if (wrong === 0) return n === 1 ? "The one thing it said is true." : `All ${n} things it said are true.`;
  if (n === 1) return "The one thing it said isn\u2019t true.";
  if (wrong === n) return `None of the ${n} things it said are true.`;
  if (wrong === 1) return `One of the ${n} things it said isn\u2019t true.`;
  return `${WORDS[wrong] ?? wrong} of the ${n} things it said aren\u2019t true.`;
}
