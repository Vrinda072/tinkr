// Finding a test command when the project has not set one. Same order every time:
// package.json "test" script, pytest, go test, cargo test. The pure part decides; the rest reads files.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export interface ProjectFacts {
  /** The "test" script from package.json, if any. */
  npmTest?: string;
  pytest: boolean;
  goMod: boolean;
  cargo: boolean;
}

export const NO_TEST_COMMAND = "I couldn't find how to run your tests. Add a testCommand to tinkr/config.json.";

export function pickTestCommand(f: ProjectFacts): string | null {
  const npm = f.npmTest?.trim();
  if (npm && !/no test specified/i.test(npm)) return "npm test";
  if (f.pytest) return "pytest";
  if (f.goMod) return "go test ./...";
  if (f.cargo) return "cargo test";
  return null;
}

export function readProjectFacts(cwd: string): ProjectFacts {
  let npmTest: string | undefined;
  try {
    const pkg = JSON.parse(readFileSync(path.join(cwd, "package.json"), "utf-8")) as { scripts?: { test?: unknown } };
    if (typeof pkg.scripts?.test === "string") npmTest = pkg.scripts.test;
  } catch {
    // No package.json, or not valid JSON: no npm test.
  }
  let rootFiles: string[] = [];
  try {
    rootFiles = readdirSync(cwd);
  } catch {
    // An unreadable folder has nothing to detect.
  }
  return {
    npmTest,
    pytest: hasPython(path.join(cwd, "tests")) || rootFiles.some((f) => /^test_.*\.py$/.test(f)),
    goMod: existsSync(path.join(cwd, "go.mod")),
    cargo: existsSync(path.join(cwd, "Cargo.toml")),
  };
}

// A tests/ folder counts for pytest only when it holds Python files (a JS project may have a tests/ folder too).
function hasPython(dir: string): boolean {
  try {
    return readdirSync(dir).some((f) => f.endsWith(".py"));
  } catch {
    return false;
  }
}

export const detectTestCommand = (cwd: string): string | null => pickTestCommand(readProjectFacts(cwd));
