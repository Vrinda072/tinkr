---
name: "tinkr"
displayName: "Tinkr"
description: "Your AI says it's done. Tinkr checks. Verifies the agent's claims on your running app and sends anything false back with the evidence."
keywords: ["verify", "claims", "check", "tinkr", "done", "testing", "vibe coding"]
author: "Tinkr"
---

# Tinkr

Tinkr is an independent check on what the agent tells you. When the agent says "Done! Sign-up works", Tinkr opens your running app, tries it like a first-time user, and says whether it's **True**, **False** or **Couldn't check**. A False goes straight back to the agent with the failing step, the error and a screenshot, so you never have to describe a bug you don't understand. The agent fixes it, and Tinkr checks again.

Plain code decides the verdict, not an AI. Tinkr never says "True" about something it didn't test.

## When to use it

- You build with an agent and can't easily read the code.
- The agent keeps saying things are finished and you want proof.
- You want a rule like "never say it works until it does" enforced for you.

## Install

1. In Kiro, open **Powers** → **Add Custom Power**.
2. Choose **Import power from GitHub** and paste this repo's GitHub URL, with the path `integrations/kiro-power`.
3. Copy the two files in `hooks/` into your project's `.kiro/hooks/`.
4. Copy `scripts/tinkr.mjs` and the Tinkr checkers from this repo into your project, and add `"tinkr": "node scripts/tinkr.mjs"` to your `package.json` scripts. (Until Tinkr ships as `npx tinkr`, the hooks run `npm run tinkr`.)

The steering file `steering/tinkr.md` loads with the Power and tells the agent how to behave.

## What the hooks do

| Hook | Trigger | What happens |
|---|---|---|
| Tinkr checks the agent's claims | The agent finishes a turn | Runs `npm run tinkr`. Problems go back to the agent as evidence. Silent when all claims pass. |
| Run Tinkr checks | You click it | Same check, on demand. |

The agent is told never to edit claims, checks or tests to make a failure pass.

## Write `claims.json` for your own app

A claim is one sentence plus the steps that prove it. Use the names a user sees (labels, button text), never CSS selectors.

```json
[
  {
    "id": "web-1",
    "app": "web",
    "plain": "New tasks survive a refresh.",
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

Steps: `goto`, `fill`, `click`, `reload`, `expect_text`. Each feature the agent says it built gets its own claim. The steering file asks the agent to add them as it goes. See `apps/web/claims.json` and `apps/bot/claims.json` in this repo for working examples.

## Safety rule

Tinkr runs only against apps on your own machine (`localhost`) or your own preview URLs. It never runs against production sites you don't own. If nothing answers at the app's address, Tinkr reports "Couldn't check" and doesn't fail.

## Output

- `.tinkr/handback.txt`: what went wrong, sent to the agent.
- `.tinkr/report.html`: the report page, open it in a browser.

## Coming next

MCP tools coming next.
