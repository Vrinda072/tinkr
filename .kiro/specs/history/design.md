# History — Design

## Pieces
```
packages/report/src/history.ts   pure: buildHistoryLine, parseHistory, trimHistory, problemsSoFar; IO: readHistory, recordHistory
packages/report/src/render.ts    option `history` -> data.caught (problemsSoFar)
packages/report/src/write.ts     reads <dir>/history.jsonl and passes it to renderReport
packages/report/src/cli.ts       npm run report: recordHistory before writeReport
packages/cli/src/engine.ts       recordHistory(files) before writeReport (so the report holds this turn)
packages/report/src/template.html  caughtSection(): small tombstones, lit candles
packages/companion/src/state.js  timers, seen, fade
apps/bot/src/generic/build.ts    value claim replaces its action claim
```

## History
- One writer, `recordHistory(files, dir, now)`. It reads the file, takes `max(turn)+1`, rewrites the newest 500 lines through a
  temp file and a rename, and never throws. Rewriting (not appending) drops damaged lines and the oldest in one step; 500 small
  lines is a few hundred KB at most.
- Lines are built from `mapEntries` (the same words as status.json and the report), so the island, the report and the history agree.
- `problemsSoFar` walks lines by turn. A group is one claim id; its words, crew member and verdict come from the first sighting.
  `fixed` is the first line after `lastSeen` with a `true` result of the same id or the same normalised sentence.
- Not a verdict: a view of past verdicts. Nothing here judges.

## Report
`data.caught` is the list. The template draws it after the closing line: a tombstone (`.stone.small`) for open problems, a lit candle
(`.lit`) for fixed ones with "Fixed on turn N". The section is left out when the list is empty. The top of the page still reads
`data.claims` only.

## Companion state machine
New constants: `PAGE_MS = 20_000` (each character out), `BANG_MS = 120_000` (the red "!").
New state: `latest` (all problems of the last check), `seen` (their claim ids), `bangUntil`. `problems` is what pages now: only the new
ones, or all of `latest` for an on-demand view.

```
done with problems, some new  -> alert, out, page 0, "pop"; dismissed=false; bangUntil = now+BANG_MS
done with problems, none new  -> alert, dismissed (no pop): "!" until bangUntil
at start (initial)            -> alert, dismissed: "!" only
tick, alert, character out    -> hovering: hold. After PAGE_MS: next page (if auto), else dismissed=true
view.islandBang               -> alert && dismissed && now < bangUntil
click island, alert dismissed -> showLatest: problems=latest, page 0, auto, pop
```
After the fade the mode stays `alert` and dismissed: it draws like quiet (tiny, no "!"), and a click brings the latest problems back.
`seen` is carried through the "checking" status and replaced on each "done". Paging by hand stops the automatic advance; the
20 seconds still end the visit.
Time: every function takes `now`; tests pass their own.

## Bot
`buildGenericClaims` removes the action claim it just made when the same sentence states a value and adds the value claim with
`action: "Your assistant <phrase>: it called <tool>"`; `judgeValues` writes that as a `step` evidence item.
