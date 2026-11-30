# Verifier — Design

> Lean design for `packages/verifier`. One sentence: the verifier takes a claim, asks an
> app-specific checker for an observation, and returns a verdict with evidence.

## Module layout

```
packages/verifier/src/
  types.ts        # Claim, EvidenceItem, Observation, Verdict, Result, Checker, CheckContext
  schemas.ts      # Zod schemas for Claim and Observation (the boundary)
  judge.ts        # pure: (observation) -> partial Result. All deterministic rules.
  verify.ts       # verify(claims, checkers): matching, timeout, error handling
  results.ts      # results.json writer + Zod schema for the file format
  handback.ts     # buildHandback(results, claims) -> plain text
  index.ts        # public entry point (apps import only this)
```

File layout conventions from `structure.md`: one concept per file, files under ~200 lines,
tests next to source (`*.test.ts`), apps import only from `@tinkr/verifier`'s entry point.

## Types

```ts
// types.ts
export type App = "web" | "bot";

export interface Claim {
  id: string;
  app: App;
  plain: string;      // the agent's exact words
  check: unknown;     // typed by the app; opaque to the verifier
}

export type EvidenceItem =
  | { kind: "screenshot"; path: string }
  | { kind: "step"; index: number; description: string; status: "ok" | "failed" }
  | { kind: "value"; label: string; expected: string; actual: string }
  | { kind: "log"; text: string };

export interface Observation {
  claimId: string;
  ok: boolean;
  items: EvidenceItem[];   // non-empty required for both PASS and FAIL; empty items → COULDNT_CHECK
}

export type Verdict = "PASS" | "FAIL" | "COULDNT_CHECK";

export interface Result {
  claimId: string;
  verdict: Verdict;
  reason: string;
  failedStep?: number;
  evidence: EvidenceItem[];
}

export interface CheckContext {
  timeoutMs: number;
}

export interface Checker {
  kind: string;
  canCheck(claim: Claim): boolean;
  observe(claim: Claim, ctx: CheckContext): Promise<Observation>;
}
```

`Claim.check` is `unknown` on purpose. The verifier never interprets the check body; the
app's checker owns that. This is what makes a new check type a new file in an app, not a
verifier change.

`failedStep` in `Result` is zero-based (an index into the steps); every human-facing
rendering (handback, report pages, reasons in human text) displays it one-based as
"Step N of M", where M is the total number of `step` evidence items for that result.

## Zod schemas (schemas.ts)

```ts
const ClaimSchema = z.object({
  id: z.string().min(1),
  app: z.enum(["web", "bot"]),
  plain: z.string().min(1),
  check: z.unknown(),
});

const EvidenceItemSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("screenshot"), path: z.string().min(1) }),
  z.object({ kind: z.literal("step"), index: z.number().int().nonnegative(),
             description: z.string(), status: z.enum(["ok", "failed"]) }),
  z.object({ kind: z.literal("value"), label: z.string(),
             expected: z.string(), actual: z.string() }),
  z.object({ kind: z.literal("log"), text: z.string() }),
]);

const ObservationSchema = z.object({
  claimId: z.string(),
  ok: z.boolean(),
  items: z.array(EvidenceItemSchema),
});
```

Validation points:
- Claims are parsed once, at entry to `verify()`. A bad claim becomes a `COULDNT_CHECK`
  result for that claim (R3.1); other claims still run.
- Observations are parsed as each checker returns. A bad observation is a `COULDNT_CHECK`
  for that claim, never a crash (R3.2).
- `results.json` has its own schema (below); the writer validates what it writes.

## Judging algorithm (judge.ts)

Pure function, no clock, no I/O:

```
judge(claim, observation):
  if !observation.ok:
    firstFailed = first item with kind "step" and status "failed"
    if observation.items is empty:
      -> COULDNT_CHECK "no evidence was collected"   (guards R2.5)
    -> FAIL, reason from the checker's failed step or value mismatch,
       failedStep = firstFailed?.index, evidence = items
  else:
    if observation.items is empty:
      -> COULDNT_CHECK "nothing was observed"        (guards R2.4 / R4.5)
    -> PASS, reason "observed as claimed", evidence = items
```

