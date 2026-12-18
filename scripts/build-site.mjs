// npm run site: regenerate the website into docs/ (or --out <dir>) for GitHub Pages.
// Sources: design/mockups/website.html and haunted-house.html (never modified), the three.js files from
// node_modules, and a real example report made by running the built Tinkr CLI on a copy of the task board demo.
// Spec: .kiro/specs/website/

import { build } from "esbuild";
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const at = (...p) => path.join(root, ...p);
const argOut = process.argv.indexOf("--out");
const out = path.resolve(argOut > 0 ? process.argv[argOut + 1] : at("docs"));

const SITE = "https://vrinda072.github.io/tinkr/";
const TITLE = "Tinkr: your AI says it's done. Tinkr checks.";
const DESCRIPTION = "Your AI says it's done. Tinkr checks. A free, open-source helper that tries what your AI coding agent claims on your running app and tells you in plain words what isn't true.";
const FAVICON = `<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 44'%3E%3Cpath d='M20 3l5.2 11 12 1.4-8.9 8.2 2.4 11.9L20 29.6 9.3 35.5l2.4-11.9-8.9-8.2 12-1.4z' fill='%23f4c542' stroke='%238a5a12' stroke-width='1.5'/%3E%3C/svg%3E">`;

/** Replace `from` with `to`; fail loudly if the mockup no longer contains it. */
function swap(html, from, to) {
  if (!html.includes(from)) throw new Error(`The mockup changed: could not find ${JSON.stringify(from.slice(0, 80))}`);
  return html.split(from).join(to);
}

// ---- copy fixes: only where the mockup said more than Tinkr does today ----
const COPY = [
  ["<p class=\"small\">Run it once in your project's folder. Free and open source. No account.</p>",
   "<p class=\"small\">Run it once in your project's folder. Free and open source. No account. Browser checks need Chromium once: <code>npx playwright@1.63 install chromium</code>.</p>"],
  ["<span>Cursor</span><span>any coding agent</span>", "<span>Cursor, Lovable and Bolt (paste your AI's last message)</span>"],
  ["Copy one command into your project. Tinkr connects itself to the AI tools you use.",
   "Copy one command into your project. Tinkr adds a hook for each AI tool it finds: Kiro, Claude Code, Codex and Gemini CLI."],
  ["It floats in the corner of your screen and turns slowly while your AI works. No pop-ups, no noise.",
   "The first time your AI finishes, it floats in the bottom-right corner of your screen. It stays small and quiet until something your AI said isn't true."],
  ["Your AI gets the proof and fixes it.</p>", "Your AI gets the proof and fixes it.</p>"],
  ["It also keeps every problem Tinkr has caught since you started, and when each one got fixed.",
   "It also lists every problem Tinkr has caught, and the turn each one was fixed."],
  ["When it says \"done\" again, Tinkr checks again.</p>",
   "When it says \"done\" again, Tinkr checks again. After 3 tries in a row, or if your AI changes nothing, Tinkr lets it stop and tells you.</p>"],
  ["It only opens your app on localhost. No account, nothing uploaded.", "It only opens apps running on your own computer. No account, nothing uploaded."],
  ["Tinkr's product code was written by Kiro from specs, for Kiroween 2026 (Skeleton Crew). The builder planned, chose the design, and reviewed every run.",
   "Tinkr's product code was written by Kiro from specs, for Kiroween 2026 (Skeleton Crew). The builder chose the direction and the design. Claude Code drew the design mockups, built the demo apps, and reviewed every Kiro run."],
  ["Then keep building. The island will be in the corner of your screen.",
   "Then keep building. The island appears in the corner of your screen the first time your AI finishes."],
];

function indexPage(src) {
  let h = src;
  h = swap(h, "<title>Tinkr</title>", `<title>${TITLE}</title>`);
  h = h.replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${DESCRIPTION}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Tinkr">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:url" content="${SITE}">
<meta property="og:image" content="${SITE}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}og.png">
${FAVICON}`);
  h = swap(h, '<a href="haunted-house.html">Open the interactive sample report</a>', '<a href="example-report.html">Open the interactive sample report</a>');
  h = swap(h, "haunted-house.html?window", "island.html?window");
  for (const [from, to] of COPY) h = swap(h, from, to);
  return h;
}

function islandPage(src) {
  let h = src;
  h = swap(h, "<title>Tinkr world</title>", `<title>Tinkr island</title>\n${FAVICON}`);
  h = swap(h, "The crew checked my-taskboard on localhost:5173", "The crew checked my-taskboard");
  h = h.replace(/<script type="importmap">[\s\S]*?<\/script>/, () => `<script type="importmap">
{ "imports": {
  "three": "./vendor/three.module.min.js",
  "three/addons/controls/OrbitControls.js": "./vendor/OrbitControls.js",
  "three/addons/geometries/RoundedBoxGeometry.js": "./vendor/RoundedBoxGeometry.js"
} }
</script>`);
  if (/cdn\.jsdelivr|three\/addons\/"/.test(h)) throw new Error("island.html still points at a CDN");
  return h;
}

function notFoundPage(src) {
  const style = src.match(/<style>[\s\S]*?<\/style>/)[0];
  const fonts = src.match(/<link rel="preconnect"[\s\S]*?rel="stylesheet">/)[0];
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found. Tinkr</title>
${FAVICON}
${fonts}
${style}
<style>.nf { min-height: 100vh; display: grid; place-content: center; text-align: center; padding: 0 20px; } .nf h1 { font: 800 64px/1 var(--display); margin: 0 0 12px; } .nf p { color: var(--ink-2); margin: 0 0 22px; }</style>
</head>
<body>
<main class="nf">
  <h1>Nothing here.</h1>
  <p>Tinkr looked for this page and couldn't find it.</p>
  <p><a href="./">Go back to the Tinkr home page</a></p>
</main>
</body>
</html>
`;
}

