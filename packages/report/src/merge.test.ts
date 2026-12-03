// The same sentence checked by the web app and the bot app is one claim in the island status, the history and the report.
import { describe, expect, it } from "vitest";
import type { ResultEntry, ResultsFile } from "@tinkr/verifier";
import { buildHistoryLine } from "./history.js";
import { renderReport } from "./render.js";
import { buildDoneStatus } from "./status.js";

const NOW = new Date("2026-12-03T10:00:00Z");
const SAID = "I moved your reminder to Friday.";
const entry = (o: Partial<ResultEntry>): ResultEntry => ({
  claimId: "x", plain: SAID, app: "web", source: "agent", verdict: "COULDNT_CHECK", reason: "no check for this yet", evidence: [], ...o,
});
const file = (...results: ResultEntry[]): ResultsFile => ({ schema: "tinkr-results/1", generatedAt: NOW.toISOString(), results });

const web = file(
  entry({ claimId: "web-no-check-1" }),
  entry({ claimId: "web-2", plain: "The page loads.", verdict: "PASS", checker: "grandma", evidence: [{ kind: "step", index: 0, description: "Open your app", status: "ok" }] }),
);
const bot = file(entry({ claimId: "bot-action-done-1", app: "bot", verdict: "FAIL", checker: "action-done", reason: "it never called anything that moves reminders",
  evidence: [{ kind: "log", text: "The log shows no tool calls at all." }] }));

describe("one claim per sentence in status, history and report", () => {
  it("status.json lists the sentence once, with the definite verdict and coverage", () => {
    const s = buildDoneStatus([web, bot], { now: NOW });
    expect(s.results.filter((r) => r.said === SAID)).toHaveLength(1);
    expect(s.results.find((r) => r.said === SAID)!.verdict).toBe("false");
    expect(s.truth).toMatchObject({ true: 1, total: 2, claims: 2, line: "Truth score: 50% (2 of 2 claims checked: 1 true, 1 false; 0 couldn't check)" });
  });
  it("history records it once", () => {
    const line = buildHistoryLine([web, bot], 1, NOW);
    expect(line.results.filter((r) => r.said === SAID)).toHaveLength(1);
  });
  it("the report holds it once and shows the coverage", () => {
    const html = renderReport([web, bot]);
    expect(html.split(SAID).length - 1).toBe(1);
    expect(html).toContain("2 of 2 claims checked");
  });
  it("when no app could check it, there is still one entry", () => {
    const s = buildDoneStatus([file(entry({})), file(entry({ app: "bot", claimId: "bot-no-check-1" }))], { now: NOW });
    expect(s.results).toHaveLength(1);
    expect(s.truth.line).toBe("Truth score: nothing checked (0 of 1 claim checked; 1 couldn't check)");
  });
});
