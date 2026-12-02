// npm run gifs: record docs/media/island.gif, companion.gif and report.png.
// Serves docs/ on a free local port, drives it with Playwright (video capture) and encodes with ffmpeg
// (palette pass). Skips with a message if ffmpeg is missing. Spec: .kiro/specs/readme/

import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, stat, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const docs = path.join(root, "docs");
const media = path.join(docs, "media");

try {
  execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
} catch {
  console.log("ffmpeg was not found, so no GIFs were made. Install it (for example `brew install ffmpeg`) and run `npm run gifs` again.");
  process.exit(0);
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".gif": "image/gif", ".css": "text/css" };
const EDITOR = `<!doctype html><meta charset="utf-8"><title>editor</title>
<style>
html,body{margin:0;height:100%;background:#1e1f26;color:#9aa3b2;font:13px/1.7 ui-monospace,Menlo,monospace;overflow:hidden}
.bar{height:30px;background:#16171c;display:flex;gap:8px;align-items:center;padding:0 12px;color:#6b7280}
.bar i{width:10px;height:10px;border-radius:50%;background:#3a3d46;display:inline-block}
.tabs{height:28px;background:#1a1b21;padding:6px 14px;color:#c9d1d9;border-bottom:1px solid #2a2c35}
pre{margin:0;padding:14px 20px}
.k{color:#c678dd}.s{color:#98c379}.f{color:#61afef}.c{color:#5c6370}
iframe{position:fixed;right:14px;bottom:14px;width:240px;height:240px;border:0;background:transparent}
</style>
<div class="bar"><i></i><i></i><i></i><span>my-taskboard</span></div>
<div class="tabs">storage.mjs</div>
<pre><span class="c">// save the task list</span>
<span class="k">export function</span> <span class="f">saveTasks</span>(tasks) {
  <span class="k">const</span> text = JSON.<span class="f">stringify</span>(tasks);
  localStorage.<span class="f">setItem</span>(<span class="s">"tasks"</span>, text);
}

<span class="k">export function</span> <span class="f">loadTasks</span>() {
  <span class="k">return</span> JSON.<span class="f">parse</span>(localStorage.<span class="f">getItem</span>(<span class="s">"tasks"</span>) ?? <span class="s">"[]"</span>);
}

<span class="c">// Done! New tasks now survive a refresh.</span>
</pre>
<iframe id="isle" src="/island.html?window&mini" title="Tinkr island"></iframe>`;

