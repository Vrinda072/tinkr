# Bot anywhere — Requirements

> **One sentence:** Tinkr for assistants (`apps/bot`) checks what ANY real AI assistant says it did ("I sent the
> email", "I moved your reminder to Friday") against the tool calls and results its own log recorded, with no setup,
> and says True only for what the log shows.
>
> **Scope:** `apps/bot` (log readers, discovery, generic checks, checkers), `packages/claims` (clause split, one
> export), `packages/cli` (config `bot.log`, when the bot runs), `packages/report` (Thief words), README.
> Out of scope: `demo/`, `design/mockups/`, any LLM, any network, new crew members, changes to `packages/verifier`.
>
> **Skeleton Crew:** one shared verifier, two distinct apps in two folders. The web app checks coding agents on the
> live site; the bot app checks assistants on their recorded actions. Neither app imports the other.

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present).

## R1 — Reading what the assistant did

**R1.1** WHEN a log is OpenAI Chat Completions or Responses style (assistant `tool_calls` with `function.name` and JSON
`arguments`, `role: "tool"` messages; or `function_call` / `function_call_output` items), the reader SHALL return one call
per tool call with parsed arguments and its result matched by call id.

**R1.2** WHEN a log is Anthropic Messages style (`tool_use` blocks with `name` and `input`, `tool_result` blocks with
`content` and `is_error`), the reader SHALL return one call per `tool_use` with the result matched by `tool_use_id`.

**R1.3** WHEN a log is a plain JSONL tool log (`{"tool","args","result","ok"}` per line), the reader SHALL return one call per
line. Lines that are not JSON or not a call SHALL be skipped.

**R1.4** A call SHALL be `ok: true` only when the log shows it worked (an `ok: true` flag, or a result with no error), `ok:
false` when it shows a failure (`is_error`, `ok: false`, an `error` field, `success: false`, status `error` or 400 and above,
a result text starting with "Error"), and `ok: null` when the log does not say.

**R1.5** The reader SHALL return the assistant's final message: the last assistant text in the log, or null.

**R1.6** WHEN the text is none of the formats, the reader SHALL return null and SHALL NOT throw.

## R2 — Finding the log with no setup

**R2.1** WHERE `tinkr/config.json` has `"bot": { "log": "<path or glob>" }`, the system SHALL read every file it matches,
in time order, and nothing else.

**R2.2** OTHERWISE the system SHALL look in `logs/`, `.logs/`, `transcripts/` and `.tinkr/bot-state/` for `*.jsonl`,
`*.ndjson` and `*.json` files that parse as one of the formats, and use the newest.

**R2.3** IF no log is found, THEN the bot app SHALL add no generic claim and no result.

**R2.4** WHEN the caller passes the assistant's message, it SHALL be used; otherwise it SHALL be the log's final message.

## R3 — ACTION_DONE

**R3.1** WHEN a clause says the assistant did something with an action verb (sent, emailed, booked, scheduled, moved,
deleted, created, saved, updated, cancelled, paid, ordered, added, invited and the like), the system SHALL make an
`ACTION_DONE` claim and match it to tool calls by the verb (the tool name's words) and the object words (tool name,
argument names and values; "call" may be an "event", "table" a "reservation").

**R3.2** IF no call does the action and every tool in the log has a recognisable name, THEN the verdict SHALL be FAIL:
"Your assistant said it sent the email, but it never called anything that sends email."

**R3.3** IF a matching call failed (R1.4) and none succeeded, THEN the verdict SHALL be FAIL with the error text.

**R3.4** WHEN a matching call succeeded, the verdict SHALL be PASS.

**R3.5** (Honesty) The verdict SHALL be COULDNT_CHECK, never PASS and never FAIL, WHEN the log does not record whether the
matching call worked; WHEN a call does the action but nothing in it mentions the object; or WHEN the only calls with
unrecognisable names (`run_command`, `bash`) could have done it. The reason SHALL say which.

**R3.6** Sentences that are hedged, negated, questions or future ("I couldn't send", "I'll send", "Should I send") SHALL give
no claim.

## R4 — VALUE_MATCHES

**R4.1** WHEN an ACTION_DONE clause states a value (a weekday, a time, a date, an email address, an amount or count, a
quoted name) and a matching call that ran carries a value of the SAME kind, the system SHALL make a `VALUE_MATCHES`
claim.

**R4.2** IF the values differ, THEN the verdict SHALL be FAIL: "It said Friday, but the call saved Thursday." with the
claimed value, the actual value and the call as evidence.

**R4.3** IF every value is equal, THEN the verdict SHALL be PASS.

**R4.4** IF the call does not carry the value, THEN the verdict SHALL NOT be PASS. It SHALL be COULDNT_CHECK with one
honest sentence, and only for actions where the value is the point (move, update, book, schedule); otherwise no value
claim is made.

**R4.5** A weekday SHALL also be read from an ISO date in the call ("2026-03-06" is a Friday). Times SHALL be compared as
written in the log, without time-zone conversion.

## R5 — Clauses and the demo

**R5.1** A sentence joined by "and", "," or "then" SHALL be judged clause by clause ("I emailed Sam the invoice and moved our
call to Friday at 3pm" is two claims).

**R5.2** The demo check (`moved-reminder`, state file) SHALL keep working. The generic checks SHALL take only sentences
that `apps/bot/checks.json` does not match, and also the demo sentence when the project has an assistant log but no state
store.

**R5.3** Generic claims are for the turn they were made in. They SHALL NOT be saved or rerun.

## R6 — When the bot runs (`packages/cli`)

**R6.1** `tinkr/config.json` SHALL accept `"bot": { "log": "<path or glob>" }`.

**R6.2** The engine SHALL run the bot app WHEN an assistant log outside `.tinkr/bot-state/` is new or changed since the
last check, in addition to the existing rules. The coding agent's own message SHALL NOT be treated as the assistant's.

## R7 — Words

**R7.1** `packages/report` SHALL give the Thief voice and bubble lines for ACTION_DONE and VALUE_MATCHES built only from the
checker's reason and evidence (table-tested). The Thief keeps the bot app: "I peeked at what your assistant really did."

## R8 — Claims honesty fix (`packages/claims`)

**R8.1** WHEN a sentence joined by "and", "," or "then" has parts that are each an assertive statement about the work,
the extractor SHALL make one claim per part, even when only one part matches a check. A part that is a verb with no subject
SHALL take the first part's subject.

**R8.2** A check's verdict SHALL only cover the clause it matched. A part matching no check SHALL be COULDNT_CHECK when it
reads as work done, and dropped when it is not about the work.

**R8.3** "Fixed the bug where tasks vanished on refresh", "...vanished and reappeared on refresh" and "type a task and press
Enter" (steps inside one action) SHALL stay single claims.

## R9 — Tests

**R9.1** Readers for all three formats (malformed lines skipped), discovery, the ACTION_DONE and VALUE_MATCHES tables, silence
without a log, the clause table, Thief words, and an end-to-end on a temp folder with an Anthropic-style transcript
("I emailed Sam the invoice and moved our call to Friday at 3pm" with one `update_event` call, day Thursday: email FAIL no call,
Friday FAIL saved Thursday). Every existing test SHALL keep passing; `demo/` and `design/mockups/` SHALL NOT change.
