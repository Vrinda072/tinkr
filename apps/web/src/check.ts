// Tinkr for apps: one check run, as a function. Called by run.ts (npm run check -w @tinkr/web)
// and by the Tinkr CLI. Writes .tinkr/results-web.json, .tinkr/handback-web.txt and
// .tinkr/saved-checks.json (relative to the current folder) and returns what to print.

import { mkdir, writeFile } from "node:fs/promises";
import {
  claimLines, couldntCheckNote, extractClaims, loadSaved, markRegressions,
  savedToClaims, truthScoreLine, unmatchedToClaims, updateSaved, writeSaved,
} from "@tinkr/claims";
import type { Library } from "@tinkr/claims";
import { buildHandback, truthScore, writeResults } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { runWebChecks } from "./checkers.js";
export { builtinLibrary, withBuiltins } from "./builtins.js";
export { NOT_RUNNING } from "./checkers/app-url.js";

export interface WebCheckInput {
  library: Library;
  /** The agent's words, or null when there is no message (only saved checks run). */
  text: string | null;
  /** Plain words for the output: where the text came from. */
  source: string;
  /** From tinkr/config.json. Used by the built-in "tests pass" check; when null, one is detected. */
  testCommand?: string | null;
  /** Called with the claims after they are built and before any is verified. Errors are ignored. */
  onClaims?: (claims: Claim[]) => void | Promise<void>;
}

export interface WebCheckOutput {
  claims: Claim[];
  results: Result[];
  handback: string;
  /** Everything run.ts prints. */
  summary: string;
}

/** The built-in tests check says command "auto"; the project's own command replaces it when there is one. */
function withTestCommand(claim: Claim, testCommand: string | null): Claim {
  const check = claim.check as { type?: unknown; command?: unknown } | null;
  if (testCommand === null || check?.type !== "TESTS" || check.command !== "auto") return claim;
  return { ...claim, check: { ...check, command: testCommand } };
}

export async function runWebCheck(input: WebCheckInput): Promise<WebCheckOutput> {
  const { claims: said, unmatched } = extractClaims(input.text ?? "", "web", input.library);
  const saved = await loadSaved();
  const claims = [...said, ...unmatchedToClaims(unmatched, "web"), ...savedToClaims(saved, "web", said)]
    .map((c) => withTestCommand(c, input.testCommand ?? null));

  try { await input.onClaims?.(claims); } catch { /* a status write must never stop a check */ }

  await mkdir(".tinkr/evidence", { recursive: true });
  const results = markRegressions(await runWebChecks(claims), claims, saved);

  await writeResults(results, claims, ".tinkr/results-web.json");
  await writeSaved(updateSaved(saved, claims, results, new Date().toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, claims);
  const handback = [buildHandback(results, claims), note].filter(Boolean).join("\n\n");
  await writeFile(".tinkr/handback-web.txt", handback + "\n", "utf-8");

  const lines = claimLines(results, claims);
  const summary = [
    "Tinkr for apps — checked the agent's own words on the live app",
    `Read from: ${input.source}\n`,
    truthScoreLine(truthScore(results)),
    lines.length ? lines.join("\n") : "Nothing to check: the agent made no claim Tinkr could read, and no checks are saved yet.",
    "\nResults: .tinkr/results-web.json\n",
    handback,
  ].join("\n");
  return { claims, results, handback, summary };
}
export { CHROMIUM_MISSING } from "./checkers/grandma.js";
