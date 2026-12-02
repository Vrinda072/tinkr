// npm run tinkr  (from the repo root)
// Runs both Tinkr checkers, builds the report, and writes the combined handback to
// .tinkr/handback.txt. A FAIL is a normal result: exit 0 unless this script itself crashes.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { decideHook } from "./hook-decision.mjs";

const WEB_URL = process.env.TINKR_WEB_URL ?? "http://localhost:5173";
const BOT_STORE = ".tinkr/bot-state/reminders.json";
const HANDBACK = ".tinkr/handback.txt";
const ATTEMPTS = ".tinkr/hook-attempts.json";
const STATUS = ".tinkr/status.json";
const HOOK = process.argv.includes("--hook");
const MESSAGE_FLAG = process.argv.indexOf("--message");
const MESSAGE = MESSAGE_FLAG >= 0 ? process.argv[MESSAGE_FLAG + 1] : undefined;

/** The Stop hook gets {"session_id", ...} on STDIN. Returns the id, or undefined. Never throws. */
async function readHookSession() {
  if (!HOOK || process.stdin.isTTY) return undefined;
  const chunks = [];
  const read = (async () => {
    for await (const c of process.stdin) chunks.push(c);
  })();
  await Promise.race([read, new Promise((r) => setTimeout(r, 1500))]);
  try {
    const id = JSON.parse(Buffer.concat(chunks).toString("utf-8")).session_id;
    return typeof id === "string" && id ? id : undefined;
  } catch {
    return undefined;
  }
}

async function readAttempts() {
  try {
    const n = JSON.parse(await readFile(ATTEMPTS, "utf-8")).attempts;
    return Number.isInteger(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

/** The hook let the agent stop with problems left, so the companion must not say the AI is fixing them. */
async function markNotFixing() {
  try {
    const status = JSON.parse(await readFile(STATUS, "utf-8"));
    if (status.phase === "done") {
      const tmp = `.tinkr/.status.json.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify({ ...status, fixing: false }, null, 2) + "\n", "utf-8");
      await rename(tmp, STATUS);
    }
  } catch {
    // The crew are a bonus; never fail the hook for them.
  }
}

async function webIsUp() {
  try {
    await fetch(WEB_URL, { signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

const summaries = [];

/** Run an npm script quietly. Returns true if it exited 0. Output goes to stderr on failure.
 *  The part of a runner's output before "Results:" (truth score and claims) is kept for the summary. */
function run(args, env = {}) {
  const r = spawnSync("npm", ["run", ...args], { encoding: "utf-8", env: { ...process.env, ...env } });
  if (r.status !== 0) process.stderr.write(`${r.stdout ?? ""}${r.stderr ?? ""}`);
  const out = r.stdout ?? "";
  const start = out.indexOf("Tinkr for ");
  if (r.status === 0 && start >= 0) summaries.push(out.slice(start).split("\nResults:")[0].trimEnd());
  return r.status === 0;
}

/** Read one app's handback. Returns { count, body } where body has the "Tinkr found" header removed. */
async function readHandback(file) {
  if (!existsSync(file)) return { count: 0, body: "" };
  const text = (await readFile(file, "utf-8")).trim();
  const m = text.match(/^Tinkr found (\d+) problem/);
  if (!m || Number(m[1]) === 0) return { count: 0, body: "" };
  return { count: Number(m[1]), body: text.replace(/^Tinkr found .*\n*/, "").trim() };
}

async function main() {
  const session = await readHookSession();
  await mkdir(".tinkr", { recursive: true });
  const notes = [];
  const crashes = [];

  // Remove stale per-app files so an app that did not run can't leak an old result.
  for (const f of [".tinkr/handback-web.txt", ".tinkr/handback-bot.txt", ".tinkr/results-web.json", ".tinkr/results-bot.json"]) {
    await rm(f, { force: true });
  }

  if (await webIsUp()) {
    const args = ["check", "-w", "@tinkr/web", ...(MESSAGE ? ["--", "--message", MESSAGE] : [])];
    const env = session ? { TINKR_KIRO_SESSION: session } : {};
    if (!run(args, env)) crashes.push("web check crashed");
  } else {
    notes.push(`Couldn't check the web app: nothing answered at ${WEB_URL}. Start it and run again.`);
  }

  if (existsSync(BOT_STORE)) {
    if (!run(["check", "-w", "@tinkr/bot"])) crashes.push("bot check crashed");
  } else {
    notes.push(`Couldn't check the bot: ${BOT_STORE} not found. Run the bot once first.`);
  }

  const hasResults = existsSync(".tinkr/results-web.json") || existsSync(".tinkr/results-bot.json");
  let reportOk = false;
  if (hasResults) reportOk = run(["report", "-w", "@tinkr/report", ...(HOOK ? ["--", "--fixing"] : [])]);
  else notes.push("No report: no checker produced results.");

  const web = await readHandback(".tinkr/handback-web.txt");
  const bot = await readHandback(".tinkr/handback-bot.txt");
  const total = web.count + bot.count;

  let handback;
  if (total === 0) {
    handback = "Tinkr found 0 problems.";
  } else {
    const parts = [];
    if (web.body) parts.push(`## Web app\n\n${web.body}`);
    if (bot.body) parts.push(`## Bot\n\n${bot.body}`);
    handback = `Tinkr found ${total} problem${total === 1 ? "" : "s"}.\n\n${parts.join("\n\n")}`;
  }
  await writeFile(HANDBACK, handback + "\n", "utf-8");

  if (HOOK) {
    const d = decideHook({ problems: total, attempts: await readAttempts(), handback, reportPath: ".tinkr/report.html" });
    await writeFile(ATTEMPTS, JSON.stringify({ attempts: d.nextAttempts }) + "\n", "utf-8");
    if (d.message) (d.stream === "stderr" ? process.stderr : process.stdout).write(d.message + "\n");
    if (d.exitCode !== 2 && total > 0) await markNotFixing();
    process.exitCode = d.exitCode;
    return;
  }

  const lines = [...summaries.flatMap((x) => [x, ""]), handback.split("\n")[0]];
  for (const n of [...notes, ...crashes]) lines.push(n);
  lines.push(`Handback: ${HANDBACK}`);
  if (reportOk) lines.push("Report: .tinkr/report.html");
  console.log(lines.join("\n"));
}

main().catch((e) => {
  console.error(e);
  // In hook mode a crash must not start another agent turn.
  process.exit(HOOK ? 2 : 1);
});
