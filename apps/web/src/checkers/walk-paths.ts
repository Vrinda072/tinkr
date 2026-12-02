// The pure part of the site walk: which addresses count as "a page of this app", and the queue that decides
// the order and the limits. No browser here. Never leaves the app's own origin.

import { isRiskyName } from "./words.js";

export const MAX_PAGES = 40;
export const MAX_WALK_MS = 60_000;

const FILE_LINK = /\.(?:pdf|zip|png|jpe?g|gif|svg|webp|ico|css|js|mjs|json|xml|mp[34]|docx?|xlsx?|csv|txt|map|woff2?)$/i;

/**
 * "/settings" from a link, or null when it is not a page of this app: another origin, a file, a fragment-only
 * or query-only variant of a page we already have (the fragment and query are dropped), or a risky address.
 * `text` is what the link says, so "Delete my account" is never followed.
 */
export function normalizePath(href: string, origin: string, text = ""): string | null {
  let u: URL;
  try {
    u = new URL(href, origin);
  } catch {
    return null;
  }
  if (u.origin !== origin) return null;
  let p = u.pathname.replace(/\/{2,}/g, "/");
  if (p.length > 1) p = p.replace(/\/+$/, "");
  if (p === "") p = "/";
  if (FILE_LINK.test(p)) return null;
  let decoded = p;
  try { decoded = decodeURIComponent(p); } catch { /* keep the raw path */ }
  if (isRiskyName(`${text} ${decoded}`)) return null;
  return p;
}

export interface LinkItem { href: string; text: string }

/** The distinct pages among `items`, in order, as paths. */
export function pickLinks(items: readonly LinkItem[], origin: string): string[] {
  const out: string[] = [];
  for (const i of items) {
    const p = normalizePath(i.href, origin, i.text);
    if (p !== null && !out.includes(p)) out.push(p);
  }
  return out;
}

/** The address a button navigates to when its own markup says so (onclick sets the location), else null. */
export function buttonTarget(onclick: string | null, dataHref: string | null): string | null {
  if (dataHref) return dataHref;
  const m = /(?:location(?:\.href)?\s*=\s*|location\.(?:assign|replace)\(\s*|window\.open\(\s*)['"`]([^'"`]+)['"`]/.exec(onclick ?? "");
  return m ? m[1]! : null;
}

/** Breadth-first order with a page cap. `first` pages go in front of everything found later. */
export class WalkQueue {
  private readonly queue: string[] = [];
  private readonly seen = new Set<string>();
  private taken = 0;

  constructor(first: readonly string[], private readonly maxPages = MAX_PAGES) {
    this.add(first);
  }

  add(paths: readonly string[]): void {
    for (const p of paths) {
      if (this.seen.has(p)) continue;
      this.seen.add(p);
      this.queue.push(p);
    }
  }

  /** The next page to open, or null when the queue is empty or the cap is reached. */
  next(): string | null {
    if (this.taken >= this.maxPages) return null;
    const p = this.queue.shift();
    if (p === undefined) return null;
    this.taken++;
    return p;
  }

  get opened(): number {
    return this.taken;
  }
}

/** True while the walk may go on. Time is injected. */
export const withinTime = (startedAt: number, now: number, maxMs = MAX_WALK_MS): boolean => now - startedAt < maxMs;
