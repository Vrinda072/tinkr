// schemas.test.ts — boundary validation for Claim and Observation (task 1.3)

import { describe, expect, it } from "vitest";
import { ClaimSchema, EvidenceItemSchema, ObservationSchema } from "./schemas.js";

describe("ClaimSchema", () => {
  it("parses a valid claim", () => {
    const result = ClaimSchema.safeParse({
      id: "web-1",
      app: "web",
      plain: "Sign-up works.",
      check: { type: "FEATURE" },
    });
    expect(result.success).toBe(true);
  });

  it("parses a bot claim", () => {
    const result = ClaimSchema.safeParse({
      id: "bot-1",
      app: "bot",
      plain: "I moved your reminder to Friday.",
      check: { type: "BOT_STATE" },
    });
    expect(result.success).toBe(true);
  });

  it("fails when id is missing", () => {
    const result = ClaimSchema.safeParse({
      app: "web",
      plain: "Something",
      check: {},
    });
    expect(result.success).toBe(false);
  });

  it("fails when plain is empty", () => {
    const result = ClaimSchema.safeParse({ id: "x", app: "web", plain: "", check: {} });
    expect(result.success).toBe(false);
  });

  it("fails when id is empty", () => {
    const result = ClaimSchema.safeParse({ id: "", app: "web", plain: "hi", check: {} });
    expect(result.success).toBe(false);
  });

  it("fails for an unknown app value", () => {
    const result = ClaimSchema.safeParse({
      id: "x",
      app: "desktop",
      plain: "Done",
      check: {},
    });
    expect(result.success).toBe(false);
  });

  it("allows check to be any value (opaque to verifier)", () => {
    const result = ClaimSchema.safeParse({ id: "x", app: "bot", plain: "Done", check: null });
    expect(result.success).toBe(true);
  });
});

describe("EvidenceItemSchema", () => {
  it("parses a screenshot item", () => {
    const r = EvidenceItemSchema.safeParse({ kind: "screenshot", path: ".tinkr/ev/a.png" });
    expect(r.success).toBe(true);
  });

  it("parses a step item", () => {
    const r = EvidenceItemSchema.safeParse({
      kind: "step",
      index: 0,
      description: "Open /",
      status: "ok",
    });
    expect(r.success).toBe(true);
  });

  it("parses a value item", () => {
    const r = EvidenceItemSchema.safeParse({
      kind: "value",
      label: "day",
      expected: "Friday",
      actual: "Wednesday",
    });
    expect(r.success).toBe(true);
  });

  it("parses a log item", () => {
    const r = EvidenceItemSchema.safeParse({ kind: "log", text: "tool call: save()" });
    expect(r.success).toBe(true);
  });

  it("rejects an unknown kind", () => {
    const r = EvidenceItemSchema.safeParse({ kind: "video", path: "x.mp4" });
    expect(r.success).toBe(false);
  });

  it("rejects screenshot with empty path", () => {
    const r = EvidenceItemSchema.safeParse({ kind: "screenshot", path: "" });
    expect(r.success).toBe(false);
  });
});

describe("ObservationSchema", () => {
  it("parses a valid passing observation", () => {
    const r = ObservationSchema.safeParse({
      claimId: "web-1",
      ok: true,
      items: [{ kind: "step", index: 0, description: "Open /", status: "ok" }],
    });
    expect(r.success).toBe(true);
  });

  it("parses an observation with empty items", () => {
    const r = ObservationSchema.safeParse({ claimId: "web-1", ok: false, items: [] });
    expect(r.success).toBe(true);
  });

  it("fails with an unknown evidence kind in items", () => {
    const r = ObservationSchema.safeParse({
      claimId: "x",
      ok: false,
      items: [{ kind: "video", path: "x.mp4" }],
    });
    expect(r.success).toBe(false);
  });
});

describe("clue evidence item", () => {
  it("is accepted with a known source and rejects an unknown one", () => {
    expect(EvidenceItemSchema.safeParse({ kind: "clue", source: "storage", text: "x" }).success).toBe(true);
    expect(EvidenceItemSchema.safeParse({ kind: "clue", source: "guess", text: "x" }).success).toBe(false);
  });
});
