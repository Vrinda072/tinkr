// Opens a written report in a real browser and clicks a crew label. Skipped unless TINKR_RUN_E2E=true.
// The page exposes no test hook, so this checks: no console errors, a non-blank canvas, and the camera still renders after a click.
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import type { ResultsFile } from "@tinkr/verifier";
import { writeReport } from "./write.js";

const run = process.env.TINKR_RUN_E2E === "true";
const file: ResultsFile = {
  schema: "tinkr-results/1", generatedAt: "2026-12-02T08:41:13.804Z",
  results: [{ claimId: "web-1", plain: "Sign-up works.", app: "web", source: "agent", verdict: "FAIL", reason: "no", evidence: [] }],
};

describe.skipIf(!run)("report camera in a browser", () => {
  let dir = "";
  afterAll(async () => { if (dir) await rm(dir, { recursive: true, force: true }); });

  it("loads without errors and survives clicking a crew label", async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "tinkr-camera-"));
    const report = await writeReport([file], {}, dir);
    const { chromium } = await import("playwright");
    const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
    try {
      const errors: string[] = [];
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(pathToFileURL(report).href);
      await page.waitForSelector(".label", { timeout: 20000 });
      await page.waitForTimeout(1500);
      const labels = page.locator(".label:not(.place)");
      await labels.first().click({ force: true }); // labels follow the turning island, so they are never "stable"
      await page.waitForTimeout(3000); // the glide takes at most 2.2 s
      const shot = await page.locator(".stage canvas").screenshot();
      expect(shot.length).toBeGreaterThan(5000); // a blank canvas compresses to almost nothing
      expect(errors).toEqual([]);
    } finally {
      await browser.close();
    }
  }, 60000);
});