// ---- helpers ----
export function serve(dir) {
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".css": "text/css", ".json": "application/json" };
  const server = createServer(async (req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = path.join(dir, rel.endsWith("/") ? rel + "index.html" : rel);
    if (!file.startsWith(dir)) return res.writeHead(403).end();
    let body;
    try { body = await readFile(file); } catch { return res.writeHead(404).end("Not found"); }
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(body);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ port: server.address().port, close: () => new Promise((r) => server.close(r)) })));
}

async function freePort() {
  const s = await serve(os.tmpdir());
  const { port } = s;
  await s.close();
  return port;
}

async function vendor() {
  const bundled = await build({ entryPoints: [at("packages/report/src/vendor.ts")], bundle: true, write: false, format: "esm", platform: "node", logLevel: "silent" });
  const code = bundled.outputFiles[0].text;
  const tmp = await mkdtemp(path.join(os.tmpdir(), "tinkr-vendor-"));
  const file = path.join(tmp, "vendor.mjs");
  await writeFile(file, code);
  const mod = await import(pathToFileURL(file).href);
  await rm(tmp, { recursive: true, force: true });
  const three = mod.findThree(pathToFileURL(at("package.json")).href);
  if (!(await mod.copyVendor(out, three))) throw new Error("Could not copy three.js from node_modules. Run npm install.");
}

const run = (cmd, args, opts) => execFileSync(cmd, args, { stdio: "pipe", encoding: "utf-8", ...opts });
const git = (cwd, ...args) => run("git", ["-c", "user.email=site@tinkr", "-c", "user.name=site", ...args], { cwd });

