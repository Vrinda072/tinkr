// Grandma: a first-time user who tries each feature the agent claimed.
// Playwright-based FEATURE checker for apps/web (spec Phase 2, R7.1, R8.1).

import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Browser, Page } from "playwright";
import { z } from "zod";
import type {
  CheckContext,
  Checker,
  Claim,
  EvidenceItem,
  Observation,
} from "@tinkr/verifier";
import { badCheckSentence } from "./bad-step.js";
import { buildClues } from "./clues.js";
import { startCollecting } from "./collect.js";

// --- Safety (R8.1) ---------------------------------------------------------
// Only localhost / loopback is allowed in this build. Anything else throws
// before a browser session is launched; the verifier maps that to
// COULDNT_CHECK with this message as the reason.
export function safeBaseUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  const host = parsed.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

// --- Chromium (R1.6) ---------------------------------------------------------
// Playwright is loaded only when a browser check runs, so `tinkr --help` never loads it. If the
// browser was never downloaded, say so in one plain line; the verifier maps the throw to COULDNT_CHECK.
export const CHROMIUM_MISSING = "Chromium isn't installed. Run: npx playwright@1.63 install chromium";

export class ChromiumMissingError extends Error {
  constructor() {
    super(CHROMIUM_MISSING);
    this.name = "ChromiumMissingError";
  }
}

/** True when Playwright's Chromium is on this machine. Does not start it. */
export async function chromiumInstalled(): Promise<boolean> {
  try {
    const { chromium } = await import("playwright");
    return existsSync(chromium.executablePath());
  } catch {
    return false;
  }
}

export async function launchChromium(): Promise<Browser> {
  try {
    const { chromium } = await import("playwright");
    return await chromium.launch();
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    if (/Executable doesn't exist|playwright install|Cannot find (module|package) 'playwright/i.test(text)) {
      throw new ChromiumMissingError();
    }
    throw error;
  }
}

// --- The FEATURE check body, parsed here (not in the verifier) -------------
const StepSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("goto"), path: z.string().min(1) }),
  z.object({ do: z.literal("fill"), target: z.string().min(1), value: z.string() }),
  z.object({ do: z.literal("click"), target: z.string().min(1) }),
  z.object({ do: z.literal("expect_text"), text: z.string().min(1) }),
  z.object({ do: z.literal("reload") }),
  // Keyboard steps. `untilFocused` is an accessible name: press the key (up to MAX_PRESSES
  // times) until the field with that label has focus.
  z.object({ do: z.literal("press"), key: z.string().min(1), untilFocused: z.string().min(1).optional() }),
  z.object({ do: z.literal("type"), text: z.string() }),
]);

export const FeatureCheckSchema = z.object({
  type: z.literal("FEATURE"),
  steps: z.array(StepSchema).min(1),
});

type FeatureStep = z.infer<typeof StepSchema>;

export function describe(step: FeatureStep, afterReload: boolean): string {
  switch (step.do) {
    case "goto":
      return `Open ${step.path}`;
    case "fill":
      return `Fill "${step.target}" field with "${step.value}"`;
    case "click":
      return `Click ${step.target}`;
    case "expect_text":
      return afterReload
        ? `Expect "${step.text}" still visible`
        : `See "${step.text}" in the list`;
    case "reload":
      return `Reload the page`;
    case "press":
      return step.untilFocused
        ? `Press ${step.key} until "${step.untilFocused}" is focused`
        : `Press ${step.key}`;
    case "type":
      return `Type "${step.text}" into the focused field`;
  }
}

const EXPECT_TIMEOUT_MS = 3000;
const MAX_PRESSES = 10;
const EVIDENCE_DIR = path.join(".tinkr", "evidence");

// Screenshot name carries the last navigation, so the web demo's failing
// step (an expect after a reload) produces "web-1-after-reload.png",
// matching the spec's evidence example (R5.3 / R6.4).
function screenshotPath(claimId: string, lastNav: string | undefined, index: number): string {
  const suffix =
    lastNav === "reload" ? "after-reload" : lastNav === "goto" ? "after-goto" : `step-${index}`;
  return path.join(EVIDENCE_DIR, `${claimId}-${suffix}.png`);
}

