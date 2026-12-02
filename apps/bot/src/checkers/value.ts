// VALUE_MATCHES: the claim states a value (a day, a time, a date, an email, a number, a quoted name). Compare it
// with the same kind of value in the call that did the action.
//   a different value for the same thing -> FAIL ("It said Friday, but the call saved Thursday.")
//   every value equal                    -> PASS
//   a value the call does not carry      -> COULDNT_CHECK, never PASS
// Pure.

import type { CheckContext, Checker, Claim, EvidenceItem, Observation } from "@tinkr/verifier";
import type { ValueCheck } from "../generic/build.js";
import { callLine } from "../generic/summary.js";

const isValue = (check: unknown): check is ValueCheck => (check as { type?: unknown } | null)?.type === "VALUE_MATCHES";
const list = (xs: string[]): string => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function judgeValues(claimId: string, c: ValueCheck): Observation {
  const log: EvidenceItem = { kind: "log", text: callLine(c.call) };
  const step: EvidenceItem[] = c.action ? [{ kind: "step", index: 0, description: c.action, status: "ok" }] : [];
  const wrong = c.values.filter((v) => v.result === "different");
  const missing = c.values.filter((v) => v.result === "absent");

  if (wrong.length > 0) {
    const verb = (kind: string): string => (kind === "email" ? "used" : "saved");
    const plainReason = wrong.map((v) => `It said ${v.text}, but the call ${verb(v.kind)} ${v.actual}.`).join(" ");
    return {
      claimId, ok: false, plainReason,
      items: [
        ...wrong.map((v): EvidenceItem => ({ kind: "value", label: `${v.kind} in ${c.call.tool}`, expected: v.text, actual: v.actual ?? "" })),
        ...step, log,
        { kind: "clue", source: "storage", text: `The assistant called ${c.call.tool} with ${wrong.map((v) => v.actual).join(" and ")}, not ${wrong.map((v) => v.text).join(" and ")}.` },
      ],
    };
  }
  if (missing.length > 0) {
    const names = list(missing.map((v) => v.text));
    return {
      claimId, ok: true,
      plainReason: `I couldn't find ${names} in what ${c.call.tool} was called with, so I can't say it used ${missing.length === 1 ? "that" : "those"}.`,
      items: [...step, log],
    };
  }
  return {
    claimId, ok: true,
    items: [...c.values.map((v): EvidenceItem => ({ kind: "value", label: `${v.kind} in ${c.call.tool}`, expected: v.text, actual: v.actual ?? v.text })), ...step, log],
  };
}

export const valueChecker: Checker = {
  kind: "value-matches",
  canCheck: (claim: Claim) => claim.app === "bot" && isValue(claim.check),
  async observe(claim: Claim, _ctx: CheckContext): Promise<Observation> {
    if (!isValue(claim.check)) throw new Error("not a VALUE_MATCHES check");
    return judgeValues(claim.id, claim.check);
  },
};
