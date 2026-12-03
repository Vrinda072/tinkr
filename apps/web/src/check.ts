// Tinkr for apps: one check run, as a function. Called by run.ts (npm run check -w @tinkr/web)
// and by the Tinkr CLI. Writes .tinkr/results-web.json, .tinkr/handback-web.txt and
// .tinkr/saved-checks.json (relative to the current folder) and returns what to print.

import { mkdir, writeFile } from "node:fs/promises";
import {
  claimLines, couldntCheckNote, extractClaims, loadSaved, markRegressions, saysDone,
  savedToClaims, truthScoreLine, unmatchedToClaims, updateSaved, writeSaved,
} from "@tinkr/claims";
import type { Library } from "@tinkr/claims";
import { buildHandback, truthScore, writeResults } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { isBrowserClaim, runWebChecks } from "./checkers.js";
import type { RunOptions } from "./checkers.js";
import { FALLBACK_PORTS, probeUrl, resolveAppUrl } from "./checkers/app-url.js";
import { collectChanged } from "./checkers/changed-hints.js";
import type { Changed } from "./checkers/changed-hints.js";
import { realDeps } from "./checkers/inspector.js";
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
  /** For tests: which address answers, which ports to try, and what the AI changed. */
  run?: RunOptions;
  changed?: () => Promise<Changed | null>;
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

/** The pages the AI changed go first in the walk. Added for this run only, never saved. */
function withChanged(claim: Claim, first: string[]): Claim {
  const check = claim.check as { type?: unknown } | null;
  if (first.length === 0 || (check?.type !== "APP_LOADS" && check?.type !== "FIND_AND_TRY")) return claim;
  return { ...claim, check: { ...check, first } };
}

/** "Pages your AI changed still load": Tinkr's own check, run when the AI says it is done and app files changed. */
function changedPagesClaim(changed: Changed): Claim {
  return {
    id: "web-changed-pages", app: "web", source: "tinkr", plain: "Pages your AI changed still load",
    check: { type: "CHANGED_PAGES", pages: changed.pages.slice(0, 12), words: changed.words },
  };
}

export async function runWebCheck(input: WebCheckInput): Promise<WebCheckOutput> {
  const text = input.text ?? "";
  const { claims: said, unmatched } = extractClaims(text, "web", input.library);
  const saved = await loadSaved();

  // Is the app answering right now? Saved checks and Tinkr's own check run only if it is, and stay silent if not.
  let up: boolean | null = null;
  const appAnswers = async (): Promise<boolean> => {
    up ??= (await resolveAppUrl(process.env.TINKR_WEB_URL ?? "http://localhost:5173", input.run?.probe ?? probeUrl, input.run?.ports ?? FALLBACK_PORTS)).url !== null;
    return up;
  };
  const rerun: Claim[] = [];
  for (const c of savedToClaims(saved, "web", said)) if (!isBrowserClaim(c) || (await appAnswers())) rerun.push(c);

  const own: Claim[] = [];
  let first: string[] = [];
  if (said.length + unmatched.length > 0 || saysDone(text)) {
    const changed = await (input.changed ?? (() => collectChanged(realDeps())))().catch(() => null);
    if (changed && changed.files.length > 0 && (changed.pages.length > 0 || changed.words.length > 0) && (await appAnswers())) {
      own.push(changedPagesClaim(changed));
      first = changed.first;
    }
  }

  const claims = [...said, ...unmatchedToClaims(unmatched, "web"), ...rerun, ...own].map((c) => withTestCommand(c, input.testCommand ?? null));
  // The companion only hears about what the AI said or what was saved, never about Tinkr's own quiet check.
  try { await input.onClaims?.(claims.filter((c) => c.source !== "tinkr")); } catch { /* a status write must never stop a check */ }

  await mkdir(".tinkr/evidence", { recursive: true });
  const raw = await runWebChecks(claims.map((c) => withChanged(c, first)), input.run);
  // Tinkr's own check says something only when a page is really broken: if it could not run, it says nothing.
  const ownIds = new Set(claims.filter((c) => c.source === "tinkr").map((c) => c.id));
  const silent = new Set(raw.filter((r) => r.verdict === "COULDNT_CHECK" && ownIds.has(r.claimId)).map((r) => r.claimId));
  const kept = claims.filter((c) => !silent.has(c.id));
  const results = markRegressions(raw.filter((r) => !silent.has(r.claimId)), kept, saved);

  await writeResults(results, kept, ".tinkr/results-web.json");
  await writeSaved(updateSaved(saved, kept, results, new Date().toISOString().slice(0, 10)));
  const note = couldntCheckNote(results, kept);
  const handback = [buildHandback(results, kept), note].filter(Boolean).join("\n\n");
  await writeFile(".tinkr/handback-web.txt", handback + "\n", "utf-8");

  const lines = claimLines(results, kept);
  const summary = [
    "Tinkr for apps — checked the agent's own words on the live app",
    `Read from: ${input.source}\n`,
    truthScoreLine(truthScore(results)),
    lines.length ? lines.join("\n") : "Nothing to check: the agent made no claim Tinkr could read, and no checks are saved yet.",
    "\nResults: .tinkr/results-web.json\n",
    handback,
  ].join("\n");
  return { claims: kept, results, handback, summary };
}
export { CHROMIUM_MISSING, chromiumInstalled } from "./checkers/grandma.js";
export { FALLBACK_PORTS, probeUrl, resolveAppUrl } from "./checkers/app-url.js";
