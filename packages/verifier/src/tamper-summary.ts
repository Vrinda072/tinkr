// tamperSummary: one plain sentence tail for a MISLEADING reason, e.g.
// "1 test was skipped and 1 assertion was weakened". Pure.

import type { EvidenceItem, TamperChange } from "./types.js";

type Tamper = Extract<EvidenceItem, { kind: "tamper" }>;

const PHRASE: Record<TamperChange, (n: number) => string> = {
  "test skipped": (n) => (n === 1 ? "1 test was skipped" : `${n} tests were skipped`),
  "assertion weakened": (n) => (n === 1 ? "1 assertion was weakened" : `${n} assertions were weakened`),
  "assertions removed": (n) => (n === 1 ? "assertions were removed from 1 file" : `assertions were removed from ${n} files`),
  "test deleted": (n) => (n === 1 ? "1 test was deleted" : `${n} tests were deleted`),
  "test file deleted": (n) => (n === 1 ? "1 test file was deleted" : `${n} test files were deleted`),
};

const ORDER = Object.keys(PHRASE) as TamperChange[];

export function tamperSummary(items: readonly Tamper[]): string {
  const parts = ORDER
    .map((change) => [change, items.filter((i) => i.change === change).length] as const)
    .filter(([, n]) => n > 0)
    .map(([change, n]) => PHRASE[change](n));
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0]!;
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}
