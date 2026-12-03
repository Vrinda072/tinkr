// Pressing a found thing and watching what happens: URL change, new visible content, a dialog, a new tab,
// a change in the page, or a change in the thing itself. Also counts uncaught page errors raised meanwhile.

import type { Locator, Page } from "playwright";
import type { Collector } from "./collect.js";
import type { Kind } from "./words.js";
import { NOTHING_SEEN, judgeOutcome } from "./outcome.js";
import type { Observed, Outcome } from "./outcome.js";

export const SAFE_TEXT = "tinkr test";

export interface Watch {
  dialogs: number;
  popups: number;
  /** Messages of native dialogs (alert, confirm), in order. */
  messages?: string[];
}

interface Snap { url: string; lines: string[]; live: string[]; expanded: number }

/** What a person could see right now: the address, the visible text lines, alerts and dialogs, open things. */
async function snap(page: Page): Promise<Snap> {
  try {
    return await page.evaluate(() => {
      const shown = (el: Element): boolean => {
        const st = getComputedStyle(el);
        return el.getClientRects().length > 0 && st.visibility !== "hidden" && st.display !== "none";
      };
      const lines = (document.body ? document.body.innerText : "").split(/\n+/).map((t) => t.trim()).filter(Boolean).slice(0, 3000);
      const sel = "[role=alert],[role=status],[role=alertdialog],[role=dialog],dialog[open],[aria-live=polite],[aria-live=assertive],[class*=toast i],[class*=snackbar i],[class*=notification i],[class*=flash i]";
      const live = [...document.querySelectorAll(sel)].filter(shown).map((e) => ((e as HTMLElement).innerText ?? "").trim()).filter(Boolean);
      return { url: location.href, lines, live, expanded: document.querySelectorAll("[aria-expanded=true],details[open]").length };
    });
  } catch {
    return { url: "", lines: [], live: [], expanded: 0 };
  }
}

function diff(before: Snap, after: Snap, native: string[]): Observed {
  const was = new Set(before.lines);
  const is = new Set(after.lines);
  const wasLive = new Set(before.live);
  return {
    urlBefore: before.url, urlAfter: after.url,
    added: after.lines.filter((l) => !was.has(l)).slice(0, 40),
    removed: before.lines.filter((l) => !is.has(l)).slice(0, 40),
    live: after.live.filter((l) => !wasLive.has(l)),
    native, expanded: after.expanded > before.expanded,
  };
}

export interface Pressed {
  /** False when the thing could not be pressed at all (covered, detached). */
  done: boolean;
  effect: boolean;
  error: boolean;
  /** What changed on the page, for claims that promise a visible result. */
  observed: Observed;
  /** Set when an outcome was asked for: what was seen (or null). */
  saw: string | null;
}

async function look(page: Page, loc: Locator): Promise<string> {
  try {
    const own = await loc.evaluate((el) => {
      const e = el as HTMLInputElement;
      return [e.checked, e.value, e.getAttribute("aria-checked"), e.getAttribute("aria-pressed"), e.getAttribute("aria-expanded")].join("|");
    }).catch(() => "gone");
    const where = await page.evaluate(() => {
      const html = document.body ? document.body.innerHTML : "";
      let h = 0;
      for (let i = 0; i < html.length; i++) h = (h * 31 + html.charCodeAt(i)) | 0;
      return `${location.href}|${h}|${document.body ? document.body.innerText.length : 0}`;
    });
    return `${own}#${where}`;
  } catch {
    return "unknown";
  }
}

export async function pressAndWatch(page: Page, loc: Locator, kind: Kind, watch: Watch, collector: Collector, expect?: Outcome): Promise<Pressed> {
  const errorsBefore = (await collector.facts()).pageErrors.length;
  const before = await look(page, loc);
  const snapBefore = await snap(page);
  const seen = { ...watch };
  const sawMessages = (watch.messages ?? []).length;
  try {
    if (kind === "field" || kind === "input") {
      await loc.fill(SAFE_TEXT, { timeout: 3000 });
    } else if (kind === "dropdown" && (await loc.evaluate((el) => el.tagName === "SELECT").catch(() => false))) {
      const options = await loc.locator("option").count();
      if (options > 1) await loc.selectOption({ index: 1 }, { timeout: 3000 });
      else await loc.click({ timeout: 3000 });
    } else {
      await loc.click({ timeout: 3000 });
    }
  } catch {
    return { done: false, effect: false, error: false, observed: NOTHING_SEEN, saw: null };
  }
  await page.waitForLoadState("load", { timeout: 2000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  let observed = diff(snapBefore, await snap(page), (watch.messages ?? []).slice(sawMessages));
  let saw: string | null = null;
  if (expect) {
    // A toast or a redirect can take a moment: look again for up to 1.5 seconds.
    for (let i = 0; i < 6; i++) {
      const v = judgeOutcome(expect, observed);
      if (v.matched) { saw = v.saw; break; }
      await page.waitForTimeout(250);
      observed = diff(snapBefore, await snap(page), (watch.messages ?? []).slice(sawMessages));
    }
    saw ??= judgeOutcome(expect, observed).saw || null;
  }
  const after = await look(page, loc);
  const errors = (await collector.facts()).pageErrors.length - errorsBefore;
  return {
    done: true,
    effect: after !== before || watch.dialogs > seen.dialogs || watch.popups > seen.popups,
    error: errors > 0,
    observed, saw,
  };
}
