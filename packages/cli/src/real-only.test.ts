// Quiet unless something is really wrong: the hook, the alert words, and when the bot's checks run.

import { existsSync } from "node:fs";
import { mkdir, readFile, utimes, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Result } from "@tinkr/verifier";
import { alertText } from "./alert-text.js";
import { ConfigSchema } from "./config.js";
import { runChecks } from "./engine.js";
import { runHook } from "./hook.js";
import { removeDir, summary, tmp } from "./test-helpers.js";

const here = process.cwd();
afterEach(() => process.chdir(here));

const cc = (id: string, reason = "I couldn't check this."): Result => ({ claimId: id, verdict: "COULDNT_CHECK", reason, evidence: [] });
const pass = (id: string): Result => ({ claimId: id, verdict: "PASS", reason: "", evidence: [{ kind: "step", index: 0, description: "Open /", status: "ok" }] });

describe("the hook with nothing really wrong", () => {
  it.each([
    ["only couldn't-check results", [cc("web-a"), cc("web-b", "Your app isn't running, so I couldn't try this.")]],
    ["only passes", [pass("web-a")]],
    ["no results", []],
  ])("%s: the agent is not sent back, and no alert is sent", async (_name, results) => {
    const dir = await tmp();
    try {
      const alert = vi.fn(async () => undefined);
      const out = await runHook("claude", { stdin: "{}", cwd: dir, alert, run: async () => summary([], { results }) });
      expect(out.exitCode).toBe(0);
      expect(out.stdout + out.stderr).not.toMatch(/Tinkr found [1-9]/);
      expect(alert).not.toHaveBeenCalled();
    } finally { process.chdir(here); await removeDir(dir); }
  });

  it("does send the agent back for a FAIL, with an alert", async () => {
    const dir = await tmp();
    try {
      const alert = vi.fn(async () => undefined);
      const out = await runHook("claude", {
        stdin: "{}", cwd: dir, alert,
        run: async () => summary([{ claimId: "web-a", verdict: "FAIL", quote: "The Save button works." }]),
      });
      expect(out.exitCode).toBe(2);
      expect(alert).toHaveBeenCalledTimes(1);
    } finally { process.chdir(here); await removeDir(dir); }
  });
});

describe("alertText", () => {
  const base = { total: 0, fixing: false } as const;
  it.each(["notify", "all"] as const)("%s mode: no problems and nothing checked is never an alert", (mode) => {
    expect(alertText({ ...base, mode, problems: [] })).toBeNull();
  });
  it("off mode is never an alert, even with a problem", () => {
    expect(alertText({ ...base, mode: "off", problems: [{ claimId: "a", verdict: "FAIL", quote: "x" }] })).toBeNull();
  });
  it("Tinkr's own check reads as what Tinkr saw, not as something the AI said", () => {
    const quote = "I opened /about, which your AI just changed, and it showed an error: boom is not defined.";
    expect(alertText({ ...base, mode: "notify", fixing: true, problems: [{ claimId: "web-changed-pages", verdict: "FAIL", quote, own: true }] }))
      .toBe(`${quote} Your AI is fixing it.`);
  });
  it("says 'things' for several of Tinkr's own problems and 'claims' for the AI's", () => {
    const own = { claimId: "a", verdict: "FAIL", quote: "q", own: true } as const;
    expect(alertText({ ...base, mode: "notify", problems: [own, { ...own, claimId: "b" }] })).toBe("2 things aren't right. Run: tinkr report");
    expect(alertText({ ...base, mode: "notify", problems: [{ ...own, own: undefined as never }, { ...own, claimId: "b", own: undefined as never }] })).toBe("2 claims aren't true. Run: tinkr report");
  });
});

describe("the engine and the bot", () => {
  const config = ConfigSchema.parse({});
  const reply = "Your reminder is set.";

  it("a project with no bot folder never shows bot results", async () => {
    const dir = await tmp();
    try {
      process.chdir(dir);
      const s = await runChecks({ config, text: null, source: "test" });
      expect(s?.results).toEqual([]);
      expect(existsSync(".tinkr/results-bot.json")).toBe(false);
    } finally { process.chdir(here); await removeDir(dir); }
  });

  it("a bot folder runs only after it has changed since the last check", async () => {
    const dir = await tmp();
    try {
      process.chdir(dir);
      await mkdir(".tinkr/bot-state", { recursive: true });
      await writeFile(".tinkr/bot-state/reminders.json", "[]");
      await writeFile(".tinkr/bot-state/last-reply.txt", reply);

      await runChecks({ config, text: null, source: "test" }); // first sight: noted, not run
      expect(existsSync(".tinkr/results-bot.json")).toBe(false);
      await runChecks({ config, text: null, source: "test" }); // unchanged: not run
      expect(existsSync(".tinkr/results-bot.json")).toBe(false);

      await writeFile(".tinkr/bot-state/reminders.json", '[{"id":1}]');
      await utimes(".tinkr/bot-state/reminders.json", new Date(), new Date(Date.now() + 5000));
      await runChecks({ config, text: null, source: "test" }); // changed: run
      expect(existsSync(".tinkr/results-bot.json")).toBe(true);

      await runChecks({ config, text: null, source: "test" }); // nothing new again: gone from the results
      expect(existsSync(".tinkr/results-bot.json")).toBe(false);
    } finally { process.chdir(here); await removeDir(dir); }
  });

  it("a message with a bot claim runs the bot even when no folder changed", async () => {
    const dir = await tmp();
    try {
      process.chdir(dir);
      const s = await runChecks({ config, text: "I moved your reminder to Friday.", source: "test" });
      expect(s?.claims.some((c) => c.app === "bot")).toBe(true);
      expect(existsSync(".tinkr/results-bot.json")).toBe(true);
    } finally { process.chdir(here); await removeDir(dir); }
  });

  it("hooks do nothing at all when there is no message and nothing worth rerunning", async () => {
    const dir = await tmp();
    try {
      process.chdir(dir);
      await mkdir(".tinkr", { recursive: true });
      const old = { id: "web-a", app: "web", quote: "q", check: { type: "APP_LOADS" }, passedAt: "2020-01-01", last: "PASS" };
      const failed = { id: "web-b", app: "web", quote: "q", check: { type: "APP_LOADS" }, passedAt: new Date().toISOString().slice(0, 10), last: "FAIL" };
      await writeFile(".tinkr/saved-checks.json", JSON.stringify({ schema: "tinkr-saved/1", checks: [old, failed] }));
      expect(await runChecks({ config, text: null, source: "test", skipWhenNothing: true })).toBeNull();
      expect(JSON.parse(await readFile(".tinkr/saved-checks.json", "utf-8")).checks).toHaveLength(2);
    } finally { process.chdir(here); await removeDir(dir); }
  });
});
