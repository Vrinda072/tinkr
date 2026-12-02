// Collects raw facts from a Playwright page while Grandma's steps run. Never throws: every listener
// and evaluate call is wrapped, and a failure just means a fact is missing. Privacy: no cookie values,
// request bodies, headers or query strings are ever read.

import type { Page } from "playwright";
import { MAX_MESSAGE, MAX_VALUE, MAX_VISIBLE, emptyFacts, pathOf, trimText } from "./clues.js";
import type { BrowserFacts, StorageSnapshot } from "./clues.js";

export interface Collector {
  /** Take a storage snapshot. "start" is only kept the first time. */
  snapshot(at: StorageSnapshot["at"], stepIndex: number): Promise<void>;
  /** The facts so far, plus what the page looks like now (for a failed expect_text, pass its text). */
  facts(expectedText?: string): Promise<BrowserFacts>;
}

const isFavicon = (url: string): boolean => /\/favicon\.[a-z]+$/i.test(pathOf(url));

function safe(fn: () => void): void {
  try {
    fn();
  } catch {
    // Collecting must never change a check's result.
  }
}

export function startCollecting(page: Page): Collector {
  const facts = emptyFacts();

  page.on("console", (msg) => safe(() => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    // Chrome writes one of these for every failed load; the request listeners report those.
    if (text.startsWith("Failed to load resource")) return;
    facts.consoleErrors.push(trimText(text, MAX_MESSAGE));
  }));
  page.on("pageerror", (error) => safe(() => {
    facts.pageErrors.push(trimText(error instanceof Error ? error.message : String(error), MAX_MESSAGE));
  }));
  page.on("requestfailed", (req) => safe(() => {
    if (isFavicon(req.url()) || /ERR_ABORTED/.test(req.failure()?.errorText ?? "")) return;
    facts.requests.push({ method: req.method(), path: pathOf(req.url()) });
  }));
  page.on("response", (res) => safe(() => {
    if (res.status() < 400 || isFavicon(res.url())) return;
    facts.requests.push({ method: res.request().method(), path: pathOf(res.url()), status: res.status() });
  }));

  return {
    async snapshot(at, stepIndex) {
      if (at === "start" && facts.snapshots.some((s) => s.at === "start")) return;
      try {
        // No named inner functions here: tsx adds a helper for them that does not exist in the page.
        const dump = await page.evaluate((max) => ({
          local: Object.fromEntries(Object.keys(localStorage).map((k) => [k, (localStorage.getItem(k) ?? "").slice(0, max)])),
          session: Object.fromEntries(Object.keys(sessionStorage).map((k) => [k, (sessionStorage.getItem(k) ?? "").slice(0, max)])),
          cookies: document.cookie.split(";").map((c) => c.split("=")[0]!.trim()).filter(Boolean),
        }), MAX_VALUE);
        facts.snapshots.push({ at, stepIndex, ...dump });
      } catch {
        // A page that blocks storage (or is mid-navigation) just has no snapshot.
      }
    },

    async facts(expectedText) {
      try {
        const seen = await page.evaluate((text) => {
          const clone = document.body.cloneNode(true) as HTMLElement;
          clone.querySelectorAll("script,style,noscript,template").forEach((n) => n.remove());
          return { visible: document.body.innerText, inPage: text !== undefined && (clone.textContent ?? "").includes(text) };
        }, expectedText);
        facts.visibleText = trimText(seen.visible, MAX_VISIBLE);
        if (expectedText !== undefined) {
          facts.expectedText = expectedText;
          const shown = await page.getByText(expectedText).first().isVisible().catch(() => false);
          facts.expectedHidden = seen.inPage && !shown;
        }
      } catch {
        // Keep whatever was collected before the page went away.
      }
      return facts;
    },
  };
}
