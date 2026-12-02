// Grandma's built-in checks, for any web app with no setup:
//   APP_LOADS      open the app: it answers, shows text and raises no page error.
//   FIND_AND_TRY   find the named button/link/page/... and, when it is safe, press it and watch.
// Playwright observes; the verdict comes from the pure honesty table in settle.ts and the verifier's judge.

import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { z } from "zod";
import type { CheckContext, Checker, Claim, EvidenceItem, Observation } from "@tinkr/verifier";
import { pressAndWatch } from "./builtin-try.js";
import type { Watch } from "./builtin-try.js";
import { buildClues } from "./clues.js";
import { startCollecting } from "./collect.js";
import type { Collector } from "./collect.js";
import { hrefOf, labelOf, locate } from "./find.js";
import type { Located } from "./find.js";
import { launchChromium, safeBaseUrl } from "./grandma.js";
import { settle } from "./settle.js";
import { KINDS, NEVER_PRESS_KINDS, aKind, classifyClaim, isRiskyName, kebab, nameCandidates, promisedPart } from "./words.js";
import type { Kind } from "./words.js";

const AppLoadsSchema = z.object({ type: z.literal("APP_LOADS") });
const FindSchema = z.object({
  type: z.literal("FIND_AND_TRY"),
  name: z.string().min(1).max(60),
  kind: z.string().transform((k) => k.toLowerCase().replace(/[\s-]+/g, "")).pipe(z.enum(KINDS)),
});

export const MAX_LINKED_PAGES = 5;
const EVIDENCE_DIR = path.join(".tinkr", "evidence");
const FILE_LINK = /\.(?:pdf|zip|png|jpe?g|gif|svg|webp|ico|css|js|json|xml|mp[34]|docx?|xlsx?|csv|txt)$/i;
const q = (s: string): string => `\u201c${s}\u201d`;

type Step = Extract<EvidenceItem, { kind: "step" }>;

const typeOf = (claim: Claim): unknown => (claim.check as { type?: unknown } | null)?.type;
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

async function shot(page: Page, claimId: string, suffix: string): Promise<EvidenceItem[]> {
  try {
    const file = path.join(EVIDENCE_DIR, `${claimId}-${suffix}.png`);
    await mkdir(EVIDENCE_DIR, { recursive: true });
    await page.screenshot({ path: file, fullPage: true });
    return [{ kind: "screenshot", path: file }];
  } catch {
    return [];
  }
}

async function settlePage(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle", { timeout: 2000 }).catch(() => undefined);
  await page.waitForTimeout(250);
}

async function appLoads(claim: Claim, page: Page, base: string, collector: Collector): Promise<Observation> {
  // An unreachable app throws here: that is outside the claim, so the verifier says COULDNT_CHECK.
  const response = await page.goto(base, { waitUntil: "load" });
  await settlePage(page);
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
  return { claimId: claim.id, ok: true, items };
}

/** Same-origin pages linked from the page we're on, never ones whose name or address looks risky. */
async function linkedPages(page: Page, base: string): Promise<string[]> {
  const links = await page.$$eval("a[href]", (as) => as.map((a) => ({ href: (a as HTMLAnchorElement).href, text: (a as HTMLElement).innerText || "" }))).catch(() => []);
  const origin = new URL(base).origin;
  const seen = new Set<string>(["/"]);
  for (const l of links) {
    try {
      const u = new URL(l.href);
      if (u.origin !== origin || u.pathname === "/" || FILE_LINK.test(u.pathname) || isRiskyName(`${l.text} ${decodeURIComponent(u.pathname)}`)) continue;
      seen.add(u.pathname);
    } catch {
      // Not a usable address.
    }
  }
  seen.delete("/");
  return [...seen].slice(0, MAX_LINKED_PAGES);
}

