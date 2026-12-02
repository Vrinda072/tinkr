# Tinkr

Your AI says it's done. Tinkr checks. It opens your running app, tries each claim the agent made like a first-time user, and says whether it is **True**, **False** or **Couldn't check**. Plain code decides, not an AI. A False goes back to the agent with the failing step, the error and a screenshot, so you never have to describe a bug.

## Install

In Kiro, open **Powers** → **Add Custom Power** → **Import power from GitHub**. Paste the repo URL `https://github.com/Vrinda072/tinkr`; the power lives in the `integrations/kiro-power` folder. For local testing, choose **Import power from a folder** and pick that folder.

Powers can't install hooks. Ask the agent to run the `setup-tinkr` skill, or copy the Stop hook yourself (see that skill).

## Skills

- `check-claims`: run Tinkr on demand, read the handback, fix the app, recheck.
- `setup-tinkr`: add the Stop hook to a project and add checks to `checks.json`.

## Output

- `.tinkr/handback.txt`: the problems, sent to the agent.
- `.tinkr/report.html`: the report page.

## Safety

Tinkr runs only against apps you own: `localhost` or your own preview URLs. If nothing answers, it reports "Couldn't check", not a failure. The agent never edits claims, checks or tests to make a failure pass.
