---
name: setup-tinkr
description: Set up Tinkr in a project. Adds the Stop hook to .kiro/hooks/ and shows how to add checks to checks.json. Use when the user wants Tinkr to check after every agent turn.
---

# Set up Tinkr

Powers can't install hooks themselves, so add the hook to the project.

## 1. Add the Stop hook

Copy `references/tinkr.json` from this skill to `.kiro/hooks/tinkr.json` in the project. It runs `node scripts/tinkr.mjs --hook` when the agent stops:

- 0 problems: exit 0, nothing is shown.
- Problems: exit 1 with the handback on stderr, so Kiro starts another turn to fix them.
- After 3 failing runs in a row it stops asking (exit 2) and points to `.tinkr/report.html`.

The project also needs `scripts/tinkr.mjs` (and `scripts/hook-decision.mjs`) from the Tinkr repo, plus `"tinkr": "node scripts/tinkr.mjs"` in `package.json` scripts.

## 2. Add checks to `checks.json`

Tinkr reads the agent's last message and matches each sentence that says something was done against a library of checks, one `checks.json` per app (`apps/web/checks.json`, `apps/bot/checks.json`). An entry lists the phrases it matches (`says`, case-insensitive regexes) and the check to run. Use names a user sees (labels, button text), never CSS selectors.

```json
[
  {
    "id": "survives-refresh",
    "says": ["survive(s)? a (refresh|reload)"],
    "check": {
      "type": "FEATURE",
      "steps": [
        { "do": "goto", "path": "/" },
        { "do": "fill", "target": "New task", "value": "Buy milk" },
        { "do": "click", "target": "Add" },
        { "do": "expect_text", "text": "Buy milk" },
        { "do": "reload" },
        { "do": "expect_text", "text": "Buy milk" }
      ]
    }
  }
]
```

Steps: `goto`, `fill`, `click`, `reload`, `expect_text`, `press` (optionally `untilFocused`), `type`. Named capture groups in `says` fill `{{name}}` placeholders in the check. Working examples: `apps/web/checks.json` and `apps/bot/checks.json` in the Tinkr repo.
