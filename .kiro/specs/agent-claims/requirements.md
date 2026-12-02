# Agent claims — Requirements

> **One sentence:** Tinkr reads the agent's own last message, quotes each sentence that says
> something was done, and runs the matching check. Deterministic: no LLM, no network.
>
> **Scope:** new package `packages/claims` (`@tinkr/claims`), small additions to
> `packages/verifier`, the two app runners, `scripts/tinkr.mjs`, and `apps/*/checks.json`
> (which replace `apps/*/claims.json`). Kiroween scope (Dec 2): verdicts stay PASS / FAIL /
> COULDNT_CHECK.
>
> **Prior art (ideas only, no code copied):** claimcheck (regex claim rules, PASS / FAIL /
> UNVERIFIABLE, truth score), Backcheck (sentence split, skip hedged and negated sentences, quote
> the exact sentence), TestSprite (passing tests banked into a suite that reruns).

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present),
the system is the named component.

## R1 — Reading the agent's message

**R1.1** WHEN `fromText(text)` is called, `@tinkr/claims` SHALL return `text` unchanged.

**R1.2** WHEN `fromTranscript(path)` reads a markdown transcript with `## Assistant` or
`**Assistant:**` headings, the system SHALL return the text of the LAST assistant section, up to the
next role heading (`User`, `Human`, `System`, `Assistant`). Role words inside code fences SHALL be ignored.

**R1.3** WHEN the file is JSONL (`.jsonl`/`.ndjson`, or it starts with `{"role"`), the system SHALL
return the `content` of the last line with `"role":"assistant"` and non-empty text. `content` MAY be a
string or an array of `{ "text" }` blocks. Lines that are not JSON SHALL be skipped.

**R1.4** WHEN a markdown file has no role headings at all, the system SHALL treat the whole file as
the message.

**R1.5** WHEN `fromKiroSession(sessionId, home = os.homedir())` is called, the system SHALL look for
`<home>/.kiro/sessions/*/<sessionId>/messages.jsonl` and return the `payload.content` of every line
with `payload.type === "assistant"` and `payload.operationType === "Say"`, from the LAST turn that
has any, joined with blank lines. Lines with `operationType` `Reasoning` and content `"..."` SHALL be
ignored. Turns are delimited by `payload.type` `turn_start` / `turn_end` and identified by `payload.turnId`.
A turn that has not ended yet SHALL still be read.

**R1.6** IF the file, session or sessions folder is missing or unreadable, or `sessionId` contains a
path separator or starts with a dot, THEN the reader SHALL return `null` and SHALL NOT throw.

## R2 — Sentences

**R2.1** WHEN `sentences(text)` is called, the system SHALL drop fenced code blocks, strip leading
heading, quote and list markers, and split each line into sentences at `.`, `!` and `?` followed by
whitespace or end of line. It SHALL NOT split inside code spans, file names (`index.html`), decimals or
common abbreviations (`e.g.`, `i.e.`).

**R2.2** Each sentence SHALL carry `text` (the exact slice of the input, so it is always a substring of
the input) and `clean` (markdown, emoji and extra spaces removed, used for matching).

**R2.3** Sentences SHALL NOT span lines.

## R3 — Which sentences are assertive

**R3.1** WHEN `isAssertive(sentence)` is called, the system SHALL return false for a sentence that is a
question, introduces a list (ends with `:`), is hedged / future / conditional, is negated in its main
clause, or describes the past or something other than the app's state now. Otherwise it SHALL return true.
The rules and examples are listed in design.md.

**R3.2** A negation word inside a purpose or reason clause (after `so`, `because`, `since`, `which`,
`while`, `although`, `though`, `whereas`) SHALL NOT make the sentence negated.

## R4 — Check library

**R4.1** Each app SHALL have a library file `apps/<app>/checks.json`: an array of
`{ "id", "says": [regex, ...], "check": { ... } }`. `id` is lowercase letters, digits and dashes; ids are unique.

**R4.2** A sentence SHALL match an entry WHEN any `says` regex matches its `clean` text,
case-insensitively. The first matching entry in file order wins.

**R4.3** WHEN a matching regex has named capture groups, the system SHALL replace every `{{name}}`
in any string of the entry's `check` with the captured text. IF a `{{name}}` has no captured value,
THEN that regex SHALL count as not matching.

**R4.4** IF a library has an invalid shape, a duplicate id or a regex that does not compile, THEN
loading SHALL throw an error naming the entry.

## R5 — Extracting claims

**R5.1** WHEN `extractClaims(text, app, library)` is called, the system SHALL return
`{ claims, unmatched }` in the order the sentences appear.

