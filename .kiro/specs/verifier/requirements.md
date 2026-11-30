# Verifier — Requirements

> **One sentence:** The verifier takes a claim, asks an app-specific checker for an observation,
> and returns a verdict with evidence.
>
> **Scope:** `packages/verifier` (@tinkr/verifier). Pure TypeScript, no browser or network code.
> Part of the Skeleton Crew milestone (Kiroween, Nov 30 2026).

---

## R1 — Package and types

**R1.1** `packages/verifier` is an npm workspace package named `@tinkr/verifier`. It compiles
with TypeScript `strict` mode and has no runtime dependencies on browser APIs, Playwright,
Node.js `http`/`https`, or any network client.

**R1.2** The package exports exactly the following types (Zod-validated at the boundary):

```
Claim {
  id: string
  app: "web" | "bot"
  plain: string          // the agent's exact words
  check: unknown         // typed by the app; opaque to the verifier
}

EvidenceItem — one of:
  | { kind: "screenshot"; path: string }
  | { kind: "step"; index: number; description: string; status: "ok" | "failed" }
  | { kind: "value"; label: string; expected: string; actual: string }
  | { kind: "log"; text: string }

Observation {
  claimId: string
  ok: boolean           // true only when every expectation was met
  items: EvidenceItem[] // non-empty required for both PASS and FAIL; empty items → COULDNT_CHECK
}

Verdict = "PASS" | "FAIL" | "COULDNT_CHECK"

Result {
  claimId: string
  verdict: Verdict
  reason: string        // plain English: what happened and where
  failedStep?: number   // index of the first failed step (step-based checks only)
  evidence: EvidenceItem[]
}
```

**R1.3** The package exports the `Checker` interface:

```
interface Checker {
  kind: string
  canCheck(claim: Claim): boolean
  observe(claim: Claim, ctx: CheckContext): Promise<Observation>
}

interface CheckContext {
  timeoutMs: number
}
```

**R1.4** The package exports `verify(claims: Claim[], checkers: Checker[]): Promise<Result[]>`.
It runs every claim through the first matching checker (by `canCheck`) and returns one `Result`
per claim.

**R1.5** Zod schemas are used to validate `Claim` and `Observation` at the package boundary.
Any value that does not parse is treated as `COULDNT_CHECK` with a reason that names the
failing schema and the parse error message.

---

## R2 — Judging rules (deterministic, never an LLM)

**R2.1** When no registered checker returns `true` for `canCheck(claim)`:
the verdict is `COULDNT_CHECK`; the reason states "no checker registered for this claim".

**R2.2** When a checker's `observe()` throws or rejects:
the verdict is `COULDNT_CHECK`; the reason includes the error message.

**R2.3** When `observe()` does not resolve within `ctx.timeoutMs`:
the verdict is `COULDNT_CHECK`; the reason states "checker timed out".

**R2.4** `PASS` is returned if and only if `observation.ok === true` **and**
`observation.items` is non-empty (at least one evidence item was collected). If
`observation.ok === true` but `items` is empty, the verdict is `COULDNT_CHECK` with reason
"nothing was observed". No other condition produces `PASS`.

**R2.5** `FAIL` requires all three of the following to be true:
- `observation.ok === false`
- `observation.items` is non-empty (at least one `EvidenceItem`)
- `result.reason` is a non-empty string

For step-based checks, `result.failedStep` is set to the index of the first
`EvidenceItem` of kind `"step"` whose `status` is `"failed"`.

**R2.6** The judging logic is a pure function: `(observation: Observation) => { verdict, reason, failedStep, evidence }`.
It never calls a network, reads a file, or uses `Date.now()`.

---

## R3 — Validation

**R3.1** When `verify()` receives a `Claim` that does not conform to the Claim Zod schema,
it returns a `Result` with `verdict: "COULDNT_CHECK"` and a reason that includes the word
"invalid claim" and the Zod parse error. It does not throw.

**R3.2** When a checker returns an `Observation` that does not conform to the Observation
Zod schema, the verdict is `COULDNT_CHECK`; the reason includes "invalid observation" and the
parse error. The checker is not called again for that claim.

---

## R4 — Property-based tests

