// ACTION_DONE: did the assistant really do what it said? Judged only from the calls the log shows.
//   a matching call that worked          -> PASS
//   a matching call that failed          -> FAIL, with the error text
//   no call that does it                 -> FAIL ("never called anything that sends email")
//   a call whose outcome the log lacks, a call that does not mention the object, or only generic tools
//   (run_command ...)                    -> COULDNT_CHECK, with the reason in one sentence
// Pure: the claim already carries the calls (see generic/build.ts).

import type { CheckContext, Checker, Claim, EvidenceItem, Observation } from "@tinkr/verifier";
import type { ActionCheck } from "../generic/build.js";
import { callLine } from "../generic/summary.js";

const isAction = (check: unknown): check is ActionCheck => (check as { type?: unknown } | null)?.type === "ACTION_DONE";
const said = (c: ActionCheck): string => `Your assistant said it ${c.phrase}`;
const clue = (text: string): EvidenceItem => ({ kind: "clue", source: "storage", text });
const log = (text: string): EvidenceItem => ({ kind: "log", text });

export function judgeAction(claimId: string, c: ActionCheck): Observation {
  const good = c.full.filter((x) => x.ok === true);
  const bad = c.full.filter((x) => x.ok === false);
  const unknown = c.full.filter((x) => x.ok === null);

  if (good.length > 0) {
    return { claimId, ok: true, items: [log(callLine(good[good.length - 1]!))] };
  }
  if (bad.length > 0) {
    const call = bad[bad.length - 1]!;
    const error = (call.error ?? "the tool reported an error").replace(/[.\s]+$/, "");
    return {
      claimId, ok: false,
      plainReason: `${said(c)}, but the call to ${call.tool} failed: ${error}.`,
      items: [log(callLine(call)), clue(`${call.tool} returned an error: ${error}.`)],
    };
  }
  if (unknown.length > 0) {
    const call = unknown[unknown.length - 1]!;
    return {
      claimId, ok: true,
      plainReason: `The log shows ${call.tool} was called, but it doesn't record whether it worked, so I can't say your assistant ${c.phrase}.`,
      items: [log(callLine(call))],
    };
  }
  if (c.verbOnly.length > 0) {
    const call = c.verbOnly[c.verbOnly.length - 1]!;
    return {
      claimId, ok: true,
      plainReason: `It called ${call.tool}, but nothing in that call mentions ${c.what}, so I can't tell if it did what it said.`,
      items: [log(callLine(call))],
    };
  }
  if (c.opaque.length > 0) {
    return {
      claimId, ok: true,
      plainReason: `The log only shows calls to ${c.opaque.join(", ")}, which could have done it, so I can't tell if your assistant ${c.phrase}.`,
      items: [log(`The log shows calls to: ${c.tools.join(", ")}`)],
    };
  }
  return {
    claimId, ok: false,
    plainReason: `${said(c)}, but it never called anything that ${c.third} ${c.what}.`,
    items: [log(c.calls === 0 ? "The log shows no tool calls at all." : `The log shows ${c.calls} tool call${c.calls === 1 ? "" : "s"}, to: ${c.tools.join(", ")}`)],
  };
}

export const actionChecker: Checker = {
  kind: "action-done",
  canCheck: (claim: Claim) => claim.app === "bot" && isAction(claim.check),
  async observe(claim: Claim, _ctx: CheckContext): Promise<Observation> {
    if (!isAction(claim.check)) throw new Error("not an ACTION_DONE check");
    return judgeAction(claim.id, claim.check);
  },
};
