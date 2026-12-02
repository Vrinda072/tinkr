import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { ResultEntry, ResultsFile } from "@tinkr/verifier";
import { MAX_TURNS, buildHistoryLine, parseHistory, problemsSoFar, readHistory, recordHistory, serializeHistory, trimHistory } from "./history.js";
import type { HistoryLine, HistoryResult } from "./history.js";
import { renderReport } from "./render.js";

const NOW = new Date("2026-01-05T10:00:00.000Z");
const entry = (o: Partial<ResultEntry>): ResultEntry => ({
  claimId: "web-1", plain: "New tasks survive a refresh.", app: "web", source: "agent", verdict: "PASS", reason: "ok", evidence: [], ...o,
});
const file = (...results: ResultEntry[]): ResultsFile => ({ schema: "tinkr-results/1", generatedAt: NOW.toISOString(), results });
const r = (id: string, verdict: HistoryResult["verdict"], said = `said ${id}`): HistoryResult => ({ id, said, who: "grandma", verdict, bubble: `b ${id}`, voice: `v ${id}` });
const line = (turn: number, ...results: HistoryResult[]): HistoryLine => ({ at: new Date(NOW.getTime() + turn * 60_000).toISOString(), turn, results });

const dirs: string[] = [];
const tmp = async () => { const d = await mkdtemp(path.join(os.tmpdir(), "tinkr-history-")); dirs.push(d); return d; };
afterEach(async () => { await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true }))); });

describe("buildHistoryLine", () => {
  it("keeps only the claim fields, a screenshot as a path, and leaves out Tinkr's quiet passes", () => {
    const shot = { kind: "screenshot" as const, path: ".tinkr/evidence/a.png", label: "end" };
    const l = buildHistoryLine([file(
      entry({ claimId: "a", plain: "Sign-up works.", verdict: "FAIL", evidence: [shot, { kind: "log", text: "BIG BLOB" }] }),
      entry({ claimId: "own", plain: "Tinkr's own check", source: "tinkr", verdict: "PASS" }),
    )], 3, NOW);
    expect(l.at).toBe(NOW.toISOString());
    expect(l.turn).toBe(3);
    expect(l.results).toHaveLength(1);
    expect(Object.keys(l.results[0]!).sort()).toEqual(["bubble", "id", "said", "shot", "verdict", "voice", "who"]);
    expect(l.results[0]).toMatchObject({ id: "a", said: "Sign-up works.", verdict: "false", shot: "evidence/a.png" });
    expect(JSON.stringify(l)).not.toContain("BIG BLOB");
  });
});

describe("parseHistory", () => {
  it("round-trips and skips lines that are not history", () => {
    const lines = [line(1, r("a", "false")), line(2, r("a", "true"))];
    const text = serializeHistory(lines) + "not json\n{\"at\":\"x\",\"turn\":1,\"results\":[]}\n{\"at\":\"2026-01-05T10:00:00Z\",\"turn\":0,\"results\":[]}\n";
    expect(parseHistory(text)).toEqual(lines);
    expect(parseHistory("")).toEqual([]);
  });
  it("cleans odd results", () => {
    const [l] = parseHistory(JSON.stringify({ at: NOW.toISOString(), turn: 1, results: [{ id: "a", verdict: "false", who: "dragon" }, { id: "b", verdict: "nope" }, 5] }));
    expect(l!.results).toEqual([{ id: "a", said: "", who: "star", verdict: "false", bubble: "", voice: "" }]);
  });
});

describe("trimHistory", () => {
  it("keeps the newest 500", () => {
    const lines = Array.from({ length: 503 }, (_, i) => line(i + 1));
    const kept = trimHistory(lines);
    expect(kept).toHaveLength(MAX_TURNS);
    expect(kept[0]!.turn).toBe(4);
    expect(trimHistory(lines.slice(0, 3))).toHaveLength(3);
  });
});

