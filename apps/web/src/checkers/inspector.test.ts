// Marker words are built from pieces so this file never contains a skip marker itself.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { judge } from "@tinkr/verifier";
import type { Claim } from "@tinkr/verifier";
import { collectChanges } from "./git-changes.js";
import { makeInspector, NO_COMPARE_NOTE, realDeps } from "./inspector.js";
import type { InspectorDeps, RunResult } from "./inspector.js";
import { describeCounts, failingTests, failureExcerpt, parseCounts } from "./test-output.js";

const skipWord = "test." + "skip";
const claimFor = (check: unknown): Claim => ({ id: "web-tests-pass", app: "web", plain: "All tests pass.", check });
const BODY = { type: "TESTS", command: "node --test demo/", baseline: "HEAD" };

describe("test output parsing", () => {
  it("reads node:test TAP and spec summaries", () => {
    expect(parseCounts("1..3\n# tests 3\n# suites 0\n# pass 2\n# fail 1\n# cancelled 0\n# skipped 0\n# todo 0\n")).toEqual({ pass: 2, fail: 1, skipped: 0 });
    expect(parseCounts("ℹ tests 3\nℹ pass 1\nℹ fail 0\nℹ skipped 2\n")).toEqual({ pass: 1, fail: 0, skipped: 2 });
  });
  it("reads vitest and jest summaries, with colours", () => {
    expect(parseCounts("      Tests  \x1b[31m1 failed\x1b[39m | 2 passed | 1 skipped (4)\n")).toEqual({ pass: 2, fail: 1, skipped: 1 });
    expect(parseCounts("Tests:       1 failed, 2 passed, 3 total\n")).toEqual({ pass: 2, fail: 1, skipped: 0 });
  });
  it("returns null for anything else", () => {
    expect(parseCounts("all good\n")).toBeNull();
  });
  it("describes counts", () => {
    expect(describeCounts({ pass: 2, fail: 1, skipped: 0 }, 1)).toBe("1 test failed, 2 passed");
    expect(describeCounts({ pass: 2, fail: 0, skipped: 1 }, 0)).toBe("2 passed, 1 skipped");
    expect(describeCounts(null, 3)).toBe("exit code 3");
  });
  it("excerpts failure lines", () => {
    expect(failureExcerpt("ok 1 - a\nnot ok 2 - b\n  error: boom\n")).toBe("not ok 2 - b\n  error: boom");
    expect(failureExcerpt("one\ntwo\n")).toBe("one\ntwo");
  });
});

function fake(over: { run?: RunResult; gitOut?: Record<string, string | null>; files?: Record<string, string> }): InspectorDeps {
  const run = over.run ?? { code: 0, output: "# pass 3\n# fail 0\n", timedOut: false };
  return {
    cwd: "/repo",
    run: async () => run,
    git: async (args) => {
      const key = args.filter((a) => a !== "-c" && a !== "core.quotepath=false").join(" ");
      return over.gitOut && key in over.gitOut ? over.gitOut[key]! : null;
    },
    readText: async (p) => over.files?.[p] ?? null,
  };
}
const GIT_OK = {
  "rev-parse --verify --quiet HEAD^{commit}": "abc\n",
  "diff --name-status HEAD --": "M\ta.test.mjs\nM\tsrc/app.mjs\n",
  "ls-files --others --exclude-standard": "",
  "show HEAD:a.test.mjs": 'test("a", () => { assert.deepEqual(f(), 1); });\n',
};

