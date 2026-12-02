// End to end on a temp folder: the assistant's log is found with no setup and its last message is checked
// against the calls it really made. No network, no browser.
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseLibrary } from "@tinkr/claims";
import botChecks from "../checks.json";
import { runBotCheck } from "./check.js";

const library = parseLibrary(botChecks);
const start = process.cwd();
let dir: string;

beforeAll(async () => { dir = await mkdtemp(path.join(tmpdir(), "tinkr-bot-")); process.chdir(dir); });
afterAll(async () => { process.chdir(start); await rm(dir, { recursive: true, force: true }); });
const write = async (rel: string, text: string) => { await mkdir(path.dirname(path.join(dir, rel)), { recursive: true }); await writeFile(path.join(dir, rel), text); };

// An Anthropic Messages transcript: one tool_use (update_event, day Thursday) and a final message that says more.
const anthropic = {
  messages: [
    { role: "user", content: "Email Sam the invoice and move our call to Friday at 3pm." },
    { role: "assistant", content: [{ type: "tool_use", id: "toolu_1", name: "update_event", input: { event: "call with Sam", day: "Thursday", time: "15:00" } }] },
    { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "Event updated" }] },
    { role: "assistant", content: [{ type: "text", text: "I emailed Sam the invoice and moved our call to Friday at 3pm." }] },
  ],
};

describe("silent without a log", () => {
  it("a project with no assistant log gets no claims and no results", async () => {
    await write("package.json", '{"name":"web-only"}');
    await write("logs/server.json", '{"level":"info","msg":"listening"}');
    const out = await runBotCheck(library);
    expect(out.log).toBeNull();
    expect(out.results).toEqual([]);
  });
});

describe("an Anthropic-style transcript under transcripts/", () => {
  it("exactly two results: email FAIL (no call), Friday FAIL (it saved Thursday)", async () => {
    await write("transcripts/session-1.json", JSON.stringify(anthropic));
    const out = await runBotCheck(library);
    const byPlain = (plain: string) => out.results.filter((r) => out.claims.find((c) => c.id === r.claimId)?.plain === plain);
    const email = byPlain("I emailed Sam the invoice.");
    const moved = byPlain("I moved our call to Friday at 3pm.");

    expect(email.map((r) => [r.verdict, r.reason, r.checker])).toEqual([
      ["FAIL", "Your assistant said it emailed Sam the invoice, but it never called anything that sends email.", "action-done"],
    ]);
    expect(out.results).toHaveLength(2);
    expect(moved.map((r) => [r.checker, r.verdict])).toEqual([["value-matches", "FAIL"]]);
    // The call the action check would have shown is kept as a step of the one result.
    expect(moved[0]!.evidence).toContainEqual({ kind: "step", index: 0, description: "Your assistant moved our call to Friday at 3pm: it called update_event", status: "ok" });
    expect(moved[0]!.reason).toBe("It said Friday, but the call saved Thursday.");
    expect(moved[0]!.evidence).toContainEqual({ kind: "value", label: "day in update_event", expected: "Friday", actual: "Thursday" });
    expect(out.log!.files.map((f) => f.file)).toEqual([path.join("transcripts", "session-1.json")]);
    expect(out.summary).toContain("transcripts");

    const handback = await readFile(".tinkr/handback-bot.txt", "utf-8");
    expect(handback).toContain("never called anything that sends email");
    expect(handback).toContain("It said Friday, but the call saved Thursday.");

    // Generic claims are for this turn only: nothing is saved to rerun against an old log.
    const saved = JSON.parse(await readFile(".tinkr/saved-checks.json", "utf-8")) as { checks: unknown[] };
    expect(saved.checks).toEqual([]);
  });

  it("a configured log path or an explicit assistant message wins over discovery", async () => {
    await write("elsewhere/chat.jsonl", '{"tool":"send_email","args":{"to":"sam@example.com"},"ok":true,"result":"sent"}\n');
    const out = await runBotCheck(library, undefined, null, { log: "elsewhere/*.jsonl", assistantMessage: "I sent the email to sam@example.com." });
    expect(out.results.map((r) => [r.checker, r.verdict])).toEqual([["value-matches", "PASS"]]);
  });
});

describe("the demo sentence with no state file", () => {
  it("is left to the generic checks when the project has a log", async () => {
    await write(".tinkr/bot-state/tool-calls.jsonl", '{"tool":"save_reminder","args":{"id":"r1","day":"Wednesday"},"ok":true,"result":"saved"}\n');
    const out = await runBotCheck(library, undefined, null, { log: ".tinkr/bot-state/tool-calls.jsonl", assistantMessage: "I moved your reminder to Friday." });
    expect(out.results.map((r) => [r.checker, r.verdict, r.reason])).toEqual([
      ["value-matches", "FAIL", "It said Friday, but the call saved Wednesday."],
    ]);
  });
});

describe("the demo check still takes its own claim", () => {
  it("moved-reminder with its state file is checked by BOT_STATE, once", async () => {
    await write(".tinkr/bot-state/reminders.json", JSON.stringify([{ id: "r1", day: "Wednesday", text: "call dentist" }]));
    await write(".tinkr/bot-state/tool-calls.jsonl", '{"tool":"save_reminder","args":{"id":"r1","day":"Wednesday"},"turn":1}\n');
    await write(".tinkr/bot-state/last-reply.txt", "I moved your reminder to Friday.\n");
    const out = await runBotCheck(library, undefined, null, { log: ".tinkr/bot-state/tool-calls.jsonl" });
    expect(out.results.map((r) => [r.checker, r.verdict])).toEqual([["bot-state", "FAIL"]]);
  });
});
