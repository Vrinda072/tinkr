# Real-only — Requirements

> **One sentence:** the person only hears about real problems in the work their AI is doing right now, and Tinkr
> checks the whole live site, starting with what the AI just changed. On a fresh install, and on any turn where
> nothing is wrong, the island stays quiet.
>
> **Scope:** `packages/claims` (markdown reading, example/instruction filters, app-subject gate, saved checks),
> `apps/web` (site walk, changed pages, new built-in check, saved-check gating), `apps/bot` + `packages/cli`
> (when bot checks run, alerts, hook), `packages/report` (own-check words, singular/plural sentence), the
> companion state tests, `packages/verifier` (one new claim source). Out of scope: `demo/`, `design/mockups/`,
> any LLM, new crew members, `scripts/tinkr.mjs` (the repo's own demo runner).

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present).
"Claim" means anything Tinkr shows a result for, including a sentence it could not match to a check.

## R1 — Only real "I did this" statements are claims

**R1.1** The extractor SHALL read the agent's message as markdown before splitting sentences. It SHALL take no
claim from: fenced code, inline code that is a whole sentence, block quotes, headings, quoted text (straight or
curly double quotes, single quotes) that reads like a sentence, italic or emphasised text that reads like a
sentence, and list items that are options or steps for the person (an instruction verb first, or under an intro
such as "You can:" or "Steps:"). A short quoted or italic name ("Save", “Dark mode”) SHALL stay, so the built-in
checks can use it.

**R1.2** The extractor SHALL drop a sentence that is: an example ("for example", "for instance", "e.g.", "such as",
"like when", "imagine", "suppose", "say your AI"); advice or a hypothetical ("you can", "you could", "you might",
"you'd", "try", "if you", "when you"); an instruction to the person (starts with run, click, open, type, press,
go to, install, cd, npm, npx ..., or "to do X, run/click/open ..."); a description of what someone else said
("it says", "the AI says", "says:", "said:"); an explanation ("this means", "here's"); or about Tinkr, the checking
process or the person's own screen. The existing drops (hedged, negated, questions, future plans) SHALL stay.

**R1.3** The extractor SHALL keep statements about the work or the app's current state: "I added...", "I fixed...",
"X now works", "the app loads", "tests pass", "Done! ...".

