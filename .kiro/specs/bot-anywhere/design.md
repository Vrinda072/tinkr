# Bot anywhere — Design

## Flow

```
log file(s) ──► parseTranscript ──► Transcript { calls, finalMessage }
                                         │
assistant message (given, or finalMessage, or last-reply.txt)
   sentences ─► isAssertive ─► clauses ─► parseAction ─► matchCalls(calls)
                                         │                 │
                               ACTION_DONE claim     valuesIn + compareValue
                              (carries the calls)    ─► VALUE_MATCHES claim
                                         │
              verify([...], [state, action-done, value-matches])  ◄── the unchanged shared verifier
```

Checkers are pure: a claim carries the few calls it needs (`CallSummary`), so judging needs no file and no clock.
The verifier does not change; the two new checkers are plugged into `apps/bot/src/checkers.ts`.

## Files (all under `apps/bot/src`, each one concept, under ~130 lines)

| File | Job |
|---|---|
| `log/types.ts`, `log/common.ts` | `ToolCall`, `Transcript`; arguments, text and outcome (`outcome()` = R1.4) |
| `log/openai.ts`, `log/anthropic.ts`, `log/toollog.ts` | one reader per format |
| `log/index.ts` | `parseTranscript` (JSON or JSONL, skip bad lines), `mergeTranscripts` |
| `log/discover.ts` | `findBotLog(cwd, configured?)`, glob support, newest-wins discovery |
| `generic/actions.ts` | the word tables: claim verb -> action -> tool words; object synonyms |
| `generic/parse.ts` | one clause -> `{ action, phrase, implicit, nouns, names, what }` |
| `generic/match.ts` | calls that do the action (`full`), do it without the object (`verbOnly`), or are generic (`opaque`) |
| `generic/values.ts`, `generic/found.ts` | values in text; the same kind of value in a call |
| `generic/build.ts` | message -> claims (`ACTION_DONE`, `VALUE_MATCHES`) |
| `checkers/action.ts`, `checkers/value.ts` | pure judgement from the claim's payload |
| `check.ts` | wires the above into `runBotCheck` (option `log`, `assistantMessage`) |

`packages/report/src/map-bot.ts` holds the Thief's words. `packages/claims/src/clauses.ts` gets the verb split.

## Decisions

- **FAIL needs certainty.** "Never called anything that sends email" is only said when every tool in the log has a
  recognisable name. A log with `run_command` could hide the action, so that is COULDNT_CHECK.
- **Unknown is not success.** A call with no recorded result or `ok` flag is COULDNT_CHECK ("doesn't record whether it
  worked"). The demo's own log has no `ok` for that reason; its claim is still judged by the state store.
- **Value kinds are compared like with like.** A day only with days (or ISO dates, by weekday), a time only with times,
  an email only with email addresses. Numbers need a matching field name (price/amount for money; party/guests/count for
  counts). Arguments are read first; the result only when the arguments hold none of that kind.
- **Last call wins for values.** The last matching call that ran is compared, because that is the state it left.
- **Not saved.** Generic claims hold a snapshot of the log, so they are excluded from `saved-checks.json` in `check.ts`.
- **Demo precedence.** `extractClaims` runs on the bot's `checks.json` first. A `BOT_STATE` claim is kept when its store
  file exists (or there is no log at all, as before); then its sentence is skipped by the generic builder.
- **Whose message.** The generic checks read the assistant's message, not the coding agent's. The engine passes the log's
  final message through `runBotCheck`; only `assistantMessage` overrides it.
- **When the bot runs.** `bot-gate.ts` gets `logChanged` (a log outside `.tinkr/bot-state/` that is new or changed,
  fingerprint in `.tinkr/bot-log-seen.json`). Logs inside the state folder keep the existing "first sight is only noted" rule.

## Clause split (`packages/claims`)

`clauses()` cuts at `;`, at `and`/`,`/`then` before a new subject (existing), and now before a past-tense verb (regular
`-ed` words minus a stop list, plus irregular ones). It does not cut when the left part holds `where/that/which/when/
because/while/who/if/after/before/so`, nor when the next verb is a move in one action (click, press, type, enter, fill...).
A verb-only part takes the first part's `I`/`We`. Every part ends with a full stop.

`extractClaims` splits a sentence when at least one part matches a library entry or every part reads as work done. A part
matching an entry is a claim of its own; a work part with no match is unmatched (COULDNT_CHECK); other parts are dropped.
Claim text of split parts is rebuilt, so it is no longer always a substring of the message (the property test only
covers unsplit sentences).
