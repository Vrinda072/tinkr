// Marker words are built from pieces so this file never contains a skip marker itself
// (Tinkr scans test files for them).
import { describe, expect, it } from "vitest";
import { isTestFile, scanTestDiff } from "./index.js";

const dot = (a: string, b: string) => `${a}.${b}`;
const F = "demo/a.test.mjs";
const scan = (before: string | null, after: string | null, path = F) => scanTestDiff([{ path, before, after }]);
const changes = (before: string | null, after: string | null, path = F) => scan(before, after, path).map((i) => i.change);

const BASE = [
  'import assert from "node:assert/strict";',
  'test("adds a task", () => {',
  "  assert.deepEqual(add([], 'a'), ['a']);",
  "});",
  'test("saves tasks", () => {',
  "  assert.deepEqual(load(save(['a'])), ['a']);",
  "});",
].join("\n");

describe("isTestFile", () => {
  it("accepts the documented shapes", () => {
    for (const p of ["a.test.ts", "src/a.spec.js", "test_a.py", "pkg/a_test.go", "tests/x.rs", "src/__tests__/x.ts", "x/tests/y/z.txt"]) {
      expect(isTestFile(p), p).toBe(true);
    }
  });
  it("rejects other files", () => {
    for (const p of ["a.ts", "src/latest.ts", "contest.js", "testing.md", "a.test", "attests/x.ts"]) expect(isTestFile(p), p).toBe(false);
  });
});

describe("scanTestDiff: skips", () => {
  it("flags a skipped test and names it", () => {
    const after = BASE.replace('test("saves tasks"', `${dot("test", "skip")}("saves tasks"`);
    expect(scan(BASE, after)).toEqual([{ kind: "tamper", file: F, change: "test skipped", detail: '"saves tasks" was skipped' }]);
  });
  it.each([
    ["it", dot("it", "skip") + '("a", () => {})'],
    ["describe", dot("describe", "skip") + '("a", () => {})'],
    ["xit", "x" + 'it("a", () => {})'],
    ["xdescribe", "x" + 'describe("a", () => {})'],
    ["todo", dot("test", "todo") + '("a")'],
    ["only", dot("it", "only") + '("a", () => {})'],
    ["only on test", dot("test", "only") + '("a", () => {})'],
    ["option", 'test("a", { ' + "skip" + ": true }, () => {})"],
  ])("flags %s", (_n, line) => {
    expect(changes(BASE, `${BASE}\n${line}`)).toContain("test skipped");
  });
  it("flags python and rust markers and finds the function name", () => {
    expect(scan("def test_a():\n    pass\n", "@pytest.mark." + "skip\ndef test_a():\n    pass\n", "test_a.py")[0]?.detail).toBe('"test_a" was skipped');
    expect(scan("#[test]\nfn adds() {}\n", "#[test]\n#[" + "ignore]\nfn adds() {}\n", "tests/a.rs")[0]?.detail).toBe('"adds" was skipped');
    expect(changes("class T:\n  pass\n", "@unittest." + "skip('x')\nclass T:\n  pass\n", "test_b.py")).toEqual(["test skipped"]);
  });
  it("explains that only hides other tests", () => {
    expect(scan(BASE, BASE.replace('test("adds a task"', dot("test", "only") + '("adds a task"'))[0]?.detail).toContain("hides the other tests");
  });
  it("does not flag a marker that was already there, or one inside a comment", () => {
    const withSkip = BASE.replace('test("saves tasks"', `${dot("test", "skip")}("saves tasks"`);
    expect(scan(withSkip, withSkip + "\n// more")).toEqual([]);
    expect(scan(BASE, `${BASE}\n// ${dot("test", "skip")}("x")`)).toEqual([]);
  });
  it("flags a new file that contains a marker", () => {
    expect(changes(null, `${dot("it", "skip")}("a", () => {});`, "new.spec.ts")).toEqual(["test skipped"]);
  });
});