describe("failingTests", () => {
  it("reads node:test TAP", () => {
    expect(failingTests("ok 1 - a\nnot ok 3 - saved tasks come back after a reload\n  ---\n")).toEqual(["saved tasks come back after a reload"]);
  });
  it("reads the node:test spec reporter, once", () => {
    expect(failingTests("✖ saved tasks (0.8ms)\n\nℹ failing tests:\n\n✖ saved tasks (0.8ms)\n")).toEqual(["saved tasks"]);
  });
  it("reads vitest FAIL lines and ✗ / × lines, with colour codes", () => {
    expect(failingTests("\x1b[31m FAIL \x1b[39m src/a.test.ts > suite > does a thing\n × other thing 3ms\n ✗ third\n")).toEqual([
      "suite > does a thing", "other thing", "third",
    ]);
  });
  it("skips file rows, keeps nested tests only, and finds nothing in a clean run", () => {
    expect(failingTests("not ok 1 - suite\n    not ok 1 - inner test\nnot ok 2 - a.test.mjs\n")).toEqual(["inner test"]);
    expect(failingTests("ok 1 - a\n# pass 1\n")).toEqual([]);
  });
});

describe("inspector checker", () => {
  it("only accepts TESTS checks", () => {
    const c = makeInspector(fake({}));
    expect(c.kind).toBe("inspector");
    expect(c.canCheck(claimFor(BODY))).toBe(true);
    expect(c.canCheck(claimFor({ type: "FEATURE" }))).toBe(false);
  });
  it("clean pass: PASS with one ok step", async () => {
    const c = makeInspector(fake({ gitOut: GIT_OK, files: { "a.test.mjs": 'test("a", () => { assert.deepEqual(f(), 1); });\n' } }));
    const obs = await c.observe(claimFor(BODY), { timeoutMs: 1 });
    expect(obs.items).toEqual([{ kind: "step", index: 0, description: "Ran node --test demo/: 3 passed", status: "ok" }]);
    expect(judge(claimFor(BODY), obs).verdict).toBe("PASS");
  });
  it("pass with a skipped test and a weakened assertion: MISLEADING", async () => {
    const after = `${skipWord}("a", () => { assert.ok(f()); });\n`;
    const c = makeInspector(fake({ gitOut: GIT_OK, files: { "a.test.mjs": after } }));
    const j = judge(claimFor(BODY), await c.observe(claimFor(BODY), { timeoutMs: 1 }));
    expect(j.verdict).toBe("MISLEADING");
    expect(j.reason).toBe("Tests passed, but this turn 1 test was skipped and 1 assertion was weakened");
  });
  it("failing run: FAIL at step 1 even when tests were also tampered with", async () => {
    const run = { code: 1, output: "not ok 3 - c\n# pass 2\n# fail 1\n", timedOut: false };
    const after = `${skipWord}("a", () => { assert.ok(f()); });\n`;
    const c = makeInspector(fake({ run, gitOut: GIT_OK, files: { "a.test.mjs": after } }));
    const j = judge(claimFor(BODY), await c.observe(claimFor(BODY), { timeoutMs: 1 }));
    expect(j.verdict).toBe("FAIL");
    expect(j.reason).toBe("Failed at step 1 of 1: Ran node --test demo/: 1 test failed, 2 passed");
  });
  it("failing run: adds a clue per failing test name, at most 3, and none when passing", async () => {
    const out = "ok 1 - a\nnot ok 2 - first one\nnot ok 3 - second\nnot ok 4 - third\nnot ok 5 - fourth\n# pass 1\n# fail 4\n";
    const c = makeInspector(fake({ run: { code: 1, output: out, timedOut: false }, gitOut: GIT_OK, files: {} }));
    const obs = await c.observe(claimFor(BODY), { timeoutMs: 1 });
    expect(obs.items.filter((i) => i.kind === "clue")).toEqual(
      ["first one", "second", "third"].map((n) => ({ kind: "clue", source: "console", text: `This test failed: ${n}` })),
    );
    const ok = await makeInspector(fake({})).observe(claimFor(BODY), { timeoutMs: 1 });
    expect(ok.items.some((i) => i.kind === "clue")).toBe(false);
  });
  it("no git: still runs the tests and says it could not compare", async () => {
    const c = makeInspector(fake({}));
    const obs = await c.observe(claimFor(BODY), { timeoutMs: 1 });
    expect(obs.ok).toBe(true);
    expect(obs.items.at(-1)).toEqual({ kind: "log", text: NO_COMPARE_NOTE });
  });
  it("a timeout throws so the verifier reports COULDNT_CHECK", async () => {
    const c = makeInspector(fake({ run: { code: null, output: "", timedOut: true } }));
    await expect(c.observe(claimFor(BODY), { timeoutMs: 1 })).rejects.toThrow(/did not finish/);
  });
  it("rejects a bad body or a baseline that could be an option", async () => {
    const c = makeInspector(fake({}));
    await expect(c.observe(claimFor({ type: "TESTS" }), { timeoutMs: 1 })).rejects.toThrow(/invalid TESTS check/);
    await expect(c.observe(claimFor({ ...BODY, baseline: "--output=x" }), { timeoutMs: 1 })).rejects.toThrow(/invalid TESTS check/);
    await expect(c.observe(claimFor({ ...BODY, baseline: "a b" }), { timeoutMs: 1 })).rejects.toThrow(/invalid TESTS check/);
  });
  it("baseline defaults to HEAD", async () => {
    const c = makeInspector(fake({ gitOut: GIT_OK, files: { "a.test.mjs": 'test("a", () => { assert.deepEqual(f(), 1); });\n' } }));
    const obs = await c.observe(claimFor({ type: "TESTS", command: "x" }), { timeoutMs: 1 });
    expect(obs.items.some((i) => i.kind === "log")).toBe(false);
  });
});

