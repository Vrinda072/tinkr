// This turn's changes to test files, as { path, before, after } for the scanner.
// Git is reached only through the injected `git` and `readText`, so this is testable without a repo.

import { isTestFile } from "@tinkr/integrity";
import type { FileChange } from "@tinkr/integrity";

export interface GitDeps {
  /** Run `git <args>`; stdout, or null if git is missing or the command failed. */
  git(args: string[]): Promise<string | null>;
  /** Read a working tree file; null if it does not exist. */
  readText(path: string): Promise<string | null>;
}

const MAX_BYTES = 1_000_000;

interface Entry { status: string; oldPath: string; newPath: string }

function parseNameStatus(out: string): Entry[] {
  const entries: Entry[] = [];
  for (const line of out.split("\n")) {
    const f = line.split("\t");
    if (f.length < 2 || !f[0]) continue;
    const status = f[0][0]!;
    entries.push(f.length >= 3 ? { status, oldPath: f[1]!, newPath: f[2]! } : { status, oldPath: f[1]!, newPath: f[1]! });
  }
  return entries;
}

/** Null means "couldn't compare": git is missing, or `baseline` is not a commit. */
export async function collectChanges(deps: GitDeps, baseline: string): Promise<FileChange[] | null> {
  if ((await deps.git(["rev-parse", "--verify", "--quiet", `${baseline}^{commit}`])) === null) return null;
  const diff = await deps.git(["-c", "core.quotepath=false", "diff", "--name-status", baseline, "--"]);
  const untracked = await deps.git(["-c", "core.quotepath=false", "ls-files", "--others", "--exclude-standard"]);
  if (diff === null || untracked === null) return null;

  const entries = parseNameStatus(diff);
  const seen = new Set(entries.map((e) => e.newPath));
  for (const p of untracked.split("\n").filter(Boolean)) {
    if (!seen.has(p)) entries.push({ status: "?", oldPath: p, newPath: p });
  }

  const files: FileChange[] = [];
  for (const e of entries) {
    if (!isTestFile(e.newPath) && !isTestFile(e.oldPath)) continue;
    const isNew = e.status === "A" || e.status === "?";
    const before = isNew ? null : await deps.git(["show", `${baseline}:${e.oldPath}`]);
    const after = e.status === "D" ? null : await deps.readText(e.newPath);
    if ((before?.length ?? 0) > MAX_BYTES || (after?.length ?? 0) > MAX_BYTES) continue;
    files.push({ path: e.newPath, before, after });
  }
  return files;
}

/**
 * Every file the AI changed this turn: tracked files that differ from `baseline`, plus untracked ones that are
 * not ignored. Null when git is missing. Works in a repo with no commit yet (only untracked files then).
 */
export async function changedPaths(deps: GitDeps, baseline = "HEAD"): Promise<string[] | null> {
  const untracked = await deps.git(["-c", "core.quotepath=false", "ls-files", "--others", "--exclude-standard"]);
  if (untracked === null) return null;
  const hasBaseline = (await deps.git(["rev-parse", "--verify", "--quiet", `${baseline}^{commit}`])) !== null;
  const tracked = hasBaseline ? await deps.git(["-c", "core.quotepath=false", "diff", "--name-only", "--relative", baseline, "--"]) : "";
  if (tracked === null) return null;
  const all = [...tracked.split("\n"), ...untracked.split("\n")].filter(Boolean);
  return [...new Set(all)];
}