const server = createServer(async (req, res) => {
  const p = new URL(req.url, "http://x").pathname;
  if (p === "/__editor.html") return res.writeHead(200, { "content-type": TYPES[".html"] }).end(EDITOR);
  const file = path.join(docs, p.replace(/\/$/, "/index.html"));
  if (!file.startsWith(docs)) return res.writeHead(403).end();
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const { chromium } = await import("playwright");
let browser;
try {
  browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
} catch (e) {
  server.close();
  console.log(`Chromium could not start (${String(e.message).split("\n")[0]}). Run: npx playwright install chromium`);
  process.exit(0);
}

const tmp = await mkdtemp(path.join(os.tmpdir(), "tinkr-gifs-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await mkdir(media, { recursive: true });

/** Record one page session. `act(page, mark)` runs the script; mark() returns seconds since the video began. */
async function record(name, viewport, url, act) {
  const dir = path.join(tmp, name);
  const ctx = await browser.newContext({ viewport, recordVideo: { dir, size: viewport } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  const t0 = Date.now();
  const page = await ctx.newPage();
  const mark = () => (Date.now() - t0) / 1000;
  await page.goto(url, { waitUntil: "load" });
  const result = await act(page, mark);
  await page.close();
  await ctx.close();
  const webm = path.join(dir, (await readdir(dir)).find((f) => f.endsWith(".webm")));
  return { webm, ...result };
}

/** Encode a section of a video as a GIF. Tries smaller settings until the file fits `maxBytes`. */
function encode(webm, out, { start, seconds, width, crop, maxBytes }) {
  const tries = [{ fps: 10, colors: 128, dither: "bayer:bayer_scale=4" }, { fps: 10, colors: 96, dither: "bayer:bayer_scale=5" }, { fps: 10, colors: 64, dither: "none" }, { fps: 8, colors: 48, dither: "none" }, { fps: 6, colors: 32, dither: "none" }];
  for (const t of tries) {
    const pre = `${crop ? `crop=${crop},` : ""}hqdn3d=6:5:14:12,fps=${t.fps},scale=${width}:-1:flags=lanczos`;
    const vf = `${pre},split[a][b];[a]palettegen=max_colors=${t.colors}:stats_mode=diff[p];[b][p]paletteuse=dither=${t.dither}:diff_mode=rectangle`;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", start.toFixed(2), "-t", String(seconds), "-i", webm, "-vf", vf, "-loop", "0", out]);
    const size = execFileSync("stat", ["-f", "%z", out]).toString().trim();
    if (Number(size) <= maxBytes) return Number(size);
  }
  throw new Error(`${path.basename(out)} is still over ${maxBytes} bytes at the smallest settings`);
}

try {
  // ---- island.gif: the website hero ----
  const hero = await record("island", { width: 1280, height: 720 }, `${base}/index.html`, async (page, mark) => {
    await page.waitForSelector("#hero-island");
    const frame = page.frameLocator("#hero-island");
    await frame.locator("canvas").first().waitFor();
    await sleep(2500); // let the island settle and turn
    const start = mark();
    await sleep(1800);
    await page.click('[data-play="fib"]');
    await sleep(4600);
    await page.click('[data-play="fix"]');
    await sleep(3600);
    const box = await page.locator(".island").boundingBox();
    return { start, box };
  });
  const b = hero.box;
  const even = (n) => Math.floor(n / 2) * 2;
  const crop = `${even(b.width)}:${even(Math.min(b.height, 720 - b.y))}:${even(b.x)}:${even(b.y)}`;
  const islandSize = encode(hero.webm, path.join(media, "island.gif"), { start: hero.start, seconds: 9.5, width: 800, crop, maxBytes: 5.5 * 1024 * 1024 });
  console.log(`docs/media/island.gif  ${(islandSize / 1048576).toFixed(2)} MB`);

  // ---- companion.gif: the tiny island in the corner of an editor ----
  const comp = await record("companion", { width: 640, height: 400 }, `${base}/__editor.html`, async (page, mark) => {
    const frame = page.frameLocator("#isle");
    await frame.locator("canvas").first().waitFor();
    await sleep(2000);
    const start = mark();
    const say = (m) => page.evaluate((msg) => document.getElementById("isle").contentWindow.postMessage(msg, location.origin), m);
    await sleep(2200);
    await say({ type: "problem", who: "grandma", on: true });
    await say({ type: "greet", who: "grandma", text: "Your AI said tasks survive a refresh. They vanish." });
    await sleep(3800);
    return { start };
  });
  const compSize = encode(comp.webm, path.join(media, "companion.gif"), { start: comp.start, seconds: 6, width: 640, maxBytes: 2.8 * 1024 * 1024 });
  console.log(`docs/media/companion.gif  ${(compSize / 1048576).toFixed(2)} MB`);

  // ---- report.png: a tombstone and a signpost from the example report ----
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  const page = await ctx.newPage();
  await page.goto(`${base}/example-report.html`, { waitUntil: "load" });
  await page.locator("canvas").first().waitFor();
  await sleep(3000);
  // scroll the report so a tombstone (what is false) and a signpost (what is true) are both in view
  await page.evaluate(() => { const r = document.getElementById("report"); r.scrollTop = r.querySelector(".place.right")?.offsetTop - 330 || 600; });
  await sleep(1500);
  await page.screenshot({ path: path.join(media, "report.png") });
  await ctx.close();
  console.log(`docs/media/report.png  ${((await stat(path.join(media, "report.png"))).size / 1048576).toFixed(2)} MB`);
} finally {
  await browser.close();
  server.close();
  await rm(tmp, { recursive: true, force: true });
}