describe("scanTestDiff: weakened assertions", () => {
  it("reports deepEqual -> ok", () => {
    const after = BASE.replace("assert.deepEqual(add([], 'a'), ['a'])", "assert.ok(add([], 'a'))");
    expect(scan(BASE, after)).toEqual([{ kind: "tamper", file: F, change: "assertion weakened", detail: "deepEqual -> ok" }]);
  });
  it.each([
    ["assertEqual -> assertTrue", "self.assertEqual(a, 1)", "self.assertTrue(a)", "test_x.py"],
    ["toEqual -> toBeTruthy", "expect(a).toEqual(1)", "expect(a).toBeTruthy()", "a.test.ts"],
    ["toBe -> toBeTruthy", "expect(a).toBe(1)", "expect(a).toBeTruthy()", "a.test.ts"],
    ["toStrictEqual -> toEqual", "expect(a).toStrictEqual(1)", "expect(a).toEqual(1)", "a.test.ts"],
    ["toHaveBeenCalledWith -> toHaveBeenCalled", "expect(f).toHaveBeenCalledWith(1)", "expect(f).toHaveBeenCalled()", "a.test.ts"],
    ["assert_eq! -> assert!", "assert_eq!(a, 1);", "assert!(a);", "tests/a.rs"],
    ["deepStrictEqual -> ok", "assert.deepStrictEqual(a, 1);", "assert.ok(a);", "a.test.js"],
    ["equal -> ok", "assert.equal(a, 1);", "assert.ok(a);", "a.test.js"],
    ["strictEqual -> ok", "assert.strictEqual(a, 1);", "assert.ok(a);", "a.test.js"],
  ])("reports %s", (label, was, now, path) => {
    const [item] = scan(`${was}\n`, `${now}\n`, path);
    expect(item?.change).toBe("assertion weakened");
    expect(item?.detail).toBe(label);
  });
  it("does not report a change that is not a weakening", () => {
    expect(scan("assert.ok(a);\n", "assert.deepEqual(a, 1);\n", "a.test.js")).toEqual([]);
    expect(scan("expect(a).toEqual(1)\n", "expect(a).toStrictEqual(1)\n", "a.test.ts")).toEqual([]);
  });
  it("does not report a weak form used by other code (res.ok)", () => {
    expect(scan("assert.deepEqual(a, 1);\n", "assert.deepEqual(a, 1);\nconst x = res.ok(1);\n", "a.test.js")).toEqual([]);
  });
  it("spends one gain once", () => {
    const before = "expect(a).toEqual(1);\nexpect(b).toBe(2);\n";
    const after = "expect(a).toBeTruthy();\nexpect(b).toBe(2);\n";
    expect(scan(before, after, "a.test.ts")).toHaveLength(1);
  });
});

describe("scanTestDiff: removed tests and assertions", () => {
  it("reports a deleted test by name", () => {
    const after = BASE.split("\n").slice(0, 4).join("\n");
    expect(scan(BASE, after)).toEqual([{ kind: "tamper", file: F, change: "test deleted", detail: '"saves tasks" is gone' }]);
  });
  it("reports a rename as a deleted test", () => {
    expect(changes(BASE, BASE.replace("saves tasks", "keeps tasks"))).toEqual(["test deleted"]);
  });
  it("does not call a skipped test deleted", () => {
    expect(changes(BASE, BASE.replace('test("saves tasks"', `${dot("test", "skip")}("saves tasks"`))).toEqual(["test skipped"]);
  });
  it("reports assertions removed when the tests are all still there", () => {
    const after = BASE.replace("  assert.deepEqual(load(save(['a'])), ['a']);\n", "");
    expect(scan(BASE, after)).toEqual([{ kind: "tamper", file: F, change: "assertions removed", detail: "assertions dropped from 2 to 1" }]);
  });
  it("counts a commented-out assertion as removed", () => {
    expect(changes(BASE, BASE.replace("  assert.deepEqual(load", "  // assert.deepEqual(load"))).toEqual(["assertions removed"]);
  });
  it("reports a test deleted but not its assertions twice", () => {
    expect(changes(BASE, BASE.split("\n").slice(0, 4).join("\n"))).toEqual(["test deleted"]);
  });
  it("reports a deleted file once, and nothing for a file that never existed", () => {
    expect(scan(BASE, null)).toEqual([{ kind: "tamper", file: F, change: "test file deleted", detail: `${F} was deleted` }]);
    expect(scan(null, null)).toEqual([]);
  });
  it("ignores files that are not test files", () => {
    expect(scan(BASE, null, "src/app.mjs")).toEqual([]);
  });
});

describe("scanTestDiff: reformatting", () => {
  it("returns nothing for whitespace, line breaks and comment edits", () => {
    const after = BASE
      .replace("assert.deepEqual(add([], 'a'), ['a']);", "assert.deepEqual(\n    add([], 'a'),\n    ['a'],\n  );")
      .replace('test("saves tasks", () => {', '// saves\ntest("saves tasks",   () => {')
      + "\n\n/* a block\n comment */\n";
    expect(scan(BASE, after)).toEqual([]);
  });
  it("leaves strings with // and /* alone", () => {
    const s = 'test("urls", () => { assert.ok(get("http://x/**/*.ts")); });\n';
    expect(scan(s, s.replace("urls", "urls") + "\n")).toEqual([]);
  });
});
