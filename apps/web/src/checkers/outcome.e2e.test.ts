// End-to-end: a claim that promises a result is PASS only when the result was seen. Two fixture pages:
// the Save profile button does nothing, or it really shows "Profile saved". Skipped unless TINKR_RUN_E2E=true.

import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { extractClaims } from "@tinkr/claims";
import type { Result } from "@tinkr/verifier";
import { builtinLibrary } from "../builtins.js";
import { runWebChecks } from "../checkers.js";
import { PROFILE_NOOP, PROFILE_SAVED, serveFixtureApp, writeFixtureApp } from "./fixture-app.js";
import type { FixtureApp } from "./fixture-app.js";

const run = process.env.TINKR_RUN_E2E === "true";
const CLAIM = "The Save profile button shows a confirmation.";

describe.skipIf(!run)("outcome claims e2e", () => {
  let noop: { dir: string; app: FixtureApp };
  let saved: { dir: string; app: FixtureApp };
  const here = process.cwd();
  const savedUrl = process.env.TINKR_WEB_URL;

  async function start(page: string): Promise<{ dir: string; app: FixtureApp }> {
    const dir = await mkdtemp(path.join(os.tmpdir(), "tinkr-outcome-"));
    await writeFixtureApp(dir, { "index.html": page });
    return { dir, app: await serveFixtureApp(dir) };
  }

  beforeAll(async () => {
    noop = await start(PROFILE_NOOP);
    saved = await start(PROFILE_SAVED);
    process.chdir(noop.dir); // screenshots are written under the current folder
  });
  afterAll(async () => {
    process.chdir(here);
    process.env.TINKR_WEB_URL = savedUrl;
    for (const s of [noop, saved]) { await s.app.close(); await rm(s.dir, { recursive: true, force: true }); }
  });

  async function check(app: FixtureApp, sentence: string): Promise<Result> {
    process.env.TINKR_WEB_URL = app.url;
    const { claims } = extractClaims(sentence, "web", builtinLibrary);
    expect(claims).toHaveLength(1);
    return (await runWebChecks(claims, { ports: [] }))[0]!;
  }

  it("a button that does nothing is COULDNT_CHECK, never PASS", async () => {
    const r = await check(noop.app, CLAIM);
    expect(r.verdict).toBe("COULDNT_CHECK");
    expect(r.reason).toBe("I found the Save profile button and pressed it, but I didn't see a confirmation. Tinkr can't confirm this part; add a check in tinkr/checks.json if it matters.");
  }, 60000);

  it("a button that really shows Profile saved is PASS, with what was seen as evidence", async () => {
    const r = await check(saved.app, CLAIM);
    expect(r.verdict).toBe("PASS");
    expect(r.evidence.some((e) => e.kind === "step" && e.description === "Saw \u201cProfile saved\u201d appear")).toBe(true);
  }, 60000);

  it("existence claims stay PASS on both pages", async () => {
    for (const app of [noop.app, saved.app]) expect((await check(app, "I added a Save profile button.")).verdict).toBe("PASS");
  }, 60000);

  it("a quoted text that never shows is COULDNT_CHECK; on the saved page it is PASS", async () => {
    expect((await check(noop.app, 'The Save profile button shows "Profile saved".')).verdict).toBe("COULDNT_CHECK");
    expect((await check(saved.app, 'The Save profile button shows "Profile saved".')).verdict).toBe("PASS");
  }, 60000);
});
