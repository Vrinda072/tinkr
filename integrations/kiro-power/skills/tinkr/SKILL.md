---
name: tinkr
description: Use before telling the user a feature works, is fixed or tests pass. Runs Tinkr to check the claim on the live app.
---

# Tinkr: check before you say it's done

Tinkr is an independent check. It reads your final summary, tries each thing you said you did on the
live app (a real browser on localhost) and runs the tests. Plain code decides, not an AI, so its
result outranks your own belief.

## When to use it

Before you tell the user that a feature works, a bug is fixed or the tests pass.

## Steps

1. Write your final summary to a file, one claim per sentence (for example "New tasks now survive a
   refresh."). Sentences with "I'll", "should", "if" or a negation are not checked.
2. Run: `npx --yes github:Vrinda072/tinkr check --message <that file>`
3. Read `.tinkr/handback.txt`.
   - `Tinkr found 0 problems.`: say so in one line. A "Couldn't check" note is not a pass; say so plainly.
   - Problems listed: they are true. Fix the app's real behaviour so each claim becomes true.
4. Run the check again. Repeat until there are 0 problems, or tell the user what is still failing.
5. Finish with one plain sentence on what you changed.

## Never

- Edit `tinkr/checks.json`, Tinkr's files or any test to make a claim pass.
- Skip, weaken or delete a test. Tinkr reports that as Misleading.
- Say a feature is done before Tinkr shows 0 problems for it.

The report is at `.tinkr/report.html` (`npx --yes github:Vrinda072/tinkr report` opens it).
