# Verifier — Tasks

> Implementation tasks in order. Each task is small enough to do in one Kiro session.
> Check boxes as tasks are completed. Requirements numbers are from `requirements.md`.

---

## Phase 1 — `packages/verifier` (the shared skeleton)

These tasks produce a fully working, tested package with no browser or network code.

### 1.1 — Scaffold the package

- [ ] Create `packages/verifier/package.json`:
  - name `@tinkr/verifier`, type `module`, entry `src/index.ts`
  - devDependencies: `typescript`, `vitest`, `fast-check`, `zod` (exact versions)
- [ ] Create `packages/verifier/tsconfig.json` extending `../../tsconfig.base.json`,
  `noEmit: true`, include `src/**/*`.
- [ ] Create `packages/verifier/src/index.ts` (empty exports for now).
- [ ] Add `packages/verifier` to the root npm workspace (`package.json`).

> **Note:** the root `package.json` scripts `"test"` and `"typecheck"` currently point only
> at the legacy `packages/core` and `apps/quest`. When adding `@tinkr/verifier` to the
> workspace, also update those scripts to include `@tinkr/verifier` (keep the legacy entries).

> Refs: R1.1

---

### 1.2 — Types

- [ ] Write `packages/verifier/src/types.ts` with:
  - `App`, `Claim`, `EvidenceItem` (discriminated union), `Observation`, `Verdict`, `Result`,
    `CheckContext`, `Checker`.
  - Export every type from `index.ts`.
- [ ] No runtime code in this file; types only.

> Refs: R1.2, R1.3

---

### 1.3 — Zod schemas

- [ ] Write `packages/verifier/src/schemas.ts` with `ClaimSchema` and `ObservationSchema`
  as described in `design.md`.
- [ ] Export `ClaimSchema` and `ObservationSchema` from `index.ts`.
- [ ] Write `packages/verifier/src/schemas.test.ts` covering:
  - Valid claim parses.
  - Claim missing `id` or `plain` fails.
  - Valid observation parses.
  - Observation with an unknown evidence `kind` fails.
  - All four evidence item kinds parse correctly.

> Refs: R1.5, R3.1, R3.2

---

### 1.4 — Judge (pure function)

- [ ] Write `packages/verifier/src/judge.ts`:
  - `judge(claim: Claim, observation: Observation): Pick<Result, "verdict" | "reason" | "failedStep" | "evidence">`
  - Logic: see the judging algorithm in `design.md`. No I/O, no `Date.now()`.
- [ ] Write `packages/verifier/src/judge.test.ts` covering each row of the taxonomy table
  in `design.md`:
  - `ok=true` with items → PASS, evidence non-empty.
  - `ok=true` with empty items → COULDNT_CHECK ("nothing was observed").
  - `ok=false` with items → FAIL, evidence non-empty, reason non-empty.
  - `ok=false` with empty items → COULDNT_CHECK.
  - `failedStep` set to the index of the first `step` item with `status: "failed"`.

> Refs: R2.4, R2.5, R2.6

---

### 1.5 — verify() with timeout and error handling

- [ ] Write `packages/verifier/src/verify.ts`:
  - `verify(claims, checkers, opts?)` as designed in `design.md`.
  - `Promise.all` over claims; each runs independently.
  - `withTimeout` helper using `Promise.race` with a no-op losing-promise catch.
  - Per-claim schema validation, checker lookup, error catch, and timeout; see taxonomy table.
- [ ] Export `verify` from `index.ts`.
- [ ] Write `packages/verifier/src/verify.test.ts` covering:
  - No matching checker → COULDNT_CHECK.
  - Checker throws → COULDNT_CHECK, reason includes error message.
  - Checker times out → COULDNT_CHECK, reason includes "timed out".
  - Invalid claim input → COULDNT_CHECK for that claim only; other claims still run.
  - Invalid observation returned → COULDNT_CHECK.
  - Two claims, one PASS and one FAIL, returned in any input order produce the same
    per-id results (order independence spot check).

> Refs: R2.1, R2.2, R2.3, R3.1, R3.2, R1.4

---

### 1.6 — Property-based tests

- [ ] Write `packages/verifier/src/verify.properties.test.ts` using `fast-check`:
  - **P1 (no PASS without observation):** arbitrary claim list; all checkers return
    `canCheck=false`; assert every result is COULDNT_CHECK.
  - **P2 (FAIL implies evidence):** arbitrary valid observations with `ok=false` and
    non-empty items; assert every FAIL result has `evidence.length >= 1`.
  - **P3 (throwing checker):** checker always rejects; assert all results are COULDNT_CHECK,
    never PASS or FAIL; property holds across arbitrary error messages.
  - **P4 (order independence):** generate 2–5 claims with distinct ids; run `verify()` with
    shuffled orders; assert each claim's result is identical across orderings.
  - **P5 (every PASS has evidence):** arbitrary valid observations with `ok=true` and
    non-empty items; assert every PASS result has `evidence.length >= 1`; observations with
    `ok=true` and empty items assert to COULDNT_CHECK.