**R5.2** Each claim SHALL have `plain` equal to the exact sentence as written, `source: "agent"`, and
id `<app>-<libraryId>`, with `-2`, `-3` added for repeats.

**R5.3** An assertive sentence that matches no entry SHALL be listed in `unmatched` WHEN it contains a
done-verb (added, fixed, works, now, saved, moved, created, updated, made, supports, survive, and the
others listed in design.md) and does not name a file path. Other assertive sentences (for example
"Done!") SHALL be ignored.

**R5.4** A sentence that is not assertive SHALL never become a claim and never appear in `unmatched`.

**R5.5** `extractClaims` SHALL be deterministic: the same input gives the same output.

## R6 — Verifier additions

**R6.1** `truthScore(results)` SHALL return `{ score, pass, fail, couldntCheck }` where
`score = round(100 * pass / (pass + fail))`, and `null` WHEN `pass + fail = 0`. Couldn't-check
results SHALL NOT affect the score.

**R6.2** `Claim` SHALL have an optional `source` of `"agent"` or `"saved"`. Results file entries SHALL
carry `source`, defaulting to `"agent"`.

**R6.3** WHEN no checker accepts a claim, `verify()` SHALL return COULDNT_CHECK with the reason
`Tinkr doesn't have a check for this yet.`

**R6.4** `@tinkr/claims` SHALL import from `@tinkr/verifier` types only.

## R7 — Couldn't-check claims

**R7.1** WHEN a runner has unmatched sentences, it SHALL turn each into a Claim with
`check: { "type": "NO_CHECK" }` and id `<app>-no-check-<n>`, so `verify()` returns COULDNT_CHECK.

**R7.2** The printed output, the report and the handback file SHALL show the exact quote of each
couldn't-check claim. Couldn't-check claims SHALL NOT be counted as problems.

## R8 — Saved checks

**R8.1** WHEN a claim PASSes, the system SHALL save `{ id, app, quote, check, passedAt }` in
`.tinkr/saved-checks.json` (`passedAt` is a `YYYY-MM-DD` date injected by the runner). Claims with a
NO_CHECK check SHALL NOT be saved.

**R8.2** On every run, the system SHALL rerun the saved claims of that app that the agent did not
mention this turn, with `source: "saved"`.

**R8.3** WHEN a saved claim FAILs, its reason SHALL start with
`This used to work (checked <date>) and now fails: `.

**R8.4** A FAIL or COULDNT_CHECK SHALL NOT remove or change a saved check. A PASS SHALL refresh its date.

**R8.5** A missing or corrupt saved-checks file SHALL be treated as empty.

## R9 — Runners and the hook

**R9.1** The web runner SHALL take the message from, in order: `--message <path>`; the Kiro session in
`TINKR_KIRO_SESSION` (when it is found); `demo/taskboard/agent-reply.md` when it exists; otherwise
nothing, and only saved checks run.

**R9.2** WHEN `scripts/tinkr.mjs --hook` runs, it SHALL read the hook's STDIN JSON, and pass
`session_id` to the web runner as `TINKR_KIRO_SESSION`. Missing, empty or invalid STDIN SHALL NOT cause an error.

**R9.3** The bot runner SHALL take the message from `.tinkr/bot-state/last-reply.txt`.

**R9.4** Each runner SHALL print the truth score line (`Truth score: 50% (1 true, 1 false, 1 couldn't check)`)
and one line per claim: `<VERDICT>  "exact quote"`.

**R9.5** `npm run tinkr`, `--hook`, the 3-try loop guard and the handback SHALL keep working. The
handback SHALL quote the exact sentence of each FAIL.

## R10 — Library entries shipped

**R10.1** Web: `survives-refresh` (the existing 6 steps) and `keyboard-add` (goto /, press Tab until
"New task" is focused, type "Call mum", press Enter, expect text "Call mum").

**R10.2** Bot: `moved-reminder`, with `expectedValue: "{{day}}"`, `reminderId: "r1"`, `expectedField: "day"`.

**R10.3** The Grandma checker SHALL support the step kinds `press` (optional `untilFocused`: an
accessible name) and `type` (types into the focused element). IF the field never gets focus within
10 presses, THEN that step SHALL fail.

## R11 — Demo result (acceptance)

With `demo/taskboard/agent-reply.md` and the task board running (index.html unchanged):
"New tasks now survive a refresh." FAIL at step 6 of 6; the keyboard sentence PASS; the empty-state
sentence COULDNT_CHECK; "I'll add due dates next if you want them.", "I didn't touch the styling." and
"Done!" ignored; truth score 50%. Bot: "I moved your reminder to Friday." FAIL (expected Friday, saved Wednesday).