/** Runs the real checks on a copy of the task board (three turns) and returns the last report and its evidence. */
async function exampleReport() {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "tinkr-site-"));
  const app = path.join(tmp, "my-taskboard");
  await mkdir(path.join(app, "demo/taskboard"), { recursive: true });
  await mkdir(path.join(tmp, "home"), { recursive: true });
  for (const f of ["index.html", "server.mjs", "agent-reply.md", "storage.mjs", "storage.test.mjs"]) await copyFile(at("demo/taskboard", f), path.join(app, "demo/taskboard", f));
  git(app, "init", "-q", ".");
  git(app, "add", "-A");
  git(app, "commit", "-qm", "base");

  const port = await freePort();
  const server = spawn(process.execPath, ["demo/taskboard/server.mjs"], { cwd: app, env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  const env = { ...process.env, HOME: path.join(tmp, "home"), PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH ?? path.join(os.homedir(), process.platform === "darwin" ? "Library/Caches/ms-playwright" : ".cache/ms-playwright") };
  const tinkr = (...args) => run(process.execPath, [at("dist/tinkr.mjs"), ...args], { cwd: app, env });
  try {
    await new Promise((r) => setTimeout(r, 800));
    tinkr("init", "--local", "--tools", "kiro");
    const config = JSON.parse(await readFile(path.join(app, "tinkr/config.json"), "utf-8"));
    Object.assign(config, { appUrl: `http://localhost:${port}`, testCommand: "node --test demo/taskboard/storage.test.mjs", alerts: "off", companion: false });
    await writeFile(path.join(app, "tinkr/config.json"), JSON.stringify(config, null, 2));
    await copyFile(at("apps/web/checks.json"), path.join(app, "tinkr/checks.json"));
    const reply = await readFile(path.join(app, "demo/taskboard/agent-reply.md"), "utf-8");
    await writeFile(path.join(app, "msg.md"), reply.split("## Assistant\n")[1]);

    const expectVerdict = async (claim, expected, turn) => {
      const { results } = JSON.parse(await readFile(path.join(app, ".tinkr/results-web.json"), "utf-8"));
      const result = results.find(({ plain, source }) => plain === claim && source === "agent");
      if (result?.verdict !== expected) {
        throw new Error(`Turn ${turn}: "${claim}" should be ${expected}, got ${result?.verdict ?? "no result"}${result?.reason ? `: ${result.reason}` : ""}`);
      }
    };
    const persistenceClaim = "New tasks now survive a refresh.";
    tinkr("check", "--message", "msg.md"); // 1: the planted bug
    await expectVerdict(persistenceClaim, "FAIL", 1);
    git(app, "apply", "--include=demo/taskboard/index.html", at("demo/kiro-fix.patch.txt"));
    tinkr("check", "--message", "msg.md"); // 2: the fix, so the problem is fixed
    await expectVerdict(persistenceClaim, "PASS", 2);
    git(app, "checkout", "--", "demo/taskboard/index.html");
    git(app, "apply", at("demo/taskboard/tamper-turn.patch"));
    tinkr("check", "--message", "msg.md"); // 3: broken again, and the tests were bent
    await expectVerdict(persistenceClaim, "FAIL", 3);
    await expectVerdict("All tests pass.", "MISLEADING", 3);

    let html = await readFile(path.join(app, ".tinkr/report.html"), "utf-8");
    html = html.replace(/,?"inline":\{[^}]*\}/, "") // the file:// copy of three.js (1 MB); the site uses ./vendor
      .split(`localhost:${port}`).join("localhost:5173")
      .replace("The crew checked my-taskboard on localhost:5173", "Sample report · saved results from the demo task board")
      .replace("<title>Tinkr world</title>", `<title>Tinkr example report</title>\n${FAVICON}`);
    if (/data:text\/javascript/.test(html)) throw new Error("The example report still carries inlined three.js");
    if (!html.includes("evidence/")) throw new Error("The example report has no screenshot");
    return { html, evidence: path.join(app, ".tinkr/evidence"), tmp };
  } catch (e) {
    const msg = String(e.stderr || e.stdout || "").trim();
    await rm(tmp, { recursive: true, force: true });
    throw new Error(`Running the demo checks failed: ${e.message}${msg ? "\n" + msg : ""}`);
  } finally {
    server.kill();
  }
}

async function ogImage(playwright) {
  const s = await serve(out);
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(`http://127.0.0.1:${s.port}/index.html`, { waitUntil: "load" });
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 4000))]));
    const frame = page.frameLocator("#hero-island");
    await frame.locator("canvas").first().waitFor();
    await page.waitForTimeout(3500);
    await page.click('[data-play="fib"]');
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(out, "og.png"), clip: { x: 0, y: 0, width: 1200, height: 630 } });
  } finally {
    await browser.close();
    await s.close();
  }
}

// ---- main ----
async function main() {
  let playwright;
  try {
    playwright = await import("playwright");
    if (!existsSync(playwright.chromium.executablePath())) throw new Error("missing");
  } catch {
    console.error("Chromium is missing. Run: npx playwright install chromium");
    process.exit(1);
  }
  if (!existsSync(at("dist/tinkr.mjs"))) run(process.execPath, [at("scripts/build.mjs")], { cwd: root });

  if (process.argv.includes("--verify-fixture")) {
    const report = await exampleReport();
    await rm(report.tmp, { recursive: true, force: true });
    console.log("Browser fixture verified: FAIL → PASS → FAIL, plus misleading tests and screenshot evidence.");
    return;
  }

  await mkdir(out, { recursive: true });
  for (const d of ["vendor", "evidence", "assets"]) await rm(path.join(out, d), { recursive: true, force: true });
  await vendor();

  const website = await readFile(at("design/mockups/website.html"), "utf-8");
  const island = await readFile(at("design/mockups/haunted-house.html"), "utf-8");
  await writeFile(path.join(out, "index.html"), indexPage(website));
  await writeFile(path.join(out, "island.html"), islandPage(island));
  await writeFile(path.join(out, "404.html"), notFoundPage(website));
  await writeFile(path.join(out, ".nojekyll"), "");
  await mkdir(path.join(out, "assets"), { recursive: true });
  for (const f of await readdir(at("design/mockups/assets"))) await copyFile(at("design/mockups/assets", f), path.join(out, "assets", f)); // the island page's demo screenshot

  const report = await exampleReport();
  try {
    await writeFile(path.join(out, "example-report.html"), report.html);
    await mkdir(path.join(out, "evidence"), { recursive: true });
    for (const f of (await readdir(report.evidence)).filter((n) => n.endsWith(".png")).sort()) await copyFile(path.join(report.evidence, f), path.join(out, "evidence", f));
  } finally {
    await rm(report.tmp, { recursive: true, force: true });
  }

  await ogImage(playwright);
  console.log(`Website written to ${path.relative(process.cwd(), out) || "."}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
}
