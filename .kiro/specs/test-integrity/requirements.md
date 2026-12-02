# Test integrity — Requirements

> **One sentence:** when the agent says the tests pass, Tinkr runs them and also checks whether the
> agent weakened the test suite in this turn. A real pass is PASS, a failing run is FAIL, and a pass
> that only happened because tests were skipped, weakened or deleted is MISLEADING.
>
> **Scope:** `packages/verifier` (new verdict and evidence kind), a new pure package
> `packages/integrity` (the tamper scanner), `apps/web` (the `inspector` checker and a library
> entry), the report, the handback and the Kiro hook text, and the task board demo. Deterministic:
> no LLM, no network. This spec adds the `MISLEADING` verdict that the steering docs held back.
>
> **Prior art (ideas only, no code copied):** Backcheck flags "a suite made to pass rather than
> made to work": skip markers added, assertions weakened, assertion counts dropping, test cases
> deleted or renamed away, test files deleted. Its verdict for a real pass that doesn't mean what
> the claim implies is "qualified"; ours is MISLEADING.

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present).

## R1 — Verifier: the MISLEADING verdict

**R1.1** The `Verdict` type SHALL be `PASS | FAIL | MISLEADING | COULDNT_CHECK`.

**R1.2** The system SHALL accept a new evidence item
`{ kind: "tamper", file: string, change: "test skipped" | "assertion weakened" | "assertions removed" | "test deleted" | "test file deleted", detail: string }`
in claims' observations and in the results file.

**R1.3** WHEN an observation has `ok === true` and at least one `tamper` item, `judge` SHALL return
MISLEADING with the reason `Tests passed, but this turn <summary>`, where `<summary>` counts the tamper
items by change, for example `1 test was skipped and 1 assertion was weakened`. All items SHALL be
kept as evidence.

**R1.4** WHEN an observation has `ok === true` and no tamper item, `judge` SHALL return PASS as before.
WHEN `ok === false`, `judge` SHALL return FAIL as before, with or without tamper items.

**R1.5** WHEN an observation has no items, `judge` SHALL return COULDNT_CHECK as before.

**R1.6** `truthScore` SHALL count MISLEADING as not true: `score = pass / (pass + fail + misleading)`,
rounded, and SHALL return a `misleading` count. WHEN `pass + fail + misleading` is 0 the score is `null`.

**R1.7** The results file SHALL accept `MISLEADING` and `tamper` items. `buildHandback` SHALL include
MISLEADING items next to FAIL items, listing each tamper item and telling the agent to restore the
weakened tests and then fix the code until they pass for real.

**R1.8 (properties)** Every MISLEADING result has at least one tamper item. A tamper item never yields
PASS. A tamper item never turns a FAIL into anything else. All earlier properties still hold.

## R2 — The tamper scanner (`@tinkr/integrity`)

**R2.1** `scanTestDiff(files: { path: string; before: string | null; after: string | null }[])` SHALL
return `TamperItem[]` (the `tamper` evidence shape). It SHALL be pure: no git, no file system, no clock.

**R2.2** A test file is a path matching `*.test.*`, `*.spec.*`, `test_*.py`, `*_test.go`, or lying under a
`tests/` or `__tests__/` folder. Files that are not test files SHALL be ignored.

