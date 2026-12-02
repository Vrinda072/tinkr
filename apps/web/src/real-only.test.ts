// runWebCheck stays quiet unless something is really wrong: saved checks run only when they passed last time
// and the app answers; Tinkr's own changed-pages check runs only when the AI says it is done and app files changed.
// No browser is started here: every case either has no app answering or no browser claim.

import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { emptySaved, writeSaved } from "@tinkr/claims";
import type { SavedCheck } from "@tinkr/claims";
import { builtinLibrary } from "./builtins.js";
import { runWebCheck } from "./check.js";
import type { Changed } from "./checkers/changed-hints.js";

const here = process.cwd();
const url = process.env.TINKR_WEB_URL;
let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "tinkr-real-only-"));
  process.chdir(dir);
  await mkdir(".tinkr", { recursive: true });
  process.env.TINKR_WEB_URL = "http://localhost:1";
});
afterEach(async () => {
  process.chdir(here);
  if (url === undefined) delete process.env.TINKR_WEB_URL; else process.env.TINKR_WEB_URL = url;
  await rm(dir, { recursive: true, force: true });
});

const down = { probe: async () => false, ports: [] as number[] };
const up = { probe: async () => true, ports: [] as number[] };
const today = new Date().toISOString().slice(0, 10);
const saved = (id: string, check: unknown, last: SavedCheck["last"] = "PASS", passedAt = today): SavedCheck =>
  ({ id, app: "web", quote: `${id} works`, check, passedAt, last });
const changed = (extra: Partial<Changed> = {}): Changed => ({ files: ["about.html"], pages: [["/about", "/about.html"]], words: [], first: ["/about", "/about.html"], ...extra });
const input = (text: string | null, extra = {}) => ({ library: builtinLibrary, text, source: "test", ...extra });

describe("saved checks, quietly", () => {
  it("skips a saved browser check silently when the app does not answer", async () => {
    await writeSaved({ ...emptySaved(), checks: [saved("web-x", { type: "APP_LOADS" })] });
    const out = await runWebCheck(input(null, { run: down }));
    expect(out.claims).toEqual([]);
    expect(out.results).toEqual([]);
    // ...and the saved check is left exactly as it was, not marked failed or couldn't-check.
    expect(JSON.parse(await readFile(".tinkr/saved-checks.json", "utf-8")).checks[0].last).toBe("PASS");
  });

  it("never reruns a saved check whose last result was FAIL or COULDNT_CHECK", async () => {
    await writeSaved({ ...emptySaved(), checks: [saved("web-a", { type: "APP_LOADS" }, "FAIL"), saved("web-b", { type: "APP_LOADS" }, "COULDNT_CHECK")] });
    const out = await runWebCheck(input(null, { run: up }));
    expect(out.claims).toEqual([]);
  });

  it("drops saved checks older than 14 days", async () => {
    await writeSaved({ ...emptySaved(), checks: [saved("web-old", { type: "APP_LOADS" }, "PASS", "2020-01-01")] });
    const out = await runWebCheck(input(null, { run: up }));
    expect(out.claims).toEqual([]);
    expect(JSON.parse(await readFile(".tinkr/saved-checks.json", "utf-8")).checks).toEqual([]);
  });

  it("reruns a saved check that did not need the app even when the app is down", async () => {
    await writeFile("package.json", JSON.stringify({ scripts: { test: "node -e 0" } }));
    await writeSaved({ ...emptySaved(), checks: [saved("web-tests-pass", { type: "TESTS", command: "node -e 0", baseline: "HEAD" })] });
    const out = await runWebCheck(input(null, { run: down }));
    expect(out.claims.map((c) => c.id)).toEqual(["web-tests-pass"]);
  });
});

describe("Tinkr's own changed-pages check", () => {
  it("is not created when the app does not answer: nothing is said at all", async () => {
    const out = await runWebCheck(input("Done! I fixed the typo.", { run: down, changed: async () => changed() }));
    expect(out.claims.some((c) => c.id === "web-changed-pages")).toBe(false);
    expect(out.results.some((r) => r.claimId === "web-changed-pages")).toBe(false);
  });

  it("is not created when the AI did not say it is done", async () => {
    const out = await runWebCheck(input("For example, you could add a Save button.", { run: up, changed: async () => changed() }));
    expect(out.claims).toEqual([]);
  });

  it("is not created when no app file changed", async () => {
    const out = await runWebCheck(input("Done! I fixed the typo.", { run: up, changed: async () => changed({ files: [], pages: [], first: [] }) }));
    expect(out.claims.some((c) => c.id === "web-changed-pages")).toBe(false);
  });

  it("is not created when git can't say what changed", async () => {
    const out = await runWebCheck(input("Done! I fixed the typo.", { run: up, changed: async () => null }));
    expect(out.claims.some((c) => c.id === "web-changed-pages")).toBe(false);
  });

  it("reaches the companion only for the AI's own claims", async () => {
    // The app is down, so nothing runs; the claims the companion hears about are the AI's ("I fixed ... works").
    let heard: string[] = [];
    await runWebCheck(input("The app loads now.", { run: down, changed: async () => changed(), onClaims: (c: { id: string }[]) => { heard = c.map((x) => x.id); } }));
    expect(heard).toEqual(["web-app-loads"]);
  });
});
