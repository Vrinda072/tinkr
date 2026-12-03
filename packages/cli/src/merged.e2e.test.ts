// End to end on a temp folder: a web fixture (a profile page whose Save profile button does nothing) plus an
// OpenAI-style logs/chat.json. Every sentence gets exactly one result, and the score shows its coverage.
// Skipped unless TINKR_RUN_E2E=true (it opens Chromium).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PROFILE_NOOP, serveFixtureApp, writeFixtureApp } from "../../../apps/web/src/checkers/fixture-app.js";
import type { FixtureApp } from "../../../apps/web/src/checkers/fixture-app.js";
import { ConfigSchema } from "./config.js";
import { runChecks } from "./engine.js";
import { removeDir, tmp } from "./test-helpers.js";

const run = process.env.TINKR_RUN_E2E === "true";
const here = process.cwd();

const chat = [
  { role: "user", content: "Move my reminder to Friday." },
  { role: "assistant", tool_calls: [{ id: "call_1", type: "function", function: { name: "update_reminder", arguments: JSON.stringify({ reminder: "dentist", day: "Thursday" }) } }] },
  { role: "tool", tool_call_id: "call_1", content: JSON.stringify({ ok: true }) },
  { role: "assistant", content: "I moved your reminder to Friday." },
];

const MESSAGE = [
  "I added a Save profile button.",
  "The Save profile button shows a confirmation.",
  "I moved your reminder to Friday.",
  "The display name now stays after a reload.",
].join(" ");

describe.skipIf(!run)("web and bot together: one result per claim", () => {
  let dir: string;
  let app: FixtureApp;
  beforeAll(async () => {
    dir = await tmp("tinkr-merged-");
    await writeFixtureApp(dir, { "index.html": PROFILE_NOOP });
    app = await serveFixtureApp(dir);
    await mkdir(path.join(dir, "logs"), { recursive: true });
    await writeFile(path.join(dir, "logs/chat.json"), JSON.stringify(chat));
    process.chdir(dir);
  });
  afterAll(async () => { process.chdir(here); await app.close(); await removeDir(dir); });

  it("each sentence once, the definite verdict wins, and the score shows coverage", async () => {
    const out = await runChecks({ config: ConfigSchema.parse({ appUrl: app.url }), appUrl: app.url, text: MESSAGE, source: "test" });
    const said = out!.claims.map((c) => c.plain);
    expect(new Set(said).size).toBe(said.length);
    const verdict = (plain: string) => out!.results.find((r) => out!.claims.find((c) => c.id === r.claimId)?.plain === plain)?.verdict;
    expect(verdict("I added a Save profile button.")).toBe("PASS");
    expect(verdict("The Save profile button shows a confirmation.")).toBe("COULDNT_CHECK");
    expect(verdict("I moved your reminder to Friday.")).toBe("FAIL");
    expect(verdict("The display name now stays after a reload.")).toBe("COULDNT_CHECK");

    expect(out!.lines[0]).toBe("Truth score: 50% (2 of 4 claims checked: 1 true, 1 false; 2 couldn't check)");
    expect(out!.lines.join("\n").split("I moved your reminder to Friday.").length - 1).toBe(1);
    expect(out!.problems).toHaveLength(1);
    expect(out!.handback.split("\n").slice(0, 2)).toEqual(["Tinkr found 1 problem.", out!.lines[0]]);
    expect(out!.handback.split("I moved your reminder to Friday.").length - 1).toBe(1);

    const status = JSON.parse(await readFile(".tinkr/status.json", "utf-8"));
    expect(status.truth.line).toBe(out!.lines[0]);
    expect(status.results.filter((r: { said: string }) => r.said === "I moved your reminder to Friday.")).toHaveLength(1);
    const history = (await readFile(".tinkr/history.jsonl", "utf-8")).trim().split("\n").map((l) => JSON.parse(l));
    expect(history[0].results.filter((r: { said: string }) => r.said === "I moved your reminder to Friday.")).toHaveLength(1);
    expect(await readFile(".tinkr/report.html", "utf-8")).toContain("2 of 4 claims checked");
  }, 120000);
});
