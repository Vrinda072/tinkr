# History — Requirements

> **One sentence:** the island on the person's screen flags a problem briefly and then gets out of the way; the report keeps
> every problem ever flagged in this project, and which ones got fixed.
>
> **Scope:** `packages/report` (history, render, template, writer, report CLI), `packages/cli` (engine), `packages/companion`
> (`src/state.js` and its tests), `apps/bot` (one claim, one verdict), `dist/tinkr.mjs`.
> Out of scope: any change to the island scene, the crew, the music; the top of the report (truth score, candles); `demo/`,
> `design/mockups/`. Builds on `companion`, `report-island` and `real-only`.

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present).
Verdict keys: `false`, `misleading`, `true`, `cc`. A "problem" is a `false` or `misleading` result.

## R1 — History file
**R1.1** WHEN a check finishes, Tinkr SHALL append one line to `.tinkr/history.jsonl`:
`{"at", "turn", "results": [{"id","said","who","verdict","bubble","voice"}]}`, with `at` an ISO time and `turn` counting 1, 2, 3...
per project.
**R1.2** A line SHALL hold claims only: no evidence items, logs or images. WHERE a result has a screenshot, the line SHALL keep
its path in an optional `shot` field.
**R1.3** Tinkr's own passing checks, which status.json also leaves out, SHALL NOT be written.
**R1.4** WHEN the file would hold more than 500 lines, Tinkr SHALL drop the oldest. Turn numbers SHALL keep rising and never repeat.
**R1.5** The file SHALL be written through a temp file and a rename. IF a line cannot be read THEN Tinkr SHALL skip it and keep the rest.
**R1.6** IF writing history fails THEN the check SHALL still finish and report as before.

## R2 — Problems so far
**R2.1** The report SHALL derive, from the history alone, every problem ever seen, grouped by claim id.
**R2.2** Each group SHALL have `firstSeen` and `lastSeen` (turn and time) and `fixed`.
**R2.3** `fixed` SHALL be the first turn after `lastSeen` where a result with the same claim id, or the same sentence (ignoring case
and outer spaces), was `true`. IF there is none THEN `fixed` SHALL be null (still open).
**R2.4** A claim that failed again after a fix SHALL be open again. A claim that stopped being checked SHALL stay open.
**R2.5** The list SHALL be newest first (by when it was first caught), whatever the order of the lines.

## R3 — The report
**R3.1** WHERE the history holds at least one problem, the report SHALL show, below the current check and its closing line, a
section "Everything Tinkr has caught" in the island style. Otherwise it SHALL leave the section out.
**R3.2** Open problems SHALL come first as small tombstones, then fixed ones as small lit candles marked "Fixed on turn N".
**R3.3** Each SHALL show who caught it, what Your AI said, and the crew member's sentence. Newest first inside each group.
**R3.4** The headline, the line under it, the truth score, the candles at the top and the three places SHALL stay about the latest check.
**R3.5** All text from the history SHALL be HTML-escaped, and the data SHALL be injected the way the report's other data is.

## R4 — The island on the screen
**R4.1** WHEN a new problem is found, its crew member SHALL come out with one sentence (their bubble text) and "Show me". Nothing else
SHALL be added to the island.
**R4.2** WHILE a character is out, after 20 seconds the next problem SHALL come out, and after the last one the character SHALL go
back into the island. Each stays 20 seconds. WHILE the pointer is on the card, the character SHALL stay.
**R4.3** WHEN a problem is flagged, the island's red "!" SHALL show from the moment the character goes back, and fade 2 minutes after
the check. After that the island SHALL look quiet until a check finds something new.
**R4.4** WHEN the person clicks the island (with problems from the latest check), the latest problems SHALL come out again, all of
them, 20 seconds each, even after the "!" has faded. That SHALL NOT bring the "!" back.
**R4.5** WHEN a problem's claim id was already a problem in the previous check, it SHALL NOT come out again. IF every problem in
the check was already seen THEN nobody comes out and the island shows the "!" for 2 minutes. IF some are new THEN only those come out.
**R4.6** A claim that passed in between and fails again SHALL count as new.
**R4.7** Time SHALL only come in as an argument (`now`); the state functions SHALL NOT read a clock.
**R4.8** WHEN the companion starts, a problem already in status.json SHALL show as the "!" only; it SHALL NOT come out by itself.

## R5 — One claim, one verdict (bot)
**R5.1** WHEN a claim states a value ("I moved our call to Friday at 3pm."), VALUE_MATCHES SHALL decide it, and ACTION_DONE SHALL NOT
add a second result for that claim.
**R5.2** The call that ACTION_DONE would have shown SHALL stay as a step in the one result's evidence.
**R5.3** The end-to-end test SHALL expect exactly two results: email FAIL, Friday FAIL.

## R6 — Build
**R6.1** `dist/tinkr.mjs` SHALL be rebuilt, and every existing test SHALL still pass.
