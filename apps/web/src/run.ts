// Tinkr for apps — runner. Called by scripts/tinkr.mjs and the Kiro hook:
//   npm run check -w @tinkr/web [-- --message <transcript>]
// Reads the agent's own words, matches each claim to a check in checks.json, reruns saved
// checks, verifies everything against the live app, and writes
// .tinkr/results-web.json + .tinkr/handback-web.txt.
// Exit 0 even when claims FAIL (a FAIL is a normal result); 1 only on crash.

import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  claimLines, couldntCheckNote, extractClaims, loadLibrary, loadSaved, markRegressions,
  savedToClaims, truthScoreLine, unmatchedToClaims, updateSaved, writeSaved,
} from "@tinkr/claims";
import { buildHandback, truthScore, writeResults } from "@tinkr/verifier";
import { runWebChecks } from "./checkers.js";
import { readWebMessage } from "./message.js";

async function main(): Promise<void> {
  const library = await loadLibrary(fileURLToPath(new URL("../checks.json", import.meta.url)));
  const message = await readWebMessage(process.argv.slice(2), process.env);

  const { claims: said, unmatched } = extractClaims(message.text ?? "", "web", library);
  const saved = await loadSaved();
  const claims = [...said, ...unmatchedToClaims(unmatched, "web"), ...savedToClaims(saved, "web", said)];

  await mkdir(".tinkr/evidence", { recursive: true });
  const results = markRegressions(await runWebChecks(claims), claims, saved);

  await writeResults(results, claims, ".tinkr/results-web.json");
  await writeSaved(updateSaved(saved, claims, results, new Date().toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, claims);
  const handback = [buildHandback(results, claims), note].filter(Boolean).join("\n\n");
  await writeFile(".tinkr/handback-web.txt", handback + "\n", "utf-8");

  console.log("Tinkr for apps — checked the agent's own words on the live app");
  console.log(`Read from: ${message.source}\n`);
  console.log(truthScoreLine(truthScore(results)));
  const lines = claimLines(results, claims);
  console.log(lines.length ? lines.join("\n") : "Nothing to check: the agent made no claim Tinkr could read, and no checks are saved yet.");
  console.log("\nResults: .tinkr/results-web.json\n");
  console.log(handback);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
