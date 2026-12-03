// Grandma's built-in checks, for any web app with no setup:
//   APP_LOADS       open the app, then the rest of the live site (changed pages first): nothing broken.
//   FIND_AND_TRY    find the named button/link/page/... across the site and, when it is safe, press it and watch.
//   CHANGED_PAGES   "pages your AI changed still load" (Tinkr's own check; only a broken page is ever reported).
// Playwright observes; the verdict comes from the pure honesty table in settle.ts and the verifier's judge.

import { z } from "zod";
import type { CheckContext, Checker, Claim, Observation } from "@tinkr/verifier";
import { appLoads } from "./app-loads.js";
import type { Browse } from "./browse.js";
import type { Watch } from "./builtin-try.js";
import { ChangedPagesSchema, changedPages } from "./changed-pages.js";
import { startCollecting } from "./collect.js";
import { findAndTry } from "./find-and-try.js";
import { launchChromium, safeBaseUrl } from "./grandma.js";
import { KINDS } from "./words.js";

const AppLoadsSchema = z.object({ type: z.literal("APP_LOADS"), first: z.array(z.string()).max(40).optional() });
const FindSchema = z.object({
  type: z.literal("FIND_AND_TRY"),
  name: z.string().min(1).max(60),
  kind: z.string().transform((k) => k.toLowerCase().replace(/[\s-]+/g, "")).pipe(z.enum(KINDS)),
  /** Pages the AI changed, added by the runner for this run (never saved). */
  first: z.array(z.string()).max(40).optional(),
});

const BUILTIN_TYPES = new Set(["APP_LOADS", "FIND_AND_TRY", "CHANGED_PAGES"]);
const typeOf = (claim: Claim): unknown => (claim.check as { type?: unknown } | null)?.type;
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const builtinChecker: Checker = {
  kind: "grandma",
  canCheck: (claim) => claim.app === "web" && BUILTIN_TYPES.has(String(typeOf(claim))),

  async observe(claim: Claim, _ctx: CheckContext): Promise<Observation> {
    const base = process.env.TINKR_WEB_URL ?? "http://localhost:5173";
    if (!safeBaseUrl(base)) throw new Error("refusing to run against a non-local URL in this build");
    const loads = AppLoadsSchema.safeParse(claim.check);
    const find = FindSchema.safeParse(claim.check);
    const changed = ChangedPagesSchema.safeParse(claim.check);
    if (!loads.success && !find.success && !changed.success) throw new Error(`invalid check: ${messageOf(find.error)}`);

    const browser = await launchChromium();
    try {
      const context = await browser.newContext();
      const watch: Watch = { dialogs: 0, popups: 0, messages: [] };
      const page = await context.newPage();
      context.on("page", (popup) => { watch.popups++; void popup.close().catch(() => undefined); });
      page.setDefaultTimeout(4000);
      page.on("dialog", (d) => { watch.dialogs++; watch.messages!.push(d.message()); void d.dismiss().catch(() => undefined); });
      const b: Browse = { page, base, collector: startCollecting(page), watch, first: (loads.success ? loads.data.first : find.success ? find.data.first : undefined) ?? [] };
      if (loads.success) return await appLoads(claim, b);
      if (find.success) return await findAndTry(claim, b, find.data.name, find.data.kind);
      if (changed.success) return await changedPages(claim, b, changed.data);
      throw new Error("unreachable");
    } finally {
      await browser.close();
    }
  },
};
