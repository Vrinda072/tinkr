---
name: check-claims
description: Run Tinkr to check the agent's claims against the live app, read the handback, fix real behaviour and recheck. Use when the user asks "does it work?", "check it", or after you say a feature is done.
---

# Check claims

1. Run `npx --yes github:Vrinda072/tinkr check --message <file with your final summary>` from the project root (in the Tinkr repo itself, `npm run tinkr`).
2. Read `.tinkr/handback.txt`.
   - `Tinkr found 0 problems.`: say so in one line. Mention any "Couldn't check" notes plainly; don't call those working.
   - Problems listed: treat them as true. They come from an independent check of the live app.
3. Fix the app's real behaviour so each failing claim becomes true.
4. Run the check again. Repeat until 0 problems, or tell the user what is still failing.
5. Finish with one plain sentence on what you changed.

## Never

- Edit `tinkr/checks.json`, Tinkr's files or any test to make a claim pass.
- Report a feature as done before Tinkr shows 0 problems for it.

The report is at `.tinkr/report.html`.