async function findAndTry(claim: Claim, page: Page, base: string, collector: Collector, watch: Watch, name: string, kind: Kind): Promise<Observation> {
  const steps: Step[] = [];
  const add = (description: string, status: "ok" | "failed" = "ok"): number => steps.push({ kind: "step", index: steps.length, description, status }) - 1;
  const names = nameCandidates(name);
  const where = (p: string): string => (p === "/" ? "your home page" : p);

  await page.goto(base, { waitUntil: "load" });
  await settlePage(page);
  add("Open your app");

  // Pages to look on: home, then /<name> for a page, then pages linked from home.
  const tried: { path: string; hidden: boolean }[] = [];
  let located: Located = { state: "none" };
  let sawHidden = false;
  let foundOn = "/";
  let viaAddress = false;
  const queue: string[] = ["/"];
  if (kind === "page" && !isRiskyName(name) && kebab(name)) queue.push(`/${kebab(name)}`);
  let linked = false;

  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]!;
    if (at !== "/") {
      try {
        const res = await page.goto(new URL(at, base).toString(), { waitUntil: "load" });
        await settlePage(page);
        if ((res?.status() ?? 0) >= 400) { tried.push({ path: at, hidden: false }); continue; }
      } catch {
        tried.push({ path: at, hidden: false });
        continue;
      }
    }
    located = await locate(page, names, kind);
    if (located.state === "none" && kind === "page" && at === `/${kebab(name)}`) {
      // Found only by its address: it must also say its name, or any app that answers every address would pass.
      const says = await page.evaluate(() => `${document.title} ${document.body ? document.body.innerText : ""}`.toLowerCase()).catch(() => "");
      if (names.some((n) => says.includes(n.toLowerCase()))) { viaAddress = true; located = { state: "found", locator: page.locator("body") }; }
    }
    if (located.state === "found") { foundOn = at; break; }
    sawHidden ||= located.state === "hidden";
    tried.push({ path: at, hidden: located.state === "hidden" });
    if (at === "/" && !linked) {
      linked = true;
      queue.push(...(await linkedPages(page, base)).filter((p) => !queue.includes(p)));
    }
  }

  const finish = async (ok: boolean, plainReason: string | undefined, extra: EvidenceItem[] = []): Promise<Observation> => ({
    claimId: claim.id, ok, items: [...steps, ...extra], ...(plainReason ? { plainReason } : {}),
  });

  if (located.state !== "found") {
    for (const t of tried) add(`Look for ${aKind(kind)} called ${q(name)} on ${where(t.path)}`, sawHidden ? "ok" : "failed");
    const out = settle(claim.plain, name, kind, { found: sawHidden ? "hidden" : "none", risky: false, effect: false, error: false, pressed: false });
    if (out.verdict === "FAIL") return finish(false, out.reason, await shot(page, claim.id, "not-found"));
    return finish(true, out.reason);
  }

  add(`Found ${aKind(kind)} called ${q(name)} on ${where(foundOn)}`);
  const promise = classifyClaim(claim.plain, name);
  const loc = located.locator;
  const label = viaAddress ? "" : await labelOf(loc);
  const href = viaAddress ? null : await hrefOf(loc);
  const leaves = href !== null && (!/^https?:/i.test(href) || new URL(href).origin !== new URL(base).origin);
  const risky = isRiskyName(name) || isRiskyName(label) || NEVER_PRESS_KINDS.includes(kind) || leaves;

  if (promise === "exists" || risky || viaAddress) {
    // A page found only by its address was opened, not pressed: that confirms "it opens", never "it saves".
    const opened = viaAddress && promise === "works";
    if (promise !== "exists") add(opened ? `Opened ${where(foundOn)}` : `Didn't press ${q(name)}`);
    const error = opened && (await collector.facts()).pageErrors.length > 0;
    const out = settle(claim.plain, name, kind, { found: "found", risky: risky && !viaAddress, effect: opened, error, pressed: opened });
    return finish(out.verdict !== "FAIL", out.reason || undefined);
  }

  const pressed = await pressAndWatch(page, loc, kind, watch, collector);
  if (!pressed.done) {
    const out = settle(claim.plain, name, kind, { found: "hidden", risky: false, effect: false, error: false, pressed: false });
    return finish(true, out.reason);
  }
  add(`Pressed ${q(name)}`);
  if (pressed.error) {
    const failed = add("The page raised an error", "failed");
    const out = settle(claim.plain, name, kind, { found: "found", risky: false, effect: pressed.effect, error: true, pressed: true });
    const clues = buildClues(await collector.facts(), failed);
    return finish(false, out.reason, [...(await shot(page, claim.id, "after-press")), ...clues]);
  }
  if (pressed.effect) add("Saw something change");
  const out = settle(claim.plain, name, kind, { found: "found", risky: false, effect: pressed.effect, error: false, pressed: true });
  if (promise === "result") add(`Can't see whether it ${promisedPart(claim.plain, name, kind) ?? "does everything your AI said"}`);
  return finish(out.verdict !== "FAIL", out.reason || undefined);
}

export const builtinChecker: Checker = {
  kind: "grandma",
  canCheck: (claim) => claim.app === "web" && (typeOf(claim) === "APP_LOADS" || typeOf(claim) === "FIND_AND_TRY"),

  async observe(claim: Claim, _ctx: CheckContext): Promise<Observation> {
    const base = process.env.TINKR_WEB_URL ?? "http://localhost:5173";
    if (!safeBaseUrl(base)) throw new Error("refusing to run against a non-local URL in this build");
    const loads = AppLoadsSchema.safeParse(claim.check);
    const find = FindSchema.safeParse(claim.check);
    if (!loads.success && !find.success) throw new Error(`invalid check: ${messageOf(find.error)}`);

    const browser = await launchChromium();
    try {
      const context = await browser.newContext();
      const watch: Watch = { dialogs: 0, popups: 0 };
      const page = await context.newPage();
      context.on("page", (popup) => { watch.popups++; void popup.close().catch(() => undefined); });
      page.setDefaultTimeout(4000);
      page.on("dialog", (d) => { watch.dialogs++; void d.dismiss().catch(() => undefined); });
      const collector = startCollecting(page);
      if (loads.success) return await appLoads(claim, page, base, collector);
      if (find.success) return await findAndTry(claim, page, base, collector, watch, find.data.name, find.data.kind);
      throw new Error("unreachable");
    } finally {
      await browser.close();
    }
  },
};
