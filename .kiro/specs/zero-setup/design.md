# Zero-setup — Design

## Files
- `apps/web/builtins.json`: entries `app-loads`, `find-and-try`, `tests-pass` (check `{ type: "TESTS", command: "auto" }`).
- `apps/web/src/builtins.ts`: `builtinLibrary` (parsed with `parseLibrary`).
- `apps/web/src/checkers/words.ts` (pure): kinds, `isRiskyName`, `classifyClaim` (exists / works / result),
  `promisedPart`, `kebab`, `cleanName`.
- `apps/web/src/checkers/settle.ts` (pure): the honesty table. `settle(input) -> { verdict, reason }`, where input is
  the claim wording and what was observed (found, hidden, pressed, effect, error).
- `apps/web/src/checkers/app-url.ts`: `resolveAppUrl(configured, probe, ports)` (pure with an injected probe),
  `probeUrl` (real, `fetch`), `NOT_RUNNING`.
- `apps/web/src/checkers/detect-tests.ts`: `detectTestCommand(cwd)` (reads files) and a pure `pickTestCommand(facts)`.
- `apps/web/src/checkers/find.ts` (Playwright): `findThing(page, name, kind)` by role, then label, then text on an
  interactive element; reports "hidden" when only hidden matches exist.
- `apps/web/src/checkers/builtin.ts`: the checker (`kind: "grandma"`) for `APP_LOADS` and `FIND_AND_TRY`.
- `apps/web/src/checkers/builtin-try.ts`: press and watch (before/after page state, dialog, popup, page errors).
- `apps/web/src/checkers.ts`: `runWebChecks(claims, opts)` resolves the app URL first, turns browser claims into
  COULDNT_CHECK when the app isn't running, and adds the "used port" log item.
- `packages/claims/src/clauses.ts`: clause split; `extract.ts` uses it and slugs `name` into the claim id.
- `packages/verifier`: `Observation.plainReason?` (see R2.2). `judge` is the only place that reads it.
- `packages/cli`: `Config.builtins` (default true); the engine appends `builtinLibrary` and passes `testCommand`.
- `packages/report/src/map.ts`: new voice and bubble cases, matched on the step wording below.

## Honesty table (`settle`)
| claim wording | observed | verdict |
|---|---|---|
| exists | found | PASS |
| exists | not found | FAIL "I couldn't find a <kind> called “<name>” on your app." |
| exists | found only hidden | COULDNT_CHECK "it isn't showing on the pages I could reach" |
| works / result | found, risky (not pressed) | COULDNT_CHECK "I found the X but didn't press it..." |
| works | pressed, error | FAIL (clue) |
| works | pressed, effect | PASS |
| works | pressed, nothing visible | COULDNT_CHECK "... nothing visibly changed, so I can't tell if it works." |
| result | pressed, error | FAIL (clue) |
| result | pressed (effect or not) | COULDNT_CHECK "I found the X and clicking it didn't break anything, but I can't tell if it <promise>." |

## Step wording (the contract with `map.ts`)
APP_LOADS: `Open your app`, `See some text on the page`, `Check there were no page errors`.
FIND_AND_TRY: `Open your app`, `Look for a <kind> called “<Name>” on <path>` (failed when missing), `Found a <kind> called “<Name>” on <path>`,
`Pressed “<Name>”`, `Didn’t press “<Name>”`, `Saw something change`, `Can’t see whether it <promise>`.

## Decisions
- One optional field on `Observation` instead of a new verdict or evidence kind: the verdict set stays PASS / FAIL /
  MISLEADING / COULDNT_CHECK and the results file does not change.
- Names are never guessed shorter. Only a small list of leading adjectives (new, nice, small ...) is dropped, so
  "Edit mode" can never satisfy "dark mode".
- Text matches count only on interactive elements, so a paragraph containing "Save" is not a Save button.
- "No more errors" is negated, so the existing assertive filter drops it before the library sees it. The pattern is
  kept for projects that change the filter later.
- Port probing counts any HTTP answer as "answers". Only localhost URLs are probed.
- Not-running results get `checker: "grandma"`, so the crew shows Grandma instead of Tinkr, the star.
