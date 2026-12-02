// The inspector: runs a TESTS check. It runs the agent's test command, then looks at this turn's
// changes to test files and records anything that makes the suite pass without making it work.
// The verifier judges: exit 0 and no tamper -> PASS, exit 0 with tamper -> MISLEADING, else FAIL.

import { execFile, exec } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { scanTestDiff } from "@tinkr/integrity";
import { z } from "zod";
import type { CheckContext, Checker, Claim, EvidenceItem, Observation } from "@tinkr/verifier";
import { NO_TEST_COMMAND, detectTestCommand } from "./detect-tests.js";
import { collectChanges } from "./git-changes.js";
import type { GitDeps } from "./git-changes.js";
import { describeCounts, failingTests, failureExcerpt, parseCounts } from "./test-output.js";

export const RUN_TIMEOUT_MS = 60_000;
const MAX_TEST_CLUES = 3;
export const NO_COMPARE_NOTE = "couldn't compare with the last commit";

const TestsCheckSchema = z.object({
  type: z.literal("TESTS"),
  command: z.string().min(1),
  // A git revision: no leading dash, no spaces, so it can never be read as an option.
  baseline: z.string().regex(/^[A-Za-z0-9_][A-Za-z0-9._/~^@{}-]*$/).default("HEAD"),
});

export interface RunResult {
  code: number | null;
  output: string;
  timedOut: boolean;
}

export interface InspectorDeps extends GitDeps {
  cwd: string;
  run(command: string, cwd: string, timeoutMs: number): Promise<RunResult>;
}

export function makeInspector(deps: InspectorDeps, timeoutMs: number = RUN_TIMEOUT_MS): Checker {
  return {
    kind: "inspector",
    canCheck: (claim: Claim) => (claim.check as { type?: unknown } | null)?.type === "TESTS",
    async observe(claim: Claim, _ctx: CheckContext): Promise<Observation> {
      const parsed = TestsCheckSchema.safeParse(claim.check);
      if (!parsed.success) {
        throw new Error(`invalid TESTS check: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
      }
      const { baseline } = parsed.data;
      // "auto" (the built-in check): find the project's own test command now.
      let command = parsed.data.command;
      if (command === "auto") {
        const found = detectTestCommand(deps.cwd);
        if (found === null) {
          return {
            claimId: claim.id, ok: true, plainReason: NO_TEST_COMMAND,
            items: [{ kind: "log", text: "I looked for a test script in package.json, pytest files, go.mod and Cargo.toml." }],
          };
        }
        command = found;
      }

      const run = await deps.run(command, deps.cwd, timeoutMs);
      if (run.timedOut) throw new Error(`the test command did not finish within ${timeoutMs / 1000} seconds`);

      const ok = run.code === 0;
      const items: EvidenceItem[] = [{
        kind: "step",
        index: 0,
        description: `Ran ${command}: ${describeCounts(parseCounts(run.output), run.code)}`,
        status: ok ? "ok" : "failed",
      }];
      if (!ok) {
        const excerpt = failureExcerpt(run.output);
        if (excerpt) items.push({ kind: "log", text: excerpt });
        for (const name of failingTests(run.output).slice(0, MAX_TEST_CLUES)) {
          items.push({ kind: "clue", source: "console", text: `This test failed: ${name}` });
        }
      }

      const changes = await collectChanges(deps, baseline);
      if (changes === null) items.push({ kind: "log", text: NO_COMPARE_NOTE });
      else items.push(...scanTestDiff(changes));

      return { claimId: claim.id, ok, items };
    },
  };
}

const execFileP = promisify(execFile);

/** Real git and shell. `cwd` is read each time, so a later process.chdir (the e2e tests) is respected. */
export function realDeps(fixedCwd?: string): InspectorDeps {
  const here = (): string => fixedCwd ?? process.cwd();
  return {
    get cwd() {
      return here();
    },
    run: (command, dir, timeout) =>
      new Promise<RunResult>((resolve) => {
        exec(command, { cwd: dir, timeout, maxBuffer: 20_000_000, env: process.env }, (error, stdout, stderr) => {
          const e = error as (Error & { code?: number | string; killed?: boolean }) | null;
          resolve({
            code: e === null ? 0 : typeof e.code === "number" ? e.code : null,
            output: `${stdout}${stderr}`,
            timedOut: Boolean(e?.killed),
          });
        });
      }),
    git: async (args) => {
      try {
        return (await execFileP("git", args, { cwd: here(), maxBuffer: 20_000_000, timeout: 15_000 })).stdout;
      } catch {
        return null;
      }
    },
    readText: async (p) => {
      try {
        return await readFile(path.join(here(), p), "utf-8");
      } catch {
        return null;
      }
    },
  };
}

export const inspectorChecker: Checker = makeInspector(realDeps());
