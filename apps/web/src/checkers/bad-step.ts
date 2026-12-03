// A plain sentence for a check in tinkr/checks.json that Tinkr can't read: which check, which step, what is wrong.
// Pure. The list of steps Tinkr knows is the one the checker's schema accepts.

import type { ZodIssue } from "zod";

export const KNOWN_STEPS = ["goto", "fill", "click", "type", "press", "reload", "expect_text"] as const;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** The id the person wrote in checks.json: claim ids are "web-<id>" (and "-2" for a repeat). */
export const checkName = (claimId: string): string => claimId.replace(/^(?:web|bot)-/, "");

export function badCheckSentence(claimId: string, check: unknown, issues: readonly ZodIssue[]): string {
  const where = `tinkr/checks.json, check "${checkName(claimId)}"`;
  const steps = isObject(check) && Array.isArray(check.steps) ? check.steps : null;
  if (steps === null || steps.length === 0) return `${where}: it needs a "steps" list with at least one step.`;

  const issue = issues.find((i) => i.path[0] === "steps" && typeof i.path[1] === "number");
  if (!issue) return `${where}: it isn't a check Tinkr can read. A check has "type": "FEATURE" and a "steps" list.`;
  const index = issue.path[1] as number;
  const at = `${where}, step ${index + 1}`;
  const step = steps[index];
  const known = KNOWN_STEPS.join(", ");
  if (!isObject(step) || typeof step.do !== "string") return `${at}: it needs a "do" saying what to do. Use one of: ${known}.`;
  if (!(KNOWN_STEPS as readonly string[]).includes(step.do)) return `${at}: "${step.do}" isn't a step Tinkr knows. Use one of: ${known}.`;

  const field = issue.path[2];
  if (typeof field === "string") {
    const missing = !(field in step);
    return `${at}: "${step.do}" ${missing ? `needs "${field}"` : `has a "${field}" Tinkr can't use`}${issue.message ? ` (${issue.message.toLowerCase().replace(/\.$/, "")})` : ""}.`;
  }
  return `${at}: "${step.do}" isn't written the way Tinkr reads it.`;
}