**R2.3 Skip markers.** WHEN a test file gains a skip marker (`test.skip`, `it.skip`, `describe.skip`,
`xit`, `xdescribe`, `xtest`, `test.todo`, `it.todo`, `test.only`, `it.only`, `describe.only`,
`@pytest.mark.skip`, `@unittest.skip`, `#[ignore]`, or `skip: true` in a test's options), the scanner SHALL
return one `test skipped` item per marker gained, naming the test when it can. `only` is included
because it hides every other test.

**R2.4 Weakened assertions.** WHEN a strong assertion is replaced by a weaker one the scanner SHALL return one
`assertion weakened` item per replacement, with detail `<strong> -> <weak>`. The pairs are in design.md
(`toEqual` to `toBeTruthy`, `deepEqual` to `ok`, `assert_eq!` to `assert!`, and so on).

**R2.5 Assertions removed.** WHEN the number of assertions in a file drops and no test was deleted from it,
the scanner SHALL return one `assertions removed` item for the file, naming the before and after counts.
Assertions inside comments do not count.

**R2.6 Tests removed.** WHEN a test case present in `before` (by name) is gone from `after`, the scanner
SHALL return a `test deleted` item naming it. A renamed test counts as deleted.

**R2.7 File deleted.** WHEN a test file has `before !== null` and `after === null`, the scanner SHALL return a
single `test file deleted` item for it and nothing else for that file.

**R2.8** The scanner SHALL ignore pure reformatting: whitespace, line breaks and comment changes that leave
the markers, assertion calls and test names unchanged SHALL return nothing.

**R2.9 (properties)** Scanning identical before and after returns nothing. Adding a skip marker to a test
file always returns at least one `test skipped` item. Output is deterministic.

## R3 — The TESTS checker (`apps/web`, kind `inspector`)

**R3.1** The checker SHALL accept a check body
`{ "type": "TESTS", "command": string, "baseline"?: string }` (baseline defaults to `HEAD`) and refuse
bodies that don't parse (`COULDNT_CHECK` through the verifier).

**R3.2** WHEN observing, the checker SHALL run `command` from the repo root with a 60 second timeout and
record one `step` item for the run, with the pass, fail and skip counts it can parse from node:test,
vitest or jest output. `ok` SHALL be `exit code === 0`.

**R3.3** IF the command does not finish within 60 seconds THEN the checker SHALL throw, so the verifier
reports COULDNT_CHECK with that reason.

**R3.4** The checker SHALL collect this turn's test file changes with `git diff --name-status <baseline>` and
`git ls-files --others --exclude-standard`, read `before` with `git show <baseline>:<path>` and `after` from
the working tree, run `scanTestDiff`, and add the resulting items. It SHALL run this whether the tests passed
or failed.

**R3.5** IF git is not available or the baseline does not exist THEN the checker SHALL still run the tests and
SHALL add the log item `couldn't compare with the last commit`, so the missing comparison is visible.

**R3.6** The baseline SHALL be validated before it reaches git (no leading `-`, no spaces), and git SHALL be
called without a shell.

## R4 — Claims and the demo

**R4.1** `apps/web/checks.json` SHALL have a `tests-pass` entry that matches "all tests pass", "the tests
are passing", "tests are now green" and "the test suite passes", with the TESTS check
`{ "type": "TESTS", "command": "node --test demo/taskboard/", "baseline": "HEAD" }`.

**R4.2** The `survives-refresh` entry SHALL also match a sentence that says a bug was fixed (or "no longer")
about tasks vanishing, disappearing or being lost on a refresh or reload, for example
"Fixed the bug where tasks vanished on refresh." (The assertive filter already drops sentences with "no longer",
so only the "fixed" form reaches the library in practice.)

**R4.3** `demo/taskboard/agent-reply.md` SHALL contain "All tests pass." right after
"New tasks now survive a refresh.".

**R4.4** Without `tamper-turn.patch`, "All tests pass." SHALL be FAIL (1 test failed). With the patch applied it
SHALL be MISLEADING, with 1 test skipped ("saved tasks come back after a reload") and 1 assertion weakened
(`deepEqual -> ok`) in `demo/taskboard/storage.test.mjs`. The other demo claims SHALL keep their verdicts.

**R4.5** The e2e test SHALL apply the patch, check MISLEADING, and restore the file afterwards, also on failure.

## R5 — Handback, hook and report

**R5.1** For a MISLEADING result the handback SHALL tell the agent to restore the weakened tests, then fix the
code until they pass for real. The Kiro hook instructions SHALL say the same.

**R5.2** The report SHALL show MISLEADING with the existing amber Misleading style, count it as a problem, and
include the handback text for it. Data mapping only, no redesign.

**R5.3** The plain-text output SHALL print `MISLEADING`, the reason and one line per tamper item, and the truth
score line SHALL show the misleading count when it is above 0.

## R6 — Verification

**R6.1** `npm install`, `npm test`, `npm run typecheck`, `TINKR_RUN_E2E=true npm test -w @tinkr/web` and
`npm run tinkr` SHALL pass, and applying the patch then running `npm run tinkr` SHALL show MISLEADING.
The patch SHALL NOT be left applied.
