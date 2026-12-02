// Tinkr for bots — runner. Called by scripts/tinkr.mjs and the Kiro hook:
//   npm run check -w @tinkr/bot
// Reads the bot's own reply (.tinkr/bot-state/last-reply.txt), matches each claim to a check
// in checks.json, reruns saved checks, checks the bot's real state, and writes
// .tinkr/results-bot.json + .tinkr/handback-bot.txt.
// Exit 0 even when claims FAIL (a FAIL is a normal result); 1 only on crash.
// The work is in check.ts, which the Tinkr CLI (packages/cli) calls too.

import { fileURLToPath } from "node:url";
import { loadLibrary } from "@tinkr/claims";
import { recordChecking } from "@tinkr/report";
import { runBotCheck } from "./check.js";

async function main(): Promise<void> {
  const library = await loadLibrary(fileURLToPath(new URL("../checks.json", import.meta.url)));
  console.log((await runBotCheck(library, (claims) => void recordChecking(claims))).summary);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
