// FIND_AND_TRY: look for the named button, link, page or field across the whole live site (changed pages
// first), and when it is found and safe, press it and watch. The verdict comes from the honesty table in settle.ts.

import type { Claim, EvidenceItem, Observation } from "@tinkr/verifier";
import { pressAndWatch } from "./builtin-try.js";
import type { Browse } from "./browse.js";
import { buildClues } from "./clues.js";
import { shot } from "./evidence-shot.js";
import { hrefOf, labelOf, locate } from "./find.js";
import type { Located } from "./find.js";
import { settle } from "./settle.js";
import { settlePage, walkSite } from "./walk.js";
import { NEVER_PRESS_KINDS, aKind, claimedPage, classifyClaim, isRiskyName, kebab, locationOk, nameCandidates, outcomeFor, promisedPart, wrongPageReason } from "./words.js";
import type { Kind } from "./words.js";

const q = (s: string): string => `\u201c${s}\u201d`;
type Step = Extract<EvidenceItem, { kind: "step" }>;

export async function findAndTry(claim: Claim, b: Browse, name: string, kind: Kind): Promise<Observation> {
  const { page, base, collector, watch } = b;
  const steps: Step[] = [];
  const add = (description: string, status: "ok" | "failed" = "ok"): number => steps.push({ kind: "step", index: steps.length, description, status }) - 1;
  const names = nameCandidates(name);
  const where = (p: string): string => (p === "/" ? "your home page" : p);

  // An unreachable app throws here: that is outside the claim, so the verifier says COULDNT_CHECK.
  await page.goto(base, { waitUntil: "load" });
  await settlePage(page);
  add("Open your app");

  let located = { state: "none" } as Located;
  let sawHidden = false;
  let foundOn = "/";
  let viaAddress = false;
  let searched = 0;
  const claimedOn = claimedPage(claim.plain, name);
  const byAddress = kind === "page" && !isRiskyName(name) && kebab(name) ? `/${kebab(name)}` : null;

  // The pages the AI changed, then a page named like the thing, then everything reachable from home.
  await walkSite(page, base, {
    first: [...b.first, ...(claimedOn ? [`/${claimedOn}`] : []), ...(byAddress ? [byAddress] : [])],
    onPage: async (v) => {
      if (v.status === 0 || v.status >= 400) return false;
      searched++;
      located = await locate(page, names, kind);
      if (located.state === "none" && byAddress !== null && v.path === byAddress) {
        // Found only by its address: it must also say its name, or any app that answers every address would pass.
        const says = await page.evaluate(() => `${document.title} ${document.body ? document.body.innerText : ""}`.toLowerCase()).catch(() => "");
        if (names.some((n) => says.includes(n.toLowerCase()))) { viaAddress = true; located = { state: "found", locator: page.locator("body") }; }
      }
      if (located.state === "found") { foundOn = v.path; return true; }
      sawHidden ||= located.state === "hidden";
      return false;
    },
  });

  const finish = async (ok: boolean, plainReason: string | undefined, extra: EvidenceItem[] = []): Promise<Observation> => ({
    claimId: claim.id, ok, items: [...steps, ...extra], ...(plainReason ? { plainReason } : {}),
  });

  if (located.state !== "found") {
    const pages = Math.max(1, searched);
    add(`Look for ${aKind(kind)} called ${q(name)} on ${pages} ${pages === 1 ? "page" : "pages"} of your app`, sawHidden ? "ok" : "failed");
    const out = settle(claim.plain, name, kind, { found: sawHidden ? "hidden" : "none", risky: false, effect: false, error: false, pressed: false, pages });
    if (out.verdict === "FAIL") return finish(false, out.reason, await shot(page, claim.id, "not-found"));
    return finish(true, out.reason);
  }

  add(`Found ${aKind(kind)} called ${q(name)} on ${where(foundOn)}`);
  const promise = classifyClaim(claim.plain, name);
  if (claimedOn && !viaAddress && kind !== "page" && promise !== "result" && !locationOk(claimedOn, foundOn)) {
    add(`Expected it on the ${claimedOn.replace(/-/g, " ")} page, but it is on ${where(foundOn)}`, "failed");
    return finish(true, wrongPageReason(name, kind, foundOn, claimedOn));
  }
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

  const outcome = promise === "outcome" ? outcomeFor(claim.plain, name) : null;
  const pressed = await pressAndWatch(page, loc, kind, watch, collector, outcome ?? undefined);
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
  const out = settle(claim.plain, name, kind, { found: "found", risky: false, effect: pressed.effect, error: false, pressed: true, outcome: pressed.saw ? "seen" : "missed" });
  if (outcome) add(pressed.saw ?? `Didn't see ${outcome.missing}`, "ok");
  if (promise === "result") add(`Can't see whether it ${promisedPart(claim.plain, name, kind) ?? "does everything your AI said"}`);
  return finish(out.verdict !== "FAIL", out.reason || undefined);
}
