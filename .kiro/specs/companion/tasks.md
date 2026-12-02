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

## Notes
- Existing test changed on purpose: `init.test.ts` config assertion gains `companion: true` (new projects default to on).
- `bundle.test.ts` help words gained `companion`.
- `truth.total` counts judged results (true, false, misleading), like the truth score.
- Linux cannot forward mouse moves through a click-through window, so crew there are not clickable until a bubble shows.
