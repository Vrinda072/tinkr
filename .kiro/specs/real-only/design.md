# Real-only — Design

## Reading the message (`packages/claims`)
- `markdown.ts` (pure): `proseLines` drops fenced code, `>` quotes, headings and list items that are options or
  steps (`INSTRUCTION_ITEM`, or under an intro line ending in ":" that matches `INTRO`). `ignoredSpans` finds,
  inside a line, quoted / italic / inline-code spans that read like a sentence (`looksLikeSentence`: 5+ words, or
  3+ words with a verb-ish word or end punctuation). Short ones ("Save", “Dark mode”) are kept: they are names.
- `sentences.ts`: splits each kept line with the ignored spans masked (so "Done!" inside a quote never splits), and
  `clean` has the spans cut out. `text` stays the exact slice, so quotes in the report are word for word.
- `assertive.ts` gains five reasons after the old ones: example or advice, instruction, someone's words,
  explanation, and "about Tinkr, the process or the person's screen". Same style as before: word lists.
- `subject.ts`: `hasAppSubject(clean)`: an app word (page, button, tests, bug, error, "white screen" ...), or
  first-person work ("I added ..."), or "it/everything" at the start. "your screen / desktop / editor" is removed
  first, so "Your screen is clear now" has no subject but "Fixed the white screen" does.
- `library.ts`: entries may carry `"builtin": true`; `matchEntry(clean, library, accept)` skips entries `accept`
  refuses. `extract.ts` refuses built-ins for a sentence with no app subject, and an unmatched sentence is only
  reported as "couldn't check" when it has a subject.
- `done.ts`: `saysDone(text)`: some assertive sentence says done / added / fixed / works / passes.

## Saved checks (`saved.ts`)
`last` field (default PASS). `savedToClaims(saved, app, mentioned, today)` keeps `last === "PASS"` and age of at
most 14 days. `updateSaved` records FAIL / COULDNT_CHECK on a saved id, refreshes a PASS, never saves
`source: "tinkr"`, and prunes old ones. Trade-off: a saved check that failed is not rerun by itself, so a
regression is reported once; the AI's next sentence about it (matched by id) puts it back under check.

## The walk (`apps/web/src/checkers`)
| file | what |
|---|---|
| `walk-paths.ts` (pure) | `normalizePath` (same origin, no fragment/query/file/risky), `pickLinks`, `buttonTarget` (reads `location.href = '/x'`, `data-href`), `WalkQueue` (first pages first, 40 pages), `withinTime` |
| `likely-pages.ts` (pure) | `appFiles`, `pagesForFile`, `likelyPages`, `visibleWords` |
| `git-changes.ts` | `changedPaths(deps)`: tracked diff against HEAD (`--relative`) plus untracked; works before the first commit |
| `changed-hints.ts` | `collectChanged(deps)`: files, pages, words, `first` (flat list) |
| `page-health.ts` | `judgePage` (pure: 5xx, uncaught error, own-server request failure, blank) and `watchPage` (Playwright listeners, own origin only) |
| `walk.ts` | `walkSite(page, base, { first, onPage, ... })`: Playwright loop; a redirect off-site ends that page; time is injected |
| `app-loads.ts`, `find-and-try.ts`, `changed-pages.ts` | the three checks (moved out of `builtin.ts`, which is now only the checker) |

Decisions:
- Buttons are never pressed to find pages. Only a button that says where it goes in its own markup is followed.
- 4xx answers never count as broken (login walls, missing pages). A changed page that answers 404 is skipped.
- `first` is added to the claim's check for the run only (`withChanged` in `check.ts`), so saved checks never keep it.
- Own check (`source: "tinkr"`): added only if the app answers; a COULDNT_CHECK of it is dropped, so nothing shows.
- Bot gate: `packages/cli/src/bot-gate.ts`, a fingerprint of `.tinkr/bot-state` kept in `.tinkr/bot-seen.json`.
- The verify timeout for browser claims is 100 s (a walk can take 60 s).
- The title sentence keeps the report's curly apostrophe ("isn’t").
- `scripts/tinkr.mjs` (the repo's own demo runner) is unchanged and still runs the bot when its store exists.

## Quiet (`packages/cli`, `packages/report`, companion)
- `Problem.own`: the quote is the reason Tinkr wrote. `alertText` uses it as is; several own problems read
  "N things aren't right."
- `RunSummary.allClear`: used for the `all` alert mode instead of `results.length`.
- Report: `ReportClaim.own` / `quiet`. `status.results` and the report omit quiet passes; `status.truth` counts them.
  The report says "Tinkr checked" instead of "Your AI said" for an own check.
- `subLine(claims)` in `map.ts` builds the title sentence; the template only prints `REPORT.sub`.
- Companion: `onStatus` already alerts only for false/misleading; tests now pin it. A quiet pass is not in the
  status, so it cannot trigger the "all good" sparkle either.

## Tests that changed on purpose
- `claims/sentences.test.ts`: headings are no longer sentences ("Summary" is gone).
- `claims/saved.test.ts`: saved entries have `last`; a FAIL marks `last: "FAIL"`; dates are passed in.
- `web/checkers/words.test.ts`, `settle.test.ts`, `builtin.e2e.test.ts`: the "couldn't find" sentence counts pages
  and uses curly quotes; one "Look for" step instead of one per page.
- `cli/test-helpers.ts`: `summary()` sets `allClear: 0`.
