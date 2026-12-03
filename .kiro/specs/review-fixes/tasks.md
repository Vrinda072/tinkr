# Review fixes — Tasks

- [x] 1. Spec (requirements, design, tasks)
- [x] 2. Web: `outcome.ts` (pure), `words.ts` classify order, extra promises, `settle.ts` outcome rows, tables
- [x] 3. Web: `builtin-try.ts` snapshots and waiting, `find-and-try.ts` steps and location, `map-builtin.ts` words
- [x] 4. Web: audit fixes (`builtins.json` app-loads speed words); regression unit tests (Save profile does nothing)
- [x] 5. Web: browser e2e with fixture pages (does nothing -> COULDNT_CHECK, shows "Profile saved" -> PASS) behind TINKR_RUN_E2E
- [x] 6. Verifier: `merge.ts` (`mergeEntries`, `toEntries`, `entriesToResults`) with table tests
- [x] 7. Claims: `truthScoreLine` with coverage; Report: `mapEntries` merges, `status.json` truth, template coverage
- [x] 8. CLI engine uses merged entries (score, lines, handback, problems); bot routing; tests
- [x] 9. End-to-end on a temp folder: web fixture plus OpenAI-style `logs/chat.json`
- [x] 10. CLI: `how.ts` hint forms, used by init, check, report, hook, engine; tests
- [x] 11. CLI: `tinkr doctor` (`doctor.ts`, args, help, bin); tests
- [x] 12. Scripts: `test:scripts` works on Node 20, 22, 24; CLI tests hermetic without Chromium
- [x] 13. Grandma: plain error for an unknown or malformed step; tests
- [x] 14. README: npx forms, how to get `tinkr`, doctor, apps/bot honesty note
- [x] 15. PROJECT_PLAN log, rebuild `dist/tinkr.mjs`, build, test, typecheck, e2e, Node 24 scripts, temp-folder demos
