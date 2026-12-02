import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Claim } from "@tinkr/verifier";
import { NOT_RUNNING } from "./checkers/app-url.js";
import { makeInspector } from "./checkers/inspector.js";
import { NO_TEST_COMMAND } from "./checkers/detect-tests.js";
import { runWebChecks } from "./checkers.js";

const saved = process.env.TINKR_WEB_URL;
afterEach(() => { process.env.TINKR_WEB_URL = saved; });

const claim = (id: string, check: unknown): Claim => ({ id, app: "web", plain: id, check });

describe("runWebChecks when the app isn't running", () => {
  it("makes every browser claim COULDNT_CHECK with one plain reason, and starts no browser", async () => {
    process.env.TINKR_WEB_URL = "http://localhost:3000";
    const probed: string[] = [];
    const claims = [
      claim("a", { type: "APP_LOADS" }),
      claim("b", { type: "FIND_AND_TRY", name: "Save", kind: "button" }),
      claim("c", { type: "FEATURE", steps: [{ do: "goto", path: "/" }] }),
      claim("d", { type: "NO_CHECK" }),
    ];
    const results = await runWebChecks(claims, { probe: async (u) => (probed.push(u), false) });
    expect(results.map((r) => r.claimId)).toEqual(["a", "b", "c", "d"]);
    for (const r of results.slice(0, 3)) {
      expect(r).toMatchObject({ verdict: "COULDNT_CHECK", reason: NOT_RUNNING, checker: "grandma" });
      expect(r.evidence).toEqual([{ kind: "log", text: expect.stringContaining("http://localhost:3000") }]);
    }
    expect(results[3]!.reason).toBe("Tinkr doesn't have a check for this yet.");
    expect(probed).toContain("http://localhost:5173");
  });

  it("the sentence tells the person how to start the app", () => {
    expect(NOT_RUNNING).toBe(
      "Your app isn't running, so I couldn't try this. Start it (for example: npm run dev) and Tinkr will check again next time.",
    );
  });
});

describe("the tests check with the command 'auto'", () => {
  let dir: string | undefined;
  afterEach(async () => { if (dir) await rm(dir, { recursive: true, force: true }); dir = undefined; });

  const deps = (cwd: string, ran: string[]) => ({
    cwd,
    run: async (command: string) => (ran.push(command), { code: 0, output: "# pass 3\n# fail 0\n", timedOut: false }),
    git: async () => null,
    readText: async () => null,
  });

  it("says plainly that it couldn't find a test command, and runs nothing", async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "tinkr-auto-"));
    const ran: string[] = [];
    const checker = makeInspector(deps(dir, ran));
    const obs = await checker.observe(claim("t", { type: "TESTS", command: "auto" }), { timeoutMs: 1000 });
    expect(obs).toMatchObject({ ok: true, plainReason: NO_TEST_COMMAND });
    expect(ran).toEqual([]);
  });

  it("runs the detected command (and still scans for tampering)", async () => {
    dir = await mkdtemp(path.join(os.tmpdir(), "tinkr-auto-"));
    const { writeFile } = await import("node:fs/promises");
    await writeFile(path.join(dir, "package.json"), JSON.stringify({ scripts: { test: "vitest run" } }));
    const ran: string[] = [];
    const obs = await makeInspector(deps(dir, ran)).observe(claim("t", { type: "TESTS", command: "auto" }), { timeoutMs: 1000 });
    expect(ran).toEqual(["npm test"]);
    expect(obs.ok).toBe(true);
    expect(obs.plainReason).toBeUndefined();
    expect(obs.items.some((i) => i.kind === "log" && /compare/.test(i.text))).toBe(true); // the tamper scan ran (no git here)
  });
});
