// The engine: run every check once (web, and the bot when its state exists), write the report and the
// handback, and say which problems there are. Used by `tinkr check` and `tinkr hook`.
// Paths are relative to the current folder, which the caller sets to the project folder.

import { existsSync } from "node:fs";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { claimLines, couldntCheckNote, extractClaims, loadLibrary, loadSaved, parseLibrary, savedToClaims, truthScoreLine } from "@tinkr/claims";
import type { Library } from "@tinkr/claims";
import { recordChecking, recordDone, recordHistory, writeReport } from "@tinkr/report";
import { buildHandback, entriesToResults, mergeEntries, readResults, toEntries, truthScore } from "@tinkr/verifier";
import type { Claim, Result } from "@tinkr/verifier";
import { findBotLog, runBotCheck } from "@tinkr/bot";
import botChecks from "../../../apps/bot/checks.json";
import { CHROMIUM_MISSING, runWebCheck, withBuiltins } from "@tinkr/web";
import { LOG_SEEN, readBotFolder, readLastSignature, readLogChange, shouldRunBot, writeLastSignature } from "./bot-gate.js";
import type { Config } from "./config.js";
import type { Problem } from "./guard.js";

export const REPORT_PATH = ".tinkr/report.html";
export const HANDBACK_PATH = ".tinkr/handback.txt";
export const LIBRARY_PATH = "tinkr/checks.json";

export interface EngineInput {
  config: Config;
  /** Overrides config.appUrl for this run. */
  appUrl?: string;
  /** The agent's words, or null for none. */
  text: string | null;
  /** Plain words: where the text came from. */
  source: string;
  /** True for hooks: the report says the AI is fixing the problems. Default false. */
  fixing?: boolean;
  /** Hooks: return null instead of running when there is no message and no saved check. */
  skipWhenNothing?: boolean;
}

export interface RunSummary {
  claims: Claim[];
  results: Result[];
  problems: Problem[];
  /** The text sent to the agent: "Tinkr found N problems." and the details. */
  handback: string;
  /** Lines for `tinkr check` to print. */
  lines: string[];
  chromiumMissing: boolean;
  reportWritten: boolean;
  /** For the "all" alert mode: how many claims were checked when every one of them was true, else 0.
   *  Tinkr's own quiet checks are not counted: a turn with nothing to say never makes an alert. */
  allClear: number;
}

/** One handback for the merged claims: the header, the score with its coverage, then every problem once, then what couldn't be checked. */
export function mergedHandback(results: Result[], claims: Claim[]): string {
  const [header = "", ...rest] = buildHandback(results, claims).split("\n");
  const note = couldntCheckNote(results, claims);
  const score = results.length > 0 ? truthScoreLine(truthScore(results)) : null;
  return [[header, ...(score ? [score] : []), ...rest].join("\n"), note].filter(Boolean).join("\n\n");
}

