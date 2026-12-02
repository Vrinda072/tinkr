# Kiro loop — Requirements

1. When the Kiro agent stops, Tinkr checks the claims and hands any problems back to the agent with the evidence. After the agent's fix, the next stop checks again.
2. `npm run tinkr` (root) runs the web check if http://localhost:5173 answers, the bot check if `.tinkr/bot-state/reminders.json` exists, then the report. An app that can't run is noted as "Couldn't check", never a failure.
3. It writes `.tinkr/handback.txt`: both apps' FAIL sections, or `Tinkr found 0 problems.`. Without `--hook` it prints a 2-3 line summary and the report path, and exits 0 unless the script crashes.
4. `.kiro/hooks/tinkr.json` (current hook format, `version: "v1"`) defines one hook, "Tinkr checks the agent's claims": trigger `Stop`, timeout 180, command action `node scripts/tinkr.mjs --hook`. Stop hooks take no matcher.
5. `node scripts/tinkr.mjs --hook` runs the same checks and writes the same report and handback files, then:
   - 0 problems: prints nothing, resets the attempt counter, exits 0.
   - Problems: writes the full handback plus fix instructions to STDERR (never edit claims.json, Tinkr's checkers, scripts/tinkr.mjs or tests; say in one sentence what changed) and exits 1, so Kiro starts another turn.
   - Loop guard: `.tinkr/hook-attempts.json` counts consecutive failing runs. On the 3rd, it prints a short message to stdout (problem count, 3 tries, report path), resets the counter and exits 2.
   - If the script itself crashes in hook mode, it exits 2 so a crash never starts another turn.
6. The decision logic is a pure function (`problems`, `attempts` → `exitCode`, `stream`, `message`, `nextAttempts`) with `node:test` unit tests. `npm run test:scripts` runs them and the root `npm test` includes them. No new dependencies.
7. `integrations/kiro-power/` is an Agent Plugin: `plugin.json`, `dev.kiro/INSTRUCTIONS.md`, `dev.kiro/steering/tinkr.md`, `skills/check-claims/`, `skills/setup-tinkr/` (with `references/tinkr.json`, the Stop hook file). Powers can't install hooks, so `setup-tinkr` explains how to add it. No MCP server.
8. README "Use Tinkr in Kiro" describes the install (Powers → Add Custom Power → Import power from GitHub or from a folder), the Stop hook and the loop guard.
9. `demo/`, `design/mockups/`, `apps/` and `packages/` are not modified.
