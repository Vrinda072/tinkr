# Kiro loop — Design

```
agent turn ends ─▶ hook (agentStop, askAgent)
                    └▶ agent runs `npm run tinkr`
                         ├ web check (if :5173 answers) ─▶ .tinkr/handback-web.txt
                         ├ bot check (if reminders.json) ─▶ .tinkr/handback-bot.txt
                         ├ report ─▶ .tinkr/report.html
                         └ combine ─▶ .tinkr/handback.txt
                    └▶ agent reads handback.txt
                         ├ "found 0 problems" ─▶ stays silent
                         └ problems ─▶ fixes the app, never the claims/checks/tests
fix ends the turn ─▶ hook fires again ─▶ recheck
```

- **Hook format:** Kiro `.kiro.hook` JSON (`name`, `description`, `version`, `enabled`, `when.type`, `then.type`). Both hooks use `then.type: "askAgent"`, because a `runCommand` action at agent stop can't pass its output back to the agent. The prompt tells the agent to run the command itself.
- **Quiet and idempotent:** the script deletes stale per-app files before each run and rewrites `handback.txt` in full. The prompt says to reply with nothing when there are 0 problems.
- **Loop safety:** the agent only edits the app. Claims (`claims.json`), Tinkr checkers and tests are off limits, so a FAIL can only be cleared by a real fix.
- **Power:** `POWER.md` (frontmatter + docs), `steering/tinkr.md` (agent rules), `hooks/*.kiro.hook` (copies of the repo hooks, to copy into a project's `.kiro/hooks/`).
- **Handback format** (written by each app via `@tinkr/verifier`): `Tinkr found N problem(s).` then blocks of `Claim / What Tinkr observed / Screenshot`. The combined file sums the counts and groups blocks under `## Web app` and `## Bot`.
