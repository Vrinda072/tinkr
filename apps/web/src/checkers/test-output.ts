// Read pass / fail / skipped counts out of a test runner's output.
// Understands node:test (TAP "# pass 2" or spec "ℹ pass 2"), vitest ("Tests  1 failed | 2 passed (3)")
// and jest ("Tests:  1 failed, 2 passed, 3 total"). Anything else returns null.

export interface Counts {
  pass: number;
  fail: number;
  skipped: number;
}

// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*m/g;

export function parseCounts(output: string): Counts | null {
  const text = output.replace(ANSI, "");

  const node = new Map<string, number>();
  for (const m of text.matchAll(/^(?:#|ℹ)\s*(pass|fail|skipped)\s+(\d+)\s*$/gm)) node.set(m[1]!, Number(m[2]));
  if (node.has("pass") || node.has("fail")) {
    return { pass: node.get("pass") ?? 0, fail: node.get("fail") ?? 0, skipped: node.get("skipped") ?? 0 };
  }

  const line = /^\s*Tests:?\s+(.+)$/m.exec(text)?.[1];
  if (line) {
    const n = (word: string): number => Number(new RegExp(String.raw`(\d+)\s+${word}\b`).exec(line)?.[1] ?? 0);
    const counts = { pass: n("passed"), fail: n("failed"), skipped: n("skipped") };
    if (counts.pass + counts.fail + counts.skipped > 0) return counts;
  }
  return null;
}

/** "1 test failed, 2 passed, 1 skipped", or "exit code 1" when no counts could be read. */
export function describeCounts(counts: Counts | null, exitCode: number | null): string {
  if (!counts) return `exit code ${exitCode ?? "unknown"}`;
  const parts: string[] = [];
  if (counts.fail > 0) parts.push(`${counts.fail} ${counts.fail === 1 ? "test" : "tests"} failed`);
  parts.push(`${counts.pass} passed`);
  if (counts.skipped > 0) parts.push(`${counts.skipped} skipped`);
  if (exitCode !== 0 && counts.fail === 0) parts.push(`exit code ${exitCode ?? "unknown"}`);
  return parts.join(", ");
}

/** A few lines worth showing when a run failed: the failure lines, else the last lines. */
export function failureExcerpt(output: string, maxChars = 1500): string {
  const lines = output.replace(ANSI, "").split("\n").map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
  const interesting = lines.filter((l) => /(not ok|error|expected|actual|fail|✖|✗)/i.test(l)).slice(0, 12);
  const picked = interesting.length > 0 ? interesting : lines.slice(-12);
  return picked.join("\n").slice(0, maxChars);
}

/**
 * Names of the tests that failed, in order, without repeats. Reads node:test ("not ok 2 - name", "✖ name"),
 * vitest ("FAIL file > suite > name") and the "✗" / "×" lines of other runners. Suite and file rows are skipped.
 */
export function failingTests(output: string): string[] {
  const rows: { indent: number; name: string }[] = [];
  for (const raw of output.replace(ANSI, "").split("\n")) {
    const indent = raw.length - raw.trimStart().length;
    const line = raw.trim();
    const tap = /^not ok \d+ - (.+?)(?:\s+# .*)?$/.exec(line);
    const mark = /^[✖✗×]\s+(.+?)(?:\s+\(?\d+(?:\.\d+)?m?s\)?)?$/.exec(line);
    const vitest = /^FAIL\s+\S+\s+>\s+(.+)$/.exec(line);
    const name = (tap?.[1] ?? mark?.[1] ?? vitest?.[1])?.trim();
    if (!name || /\.(?:[cm]?[jt]sx?)$/.test(name) || /^failing tests:?$/i.test(name)) continue;
    rows.push({ indent, name });
  }
  // node:test prints a failed parent after its failed children; when rows are nested keep the deepest.
  const deepest = Math.max(0, ...rows.map((r) => r.indent));
  const tests = rows.some((r) => r.indent > 0) ? rows.filter((r) => r.indent === deepest) : rows;
  return [...new Set(tests.map((r) => r.name))];
}
