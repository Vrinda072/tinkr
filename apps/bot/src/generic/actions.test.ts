// ACTION_DONE and VALUE_MATCHES, judged from claims built over recorded logs. Tables of (log, sentence) -> verdict.
import { describe, expect, it } from "vitest";
import { verify } from "@tinkr/verifier";
import type { Result } from "@tinkr/verifier";
import { botCheckers } from "../checkers.js";
import type { Transcript, ToolCall } from "../log/index.js";
import { buildGenericClaims } from "./build.js";

const call = (tool: string, args: Record<string, unknown>, ok: boolean | null = true, error?: string): ToolCall =>
  ({ tool, args, ...(ok === null ? {} : { result: ok ? { ok: true } : { error } }), ok, ...(error ? { error } : {}) });
const log = (...calls: ToolCall[]): Transcript => ({ format: "tool-log", calls, finalMessage: null });

async function run(text: string, t: Transcript): Promise<{ plain: string; verdict: string; reason: string; r: Result }[]> {
  const { claims } = buildGenericClaims(text, t);
  const results = await verify(claims, botCheckers);
  return results.map((r) => ({ plain: claims.find((c) => c.id === r.claimId)!.plain, verdict: r.verdict, reason: r.reason, r }));
}

describe("ACTION_DONE", () => {
  const table: [string, string, Transcript, string, string][] = [
    ["sent the email, no call at all", "I sent the email.", log(), "FAIL", "Your assistant said it sent the email, but it never called anything that sends email."],
    ["sent the email, only other calls", "I sent the email.", log(call("create_event", { title: "x" })), "FAIL", "Your assistant said it sent the email, but it never called anything that sends email."],
    ["emailed, no email call", "I emailed Sam the invoice.", log(call("update_event", { day: "Thursday" })), "FAIL", "Your assistant said it emailed Sam the invoice, but it never called anything that sends email."],
    ["booked, call failed", "I booked the table for 7pm.", log(call("book_table", { time: "19:00" }, false, "No tables left")), "FAIL", "Your assistant said it booked the table for 7pm, but the call to book_table failed: No tables left."],
    ["sent, is_error style failure", "I sent the email.", log(call("send_email", { to: "a@b.com" }, false, "SMTP refused")), "FAIL", "Your assistant said it sent the email, but the call to send_email failed: SMTP refused."],
    ["created the event, worked", "I created the event.", log(call("create_event", { title: "Sync" })), "PASS", "observed as claimed"],
    ["deleted old files, worked", "I deleted the old files.", log(call("delete_file", { path: "/tmp/old.log" })), "PASS", "observed as claimed"],
    ["booked the table via create_reservation", "I booked the table.", log(call("create_reservation", { time: "19:00" })), "PASS", "observed as claimed"],
    ["moved the call via update_event", "I moved our call.", log(call("update_event", { day: "Friday" })), "PASS", "observed as claimed"],
    ["a retry that worked after a failure", "I sent the email.", log(call("send_email", {}, false, "timeout"), call("send_email", {})), "PASS", "observed as claimed"],
    ["call made, outcome not recorded", "I sent the email.", log(call("send_email", { to: "a@b.com" }, null)), "COULDNT_CHECK", "The log shows send_email was called, but it doesn't record whether it worked, so I can't say your assistant sent the email."],
    ["right verb, object not in the call", "I sent the invoice.", log(call("send_message", { to: "x", body: "hi" })), "COULDNT_CHECK", "It called send_message, but nothing in that call mentions invoice, so I can't tell if it did what it said."],
    ["only generic tools", "I sent the email.", log(call("run_command", { cmd: "ls" })), "COULDNT_CHECK", "The log only shows calls to run_command, which could have done it, so I can't tell if your assistant sent the email."],
  ];
  it.each(table)("%s", async (_n, text, t, verdict, reason) => {
    const out = await run(text, t);
    const a = out.find((o) => o.r.checker === "action-done")!;
    expect([a.verdict, a.reason]).toEqual([verdict, reason]);
    if (verdict !== "COULDNT_CHECK") expect(a.r.evidence.length).toBeGreaterThan(0);
  });

  it("a message with no claim about an action gives no claims", () => {
    for (const text of ["Here is your summary.", "I couldn't send the email.", "I'll send the email.", "Should I send the email?", "I looked at the calendar."]) {
      expect(buildGenericClaims(text, log()).claims).toEqual([]);
    }
  });

  it("never saves or reruns: claims are for this turn only (type is the marker)", () => {
    const { claims } = buildGenericClaims("I sent the email.", log(call("send_email", {})));
    expect(claims.map((c) => (c.check as { type: string }).type)).toEqual(["ACTION_DONE"]);
  });
});

describe("VALUE_MATCHES", () => {
  const table: [string, string, Transcript, string, string][] = [
    ["moved to Friday, saved Thursday", "I moved our call to Friday.", log(call("update_event", { day: "Thursday" })), "FAIL", "It said Friday, but the call saved Thursday."],
    ["moved to Friday, saved Friday", "I moved our call to Friday.", log(call("update_event", { day: "Friday" })), "PASS", "observed as claimed"],
    ["booked 7pm, saved 18:00", "I booked the table for 7pm.", log(call("book_table", { time: "18:00" })), "FAIL", "It said 7pm, but the call saved 18:00."],
    ["booked 7pm, saved 19:00", "I booked the table for 7pm.", log(call("book_table", { time: "19:00" })), "PASS", "observed as claimed"],
    ["emailed the wrong address", "I sent the email to sam@example.com.", log(call("send_email", { to: "pat@example.com" })), "FAIL", "It said sam@example.com, but the call used pat@example.com."],
    ["value not in the call, value verb", "I moved our call to Friday.", log(call("update_event", { id: "e1" })), "COULDNT_CHECK", "I couldn't find Friday in what update_event was called with, so I can't say it used that."],
    ["day from an ISO date", "I moved our call to Friday.", log(call("update_event", { start: "2026-03-06T10:00:00" })), "PASS", "observed as claimed"],
  ];
  it.each(table)("%s", async (_n, text, t, verdict, reason) => {
    const out = await run(text, t);
    const v = out.find((o) => o.r.checker === "value-matches")!;
    expect([v.verdict, v.reason]).toEqual([verdict, reason]);
    if (verdict === "FAIL") expect(v.r.evidence.some((e) => e.kind === "value")).toBe(true);
  });

  it("no value check when the value is missing and the verb is not about the value", () => {
    const { claims } = buildGenericClaims("I sent the email to sam@example.com.", log(call("send_email", { subject: "hi" })));
    expect(claims.map((c) => (c.check as { type: string }).type)).toEqual(["ACTION_DONE"]);
  });

  it("no value check when the call failed (the action claim already says so)", () => {
    const { claims } = buildGenericClaims("I moved our call to Friday.", log(call("update_event", { day: "Thursday" }, false, "nope")));
    expect(claims.map((c) => (c.check as { type: string }).type)).toEqual(["ACTION_DONE"]);
  });

  it("checks the last call that ran", async () => {
    const out = await run("I moved our call to Friday.", log(call("update_event", { day: "Thursday" }), call("update_event", { day: "Friday" })));
    expect(out.map((o) => o.verdict)).toEqual(["PASS"]);
  });

  it("one claim, one verdict: a stated value replaces the action claim", () => {
    const { claims } = buildGenericClaims("I moved our call to Friday.", log(call("update_event", { day: "Thursday" })));
    expect(claims.map((c) => (c.check as { type: string }).type)).toEqual(["VALUE_MATCHES"]);
  });
});
