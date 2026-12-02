---
inclusion: always
---

# Tinkr — Structure (scoped Nov 30, see PROJECT_PLAN.md)

```
packages/
  claims/         # Reads the agent's own words: sentences, assertive filter, check library, saved checks.
  integrity/      # Pure tamper scanner: skipped, weakened or deleted tests (MISLEADING evidence).
  verifier/       # THE SKELETON. Claim, Checker, Observation, Verdict, Evidence, verify().
                  # Pure TypeScript, no browser, no network. Apps plug checkers into it.
apps/
  web/            # Tinkr for apps: Grandma checker (Playwright) + report page
  bot/            # Tinkr for bots: state checker (reads a store + tool-call log) + report page
integrations/
  kiro-power/     # POWER.md + hook: run checks after an agent turn, hand back fails, recheck
demo/
  taskboard/      # fixture web app, planted bug: new tasks vanish after a refresh
  reminder-bot/   # fixture assistant, planted bug: "moved to Friday" saves a different day
.kiro/hooks/      # rerun checks after agent edits
```

Not now (stretch, see PROJECT_PLAN.md): the Thief, Listener,
"You weren't told", Misleading verdict, MCP server, `npx tinkr`, Claude/Codex wrappers.

Legacy: `packages/core` and `apps/quest` are the earlier camera prototype. Do not build on or
import from them.

## Conventions
- One concept per file; files under ~200 lines.
- Tests sit next to source as `*.test.ts`.
- Apps import only from `@tinkr/verifier`'s entry point, never deep paths.
- A new kind of check = a new Checker in an app. The verifier never changes for it.
