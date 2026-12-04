# Devpost submission: Tinkr

## Project name
Tinkr

## Elevator pitch (tagline)
Your AI says it's done. Tinkr checks: a tiny haunted island whose crew tries every claim on your real, running app.

## Category
Skeleton Crew

## Links
- GitHub: https://github.com/Vrinda072/tinkr
- Website / try it: https://vrinda072.github.io/tinkr/
- Demo video: https://youtu.be/uT4B57ehqVc

## Built with
typescript, node.js, playwright, three.js, zod, fast-check, kiro, kiro-cli, remotion, elevenlabs

## About the project

## Inspiration
When you build with an AI coding tool, it often says "Done! Everything works" when it doesn't. If you can't read the code, you only find out when you open the app, or when your users do. Then you have to describe a bug you don't understand, and you go round in circles. I wanted something that checks the AI's words against reality, every single time, without me having to.

## What it does
Every time your AI coding agent (Kiro, Claude Code, Codex or Gemini CLI) finishes a turn, Tinkr's Stop hook reads what it said, picks out the claims ("Expenses now stay after a refresh", "All tests pass"), and sends each one to a crew member who tries it on your real, running app:

- Grandma uses your app like someone trying it for the first time, in a real browser.
- Listener uses it with only the keyboard.
- Night Owl runs your tests.
- Trickster spots tests that were skipped, weakened or deleted to make them pass (Misleading).
- Thief checks what an AI assistant really did, against its own tool-call log.

Each claim gets one answer: True (only if Tinkr actually saw it work), False, Misleading, or Couldn't check (said plainly, never guessed). When something is wrong, the proof (the step that failed, the error, a screenshot) goes straight back to your AI so it fixes the real bug, and Tinkr checks again. Everything happens on a tiny haunted island in the corner of your screen, and in a report where false claims are tombstones, true ones are signposts, and what couldn't be checked sits in the fog.

In the demo, a real run on a budget app: the AI says the expense tracker is done. Grandma adds $62.75 of groceries and "Left this month" comes out wrong (the cents are dropped). Night Owl's tests agree: one fails. Listener adds an expense with only the keyboard, and that works. Truth score: 60%.

No AI judges AI: claims are read with plain rules, checks run on your machine, and plain code gives the verdict. Tinkr never presses risky buttons like Delete, Pay or Send.

## Skeleton Crew: one template, two apps
`packages/verifier` is the skeleton: claim, checker, observation, verdict, evidence, and `verify()`. Two separate apps are built on it:
- `apps/web`: checks AI coding agents' claims on a live web app in a real browser.
- `apps/bot`: checks AI assistants' claims ("I moved your reminder to Friday") against the assistant's own tool-call log. Said Friday, saved Thursday: False.
A new kind of check is a new checker in an app; the verifier never changes.

## How we built it
Kiro CLI wrote Tinkr's product code headless, one written brief at a time, from specs it wrote first. Claude Code planned and reviewed the runs, drew the design mockups and built the demo fixtures; I chose the direction and the design. Tinkr's own Stop hook ran on Kiro while Kiro was building Tinkr. Stack: TypeScript, Node, Playwright for browser checks, Three.js for the island, Zod at every boundary, fast-check for property tests. The demo video is a Remotion project that films the real island, app and report frame by frame; the music and sound effects are generated in code, and the narration uses ElevenLabs.

## How Kiro was used
- Spec-driven development: `.kiro/specs/` has 18 specs, each with EARS requirements, a design and a task list. Kiro implemented them task by task, with tests that name the requirement. Example: test-integrity R1.1 (a run that passes with tampered tests is Misleading) traces to one rule in `judge.ts` and a property test in `tamper.test.ts`. Compared with vibe coding, every run started from a written contract, and bugs found in review became new requirements plus regression tests.
- Agent hooks: `.kiro/hooks/tinkr.json` runs Tinkr on Stop. When Kiro says it's done, the hook checks each claim; with problems it hands the evidence back and Kiro takes another turn to fix the app. It is capped so it can never loop forever. In run 17, Kiro was only asked to edit a README; when it said "Done", the hook found the planted bugs in both demo apps, and Kiro fixed them by itself.
- Tinkr caught Kiro: in run 28, Tinkr's hook running in this repo reported "Tests passed, but this turn 2 tests were deleted" while Kiro was building Tinkr. Kiro restored them.
- Steering: four files in `.kiro/steering/` (product, structure, tech, design) kept 36 separate headless runs consistent: the honesty rule (never True for what wasn't observed), strict TypeScript and Zod, property tests for every judging function, and the UI voice ("Your AI", calm and plain).
- Property-based testing: fast-check properties such as "a check with no observation never says True", "tamper evidence never yields PASS", "every quoted claim is a substring of what the AI said", and "the hook never continues more than twice in a row".
- Kiro Power: `integrations/kiro-power` ships instructions, steering and three skills (tinkr, check-claims, setup-tinkr) so any Kiro user gets Tinkr's rules.
- Kiro CLI headless: `kiro-cli chat --no-interactive`, one brief per run, with every run logged in PROJECT_PLAN.md and summarised in KIRO.md.

## Challenges we ran into
Making "True" mean something: Tinkr only says True when it actually did the thing and saw the result, and everything else is "Couldn't check", said plainly. Reading claims without an LLM meant careful sentence filters (questions, plans, hedges and advice are skipped). Stopping the hook from looping. And catching tests that were bent to pass, not just tests that fail.

## Accomplishments that we're proud of
Tinkr caught the AI that was building it. And the night before the deadline, filming the demo surfaced a real bug in Tinkr's own report; Kiro fixed it with a test.

## What we learned
An AI's "done" is a claim, not a fact, and the fix is cheap: try it, show the proof, hand it back. Specs and steering made a fleet of separate AI runs behave like one careful team.

## What's next for Tinkr
More checkers (forms, emails, payments in test mode), a check library that grows from claims people actually see, and the companion island for more AI tools.
