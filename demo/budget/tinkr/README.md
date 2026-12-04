# Tinkr checks

`checks.json` is the list of things Tinkr knows how to check. When your AI says something is done,
Tinkr finds the check whose `says` words match that sentence, runs it on your running app, and tells you
if it is true.

## Add a check

Each entry has three parts:

- `id`: a short name (lowercase letters, digits, dashes).
- `says`: words your AI might use. Each is a pattern (a regular expression), not case sensitive.
  `"survive(s)? a (refresh|reload)"` matches "New tasks now survive a refresh."
- `check`: what Tinkr does on your app, written the way a person would.

Example, for a task board where the AI says "New tasks now survive a refresh.":

```json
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
```

Steps use the names a person sees (a field's label, a button's text), never CSS selectors:
`goto`, `fill`, `click`, `reload`, `expect_text`, `press` (with `untilFocused` to tab to a field), `type`.

A `TESTS` check runs a command, like `{ "type": "TESTS", "command": "npm test", "baseline": "HEAD" }`.

## Good to know

- `config.json` holds your app's address (`appUrl`), your test command and the alert mode
  (`notify`, `all` or `off`). Tinkr only opens localhost.
- If a sentence sounds like "I did X" and no check matches it, Tinkr says "Couldn't check" and quotes it.
- Results, the report and the saved checks live in `.tinkr/`. Run `npx github:Vrinda072/tinkr report` to open the report.
- Tell your AI never to edit this file to make a claim pass.
