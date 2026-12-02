// Tinkr for bots — runner. Called by scripts/tinkr.mjs and the Kiro hook:
//   npm run check -w @tinkr/bot
// Reads the bot's own reply (.tinkr/bot-state/last-reply.txt), matches each claim to a check
// in checks.json, reruns saved checks, checks the bot's real state, and writes
// .tinkr/results-bot.json + .tinkr/handback-bot.txt.
// Exit 0 even when claims FAIL (a FAIL is a normal result); 1 only on crash.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  claimLines, couldntCheckNote, extractClaims, loadLibrary, loadSaved, markRegressions,
  savedToClaims, truthScoreLine, unmatchedToClaims, updateSaved, writeSaved,
} from "@tinkr/claims";
import { buildHandback, truthScore, writeResults } from "@tinkr/verifier";
import type { Result } from "@tinkr/verifier";
import { runBotChecks } from "./checkers.js";

const REPLY = ".tinkr/bot-state/last-reply.txt";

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

async function main(): Promise<void> {
  const library = await loadLibrary(fileURLToPath(new URL("../checks.json", import.meta.url)));
  const reply = await readFile(REPLY, "utf-8").catch(() => null);

  const { claims: said, unmatched } = extractClaims(reply ?? "", "bot", library);
  const saved = await loadSaved();
  const claims = [...said, ...unmatchedToClaims(unmatched, "bot"), ...savedToClaims(saved, "bot", said)];

  await mkdir(".tinkr", { recursive: true });
  const results = markRegressions(await runBotChecks(claims), claims, saved);

  await writeResults(results, claims, ".tinkr/results-bot.json");
  await writeSaved(updateSaved(saved, claims, results, new Date().toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, claims);
  const handback = [buildHandback(results, claims), note].filter(Boolean).join("\n\n");
  await writeFile(".tinkr/handback-bot.txt", handback + "\n", "utf-8");

  console.log("Tinkr for bots — checked what the assistant actually did");
  console.log(`Read from: ${reply === null ? `${REPLY} (not found; only saved checks run)` : REPLY}\n`);
  console.log(truthScoreLine(truthScore(results)));
  const lines = claimLines(results, claims);
  console.log(lines.length ? lines.join("\n") : "Nothing to check: the bot's reply made no claim Tinkr could read, and no checks are saved yet.");
  const evidence = evidenceLines(results);
  if (evidence) console.log("\nEvidence:\n" + evidence);
  console.log("\nResults: .tinkr/results-bot.json\n");
  console.log(handback);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
