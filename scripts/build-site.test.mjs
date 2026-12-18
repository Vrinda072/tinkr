// Builds the website into a temp folder and checks the output (spec: .kiro/specs/website/).
// Skipped when Chromium is not installed (the build needs it for the example report and og.png).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const { chromium } = await import("playwright");
const hasChromium = existsSync(chromium.executablePath());

const PAGES = ["index.html", "island.html", "example-report.html", "404.html"];
const VENDOR = ["three.module.min.js", "OrbitControls.js", "RoundedBoxGeometry.js"];

/** Every local reference in a page: href, src, import map values, and "src" values in JSON data. */
function localRefs(html) {
  const refs = new Set();
  for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) refs.add(m[1]);
  for (const m of html.matchAll(/"src":"([^"]+)"/g)) refs.add(m[1]);
  for (const m of html.matchAll(/["'`]((?:assets|evidence)\/[\w.-]+\.png)["'`]/g)) refs.add(m[1]);
  for (const m of html.matchAll(/"(?:three|three\/addons\/[^"]+)"\s*:\s*"([^"]+)"/g)) refs.add(m[1]);
  return [...refs].filter((r) => !/^(https?:|mailto:|data:|#|javascript:)|[${]/.test(r)).map((r) => r.split(/[?#]/)[0]).filter(Boolean);
}

test("the website build writes every page, with local links, no localhost and ./vendor import maps", { skip: !hasChromium && "Chromium is not installed", timeout: 300000 }, async (t) => {
  const out = await mkdtemp(path.join(os.tmpdir(), "tinkr-site-test-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  execFileSync(process.execPath, [path.join(root, "scripts/build-site.mjs"), "--out", out], { stdio: "pipe" });

  for (const f of [...PAGES, "og.png", ".nojekyll", ...VENDOR.map((v) => `vendor/${v}`)]) assert.ok(existsSync(path.join(out, f)), `${f} exists`);
  const png = readFileSync(path.join(out, "og.png"));
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);

  for (const page of PAGES) {
    const html = readFileSync(path.join(out, page), "utf-8");
    for (const ref of localRefs(html)) {
      let file = path.join(out, path.dirname(page), ref);
      if (ref.endsWith("/")) file = path.join(file, "index.html");
      assert.ok(existsSync(file) && statSync(file).isFile(), `${page}: ${ref} resolves`);
    }
    assert.ok(!/cdn\.jsdelivr|unpkg\.com/.test(html), `${page} has no CDN`);
  }
  for (const page of ["index.html", "island.html"]) {
    const html = readFileSync(path.join(out, page), "utf-8");
    assert.ok(!/localhost|127\.0\.0\.1/.test(html), `${page} has no localhost`);
  }
  for (const page of ["island.html", "example-report.html"]) {
    const html = readFileSync(path.join(out, page), "utf-8");
    for (const v of VENDOR) assert.ok(html.includes(`./vendor/${v}`), `${page} imports ./vendor/${v}`);
  }
  const index = readFileSync(path.join(out, "index.html"), "utf-8");
  assert.ok(index.includes("<title>Tinkr: your AI says it's done. Tinkr checks.</title>"));
  assert.ok(index.includes('property="og:image"'));
  assert.ok(index.includes("https://github.com/Vrinda072/tinkr") && index.includes("npx github:Vrinda072/tinkr init"));
  assert.ok(index.includes("island.html?window") && index.includes("example-report.html"));
  assert.ok(index.includes("Open the interactive sample report"));
  assert.ok(readFileSync(path.join(out, "example-report.html"), "utf-8").includes("Sample report · saved results from the demo task board"));
});
