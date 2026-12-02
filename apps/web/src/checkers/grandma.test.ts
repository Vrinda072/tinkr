// Unit tests for the Grandma checker. No browser is launched: the
// non-local URL guard fires before Playwright starts (R8.1, task 2.2).

import { describe, expect, it, afterEach } from "vitest";
import type { Claim, CheckContext } from "@tinkr/verifier";
import { grandmaChecker, safeBaseUrl } from "./grandma.js";

const ctx: CheckContext = { timeoutMs: 5000 };

function webClaim(check: unknown = { type: "FEATURE", steps: [] }): Claim {
  return { id: "web-1", app: "web", plain: "New tasks survive a refresh.", check };
}

describe("safeBaseUrl", () => {
  it("allows localhost", () => {
    expect(safeBaseUrl("http://localhost:5173")).toBe(true);
  });

  it("allows 127.0.0.1", () => {
    expect(safeBaseUrl("http://127.0.0.1:5173")).toBe(true);
  });

  it("rejects a public host", () => {
    expect(safeBaseUrl("https://example.com")).toBe(false);
  });

  it("rejects a non-http protocol and garbage", () => {
    expect(safeBaseUrl("file:///etc/passwd")).toBe(false);
    expect(safeBaseUrl("not a url")).toBe(false);
  });
});

describe("grandma observe safety", () => {
  const original = process.env.TINKR_WEB_URL;

  afterEach(() => {
    if (original === undefined) delete process.env.TINKR_WEB_URL;
    else process.env.TINKR_WEB_URL = original;
  });

  it("throws for a non-local base URL (never returns an observation)", async () => {
    process.env.TINKR_WEB_URL = "https://example.com";
    await expect(grandmaChecker.observe(webClaim(), ctx)).rejects.toThrow(
      "refusing to run against a non-local URL in this build",
    );
  });

  it("throws for an invalid FEATURE check body", async () => {
    process.env.TINKR_WEB_URL = "http://localhost:5173";
    await expect(grandmaChecker.observe(webClaim({ type: "FEATURE" }), ctx)).rejects.toThrow(
      "invalid FEATURE check",
    );
  });
});

describe("grandma canCheck", () => {
  it("accepts web FEATURE claims", () => {
    expect(grandmaChecker.canCheck(webClaim())).toBe(true);
  });

  it("rejects bot claims and non-FEATURE web checks", () => {
    expect(grandmaChecker.canCheck({ ...webClaim(), app: "bot" })).toBe(false);
    expect(grandmaChecker.canCheck(webClaim({ type: "OTHER" }))).toBe(false);
  });
});