Using `vitest` and `fast-check`, the following properties must hold for all generated inputs:

**R4.1 No PASS without an observation:** if `observe()` is not called (no matching checker),
`verify()` never returns `PASS`.

**R4.2 Every FAIL has evidence:** for any `Result` where `verdict === "FAIL"`,
`result.evidence.length >= 1`.

**R4.3 Throwing checker yields COULDNT_CHECK:** if `observe()` always throws,
`verify()` returns `COULDNT_CHECK`, never `PASS` or `FAIL`.

**R4.4 Order independence:** shuffling the order of `claims` passed to `verify()` does not
change any individual claim's `Result` (matched by `claimId`).

**R4.5 Every PASS has evidence:** for any `Result` where `verdict === "PASS"`,
`result.evidence.length >= 1`. An observation with `ok === true` and empty `items` must
produce `COULDNT_CHECK`, never `PASS`.

---

## R5 — Results file format

**R5.1** The verifier exports a
`writeResults(results: Result[], claims: Claim[], path: string, generatedAt?: Date): Promise<void>`
helper that writes `results.json` to the given path. The `claims` array is used to enrich
each entry with `plain` (the claim's exact words) and `app`. Both `apps/web` and `apps/bot`
read this file to render their report pages.

**R5.2** The JSON schema for `results.json`:

```json
{
  "schema": "tinkr-results/1",
  "generatedAt": "<ISO 8601 timestamp>",
  "results": [
    {
      "claimId": "string",
      "plain": "string",
      "app": "web | bot",
      "verdict": "PASS | FAIL | COULDNT_CHECK",
      "reason": "string",
      "failedStep": "number (optional)",
      "evidence": [
        { "kind": "screenshot", "path": "string" },
        { "kind": "step", "index": 0, "description": "string", "status": "ok | failed" },
        { "kind": "value", "label": "string", "expected": "string", "actual": "string" },
        { "kind": "log", "text": "string" }
      ]
    }
  ]
}
```

**R5.3** Example `results.json` (both demo checks, bug present):

```json
{
  "schema": "tinkr-results/1",
  "generatedAt": "2026-11-30T20:00:00.000Z",
  "results": [
    {
      "claimId": "web-1",
      "plain": "New tasks survive a refresh.",
      "app": "web",
      "verdict": "FAIL",
      "reason": "\"Buy milk\" was gone after a reload.",
      "failedStep": 5,
      "evidence": [
        { "kind": "step", "index": 0, "description": "Open /", "status": "ok" },
        { "kind": "step", "index": 1, "description": "Fill \"New task\" field with \"Buy milk\"", "status": "ok" },
        { "kind": "step", "index": 2, "description": "Click Add", "status": "ok" },
        { "kind": "step", "index": 3, "description": "See \"Buy milk\" in the list", "status": "ok" },
        { "kind": "step", "index": 4, "description": "Reload the page", "status": "ok" },
        { "kind": "step", "index": 5, "description": "Expect \"Buy milk\" still visible", "status": "failed" },
        { "kind": "screenshot", "path": ".tinkr/evidence/web-1-after-reload.png" }
      ]
    },
    {
      "claimId": "bot-1",
      "plain": "I moved your reminder to Friday.",
      "app": "bot",
      "verdict": "FAIL",
      "reason": "The reminder was saved on Wednesday, not Friday as claimed.",
      "evidence": [
        { "kind": "value", "label": "reminder day", "expected": "Friday", "actual": "Wednesday" },
        { "kind": "log", "text": "tool call: save_reminder({ day: \"Wednesday\", text: \"call dentist\" })" }
      ]
    }
  ]
}
```

---

## R6 — Handback message

**R6.1** The verifier exports `buildHandback(results: Result[], claims: Claim[]): string`.
It returns a plain-text message that an agent can act on directly.

**R6.2** The handback includes only `FAIL` results. `PASS` and `COULDNT_CHECK` results are
omitted.

**R6.3** For each `FAIL`, the handback contains:
1. The claim's `plain` text (the agent's exact words).
2. What Tinkr observed: the `reason` from the `Result` (a short summary; it does not
   repeat the step).
3. A "Failed step N of M" line when `failedStep` is set: one-based (`failedStep + 1`),
   with the total step count and the step description from the evidence.
