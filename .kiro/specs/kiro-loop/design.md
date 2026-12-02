# Kiro loop — Design

```
agent stops ─▶ Stop hook (command): node scripts/tinkr.mjs --hook
                 ├ web check (if :5173 answers) ─▶ .tinkr/handback-web.txt
                 ├ bot check (if reminders.json) ─▶ .tinkr/handback-bot.txt
                 ├ report ─▶ .tinkr/report.html
                 ├ combine ─▶ .tinkr/handback.txt
                 └ decideHook(problems, attempts)
                      ├ 0 problems ─▶ silent, exit 0, attempts = 0
                      ├ problems, attempt 1-2 ─▶ handback + instructions on STDERR, exit 1
                      │     Kiro starts another turn with STDERR as the reason ─▶ agent fixes ─▶ stops ─▶ hook fires again
                      └ 3rd consecutive failure ─▶ short message on stdout, exit 2, attempts = 0
```

- **Hook format:** `.kiro/hooks/tinkr.json`, `{ "version": "v1", "hooks": [ { name, description, trigger: "Stop", timeout: 180, action: { type: "command", command } } ] }`. Exit codes for Stop command hooks: 0 = response stays finished, 1 = Kiro starts another turn using STDERR (or STDOUT if STDERR is empty), 2 = informational, response stays finished. The old `askAgent` hooks are gone; the command action returns the evidence directly through STDERR, so the agent doesn't have to run anything itself.
- **Decision logic:** `scripts/hook-decision.mjs` exports `decideHook({ problems, attempts, handback, reportPath })` → `{ exitCode, stream, message, nextAttempts }`. Pure, tested in `scripts/hook-decision.test.mjs` with `node:test`. `scripts/tinkr.mjs` only does I/O around it.
- **Loop guard:** `.tinkr/hook-attempts.json` (`{ "attempts": n }`) holds the count of consecutive failing runs. It resets on a clean run and when the guard trips. A missing or invalid file counts as 0.
- **Quiet and idempotent:** the script deletes stale per-app files before each run and rewrites `handback.txt` in full. Hook mode prints nothing on success.
- **Loop safety:** the instructions forbid editing claims.json, Tinkr's checkers, scripts/tinkr.mjs and tests, so a FAIL can only be cleared by a real fix. A crash in hook mode exits 2.
- **Power (Agent Plugins format):** `plugin.json` (manifest), `dev.kiro/INSTRUCTIONS.md` (overview), `dev.kiro/steering/tinkr.md` (agent rules), `skills/check-claims/SKILL.md` (on-demand check), `skills/setup-tinkr/SKILL.md` + `references/tinkr.json` (copy of the Stop hook). Powers can't install hooks, so setup is a skill.
- **Handback format** (written by each app via `@tinkr/verifier`): `Tinkr found N problem(s).` then blocks of `Claim / What Tinkr observed / Screenshot`. The combined file sums the counts and groups blocks under `## Web app` and `## Bot`.
