# Agent claims — Design

## Flow

```
agent's last message ──► sentences() ──► isAssertive() ──► matchEntry(library) ──► Claim (source "agent")
                                              │                   └─ no match + done-verb ──► NO_CHECK Claim
.tinkr/saved-checks.json ──► savedToClaims() ──► Claim (source "saved")
                          all claims ──► verify() (app checkers) ──► markRegressions() ──► results, handback
                                                                  └──► updateSaved() (PASS only)
```

`@tinkr/claims` is pure TypeScript with `@tinkr/verifier` as a types-only dependency. `verify()`
runs in the app runners. Time is injected (`today` is passed to `updateSaved`).

## Module layout

```
packages/claims/src/
  readers.ts       fromText, fromTranscript, fromKiroSession (+ sayTextOfLastTurn)
  sentences.ts     sentences(), stripMarkdown()
  assertive.ts     isAssertive(), whyNotAssertive()
  library.ts       parseLibrary, loadLibrary, matchEntry, fillPlaceholders
  extract.ts       extractClaims, unmatchedToClaims, looksLikeCompletionClaim
  saved.ts         loadSaved, writeSaved, savedToClaims, updateSaved, markRegressions
  report-lines.ts  truthScoreLine, claimLines, couldntCheckNote (text for the runners)
  index.ts         public entry point
packages/verifier/src/truth-score.ts   truthScore()
apps/web/src/message.ts                where the web message comes from (R9.1)
apps/{web,bot}/checks.json             the check libraries
```

## Quoting

`Sentence.text` is the exact slice of the input line (leading list/heading markers trimmed), so a claim's
`plain` is always a substring of the input. Inline markdown such as `**bold**` stays in the quote.
`Sentence.clean` is used for matching only.

## Assertive rules

A sentence is checked top to bottom on its `clean` text (apostrophes normalised); the first rule that
fires makes it not assertive.

| # | Rule | Examples (all not assertive) |
|---|---|---|
| 1 | No letters | `---` |
| 2 | Question: ends with `?` or starts with want me to / would you / do you / shall I / can you ... | "Do you want me to add due dates?" |
| 3 | Introduces a list: ends with `:` | "What I changed:" |
| 4 | Hedged, future, conditional: let me, let's, I'll, we'll, I will, I'd, going to, gonna, about to, will, would, could, should, might, may, maybe, perhaps, probably, hopefully, try/tried/attempt, if, once, unless, next, later, soon, todo, need(s) to, want(s) to, plan(s) to, I can, we can, ready to | "I'll add due dates next if you want them." "This should now work." |
| 5 | Negated in the main clause: n't words, not, no, never, cannot, none, nothing, nobody, neither, nor, unable, fail/fails/failed, skipped. Text after so / because / since / which / while / although / though / whereas is not part of the main clause. | "I didn't touch the styling." "There are no errors." |
| 6 | Past or something else: was, were, used to, previously, before, earlier, originally, had been, you asked/said/wanted/mentioned/requested, please, make sure, remember to, note that | "Tasks used to vanish on refresh." "You asked for keyboard support." |

Assertive examples: "New tasks now survive a refresh." / "I moved your reminder to Friday." /
"I also added a little empty state so the page doesn't look blank." (the `doesn't` is in a purpose clause) / "Done!".

Words are matched on word boundaries, case-insensitively. The lists are deliberately cautious: when in
doubt a sentence is skipped, because Tinkr must never report "true" about something the agent only hoped.

## Completion claims (for `unmatched`)

An assertive sentence with no library match is `unmatched` when its clean text has a done-verb
(added, adds, fixed, fixes, works, working, now, saved, saves, moved, moves, created, creates, updated,
updates, made, makes, supports, survive(s/d), persist(s), stay(s), kept, keeps, implemented, built,
removed, changed, enabled, handles) and does not name a file or folder (`index.html`, `demo/x/y`).
A sentence that names a file describes an edit to the code, which a browser or a bot's store cannot
check, so "I updated the task board in demo/taskboard/index.html." is ignored. It can still match a library
entry, since matching runs before this rule.

## Library format

```json
{ "id": "moved-reminder",
  "says": ["moved your (?:\\w+ )?reminder to (?<day>Monday|...|Sunday)"],
  "check": { "type": "BOT_STATE", "reminderId": "r1", "expectedField": "day", "expectedValue": "{{day}}" } }
```

Regexes are compiled with the `i` flag. Placeholders are replaced in every string of the check, at any depth.

## Saved checks

`.tinkr/saved-checks.json`: `{ "schema": "tinkr-saved/1", "checks": [{ id, app, quote, check, passedAt }] }`.
One file for both apps (filtered by `app`). The runner passes `new Date().toISOString().slice(0, 10)`.
`savedToClaims` skips ids the agent mentioned this turn. `markRegressions` prefixes the reason of a failing
saved claim. `updateSaved` only adds or refreshes on PASS.

## Message sources

Web: `--message` > `TINKR_KIRO_SESSION` > `demo/taskboard/agent-reply.md` > nothing. `scripts/tinkr.mjs --hook`
reads `{"session_id"}` from STDIN (1.5 s limit, never fatal) and forwards `--message` if given.
Bot: `.tinkr/bot-state/last-reply.txt`.

## Grandma step kinds

`press { key, untilFocused? }`: with `untilFocused`, press the key up to 10 times until `getByLabel(name)`
is the active element, else the step fails. Plain `press` presses the key once. `type { text }` types into
the focused element. Both are described in plain words in the evidence ("Press Tab until "New task" is focused").

## Testing

Unit tests next to each file; fast-check properties in `extract.properties.test.ts`: hedged or negated
sentences never become claims or unmatched; every `plain` is a substring of the input; extraction is
deterministic; unmatched sentences match no entry and only ever become NO_CHECK claims. `truthScore` has
range and count properties. E2E (`TINKR_RUN_E2E=true`) runs the keyboard and refresh claims against the task board.
