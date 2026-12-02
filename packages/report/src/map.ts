// Maps verifier results to the rows the report template draws. Pure.

import { buildHandback } from "@tinkr/verifier";
import type { EvidenceItem, ResultEntry } from "@tinkr/verifier";

export type VerdictKey = "T" | "F" | "M" | "C";
export type StepKind = "ok" | "bad" | "cc" | "log";

export interface ReportClaim {
  n: number;
  id: string;
  v: VerdictKey;
  who: "grandma";
  name: string;
  note: string;
  said: string;
  steps: [StepKind, string][];
  shot: { src: string; alt: string } | null;
  panel: { label: string; value: string; bad?: boolean }[] | null;
  sent: string | null;
}

const VERDICT: Record<ResultEntry["verdict"], VerdictKey> = { PASS: "T", FAIL: "F", MISLEADING: "M", COULDNT_CHECK: "C" };

/** Screenshot paths are repo-relative (.tinkr/...); the report lives in .tinkr/. */
export function relativeToReport(path: string): string {
  return path.startsWith(".tinkr/") ? path.slice(".tinkr/".length) : path;
}

function stepRows(e: ResultEntry, v: VerdictKey): [StepKind, string][] {
  const rows: [StepKind, string][] = [];
  const steps = e.evidence
    .filter((i): i is Extract<EvidenceItem, { kind: "step" }> => i.kind === "step")
    .sort((a, b) => a.index - b.index);
  for (const s of steps) rows.push([s.status === "ok" ? "ok" : "bad", s.description]);
  for (const i of e.evidence) {
    if (i.kind === "value") {
      const same = i.expected === i.actual;
      rows.push([same ? "ok" : "bad", `${i.label}: expected ${i.expected}, saved ${i.actual}`]);
    }
  }
  // Clues sit directly under the first failed row, in the existing muted "log" style.
  const clues = e.evidence.filter((i): i is Extract<EvidenceItem, { kind: "clue" }> => i.kind === "clue").slice(0, 5);
  if (clues.length > 0 && (v === "F" || v === "M")) {
    const failed = rows.findIndex(([k]) => k === "bad");
    rows.splice(failed < 0 ? rows.length : failed + 1, 0, ...clues.map((c): [StepKind, string] => ["log", `Noticed: ${c.text}`]));
  }
  for (const i of e.evidence) if (i.kind === "tamper") rows.push(["bad", `${i.file}: ${i.change} (${i.detail})`]);
  for (const i of e.evidence) if (i.kind === "log") rows.push(["log", i.text]);
  if (rows.length === 0) rows.push([v === "C" ? "cc" : v === "F" || v === "M" ? "bad" : "ok", e.reason]);
  else if (v === "C") rows.push(["cc", e.reason]);
  return rows;
}

function shotFor(e: ResultEntry, v: VerdictKey): ReportClaim["shot"] {
  if (e.app !== "web") return null;
  const shot = e.evidence.find((i) => i.kind === "screenshot");
  if (!shot || shot.kind !== "screenshot") return null;
  const failed = e.evidence.find((i) => i.kind === "step" && i.status === "failed");
  const alt = failed && failed.kind === "step"
    ? `The page after the check stopped at step ${failed.index + 1}: ${failed.description}`
    : v === "T" ? "The page at the end of the check" : "The page when the check ended";
  return { src: relativeToReport(shot.path), alt };
}

function panelFor(e: ResultEntry): ReportClaim["panel"] {
  if (e.app !== "bot") return null;
  const values = e.evidence.filter((i): i is Extract<EvidenceItem, { kind: "value" }> => i.kind === "value");
  if (values.length === 0) return null;
  return [
    { label: "The assistant said", value: e.plain },
    ...values.map((i) => ({ label: `Saved ${i.label}`, value: i.actual, bad: i.actual !== i.expected })),
  ];
}

export function mapEntry(e: ResultEntry, n: number): ReportClaim {
  const v = VERDICT[e.verdict];
  return {
    n,
    id: e.claimId,
    v,
    who: "grandma", // no Trickster sprite in the approved mockup
    name: e.plain || e.claimId,
    note: e.source === "saved" ? `Saved check. ${e.reason}` : e.reason,
    said: e.plain || e.claimId,
    steps: stepRows(e, v),
    shot: shotFor(e, v),
    panel: panelFor(e),
    sent: v === "F" || v === "M"
      ? buildHandback(
          [{ claimId: e.claimId, verdict: e.verdict, reason: e.reason, failedStep: e.failedStep, evidence: e.evidence }],
          [{ id: e.claimId, app: e.app, plain: e.plain, check: null }],
        )
      : null,
  };
}
