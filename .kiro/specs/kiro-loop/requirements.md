# Kiro loop — Requirements

1. When the Kiro agent finishes a turn, Tinkr checks the claims and hands any problems back to the agent with the evidence. After the agent's fix, the next turn end checks again.
2. `npm run tinkr` (root) runs the web check if http://localhost:5173 answers, the bot check if `.tinkr/bot-state/reminders.json` exists, then the report. An app that can't run is noted as "Couldn't check", never a failure.
3. It writes `.tinkr/handback.txt`: both apps' FAIL sections, or `Tinkr found 0 problems.`. It prints a 2-3 line summary and the report path. Exit 0 unless the script crashes.
4. Hook "Tinkr checks the agent's claims" fires on `agentStop`. With problems it asks the agent to fix them, passes the handback text as evidence, and forbids editing Tinkr's claims, checks or tests. With none it says nothing.
5. Hook "Run Tinkr checks" does the same when the user triggers it.
6. `integrations/kiro-power/` packages POWER.md, a steering file and the hooks for other projects. No MCP server ("MCP tools coming next").
7. README has a short "Use Tinkr in Kiro" section.
8. `demo/` and `design/mockups/` are not modified.
