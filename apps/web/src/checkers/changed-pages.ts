// CHANGED_PAGES: "pages your AI changed still load". Grandma opens each page the changed files probably show
// and fails only when one is really broken. A page that loads fine is a quiet PASS (no bubble, no alert).
// A page that doesn't exist (404) or can't be reached is simply skipped: that is not a problem Tinkr can name.

import { z } from "zod";
import type { Claim, EvidenceItem, Observation } from "@tinkr/verifier";
import type { Browse } from "./browse.js";
import { shot } from "./evidence-shot.js";
import { judgePage, lookAt, watchPage } from "./page-health.js";
import type { Broken } from "./page-health.js";
import { settlePage, walkSite } from "./walk.js";

export const ChangedPagesSchema = z.object({
  type: z.literal("CHANGED_PAGES"),
  /** For each changed file, the addresses it probably shows (the first that answers is used). */
  pages: z.array(z.array(z.string().min(1).max(200)).min(1).max(3)).max(12),
  /** Visible words from the changed files, to find pages that show them when no address is known. */
  words: z.array(z.string().min(1).max(40)).max(12).default([]),
});
export type ChangedPagesCheck = z.infer<typeof ChangedPagesSchema>;

interface Found { path: string; broken: Broken; errors: string[]; failed: string[]; status: number }

const FALLBACK_PAGES = 15;
const FALLBACK_MS = 20_000;

export async function changedPages(claim: Claim, b: Browse, check: ChangedPagesCheck): Promise<Observation> {
  const { page, base } = b;
  const watch = watchPage(page, new URL(base).origin);
  const items: EvidenceItem[] = [];
  const problems: Found[] = [];
  const opened = new Set<string>();

  /** Look at the page we are on. */
  const inspect = async (path: string, status: number): Promise<{ broken: Broken | null; text: string }> => {
    const seen = watch.take();
    const now = await lookAt(page);
    const broken = judgePage({ status, errors: seen.errors, failedRequests: seen.failedRequests, textLength: now.textLength, hasMedia: now.hasMedia });
    if (broken) problems.push({ path, broken, errors: seen.errors, failed: seen.failedRequests, status });
    items.push({ kind: "step", index: items.length, description: `Open ${path}`, status: broken ? "failed" : "ok" });
    if (broken && problems.length === 1) items.push(...(await shot(page, claim.id, "page")));
    return { broken, text: now.text };
  };

  for (const candidates of check.pages) {
    for (const path of candidates) {
      if (opened.has(path)) break;
      let status = 0;
      try {
        status = (await page.goto(new URL(path, base).toString(), { waitUntil: "load" }))?.status() ?? 0;
        await settlePage(page);
      } catch {
        status = 0;
      }
      if (status === 0 || (status >= 400 && status < 500)) { watch.take(); continue; }
      opened.add(path);
      await inspect(path, status);
      break;
    }
  }

  // No address is known for what changed (a component, say): find pages that show its words.
  if (opened.size === 0 && check.words.length > 0) {
    const words = check.words.map((w) => w.toLowerCase());
    await walkSite(page, base, {
      maxPages: FALLBACK_PAGES,
      maxMs: FALLBACK_MS,
      onPage: async (v) => {
        if (v.status === 0 || v.status >= 400) { watch.take(); return false; }
        const now = await lookAt(page);
        if (!words.some((w) => now.text.toLowerCase().includes(w))) { watch.take(); return false; }
        opened.add(v.path);
        await inspect(v.path, v.status);
        return false;
      },
    });
  }

  if (opened.size === 0) return { claimId: claim.id, ok: true, items: [] };

  const first = problems[0];
  if (!first) return { claimId: claim.id, ok: true, items };
  for (const e of first.errors) items.push({ kind: "clue", source: "console", text: `The page showed an error: ${e}` });
  for (const r of first.failed) items.push({ kind: "clue", source: "network", text: `A request failed: ${r}` });
  if (first.errors.length + first.failed.length === 0) {
    items.push({ kind: "clue", source: "page", text: first.status >= 500 ? `The page answered with ${first.status}.` : "The page showed no text." });
  }
  const more = problems.length > 1 ? ` ${problems.length - 1} other changed ${problems.length === 2 ? "page is" : "pages are"} broken too.` : "";
  const why = first.broken.why;
  return {
    claimId: claim.id, ok: false, items,
    plainReason: `I opened ${first.path}, which your AI just changed, and ${why}${/[.!?]$/.test(why) ? "" : "."}${more}`,
  };
}
