# History — Tasks

- [x] 1. Spec (requirements, design, tasks)
- [x] 2. `history.ts`: build a line, parse, trim to 500, `problemsSoFar`, `recordHistory`; tests
- [x] 3. Wire `recordHistory` into the engine and `npm run report`; `writeReport` reads the file; `render.ts` adds `caught`
- [x] 4. Template: "Everything Tinkr has caught" (small tombstones, lit candles, "Fixed on turn N"); render tests
- [x] 5. Companion state: 20s pages, back into the island, 2 minute "!", on-demand click, already-seen problems; tests with `now`
- [x] 6. Bot: one claim, one verdict (VALUE_MATCHES decides, ACTION_DONE kept as a step); e2e expects email FAIL, Friday FAIL
- [x] 7. Rebuild `dist/tinkr.mjs`
- [x] 8. `npm run build`, `npm test`, `npm run typecheck`, `npm run tinkr` twice, inspect `.tinkr/history.jsonl`

## Notes
- Old companion tests replaced deliberately: the 5 second paging, "the '!' stays until the next check" and "click brings back the page
  they were on" described the old behaviour.
- The bot change was already in the working tree when this spec started (made by another session); it was reviewed and its tests run here.
