// The three log formats, read from fixtures written by hand from each format's documented shape.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { mergeTranscripts, parseTranscript } from "./index.js";
import { outcome } from "./common.js";

const fixture = (name: string): string => readFileSync(fileURLToPath(new URL(`../../fixtures/${name}`, import.meta.url)), "utf-8");

describe("OpenAI Chat Completions", () => {
  const t = parseTranscript(fixture("openai-chat.json"))!;
  it("reads calls with parsed arguments and their results", () => {
    expect(t.format).toBe("openai");
    expect(t.calls).toEqual([
      { tool: "send_email", args: { to: "sam@example.com", subject: "Invoice" }, result: { status: "sent", id: "m-42" }, ok: true },
      { tool: "book_table", args: { time: "19:00", party: 2 }, result: { error: "No tables left at 19:00" }, ok: false, error: "No tables left at 19:00" },
    ]);
  });
  it("takes the last assistant text as the final message", () => {
    expect(t.finalMessage).toBe("I emailed Sam the invoice and booked the table for 7pm.");
  });
  it("reads a chat completion response and a call with no tool message yet", () => {
    const response = JSON.stringify({ choices: [{ message: { role: "assistant", content: "ok", tool_calls: [{ id: "c", type: "function", function: { name: "send_email", arguments: "{}" } }] } }] });
    expect(parseTranscript(response)!.calls).toEqual([{ tool: "send_email", args: {}, ok: null }]);
  });
  it("survives arguments that are not JSON", () => {
    const text = JSON.stringify([{ role: "assistant", tool_calls: [{ id: "c", function: { name: "x", arguments: "{oops" } }] }]);
    expect(parseTranscript(text)!.calls[0]).toMatchObject({ tool: "x", args: {} });
  });
});

describe("OpenAI Responses", () => {
  it("reads function_call, function_call_output and the output_text message", () => {
    const t = parseTranscript(fixture("openai-responses.json"))!;
    expect(t.calls).toEqual([{ tool: "create_event", args: { title: "Team sync", day: "Friday", time: "15:00" }, result: { ok: true, event_id: "e-9" }, ok: true }]);
    expect(t.finalMessage).toBe("I created the event for Friday at 3pm.");
  });
});

describe("Anthropic Messages", () => {
  const t = parseTranscript(fixture("anthropic.json"))!;
  it("reads tool_use, tool_result and is_error", () => {
    expect(t.format).toBe("anthropic");
    expect(t.calls).toEqual([
      { tool: "update_event", args: { event: "call with Sam", day: "Thursday" }, result: "Event updated", ok: true },
      { tool: "send_email", args: { to: "sam@example.com" }, result: "SMTP server refused the message", ok: false, error: "SMTP server refused the message" },
    ]);
  });
  it("takes the last assistant text, even from blocks", () => {
    expect(t.finalMessage).toBe("The email did not go out.");
  });
  it("accepts a bare array of messages", () => {
    const messages = (JSON.parse(fixture("anthropic.json")) as { messages: unknown[] }).messages;
    expect(parseTranscript(JSON.stringify(messages))!.calls).toHaveLength(2);
  });
});

describe("plain JSONL tool log", () => {
  const t = parseTranscript(fixture("tool-log.jsonl"))!;
  it("reads one call per line and skips malformed lines", () => {
    expect(t.format).toBe("tool-log");
    expect(t.calls.map((c) => [c.tool, c.ok])).toEqual([["save_reminder", true], ["send_email", false], ["lookup", null], ["delete_file", false]]);
    expect(t.calls[1]!.error).toBe("Error: mailbox full");
    expect(t.calls[3]!.error).toBe("permission denied");
  });
  it("takes assistant lines as the final message", () => {
    expect(t.finalMessage).toBe("I moved your reminder to Friday.");
  });
  it("reads the demo bot's own log", () => {
    const demo = '{"tool":"save_reminder","args":{"id":"r1","day":"Wednesday","text":"call dentist"},"turn":1}\n';
    expect(parseTranscript(demo)!.calls).toEqual([{ tool: "save_reminder", args: { id: "r1", day: "Wednesday", text: "call dentist" }, ok: null }]);
  });
});

describe("not a log", () => {
  it.each([["", ""], ["package.json", '{"name":"x","scripts":{}}'], ["reminders", '[{"id":"r1","day":"Friday"}]'], ["prose", "I sent the email."], ["json null", "null"]])(
    "%s -> null", (_n, text) => expect(parseTranscript(text)).toBeNull());
  it("a transcript with text only is still a transcript (no calls)", () => {
    const t = parseTranscript(JSON.stringify([{ role: "user", content: "hi" }, { role: "assistant", content: "I sent the email." }]))!;
    expect(t.calls).toEqual([]);
    expect(t.finalMessage).toBe("I sent the email.");
  });
});

describe("outcome", () => {
  const cases: [string, unknown, Parameters<typeof outcome>[1], boolean | null][] = [
    ["nothing recorded", undefined, {}, null],
    ["a result", { id: 1 }, {}, true],
    ["ok flag", undefined, { ok: true }, true],
    ["ok:false", undefined, { ok: false }, false],
    ["is_error", "boom", { isError: true }, false],
    ["error field", { error: "bad" }, {}, false],
    ["empty error field", { error: "", id: 1 }, {}, true],
    ["success:false", { success: false, message: "no" }, {}, false],
    ["status error", { status: "error" }, {}, false],
    ["http 500", { statusCode: 500 }, {}, false],
    ["Error: text", "Error: nope", {}, false],
  ];
  it.each(cases)("%s", (_n, result, flags, ok) => expect(outcome(result, flags).ok).toBe(ok));
  it("merges logs in time order", () => {
    const a = parseTranscript(fixture("openai-chat.json"))!;
    const b = parseTranscript(fixture("anthropic.json"))!;
    const m = mergeTranscripts([a, b])!;
    expect(m.calls).toHaveLength(4);
    expect(m.finalMessage).toBe("The email did not go out.");
    expect(mergeTranscripts([])).toBeNull();
  });
});
