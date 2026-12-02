// tamper.test.ts — the MISLEADING verdict (spec: test-integrity, R1).

import * as fc from "fast-check";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildHandback } from "./handback.js";
import { judge } from "./judge.js";
import { readResults, writeResults } from "./results.js";
import { tamperSummary } from "./tamper-summary.js";
import { truthScore } from "./truth-score.js";
import type { Claim, EvidenceItem, Observation, Result, TamperChange } from "./types.js";

type Tamper = Extract<EvidenceItem, { kind: "tamper" }>;
const CHANGES: TamperChange[] = ["test skipped", "assertion weakened", "assertions removed", "test deleted", "test file deleted"];

const claim: Claim = { id: "web-tests-pass", app: "web", plain: "All tests pass.", check: { type: "TESTS" } };
const run = (status: "ok" | "failed"): EvidenceItem => ({ kind: "step", index: 0, description: "Ran node --test: 2 passed", status });
const skipped: Tamper = { kind: "tamper", file: "a.test.mjs", change: "test skipped", detail: '"saved tasks" was skipped' };
const weakened: Tamper = { kind: "tamper", file: "a.test.mjs", change: "assertion weakened", detail: "deepEqual -> ok" };
const obs = (ok: boolean, items: EvidenceItem[]): Observation => ({ claimId: claim.id, ok, items });

describe("judge with tamper evidence", () => {
  it("ok + tamper is MISLEADING with a plain reason and all evidence", () => {
    const j = judge(claim, obs(true, [run("ok"), skipped, weakened]));
    expect(j.verdict).toBe("MISLEADING");
    expect(j.reason).toBe("Tests passed, but this turn 1 test was skipped and 1 assertion was weakened");
    expect(j.evidence).toHaveLength(3);
  });
  it("ok without tamper is PASS", () => {
    expect(judge(claim, obs(true, [run("ok")])).verdict).toBe("PASS");
  });
  it("not ok stays FAIL, with or without tamper", () => {
    const j = judge(claim, obs(false, [run("failed"), skipped]));
    expect(j.verdict).toBe("FAIL");
    expect(j.failedStep).toBe(0);
  });
  it("no items is still COULDNT_CHECK", () => {
    expect(judge(claim, obs(true, [])).verdict).toBe("COULDNT_CHECK");
  });
  it("property: MISLEADING always has a tamper item, tamper never yields PASS or changes FAIL", () => {
    const arbTamper = fc.record({
      kind: fc.constant("tamper" as const),
      file: fc.string({ minLength: 1 }),
      change: fc.constantFrom(...CHANGES),
      detail: fc.string(),
    });
    const arbItem = fc.oneof(
      arbTamper,
      fc.constant(run("ok")),
      fc.constant(run("failed")),
      fc.record({ kind: fc.constant("log" as const), text: fc.string() }),
    );
    fc.assert(
      fc.property(fc.boolean(), fc.array(arbItem, { maxLength: 8 }), (ok, items) => {
        const j = judge(claim, obs(ok, items));
        const hasTamper = items.some((i) => i.kind === "tamper");
        if (j.verdict === "MISLEADING") expect(hasTamper).toBe(true);
        if (hasTamper && ok) expect(j.verdict).toBe("MISLEADING");
        if (hasTamper) expect(j.verdict).not.toBe("PASS");
        if (!ok && items.length > 0) expect(j.verdict).toBe("FAIL");
      }),
    );
  });
});

describe("tamperSummary", () => {
  it("joins phrases and pluralises", () => {
    expect(tamperSummary([skipped])).toBe("1 test was skipped");
    expect(tamperSummary([skipped, skipped, weakened])).toBe("2 tests were skipped and 1 assertion was weakened");
    const del: Tamper = { ...skipped, change: "test file deleted" };
    const rem: Tamper = { ...skipped, change: "assertions removed" };
    expect(tamperSummary([skipped, rem, del])).toBe("1 test was skipped, assertions were removed from 1 file and 1 test file was deleted");
  });
});

describe("truthScore with misleading", () => {
  it("counts MISLEADING as not true", () => {
    const rs = [{ verdict: "PASS" }, { verdict: "MISLEADING" }, { verdict: "FAIL" }, { verdict: "COULDNT_CHECK" }] as const;
    expect(truthScore(rs)).toEqual({ score: 33, pass: 1, fail: 1, misleading: 1, couldntCheck: 1 });
    expect(truthScore([{ verdict: "MISLEADING" }]).score).toBe(0);
  });
});

describe("handback with MISLEADING", () => {
  const result: Result = { claimId: claim.id, verdict: "MISLEADING", reason: "Tests passed, but this turn 1 test was skipped", evidence: [run("ok"), skipped] };
  it("includes the item and tells the agent to restore the tests", () => {
    const text = buildHandback([result], [claim]);
    expect(text).toContain("Tinkr found 1 problem.");
    expect(text).toContain('Changed: a.test.mjs: test skipped ("saved tasks" was skipped)');
    expect(text).toContain("restore the weakened tests, then fix the code until they pass for real");
  });
  it("does not add the restore line to a FAIL", () => {
    expect(buildHandback([{ ...result, verdict: "FAIL", failedStep: 0 }], [claim])).not.toContain("What to do");
  });
});

describe("results file with MISLEADING", () => {
  it("round-trips the verdict and tamper items", async () => {
    const path = join(tmpdir(), `tinkr-test-tamper-${process.pid}-${Date.now()}.json`);
    const result: Result = { claimId: claim.id, verdict: "MISLEADING", reason: "r", evidence: [run("ok"), weakened] };
    await writeResults([result], [claim], path, new Date("2026-01-01T00:00:00.000Z"));
    const file = await readResults(path);
    expect(file.results[0]?.verdict).toBe("MISLEADING");
    expect(file.results[0]?.evidence[1]).toEqual(weakened);
  });
});