export async function runChecks(input: EngineInput): Promise<RunSummary | null> {
  const hasText = input.text !== null && input.text.trim() !== "";
  const saved = await loadSaved();
  // The bot runs only when somebody is working on one here: its folder changed, or the message is about the bot.
  const botLibrary = parseLibrary(botChecks);
  const folder = await readBotFolder();
  const botLog = await findBotLog(process.cwd(), input.config.bot?.log).catch(() => null);
  const logs = await readLogChange(botLog?.files ?? []);
  const botRuns = shouldRunBot({
    ...folder,
    logChanged: logs.changed,
    lastSignature: await readLastSignature(),
    messageHasBotClaim: hasText && extractClaims(input.text!, "bot", botLibrary).claims.length > 0,
  });
  if (input.skipWhenNothing && !hasText && savedToClaims(saved, "web", []).length === 0 && !(botRuns && savedToClaims(saved, "bot", []).length > 0)) {
    if (folder.folderExists) await writeLastSignature(folder.signature);
    return null;
  }

  await mkdir(".tinkr/evidence", { recursive: true });
  for (const f of ["results-web.json", "results-bot.json", "handback-web.txt", "handback-bot.txt"]) {
    await rm(path.join(".tinkr", f), { force: true });
  }

  process.env.TINKR_WEB_URL = input.appUrl ?? input.config.appUrl;

  let library: Library;
  try {
    library = existsSync(LIBRARY_PATH) ? await loadLibrary(LIBRARY_PATH) : [];
  } catch (e) {
    throw new Error(`${LIBRARY_PATH} has a problem: ${(e as Error).message}`);
  }

  // The project's own checks are matched first; built-ins only take what nothing else matched.
  library = withBuiltins(library, input.config.builtins);

  const webClaims: Claim[] = [];
  const webResults: Result[] = [];
  const botClaims: Claim[] = [];
  const botResults: Result[] = [];

  // The companion reads these. A failing status write never touches the check (recordChecking never throws).
  const web = await runWebCheck({
    library, text: hasText ? input.text : null, source: input.source, testCommand: input.config.testCommand,
    onClaims: (said) => { if (said.length > 0) void recordChecking(said); },
  });
  webClaims.push(...web.claims);
  webResults.push(...web.results);

  if (folder.folderExists) await writeLastSignature(folder.signature);
  if (logs.signature) await writeLastSignature(logs.signature, LOG_SEEN);
  if (botRuns) {
    const bot = await runBotCheck(botLibrary, (said) => void recordChecking([...web.claims, ...said]), hasText ? input.text : null, { log: input.config.bot?.log });
    botClaims.push(...bot.claims);
    botResults.push(...bot.results);
  }

  // One result per claim: the same sentence checked by both apps is merged before anything is counted or said.
  const { claims, results } = entriesToResults(mergeEntries([...toEntries(webResults, webClaims), ...toEntries(botResults, botClaims)]));

  const byId = new Map(claims.map((c) => [c.id, c]));
  const problems: Problem[] = results
    .filter((r): r is Result & { verdict: "FAIL" | "MISLEADING" } => r.verdict === "FAIL" || r.verdict === "MISLEADING")
    .map((r) => {
      const clue = r.evidence.find((e) => e.kind === "clue");
      const own = byId.get(r.claimId)?.source === "tinkr";
      return {
        claimId: r.claimId, verdict: r.verdict,
        // Tinkr's own check has no AI sentence to quote: it says what it saw instead.
        quote: own ? r.reason : byId.get(r.claimId)?.plain ?? r.claimId,
        ...(own ? { own: true } : {}),
        ...(clue?.kind === "clue" ? { clue: clue.text } : {}),
      };
    });

  const handback = mergedHandback(results, claims);
  await writeFile(HANDBACK_PATH, handback + "\n", "utf-8");

  let reportWritten = false;
  let files: Awaited<ReturnType<typeof readResults>>[] = [];
  try {
    const names = (await readdir(".tinkr")).filter((n) => /^results-.+\.json$/.test(n)).sort();
    files = await Promise.all(names.map((n) => readResults(path.join(".tinkr", n))));
    await recordHistory(files);
    const url = input.appUrl ?? input.config.appUrl;
    await writeReport(files, { project: path.basename(process.cwd()), appUrl: url.replace(/^https?:\/\//, ""), fixing: input.fixing }, ".tinkr");
    reportWritten = true;
  } catch {
    // The report is a bonus; the verdicts are already in the handback.
  }

  await recordDone(files, { fixing: input.fixing });

  const chromiumMissing = results.some((r) => r.reason.includes(CHROMIUM_MISSING));
  const lines = claimLines(results, claims);
  const theirs = results.filter((r) => byId.get(r.claimId)?.source !== "tinkr");
  const allClear = theirs.length > 0 && theirs.every((r) => r.verdict === "PASS") ? theirs.length : 0;
  return {
    claims, results, problems, handback, chromiumMissing, reportWritten, allClear,
    lines: [
      truthScoreLine(truthScore(results)),
      ...(lines.length ? lines : ["Nothing to check: no claim Tinkr could read, and no checks are saved yet."]),
    ],
  };
}
