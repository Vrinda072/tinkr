// Opens docs/ in a real browser. Only runs with TINKR_RUN_E2E=true (like the other browser tests).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const docs = path.resolve(fileURLToPath(new URL("../docs", import.meta.url)));
const skip = process.env.TINKR_RUN_E2E !== "true" && "set TINKR_RUN_E2E=true";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png" };

test("website in a browser", { skip, timeout: 120000 }, async (t) => {
  const { chromium } = await import("playwright");
  const server = createServer(async (req, res) => {
    const file = path.join(docs, new URL(req.url, "http://x").pathname.replace(/\/$/, "/index.html"));
    let body;
    try { body = await readFile(file); } catch { return res.writeHead(404).end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(body);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}/index.html`;

  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  // Google Fonts are the one allowed network use; answer with nothing so the test works offline.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: "load" });

  await t.test("the island renders in every island iframe", async () => {
    // The approved website has one (the hero); a tiny one in "How it works" is checked too if it comes back.
    const count = await page.locator("iframe").count();
    assert.ok(count >= 1, "the page embeds the island");
    for (let i = 0; i < count; i++) {
      const el = page.locator("iframe").nth(i);
      assert.match((await el.getAttribute("src")) ?? "", /^island\.html\?window/);
      await el.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.frameLocator("iframe").nth(i).locator("canvas").first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(2500);
      const { width } = await el.evaluate((e) => ({ width: e.clientWidth }));
      const shot = await el.screenshot();
      assert.ok(shot.length > (width > 300 ? 30000 : 2500), `iframe ${i} drew something (${shot.length} bytes)`);
    }
  });

  await t.test("Make the AI fib shows the alert", async () => {
    await page.locator('[data-play="fib"]').evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.locator('[data-play="fib"]').dispatchEvent("click");
    await page.locator("#hero-alert.on").waitFor();
    assert.match(await page.locator("#hero-alert-text").textContent(), /Your AI said .The About page loads fine\./);
  });

  await t.test("no console errors", () => assert.deepEqual(errors, []));

  await t.test("no horizontal scroll at 360px", async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(1000);
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
    assert.ok(w.doc <= w.win, `scrollWidth ${w.doc} <= ${w.win}`);
  });
});
