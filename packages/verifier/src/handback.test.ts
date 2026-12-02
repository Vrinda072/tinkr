// handback.test.ts — unit tests for buildHandback (task 1.8)

import { describe, expect, it } from "vitest";
import { buildHandback } from "./handback.js";
import { verify } from "./verify.js";
import type { Checker, Claim, EvidenceItem, Observation, Result } from "./types.js";

const webClaim: Claim = {
  id: "web-1",
  app: "web",
  plain: "New tasks survive a refresh.",
  check: {},
};

const botClaim: Claim = {
  id: "bot-1",
  app: "bot",
  plain: "I moved your reminder to Friday.",
  check: {},
};

function makeStepItems(count: number): EvidenceItem[] {
  return Array.from({ length: count }, (_, i) => ({
    kind: "step" as const,
    index: i,
    description: i === count - 1 ? `Expect text still visible` : `Step ${i}`,
    status: i === count - 1 ? ("failed" as const) : ("ok" as const),
  }));
}

const webResult: Result = {
  claimId: "web-1",
  verdict: "FAIL",
  reason: '"Buy milk" was gone after a reload.',
  failedStep: 5,
  evidence: [
    ...makeStepItems(6),
    { kind: "screenshot", path: ".tinkr/evidence/web-1-after-reload.png" },
  ],
};

const passResult: Result = {
  claimId: "web-pass",
  verdict: "PASS",
  reason: "observed as claimed",
  evidence: [{ kind: "step", index: 0, description: "Open /", status: "ok" }],
};

const couldntResult: Result = {
  claimId: "web-cc",
  verdict: "COULDNT_CHECK",
  reason: "nothing was observed",
  evidence: [],
};

describe("buildHandback", () => {
  it("returns a '0 problems' message when there are no FAILs", () => {
    const output = buildHandback([passResult, couldntResult], [webClaim]);
    expect(output).toMatch(/0 problem/i);
  });

  it("includes the FAIL count in the header", () => {
    const output = buildHandback([webResult], [webClaim]);
    expect(output).toMatch(/1 problem/i);
  });

  it("includes the claim plain text", () => {
    const output = buildHandback([webResult], [webClaim]);
    expect(output).toContain("New tasks survive a refresh.");
  });

  it("includes the reason", () => {
    const output = buildHandback([webResult], [webClaim]);
    expect(output).toContain('"Buy milk" was gone after a reload.');
  });

  it("displays failedStep one-based: step 5 (zero-based) → 'Failed step 6 of 6'", () => {
    const output = buildHandback([webResult], [webClaim]);
    expect(output).toContain("Failed step 6 of 6");
  });

  it("includes the failed step description", () => {
    const output = buildHandback([webResult], [webClaim]);
    expect(output).toContain("Expect text still visible");
  });

  it("includes screenshot paths", () => {
    const output = buildHandback([webResult], [webClaim]);
    expect(output).toContain(".tinkr/evidence/web-1-after-reload.png");
  });

  it("omits PASS results", () => {
    const output = buildHandback([passResult, webResult], [webClaim]);
    // passResult.claimId should not appear as a 'Claim:' block
    expect(output.match(/Claim:/g)).toHaveLength(1);
  });

  it("omits COULDNT_CHECK results", () => {
    const output = buildHandback([couldntResult, webResult], [webClaim]);
    expect(output.match(/Claim:/g)).toHaveLength(1);
  });

  it("handles multiple FAIL results", () => {
    const botResult: Result = {
      claimId: "bot-1",
      verdict: "FAIL",
      reason: "The reminder was saved on Wednesday, not Friday.",
      evidence: [
        { kind: "value", label: "day", expected: "Friday", actual: "Wednesday" },
        { kind: "log", text: "tool call: save_reminder({ day: 'Wednesday' })" },
      ],
    };
    const output = buildHandback([webResult, botResult], [webClaim, botClaim]);
    expect(output).toMatch(/2 problem/i);
    expect(output).toContain("New tasks survive a refresh.");
    expect(output).toContain("I moved your reminder to Friday.");
  });

  it("does not include raw log text from evidence", () => {
    const logResult: Result = {
      claimId: "bot-1",
      verdict: "FAIL",
      reason: "The reminder was wrong.",
      evidence: [
        { kind: "log", text: "SECRET_CANARY_DATA_1234" },
      ],
    };
    const output = buildHandback([logResult], [botClaim]);
    // Log text should not appear in handback (paths only)
    expect(output).not.toContain("SECRET_CANARY_DATA_1234");
  });

  it("does not include value.actual from user data", () => {
    const valResult: Result = {
      claimId: "bot-1",
      verdict: "FAIL",
      reason: "Value mismatch.",
      evidence: [
        { kind: "value", label: "day", expected: "Friday", actual: "USERDATA_SENSITIVE" },
      ],
    };
    const output = buildHandback([valResult], [botClaim]);
    expect(output).not.toContain("USERDATA_SENSITIVE");
  });

  it("all lines are under 100 characters", () => {
    const output = buildHandback([webResult], [webClaim]);
    for (const line of output.split("\n")) {
      expect(line.length).toBeLessThanOrEqual(100);
    }
  });

  // Regression: Bug 4 — the failed step description must appear exactly once.
  // This test drives verify() → judge() so the result is produced by the real pipeline,
  // not hand-built, ensuring it would catch any re-introduction of the duplication.
  it("does not repeat the failed step description (verify() → judge() → buildHandback())", async () => {
    const claim: Claim = {
      id: "task-1",
      app: "web",
      plain: "New tasks survive a refresh.",
      check: { type: "FEATURE" },
    };

    const stepItems: EvidenceItem[] = [
      { kind: "step", index: 0, description: "Open /tasks", status: "ok" },
      { kind: "step", index: 1, description: "Reload; expect \"Buy milk\" visible", status: "failed" },
    ];

    const checker: Checker = {
      kind: "feature",
      canCheck: () => true,
      observe: (_claim): Promise<Observation> =>
        Promise.resolve({ claimId: _claim.id, ok: false, items: stepItems }),
    };

    const results = await verify([claim], [checker]);
    const output = buildHandback(results, [claim]);

    // The step description should appear at most once
    const descText = 'Reload; expect "Buy milk" visible';
    const occurrences = output.split(descText).length - 1;
    expect(occurrences).toBe(1);
  });
});

describe("buildHandback clues", () => {
  const clue = (text: string): EvidenceItem => ({ kind: "clue", source: "storage", text });

  it("lists clues under a FAIL as '- ' lines after 'What Tinkr noticed:'", () => {
    const text = buildHandback(
      [{ ...webResult, evidence: [...webResult.evidence, clue("Nothing was saved."), clue("The page showed no errors.")] }],
      [webClaim],
    );
    expect(text).toContain("What Tinkr noticed:\n- Nothing was saved.\n- The page showed no errors.");
  });

  it("shows at most 5 clues", () => {
    const many = Array.from({ length: 8 }, (_, i) => clue(`clue ${i}`));
    const text = buildHandback([{ ...webResult, evidence: [...webResult.evidence, ...many] }], [webClaim]);
    expect(text.match(/^- clue/gm)).toHaveLength(5);
  });

  it("adds nothing without clues, and nothing for PASS", () => {
    expect(buildHandback([webResult], [webClaim])).not.toContain("What Tinkr noticed");
    expect(buildHandback([{ ...webResult, verdict: "PASS", evidence: [clue("x")] }], [webClaim])).toBe("Tinkr found 0 problems.");
  });
});
