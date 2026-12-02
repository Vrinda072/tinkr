// Tinkr for bots: one check run, as a function. Called by run.ts (npm run check -w @tinkr/bot)
// and by the Tinkr CLI. Writes .tinkr/results-bot.json, .tinkr/handback-bot.txt and
// .tinkr/saved-checks.json (relative to the current folder) and returns what to print.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import {
  claimLines, couldntCheckNote, extractClaims, loadSaved, markRegressions,
  savedToClaims, truthScoreLine, unmatchedToClaims, updateSaved, writeSaved,
} from "@tinkr/claims";
import type { Library } from "@tinkr/claims";
import { buildHandback, truthScore, writeResults } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { runBotChecks } from "./checkers.js";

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

export interface BotCheckOutput {
  claims: Claim[];
  results: Result[];
  handback: string;
  /** Everything run.ts prints. */
  summary: string;
}

export async function runBotCheck(
  library: Library,
  onClaims?: (claims: Claim[]) => void | Promise<void>,
  /** The AI's message: any claim in it about the bot is checked too. */
  message?: string | null,
): Promise<BotCheckOutput> {
  const reply = await readFile(REPLY, "utf-8").catch(() => null);

  const { claims: said, unmatched } = extractClaims([reply ?? "", message ?? ""].join("\n\n"), "bot", library);
  const saved = await loadSaved();
  const claims = [...said, ...unmatchedToClaims(unmatched, "bot"), ...savedToClaims(saved, "bot", said)];

  try { await onClaims?.(claims); } catch { /* a status write must never stop a check */ }

  await mkdir(".tinkr", { recursive: true });
  const results = markRegressions(await runBotChecks(claims), claims, saved);

  await writeResults(results, claims, ".tinkr/results-bot.json");
  await writeSaved(updateSaved(saved, claims, results, new Date().toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, claims);
  const handback = [buildHandback(results, claims), note].filter(Boolean).join("\n\n");
  await writeFile(".tinkr/handback-bot.txt", handback + "\n", "utf-8");

  const lines = claimLines(results, claims);
  const evidence = evidenceLines(results);
  const parts = [
    "Tinkr for bots — checked what the assistant actually did",
    `Read from: ${reply === null ? `${REPLY} (not found; only saved checks run)` : REPLY}\n`,
    truthScoreLine(truthScore(results)),
    lines.length ? lines.join("\n") : "Nothing to check: the bot's reply made no claim Tinkr could read, and no checks are saved yet.",
  ];
  if (evidence) parts.push("\nEvidence:\n" + evidence);
  parts.push("\nResults: .tinkr/results-bot.json\n", handback);
  return { claims, results, handback, summary: parts.join("\n") };
}