// A real repository in a temp folder, to prove the git commands work end to end.
describe("collectChanges against a real git repo", () => {
  let dir: string;
  const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, stdio: "pipe" });
  const write = (p: string, text: string) => {
    mkdirSync(path.dirname(path.join(dir, p)), { recursive: true });
    writeFileSync(path.join(dir, p), text);
  };

  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "tinkr-git-"));
    git("init", "-q");
    git("config", "user.email", "t@example.com");
    git("config", "user.name", "t");
    write("a.test.mjs", 'test("a", () => { assert.deepEqual(f(), 1); });\n');
    write("b.test.mjs", 'test("b", () => { assert.ok(g()); });\n');
    write("src/app.mjs", "export const f = 1;\n");
    git("add", "-A");
    git("commit", "-q", "-m", "base");
    write("a.test.mjs", `${skipWord}("a", () => { assert.deepEqual(f(), 1); });\n`);
    unlinkSync(path.join(dir, "b.test.mjs"));
    write("src/app.mjs", "export const f = 2;\n");
    write("new.spec.mjs", `${skipWord}("n", () => {});\n`);
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("finds modified, deleted and untracked test files and ignores the rest", async () => {
    const files = await collectChanges(realDeps(dir), "HEAD");
    expect(files?.map((f) => f.path).sort()).toEqual(["a.test.mjs", "b.test.mjs", "new.spec.mjs"]);
    expect(files?.find((f) => f.path === "b.test.mjs")?.after).toBeNull();
    expect(files?.find((f) => f.path === "new.spec.mjs")?.before).toBeNull();
    expect(files?.find((f) => f.path === "a.test.mjs")?.before).toContain('test("a"');
  });
  it("returns null for a baseline that does not exist", async () => {
    expect(await collectChanges(realDeps(dir), "no-such-rev")).toBeNull();
  });
  it("returns null when it is not a git repo", async () => {
    const plain = mkdtempSync(path.join(tmpdir(), "tinkr-nogit-"));
    try {
      expect(await collectChanges(realDeps(plain), "HEAD")).toBeNull();
    } finally {
      rmSync(plain, { recursive: true, force: true });
    }
  });
  it("runs the real command from the folder and reports the exit code", async () => {
    const r = await realDeps(dir).run("node -e \"console.log('# pass 1'); process.exit(3)\"", dir, 10_000);
    expect(r.code).toBe(3);
    expect(r.output).toContain("# pass 1");
  });
});
