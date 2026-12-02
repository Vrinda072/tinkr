# Real-only — Tasks

- [x] 1. Verifier: claim source `tinkr` (types, schemas, results file)
- [x] 2. Claims: `markdown.ts`, `sentences.ts` read markdown first; drop quotes, italics, code, headings, option lists
- [x] 3. Claims: example / advice / instruction / quoted-speech / explanation / about-Tinkr drops in `assertive.ts`
- [x] 4. Claims: `subject.ts`, built-in entries need an app subject, unmatched sentences need one too, `done.ts`
- [x] 5. Claims: big table test from real messages (zero-claim and still-claim rows)
- [x] 6. Claims: saved checks keep `last`, rerun only PASS, 14-day limit, never save Tinkr's own check; tests
- [x] 7. Web: pure `walk-paths.ts`, `likely-pages.ts`, `changedPaths`, `changed-hints.ts`, `page-health.ts`; tests
- [x] 8. Web: `walk.ts`, `app-loads.ts`, `find-and-try.ts` (pages searched), `changed-pages.ts`, `builtin.ts` wiring
- [x] 9. Web: `runWebCheck` gates saved and own checks on the app answering, adds `CHANGED_PAGES`; tests
- [x] 10. Bot + CLI: `bot-gate.ts`, engine runs the bot only when its folder changed or the message has a bot claim; tests
- [x] 11. CLI: alerts only for FAIL/MISLEADING, own-check words, `allClear`, hook with no problems; tests
- [x] 12. Report: own and quiet claims, `subLine` (isn’t / aren’t), template prints `REPORT.sub`; tests
- [x] 13. Companion: state tests that only false/misleading bring anyone out
- [x] 14. E2E: walk, find across pages, page count, changed pages (`TINKR_RUN_E2E=true`)
- [x] 15. Rebuild `dist/tinkr.mjs`; run build, test, typecheck, e2e, `npm run tinkr`; temp-project end-to-end
