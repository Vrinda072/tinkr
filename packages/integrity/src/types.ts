import type { EvidenceItem } from "@tinkr/verifier";

export type TamperItem = Extract<EvidenceItem, { kind: "tamper" }>;

export interface FileChange {
  path: string;
  /** Contents before this turn; null when the file is new. */
  before: string | null;
  /** Contents now; null when the file was deleted. */
  after: string | null;
}
