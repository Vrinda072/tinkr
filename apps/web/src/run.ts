// Tinkr for apps — runner. Called by the Kiro hook and the report page:
//   npm run check -w @tinkr/web
// Loads claims.json, verifies them against the live app, writes
// .tinkr/results-web.json + .tinkr/handback-web.txt, and prints a summary.
// Exit 0 even when claims FAIL (a FAIL is a normal result); 1 only on crash.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buildHandback, writeResults } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { runWebChecks } from "./checkers.js";

const VERB = { PASS: "✓ PASS", FAIL: "✗ FAIL", COULDNT_CHECK: "? COULDN'T CHECK" } as const;

function summarize(results: Result[]): string {
  return results
    .map((r) => `${r.claimId}: ${VERB[r.verdict]} — ${r.reason}`)
    .join("\n");
}

async function main(): Promise<void> {
  const claimsPath = fileURLToPath(new URL("../claims.json", import.meta.url));
  const claims: Claim[] = JSON.parse(await readFile(claimsPath, "utf-8"));

  await mkdir(".tinkr/evidence", { recursive: true });

  const results = await runWebChecks(claims);

  await writeResults(results, claims, ".tinkr/results-web.json");
  const handback = buildHandback(results, claims);
  await writeFile(".tinkr/handback-web.txt", handback + "\n", "utf-8");

  console.log("Tinkr for apps — checked the agent's claims on the live app\n");
  console.log(summarize(results));
  console.log("\nResults: .tinkr/results-web.json\n");
  console.log(handback);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
