# Review fixes — Requirements

> **Problem:** an outside reviewer ran Tinkr on a fresh project and found six problems. The worst two break the
> promise "True only for what Tinkr observed": a "Save profile" button that does nothing passed the claim "The Save
> profile button shows a confirmation", and one sentence showed up twice (once per app) with different verdicts.
> **Scope:** `apps/web` (words, settle, press and watch, find-and-try, grandma error), `packages/verifier` (merge),
> `packages/claims` (score line), `packages/report` (map, status, template), `packages/cli` (engine, hints,
> doctor, args, help), `scripts`, `README.md`, `dist/tinkr.mjs`. Not `demo/`, `design/` or `docs/`.

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state). "Promise word" means a word in the claim that
promises a result after an action.

## 1. A claim is PASS only for a result Tinkr observed

**R1.1** WHEN a claim about a named thing promises a result after an action (shows or displays a confirmation,
message, toast, success or quoted text; appears; opens a dialog, menu or panel; redirects or goes to a page;
disappears or goes away), THEN Tinkr SHALL press the thing when it is safe and SHALL give PASS only when it saw that
result afterwards.

**R1.2** WHEN Tinkr pressed the thing and did not see the promised result, THEN the verdict SHALL be COULDNT_CHECK with
a sentence of this form: `I found the Save profile button and pressed it, but I didn't see a confirmation. Tinkr can't
confirm this part; add a check in tinkr/checks.json if it matters.` The words after "didn't see" name the promise.

**R1.3** WHEN Tinkr pressed the thing and saw the result (new text such as saved, success, done, updated or confirm;
a new alert, status, toast or dialog element; a native dialog; the page address changing; the quoted text appearing;
something going away), THEN the verdict SHALL be PASS and the evidence SHALL say what was seen
(for example `Saw “Profile saved” appear`).

**R1.4** WHEN the claim only says the thing exists ("I added a Save profile button") and it is found, THEN the
verdict SHALL stay PASS.

**R1.5** WHILE a claim promises more than the check confirms in any other way (saves, sends, updates, clears, a
condition such as "when the name is empty", "lets you edit", a page named in "on the Settings page" that is not where
the thing was found), THEN Tinkr SHALL NOT give PASS; it SHALL give COULDNT_CHECK with one plain sentence naming what
was and wasn't confirmed.

**R1.6** IF pressing raised a page error, THEN the verdict SHALL be FAIL, as before. IF the thing is risky (delete,
pay, send, log out) or a form, THEN it SHALL NOT be pressed and an outcome claim SHALL be COULDNT_CHECK.

**R1.7** WHEN the built-in "app loads" check reads a claim that adds a promise ("loads faster", "loads in under a
second"), THEN the claim SHALL NOT match it (it stays unmatched, so COULDNT_CHECK).

## 2. One result per claim

**R2.1** WHEN the same sentence has a result from the web app and from the bot app, THEN Tinkr SHALL merge them into
one result before the score, the terminal output, the handback, `.tinkr/status.json`, the history and the report.
Sentences are the same when they are equal after lowercasing, collapsing spaces and dropping end punctuation.

**R2.2** A definite verdict (PASS, FAIL, MISLEADING) SHALL beat COULDNT_CHECK. WHEN two apps give definite verdicts,
THEN the worst SHALL win (FAIL, then MISLEADING, then PASS) and the evidence of both SHALL be kept, the loser's as
step items. WHEN no app could check it, THEN there SHALL be one COULDNT_CHECK with the most useful reason (a checker's
own reason before "no check for this yet").

**R2.3** Results Tinkr produces by itself ("Pages your AI changed still load") and whole-app results SHALL stay
their own lines and SHALL NOT be merged with a sentence.

**R2.4** WHEN a claim is judged by one app, THEN the other app's "no check for this yet" SHALL NOT add a second
entry for it. The bot's generic checks SHALL judge only the assistant's own sentences found in its log.

**R2.5** The truth score SHALL show coverage wherever it appears (terminal, handback, report, island status), in
this form and without middle dots: `Truth score: 50% (3 of 5 claims checked: 1 true, 2 false; 2 couldn't check)`.
WHEN nothing was checked: `Truth score: nothing checked (0 of 2 claims checked; 2 couldn't check)`.

## 3. A first run that works by copy-paste

**R3.1** The README quickstart and command list SHALL use the form that works with no install:
`npx --yes github:Vrinda072/tinkr <command>`, and SHALL say once how to get the short `tinkr` command
(`npm install --save-dev github:Vrinda072/tinkr`, then `npx tinkr <command>`), verified to work.

**R3.2** Every hint the CLI prints (next steps after init, "open it with", errors, the handback) SHALL use the form
that works for how Tinkr was run: the npx form, the local `node <path>` form (`--local` or `TINKR_BIN`), or bare
`tinkr` when it is on PATH.

**R3.3** WHEN the person runs `tinkr doctor`, THEN Tinkr SHALL print plain lines for: the app URL from config (and
the port fallback) answering or not; Chromium installed (with the install command if not); each AI tool hook
installed in this project and whether its command runs; Node version; a bot log found or not; companion on or off.
It SHALL exit 0 when everything is fine and 1 otherwise. `doctor` SHALL be in `help.ts`, the `args.ts` command table,
and the README.

## 4. Tests that pass on a clean checkout

**R4.1** `npm run test:scripts` SHALL work on Node 20, 22 and 24 (no bare directory argument to `node --test`).

**R4.2** WHEN Chromium is missing, no CLI test SHALL fail because of Playwright's own output, timing, HOME or cache
paths. Any test that needs a real browser SHALL run only with `TINKR_RUN_E2E=true`.

## 5. A plain error for a bad check

**R5.1** IF a check in `tinkr/checks.json` has a step Tinkr doesn't know, THEN the result SHALL be COULDNT_CHECK with:
`tinkr/checks.json, check "name-persists", step 5: "expect_value" isn't a step Tinkr knows. Use one of: goto, fill,
click, type, press, reload, expect_text.` Other bad steps SHALL get a plain sentence naming the check, the step and
the missing or wrong field. No browser SHALL start.

## 6. README honesty for assistants

**R6.1** The README SHALL say that `apps/bot` compares what the assistant said with its own recorded tool calls and
results, and does not read back the real calendar or store.
