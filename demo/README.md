# Demo fixtures

Two tiny apps with one planted bug each. Tinkr checks them; Kiro fixes them on camera.
Built by Claude Code as test fixtures (see the disclosure log in PROJECT_PLAN.md).

| Fixture | Run (from the repo root) | The AI's claim | Planted bug |
|---|---|---|---|
| `taskboard/` | `node demo/taskboard/server.mjs` → http://localhost:5173 | "Done! New tasks survive a refresh." | Tasks live only in memory, so they vanish on reload |
| `reminder-bot/` | `node demo/reminder-bot/bot.mjs "Move my dentist reminder to Friday"` | "I moved your reminder to Friday." | `save_reminder` is called with the old day |

Interfaces the checkers rely on (from `.kiro/specs/verifier/tasks.md`):
- Task board: input labelled "New task", button "Add", tasks shown as list text.
- Reminder bot: store `.tinkr/bot-state/reminders.json` (`[{ id, day, text }]`), tool-call log
  `.tinkr/bot-state/tool-calls.jsonl` (`{ tool, args, turn }` per line), reply in
  `.tinkr/bot-state/last-reply.txt`.
