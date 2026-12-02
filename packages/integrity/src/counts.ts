// Assertion counts and test names, for "assertions removed" and "test deleted".

const ASSERTION_PATTERNS: RegExp[] = [
  /(?<![\w$])assert\w*(?:\.\w+)*\s*\(/g, // assert(, assert.ok(, assertEqual(, self.assertEqual(
  /(?<![\w$])assert\w*!/g, // Rust assert!, assert_eq!
  /(?<![\w$])expect\s*\(/g, // jest, vitest, chai
  /^[ \t]*assert\s+(?!\()\S/gm, // Python: assert x == y
  /(?<![\w$.])(?:ok|equal|deepEqual|strictEqual|deepStrictEqual|throws|rejects)\s*\(/g, // imported helpers
  /(?<![\w$])t\.(?:Error|Errorf|Fatal|Fatalf|Fail|FailNow)\s*\(/g, // Go
  /(?<![\w$])require\.[A-Z]\w*\s*\(/g, // Go testify
];

export function assertionCount(text: string): number {
  return ASSERTION_PATTERNS.reduce((sum, re) => sum + (text.match(re)?.length ?? 0), 0);
}

const NAME_PATTERNS: { re: RegExp; group: number }[] = [
  { re: /(?<![\w$.])(?:test|it|specify|xit|xtest)(?:\.(?!describe\b)\w+)*\s*\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g, group: 2 },
  { re: /^[ \t]*(?:async\s+)?def\s+(test\w*)\s*\(/gm, group: 1 },
  { re: /^func\s+(Test\w*)\s*\(/gm, group: 1 },
  { re: /#\[test\](?:\s*#\[[^\]]*\])*\s*(?:async\s+)?fn\s+(\w+)/g, group: 1 },
];

/** Test case names as a multiset (name -> times it appears). Modifiers like .skip are read through. */
export function testNames(text: string): Map<string, number> {
  const names = new Map<string, number>();
  for (const { re, group } of NAME_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const name = m[group]!;
      names.set(name, (names.get(name) ?? 0) + 1);
    }
  }
  return names;
}
