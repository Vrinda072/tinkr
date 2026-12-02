// Tinkr for bots — runner. Called by the Kiro hook and the report page:
//   npm run check -w @tinkr/bot
// Loads claims.json, checks the bot's real state, writes
// .tinkr/results-bot.json + .tinkr/handback-bot.txt, and prints a summary.
// Exit 0 even when claims FAIL (a FAIL is a normal result); 1 only on crash.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buildHandback, writeResults } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { runBotChecks } from "./checkers.js";

const VERB = { PASS: "✓ PASS", FAIL: "✗ FAIL", COULDNT_CHECK: "? COULDN'T CHECK" } as const;

function summarize(results: Result[]): string {
  return results
    .map((r) => `${r.claimId}: ${VERB[r.verdict]} — ${r.reason}`)
    .join("\n");
}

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
  const claimsPath = fileURLToPath(new URL("../claims.json", import.meta.url));
  const claims: Claim[] = JSON.parse(await readFile(claimsPath, "utf-8"));

  await mkdir(".tinkr", { recursive: true });

  const results = await runBotChecks(claims);

  await writeResults(results, claims, ".tinkr/results-bot.json");
  const handback = buildHandback(results, claims);
  await writeFile(".tinkr/handback-bot.txt", handback + "\n", "utf-8");

  console.log("Tinkr for bots — checked what the assistant actually did\n");
  console.log(summarize(results));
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
