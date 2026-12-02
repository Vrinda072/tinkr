# Bot anywhere — Tasks

- [x] 1. Claims: `clauses()` splits before past-tense verbs and gives the subject back; guards for `where/that/...` and one-action moves (R8)
- [x] 2. Claims: `extractClaims` splits when one part matches or all parts are work; unmatched parts are COULDNT_CHECK; `clauses` exported; table tests (R8)
- [x] 3. Bot: log types and the three readers, `parseTranscript`, `mergeTranscripts`, hand-written fixtures (R1)
- [x] 4. Bot: `findBotLog` with config path/glob and no-setup discovery (R2)
- [x] 5. Bot: action and value word tables, clause parser, call matcher, value extraction and comparison (R3, R4)
- [x] 6. Bot: `buildGenericClaims`, `ACTION_DONE` and `VALUE_MATCHES` checkers, registered in `checkers.ts` (R3, R4)
- [x] 7. Bot: `runBotCheck` reads the log, keeps the demo check first, never saves generic claims, silent without a log (R2.3, R5)
- [x] 8. CLI: config `bot.log`, `logChanged` gate and `readLogChange`, engine wiring (R6)
- [x] 9. Report: Thief voice and bubble lines for both checks, table-tested (R7)
- [x] 10. Tests: readers, discovery, parse, values, ACTION_DONE and VALUE_MATCHES tables, gate, config, end-to-end on a temp folder (R9)
- [x] 11. README two-apps paragraph in plain words; `npm run build`; `npm test`; `npm run typecheck`; `npm run tinkr`
