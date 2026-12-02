# Zero-setup — Requirements

> **One sentence:** Tinkr checks real claims on any web project from the first turn, with no setup and no
> checks written by hand, and says True only for what it actually confirmed.
>
> **Scope:** `apps/web` (built-in library, two new check types, port fallback, test-command detection),
> `packages/claims` (clause split, claim ids), `packages/verifier` (one optional observation field),
> `packages/cli` (`builtins` config, engine wiring), `packages/report` (words for the new cases), README.
> Out of scope: `demo/`, `design/mockups/`, any LLM, the bot app, new crew members.

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present).

## R1 — Where built-ins live and who wins

**R1.1** The built-in library SHALL be `apps/web/builtins.json`, the same shape as `checks.json`, and SHALL be
bundled into `dist/tinkr.mjs`.

**R1.2** WHERE `tinkr/config.json` has `"builtins": true` or no `builtins` key, the engine SHALL append the
built-ins after the project's `tinkr/checks.json`. WHERE it is `false`, the engine SHALL use only the project's
checks. `tinkr init` SHALL write `"builtins": true`.

**R1.3** WHEN a sentence matches an entry of `tinkr/checks.json` and a built-in, the project entry SHALL win.
Built-ins SHALL only take claims no project entry matched.

**R1.4** WHEN one sentence says two things ("I added a Save button and the Settings page works") and at least
two of its clauses each match an entry, the extractor SHALL make one claim per clause. Otherwise it SHALL treat
the sentence as one claim, as before.

**R1.5** WHEN an entry captures a `name`, the claim id SHALL end with a short slug of it
(`web-find-and-try-save`), so saved checks for different things never overwrite each other.

## R2 — The honesty rule

**R2.1** A built-in check SHALL give PASS only for what it observed. IF the claim promises more than the check
observed, THEN the verdict SHALL be COULDNT_CHECK with one plain sentence saying what was confirmed and what
was not, for example: "I found the Save button and clicking it didn't break anything, but I can't tell if it
saves your notes."

**R2.2** The verifier SHALL accept an optional `plainReason` on an observation. WHEN `ok` is true and
`plainReason` is set, the verdict SHALL be COULDNT_CHECK, the reason SHALL be that sentence and the evidence
SHALL be kept. WHEN `ok` is false, the verdict SHALL be FAIL and the reason SHALL be that sentence. Without a
`plainReason`, judging SHALL not change.

**R2.3** Claim wording is judged by plain code: "exists" (added, there's now, shows, new), "works" (works,
opens, takes you, fixed), or "promises a result Tinkr cannot see" (saves, sends, syncs, remembers, emails,
exports, deletes ...). The words that name the thing (for example "Save" in "the Save button") SHALL NOT count as a
promise.

## R3 — Built-in: the app loads (`APP_LOADS`)

**R3.1** The built-in library SHALL match claims like "the app works / runs / loads", "the page loads now",
"it's working now", "fixed the crash", "fixed the blank page / white screen", "no more errors" with
`APP_LOADS`. The existing extraction filter still drops hedged, negated and question sentences; "no more errors"
is negated, so it is dropped there.

**R3.2** WHEN an `APP_LOADS` claim runs, Grandma SHALL open the app URL in the localhost-only browser.
The verdict SHALL be PASS only when the page answered below 400, showed visible text, and raised no uncaught
page error. Otherwise it SHALL be FAIL with the clues from the clue collector ("The page showed an error: ...",
"A request failed: GET /api/tasks returned 500").

## R4 — Built-in: find it and try it (`FIND_AND_TRY`)

**R4.1** The built-in library SHALL match claims that name something on the page, with a `name` (quoted or not)
and a `kind` (button, link, page, tab, toggle, switch, field, input, menu, form, checkbox, dropdown).

