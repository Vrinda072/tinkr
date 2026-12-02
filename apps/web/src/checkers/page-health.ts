// Is one opened page really broken? Pure judge plus a small Playwright watcher. Only things that are
// certainly wrong count: an uncaught page error, a 5xx, a blank page, a request to the app's own server that failed.
// Console noise, 4xx answers (a login wall, a missing favicon) and other sites' requests never count.

import type { Page } from "playwright";
import { MAX_MESSAGE, pathOf, trimText } from "./clues.js";

export interface PageFacts {
  /** HTTP status of the page itself; 0 when it never answered. */
  status: number;
  errors: string[];
  /** Requests to the app's own server that failed or answered 5xx, as "GET /api/tasks returned 500". */
  failedRequests: string[];
  /** Visible text length, and whether the page shows an image, canvas, svg, video or iframe. */
  textLength: number;
  hasMedia: boolean;
}

export interface Broken {
  /** Finishes "I opened /x, which your AI just changed, and ...". */
  why: string;
  /** Short, for the bubble. */
  short: string;
}

export function judgePage(f: PageFacts): Broken | null {
  if (f.status >= 500) return { why: `it answered with an error (${f.status})`, short: "answered with an error" };
  if (f.errors.length > 0) return { why: `it showed an error: ${trimText(f.errors[0]!, MAX_MESSAGE)}`, short: "showed an error" };
  if (f.failedRequests.length > 0) {
    return { why: `a request to your app's own server failed (${f.failedRequests[0]})`, short: "a request to its server failed" };
  }
  if (f.status > 0 && f.textLength === 0 && !f.hasMedia) return { why: "it was blank", short: "was blank" };
  return null;
}

export interface PageWatch {
  /** Everything seen since the last call, then forget it. */
  take(): { errors: string[]; failedRequests: string[] };
}

/** Listens to `page` for errors and failed requests to `origin` only. Never throws. */
export function watchPage(page: Page, origin: string): PageWatch {
  let errors: string[] = [];
  let failed: string[] = [];
  const own = (url: string): boolean => { try { return new URL(url).origin === origin; } catch { return false; } };
  const safe = (fn: () => void): void => { try { fn(); } catch { /* watching must never change a check */ } };

  page.on("pageerror", (e) => safe(() => { errors.push(trimText(e instanceof Error ? e.message : String(e), MAX_MESSAGE)); }));
  page.on("requestfailed", (req) => safe(() => {
    if (!own(req.url()) || /favicon\./i.test(req.url()) || /ERR_ABORTED/.test(req.failure()?.errorText ?? "")) return;
    failed.push(`${req.method()} ${pathOf(req.url())} couldn't connect`);
  }));
  page.on("response", (res) => safe(() => {
    if (!own(res.url()) || res.status() < 500 || res.request().resourceType() === "document") return;
    failed.push(`${res.request().method()} ${pathOf(res.url())} returned ${res.status()}`);
  }));
  return {
    take() {
      const out = { errors, failedRequests: failed };
      errors = [];
      failed = [];
      return out;
    },
  };
}

/** What the page looks like now. */
export async function lookAt(page: Page): Promise<{ textLength: number; hasMedia: boolean; text: string }> {
  try {
    return await page.evaluate(() => {
      const text = document.body ? document.body.innerText : "";
      return {
        textLength: text.trim().length,
        hasMedia: document.querySelector("img,canvas,svg,video,iframe,object,embed") !== null,
        text: `${document.title} ${text}`.slice(0, 20000),
      };
    });
  } catch {
    return { textLength: 0, hasMedia: false, text: "" };
  }
}
