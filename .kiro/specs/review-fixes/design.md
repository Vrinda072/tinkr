# Review fixes — Design

## 1. Outcome claims (apps/web)
- `words.ts`: `classifyClaim` returns `exists | works | result | outcome`. Order: result, outcome, works, exists.
  `RESULT` gains clears, empties, resets as claim verbs and a second list of "extra promise" words (that, which, lets,
  allows, when, if, only, validates, requires, ...). Extra promises are treated as `result`, so they are never PASS.
- New `outcome.ts` (pure, under 200 lines):
  - `outcomeOf(plain, name) -> Outcome | null`, where `Outcome = { kind: "confirmation" | "message" | "text" |
    "navigation" | "open" | "appear" | "disappear"; text?: string; target?: string; missing: string }`.
  - `judgeOutcome(outcome, seen: Observed) -> { matched, evidence }`. `Observed = { urlChanged, url, addedText[],
    removedText[], newLive: string[] (text of new alert/status/toast/dialog elements), dialogs: string[] (native) ,
    expandedChanged }`. Confirmation words: saved, success, done, updated, confirm, thank, submitted, stored, applied,
    created, added, complete. Error-looking text (error, invalid, required, failed) never counts as a confirmation.
- `builtin-try.ts`: `snapshot(page)` collects the visible text lines, the live and dialog elements and the address
  before and after the press. When an outcome is promised it waits up to 1.5 s for it. `Pressed` gains `observed`.
  `Watch` also records native dialog messages.
- `settle.ts`: `Seen.outcome?: "seen" | "missed"`. `outcome` promise: not found, hidden and risky rules as before; pressed
  with error is FAIL; `seen` is PASS; else COULDNT_CHECK with `outcomeMissedReason(name, kind, missing)`.
- `find-and-try.ts`: records a step `Saw <what> appear` (or `Didn't see <missing>`), and for "on the X page" compares
  with where the thing was found (location mismatch is COULDNT_CHECK).
- `builtins.json`: the app-loads pattern no longer matches "loads faster/quicker/instantly".
- `map-builtin.ts` knows the two new step wordings.

Audit of the built-ins (check confirms less than the claim):
| built-in | gap | fix |
|---|---|---|
| FIND_AND_TRY, "exists" | "shows a confirmation", "appears", "opens a dialog", "goes to X" treated as existence | outcome |
| FIND_AND_TRY, "exists" | "... that lets you edit", "... when empty", "only ..." | extra promise is `result`, COULDNT_CHECK |
| FIND_AND_TRY | "on the Settings page" but found elsewhere | location mismatch is COULDNT_CHECK |
| FIND_AND_TRY, "works" | any change counts | kept: "works" promises no particular result |
| APP_LOADS | "loads faster" matched as "loads" | pattern excludes speed words |
| TESTS | exit 0 with tests changed | already MISLEADING; unchanged |

## 2. One result per claim
- `packages/verifier/src/merge.ts` (pure): `claimKey(plain)`, `toEntries(results, claims)`, `mergeEntries(entries)`,
  `entriesToResults(entries)`. Group by key, only across different apps, never `source: "tinkr"`. Winner = worst definite
  verdict (FAIL > MISLEADING > PASS), web before bot on ties. Merged id = the web entry's id when there is one (stable
  history). Losers become step items: one summary step, their steps prefixed with `Your app:` or `Your assistant's log:`,
  and their other evidence unchanged. COULDNT_CHECK only: the entry with a checker and evidence wins; ties go to web.
- `report/src/map.ts`: `mapEntries` merges first, so render, status and history (which all call it) agree.
- `claims/src/report-lines.ts`: `truthScoreLine` prints coverage. `status.json` `truth` gains `claims` and `line`.
  The template prints the coverage under the candles.
- `cli/src/engine.ts`: builds entries from both apps, merges, and derives claims, results, problems, lines, handback and
  the score from the merged entries. The handback has one problem list (no per-app sections) and the score line.
- Bot routing: `runBotCheck` builds generic claims only from the assistant's own text, so a coding agent's
  sentence is never judged as an assistant action. Its "no check" claims merge away when the web app judged the sentence.

## 3. Copy-paste commands
- `cli/src/how.ts`: `howRun(env, argv1, onPath) -> string` returns `npx --yes github:Vrinda072/tinkr` (default), `node <path>`
  (when `TINKR_BIN` is set, or when the running file is not an npx cache copy and not on PATH), or `tinkr` (when `tinkr`
  is on PATH and is this copy). `cmd(name)` builds `"<how> <name>"`. The engine, check, report, init, hook and doctor
  print hints through it.
- `doctor.ts`: pure `diagnose(facts) -> { lines, ok }` plus `gatherFacts()` (the real probes: app URL via `probeUrl` and
  fallback ports, Chromium via `chromium.executablePath()`, hook files via `TOOL_DEFS`, hook command run with
  `--version`-style parse only, Node version, `findBotLog`, config). Exit 0 when ok.
- `args.ts`: `doctor: { options: [] }`. `help.ts`: new line.

## 4. Clean checkout tests
- `test:scripts` lists the files (`node --test scripts/*.test.mjs`, shell glob expanded by npm's shell on every OS Node
  supports) so Node 24 does not read a directory as a module.
- CLI tests that spawn a browser or depend on the machine are made hermetic: Playwright output is never asserted, HOME and
  `PLAYWRIGHT_BROWSERS_PATH` are set per test, and real-browser tests sit behind `TINKR_RUN_E2E`.

## 5. Plain error for a bad check
`grandma.ts` parses the steps one by one before launching anything and returns an Observation with a plain
`plainReason` (COULDNT_CHECK) built by `badStepSentence(checkId, index, issue)`. The list of known steps comes from the schema.

## 6. README
New paragraph under "Skeleton Crew" and under apps/bot. Quickstart uses the npx form.
