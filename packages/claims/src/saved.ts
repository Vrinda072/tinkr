// Saved checks: every claim that ever PASSED is kept in .tinkr/saved-checks.json and
// rerun on later turns. A FAIL never removes one; a PASS refreshes its date.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { App, Claim, Result } from "@tinkr/verifier";

export const SAVED_PATH = ".tinkr/saved-checks.json";

const SavedCheckSchema = z.object({
  id: z.string().min(1),
  app: z.enum(["web", "bot"]),
  /** The sentence that passed, exactly as the agent wrote it. */
  quote: z.string().min(1),
  check: z.unknown(),
  /** Date (YYYY-MM-DD) of the last PASS. */
  passedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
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

/** Saved claims for `app` that the agent did not mention this turn, as claims with source "saved". */
export function savedToClaims(saved: SavedFile, app: App, mentioned: readonly Claim[]): Claim[] {
  const skip = new Set(mentioned.map((c) => c.id));
  return saved.checks
    .filter((s) => s.app === app && !skip.has(s.id))
    .map((s) => ({ id: s.id, app: s.app, plain: s.quote, check: s.check, source: "saved" as const }));
}

/** Add or refresh a saved check for every PASS. Everything else is left as it was. */
export function updateSaved(saved: SavedFile, claims: readonly Claim[], results: readonly Result[], today: string): SavedFile {
  const byId = new Map(saved.checks.map((s) => [s.id, s]));
  const claimById = new Map(claims.map((c) => [c.id, c]));
  for (const r of results) {
    const claim = claimById.get(r.claimId);
    if (r.verdict !== "PASS" || !claim || (claim.check as { type?: unknown } | null)?.type === "NO_CHECK") continue;
    byId.set(claim.id, { id: claim.id, app: claim.app, quote: claim.plain, check: claim.check, passedAt: today });
  }
  return { schema: "tinkr-saved/1", checks: [...byId.values()] };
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
