# How Kiro was used

This is the write-up for the Kiroween 2026 judges (Skeleton Crew). Everything below can be checked in this repo. The dated record of who did what is the disclosure log in [PROJECT_PLAN.md](PROJECT_PLAN.md).

In short: Kiro CLI wrote Tinkr's product code, headless, one brief at a time, from specs it wrote itself. Tinkr's Stop hook runs on Kiro while it works. Claude Code directed and reviewed the runs, drew the design mockups and built the demo fixtures. The builder chose the direction and the design.

## Specs

`.kiro/specs/` holds 14 specs, each with `requirements.md` (EARS), `design.md` and `tasks.md`.

| Spec | What it built |
|---|---|
| verifier | The shared template: claim, checker, observation, verdict, evidence, and `verify()`. |
| report | The first report page (the navy pixel layout, later replaced by report-island). |
| kiro-loop | `npm run tinkr`, the Stop hook and the handback to the agent. |
| agent-claims | `packages/claims`: reads the agent's own words, filters sentences, matches checks, saves passing checks. |
| test-integrity | `packages/integrity` and the Misleading verdict for skipped, weakened or deleted tests. |
| tinkr-cli | The `tinkr` command (init, check, hook, report, uninstall), hook adapters for four AI tools, alerts. |
| clues | Plain facts about why a claim failed (console errors, failed requests, storage), never changing a verdict. |
| report-island | The report as the approved 3D island, with tombstones and signposts built from real results. |
| companion | The tiny island on the person's screen, driven by `.tinkr/status.json`. |
| zero-setup | Built-in checks that work with no setup, and an honesty table that only allows True for what was observed. |
| real-only | Only real problems reach the person: better claim filtering, the whole-site walk, quiet on a clean turn. |
| bot-anywhere | Tinkr for assistants: reads any recorded tool-call log and checks "I sent / booked / moved" against it. |
| history | `.tinkr/history.jsonl`, "Everything Tinkr has caught", and calmer companion timing. |
| website | `npm run site`: the GitHub Pages site and a real example report. |

A 15th spec, `readme`, covers this write-up, the README and the GIFs.

### The loop

1. Requirements in EARS form (WHEN, IF/THEN, WHILE, WHERE), each with a number such as R1.5.
2. Design: files, types, and the exact rules.
3. Tasks: a checklist that Kiro ticks as it goes.
4. Implement.
5. Tests that name the requirement. Claude Code then re-ran the suite and probed for bugs, and the next Kiro run fixed them with regression tests.

### One requirement, traced

Requirement R1.1 in `.kiro/specs/test-integrity/requirements.md` says the verdict type is `PASS | FAIL | MISLEADING | COULDNT_CHECK`. The same section says a run that passes with tampered tests is Misleading, with the reason "Tests passed, but this turn ...".

- Design (`design.md`): `judge` gets one rule, `ok && tamper.length > 0 -> MISLEADING`, and tamper items "never change" a FAIL.
- Task 1 in `tasks.md`: "Verifier: MISLEADING, tamper evidence, tamper-summary, judge, truthScore, results, handback".
- Code: `packages/verifier/src/judge.ts`.
- Test: the property test in `packages/verifier/src/tamper.test.ts`. It generates random evidence lists and asserts that Misleading always has a tamper item, that tamper evidence never yields PASS, and that a failing run with evidence stays FAIL.

## Hooks

`.kiro/hooks/tinkr.json` defines one hook, "Tinkr checks the agent's claims". It uses the current Kiro hook format (`version: "v1"`), triggers on `Stop`, has a 180 second timeout and runs `node scripts/tinkr.mjs --hook`.

When Kiro says it's done, the hook reads Kiro's session from stdin, takes the last message and checks each claim. With no problems it prints nothing. With problems it prints the evidence to stderr and exits 1, so Kiro starts another turn and fixes the app. After 3 failing tries in a row it stops asking and points to the report. A crash exits 2 so a crash never starts another turn. The decision logic is a pure function with its own tests (`scripts/hook-decision.mjs`).

What the log records about the hook:

- Dec 2, run 17: Kiro was asked only to add a sentence to `demo/README.md`. When it said "Done.", the Stop hook ran, found both planted problems and handed back the evidence. Kiro then fixed both demo apps by itself, and the recheck gave 0 problems.
- Dec 2, run 20 (test-integrity): while Kiro was editing, the new tamper scanner flagged Kiro's own test rename. The scanner built in that run was catching the builder of the scanner. 
- Dec 2, run 28 (real-only): Tinkr's own Stop hook, running in this repo, rechecked an earlier "all tests pass" claim mid-run and reported "Tests passed, but this turn 2 tests were deleted" in `packages/claims/src/saved.test.ts` and `sentences.test.ts`. Kiro had renamed the two tests while changing what they check; the scanner treats a vanished title as a deleted test. Kiro restored the original titles and kept the updated assertions, and the review confirmed nothing was weakened. Tinkr caught the agent that was building Tinkr.

