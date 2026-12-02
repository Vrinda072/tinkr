# Test integrity — Design

## Module layout

```
packages/verifier/src/        changes: types, schemas, judge, truth-score, handback, results, index
  tamper-summary.ts           pure: tamper items -> "1 test was skipped and 1 assertion was weakened"
packages/integrity/src/       NEW  @tinkr/integrity (pure TypeScript, depends on @tinkr/verifier types only)
  test-file.ts                isTestFile(path)
  strip.ts                    strip comments (so commented-out code never counts)
  skips.ts                    skip markers added
  weakened.ts                 assertion pairs
  counts.ts                   assertion count and test names
  scan.ts                     scanTestDiff()
  index.ts
apps/web/src/checkers/
  inspector.ts                TESTS checker (kind "inspector"), dependencies injected
  test-output.ts              parse pass / fail / skip counts
  git-changes.ts              git diff / ls-files / show -> { path, before, after }[]
apps/web/checks.json          + tests-pass, survives-refresh gets a "fixed" pattern
```

## Verifier

`EvidenceItem` gains `{ kind: "tamper"; file; change; detail }`; the Zod schema mirrors it. `judge`:

```
items empty            -> COULDNT_CHECK
ok && tamper.length>0  -> MISLEADING, "Tests passed, but this turn " + summary
ok                     -> PASS
else                   -> FAIL (tamper items stay in evidence, never change the verdict)
```

Summary phrases, in this order, joined with `, ` and a final ` and `:

| change | one | many |
|---|---|---|
| test skipped | 1 test was skipped | N tests were skipped |
| assertion weakened | 1 assertion was weakened | N assertions were weakened |
| assertions removed | assertions were removed from 1 file | assertions were removed from N files |
| test deleted | 1 test was deleted | N tests were deleted |
| test file deleted | 1 test file was deleted | N test files were deleted |

`truthScore` gets `misleading`. `buildHandback` treats FAIL and MISLEADING as problems. A MISLEADING
block lists `Changed: <file>: <change> (<detail>)` per tamper item and ends with
`What to do: restore the weakened tests, then fix the code until they pass for real.`
Report mapping adds `M` (the template already styles `.v-M` amber and names it "Misleading").

## Scanner

`scanTestDiff` handles each test file (`before ?? ""` for new files):

1. `after === null` and `before !== null`: one `test file deleted`, stop.
2. Strip comments from both sides (block `/* */`, `//` after start or whitespace, and `#` in `.py`,
   except `#[`). Reformatting then cannot matter, because everything below counts tokens, not lines.
3. **Skips.** Find marker lines in both. A multiset difference (normalised trimmed line) leaves the markers
   that are new in `after`; each becomes `test skipped`. Detail is the quoted test name on that line, or the
   next `def` / `fn` name for decorators and attributes, else `a skip marker was added`.
4. **Weakened.** Per pair, `weakened = min(strong drop, weak gain)`, with the weak count shared across pairs so
   one gain is not spent twice.
5. **Deleted tests.** Test names (`test("..."`, `it("..."`, `def test_x`, `func TestX`) form a multiset. Names in
   `before` but not in `after` are `test deleted`. Names are read through modifiers, so `test.skip("a")` is not a deletion.
6. **Assertions removed.** Count assertion calls (`assert...(`, `expect(`, `assert!`, `assert_eq!`, Python `assert x`).
   If `after < before` and step 5 found no deleted test in this file, one `assertions removed` item. (A deleted test takes its
   assertions with it, so reporting both would be a double count.) Weakening does not change the count.

Pairs (strong to weak): `assertEqual(` to `assertTrue(`; `toEqual(` to `toBeTruthy(`; `toBe(` to `toBeTruthy(`;
`toStrictEqual(` to `toEqual(`; `toHaveBeenCalledWith(` to `toHaveBeenCalled(`; `assert_eq!` to `assert!`;
`deepEqual(`, `deepStrictEqual(`, `equal(`, `strictEqual(` to `ok(`.

Known limits: regex based, not a parser. A test renamed on purpose is reported as deleted (by design, as in
Backcheck). Weakening that keeps the assertion name (changing an expected value) is not seen.

## The inspector

```ts
makeInspector(deps: { run(cmd, cwd, timeoutMs), git(args, cwd), readFile(path), cwd }): Checker
inspectorChecker = makeInspector(real deps)
```

`canCheck`: `claim.check.type === "TESTS"`. `observe`:

1. Parse the body with Zod, validate the baseline (`/^[A-Za-z0-9._\/~^@{}-]+$/`, not starting with `-`).
2. Run the command through the shell (the command comes from the check library). Timeout 60 s, then throw.
3. One step item: `Ran <command>: 1 test failed, 2 passed` (counts from `test-output.ts`, or `exit code N`).
   On failure, also a `log` item with the last lines of output (capped).
4. `gitChanges(baseline)`: `git rev-parse --verify <baseline>^{commit}`, then `git diff --name-status <baseline>`
   (renames use the new path and read `before` from the old path) and `git ls-files --others --exclude-standard`.
   Only test file paths are read. Files over 1 MB are skipped.
5. `scanTestDiff` result items are appended. If step 4 cannot run, append the log item
   `couldn't compare with the last commit`. `ok` is the exit code only.

`checkers.ts` registers it after Grandma and raises the verify timeout to 75 s so the 60 s run can finish.

## Hook and text output

`INSTRUCTIONS` in `scripts/hook-decision.mjs` gains: "If a result says tests were skipped, weakened or deleted,
restore them first, then fix the code until they pass for real." `claimLines` prints MISLEADING and one line per
tamper item. `truthScoreLine` adds `, N misleading` only when N > 0, so older output is unchanged.
