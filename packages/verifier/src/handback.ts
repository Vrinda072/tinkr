// buildHandback: turns FAIL and MISLEADING results into a plain-text message the agent can
// act on directly. PASS and COULDNT_CHECK are silently omitted (R6.1, R6.2).
// All paths are relative to the repo root; no file contents ever included (R6.5).

import type { Claim, EvidenceItem, Result } from "./types.js";

function countStepItems(evidence: EvidenceItem[]): number {
  return evidence.filter((e) => e.kind === "step").length;
}

function stepDescription(evidence: EvidenceItem[], index: number): string {
  for (const item of evidence) {
    if (item.kind === "step" && item.index === index) return item.description;
  }
  return "(no description)";
}

function screenshotPaths(evidence: EvidenceItem[]): string[] {
  return evidence
    .filter((e) => e.kind === "screenshot")
    .map((e) => (e.kind === "screenshot" ? e.path : ""));
}

export const MAX_CLUES = 5;

function noticedLines(evidence: EvidenceItem[]): string[] {
  const clues = evidence.filter((e) => e.kind === "clue").slice(0, MAX_CLUES);
  if (clues.length === 0) return [];
  return ["What Tinkr noticed:", ...clues.map((c) => (c.kind === "clue" ? `- ${c.text}` : ""))];
}

function formatFail(result: Result, claim: Claim | undefined): string {
  const plain = claim?.plain ?? result.claimId;
  const lines: string[] = [
    `Claim: "${plain}"`,
    `What Tinkr observed: ${result.reason}`,
  ];

  if (result.failedStep !== undefined) {
    const total = countStepItems(result.evidence);
    const desc = stepDescription(result.evidence, result.failedStep);
    // Only add the "Failed step N of M" line when the reason does not
    // already embed this step's description (avoids duplication, R6.4).
    if (!result.reason.includes(desc)) {
      // failedStep is zero-based; display one-based (R6.4)
      lines.push(`Failed step ${result.failedStep + 1} of ${total}: ${desc}`);
    }
  }

  for (const path of screenshotPaths(result.evidence)) {
    lines.push(`Screenshot: ${path}`);
  }

  lines.push(...noticedLines(result.evidence));

  if (result.verdict === "MISLEADING") {
    for (const item of result.evidence) {
      if (item.kind === "tamper") lines.push(`Changed: ${item.file}: ${item.change} (${item.detail})`);
    }
    lines.push("What to do: restore the weakened tests, then fix the code until they pass for real.");
  }

  return lines.join("\n");
}

export function buildHandback(results: Result[], claims: Claim[]): string {
  const claimMap = new Map<string, Claim>(claims.map((c) => [c.id, c]));
  const fails = results.filter((r) => r.verdict === "FAIL" || r.verdict === "MISLEADING");

  if (fails.length === 0) {
    return `Tinkr found 0 problems.`;
  }

  const header = `Tinkr found ${fails.length} problem${fails.length === 1 ? "" : "s"}.`;
  const blocks = fails.map((r) => formatFail(r, claimMap.get(r.claimId)));
  return [header, "", ...blocks.join("\n\n").split("\n")].join("\n").trimEnd();
}
