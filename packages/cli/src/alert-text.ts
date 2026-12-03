// The words of the desktop alert. Pure.

import { MAX_ATTEMPTS } from "./guard.js";
import type { Problem } from "./guard.js";
import { cmd } from "./how.js";

export type AlertMode = "notify" | "all" | "off";

export interface AlertInput {
  mode: AlertMode;
  problems: readonly Problem[];
  /** How many claims were checked (for the "all" mode message). */
  total: number;
  /** True when the agent is being sent back to fix it. */
  fixing: boolean;
  /** Set when the guard let the agent stop although problems remain, and why. */
  gaveUp?: "max-tries" | "same-problems";
}

const MAX_QUOTE = 100;
// A page error can be long; Tinkr's own sentence is kept to what fits in a notification.
const MAX_ALERT = 180;

function shorten(quote: string): string {
  const one = quote.replace(/\s+/g, " ").trim();
  return one.length <= MAX_QUOTE ? one : `${one.slice(0, MAX_QUOTE - 1).trimEnd()}…`;
}

/**
 * The text to show, or null for no alert. An alert exists only for a FAIL or a MISLEADING result: a clean turn,
 * a "couldn't check", an app that isn't running and Tinkr's own quiet passes never reach this function as problems.
 * The "all" mode is the one opt-in exception: it says so when every claim the AI made was true.
 */
export function alertText(i: AlertInput): string | null {
  if (i.mode === "off") return null;
  const n = i.problems.length;
  if (n === 0) {
    if (i.mode !== "all" || i.total === 0) return null;
    return i.total === 1 ? "1 claim checks out" : `All ${i.total} claims check out`;
  }
  if (i.gaveUp === "same-problems") {
    return `Tinkr still sees ${n} problem${n === 1 ? "" : "s"}, the same as last time. Run: ${cmd("report")}`;
  }
  if (i.gaveUp) {
    return `Tinkr still sees ${n} problem${n === 1 ? "" : "s"} after ${MAX_ATTEMPTS} tries. Run: ${cmd("report")}`;
  }
  if (n === 1 && i.problems[0]!.own) {
    const text = `${shorten(i.problems[0]!.quote)}${i.fixing ? " Your AI is fixing it." : ""}`;
    return text.length < MAX_ALERT ? text : shorten(i.problems[0]!.quote);
  }
  if (n === 1) {
    const p = i.problems[0]!;
    const what = p.verdict === "MISLEADING" ? "Tests were weakened to pass." : "It doesn't.";
    const text = `Your AI said "${shorten(p.quote)}" ${what}${i.fixing ? ` Your AI is fixing it.` : ""}`;
    // The first clue is added only when the whole alert stays short enough to read at a glance.
    const withClue = p.clue ? `${text} ${p.clue}` : text;
    return withClue.length < MAX_ALERT ? withClue : text;
  }
  const claims = i.problems.every((p) => p.own) ? `${n} things aren't right.` : `${n} claims aren't true.`;
  return `${claims}${i.fixing ? ` Your AI is fixing them.` : ""} Run: ${cmd("report")}`;
}
