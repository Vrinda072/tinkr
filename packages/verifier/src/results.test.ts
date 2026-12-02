// results.test.ts — write/read round-trip and schema validation (task 1.7)

import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { readResults, writeResults } from "./results.js";
import type { Claim, Result } from "./types.js";

function tmpPath(name: string): string {
  return join(tmpdir(), `tinkr-test-${name}-${Date.now()}.json`);
}

const claims: Claim[] = [
  { id: "web-1", app: "web", plain: "New tasks survive a refresh.", check: {} },
  { id: "bot-1", app: "bot", plain: "I moved your reminder to Friday.", check: {} },
];

const results: Result[] = [
  {
    claimId: "web-1",
    verdict: "FAIL",
    reason: '"Buy milk" was gone after a reload.',
    failedStep: 5,
    evidence: [
      { kind: "step", index: 0, description: "Open /", status: "ok" },
      { kind: "step", index: 5, description: "Expect Buy milk still visible", status: "failed" },
      { kind: "screenshot", path: ".tinkr/evidence/web-1-after-reload.png" },
    ],
  },
  {
    claimId: "bot-1",
    verdict: "FAIL",
    reason: "The reminder was saved on Wednesday, not Friday.",
    evidence: [
      { kind: "value", label: "reminder day", expected: "Friday", actual: "Wednesday" },
      { kind: "log", text: "tool call: save_reminder({ day: \"Wednesday\" })" },
    ],
  },
];

let filePath: string;

beforeEach(() => {
  filePath = tmpPath("results");
});

describe("writeResults / readResults", () => {
  it("round-trips results with injected date", async () => {
    const now = new Date("2026-11-30T20:00:00.000Z");
    await writeResults(results, claims, filePath, now);
    const file = await readResults(filePath);
    expect(file.schema).toBe("tinkr-results/1");
    expect(file.generatedAt).toBe("2026-11-30T20:00:00.000Z");
    expect(file.results).toHaveLength(2);
  });

  it("enriches each entry with plain and app from the matching claim", async () => {
    await writeResults(results, claims, filePath, new Date("2026-01-01T00:00:00.000Z"));
    const file = await readResults(filePath);
    const webEntry = file.results.find((r) => r.claimId === "web-1");
    const botEntry = file.results.find((r) => r.claimId === "bot-1");
    expect(webEntry?.plain).toBe("New tasks survive a refresh.");
    expect(webEntry?.app).toBe("web");
    expect(botEntry?.plain).toBe("I moved your reminder to Friday.");
    expect(botEntry?.app).toBe("bot");
  });

  it("preserves failedStep on round-trip", async () => {
    await writeResults(results, claims, filePath, new Date("2026-01-01T00:00:00.000Z"));
    const file = await readResults(filePath);
    const entry = file.results.find((r) => r.claimId === "web-1");
    expect(entry?.failedStep).toBe(5);
  });

  it("preserves evidence items on round-trip", async () => {
    await writeResults(results, claims, filePath, new Date("2026-01-01T00:00:00.000Z"));
    const file = await readResults(filePath);
    const entry = file.results.find((r) => r.claimId === "web-1");
    expect(entry?.evidence).toHaveLength(3);
  });

  it("generatedAt matches the injected date", async () => {
    const now = new Date("2026-06-15T12:00:00.000Z");
    await writeResults(results, claims, filePath, now);
    const file = await readResults(filePath);
    expect(file.generatedAt).toBe(now.toISOString());
  });

  it("throws on read when schema field is wrong", async () => {
    const path = tmpPath("bad-schema");
    const bad = JSON.stringify({
      schema: "tinkr-results/99",
      generatedAt: "2026-01-01T00:00:00.000Z",
      results: [],
    });
    const { promises: fs } = await import("node:fs");
    await fs.writeFile(path, bad, "utf-8");
    await expect(readResults(path)).rejects.toThrow();
  });

  it("carries source through and defaults it to agent", async () => {
    const withSaved: Claim[] = [claims[0]!, { ...claims[1]!, source: "saved" }];
    await writeResults(results, withSaved, filePath, new Date("2026-01-01T00:00:00.000Z"));
    const file = await readResults(filePath);
    expect(file.results.map((r) => r.source)).toEqual(["agent", "saved"]);
  });
});

describe("clue evidence in the results file", () => {
  it("round-trips a clue item", async () => {
    const withClue: Result = {
      ...results[0]!,
      evidence: [...results[0]!.evidence, { kind: "clue", source: "storage", text: "Nothing was saved." }],
    };
    const p = tmpPath("clue");
    await writeResults([withClue], claims, p, new Date("2026-11-30T20:00:00.000Z"));
    expect((await readResults(p)).results[0]!.evidence.at(-1)).toEqual({ kind: "clue", source: "storage", text: "Nothing was saved." });
  });
});
