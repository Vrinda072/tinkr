// Clues for a failed browser check. Pure: plain facts in, plain sentences out. No guesses: each
// sentence says only what was seen. Priority order: errors, requests, storage, hidden text, "no errors".

import type { EvidenceItem } from "@tinkr/verifier";

export type Clue = Extract<EvidenceItem, { kind: "clue" }>;

export const MAX_CLUES = 5;
export const MAX_MESSAGE = 200;
export const MAX_VALUE = 80;
export const MAX_VISIBLE = 300;

/** What the browser showed or stored at one moment. Cookie values are never kept. */
export interface StorageSnapshot {
  /** "start" after the first page load; "step" after a fill/click/press/type; "before-reload". */
  at: "start" | "step" | "before-reload";
  /** Index of the step this was taken at. */
  stepIndex: number;
  local: Record<string, string>;
  session: Record<string, string>;
  /** Cookie names only. */
  cookies: string[];
}

export interface RequestFact {
  method: string;
  /** Path only: no host, no query. */
  path: string;
  /** HTTP status, or undefined when the request never got an answer. */
  status?: number;
}

export interface BrowserFacts {
  consoleErrors: string[];
  pageErrors: string[];
  requests: RequestFact[];
  snapshots: StorageSnapshot[];
  /** The text an expect_text step looked for, if the failed step was one. */
  expectedText?: string;
  /** True when the expected text is in the HTML but not visible. */
  expectedHidden?: boolean;
  /** First 300 characters of the visible page text at failure. */
  visibleText?: string;
}

export const emptyFacts = (): BrowserFacts => ({ consoleErrors: [], pageErrors: [], requests: [], snapshots: [] });

export function trimText(text: string, max: number): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length <= max ? one : `${one.slice(0, max - 1).trimEnd()}…`;
}

/** "/api/tasks" from a full URL or a path; the query and fragment are dropped. */
export function pathOf(url: string): string {
  try {
    return new URL(url, "http://local.invalid").pathname;
  } catch {
    return url.split(/[?#]/)[0] || "/";
  }
}

/** Items in order of first appearance, with how many times each appeared. */
function counted(items: string[]): { text: string; n: number }[] {
  const seen = new Map<string, number>();
  for (const t of items) seen.set(t, (seen.get(t) ?? 0) + 1);
  return [...seen].map(([text, n]) => ({ text, n }));
}

const times = (n: number): string => (n > 1 ? ` (${n} times)` : "");

const keysOf = (s: StorageSnapshot): string[] => [
  ...Object.keys(s.local),
  ...Object.keys(s.session),
  ...s.cookies.map((c) => `cookie ${c}`),
];

/** Storage keys present in `after` that were not in `before`. */
export function keysAdded(before: StorageSnapshot, after: StorageSnapshot): string[] {
  const had = new Set(keysOf(before));
  return keysOf(after).filter((k) => !had.has(k));
}

function errorClues(f: BrowserFacts): Clue[] {
  return counted([...f.pageErrors, ...f.consoleErrors].map((t) => trimText(t, MAX_MESSAGE))).map(({ text, n }) => ({
    kind: "clue", source: "console", text: `The page showed an error: ${text}${times(n)}`,
  }));
}

function requestClues(f: BrowserFacts): Clue[] {
  const lines = f.requests.map((r) =>
    `${r.method.toUpperCase()} ${r.path} ${r.status === undefined ? "couldn't connect" : `returned ${r.status}`}`);
  return counted(lines).map(({ text, n }) => ({ kind: "clue", source: "network", text: `A request failed: ${text}${times(n)}` }));
}

function storageClue(f: BrowserFacts, failedStep: number | undefined): Clue | undefined {
  if (failedStep === undefined) return undefined;
  const start = f.snapshots.find((s) => s.at === "start");
  const before = [...f.snapshots].reverse().find((s) => s.at === "before-reload" && s.stepIndex < failedStep);
  if (!start || !before) return undefined;
  const added = keysAdded(start, before);
  if (added.length === 0) {
    return { kind: "clue", source: "storage", text: "Nothing was saved in the browser's storage before the reload, so the page had nothing to bring back." };
  }
  if (f.expectedText === undefined) return undefined;
  const names = added.slice(0, 3).map((k) => `"${k}"`).join(", ") + (added.length > 3 ? " and more" : "");
  return {
    kind: "clue", source: "storage",
    text: `The browser's storage had ${names} before the reload, but the page didn't show it afterwards; it may not be reading it back on load.`,
  };
}

function hiddenClue(f: BrowserFacts): Clue | undefined {
  if (!f.expectedHidden || !f.expectedText) return undefined;
  if (f.visibleText?.includes(f.expectedText)) return undefined;
  return { kind: "clue", source: "page", text: `'${trimText(f.expectedText, 80)}' is on the page but hidden.` };
}

/** At most MAX_CLUES clues for a failed run. `failedStep` is the zero-based index of the failed step. */
export function buildClues(facts: BrowserFacts, failedStep: number | undefined): Clue[] {
  const errors = errorClues(facts);
  const requests = requestClues(facts);
  const clues: Clue[] = [...errors, ...requests];
  const storage = storageClue(facts, failedStep);
  if (storage) clues.push(storage);
  const hidden = hiddenClue(facts);
  if (hidden) clues.push(hidden);
  if (errors.length === 0 && requests.length === 0) {
    clues.push({ kind: "clue", source: "page", text: "The page showed no errors." });
  }
  return clues.slice(0, MAX_CLUES);
}
