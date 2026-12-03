// results.ts — write and read results.json (R5.1, R5.2)
// Each entry enriches a Result with the claim's `plain` text and `app`
// field so report pages need only this file.

import { promises as fs } from "node:fs";
import { z } from "zod";
import { EvidenceItemSchema } from "./schemas.js";
import type { App, Claim, Result } from "./types.js";

// --- Zod schema for the file format ---

const ResultEntrySchema = z.object({
  claimId: z.string(),
  plain: z.string(),
  app: z.enum(["web", "bot"]),
  source: z.enum(["agent", "saved", "tinkr"]).default("agent"),
  verdict: z.enum(["PASS", "FAIL", "MISLEADING", "COULDNT_CHECK"]),
  reason: z.string(),
  failedStep: z.number().int().nonnegative().optional(),
  evidence: z.array(EvidenceItemSchema),
  /** Optional, so older results files still parse. */
  checker: z.string().optional(),
  stepCount: z.number().int().nonnegative().optional(),
});

const ResultsFileSchema = z.object({
  schema: z.literal("tinkr-results/1"),
  generatedAt: z.string().datetime(),
  results: z.array(ResultEntrySchema),
});

export type ResultEntry = z.output<typeof ResultEntrySchema>;
export type ResultsFile = z.output<typeof ResultsFileSchema>;

// --- Writer ---

/** How many steps a step-based check plans. The check stays opaque; only a `steps` array is counted. */
function stepCountOf(check: unknown): { stepCount?: number } {
  const steps = (check as { steps?: unknown } | null | undefined)?.steps;
  return Array.isArray(steps) ? { stepCount: steps.length } : {};
}

/** Results plus the claim text, app and source of each: what results.json holds and what reports read. */
export function toEntries(results: readonly Result[], claims: readonly Claim[]): ResultEntry[] {
  const claimMap = new Map<string, Claim>(claims.map((c) => [c.id, c]));
  return results.map((r) => {
    const claim = claimMap.get(r.claimId);
    return {
      claimId: r.claimId,
      plain: claim?.plain ?? "",
      app: (claim?.app ?? "web") as App,
      source: claim?.source ?? "agent",
      verdict: r.verdict,
      reason: r.reason,
      ...(r.failedStep !== undefined ? { failedStep: r.failedStep } : {}),
      evidence: r.evidence,
      ...(r.checker !== undefined ? { checker: r.checker } : {}),
      ...stepCountOf(claim?.check),
    };
  });
}

export async function writeResults(
  results: Result[],
  claims: Claim[],
  path: string,
  now?: Date,
): Promise<void> {
  const generatedAt = (now ?? new Date()).toISOString();
  const enriched = toEntries(results, claims);

  const file = {
    schema: "tinkr-results/1" as const,
    generatedAt,
    results: enriched,
  };

  // Validate before writing so the file is always well-formed.
  ResultsFileSchema.parse(file);

  await fs.writeFile(path, JSON.stringify(file, null, 2), "utf-8");
}

// --- Reader ---

export async function readResults(path: string): Promise<ResultsFile> {
  const raw = await fs.readFile(path, "utf-8");
  const json: unknown = JSON.parse(raw);
  return ResultsFileSchema.parse(json);
}
