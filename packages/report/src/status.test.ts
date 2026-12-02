import { mkdir, readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mkdtemp, rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import type { Claim, EvidenceItem, ResultEntry, ResultsFile } from "@tinkr/verifier";
import { buildCheckingStatus, buildDoneStatus, recordChecking, recordDone, recordStatus, setStatusFixing, whoForClaim, writeStatus } from "./status.js";
import { mapEntry } from "./map.js";

const NOW = new Date("2025-12-03T10:00:00.000Z");
const step = (index: number, description: string, status: "ok" | "failed" = "ok"): EvidenceItem => ({ kind: "step", index, description, status });
const entry = (o: Partial<ResultEntry>): ResultEntry => ({
  claimId: "web-1", plain: "New tasks survive a refresh.", app: "web", source: "agent", verdict: "PASS", reason: "ok", evidence: [], ...o,
});
const file = (...results: ResultEntry[]): ResultsFile => ({ schema: "tinkr-results/1", generatedAt: NOW.toISOString(), results });
const claim = (o: Partial<Claim>): Claim => ({ id: "web-1", app: "web", plain: "It works.", check: { type: "FEATURE", steps: [] }, ...o });

const dirs: string[] = [];
const tmp = async () => { const d = await mkdtemp(path.join(os.tmpdir(), "tinkr-status-")); dirs.push(d); return d; };
afterEach(async () => { await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true }))); });

describe("whoForClaim", () => {
  const press = [{ do: "press", key: "Tab" }, { do: "type", text: "x" }];
  const cases: [string, Claim, string][] = [
    ["click steps", claim({ check: { type: "FEATURE", steps: [{ do: "click", target: "Add" }] } }), "grandma"],
    ["keyboard only", claim({ check: { type: "FEATURE", steps: press } }), "listener"],
    ["keyboard plus click", claim({ check: { type: "FEATURE", steps: [...press, { do: "click", target: "Add" }] } }), "grandma"],
    ["tests", claim({ check: { type: "TESTS", command: "npm test" } }), "owl"],
    ["no check", claim({ check: { type: "NO_CHECK" } }), "star"],
    ["bot", claim({ app: "bot", check: { type: "BOT_STATE" } }), "thief"],
  ];
  it.each(cases)("%s -> %s", (_n, c, who) => expect(whoForClaim(c)).toBe(who));
});

describe("buildCheckingStatus", () => {
  it("has exactly the checking shape", () => {
    const s = buildCheckingStatus([claim({ id: "web-a", plain: "Sign-up works." }), claim({ id: "web-b", plain: "Tests pass.", check: { type: "TESTS" } })], NOW);
    expect(s).toEqual({
      phase: "checking",
      at: "2025-12-03T10:00:00.000Z",
      claims: [{ id: "web-a", said: "Sign-up works.", who: "grandma" }, { id: "web-b", said: "Tests pass.", who: "owl" }],
    });
  });
  it("allows no claims", () => expect(buildCheckingStatus([], NOW).claims).toEqual([]));
});

describe("buildDoneStatus", () => {
  const refresh = entry({
    verdict: "FAIL", failedStep: 1, stepCount: 2, checker: "grandma",
    evidence: [step(0, "Open /"), step(1, 'Expect "Buy milk" still visible', "failed")],
  });
  const ok = entry({ claimId: "web-2", plain: "The tests pass.", checker: "inspector", evidence: [step(0, "Ran npm test: 3 passed")] });
  const cc = entry({ claimId: "web-3", plain: "Payments work.", verdict: "COULDNT_CHECK", reason: "Tinkr doesn't have a check for this yet." });

  it("has exactly the done shape and agrees with the report mapping", () => {
    const s = buildDoneStatus([file(refresh, ok, cc)], { fixing: true, now: NOW });
    expect(Object.keys(s).sort()).toEqual(["at", "fixing", "phase", "report", "results", "truth"]);
    expect(s).toMatchObject({ phase: "done", at: "2025-12-03T10:00:00.000Z", fixing: true, truth: { true: 1, total: 2 }, report: ".tinkr/report.html" });
    expect(s.results.map((r) => r.verdict)).toEqual(["false", "true", "cc"]);
    for (const [i, e] of [refresh, ok, cc].entries()) {
      const m = mapEntry(e);
      expect(s.results[i]).toEqual({ id: m.id, said: m.said, who: m.who, verdict: m.verdict, bubble: m.bubble, voice: m.voice });
    }
    expect(Object.keys(s.results[0]!).sort()).toEqual(["bubble", "id", "said", "verdict", "voice", "who"]);
  });
  it("joins several result files and defaults fixing to false", () => {
    const s = buildDoneStatus([file(ok), file(entry({ claimId: "bot-1", app: "bot", checker: "bot-state" }))], { now: NOW });
    expect(s.fixing).toBe(false);
    expect(s.results.map((r) => r.who)).toEqual(["owl", "thief"]);
  });
  it("is empty and honest when nothing was checked", () => {
    expect(buildDoneStatus([file()], { now: NOW })).toMatchObject({ truth: { true: 0, total: 0 }, results: [] });
  });
});

describe("writeStatus", () => {
  it("writes valid JSON and leaves no temp file behind", async () => {
    const dir = path.join(await tmp(), ".tinkr");
    await writeStatus(buildCheckingStatus([], NOW), dir);
    await writeStatus(buildDoneStatus([file(entry({}))], { now: NOW }), dir);
    expect(JSON.parse(await readFile(path.join(dir, "status.json"), "utf-8")).phase).toBe("done");
    expect(await readdir(dir)).toEqual(["status.json"]);
  });
  it("never leaves a half-written status.json when the rename fails", async () => {
    const dir = await tmp();
    await mkdir(path.join(dir, "status.json")); // a folder in the way: the rename cannot succeed
    await expect(writeStatus(buildCheckingStatus([], NOW), dir)).rejects.toThrow();
    expect((await readdir(dir)).filter((n) => n.endsWith(".tmp"))).toEqual([]);
  });
});

describe("recordStatus never breaks a check", () => {
  it("returns false when the writer throws", async () => {
    const ok = await recordStatus(() => buildCheckingStatus([], NOW), async () => { throw new Error("disk full"); });
    expect(ok).toBe(false);
  });
  it("returns false when the builder throws", async () => {
    expect(await recordStatus(() => { throw new Error("bad"); })).toBe(false);
  });
  it("returns false when status.json cannot be replaced", async () => {
    const dir = await tmp();
    await mkdir(path.join(dir, "status.json"));
    expect(await recordChecking([], dir)).toBe(false);
    expect(await recordDone([file()], {}, dir)).toBe(false);
  });
  it("returns true when written", async () => {
    expect(await recordChecking([claim({})], await tmp())).toBe(true);
  });
});

describe("setStatusFixing", () => {
  it("flips fixing on a done status only", async () => {
    const dir = await tmp();
    expect(await setStatusFixing(false, dir)).toBe(false); // no file
    await recordChecking([], dir);
    expect(await setStatusFixing(false, dir)).toBe(false); // not done
    await recordDone([file(entry({ verdict: "FAIL" }))], { fixing: true }, dir);
    expect(await setStatusFixing(false, dir)).toBe(true);
    expect(JSON.parse(await readFile(path.join(dir, "status.json"), "utf-8")).fixing).toBe(false);
  });
});
