# Clues — Requirements

> **One sentence:** when a claim is FAIL or MISLEADING, Tinkr also says what it noticed that points at
> why (observed facts only, no guesses, no LLM), so the agent and the person find the bug fast.
>
> **Scope:** `packages/verifier` (evidence kind, schemas, handback), `apps/web` (Grandma facts and a pure
> clue builder, Inspector failing-test names), `apps/bot` (saved vs asked), `packages/claims` (CLI lines),
> `packages/report` (rows), `packages/cli` (alert text, problems). Judging does not change.
> Out of scope: `demo/` fixtures, any UI redesign.

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present).
A **clue** is `{ kind: "clue", source: "console" | "network" | "storage" | "page", text }` where `text` is one
plain sentence a non-programmer can read.

## R1 — Evidence kind and judging

**R1.1** The verifier SHALL accept the `clue` evidence item in its types, `EvidenceItemSchema` and the results file.

**R1.2** The judge SHALL ignore clue items: for any observation, adding or removing clue items SHALL NOT change the
verdict, reason or failed step. A clue on an `ok = true` observation SHALL still give PASS.

**R1.3** WHEN a result is FAIL or MISLEADING and has clue items, `buildHandback` SHALL add a line
`What Tinkr noticed:` followed by one `- <text>` line per clue, at most 5 per claim. It SHALL add nothing for PASS
and COULDNT_CHECK, or when there are no clues.

## R2 — Browser facts (Grandma)

**R2.1** WHILE a FEATURE check runs, Grandma SHALL collect, with Playwright listeners and no new dependency:
console messages of type `error` and uncaught page errors (text trimmed to 200 characters); failed requests and
responses with status 400 or more (method, path without query, status); localStorage and sessionStorage keys
(values trimmed to 80 characters) and cookie names after every fill, click, press and type step and right before
every reload; the first 300 characters of visible page text at failure; and whether the expected text is in the
HTML but hidden.

**R2.2** The collector SHALL ignore favicon requests, Chrome's "Failed to load resource" console lines and
`ERR_ABORTED` request failures.

**R2.3** The collector SHALL NOT record cookie values, request bodies, headers or query strings.

**R2.4** IF a listener or an evaluate call throws, THEN the collector SHALL ignore the error; collecting SHALL
NOT change a check's result or crash it.

**R2.5** WHEN a check passes, Grandma SHALL add no clue items. WHEN it fails, Grandma SHALL add the clues from R3.

## R3 — The pure clue builder

`buildClues(facts, failedStep)` returns at most 5 clue items, in this order:

**R3.1** (console) For page errors and console errors: `The page showed an error: <text>`; identical messages are
merged and end with `(N times)`.

**R3.2** (network) For failed requests and responses >= 400: `A request failed: POST /api/tasks returned 500`, or
`A request failed: GET /api/tasks couldn't connect`; identical ones are merged with `(N times)`.

**R3.3** (storage) WHEN a reload step came before the failed step and no storage key (local, session, cookie name)
was added since the start, before the reload: `Nothing was saved in the browser's storage before the reload, so the
page had nothing to bring back.`

**R3.4** (storage) WHEN keys were added before that reload but the expected text is gone afterwards:
`The browser's storage had <keys> before the reload, but the page didn't show it afterwards; it may not be reading it back on load.`

**R3.5** (page) WHEN the expected text is in the HTML but hidden: `'<text>' is on the page but hidden.`

**R3.6** (page) WHEN there were no console or page errors and no failed requests: `The page showed no errors.`

**R3.7** The builder SHALL be pure: same facts, same clues.

## R4 — Bot and Inspector

**R4.1** WHEN a bot state check fails because the saved value differs from the claimed one, the checker SHALL add
(storage) `The bot was asked to save Friday, but saved Wednesday.` WHEN the log shows a call whose argument differs
from what was saved, it SHALL add (storage) `The bot called save_reminder with day Friday, but Wednesday was saved.`

**R4.2** WHEN a TESTS check fails, the Inspector SHALL add up to 3 (console) clues
`This test failed: <name>` from node:test (`not ok N - name`, `✖ name`), vitest/jest (`FAIL file > name`, `✗`/`×` lines).

## R5 — Where clues show

**R5.1** The desktop alert text SHALL stay unchanged, except: WHEN there is exactly one problem and it has a clue,
the first clue is appended with a space if the whole text stays under 180 characters.

**R5.2** `tinkr check` and the runners SHALL print each clue of a FAIL or MISLEADING claim on its own line under the
verdict, indented and prefixed `noticed: `. Exit codes SHALL NOT change.

**R5.3** The report SHALL show each clue as a plain text line directly under the failed step, in an existing row style.

**R5.4** `dist/tinkr.mjs` SHALL be rebuilt and include all of the above.
