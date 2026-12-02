// Unit tests for the bot state checker, using temp files (read-only checker).

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verify } from "@tinkr/verifier";
import type { Claim } from "@tinkr/verifier";
import { stateChecker } from "./state.js";

let dir: string;
let storeFile: string;
let logFile: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "tinkr-bot-"));
  storeFile = path.join(dir, "reminders.json");
  logFile = path.join(dir, "tool-calls.jsonl");
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function claim(overrides: Record<string, unknown> = {}): Claim {
  return {
    id: "bot-1",
    app: "bot",
    plain: "I moved your reminder to Friday.",
    check: {
      type: "BOT_STATE",
      reminderId: "r1",
      expectedField: "day",
      expectedValue: "Friday",
      storeFile,
      logFile,
      ...overrides,
    },
  };
}

const logLine = (day: string) =>
  JSON.stringify({
    tool: "save_reminder",
    args: { id: "r1", day, text: "call dentist" },
    turn: 1,
  }) + "\n";

async function writeState(day: string, log = logLine(day)) {
  await writeFile(storeFile, JSON.stringify([{ id: "r1", day, text: "call dentist" }]));
  await writeFile(logFile, log);
}

describe("stateChecker.canCheck", () => {
  it("accepts bot BOT_STATE claims only", () => {
    expect(stateChecker.canCheck(claim())).toBe(true);
    expect(stateChecker.canCheck({ ...claim(), app: "web" })).toBe(false);
    expect(stateChecker.canCheck(claim({ type: "FEATURE" }))).toBe(false);
  });
});

describe("stateChecker.observe via verify", () => {
  it("FAIL with a value item and the tool-call log when the day is wrong", async () => {
    await writeState("Wednesday");
    const [r] = await verify([claim()], [stateChecker]);
    expect(r?.verdict).toBe("FAIL");
    expect(r?.evidence).toContainEqual({
      kind: "value",
      label: "reminder day",
      expected: "Friday",
      actual: "Wednesday",
    });
    expect(r?.evidence).toContainEqual({
      kind: "log",
      text: 'tool call: save_reminder({ day: "Wednesday", text: "call dentist" })',
    });
  });

  it("FAIL carries a clue: asked for Friday, saved Wednesday", async () => {
    await writeState("Wednesday");
    const [r] = await verify([claim()], [stateChecker]);
    expect(r?.evidence).toContainEqual({ kind: "clue", source: "storage", text: "The bot was asked to save Friday, but saved Wednesday." });
  });

  it("a logged call that differs from the saved value adds a second clue; a PASS has none", async () => {
    await writeState("Wednesday", logLine("Friday"));
    const [r] = await verify([claim()], [stateChecker]);
    expect(r?.evidence).toContainEqual({ kind: "clue", source: "storage", text: "The bot called save_reminder with day Friday, but Wednesday was saved." });
    await writeState("Friday");
    const [p] = await verify([claim()], [stateChecker]);
    expect(p?.evidence.some((e) => e.kind === "clue")).toBe(false);
  });

  it("PASS with matching expected and actual when the day is right", async () => {
    await writeState("Friday");
    const [r] = await verify([claim()], [stateChecker]);
    expect(r?.verdict).toBe("PASS");
    expect(r?.evidence).toEqual([
      { kind: "value", label: "reminder day", expected: "Friday", actual: "Friday" },
    ]);
  });

  it("FAIL when the reminder id is not in the store", async () => {
    await writeState("Friday");
    const [r] = await verify([claim({ reminderId: "r9" })], [stateChecker]);
    expect(r?.verdict).toBe("FAIL");
    expect(r?.evidence).toEqual([{ kind: "log", text: "reminder id not found in store" }]);
  });

  it("still FAILs with just the value item when the log has no matching call", async () => {
    await writeState("Wednesday", "");
    const [r] = await verify([claim()], [stateChecker]);
    expect(r?.verdict).toBe("FAIL");
    expect(r?.evidence.map((e) => e.kind)).toEqual(["value", "clue"]);
  });

  it("ignores malformed log lines", async () => {
    await writeState("Wednesday", "not json\n" + logLine("Wednesday"));
    const [r] = await verify([claim()], [stateChecker]);
    expect(r?.verdict).toBe("FAIL");
    expect(r?.evidence.map((e) => e.kind)).toEqual(["value", "log", "clue"]);
  });

  it("COULDNT_CHECK when the store file is missing", async () => {
    const [r] = await verify([claim()], [stateChecker]);
    expect(r?.verdict).toBe("COULDNT_CHECK");
  });

  it("COULDNT_CHECK when the check body is invalid", async () => {
    const [r] = await verify([claim({ reminderId: undefined })], [stateChecker]);
    expect(r?.verdict).toBe("COULDNT_CHECK");
    expect(r?.reason).toContain("invalid BOT_STATE check");
  });

  it("does not modify the store or log (read-only)", async () => {
    await writeState("Wednesday");
    const { readFile } = await import("node:fs/promises");
    const before = [await readFile(storeFile, "utf-8"), await readFile(logFile, "utf-8")];
    await verify([claim()], [stateChecker]);
    const after = [await readFile(storeFile, "utf-8"), await readFile(logFile, "utf-8")];
    expect(after).toEqual(before);
  });
});
