// The site walk (Playwright): breadth-first over the app's own pages, starting with the pages the AI changed.
// Shared by APP_LOADS, FIND_AND_TRY and the changed-pages check. Up to 40 pages or 60 seconds, whichever first.
// Never leaves the app's origin; never follows a risky link. The pure rules are in walk-paths.ts.

import type { Page } from "playwright";
import { WalkQueue, buttonTarget, pickLinks, withinTime, MAX_PAGES, MAX_WALK_MS } from "./walk-paths.js";
import type { LinkItem } from "./walk-paths.js";

export interface Visit {
  path: string;
  /** HTTP status of the page; 0 when it never loaded. */
  status: number;
}

export interface WalkOptions {
  /** Pages to open before the home page: the ones the AI changed. */
  first?: readonly string[];
  maxPages?: number;
  maxMs?: number;
  /** Injected so tests can control time. */
  now?: () => number;
  /** Called after each page loads. Return true to stop the walk. */
  onPage(visit: Visit): Promise<boolean | void>;
}

export async function settlePage(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle", { timeout: 2000 }).catch(() => undefined);
  await page.waitForTimeout(250);
}

/** Links and buttons on the page that navigate, as raw addresses with their text. Buttons are never pressed. */
export async function linkItems(page: Page): Promise<LinkItem[]> {
  const raw = await page.evaluate(() => {
    const items: { href: string; text: string }[] = [];
    document.querySelectorAll("a[href], [role=link][href]").forEach((a) => {
      if (!a.hasAttribute("download")) items.push({ href: (a as HTMLAnchorElement).href, text: (a as HTMLElement).innerText || a.getAttribute("aria-label") || "" });
    });
    const targets: { onclick: string | null; data: string | null; text: string }[] = [];
    document.querySelectorAll("button, [role=button], input[type=button]").forEach((b) => {
      targets.push({ onclick: b.getAttribute("onclick"), data: b.getAttribute("data-href") ?? b.getAttribute("formaction"), text: (b as HTMLElement).innerText || (b as HTMLInputElement).value || "" });
    });
    return { items, targets };
  }).catch(() => ({ items: [] as LinkItem[], targets: [] as { onclick: string | null; data: string | null; text: string }[] }));
  const fromButtons = raw.targets.flatMap((t) => {
    const href = buttonTarget(t.onclick, t.data);
    return href ? [{ href, text: t.text }] : [];
  });
  return [...raw.items, ...fromButtons];
}

/** Open pages one by one until `onPage` says stop, the queue is empty, or a limit is reached. */
export async function walkSite(page: Page, base: string, opts: WalkOptions): Promise<Visit[]> {
  const origin = new URL(base).origin;
  const now = opts.now ?? Date.now;
  const started = now();
  const queue = new WalkQueue([...(opts.first ?? []), "/"], opts.maxPages ?? MAX_PAGES);
  const visits: Visit[] = [];

  for (let path = queue.next(); path !== null; path = queue.next()) {
    if (!withinTime(started, now(), opts.maxMs ?? MAX_WALK_MS)) break;
    let status = 0;
    try {
      const res = await page.goto(new URL(path, origin).toString(), { waitUntil: "load" });
      status = res?.status() ?? 0;
      await settlePage(page);
    } catch {
      status = 0;
    }
    // A redirect to another site ends this page: nothing there is ours to look at.
    const left = (() => { try { return new URL(page.url()).origin !== origin; } catch { return true; } })();
    const visit: Visit = { path, status: left ? 0 : status };
    visits.push(visit);
    if ((await opts.onPage(visit)) === true) break;
    if (!left && status > 0 && status < 400) queue.add(pickLinks(await linkItems(page), origin));
  }
  return visits;
}