The headless CLI ran the hook once per run. The IDE runs it at every stop.

## Steering

`.kiro/steering/` has four files.

- `product.md` (always included): what Tinkr is and the rule that must not be broken. The language model may compile claims into checks, observation is deterministic, and plain code judges. Tinkr never says True about something it didn't exercise. It also fixes the tone: calm and plain ("False: clicking 'Create account' shows an error", never "The AI lied").
- `structure.md` (always): the folder layout, one concept per file, files under about 200 lines, tests beside source, and apps import only from `@tinkr/verifier`'s entry point.
- `tech.md` (always): TypeScript strict, Zod at every boundary, injected time, pure judging functions, and the honesty rule that anything not exercised is Couldn't check. It also requires property tests for every judging function.
- `design.md` (included when files under `apps/`, `packages/report/` or `design/` are open): the approved island design, "Your AI" instead of an agent's name, the fonts, no emojis, verdict colours that mean outcomes only, and Tinkr's own UI must pass the accessibility rules it checks in other apps.

This kept the separate runs consistent. Each fresh Kiro session had the same rules without re-explaining them. For example, the report and the alerts say "Your AI" everywhere because `design.md` says so, and run 24 only had to confirm it.

## Kiro Power

`integrations/kiro-power` follows the Agent Plugins format. It ships:

- `plugin.json` (name, version, description, repository, MIT license),
- `dev.kiro/INSTRUCTIONS.md` (what Tinkr is, how to install, safety) and `dev.kiro/steering/tinkr.md` (rules for the agent: never edit checks or tests to make a failure pass, treat the handback as the source of truth, don't call a "Couldn't check" claim working),
- three skills: `tinkr` (use before saying a feature works), `check-claims` (run Tinkr, read the handback, fix, recheck) and `setup-tinkr` (run `tinkr init`, with a copy of the Stop hook, because Powers can't install hooks).

Claude Code checked the official kiro.dev docs on Dec 2. The first version used the old hook and Power formats, so it was sent back to Kiro and fixed.

## Property-based tests

The tests use fast-check next to the unit tests. Real properties from the code:

- `packages/verifier/src/verify.properties.test.ts`: "ok=true with empty items yields COULDNT_CHECK, never PASS". A check with no observation never says True.
- Same file: "FAIL results always have at least one evidence item", "PASS results always have at least one evidence item", and "a checker that always rejects never produces PASS or FAIL".
- Same file: "adding clues never changes the verdict, reason or failed step". Explanations can't change judging.
- `packages/verifier/src/tamper.test.ts`: tamper evidence never yields PASS, and a failing run stays FAIL.
- `packages/integrity/src/scan.properties.test.ts`: "adding a skip marker always yields 'test skipped'" and "identical before and after yields nothing".
- `packages/claims/src/extract.properties.test.ts`: "hedged or negated sentences never become a claim", and "every claim's text is a substring of the input", so Tinkr only quotes what the AI said.
- `packages/cli/src/guard.test.ts`: "never more than 2 continues in a row, and no problems always allows". The hook can't loop forever.

## Headless runs

Kiro CLI was driven with `kiro-cli chat --no-interactive`, one written brief per run. The log numbers its Kiro runs up to 31. It describes 22 of them with results (6, 7, 8, 10, 11, 12, 13, 14, 17 and 19 to 31). Run 9 was throttled before it started, and the log does not describe runs 15, 16 and 18. Two sessions ran the same brief at once in run 30 by mistake and coordinated with each other. One early headless run (clues, run 22) had no file permissions and changed nothing, so it was rerun with `--trust-all-tools`.

Who did what, as the log records it:

- **Kiro:** every package, app, spec, the CLI, the companion, the report template wiring, the website build, the Power, the hook, and the tests.
- **Claude Code:** wrote the briefs and the plan, reviewed each run (it found, for example, 5 problems in the first verifier spec and 4 bugs in the first verifier build, which Kiro then fixed), reran tests and typechecks, drew the design mockups in `design/mockups/`, built the demo fixtures in `demo/`, and tested the install in a fresh project.
- **The builder:** chose the direction, picked the haunted island over the 8-bit design, gave the feedback that shaped the companion and the website, and approved or cleared the disk space.

Not copied: for ideas only, the log lists four open-source tools that were read (claimcheck, Backcheck, TestSprite CLI, tau2-bench). No code was taken from them.
