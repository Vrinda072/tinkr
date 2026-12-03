// Public entry point for @tinkr/verifier.
// Apps import only from this module; never deep paths.

export type {
  App,
  Claim,
  ClaimSource,
  EvidenceItem,
  ClueSource,
  TamperChange,
  Observation,
  Verdict,
  Result,
  CheckContext,
  Checker,
} from "./types.js";

export { ClaimSchema, EvidenceItemSchema, ObservationSchema } from "./schemas.js";
export type { ClaimInput, ObservationInput } from "./schemas.js";

export { judge } from "./judge.js";
export type { Judgement } from "./judge.js";

export { verify } from "./verify.js";
export type { VerifyOptions } from "./verify.js";

export { writeResults, readResults, toEntries } from "./results.js";
export { claimKey, entriesToResults, mergeEntries } from "./merge.js";
export type { ResultEntry, ResultsFile } from "./results.js";

export { buildHandback, MAX_CLUES } from "./handback.js";

export { coverageText, truthScore, truthScoreText } from "./truth-score.js";
export type { TruthScore } from "./truth-score.js";

export { tamperSummary } from "./tamper-summary.js";
