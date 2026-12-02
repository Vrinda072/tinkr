import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { scanTestDiff } from "./index.js";

// Lines that can never contain a marker, an assertion or a test name.
const arbLine = fc.stringOf(fc.constantFrom(..."abcdefghij klmnop=;{}()0123456789".split("")), { maxLength: 30 })
  .filter((l) => !/(?:assert|expect|test|it|skip|only|ok|equal|todo|ignore)/i.test(l));
const arbText = fc.array(arbLine, { maxLength: 12 }).map((ls) => ls.join("\n"));
const arbPath = fc.constantFrom("a.test.ts", "src/b.spec.js", "test_c.py", "d_test.go", "tests/e.rs", "x/__tests__/f.mjs");

const dot = (a: string, b: string) => `${a}.${b}`;
const MARKERS = [
  dot("test", "skip") + '("n", () => {});',
  dot("it", "skip") + '("n", () => {});',
  dot("describe", "skip") + '("n", () => {});',
  "x" + 'it("n", () => {});',
  "x" + 'describe("n", () => {});',
  dot("test", "todo") + '("n");',
  dot("it", "only") + '("n", () => {});',
  dot("test", "only") + '("n", () => {});',
  "@pytest.mark." + "skip",
  "@unittest." + "skip",
  "#[" + "ignore]",
];

describe("scanTestDiff properties", () => {
  it("identical before and after yields nothing", () => {
    fc.assert(fc.property(arbPath, arbText, (path, text) => {
      expect(scanTestDiff([{ path, before: text, after: text }])).toEqual([]);
    }));
  });
  it("identical real-looking tests yield nothing", () => {
    const body = 'test("a", () => {\n  assert.deepEqual(f(), 1);\n  expect(x).toBe(2);\n});\n';
    fc.assert(fc.property(arbText, (extra) => {
      expect(scanTestDiff([{ path: "a.test.ts", before: body + extra, after: body + extra }])).toEqual([]);
    }));
  });
  it("adding a skip marker always yields 'test skipped'", () => {
    fc.assert(fc.property(arbPath, arbText, arbText, fc.constantFrom(...MARKERS), (path, head, tail, marker) => {
      const items = scanTestDiff([{ path, before: `${head}\n${tail}`, after: `${head}\n${marker}\n${tail}` }]);
      expect(items.some((i) => i.change === "test skipped")).toBe(true);
    }));
  });
  it("only files that are not test files yield nothing, whatever the change", () => {
    fc.assert(fc.property(arbText, arbText, (a, b) => {
      expect(scanTestDiff([{ path: "src/app.ts", before: a + MARKERS[0], after: b }])).toEqual([]);
    }));
  });
  it("is deterministic and total", () => {
    fc.assert(fc.property(arbPath, fc.option(fc.string(), { nil: null }), fc.option(fc.string(), { nil: null }), (path, before, after) => {
      const a = scanTestDiff([{ path, before, after }]);
      expect(scanTestDiff([{ path, before, after }])).toEqual(a);
    }));
  });
});
