// Tinkr for apps — runner. Called by scripts/tinkr.mjs and the Kiro hook:
//   npm run check -w @tinkr/web [-- --message <transcript>]
// Reads the agent's own words, matches each claim to a check in checks.json, reruns saved
// checks, verifies everything against the live app, and writes
// .tinkr/results-web.json + .tinkr/handback-web.txt.
// Exit 0 even when claims FAIL (a FAIL is a normal result); 1 only on crash.
// The work is in check.ts, which the Tinkr CLI (packages/cli) calls too.

import { fileURLToPath } from "node:url";
import { loadLibrary } from "@tinkr/claims";
import { recordChecking } from "@tinkr/report";
import { runWebCheck } from "./check.js";
import { readWebMessage } from "./message.js";

async function main(): Promise<void> {
  const library = await loadLibrary(fileURLToPath(new URL("../checks.json", import.meta.url)));
  const message = await readWebMessage(process.argv.slice(2), process.env);
  const out = await runWebCheck({ library, text: message.text, source: message.source, onClaims: (claims) => void recordChecking(claims) });
  console.log(out.summary);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