**R4.2** Grandma SHALL look for the thing on the home page first, then on up to 5 same-origin pages linked
from it, and for a "page" also at `/<name-in-kebab-case>`. She SHALL find it by accessible role and name first
(case-insensitive), then by visible text or label on an interactive element. A path found only by URL SHALL count
only when the page's text or title contains the name.

**R4.3** IF the thing is not found anywhere, THEN the verdict SHALL be FAIL with the reason
`I couldn't find a <kind> called "<name>" on your app.` and one failed step per page tried.

**R4.4** WHEN the thing is found and the claim only says it exists, the verdict SHALL be PASS.

**R4.5** WHEN the thing is found and the claim says it works or opens, Grandma SHALL click it (for a field,
type a short safe value) and watch for a URL change, new visible content, a dialog, a new tab or a DOM change.
An uncaught page error SHALL give FAIL with clues. A visible effect SHALL give PASS. No visible effect SHALL give
COULDNT_CHECK ("... nothing visibly changed, so I can't tell if it works.").

**R4.6** WHEN the claim promises a result Tinkr cannot see, the verdict SHALL be COULDNT_CHECK with the sentence
from R2.1, unless the click raised an error (FAIL).

**R4.7** SAFETY: Grandma SHALL NOT click or submit anything whose name (the claimed name, the page's accessible
name, or the link address) matches: delete, remove, erase, clear, reset, drop, destroy, pay, buy, purchase,
checkout, order, subscribe, donate, send, submit, publish, post, sign out, log out, deactivate, close account,
unsubscribe; nor a `form`, nor a link to another site. For these she SHALL check only that it exists. An
existence-only claim SHALL be PASS; any other SHALL be COULDNT_CHECK with `I found the <Name> <kind> but didn't
press it, so I can't say what it does.` She SHALL NOT visit linked pages whose address matches the same words.

**R4.8** The browser SHALL stay localhost-only.

## R5 — Tests without setup

**R5.1** WHEN the built-in "tests pass" check runs and `tinkr/config.json` has no `testCommand`, Tinkr SHALL
detect one: a package.json `test` script other than npm's default "no test specified" (`npm test`); `pytest`
when `tests/` or `test_*.py` exist; `go test ./...` when `go.mod` exists; `cargo test` when `Cargo.toml` exists,
in that order. The tamper scan SHALL still run.

**R5.2** IF none is found, THEN the verdict SHALL be COULDNT_CHECK: "I couldn't find how to run your tests. Add
a testCommand to tinkr/config.json."

## R6 — The app isn't running

**R6.1** WHEN `appUrl` does not answer, Tinkr SHALL try localhost ports 5173, 3000, 8080, 4321, 8000, 5000 and
4200, use the first that answers, and say which in a log item on each browser result.

**R6.2** IF none answers, THEN every browser claim (FEATURE, APP_LOADS, FIND_AND_TRY) SHALL be COULDNT_CHECK with
`Your app isn't running, so I couldn't try this. Start it (for example: npm run dev) and Tinkr will check again next time.`

## R7 — Crew and words

**R7.1** `APP_LOADS` and `FIND_AND_TRY` results SHALL carry `checker: "grandma"`. Keyboard-only stays the
Listener's; tests stay the Night Owl's and the Trickster's.

**R7.2** `packages/report` SHALL build voice and bubble lines for the new cases only from evidence, for example
"I opened your app and it loaded with no errors.", "I couldn't find a button called “Save” anywhere.",
"I found “Save”, but I can't tell if it really saves."

**R7.3** The island report, companion status, alerts and handback SHALL need no change of shape.

## R8 — Tests

**R8.1** Pure tests: pattern tables for both check types (positive, negative, quoted and unquoted), the honesty
table, the safety word list, test-command detection, port fallback.

**R8.2** Browser tests (`TINKR_RUN_E2E=true`) against a fixture app in a temp folder on a free port, as listed in
the task list.

**R8.3** Every existing test SHALL keep passing; `demo/` and `design/mockups/` SHALL NOT change.
