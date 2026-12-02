import { describe, expect, it } from "vitest";
import type { ResultEntry, ResultsFile } from "@tinkr/verifier";
import { renderReport } from "./render.js";

const entry = (o: Partial<ResultEntry>): ResultEntry => ({
  claimId: "web-1", plain: "New tasks survive a refresh.", app: "web", source: "agent", verdict: "PASS", reason: "ok", evidence: [], ...o,
});
const file = (...results: ResultEntry[]): ResultsFile => ({ schema: "tinkr-results/1", generatedAt: "2026-12-02T08:41:13.804Z", results });
const data = (html: string) => JSON.parse(/<script type="application\/json" id="tinkr-data">(.*?)<\/script>/s.exec(html)![1]!);

describe("renderReport", () => {
  it("escapes HTML in claim text", () => {
    const html = renderReport([file(entry({ plain: "<script>alert(1)</script> & <b>x</b>" }))], { project: "<i>p</i>" });
    expect(html).not.toContain("<script>alert(1)");
    expect(html).not.toContain("<i>p</i>");
    expect(data(html).claims[0].name).toBe("<script>alert(1)</script> & <b>x</b>");
  });

  it("maps verdicts to True, False and Couldn't check styles", () => {
    const html = renderReport([file(entry({ claimId: "a" }), entry({ claimId: "b", verdict: "FAIL" }), entry({ claimId: "c", verdict: "COULDNT_CHECK" }))]);
    expect(data(html).claims.map((c: { v: string }) => c.v)).toEqual(["T", "F", "C"]);
    expect(html).toContain("Couldn't check");
    expect(html).not.toContain("Misleading</");
    expect(html).toContain("1 of 3 claims have problems");
  });

  it("includes the screenshot path relative to the report and the handback only for FAIL", () => {
    const shot = { kind: "screenshot" as const, path: ".tinkr/evidence/web-1-after-reload.png" };
    const step = { kind: "step" as const, index: 0, description: "Click Add", status: "failed" as const };
    const html = renderReport([file(entry({ verdict: "FAIL", failedStep: 0, evidence: [step, shot] }), entry({ claimId: "p", evidence: [shot] }))]);
    const d = data(html);
    expect(d.claims[0].shot.src).toBe("evidence/web-1-after-reload.png");
    expect(d.claims[0].shot.alt).toContain("Click Add");
    expect(d.claims[0].sent).toContain("Claim: \"New tasks survive a refresh.\"");
    expect(d.claims[1].sent).toBeNull();
  });

  it("shows clues as plain rows right under the failed step", () => {
    const step = (index: number, status: "ok" | "failed") => ({ kind: "step" as const, index, description: `Step ${index}`, status });
    const clue = { kind: "clue" as const, source: "storage" as const, text: "Nothing was saved." };
    const html = renderReport([file(entry({ verdict: "FAIL", failedStep: 1, evidence: [step(0, "ok"), step(1, "failed"), clue, { kind: "log", text: "later" }] }),
      entry({ claimId: "p", evidence: [step(0, "ok"), clue] }))]);
    const d = data(html);
    expect(d.claims[0].steps).toEqual([["ok", "Step 0"], ["bad", "Step 1"], ["log", "Noticed: Nothing was saved."], ["log", "later"]]);
    expect(d.claims[0].sent).toContain("What Tinkr noticed:\n- Nothing was saved.");
    expect(d.claims[1].steps).toEqual([["ok", "Step 0"]]);
  });

  it("shows value and log rows for bot results", () => {
    const html = renderReport([file(entry({ app: "bot", verdict: "FAIL", plain: "I moved it.", evidence: [
      { kind: "value", label: "reminder day", expected: "Friday", actual: "Wednesday" }, { kind: "log", text: "tool call: save_reminder()" }] }))]);
    const c = data(html).claims[0];
    expect(c.steps[0]).toEqual(["bad", "reminder day: expected Friday, saved Wednesday"]);
    expect(c.steps[1][0]).toBe("log");
    expect(c.panel[1].value).toBe("Wednesday");
  });

  it("shows MISLEADING in the amber Misleading style, counts it as a problem and includes the handback", () => {
    const evidence = [
      { kind: "step" as const, index: 0, description: "Ran node --test: 2 passed", status: "ok" as const },
      { kind: "tamper" as const, file: "a.test.mjs", change: "test skipped" as const, detail: '"x" was skipped' },
    ];
    const html = renderReport([file(entry({ plain: "All tests pass.", verdict: "MISLEADING", reason: "Tests passed, but this turn 1 test was skipped", evidence }))]);
    const c = data(html).claims[0];
    expect(c.v).toBe("M");
    expect(c.steps).toEqual([["ok", "Ran node --test: 2 passed"], ["bad", 'a.test.mjs: test skipped ("x" was skipped)']]);
    expect(c.sent).toContain("restore the weakened tests");
    expect(html).toContain("1 of 1 claims have problems");
  });

  it("says all claims check out when nothing fails", () => {
    const html = renderReport([file(entry({ claimId: "a" }), entry({ claimId: "b" }))]);
    expect(html).toContain("All 2 claims check out");
  });

  it("shows the demo badge only when opts.demo is true and defaults the project", () => {
    expect(renderReport([file(entry({}))])).not.toContain('class="badge"');
    const html = renderReport([file(entry({}))], { demo: true });
    expect(html).toContain('class="badge">Demo data');
    expect(html).toContain("<b>demo</b>");
  });

  it("embeds JSON that cannot close the script tag", () => {
    const html = renderReport([file(entry({ plain: "</script><p>" }))]);
    expect(html.match(/<\/script>/g)!.length).toBe(2);
    expect(data(html).claims[0].said).toBe("</script><p>");
  });

  it("labels saved checks as such", () => {
    const html = renderReport([file(entry({ source: "saved", reason: "observed as claimed" }), entry({ claimId: "b" }))]);
    const [saved, agent] = data(html).claims as { note: string }[];
    expect(saved?.note).toBe("Saved check. observed as claimed");
    expect(agent?.note).toBe("ok");
  });
});
