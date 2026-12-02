// Pressing a found thing and watching what happens: URL change, new visible content, a dialog, a new tab,
// a change in the page, or a change in the thing itself. Also counts uncaught page errors raised meanwhile.

import type { Locator, Page } from "playwright";
import type { Collector } from "./collect.js";
import type { Kind } from "./words.js";

export const SAFE_TEXT = "tinkr test";

export interface Watch {
  dialogs: number;
  popups: number;
}

export interface Pressed {
  /** False when the thing could not be pressed at all (covered, detached). */
  done: boolean;
  effect: boolean;
  error: boolean;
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

export async function pressAndWatch(page: Page, loc: Locator, kind: Kind, watch: Watch, collector: Collector): Promise<Pressed> {
  const errorsBefore = (await collector.facts()).pageErrors.length;
  const before = await look(page, loc);
  const seen = { ...watch };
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
    return { done: false, effect: false, error: false };
  }
  await page.waitForLoadState("load", { timeout: 2000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  const after = await look(page, loc);
  const errors = (await collector.facts()).pageErrors.length - errorsBefore;
  return {
    done: true,
    effect: after !== before || watch.dialogs > seen.dialogs || watch.popups > seen.popups,
    error: errors > 0,
  };
}
