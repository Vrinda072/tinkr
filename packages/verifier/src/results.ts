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
  source: z.enum(["agent", "saved"]).default("agent"),
  verdict: z.enum(["PASS", "FAIL", "MISLEADING", "COULDNT_CHECK"]),
  reason: z.string(),
  failedStep: z.number().int().nonnegative().optional(),
  evidence: z.array(EvidenceItemSchema),
});

const ResultsFileSchema = z.object({
  schema: z.literal("tinkr-results/1"),
  generatedAt: z.string().datetime(),
  results: z.array(ResultEntrySchema),
});

export type ResultEntry = z.output<typeof ResultEntrySchema>;
export type ResultsFile = z.output<typeof ResultsFileSchema>;

// --- Writer ---

export async function writeResults(
  results: Result[],
  claims: Claim[],
  path: string,
  now?: Date,
): Promise<void> {
  const claimMap = new Map<string, Claim>(claims.map((c) => [c.id, c]));
  const generatedAt = (now ?? new Date()).toISOString();

  const enriched: ResultEntry[] = results.map((r) => {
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
    };
  });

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