describe("problemsSoFar", () => {
  it("is empty without problems", () => {
    expect(problemsSoFar([])).toEqual([]);
    expect(problemsSoFar([line(1, r("a", "true"), r("b", "cc"))])).toEqual([]);
  });
  it("groups by claim id with first seen, last seen and still open", () => {
    const [p, ...rest] = problemsSoFar([line(1, r("a", "false")), line(2, r("a", "false")), line(3, r("a", "misleading"))]);
    expect(rest).toEqual([]);
    expect(p).toMatchObject({ id: "a", verdict: "false", firstSeen: { turn: 1 }, lastSeen: { turn: 3 }, fixed: null });
    expect(p!.firstSeen.at).toBe(line(1).at);
    expect(p!.lastSeen.at).toBe(line(3).at);
  });
  it("is fixed on the first later turn where the same id passed", () => {
    const [p] = problemsSoFar([line(1, r("a", "false")), line(2, r("a", "cc")), line(3, r("a", "true")), line(4, r("a", "true"))]);
    expect(p!.fixed).toEqual({ turn: 3, at: line(3).at });
  });
  it("is fixed when the same sentence passes under another id", () => {
    const [p] = problemsSoFar([line(1, r("a", "false", "Sign-up works.")), line(2, r("b", "true", " sign-up works. "))]);
    expect(p!.fixed?.turn).toBe(2);
  });
  it("a pass before the problem does not fix it, and a later failure reopens it", () => {
    expect(problemsSoFar([line(1, r("a", "true")), line(2, r("a", "false"))])[0]!.fixed).toBeNull();
    const [p] = problemsSoFar([line(1, r("a", "false")), line(2, r("a", "true")), line(3, r("a", "false"))]);
    expect(p).toMatchObject({ fixed: null, firstSeen: { turn: 1 }, lastSeen: { turn: 3 } });
  });
  it("a claim that stops being checked stays open", () => {
    expect(problemsSoFar([line(1, r("a", "false")), line(2, r("z", "true"))])[0]!.fixed).toBeNull();
  });
  it("lists the newest problem first and does not depend on the order of lines", () => {
    const lines = [line(1, r("old", "false")), line(2, r("new", "misleading"), r("old", "false"))];
    expect(problemsSoFar(lines).map((p) => p.id)).toEqual(["new", "old"]);
    expect(problemsSoFar([...lines].reverse()).map((p) => p.id)).toEqual(["new", "old"]);
  });
});

describe("recordHistory", () => {
  it("appends one line per check and counts turns from 1", async () => {
    const dir = await tmp();
    await recordHistory([file(entry({ claimId: "a", verdict: "FAIL" }))], dir, NOW);
    await recordHistory([file(entry({ claimId: "a", verdict: "PASS" }))], dir, new Date(NOW.getTime() + 1000));
    const text = await readFile(path.join(dir, "history.jsonl"), "utf-8");
    expect(text.trim().split("\n")).toHaveLength(2);
    const lines = parseHistory(text);
    expect(lines.map((l) => l.turn)).toEqual([1, 2]);
    expect(lines[0]!.at).toBe(NOW.toISOString());
    expect(problemsSoFar(lines)[0]).toMatchObject({ id: "a", fixed: { turn: 2 } });
  });
  it("drops the oldest at 500 turns and keeps turn numbers going up", async () => {
    const dir = await tmp();
    await writeFile(path.join(dir, "history.jsonl"), serializeHistory(Array.from({ length: MAX_TURNS }, (_, i) => line(i + 1, r("a", "false")))));
    await recordHistory([file(entry({}))], dir, NOW);
    const lines = await readHistory(dir);
    expect(lines).toHaveLength(MAX_TURNS);
    expect(lines[0]!.turn).toBe(2);
    expect(lines.at(-1)!.turn).toBe(MAX_TURNS + 1);
  });
  it("recovers from a damaged file and never throws", async () => {
    const dir = await tmp();
    await writeFile(path.join(dir, "history.jsonl"), "garbage");
    expect((await recordHistory([file(entry({}))], dir, NOW))?.turn).toBe(1);
    await writeFile(path.join(dir, "blocker"), "x");
    expect(await recordHistory([file(entry({}))], path.join(dir, "blocker", "sub"), NOW)).toBeNull();
  });
});

describe("the report's section", () => {
  const data = (html: string) => JSON.parse(/<script type="application\/json" id="tinkr-data">(.*?)<\/script>/s.exec(html)![1]!);
  const history = [line(1, r("a", "false")), line(2, r("a", "true"), r("b", "false"))];
  it("carries the problems so far, and the template draws the section only when there are some", () => {
    const html = renderReport([file(entry({}))], { history });
    expect(data(html).caught.map((p: { id: string; fixed: unknown }) => [p.id, p.fixed !== null])).toEqual([["b", false], ["a", true]]);
    expect(html).toContain("Everything Tinkr has caught");
    expect(html).toContain("Fixed on turn ");
    expect(data(renderReport([file(entry({}))])).caught).toEqual([]);
  });
  it("leaves the top about the latest check only", () => {
    const d = data(renderReport([file(entry({ verdict: "PASS" }))], { history }));
    expect(d.claims).toHaveLength(1);
    expect(d.sub).toBe("The one thing it said is true.");
  });
});
