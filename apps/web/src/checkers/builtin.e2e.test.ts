// End-to-end: the built-in checks against a tiny fixture app in a temp folder on a free port.
// Skipped unless TINKR_RUN_E2E=true.

import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { extractClaims } from "@tinkr/claims";
import type { Result } from "@tinkr/verifier";
import { builtinLibrary } from "../builtins.js";
import { runWebChecks } from "../checkers.js";
import { NOT_RUNNING } from "./app-url.js";
import { serveFixtureApp, writeFixtureApp } from "./fixture-app.js";
import type { FixtureApp } from "./fixture-app.js";

const run = process.env.TINKR_RUN_E2E === "true";

describe.skipIf(!run)("built-in checks e2e: a fixture app", () => {
  let dir: string;
  let app: FixtureApp;
  const here = process.cwd();
  const savedUrl = process.env.TINKR_WEB_URL;

  beforeAll(async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "tinkr-fixture-"));
    await writeFixtureApp(dir);
    app = await serveFixtureApp(dir);
    process.env.TINKR_WEB_URL = app.url;
    process.chdir(dir); // evidence (screenshots) is written under the current folder
  });
  afterAll(async () => {
    process.chdir(here);
    process.env.TINKR_WEB_URL = savedUrl;
    await app.close();
    await rm(dir, { recursive: true, force: true });
  });

  async function check(sentence: string): Promise<Result> {
    const { claims } = extractClaims(sentence, "web", builtinLibrary);
    expect(claims).toHaveLength(1);
    const [result] = await runWebChecks(claims, { ports: [] });
    return result!;
  }

  const cases: [string, "PASS" | "FAIL" | "COULDNT_CHECK", RegExp | null][] = [
    ["I added a Save button.", "PASS", null],
    ["The Save button works.", "PASS", null],
    ["The Save button now saves your notes.", "COULDNT_CHECK", /^I found the Save button and clicking it didn't break anything, but I can't tell if it saves your notes\.$/],
    ["The Settings page works.", "PASS", null],
    ["There's now a Settings page.", "PASS", null],
    ["The Broken button works.", "FAIL", /caused an error/],
    ["I added an Export button.", "FAIL", /^I looked through 2 pages of your app and couldn't find a button called \u201cExport\u201d\.$/],
    ["The app loads now.", "PASS", null],
  ];
  it.each(cases)("%s -> %s", async (sentence, verdict, reason) => {
    const r = await check(sentence);
    expect(r.verdict).toBe(verdict);
    expect(r.checker).toBe("grandma");
    if (reason) expect(r.reason).toMatch(reason);
  }, 60000);

  it("the Broken button's failure carries the error as a clue and a screenshot", async () => {
    const r = await check("The Broken button works.");
    const clues = r.evidence.filter((e) => e.kind === "clue").map((e) => (e.kind === "clue" ? e.text : ""));
    expect(clues.some((t) => /The page showed an error: .*the Broken button has a bug/.test(t))).toBe(true);
    expect(r.evidence.some((e) => e.kind === "screenshot")).toBe(true);
  }, 60000);

  it("never presses Delete: COULDNT_CHECK for 'works', PASS for 'added'", async () => {
    const works = await check("The Delete button works.");
    expect(works.verdict).toBe("COULDNT_CHECK");
    expect(works.reason).toBe("I found the Delete button but didn't press it, so I can't say what it does.");
    const added = await check("I added a Delete button.");
    expect(added.verdict).toBe("PASS");
    expect(app.deletePresses()).toBe(0);
  }, 60000);

  it("'Export' is not found on any page and the pages tried are step items", async () => {
    const r = await check("I added an Export button.");
    const looked = r.evidence.filter((e) => e.kind === "step" && /^Look for a button called/.test(e.description));
    expect(looked.map((e) => e.kind === "step" && e.description)).toEqual(["Look for a button called \u201cExport\u201d on 2 pages of your app"]);
  }, 60000);

  it("the app isn't running: every browser claim is COULDNT_CHECK with one plain reason", async () => {
    const closed = await serveFixtureApp(dir);
    const url = closed.url;
    await closed.close();
    process.env.TINKR_WEB_URL = url;
    try {
      const { claims } = extractClaims("The app loads now. I added a Save button.", "web", builtinLibrary);
      const results = await runWebChecks(claims, { ports: [] });
      expect(results).toHaveLength(2);
      for (const r of results) {
        expect(r.verdict).toBe("COULDNT_CHECK");
        expect(r.reason).toBe(NOT_RUNNING);
      }
    } finally {
      process.env.TINKR_WEB_URL = app.url;
    }
  }, 60000);

  it("uses another common port when the configured one is closed, and says so", async () => {
    const r = await (async () => {
      const { claims } = extractClaims("The app loads now.", "web", builtinLibrary);
      process.env.TINKR_WEB_URL = "http://localhost:9"; // nothing listens on the discard port
      try {
        return (await runWebChecks(claims, { ports: [app.port] }))[0]!;
      } finally {
        process.env.TINKR_WEB_URL = app.url;
      }
    })();
    expect(r.verdict).toBe("PASS");
    expect(r.evidence.some((e) => e.kind === "log" && /wasn't answering at http:\/\/localhost:9, so I used http:\/\/localhost:\d+/.test(e.text))).toBe(true);
  }, 60000);
});
