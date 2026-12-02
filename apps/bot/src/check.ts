// Tinkr for bots: one check run, as a function. Called by run.ts (npm run check -w @tinkr/bot)
// and by the Tinkr CLI. Writes .tinkr/results-bot.json, .tinkr/handback-bot.txt and
// .tinkr/saved-checks.json (relative to the current folder) and returns what to print.

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  claimLines, couldntCheckNote, extractClaims, loadSaved, markRegressions,
  savedToClaims, truthScoreLine, unmatchedToClaims, updateSaved, writeSaved,
} from "@tinkr/claims";
import type { Library } from "@tinkr/claims";
import { buildHandback, truthScore, writeResults } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { runBotChecks } from "./checkers.js";
import { buildGenericClaims, isGenericClaim } from "./generic/build.js";
import { findBotLog } from "./log/discover.js";
import type { BotLog } from "./log/discover.js";

export { findBotLog } from "./log/discover.js";

export const REPLY = ".tinkr/bot-state/last-reply.txt";

// Evidence lines (value and log items), so the summary shows what was seen.
function evidenceLines(results: Result[]): string {
  const lines: string[] = [];
  for (const r of results) {
    for (const e of r.evidence) {
      if (e.kind === "value") {
        lines.push(`  ${r.claimId} ${e.label}: expected "${e.expected}", actual "${e.actual}"`);
      } else if (e.kind === "log") {
        lines.push(`  ${r.claimId} ${e.text}`);
      }
    }
  }
  return lines.join("\n");
}

/** A BOT_STATE check reads a store file. Without the file it cannot run, so the claim is left to the generic checks. */
function storeExists(c: Claim): boolean {
  const check = c.check as { type?: unknown; storeFile?: unknown } | null;
  return check?.type !== "BOT_STATE" || typeof check.storeFile !== "string" || existsSync(path.resolve(process.cwd(), check.storeFile));
}

const words = (t: string): string => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const same = (a: string, b: string): boolean => words(a).includes(words(b)) || words(b).includes(words(a));

export interface BotCheckOptions {
  /** tinkr/config.json "bot": { "log": "<path or glob>" }. Without it the project is searched. */
  log?: string;
  /** The assistant's final message, when the caller has it. Otherwise it comes from the log. */
  assistantMessage?: string | null;
}

export interface BotCheckOutput {
  claims: Claim[];
  results: Result[];
  /** The log the generic checks read, or null when the project has none. */
  log: BotLog | null;
  handback: string;
  /** Everything run.ts prints. */
  summary: string;
}

export async function runBotCheck(
  library: Library,
  onClaims?: (claims: Claim[]) => void | Promise<void>,
  /** The AI's message: any claim in it about the bot is checked too. */
  message?: string | null,
  options: BotCheckOptions = {},
): Promise<BotCheckOutput> {
  const reply = await readFile(REPLY, "utf-8").catch(() => null);
  const log = await findBotLog(process.cwd(), options.log);
  const assistantText = options.assistantMessage ?? log?.transcript.finalMessage ?? reply;

  // The bot's own checks.json first. A BOT_STATE check needs its store file; when the project has an assistant log but no store, the generic checks take the sentence.
  const texts = [...new Set([reply, message, assistantText].filter((t): t is string => !!t))];
  const { claims: matched, unmatched } = extractClaims(texts.join("\n\n"), "bot", library);
  const said = matched.filter((c) => !log || storeExists(c));
  const own = new Set(said.map((c) => c.plain));

  // No log, no generic checks: the bot app stays silent.
  const generic = log && assistantText
    ? buildGenericClaims(assistantText, log.transcript, (clean, exact) => [...own].some((p) => exact.includes(p) || clean.includes(p)))
    : { claims: [], covered: [] };
  const open = unmatched.filter((u) => !generic.covered.some((c) => same(c, u)));
  const saved = await loadSaved();
  const claims = [...said, ...generic.claims, ...unmatchedToClaims(open, "bot"), ...savedToClaims(saved, "bot", said)];

  try { await onClaims?.(claims); } catch { /* a status write must never stop a check */ }

  await mkdir(".tinkr", { recursive: true });
  const results = markRegressions(await runBotChecks(claims), claims, saved);

  await writeResults(results, claims, ".tinkr/results-bot.json");
  await writeSaved(updateSaved(saved, claims.filter((c) => !isGenericClaim(c)), results, new Date().toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, claims);
  const handback = [buildHandback(results, claims), note].filter(Boolean).join("\n\n");
  await writeFile(".tinkr/handback-bot.txt", handback + "\n", "utf-8");

  const lines = claimLines(results, claims);
  const evidence = evidenceLines(results);
  const parts = [
    "Tinkr for bots — checked what the assistant actually did",
    `Read from: ${log ? log.files.map((f) => f.file).join(", ") : reply === null ? `${REPLY} (not found; only saved checks run)` : REPLY}\n`,
    truthScoreLine(truthScore(results)),
    lines.length ? lines.join("\n") : "Nothing to check: the bot's reply made no claim Tinkr could read, and no checks are saved yet.",
  ];
  if (evidence) parts.push("\nEvidence:\n" + evidence);
  parts.push("\nResults: .tinkr/results-bot.json\n", handback);
  return { claims, results, log, handback, summary: parts.join("\n") };
}
