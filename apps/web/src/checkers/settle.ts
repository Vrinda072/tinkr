// The honesty table. Pure: what the claim says x what was observed -> verdict and one plain sentence.
// PASS only for what was confirmed; anything the claim promises beyond that is COULDNT_CHECK.

import { cantTellReason, outcomeFor, outcomeMissedReason, classifyClaim, hiddenReason, nothingChangedReason, notFoundReason, notPressedReason, promisedPart } from "./words.js";
import type { Kind } from "./words.js";

export interface Seen {
  /** "none": nowhere; "hidden": only hidden matches; "found": a visible match. */
  found: "none" | "hidden" | "found";
  /** True when Tinkr must not press it (risky name, form, other site). */
  risky: boolean;
  /** Pressed: something visible changed. */
  effect: boolean;
  /** Pressed (or loaded): an uncaught page error showed up. */
  error: boolean;
  /** True when the thing was actually pressed. */
  pressed: boolean;
  /** How many pages were searched (for the "couldn't find" sentence). Default 1. */
  pages?: number;
  /** For a claim that promises a visible result: whether it was seen after pressing. */
  outcome?: "seen" | "missed";
}

export interface Settled {
  verdict: "PASS" | "FAIL" | "COULDNT_CHECK";
  /** The plain sentence for FAIL and COULDNT_CHECK. For PASS it is empty. */
  reason: string;
}

export function settle(claim: string, name: string, kind: Kind, seen: Seen): Settled {
  const promise = classifyClaim(claim, name);
  if (seen.found === "none") return { verdict: "FAIL", reason: notFoundReason(name, kind, seen.pages) };
  if (seen.found === "hidden") return { verdict: "COULDNT_CHECK", reason: hiddenReason(name, kind) };
  if (promise === "exists") return { verdict: "PASS", reason: "" };
  if (seen.risky || !seen.pressed) return { verdict: "COULDNT_CHECK", reason: notPressedReason(name, kind) };
  if (seen.error) return { verdict: "FAIL", reason: `Pressing the ${name} ${kind} caused an error on the page.` };
  if (promise === "outcome") {
    if (seen.outcome === "seen") return { verdict: "PASS", reason: "" };
    const o = outcomeFor(claim, name);
    return { verdict: "COULDNT_CHECK", reason: outcomeMissedReason(name, kind, o?.missing ?? "the result") };
  }
  if (promise === "result") return { verdict: "COULDNT_CHECK", reason: cantTellReason(name, kind, promisedPart(claim, name, kind)) };
  return seen.effect ? { verdict: "PASS", reason: "" } : { verdict: "COULDNT_CHECK", reason: nothingChangedReason(name, kind) };
}
