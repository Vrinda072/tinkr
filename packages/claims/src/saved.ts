// Saved checks: every claim that PASSED is kept in .tinkr/saved-checks.json and rerun on later turns, but only
// while it is recent (14 days) and its last result was a PASS, so a new failure is a real regression in current
// work. A check whose last result was FAIL or COULDNT_CHECK (or a checker error) is kept but not rerun until
// the AI says it again and it passes. A PASS refreshes its date.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { App, Claim, Result } from "@tinkr/verifier";

export const SAVED_PATH = ".tinkr/saved-checks.json";
/** Saved checks older than this many days are dropped. */
export const SAVED_MAX_DAYS = 14;

const SavedCheckSchema = z.object({
  id: z.string().min(1),
  app: z.enum(["web", "bot"]),
  /** The sentence that passed, exactly as the agent wrote it. */
  quote: z.string().min(1),
  check: z.unknown(),
  /** Date (YYYY-MM-DD) of the last PASS. */
  passedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** The result the last time it ran. Files from before this field only held passes. */
  last: z.enum(["PASS", "FAIL", "COULDNT_CHECK"]).default("PASS"),
});
const SavedFileSchema = z.object({ schema: z.literal("tinkr-saved/1"), checks: z.array(SavedCheckSchema) });

export type SavedCheck = z.infer<typeof SavedCheckSchema>;
export interface SavedFile { schema: "tinkr-saved/1"; checks: SavedCheck[] }

export const emptySaved = (): SavedFile => ({ schema: "tinkr-saved/1", checks: [] });

/** A missing or unreadable file is an empty suite. */
export async function loadSaved(file: string = SAVED_PATH): Promise<SavedFile> {
  try {
    return SavedFileSchema.parse(JSON.parse(await readFile(file, "utf-8"))) as SavedFile;
  } catch {
    return emptySaved();
  }
}

export async function writeSaved(saved: SavedFile, file: string = SAVED_PATH): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(saved, null, 2) + "\n", "utf-8");
}

const todayString = (): string => new Date().toISOString().slice(0, 10);

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** True when the check passed within the last SAVED_MAX_DAYS days. */
export const isRecent = (s: Pick<SavedCheck, "passedAt">, today: string): boolean => daysBetween(s.passedAt, today) <= SAVED_MAX_DAYS;

/** Saved claims for `app` worth rerunning now: recent, and last result a PASS. The agent's own claims win. */
export function savedToClaims(saved: SavedFile, app: App, mentioned: readonly Claim[], today: string = todayString()): Claim[] {
  const skip = new Set(mentioned.map((c) => c.id));
  return saved.checks
    .filter((s) => s.app === app && !skip.has(s.id) && s.last === "PASS" && isRecent(s, today))
    .map((s) => ({ id: s.id, app: s.app, plain: s.quote, check: s.check, source: "saved" as const }));
}

/**
 * Add or refresh a saved check for every PASS; record FAIL or COULDNT_CHECK on a check already saved (so it is
 * not rerun); drop checks older than SAVED_MAX_DAYS. Checks tinkr ran by itself are never saved.
 */
export function updateSaved(saved: SavedFile, claims: readonly Claim[], results: readonly Result[], today: string): SavedFile {
  const byId = new Map(saved.checks.map((s) => [s.id, s]));
  const claimById = new Map(claims.map((c) => [c.id, c]));
  for (const r of results) {
    const claim = claimById.get(r.claimId);
    if (!claim || claim.source === "tinkr" || (claim.check as { type?: unknown } | null)?.type === "NO_CHECK") continue;
    if (r.verdict === "PASS") {
      byId.set(claim.id, { id: claim.id, app: claim.app, quote: claim.plain, check: claim.check, passedAt: today, last: "PASS" });
      continue;
    }
    const old = byId.get(claim.id);
    if (old) byId.set(claim.id, { ...old, last: r.verdict === "COULDNT_CHECK" ? "COULDNT_CHECK" : "FAIL" });
  }
  return { schema: "tinkr-saved/1", checks: [...byId.values()].filter((s) => isRecent(s, today)) };
}

/** A saved claim that now FAILs says so, with the date it last worked. */
export function markRegressions(results: Result[], claims: readonly Claim[], saved: SavedFile): Result[] {
  const savedIds = new Map(saved.checks.map((s) => [s.id, s]));
  const fromSaved = new Set(claims.filter((c) => c.source === "saved").map((c) => c.id));
  return results.map((r) => {
    const s = savedIds.get(r.claimId);
    if (r.verdict !== "FAIL" || !s || !fromSaved.has(r.claimId)) return r;
    return { ...r, reason: `This used to work (checked ${s.passedAt}) and now fails: ${r.reason}` };
  });
}
