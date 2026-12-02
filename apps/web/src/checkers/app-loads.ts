// APP_LOADS: open the app (answers, shows text, raises no page error), then walk the rest of the live site,
// changed pages first, and fail only when a page is really broken (see page-health.ts).

import type { Claim, EvidenceItem, Observation } from "@tinkr/verifier";
import type { Browse } from "./browse.js";
import { buildClues } from "./clues.js";
import { shot } from "./evidence-shot.js";
import { judgePage, lookAt, watchPage } from "./page-health.js";
import { settlePage, walkSite } from "./walk.js";

export async function appLoads(claim: Claim, b: Browse): Promise<Observation> {
  const { page, base, collector } = b;
  const watch = watchPage(page, new URL(base).origin);
  // An unreachable app throws here: that is outside the claim, so the verifier says COULDNT_CHECK.
  const response = await page.goto(base, { waitUntil: "load" });
  await settlePage(page);
  watch.take();
  const status = response?.status() ?? 0;
  const text = await page.evaluate(() => (document.body ? document.body.innerText.trim().length : 0)).catch(() => 0);
  const errors = (await collector.facts()).pageErrors;
  const checks: [string, boolean, string][] = [
    ["Open your app", status > 0 && status < 400, `Your app answered with an error (${status}).`],
    ["See some text on the page", text > 0, "Your app opened, but the page shows no text, so it looks blank."],
    ["Check there were no page errors", errors.length === 0, "Your app opened, but the page raised an error."],
  ];
  const items: EvidenceItem[] = [];
  for (const [i, [description, ok, reason]] of checks.entries()) {
    items.push({ kind: "step", index: i, description, status: ok ? "ok" : "failed" });
    if (!ok) {
      items.push(...(await shot(page, claim.id, "app-loads")));
      items.push(...buildClues(await collector.facts(), i));
      return { claimId: claim.id, ok: false, items, plainReason: reason };
    }
  }

  // The rest of the site. Only a page that is certainly broken fails the claim.
  let looked = 0;
  let broken: { path: string; why: string; errors: string[]; failed: string[] } | null = null;
  await walkSite(page, base, {
    first: b.first,
    onPage: async (v) => {
      if (v.path === "/" || v.status === 0 || v.status >= 400 && v.status < 500) return false;
      looked++;
      const seen = watch.take();
      const now = await lookAt(page);
      const bad = judgePage({ status: v.status, errors: seen.errors, failedRequests: seen.failedRequests, textLength: now.textLength, hasMedia: now.hasMedia });
      if (!bad) return false;
      broken = { path: v.path, why: bad.why, errors: seen.errors, failed: seen.failedRequests };
      return true;
    },
  });
  if (broken) {
    const f = broken as { path: string; why: string; errors: string[]; failed: string[] };
    items.push({ kind: "step", index: items.length, description: `Open ${f.path}`, status: "failed" });
    items.push(...(await shot(page, claim.id, "page")));
    for (const e of f.errors) items.push({ kind: "clue", source: "console", text: `The page showed an error: ${e}` });
    for (const r of f.failed) items.push({ kind: "clue", source: "network", text: `A request failed: ${r}` });
    return { claimId: claim.id, ok: false, items, plainReason: `Your app opened, but when I opened ${f.path}, ${f.why}.` };
  }
  if (looked > 0) items.push({ kind: "step", index: items.length, description: `Looked through ${looked} more ${looked === 1 ? "page" : "pages"}`, status: "ok" });
  return { claimId: claim.id, ok: true, items };
}
