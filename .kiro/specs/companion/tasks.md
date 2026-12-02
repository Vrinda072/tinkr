# Tinkr companion — Tasks

- [x] 1. Spec (requirements, design)
- [x] 2. `packages/report/src/status.ts`: builders, `whoForClaim`, atomic `writeStatus`, `recordStatus`, `setStatusFixing`; tests
- [x] 3. `onClaims` in `runWebCheck` / `runBotCheck`; engine writes checking (before verifying) and done; `npm run tinkr` path (runners, report cli, `scripts/tinkr.mjs`)
- [x] 4. Hook sets `fixing: false` when it lets the agent stop with problems; engine test that a failing status write never fails a check
- [x] 5. `packages/companion/src/state.js` (pure) + tests: transitions, debounce, problems, summary, speaker order, click
- [x] 6. `paths.js`, `watch.js`, `icon.js` + tests
- [x] 7. Electron main, preload, window, tray, pid file, watchers
- [x] 8. Renderer: crew builders copied from the report, animations, bubbles, pointer test, sound, reduced motion
- [x] 9. Ran real Electron 33.2.1 against a temp project and checked a screenshot (colours, "!", check, bubble, silent load)
- [x] 10. CLI: `companion`, `companion stop`, config `companion`, hook autostart, init line, help, `files`, `npm run companion`; tests
- [x] 11. Rebuild `dist/tinkr.mjs`; npm install, build, test, typecheck, `npm run tinkr`

## Redesign (Dec 3): the tiny island replaces the walking crew
- [x] 12. Spec: requirements R2 to R4 and design rewritten for the island
- [x] 13. Pure state machine: quiet, watching, checking, alert (who is out, page), open, allGood; tests for paging, closing, the island "!" and open/close
- [x] 14. `paths.js` (sizes, bounds, drag, anchor on screen), `settings.js`, `layout.js` + tests
- [x] 15. Renderer: island scene copied from the template, crew placement and rise, sparkles, DOM card and labels, drag and click-through
- [x] 16. Main process: corner window, resize anchored at the corner, drag and saved position, focus while open, tray text
- [x] 17. Looked at real Electron screenshots of the tiny, checking, alert and open views
- [x] 18. CLI texts (init, help, start message) say island; rebuild `dist/tinkr.mjs`; build, test, typecheck, `npm run tinkr`

## Notes
- Existing test changed on purpose: `init.test.ts` config assertion gains `companion: true` (new projects default to on).
- `bundle.test.ts` help words gained `companion`.
- `truth.total` counts judged results (true, false, misleading), like the truth score.
- Grandma stands on the porch (the tiny house has no inside).
- Linux cannot forward mouse moves through a click-through window, so crew there are not clickable until a bubble shows.
