# Agent claims — Tasks

- [x] 1. Verifier: `truthScore()`, optional `Claim.source`, `source` in results entries, reason "Tinkr doesn't have a check for this yet." (R6)
- [x] 2. Scaffold `packages/claims` (`@tinkr/claims`, vitest + fast-check, types-only verifier dependency) and add it to root `test` / `typecheck`
- [x] 3. `sentences()` with markdown stripping and exact-slice quoting (R2)
- [x] 4. `isAssertive()` rules, listed in design.md (R3)
- [x] 5. Check library: schema, loader, `matchEntry`, `{{name}}` placeholders (R4)
- [x] 6. `extractClaims()` and `unmatchedToClaims()` (R5, R7.1)
- [x] 7. Readers: `fromText`, `fromTranscript` (markdown, JSONL), `fromKiroSession` (R1)
- [x] 8. Saved checks: load, write, rerun as source "saved", regression reason (R8)
- [x] 9. Text helpers: truth score line, claim lines, couldn't-check note (R7.2, R9.4)
- [x] 10. Property tests with fast-check (R5.4, R5.5, substring, unmatched)
- [x] 11. Grandma: `press` (with `untilFocused`) and `type` steps with unit tests (R10.3)
- [x] 12. `apps/web/checks.json` and `apps/bot/checks.json`; delete both `claims.json` (R10.1, R10.2)
- [x] 13. Web runner: message sources, saved checks, truth score output (R9.1, R9.4)
- [x] 14. Bot runner: last-reply.txt, saved checks, truth score output (R9.3, R9.4)
- [x] 15. `scripts/tinkr.mjs`: hook STDIN session id, `--message`, per-app summary (R9.2, R9.5)
- [x] 16. Report: "Saved check." label for source "saved"; e2e tests moved to the library
- [x] 17. README, demo/README.md, Power docs and steering updated for `checks.json`
- [x] 18. Verify: `npm install`, `npm test`, `npm run typecheck`, e2e, demo run, hook run (R11)
