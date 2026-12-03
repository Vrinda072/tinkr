import { describe, expect, it } from "vitest";
import { claimKey, entriesToResults, mergeEntries } from "./merge.js";
import type { ResultEntry } from "./results.js";

const SAID = "I moved your reminder to Friday.";
const e = (o: Partial<ResultEntry>): ResultEntry => ({
  claimId: "x", plain: SAID, app: "web", source: "agent", verdict: "COULDNT_CHECK", reason: "no check for this yet", evidence: [], ...o,
});
const step = (index: number, description: string, status: "ok" | "failed" = "ok") => ({ kind: "step" as const, index, description, status });

describe("claimKey", () => {
  it("ignores case, spacing, end punctuation and curly quotes", () => {
    expect(claimKey("  I moved   your reminder to Friday! ")).toBe(claimKey(SAID));
    expect(claimKey("It\u2019s done.")).toBe(claimKey("it's done"));
  });
});

describe("one result per claim", () => {
  const web = (verdict: ResultEntry["verdict"], extra: Partial<ResultEntry> = {}) => e({ claimId: "web-1", app: "web", verdict, ...extra });
  const bot = (verdict: ResultEntry["verdict"], extra: Partial<ResultEntry> = {}) => e({ claimId: "bot-1", app: "bot", verdict, ...extra });

  const table: [string, ResultEntry[], ResultEntry["verdict"]][] = [
    ["web CC + bot FAIL -> FAIL", [web("COULDNT_CHECK"), bot("FAIL", { evidence: [step(0, "x", "failed")], failedStep: 0 })], "FAIL"],
    ["web FAIL + bot CC -> FAIL", [web("FAIL", { evidence: [step(0, "x", "failed")] }), bot("COULDNT_CHECK")], "FAIL"],
    ["web CC + bot PASS -> PASS", [web("COULDNT_CHECK"), bot("PASS", { evidence: [step(0, "ok")] })], "PASS"],
    ["web PASS + bot FAIL -> FAIL (worst wins)", [web("PASS", { evidence: [step(0, "ok")] }), bot("FAIL", { evidence: [step(0, "no", "failed")] })], "FAIL"],
    ["web MISLEADING + bot PASS -> MISLEADING", [web("MISLEADING", { evidence: [step(0, "t")] }), bot("PASS", { evidence: [step(0, "ok")] })], "MISLEADING"],
    ["web FAIL + bot MISLEADING -> FAIL", [web("FAIL", { evidence: [step(0, "t")] }), bot("MISLEADING", { evidence: [step(0, "t")] })], "FAIL"],
    ["both CC -> CC", [web("COULDNT_CHECK"), bot("COULDNT_CHECK")], "COULDNT_CHECK"],
  ];
  it.each(table)("%s", (_l, entries, verdict) => {
    const merged = mergeEntries(entries);
    expect(merged).toHaveLength(1);
    expect(merged[0]!.verdict).toBe(verdict);
    expect(merged[0]!.claimId).toBe("web-1");
  });

  it("is the same whichever app comes first", () => {
    const a = [web("PASS", { evidence: [step(0, "ok")] }), bot("FAIL", { evidence: [step(0, "no", "failed")] })];
    expect(mergeEntries([...a].reverse())[0]!.verdict).toBe(mergeEntries(a)[0]!.verdict);
  });

  it("keeps both apps' evidence as step items, the loser's after the winner's", () => {
    const [m] = mergeEntries([web("PASS", { evidence: [step(0, "Open your app")] }), bot("FAIL", { reason: "it never called anything", evidence: [step(0, "Look in the log", "failed"), { kind: "log", text: "no calls" }], failedStep: 0 })]);
    expect(m!.app).toBe("bot");
    const texts = m!.evidence.filter((x) => x.kind === "step").map((x) => (x.kind === "step" ? x.description : ""));
    expect(texts).toEqual(["Look in the log", "Your app also looked: it checked out.", "Your app: Open your app"]);
    expect(m!.evidence.some((x) => x.kind === "log")).toBe(true);
    expect(m!.failedStep).toBe(0);
  });

  it("two CC: the checker's own reason beats 'no check for this yet'", () => {
    const [m] = mergeEntries([web("COULDNT_CHECK", { reason: "no check for this yet" }), bot("COULDNT_CHECK", { checker: "action-done", reason: "The log only shows run_command", evidence: [{ kind: "log", text: "calls" }] })]);
    expect(m!.reason).toBe("The log only shows run_command");
  });

  it("leaves different sentences, one-app duplicates and Tinkr's own results alone", () => {
    const own = e({ claimId: "own", plain: SAID, source: "tinkr", app: "bot", verdict: "FAIL", evidence: [step(0, "x")] });
    const list = [web("PASS", { evidence: [step(0, "ok")] }), own, e({ claimId: "w2", plain: "Other." }), e({ claimId: "w3", plain: "Other." })];
    expect(mergeEntries(list)).toEqual(list);
  });

  it("never loses a definite verdict or invents one", () => {
    for (const a of ["PASS", "FAIL", "MISLEADING", "COULDNT_CHECK"] as const) for (const b of ["PASS", "FAIL", "MISLEADING", "COULDNT_CHECK"] as const) {
      const [m] = mergeEntries([web(a, { evidence: [step(0, "a")] }), bot(b, { evidence: [step(0, "b")] })]);
      if (a === "COULDNT_CHECK" && b === "COULDNT_CHECK") expect(m!.verdict).toBe("COULDNT_CHECK");
      else expect([a, b]).toContain(m!.verdict);
      if (a === "FAIL" || b === "FAIL") expect(m!.verdict).toBe("FAIL");
    }
  });

  it("entriesToResults gives results and claims with the same ids", () => {
    const { results, claims } = entriesToResults(mergeEntries([web("COULDNT_CHECK"), bot("FAIL", { evidence: [step(0, "x", "failed")] })]));
    expect(results.map((r) => r.claimId)).toEqual(claims.map((c) => c.id));
    expect(claims[0]!.plain).toBe(SAID);
  });
});