**R1.4** WHERE a library entry is built in (`"builtin": true`), it SHALL match a sentence only when the sentence
has an app subject (app, page, button, tests, bug, "I added ..." and similar). A sentence about the person's
screen ("Your screen is clear now."), or with no app subject that no library entry matches ("There's now only one
island, the recipe project's, in the bottom-right corner."), SHALL produce no claim and no "couldn't check" line.
Entries of the project's own `tinkr/checks.json` are trusted and need no subject.

**R1.5** A table test built from real messages SHALL cover every rule above. These SHALL give zero claims: the
quoted "Done! I added a Save button and the app loads fine." example, "If your AI says 'the login works', Tinkr
checks it.", "For example, you could add a Save button.", "Run: npx github:Vrinda072/tinkr init", "Tinkr runs by
itself and reads the AI's message.", "Your screen is clear now.", and the island sentence. These SHALL still give
claims: "Done! I added a Save button and the Settings page works.", "Fixed the bug where tasks vanished on
refresh.", "All tests pass.", "The app loads now."

## R2 — Saved checks only for real regressions in current work

**R2.1** A saved check SHALL carry the result of its last run (`last`: PASS, FAIL or COULDNT_CHECK; a file without
it means PASS). Tinkr SHALL rerun only saved checks whose last result was PASS. A FAIL or COULDNT_CHECK (a checker
error is a COULDNT_CHECK) SHALL be recorded and the check SHALL NOT run again until the AI says it again and it
passes.

**R2.2** WHEN a saved check needs the browser and the app does not answer, THEN Tinkr SHALL skip it with no result,
no line and no alert, and SHALL leave the saved check unchanged. A saved check that needs no app (tests) SHALL still
run.

**R2.3** Saved checks last passed more than 14 days ago SHALL NOT run and SHALL be removed the next time the file is
written.

**R2.4** Bot checks (saved or new) SHALL run only when the bot's state folder (`.tinkr/bot-state`) exists in the
project and changed since the last check (the first time a folder is seen it is noted, not run), or the message
has a bot claim. Otherwise no bot result SHALL exist for that turn.

## R3 — Check the whole live site, starting with what the AI changed

**R3.1** The site walk SHALL go breadth-first over same-origin pages from the home page, following links and
buttons that navigate (a button whose own markup sets the location; buttons are never pressed), up to 40 pages or
60 seconds, whichever comes first. It SHALL ignore `#fragments` and query-only variants, never leave the app's
origin, and never follow a link whose text or address contains a risky word (the existing safety list).

**R3.2** The engine SHALL collect the files the AI changed this turn (`git diff --name-only HEAD` plus untracked
files, not ignored) and turn them into likely pages: `pages/settings.tsx`, `app/settings/page.tsx`,
`src/routes/settings.*`, `settings.html`, `views/settings.*` map to `/settings`; `index.*` and the app's root
files map to `/`. It SHALL also read visible words from changed HTML/JSX files. Tinkr's own files, docs, tests,
locks and images SHALL NOT count as app files. These pages SHALL be visited first by the site walk.

**R3.3** WHEN the AI says it is done and app files changed and the app answers, THEN Tinkr SHALL add the built-in
check "Pages your AI changed still load" (`CHANGED_PAGES`, source `tinkr`). Grandma SHALL open each likely page. A
page that does not exist (404) or cannot be reached SHALL be skipped. IF no address is known but words are, THEN
she SHALL walk up to 15 pages / 20 seconds and check the pages that show those words.

**R3.4** The changed-pages check SHALL be FAIL only when a page is really broken: an uncaught page error, a 5xx
answer, a blank page, or a failed request to the app's own server. The reason SHALL name the page and the clue:
"I opened /settings, which your AI just changed, and it showed an error: ...". WHEN every page loads, it SHALL be
a quiet PASS: counted in the truth score, never listed in the report or the status, no bubble, no alert, nobody
comes out. WHEN it could not run, it SHALL leave no result at all.

**R3.5** `APP_LOADS` SHALL, after the home page, walk the rest of the site (changed pages first) and be FAIL
when a page is really broken, with the page and the reason. `FIND_AND_TRY` SHALL search the whole walk (changed
pages first) before saying something isn't there, and the sentence SHALL count the pages searched: "I looked
through 12 pages of your app and couldn't find a button called “Export”."

## R4 — Quiet unless something is really wrong

**R4.1** Desktop alerts and the companion's pop-out SHALL happen only for FAIL and MISLEADING. COULDNT_CHECK, "your
app isn't running", checker errors and quiet passes SHALL never alert and never make anyone come out.

**R4.2** The hook SHALL NOT send the agent back for a run with no FAIL or MISLEADING result.

**R4.3** WHERE the alert mode is `all`, the alert SHALL count only claims the AI made and only when every one of
them was true; Tinkr's own quiet checks never make an alert.

**R4.4** An alert for a FAIL of Tinkr's own check SHALL say what Tinkr saw, not quote the AI.

## R5 — Wording

**R5.1** The sentence under the report's title SHALL read "One of the 3 things it said isn’t true." for one wrong
thing among several, "The one thing it said isn’t true." for a single thing, and "Two of the 3 things it said
aren’t true." for several. It SHALL be built in one tested function (`subLine`) and not in the template.

## R6 — Build and tests

**R6.1** `dist/tinkr.mjs` SHALL be rebuilt. Every existing test SHALL pass, except those whose expectations
change on purpose (listed in `design.md`).
