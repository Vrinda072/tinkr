import { mkdir, mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findBotLog, globToRegExp } from "./discover.js";

const call = (tool: string) => JSON.stringify({ tool, args: {}, ok: true }) + "\n";
let dir: string;
beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), "tinkr-log-")); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });
const put = async (rel: string, text: string, ageSeconds = 0) => {
  const file = path.join(dir, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
  const t = new Date(Date.now() - ageSeconds * 1000);
  await utimes(file, t, t);
};

describe("globToRegExp", () => {
  it.each([
    ["logs/*.jsonl", "logs/a.jsonl", true], ["logs/*.jsonl", "logs/x/a.jsonl", false],
    ["logs/**/*.jsonl", "logs/x/y/a.jsonl", true], ["logs/**/*.jsonl", "logs/a.jsonl", true],
    ["a?.json", "ab.json", true], ["a?.json", "abc.json", false], ["x.json", "xyjson", false],
  ] as const)("%s vs %s -> %s", (glob, p, expected) => expect(globToRegExp(glob).test(p)).toBe(expected));
});

describe("findBotLog", () => {
  it("finds nothing in a project with no log", async () => {
    await put("package.json", '{"name":"x"}');
    await put("src/data.json", '[{"id":1}]');
    expect(await findBotLog(dir)).toBeNull();
  });

  it("looks in logs/, .logs/, transcripts/ and .tinkr/bot-state/, and ignores files that are not logs", async () => {
    await put("logs/app.json", '{"name":"not a log"}');
    await put("logs/run.jsonl", call("send_email"));
    expect((await findBotLog(dir))!.files.map((f) => f.file)).toEqual([path.join("logs", "run.jsonl")]);
    await rm(path.join(dir, "logs"), { recursive: true });
    for (const where of [".logs/a.jsonl", "transcripts/a.json", ".tinkr/bot-state/tool-calls.jsonl"]) {
      await put(where, where.endsWith(".json") ? JSON.stringify([{ role: "assistant", content: "hi" }]) : call("t"));
      expect((await findBotLog(dir))!.files).toHaveLength(1);
      await rm(path.join(dir, where));
    }
  });

  it("does not look elsewhere", async () => {
    await put("src/logs-not/a.jsonl", call("send_email"));
    await put("a.jsonl", call("send_email"));
    expect(await findBotLog(dir)).toBeNull();
  });

  it("uses the newest log when it finds several", async () => {
    await put("logs/old.jsonl", call("old_tool"), 3600);
    await put("logs/new.jsonl", call("new_tool"), 5);
    const found = (await findBotLog(dir))!;
    expect(found.transcript.calls.map((c) => c.tool)).toEqual(["new_tool"]);
  });

  it("config path or glob wins and reads every match in time order", async () => {
    await put("logs/ignored.jsonl", call("ignored"), 10);
    await put("chat/1.jsonl", call("first"), 300);
    await put("chat/2.jsonl", call("second"), 100);
    expect((await findBotLog(dir, "chat/*.jsonl"))!.transcript.calls.map((c) => c.tool)).toEqual(["first", "second"]);
    expect((await findBotLog(dir, "chat/2.jsonl"))!.transcript.calls.map((c) => c.tool)).toEqual(["second"]);
    expect((await findBotLog(dir, path.join(dir, "chat", "1.jsonl")))!.transcript.calls.map((c) => c.tool)).toEqual(["first"]);
    expect(await findBotLog(dir, "nothing/*.jsonl")).toBeNull();
    expect(await findBotLog(dir, "chat/missing.jsonl")).toBeNull();
  });
});
