// Zod schemas for the two values that cross the verifier boundary:
// the Claim coming in and the Observation coming back from a checker.
// Anything that does not parse is turned into COULDNT_CHECK, never a
// crash (R1.5, R3.1, R3.2).

import { z } from "zod";

export const ClaimSchema = z.object({
  id: z.string().min(1),
  app: z.enum(["web", "bot"]),
  plain: z.string().min(1),
  check: z.unknown(),
  source: z.enum(["agent", "saved", "tinkr"]).optional(),
});

export const EvidenceItemSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("screenshot"), path: z.string().min(1) }),
  z.object({
    kind: z.literal("step"),
    index: z.number().int().nonnegative(),
    description: z.string(),
    status: z.enum(["ok", "failed"]),
  }),
  z.object({
    kind: z.literal("value"),
    label: z.string(),
    expected: z.string(),
    actual: z.string(),
  }),
  z.object({ kind: z.literal("log"), text: z.string() }),
  z.object({
    kind: z.literal("tamper"),
    file: z.string(),
    change: z.enum(["test skipped", "assertion weakened", "assertions removed", "test deleted", "test file deleted"]),
    detail: z.string(),
  }),
  z.object({
    kind: z.literal("clue"),
    source: z.enum(["console", "network", "storage", "page"]),
    text: z.string().min(1),
  }),
]);

export const ObservationSchema = z.object({
  claimId: z.string(),
  ok: z.boolean(),
  items: z.array(EvidenceItemSchema),
  plainReason: z.string().min(1).optional(),
});

export type ClaimInput = z.input<typeof ClaimSchema>;
export type ObservationInput = z.input<typeof ObservationSchema>;
