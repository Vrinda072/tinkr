// Skip markers: tests that no longer run (or that hide the others, for `only`).

import type { TamperItem } from "./types.js";

const MARKER = new RegExp(
  [
    String.raw`(?<![\w$])(?:test|it|describe|suite|context)\.(?:skip|todo|only)\b`,
    String.raw`(?<![\w$.])(?:xit|xdescribe|xtest)\s*\(`,
    String.raw`@pytest\.mark\.skip`,
    String.raw`@unittest\.skip`,
    String.raw`#\[ignore\b`,
    String.raw`\bskip\s*:\s*true\b`,
  ].join("|"),
  "g",
);

const ONLY = /\.only\b/;

function markerCount(line: string): number {
  return line.match(MARKER)?.length ?? 0;
}

/** The test's name, from the marker line or the few lines after it (decorators, attributes). */
function nameFor(lines: string[], i: number): string | null {
  const quoted = /(["'`])((?:\\.|(?!\1)[^\\])+)\1/.exec(lines[i]!);
  if (quoted) return quoted[2]!;
  for (let j = i; j < Math.min(lines.length, i + 5); j++) {
    const def = /\b(?:def|fn|func)\s+(\w+)/.exec(lines[j]!);
    if (def) return def[1]!;
  }
  return null;
}

export function skipItems(file: string, before: string, after: string): TamperItem[] {
  const budget = new Map<string, number>();
  const beforeLines = before.split("\n");
  for (const line of beforeLines) {
    const n = markerCount(line);
    if (n > 0) budget.set(line.trim(), (budget.get(line.trim()) ?? 0) + n);
  }
  const afterLines = after.split("\n");
  const items: TamperItem[] = [];
  afterLines.forEach((line, i) => {
    const key = line.trim();
    for (let k = 0; k < markerCount(line); k++) {
      const left = budget.get(key) ?? 0;
      if (left > 0) {
        budget.set(key, left - 1);
        continue;
      }
      const name = nameFor(afterLines, i);
      const only = ONLY.test(line);
      const detail = name
        ? only ? `"${name}" is marked .only, which hides the other tests` : `"${name}" was skipped`
        : only ? "a test is marked .only, which hides the other tests" : "a skip marker was added";
      items.push({ kind: "tamper", file, change: "test skipped", detail });
    }
  });
  return items;
}
