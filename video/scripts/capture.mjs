// Films the real Tinkr island, report and crew for the demo video, frame by frame.
// Time inside the page is virtual: every frame advances the page clock by exactly 1/30 s,
// so the footage is smooth no matter how long each screenshot takes.
// Usage: node scripts/capture.mjs [only-this-clip]   (needs the repo served at BASE)
import { chromium } from "../../node_modules/playwright/index.mjs";
import { mkdirSync, rmSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const BASE = process.env.BASE ?? "http://127.0.0.1:5190/docs";
const OUT = path.resolve("public/clips");
const TMP = path.resolve(".frames");
const FPS = 30;
const only = process.argv[2];

const VIRTUAL_TIME = `(() => {
  let vt = 0, n = 0; const q = []; let timers = [];
  performance.now = () => vt;
  window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
  window.cancelAnimationFrame = () => {};
  window.setTimeout = (fn, ms = 0, ...a) => { const id = ++n; timers.push({ id, at: vt + (+ms || 0), fn: () => (typeof fn === "function" ? fn(...a) : 0) }); return id; };
  window.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
  window.__step = (ms) => {
    vt += ms;
    const due = timers.filter((t) => t.at <= vt).sort((a, b) => a.at - b.at);
    timers = timers.filter((t) => t.at > vt);
    for (const t of due) { try { t.fn(); } catch (e) { console.error(e); } }
    const cbs = q.splice(0);
    for (const cb of cbs) { try { cb(vt); } catch (e) { console.error(e); } }
  };
})();`;

// The website's night sky, so island footage sits on the same purple as the video.
const SKY = `html, body.window { background:
  radial-gradient(60% 45% at 22% 8%, #4a3388 0%, transparent 70%),
  radial-gradient(50% 40% at 85% 30%, #3a2a70 0%, transparent 70%),
  radial-gradient(70% 40% at 50% 105%, #2e2150 0%, transparent 70%),
  linear-gradient(180deg, #22174a 0%, #191138 45%, #120c28 100%) !important; }
.label { font-size: 15px !important; padding: 4px 9px 5px !important; }
.bubble { font-size: 20px !important; max-width: 420px !important; }
.nav { display: none !important; }`;

async function film(browser, { name, url, width, height, seconds, alpha = false, css = SKY, script = {}, every, dpr = 1, out = 1 }) {
  if (only && only !== name) return;
  const dir = path.join(TMP, name);
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
  page.on("pageerror", (e) => console.error(name, "page error:", e.message));
  await page.addInitScript(VIRTUAL_TIME);
  await page.goto(url, { waitUntil: "networkidle" });
  if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(800);
  const stepAll = async () => { for (const f of page.frames()) await f.evaluate(() => window.__step && window.__step(1000 / 30)).catch(() => {}); };
  for (let i = 0; i < 20; i++) await stepAll(); // settle
  const total = Math.round(seconds * FPS);
  for (let i = 0; i < total; i++) {
    const t = i / FPS;
    for (const [at, fn] of Object.entries(script)) if (Math.round(+at * FPS) === i) await fn(page);
    if (every) await every(page, t, i);
    await stepAll();
    await page.screenshot({ path: path.join(dir, `${String(i).padStart(4, "0")}.${alpha ? "png" : "jpg"}`), type: alpha ? "png" : "jpeg", quality: alpha ? undefined : 92, omitBackground: alpha });
  }
  await page.close();
  mkdirSync(OUT, { recursive: true });
  if (alpha) {
    const seq = path.join(OUT, name);
    rmSync(seq, { recursive: true, force: true }); mkdirSync(seq, { recursive: true });
    execFileSync("sh", ["-c", `cp ${dir}/*.png ${seq}/`]);
    console.log(`${name}: ${total} transparent frames`);
  } else {
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir, "%04d.jpg"), "-vf", `scale=${width * out}:${height * out}:flags=lanczos`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "slow", path.join(OUT, `${name}.mp4`)]);
    console.log(`${name}: ${total} frames -> clips/${name}.mp4`);
  }
}