How reasons are built: the verifier never invents reasons. For `PASS` it states that every
expectation was met. For `FAIL` it assembles the reason from the evidence items the checker
recorded: the failed step's description, or the `value` item's expected/actual pair. If the
checker supplied no usable text, the reason is the claim's `plain` plus "a check step failed
without a description" — the verdict is still `FAIL` only if evidence exists, otherwise
`COULDNT_CHECK` (invariant: never a bare, evidence-less `FAIL`).

## verify() (verify.ts)

```
verify(claims, checkers, defaults?):
  for each claim:
    parsed = ClaimSchema.safeParse(claim)
    if !parsed.ok -> Result(COULDNT_CHECK, "invalid claim: " + zod error)
    checker = first c in checkers where c.canCheck(claim)   (checkers in registration order)
    if !checker -> Result(COULDNT_CHECK, "no checker registered for this claim")
    try:
      observation = await withTimeout(checker.observe(claim, ctx), ctx.timeoutMs)
    catch timeout  -> Result(COULDNT_CHECK, "checker timed out")
    catch error    -> Result(COULDNT_CHECK, "checker error: " + error.message)
    obsParsed = ObservationSchema.safeParse(observation)
    if !obsParsed.ok -> Result(COULDNT_CHECK, "invalid observation: " + zod error)
    judge(claim, obs) -> Result
  return results
```

- Claims are processed concurrently (`Promise.all`), each with its own timeout; R4.4
  (order independence) holds because per-claim judging is independent.
- `ctx.timeoutMs` defaults to 15000 and can be overridden per call.
- The timeout wrapper uses `Promise.race` with a timer; the losing promise is left to settle
  (checkers are expected to be idempotent). No unhandled-rejection warnings leak: the wrapper
  attaches a no-op catch to the losing promise.

## results.json (results.ts)

Each entry in `results.json` is a `Result` enriched with the claim's `plain` text and `app`:

```ts
// ResultsFile entry = Result & { plain: string; app: App }
```

```
{
  "schema": "tinkr-results/1",
  "generatedAt": "<ISO timestamp>",   // injected clock, see Testing
  "results": Array<Result & { plain: string; app: App }>
}
```

- `writeResults(results, claims, path, now?)` joins each `Result` with its matching `Claim`
  (by `claimId`) to pick up `plain` and `app`, validates with a Zod file schema, then writes
  pretty JSON. `generatedAt` comes from the `now` parameter (default to `new Date()` but
  injected for tests so no `Date.now()` inside judging code).
- `readResults(path)` is exported so report pages (and tests) can round-trip.
- `generatedAt` is a parameter (injected time), keeping the writer itself pure apart from
  the single `fs.writeFile`.

## Handback (handback.ts)

`buildHandback(results, claims)` filters `FAIL` results and emits:

```
Tinkr found N problem(s).

[per FAIL]
Claim: "<claim.plain>"
What Tinkr observed: <result.reason>
[Failed step <failedStep+1> of <totalSteps>: <step description from evidence>]  (when failedStep set)
[Screenshot: <path>]                                                             (screenshot items)
```

