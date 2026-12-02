// Shared by the CLI tests: fixtures, temp folders and a fake engine summary.

import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { RunSummary } from "./engine.js";
import type { Problem } from "./guard.js";

export const FIXTURES = fileURLToPath(new URL("../fixtures/hook-stdin/", import.meta.url));

export async function tmp(prefix = "tinkr-cli-"): Promise<string> {
  return mkdtemp(path.join(os.tmpdir(), prefix));
}

export async function removeDir(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true });
}

/** The fixture's text with its `cwd` set to a real folder. */
export async function fixture(name: string, cwd: string): Promise<string> {
  return (await readFile(path.join(FIXTURES, name), "utf-8")).replace("__CWD__", cwd.replace(/\\/g, "\\\\"));
}

export const REFRESH: Problem = { claimId: "web-survives-refresh", verdict: "FAIL", quote: "New tasks now survive a refresh." };
export const TESTS_WEAKENED: Problem = { claimId: "web-tests-pass", verdict: "MISLEADING", quote: "All tests pass." };

export function summary(problems: Problem[], extra: Partial<RunSummary> = {}): RunSummary {
  const handback = problems.length === 0
    ? "Tinkr found 0 problems."
    : `Tinkr found ${problems.length} problem${problems.length === 1 ? "" : "s"}.\n\n` +
      problems.map((p) => `Claim: "${p.quote}"\nWhat Tinkr observed: it failed`).join("\n\n");
  return {
    claims: [], results: [], problems, handback, lines: [], chromiumMissing: false, reportWritten: true, allClear: 0, ...extra,
  };
}
