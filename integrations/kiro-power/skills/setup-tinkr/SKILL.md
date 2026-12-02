---
name: setup-tinkr
description: Set up Tinkr in a project. Runs `tinkr init`, which adds the Stop hook to .kiro/hooks/ and creates tinkr/checks.json. Use when the user wants Tinkr to check after every agent turn.
---

# Set up Tinkr

Powers can't install hooks themselves, so run the Tinkr command in the project folder:

```
npx --yes github:Vrinda072/tinkr init --tools kiro
```

It adds:

- `.kiro/hooks/tinkr.json`: a Stop hook that runs `npx --yes github:Vrinda072/tinkr hook kiro`.
  - 0 problems: exit 0, nothing is shown.
  - Problems: exit 1 with the handback on stderr, so Kiro starts another turn to fix them. A desktop alert says what is false.
  - After 3 failing runs in a row, or when the same problems come back, it stops asking and points to `.tinkr/report.html`.
- `.kiro/skills/tinkr/SKILL.md`: tells the agent to run Tinkr before saying it's done.
- `tinkr/config.json` (app address, test command, alerts), `tinkr/checks.json` (the checks) and `tinkr/README.md`.
- `.tinkr/` in `.gitignore`.

Running it again changes nothing. `npx --yes github:Vrinda072/tinkr uninstall` removes the hook and skill and keeps `tinkr/`.

If Chromium is missing, run `npx playwright install chromium` once.

## Add a check

Edit `tinkr/checks.json`. Tinkr reads the agent's last message and matches each sentence that says something was
done against these entries. An entry lists the phrases it matches (`says`, case-insensitive regexes) and the check to
run. Use names a user sees (labels, button text), never CSS selectors.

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

Steps: `goto`, `fill`, `click`, `reload`, `expect_text`, `press` (optionally `untilFocused`), `type`. Named capture
groups in `says` fill `{{name}}` placeholders in the check. A `TESTS` check is `{ "type": "TESTS", "command": "npm test", "baseline": "HEAD" }`.