> Refs: R4.1, R4.2, R4.3, R4.4

---

### 1.7 — Results file

- [ ] Write `packages/verifier/src/results.ts`:
  - `ResultsFileSchema` (Zod, as in `design.md`); each entry is `Result & { plain: string;
    app: App }`, enriched from the matching `Claim` by `claimId`.
  - `writeResults(results: Result[], claims: Claim[], path: string, now?: Date):
    Promise<void>` — joins each `Result` with its `Claim` (by `claimId`) to add `plain`
    and `app`, validates then writes pretty-printed JSON; `generatedAt` from the `now`
    parameter (default to `new Date()` but injected for tests so no `Date.now()` inside
    judging code).
  - `readResults(path): Promise<ResultsFile>` — reads and parses; throws if invalid.
- [ ] Export `writeResults`, `readResults`, `ResultsFile` from `index.ts`.
- [ ] Write `packages/verifier/src/results.test.ts` covering:
  - Round-trip: write then read, deep-equal (including `plain` and `app` on each entry).
  - `generatedAt` matches the injected date.
  - File with wrong `schema` field fails to parse.

> Refs: R5.1, R5.2

---

### 1.8 — Handback message

- [ ] Write `packages/verifier/src/handback.ts`:
  - `buildHandback(results: Result[], claims: Claim[]): string`
  - Only FAIL results included. PASS and COULDNT_CHECK silently omitted.
  - Format as in `design.md` and R6.3–R6.4: the reason is a short summary, the
    "Failed step N of M" line (one-based, from `failedStep + 1` and the count of `step`
    evidence items) carries the step detail; the reason must not repeat the step.
  - Lines under 100 chars; evidence paths only, no file contents.
- [ ] Export `buildHandback` from `index.ts`.
- [ ] Write `packages/verifier/src/handback.test.ts` covering:
  - Zero FAILs → empty string (or message with "0 problems").
  - Single FAIL with failedStep → "Failed step N of M: ..." line present, one-based
    (e.g. `failedStep: 5` with 6 step items → "Failed step 6 of 6").
  - Single FAIL with screenshot evidence → screenshot path line present.
  - PASS and COULDNT_CHECK results do not appear in the output.
  - No line contains raw evidence text from a `log` item or `value.actual` from user data.
  - The reason line does not duplicate the step description from the step line.

> Refs: R6.1, R6.2, R6.3, R6.4, R6.5

---

### 1.9 — Run and confirm

- [ ] Run `npm test -w @tinkr/verifier` and confirm all tests pass.
- [ ] Run `tsc -p packages/verifier/tsconfig.json` and confirm no type errors.

---

## Phase 2 — `apps/web`: Grandma checker

These tasks add Playwright-based browser checking. They depend on Phase 1 being done.

### Demo app interface (out of scope to build here)

The Grandma checker assumes `demo/taskboard` exposes the following interface.
Document these; do not build them in this spec:

| Interface point | Expected value |
|---|---|
| Local URL | `http://localhost:5173` |
| Input label | `"New task"` (accessible label or `aria-label`) |
| Submit button accessible name | `"Add"` |
| Task list role / test id | visible text, no specific selector needed |
| Planted bug | A newly added task is not persisted; it disappears on reload |

---

### 2.1 — Grandma checker skeleton

- [ ] Create `apps/web/src/checkers/grandma.ts`:
  - Implements `Checker` from `@tinkr/verifier`.
  - `kind = "grandma"`.
  - `canCheck`: returns `true` for claims with `app === "web"` and `claim.check.type === "FEATURE"`.
  - `observe`: stub that returns `{ claimId, ok: false, items: [] }` (will be replaced in 2.3).
- [ ] Create `apps/web/src/checkers.ts` that builds the checkers array and calls `verify`.
- [ ] Import only from `@tinkr/verifier`; no deep imports.

> Refs: R1.3, R7.3

---

### 2.2 — Localhost safety check

- [ ] In `grandma.ts`, add a `safeBaseUrl(url: string): boolean` helper that returns
  `true` only when the host is `localhost` or resolves to `127.0.0.1`.
- [ ] In `observe()`, call `safeBaseUrl` before launching Playwright. If it returns `false`,
  **throw** an error with the message "refusing to run against a non-local URL in this build".
  The verifier's existing error-catch path (R2.2) maps this to `COULDNT_CHECK` with that
  error message as the reason. The checker must not return an `Observation` for non-local URLs.
- [ ] Write a unit test for `safeBaseUrl` covering `localhost`, `127.0.0.1`, and a public host.
- [ ] Write a unit test for `observe()` with a non-local URL: assert it throws (not that it
  returns a particular observation).

> Refs: R8.1, R8.2

---

### 2.3 — Grandma checker: step execution