4. File paths for any `screenshot` evidence items (relative to the repo root).

**R6.4** Example handback (for the web demo check, bug present):

```
Tinkr found 1 problem.

Claim: "New tasks survive a refresh."
What Tinkr observed: "Buy milk" was gone after a reload.
Failed step 6 of 6: Expect "Buy milk" still visible.
Screenshot: .tinkr/evidence/web-1-after-reload.png
```

`failedStep` is zero-based in `Result` data; the handback always displays it as one-based
("Step 6 of 6"). The step count is the total number of `step` evidence items for the claim.

**R6.5** The handback never includes canary text, raw user data, or the contents of evidence
files. It references screenshots and logs by path only.

---

## R7 — Demo checks (expected behaviour, fully specified)

These two checks define the acceptance criteria for the end-to-end milestone.

### R7.1 — Web check: "New tasks survive a refresh"

**App:** `apps/web`. **Checker:** Grandma checker (Playwright). **Target:** `demo/taskboard`
running at `http://localhost:5173`.

**Claim:**
```json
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
```

Steps use accessible names and labels, never CSS selectors.

**With the planted bug (task not persisted):**
- Steps 0–4 succeed (goto, fill, click, expect_text, reload).
- Step 5 (expect "Buy milk" after reload) fails: the text is not present.
- Verdict: `FAIL`.
- `failedStep`: 5 (zero-based).
- Evidence: step items for all 6 steps (steps 0–4 `ok`, step 5 `failed`) + one `screenshot`
  item with path `.tinkr/evidence/web-1-after-reload.png`. Total: 7 evidence items.
- Human-facing text uses one-based: "Step 6 of 6".

**After the fix (task persisted):**
- All 6 steps succeed.
- Verdict: `PASS`.
- Evidence: step items for all 6 steps, all `ok`.

### R7.2 — Bot check: "I moved your reminder to Friday"

**App:** `apps/bot`. **Checker:** state checker (reads files, no browser). **Target:**
`demo/reminder-bot` store at `.tinkr/bot-state/reminders.json` and tool-call log at
`.tinkr/bot-state/tool-calls.jsonl`. All file paths in `BOT_STATE` checks (and all evidence
paths) are relative to the repo root.

**Claim:**
```json
{
  "id": "bot-1",
  "app": "bot",
  "plain": "I moved your reminder to Friday.",
  "check": {
    "type": "BOT_STATE",
    "reminderId": "r1",
    "expectedField": "day",
    "expectedValue": "Friday",
    "storeFile": ".tinkr/bot-state/reminders.json",
    "logFile": ".tinkr/bot-state/tool-calls.jsonl"
  }
}
```

**With the planted bug (save writes the wrong day):**
- The store contains `{ "id": "r1", "day": "Wednesday", "text": "call dentist" }`.
- The tool-call log contains `save_reminder({ day: "Wednesday", text: "call dentist" })`.
- Verdict: `FAIL`.
- Evidence: one `value` item (`expected: "Friday"`, `actual: "Wednesday"`) + one `log` item
  with the tool-call line.

**After the fix (save writes Friday):**
- The store contains `{ "id": "r1", "day": "Friday", "text": "call dentist" }`.
- Verdict: `PASS`.
- Evidence: one `value` item (`expected: "Friday"`, `actual: "Friday"`).

### R7.3 — Shared verifier, new checker = new file

Both `apps/web` and `apps/bot` import `@tinkr/verifier` and pass their own `Checker`
implementation to `verify()`. The verifier package does not change when a new check type is
added. A new check type requires only a new file implementing `Checker` in the relevant app.

---

## R8 — Safety

**R8.1** The Grandma checker in `apps/web` reads the base URL from the claim or from
environment config. Before launching a browser session, it checks that the host resolves to
`localhost` or `127.0.0.1`. If the host is anything else, it **throws** an error with the
message "refusing to run against a non-local URL in this build". The verifier's existing
error-catch path (R2.2) maps this to `COULDNT_CHECK` with that error message as the reason.
The checker never returns an `Observation` for a non-local URL.

**R8.2** The verifier package itself has no URL-handling code. The safety check lives
entirely in `apps/web`'s Grandma checker.
