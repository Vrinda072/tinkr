// The report and the status only tell the truth about real problems: the "isn't / aren't" sentence, Tinkr's own
// checks (a broken page is shown, a passing one is silent), and the words for a broken page.

import { describe, expect, it } from "vitest";
import type { EvidenceItem, ResultEntry, ResultsFile } from "@tinkr/verifier";
import { bubbleFor, mapEntry, subLine, voiceFor } from "./map.js";
import type { ReportClaim } from "./map.js";
import { renderReport } from "./render.js";
import { buildDoneStatus } from "./status.js";

const NOW = new Date("2025-12-03T10:00:00.000Z");
const step = (index: number, description: string, status: "ok" | "failed" = "ok"): EvidenceItem => ({ kind: "step", index, description, status });
const entry = (o: Partial<ResultEntry>): ResultEntry => ({
  claimId: "web-1", plain: "It works.", app: "web", source: "agent", verdict: "PASS", reason: "ok", evidence: [], ...o,
});
const file = (...results: ResultEntry[]): ResultsFile => ({ schema: "tinkr-results/1", generatedAt: NOW.toISOString(), results });
const data = (html: string) => JSON.parse(/<script type="application\/json" id="tinkr-data">(.*?)<\/script>/s.exec(html)![1]!);

const REASON = "I opened /about, which your AI just changed, and it showed an error: boom is not defined.";
const brokenPage = entry({
  claimId: "web-changed-pages", plain: "Pages your AI changed still load", source: "tinkr", verdict: "FAIL", reason: REASON, checker: "grandma",
  evidence: [step(0, "Open /about", "failed"), { kind: "clue", source: "console", text: "The page showed an error: boom is not defined" }],
});
const quietPass = entry({ claimId: "web-changed-pages", plain: "Pages your AI changed still load", source: "tinkr", checker: "grandma", evidence: [step(0, "Open /about")] });

const claims = (...v: ReportClaim["verdict"][]): ReportClaim[] => v.map((verdict, i) => ({ ...mapEntry(entry({ claimId: `c${i}` })), verdict }));

describe("the sentence under the title", () => {
  it.each([
    [[], "Nothing to check this turn."],
    [["cc"], "None of the things it said could be checked yet."],
    [["true"], "The one thing it said is true."],
    [["true", "true", "true"], "All 3 things it said are true."],
    [["false"], "The one thing it said isn\u2019t true."],
    [["true", "false", "true"], "One of the 3 things it said isn\u2019t true."],
    [["misleading", "true"], "One of the 2 things it said isn\u2019t true."],
    [["true", "false", "false"], "Two of the 3 things it said aren\u2019t true."],
    [["true", "false", "false", "misleading"], "Three of the 4 things it said aren\u2019t true."],
    [["false", "false"], "None of the 2 things it said are true."],
    [["true", "cc", "false"], "One of the 2 things it said isn\u2019t true."],
  ] as [ReportClaim["verdict"][], string][])("%j", (verdicts, expected) => {
    expect(subLine(claims(...verdicts))).toBe(expected);
  });

  it("is what the rendered report shows", () => {
    const one = data(renderReport([file(entry({ claimId: "a" }), entry({ claimId: "b", verdict: "FAIL" }), entry({ claimId: "c" }))]));
    expect(one.sub).toBe("One of the 3 things it said isn\u2019t true.");
    const two = data(renderReport([file(entry({ claimId: "a" }), entry({ claimId: "b", verdict: "FAIL" }), entry({ claimId: "c", verdict: "FAIL" }))]));
    expect(two.sub).toBe("Two of the 3 things it said aren\u2019t true.");
  });

  it("the template has no sentence of its own any more", () => {
    const html = renderReport([file(entry({}))]);
    expect(html).toContain("const sub = REPORT.sub;");
    expect(html).not.toMatch(/words\[wrong\.length\]/);
  });
});

describe("Tinkr's own check", () => {
  it("a broken page is a normal FALSE with its own words and bubble", () => {
    const m = mapEntry(brokenPage);
    expect(m).toMatchObject({ verdict: "false", own: true, quiet: false, who: "grandma" });
    expect(voiceFor(brokenPage)).toBe(REASON);
    expect(bubbleFor(brokenPage)).toBe("/about: it showed an error.");
    expect(bubbleFor(brokenPage).length).toBeLessThanOrEqual(60);
    expect(m.noticed).toEqual(["The page showed an error: boom is not defined"]);
  });

  it("a passing one is quiet", () => {
    expect(mapEntry(quietPass)).toMatchObject({ verdict: "true", own: true, quiet: true });
  });

  it("a quiet pass counts in the truth score but is not listed in the status or the report", () => {
    const status = buildDoneStatus([file(entry({ claimId: "web-a" }), quietPass)], { now: NOW });
    expect(status.truth).toEqual({ true: 2, total: 2, claims: 2, line: "Truth score: 100% (2 of 2 claims checked: 2 true, 0 false; 0 couldn't check)" });
    expect(status.results.map((r) => r.id)).toEqual(["web-a"]);
    const only = buildDoneStatus([file(quietPass)], { now: NOW });
    expect(only.results).toEqual([]);
    expect(only.truth).toMatchObject({ true: 1, total: 1 });

    const report = data(renderReport([file(entry({ claimId: "web-a" }), quietPass)]));
    expect(report.claims.map((c: { id: string }) => c.id)).toEqual(["web-a"]);
  });

  it("a broken page is in the status as a problem the crew member can show", () => {
    const status = buildDoneStatus([file(brokenPage)], { now: NOW });
    expect(status.results).toEqual([expect.objectContaining({ verdict: "false", who: "grandma", bubble: "/about: it showed an error.", voice: REASON })]);
  });

  it("the report says Tinkr checked it, not that the AI said it", () => {
    const html = renderReport([file(brokenPage)]);
    expect(html).toContain('c.own ? "Tinkr checked"');
    expect(data(html).claims[0].own).toBe(true);
  });
});

describe("a broken page found while checking that the app loads", () => {
  it("uses the checker's sentence", () => {
    const e = entry({
      plain: "The app loads now.", verdict: "FAIL", checker: "grandma", reason: "Your app opened, but when I opened /about, it showed an error: boom.",
      evidence: [step(0, "Open your app"), step(1, "See some text on the page"), step(2, "Check there were no page errors"), step(3, "Open /about", "failed")],
    });
    expect(voiceFor(e)).toBe("Your app opened, but when I opened /about, it showed an error: boom.");
    expect(bubbleFor(e)).toBe("/about is broken.");
  });
});
