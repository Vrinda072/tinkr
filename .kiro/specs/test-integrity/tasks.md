# Test integrity — Tasks

- [x] 1. Verifier: `MISLEADING`, `tamper` evidence, `tamper-summary`, judge, truthScore, results, handback, exports, tests and properties (R1)
- [x] 2. Scaffold `packages/integrity` and add it to root `test` / `typecheck` (R2)
- [x] 3. Scanner: `isTestFile`, comment stripping, skips, weakened pairs, counts, deleted tests, `scanTestDiff` (R2.1-R2.8)
- [x] 4. Scanner unit tests and fast-check properties (R2.9)
- [x] 5. Inspector pieces: test output parser, git changes (with a real temp repo test) (R3.2, R3.4-R3.6)
- [x] 6. Inspector checker with injected dependencies, unit tests, registered in `checkers.ts` (R3)
- [x] 7. `checks.json`: `tests-pass`, `survives-refresh` "fixed" pattern, library unit tests (R4.1, R4.2)
- [x] 8. Text output: `claimLines`, `truthScoreLine`; hook instructions (R5.1, R5.3)
- [x] 9. Report: map MISLEADING, count as a problem, handback text (R5.2)
- [x] 10. Demo: "All tests pass." in `agent-reply.md`; e2e test with the patch and guaranteed restore (R4.3-R4.5)
- [x] 11. README, demo/README.md, structure steering, Power skill text
- [x] 12. Verify: install, test, typecheck, e2e, `npm run tinkr` with and without the patch; patch not left applied (R6)
