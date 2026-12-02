// Clues for a failed bot check. Pure: compares what was asked, what the tool was called with and what
// was saved. Each sentence only states a difference that was read from the files.

import type { EvidenceItem } from "@tinkr/verifier";

export type Clue = Extract<EvidenceItem, { kind: "clue" }>;

export interface BotFacts {
  /** The field the claim is about, for example "day". */
  field: string;
  /** What the claim said it should be, for example "Friday". */
  expected: string;
  /** What the store holds, or "(missing)". */
  actual: string;
  /** The last logged tool call for this item, when there is one. */
  call?: { tool: string; value: string | undefined };
}

export function botClues(f: BotFacts): Clue[] {
  if (f.actual === f.expected) return [];
  const clues: Clue[] = [];
  const missing = f.actual === "(missing)";
  clues.push({
    kind: "clue",
    source: "storage",
    text: missing
      ? `The bot was asked to save ${f.expected}, but nothing was saved for ${f.field}.`
      : `The bot was asked to save ${f.expected}, but saved ${f.actual}.`,
  });
  if (f.call && f.call.value !== undefined && f.call.value !== f.actual) {
    clues.push({
      kind: "clue",
      source: "storage",
      text: `The bot called ${f.call.tool} with ${f.field} ${f.call.value}, but ${missing ? "nothing" : f.actual} was saved.`,
    });
  }
  return clues;
}