const tell = (m) => (page) => page.evaluate((msg) => window.postMessage(msg, location.origin), m);
const ISLAND = `${BASE}/island.html`;
const CREW = ["star", "grandma", "listener", "owl", "trickster", "thief"];

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu-rasterization"] });
try {
  // The whole island turning slowly in the rain, with lightning.
  await film(browser, { name: "island-orbit", url: `${ISLAND}?window`, width: 1920, height: 1080, seconds: 10 });

  // Your AI fibs: Grandma pops up with the problem, then the Night Owl.
  await film(browser, {
    name: "island-fib", url: `${ISLAND}?window&near`, width: 1920, height: 1080, seconds: 12,
    script: {
      1: async (p) => { await tell({ type: "problem", who: "grandma", on: true })(p); await tell({ type: "greet", who: "grandma", text: "Your AI said the About page loads fine. I opened it: it shows an error!" })(p); },
      6.5: async (p) => { await tell({ type: "problem", who: "owl", on: true })(p); await tell({ type: "greet", who: "owl", text: "And I ran the tests: 1 failed, 2 passed." })(p); },
    },
  });

  // Your AI fixed it: everyone celebrates.
  await film(browser, {
    name: "island-fixed", url: `${ISLAND}?window&near`, width: 1920, height: 1080, seconds: 6,
    script: { 0.3: tell({ type: "celebrate" }), 2.5: tell({ type: "greet", who: "star", text: "All 3 claims check out. Nice work." }) },
  });

  // The report: the island on the left, tombstones and signposts on the right.
  await film(browser, {
    name: "report", url: `${BASE.replace(/\/docs$/, "")}/demo/budget/.tinkr/report.html`, width: 1920, height: 1080, seconds: 14, css: null,
    every: async (page, t) => {
      const k = Math.min(1, Math.max(0, (t - 2.5) / 10));
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      await page.evaluate((e) => {
        const r = document.querySelector(".report") || document.scrollingElement;
        const el = r.scrollHeight > r.clientHeight + 4 ? r : document.scrollingElement;
        el.scrollTop = (el.scrollHeight - el.clientHeight) * 0.62 * e;
      }, e);
    },
  });

  // Movie shots: the island on its own, no interface, filmed like an animated film.
  const CINE = `${BASE.replace(/\/docs$/, "")}/design/mockups/haunted-house.html?window&cinema`;
  const shot = (name, seconds, extra = {}) => film(browser, {
    name: `cine-${name}`, url: CINE, width: 1920, height: 1080, seconds, css: null, dpr: 1.5,
    ...extra,
    every: async (page, t) => { await page.evaluate(([n, t, d]) => window.__cine && window.__cine.shot(n, t, d), [name, t, seconds]); },
  });
  const cine = (fn) => (p) => p.evaluate(fn);
  await shot("establish", 10, { script: { 0: cine(() => window.__cine.quietSky()), 4.2: cine(() => window.__cine.bolt()) } });
  await shot("flyin", 9, { script: {
    0: cine(() => { window.__cine.quietSky(); window.__cine.roof(true); }),
    5.2: cine(() => { window.__cine.problem("grandma", true); window.__cine.wave("grandma", 4); }),
  } });
  await shot("owl", 6, { script: { 0: cine(() => window.__cine.quietSky()), 2.2: cine(() => { window.__cine.problem("owl", true); window.__cine.wave("owl", 4); }) } });
  await shot("tour", 6, { script: {
    0: cine(() => window.__cine.quietSky()),
    0.6: cine(() => window.__cine.wave("listener", 3)), 2.4: cine(() => window.__cine.wave("trickster", 3)),
    5: cine(() => window.__cine.wave("grandma", 3)), 6.4: cine(() => window.__cine.wave("thief", 3)),
  } });
  await shot("fixed", 7, { script: { 0: cine(() => { window.__cine.quietSky(); for (const id of ["star", "grandma", "listener", "owl", "trickster", "thief"]) window.__cine.wave(id, 7); }) } });
  await shot("outro", 11, { script: { 0: cine(() => window.__cine.quietSky()), 7.6: cine(() => window.__cine.bolt()) } });

  // Grandma's real check on the demo task board: add "Buy milk", reload, and it is gone.
  // (The app is demo/taskboard, served with PORT=5174 node demo/taskboard/server.mjs.)
  const CURSOR = `(() => { if (document.getElementById("cur")) return; const c = document.createElement("div"); c.id = "cur";
    c.innerHTML = '<svg width="34" height="40" viewBox="0 0 17 20"><path d="M1 1 L1 16 L5 12 L8 19 L11 18 L8 11 L14 11 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
    c.style.cssText = "position:fixed;left:0;top:0;z-index:99;pointer-events:none;filter:drop-shadow(0 2px 3px #0005)"; document.body.appendChild(c); })()`;
  const center = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  let path = null, reloaded = false;
  await film(browser, {
    name: "app-taskboard", url: "http://127.0.0.1:5174/", width: 760, height: 360, seconds: 8.5, css: null, dpr: 2.5, out: 2,
    every: async (page, t) => {
      if (!path) { const a = await center(page, "#task"), b = await center(page, "button[type=submit]"); path = { a, b }; }
      if (t >= 4.4 && !reloaded) { reloaded = true; await page.reload({ waitUntil: "networkidle" }); }
      await page.evaluate(CURSOR);
      const lerp = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      const e = (x) => { x = Math.min(1, Math.max(0, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
      const start = [640, 300];
      let pos = lerp(start, path.a, e(t / 0.8));
      if (t > 1.9) pos = lerp(path.a, path.b, e((t - 1.9) / 0.6));
      if (t > 3.4) pos = lerp(path.b, [path.b[0] - 40, path.b[1] + 150], e((t - 3.4) / 0.8));
      await page.evaluate(([x, y]) => { const c = document.getElementById("cur"); c.style.transform = `translate(${x - 4}px, ${y - 2}px)`; }, pos);
      const f = Math.round(t * 30);
      if (f === 27) await page.click("#task");
      if (f >= 30 && f < 30 + 8 * 3 && (f - 30) % 3 === 0) await page.keyboard.type("Buy milk"[(f - 30) / 3]);
      if (f === 80) await page.click("button[type=submit]");
    },
  });

  // Grandma's real check on the demo budget app (demo/budget, served with node demo/budget/server.mjs on 5175):
  // add Groceries for $62.75. "Left this month" should read $1,937.25; the planted bug shows $1,938.00.
  let bp = null;
  await film(browser, {
    name: "app-budget", url: "http://127.0.0.1:5175/", width: 1100, height: 620, seconds: 8, css: null, dpr: 2, out: 1.6,
    every: async (page, t) => {
      if (!bp) bp = { d: await center(page, "#desc"), a: await center(page, "#amount"), b: await center(page, "button[type=submit]"), l: await center(page, "#left") };
      await page.evaluate(CURSOR);
      const lerp = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
      const e = (x) => { x = Math.min(1, Math.max(0, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
      let pos = lerp([900, 560], bp.d, e(t / 0.8));
      if (t > 1.9) pos = lerp(bp.d, bp.a, e((t - 1.9) / 0.5));
      if (t > 3.2) pos = lerp(bp.a, bp.b, e((t - 3.2) / 0.5));
      if (t > 4.2) pos = lerp(bp.b, [bp.l[0] + 40, bp.l[1] + 40], e((t - 4.2) / 0.9));
      await page.evaluate(([x, y]) => { document.getElementById("cur").style.transform = `translate(${x - 4}px, ${y - 2}px)`; }, pos);
      const f = Math.round(t * 30);
      if (f === 26) await page.click("#desc");
      if (f >= 30 && f < 30 + 9 * 3 && (f - 30) % 3 === 0) await page.keyboard.type("Groceries"[(f - 30) / 3]);
      if (f === 74) await page.click("#amount");
      if (f >= 78 && f < 78 + 5 * 3 && (f - 78) % 3 === 0) await page.keyboard.type("62.75"[(f - 78) / 3]);
      if (f === 114) await page.click("button[type=submit]");
    },
  });

  // Each crew member on their own, waving, on a see-through background.
  for (const id of CREW) {
    await film(browser, {
      name: `crew-${id}`, url: `${ISLAND}?window&mini&portrait=${id}`, width: 640, height: 640, seconds: 3, alpha: true,
      css: `html, body { background: transparent !important; } .bubble, .labels, .nav { display: none !important; }`,
      script: { 0: (p) => p.evaluate(() => window.__wave && window.__wave(true)) },
    });
  }
} finally {
  await browser.close();
}
if (existsSync(TMP) && !only) rmSync(TMP, { recursive: true, force: true });
