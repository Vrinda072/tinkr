# Report — Requirements

Visual authority: `design/mockups/report.html`, `DESIGN.md`, `.kiro/steering/design.md`. No redesign.

1. `@tinkr/report` exports `renderReport(files: ResultsFile[], opts) -> string`, a standalone HTML document used by both apps.
2. `npm run report -w @tinkr/report` reads every `.tinkr/results-*.json`, writes `.tinkr/report.html`, prints its path.
3. Verdict labels: PASS "True", FAIL "False", COULDNT_CHECK "Couldn't check". No Misleading filter.
4. Each result shows: claim text, steps (ok/failed), "What it saw", and for FAIL the handback text ("Sent to Kiro").
5. Web results show the real screenshot (path relative to `.tinkr/report.html`) in the browser frame. Bot results show value rows, the log line and a saved-vs-claimed panel.
6. Headline: "N of M claims have problems" or "All M claims check out". "Demo data" badge only when `opts.demo`.
7. Keep J/K and arrow keys, the live region, pixel frames, navy band and responsive layout.
8. Data is embedded as JSON with `<` escaped; all text is HTML-escaped when drawn.
9. No fictional sections ("You weren't told", "What your app does now", unused ghosts).
