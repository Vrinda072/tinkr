# Clues — Design

- `packages/verifier/src/types.ts`, `schemas.ts`: new `clue` item. `judge.ts` is untouched (it only looks at
  `step`, `value`, `tamper`). `handback.ts`: `noticedLines` after the screenshot lines, capped at 5.
- `apps/web/src/checkers/clues.ts` (pure): `BrowserFacts` and `buildClues(facts, failedStep)`; also the small
  helpers `trimText`, `pathOf`, `keysAdded`.
- `apps/web/src/checkers/collect.ts` (Playwright): `startCollecting(page)` attaches the listeners and returns
  `{ snapshot(label, stepIndex), facts(expectedText) }`. Every call is wrapped; failures are dropped.
- `grandma.ts`: calls `snapshot` after fill/click/press/type steps and before reload, and on failure adds
  `buildClues(...)` after the screenshot item. Passing runs add nothing.
- `apps/web/src/checkers/test-output.ts`: `failingTests(output)`; `inspector.ts` adds up to 3 clues on failure.
- `apps/bot/src/checkers/clues.ts` (pure): `botClues({ field, expected, actual, call })`; used by `state.ts`.
- `packages/claims/src/report-lines.ts`: `noticed: ` lines under FAIL / MISLEADING.
- `packages/report/src/map.ts`: clue rows (`log` style, text `Noticed: ...`) directly after the first failed row.
- `packages/cli`: `Problem.clue?` filled by the engine from the first clue; `alertText` appends it when it fits.

## Decisions
- Sources: errors use `console`, requests `network`, storage and the bot's saved state `storage`, hidden text and
  "no errors" `page`. Failing test names use `console` (the test output).
- "Storage" counts localStorage, sessionStorage and cookie names. The baseline is taken after the first `goto`.
- Collector filters (favicon, "Failed to load resource", `ERR_ABORTED`) live in the collector; `buildClues` is
  given only the facts already filtered, so it stays a plain function.
- Clues are observed facts only; the wording never says why, only what was seen.