// Press `key` until the control labelled `name` has focus. Throws if it never does.
async function pressUntilFocused(page: Page, key: string, name: string): Promise<void> {
  const target = page.getByLabel(name);
  for (let i = 0; i < MAX_PRESSES; i++) {
    await page.keyboard.press(key);
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
  }
  throw new Error(`"${name}" never received focus`);
}

export const grandmaChecker: Checker = {
  kind: "grandma",

  canCheck(claim: Claim): boolean {
    return (
      claim.app === "web" &&
      typeof claim.check === "object" &&
      claim.check !== null &&
      (claim.check as { type?: unknown }).type === "FEATURE"
    );
  },

  async observe(claim: Claim, _ctx: CheckContext): Promise<Observation> {
    const baseUrl = process.env.TINKR_WEB_URL ?? "http://localhost:5173";
    if (!safeBaseUrl(baseUrl)) {
      throw new Error("refusing to run against a non-local URL in this build");
    }

    const parsed = FeatureCheckSchema.safeParse(claim.check);
    if (!parsed.success) {
      // Said plainly, with no browser: which check, which step, what is wrong. Never a PASS or FAIL.
      return {
        claimId: claim.id, ok: true,
        plainReason: badCheckSentence(claim.id, claim.check, parsed.error.issues),
        items: [{ kind: "log", text: "A check in tinkr/checks.json couldn't be read, so nothing was tried." }],
      };
    }
    const steps = parsed.data.steps;

    const browser = await launchChromium();
    const context = await browser.newContext();
    const page = await context.newPage();

    const collector = startCollecting(page);
    const items: EvidenceItem[] = [];
    let ok = true;
    let lastNav: "goto" | "reload" | undefined;
    let afterReload = false;

    try {
      for (let i = 0; i < steps.length; i++) {
        const step: FeatureStep = steps[i]!;
        const description = describe(step, afterReload);
        let status: "ok" | "failed" = "ok";

        if (step.do === "goto" || step.do === "reload") {
          // Navigation failures (app unreachable) are outside the claim:
          // let them throw so the verifier records COULDNT_CHECK.
          if (step.do === "goto") {
            await page.goto(new URL(step.path, baseUrl).toString());
            await collector.snapshot("start", i);
            lastNav = "goto";
          } else {
            await collector.snapshot("before-reload", i);
            await page.reload();
            lastNav = "reload";
          }
          afterReload = step.do === "reload";
        } else {
          try {
            if (step.do === "fill") {
              await page.getByLabel(step.target).fill(step.value);
            } else if (step.do === "click") {
              await page.getByRole("button", { name: step.target }).click();
            } else if (step.do === "press") {
              if (step.untilFocused) await pressUntilFocused(page, step.key, step.untilFocused);
              else await page.keyboard.press(step.key);
            } else if (step.do === "type") {
              await page.keyboard.type(step.text);
            } else {
              await page
                .getByText(step.text)
                .first()
                .waitFor({ state: "visible", timeout: EXPECT_TIMEOUT_MS });
            }
            if (step.do !== "expect_text") await collector.snapshot("step", i);
          } catch {
            status = "failed";
          }
        }

        items.push({ kind: "step", index: i, description, status });

        if (status === "failed") {
          ok = false;
          const shot = screenshotPath(claim.id, lastNav, i);
          await mkdir(EVIDENCE_DIR, { recursive: true });
          await page.screenshot({ path: shot, fullPage: true });
          items.push({ kind: "screenshot", path: shot });
          // Clues come from facts collected on the way; they never change the verdict.
          try {
            const expected = step.do === "expect_text" ? step.text : undefined;
            items.push(...buildClues(await collector.facts(expected), i));
          } catch {
            // No clues is fine.
          }
          break; // stop at the first failed step
        }
      }
    } finally {
      await browser.close();
    }

    return { claimId: claim.id, ok, items };
  },
};