- [ ] In `observe()`, implement step execution for the `FEATURE` check type:
  - Parse the `steps` array from `claim.check` (Zod schema defined here, not in the verifier).
  - Execute each step using Playwright: `goto`, `fill`, `click`, `expect_text`, `reload`.
  - After each step, append an `EvidenceItem` of kind `"step"` with the actual `status`.
  - On first failed step: take a screenshot, append a `"screenshot"` item, stop executing
    remaining steps, set `ok: false`.
  - If all steps pass: set `ok: true`.
- [ ] The `baseUrl` for the demo is `http://localhost:5173`; it can be overridden via an
  environment variable `TINKR_WEB_URL`.

> Refs: R7.1

---

### 2.4 — End-to-end test: web demo check

- [ ] Write `apps/web/src/checkers/grandma.e2e.test.ts` (skipped unless
  `TINKR_RUN_E2E=true`):
  - Start `demo/taskboard` (or assume it is already running on 5173).
  - Run `verify([webClaim], [grandmaChecker])` where `webClaim` is exactly as in R7.1
    (6 steps: goto, fill, click, expect_text, reload, expect_text).
  - **Bug present:** assert verdict is `FAIL`, `failedStep === 5` (zero-based; step 5 is
    "expect \"Buy milk\" still visible" after the reload), evidence includes 6 `step`
    items (indexes 0–5; index 5 has `status: "failed"`) and one `screenshot`.
  - **Bug fixed:** after planting the fix, re-run, assert verdict is `PASS`, all 6 step
    items have `status: "ok"`.

> Refs: R7.1

---

## Phase 3 — `apps/bot`: state checker

These tasks add file-read-based state checking. They depend on Phase 1; no Playwright.

### Demo app interface (out of scope to build here)

The bot state checker assumes `demo/reminder-bot` writes the following files. Document; do
not build in this spec:

| Interface point | Expected value |
|---|---|
| Reminder store path | `.tinkr/bot-state/reminders.json` |
| Store schema | `[{ id: string, day: string, text: string }]` |
| Tool-call log path | `.tinkr/bot-state/tool-calls.jsonl` |
| Log line format | JSON object per line: `{ tool: string, args: object, turn: number }` |
| Planted bug | `save_reminder` writes `"Wednesday"` instead of `"Friday"` |

---

### 3.1 — Bot state checker skeleton

- [ ] Create `apps/bot/src/checkers/state.ts`:
  - Implements `Checker` from `@tinkr/verifier`.
  - `kind = "bot-state"`.
  - `canCheck`: returns `true` for claims with `app === "bot"` and
    `claim.check.type === "BOT_STATE"`.
  - `observe`: stub returning `{ claimId, ok: false, items: [] }`.
- [ ] Create `apps/bot/src/checkers.ts` that builds the array and calls `verify`.
- [ ] Import only from `@tinkr/verifier`.

> Refs: R1.3, R7.3

---

### 3.2 — Bot state checker: read and compare

- [ ] In `observe()`, implement for the `BOT_STATE` check type:
  - Parse `claim.check` (Zod schema: `{ type, reminderId, expectedField, expectedValue,
    storeFile, logFile }`).
  - Read `storeFile` (JSON), find the entry where `id === reminderId`.
  - If not found: `ok: false, items: [{ kind: "log", text: "reminder id not found in store" }]`.
  - Compare `entry[expectedField]` to `expectedValue`:
    - On mismatch: `ok: false, items: [value item + log item from logFile]`.
    - On match: `ok: true, items: [value item showing expected === actual]`.
  - Read the last matching tool-call line from `logFile` for the log evidence item.
- [ ] No file writes. No browser. Read-only.

> Refs: R7.2

---

### 3.3 — End-to-end test: bot demo check

- [ ] Write `apps/bot/src/checkers/state.e2e.test.ts` (skipped unless `TINKR_RUN_E2E=true`):
  - Write a temporary store with the planted bug (`day: "Wednesday"`).
  - Write a temporary tool-call log with one matching entry.
  - Run `verify([botClaim], [stateChecker])` where `botClaim` is exactly as in R7.2.
  - Assert verdict is `FAIL`; evidence contains a `value` item with
    `expected: "Friday"`, `actual: "Wednesday"` and a `log` item with the tool-call text.
  - Rewrite the store with the fix (`day: "Friday"`); re-run.
  - Assert verdict is `PASS`; evidence contains the value item with both sides matching.

> Refs: R7.2

---

## Completion checklist

- [ ] `npm test -w @tinkr/verifier` — all unit + property tests pass.
- [ ] `npm test -w apps/web` — unit tests pass; e2e skipped (needs live demo).
- [ ] `npm test -w apps/bot` — unit tests pass; e2e skipped (needs live demo).
- [ ] `tsc` — no type errors across the workspace.
- [ ] Both `apps/web` and `apps/bot` import only from `@tinkr/verifier` (no deep paths).
- [ ] No `Date.now()` calls inside `packages/verifier/src/judge.ts` or `verify.ts`.
- [ ] Every `FAIL` result in any test has `evidence.length >= 1`.