`failedStep` is zero-based in `Result` data; the handback always displays it as one-based
(`failedStep + 1`). `totalSteps` is the count of `step` evidence items for that result.
The `reason` field should be a short plain-English summary ("\"Buy milk\" was gone after a
reload.") — the step detail is carried by the "Failed step N of M" line, so the reason must
not repeat the step.

Line length target: each line under 100 chars so it pastes cleanly into a chat. Only paths,
never file contents (R6.5).

All file paths that appear in checks and evidence — `screenshot` item paths and the
`storeFile`/`logFile` of `BOT_STATE` checks — are relative to the repo root (e.g.
`.tinkr/evidence/web-1-after-reload.png`, `.tinkr/bot-state/reminders.json`).

## How apps register checkers

Both apps hold a small registry:

```ts
// apps/web/src/checkers.ts
import { verify } from "@tinkr/verifier";
import { grandmaChecker } from "./checkers/grandma";

const checkers = [grandmaChecker];        // grows: [grandma, thief, listener]
const results = await verify(claims, checkers);
```

```ts
// apps/bot/src/checkers.ts  — same shape
import { verify } from "@tinkr/verifier";
import { stateChecker } from "./checkers/state";

const results = await verify(claims, [stateChecker]);
```

- `canCheck` discriminates: the Grandma checker accepts claims with `app === "web"` and a
  `check.type === "FEATURE"`; the bot state checker accepts `app === "bot"` and
  `check.type === "BOT_STATE"`.
- Adding a check type (say, the Thief) is a new file in `apps/web/src/checkers/` plus one
  array entry. The verifier is untouched — this is the extension seam required by R7.3.

### Checker responsibilities (app side)

A checker, not the verifier, does all app-specific work:
- interprets `claim.check`,
- performs the actions (browser for Grandma, file reads for the bot state checker),
- records `EvidenceItem`s as it goes,
- sets `observation.ok` from the actual outcome,
- never classifies: it reports what it saw, `judge` decides the verdict.

Grandma additionally enforces the localhost-only rule (R8.1) before touching Playwright.

## Timeout and error taxonomy

| Situation | Result |
|---|---|
| No matching checker | COULDNT_CHECK ("no checker registered...") |
| Checker throws | COULDNT_CHECK ("checker error: ...") |
| Timeout | COULDNT_CHECK ("checker timed out") |
| Invalid claim / observation | COULDNT_CHECK (parse error quoted) |
| ok=false with empty items | COULDNT_CHECK (never a bare FAIL) |
| ok=false with items | FAIL + evidence |
| ok=true with empty items | COULDNT_CHECK ("nothing was observed") |
| ok=true with items | PASS |

## Testing strategy

Unit + property tests in `packages/verifier` (`vitest`, `fast-check`):

1. **Judge unit tests:** each row of the table above, as explicit cases.
   - `ok=true` with items → PASS, evidence non-empty.
   - `ok=true` with empty items → COULDNT_CHECK ("nothing was observed").
   - `ok=false` with items → FAIL, evidence non-empty, reason non-empty.
   - `ok=false` with empty items → COULDNT_CHECK.
   - `failedStep` set to the index of the first `step` item with `status: "failed"`.
2. **Properties (R4):**
   - *no PASS without observation:* generate claim/checker sets where `canCheck` is always
     false; assert all results are COULDNT_CHECK.
   - *FAIL implies evidence:* generate arbitrary `Observation`s (valid per schema) with
     `ok=false`; assert every FAIL result has `evidence.length >= 1`. (Observations with
     empty items must yield COULDNT_CHECK by the judge, so this holds by construction.)
   - *every PASS has evidence:* generate arbitrary valid `Observation`s with `ok=true`;
     assert every PASS result has `evidence.length >= 1`, and that observations with
     `ok=true` and empty items yield COULDNT_CHECK (R4.5).
   - *throwing checker:* a checker whose `observe` rejects; assert COULDNT_CHECK, and with
     fast-check over arbitrary error messages.
   - *order independence:* generate a list of claims with distinct ids and results; shuffle
     the input order; assert the result set keyed by claimId is identical.
3. **Boundary tests:** invalid claims (missing id, empty plain, unknown app), invalid
   observations (bad discriminated union member), all rejected to COULDNT_CHECK.
4. **results.json round-trip:** write then read, assert deep-equal.
5. **Handback tests:** FAIL-only inclusion, step and screenshot lines present, no raw
   evidence file contents in the string.

Checker-side end-to-end tests (in the apps, not this spec's build scope) exercise the two
demo checks from R7. Time in the verifier is injected (`generatedAt` parameter); no
`Date.now()` inside judging code (tech.md rule).
