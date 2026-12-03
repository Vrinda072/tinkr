// One result per claim. The same sentence can be checked by the web app and by the bot app; the person must see one
// verdict. Pure: entries in, entries out.
//   - a definite verdict (PASS, FAIL, MISLEADING) beats COULDNT_CHECK
//   - two definite verdicts: the worst wins (FAIL, then MISLEADING, then PASS) and the loser's evidence is kept as step items
//   - only COULDNT_CHECK: one entry, the one with the most useful reason
// Results Tinkr produces by itself (source "tinkr") are never merged.

import type { ResultEntry } from "./results.js";
import type { Claim, EvidenceItem, Result, Verdict } from "./types.js";

/** Sentences are the same when they are equal after lowercasing, collapsing spaces and dropping end punctuation and quotes. */
export function claimKey(plain: string): string {
  return plain.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").trim().replace(/^["'\s]+|["'.!?\s]+$/g, "");
}

const BADNESS: Record<Verdict, number> = { FAIL: 3, MISLEADING: 2, PASS: 1, COULDNT_CHECK: 0 };
const APP_ORDER: Record<string, number> = { web: 0, bot: 1 };
const LABEL: Record<string, string> = { web: "Your app", bot: "Your assistant's log" };
const SAID: Record<Verdict, string> = { FAIL: "it didn't check out", MISLEADING: "it was misleading", PASS: "it checked out", COULDNT_CHECK: "it couldn't check" };

type Step = Extract<EvidenceItem, { kind: "step" }>;

const byApp = (a: ResultEntry, b: ResultEntry): number => (APP_ORDER[a.app] ?? 9) - (APP_ORDER[b.app] ?? 9);

/** Higher is more useful: a checker's own words and evidence beat "no check for this yet". */
const usefulness = (e: ResultEntry): number => (e.checker !== undefined ? 2 : 0) + (e.evidence.length > 0 ? 1 : 0);

function withLoser(winner: ResultEntry, loser: ResultEntry): EvidenceItem[] {
  const label = LABEL[loser.app] ?? loser.app;
  let next = winner.evidence.filter((e) => e.kind === "step").length;
  const items: EvidenceItem[] = [...winner.evidence];
  const bad = loser.verdict === "FAIL" || loser.verdict === "MISLEADING";
  const reason = loser.verdict === "PASS" ? "" : ` ${loser.reason}`;
  items.push({ kind: "step", index: next++, description: `${label} also looked: ${SAID[loser.verdict]}.${reason}`, status: bad ? "failed" : "ok" });
  const steps = loser.evidence.filter((e): e is Step => e.kind === "step").sort((a, b) => a.index - b.index);
  for (const s of steps) items.push({ kind: "step", index: next++, description: `${label}: ${s.description}`, status: s.status });
  for (const e of loser.evidence) if (e.kind !== "step") items.push(e);
  return items;
}

function mergeGroup(group: ResultEntry[]): ResultEntry {
  const sorted = [...group].sort(byApp);
  const definite = sorted.filter((e) => e.verdict !== "COULDNT_CHECK");
  const id = sorted.find((e) => e.app === "web")?.claimId ?? sorted[0]!.claimId;
  if (definite.length === 0) {
    const best = sorted.reduce((a, b) => (usefulness(b) > usefulness(a) ? b : a));
    return { ...best, claimId: id };
  }
  const winner = definite.reduce((a, b) => (BADNESS[b.verdict] > BADNESS[a.verdict] ? b : a));
  let merged: ResultEntry = { ...winner, claimId: id };
  for (const loser of definite.filter((e) => e !== winner)) merged = { ...merged, evidence: withLoser(merged, loser) };
  return merged;
}

export function mergeEntries(entries: readonly ResultEntry[]): ResultEntry[] {
  const groups = new Map<string, ResultEntry[]>();
  for (const e of entries) {
    if (e.source === "tinkr" || claimKey(e.plain) === "") continue;
    const k = claimKey(e.plain);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const done = new Set<string>();
  const out: ResultEntry[] = [];
  for (const e of entries) {
    const k = e.source === "tinkr" || claimKey(e.plain) === "" ? null : claimKey(e.plain);
    const group = k === null ? undefined : groups.get(k);
    if (!group || new Set(group.map((g) => g.app)).size < 2) { out.push(e); continue; }
    if (done.has(k!)) continue;
    done.add(k!);
    out.push(mergeGroup(group));
  }
  return out;
}

/** Merged entries back as the Result and Claim the plain-text builders (score, lines, handback) take. */
export function entriesToResults(entries: readonly ResultEntry[]): { results: Result[]; claims: Claim[] } {
  const results: Result[] = entries.map((e) => ({
    claimId: e.claimId, verdict: e.verdict, reason: e.reason,
    ...(e.failedStep !== undefined ? { failedStep: e.failedStep } : {}),
    evidence: e.evidence,
    ...(e.checker !== undefined ? { checker: e.checker } : {}),
  }));
  const claims: Claim[] = entries.map((e) => ({ id: e.claimId, app: e.app, plain: e.plain, check: null, source: e.source }));
  return { results, claims };
}
