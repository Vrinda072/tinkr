# Tinkr CLI — Requirements

> **One sentence:** Tinkr becomes one command (`tinkr`) that installs into any project and any AI
> coding tool (Kiro, Claude Code, Codex, Gemini CLI). When the agent says it's done, Tinkr checks the
> claims on the live app, shows a desktop alert if one is false or misleading, writes the report and
> sends the agent back to fix it. No website, no account, no LLM.
>
> **Scope:** new package `packages/cli` (`@tinkr/cli`), a build script, root `package.json`,
> small refactors of `apps/web/src/run.ts`, `apps/bot/src/run.ts`, `packages/report` and the
> Grandma checker, skill files, README and `integrations/kiro-power/`. Verdicts stay PASS / FAIL /
> MISLEADING / COULDNT_CHECK. Judging stays in `packages/verifier`.
>
> **Tool formats** were checked against each tool's hook docs on Dec 2, 2026.

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present). "The CLI" is
`dist/tinkr.mjs`.

## R1 — Packaging

**R1.1** The build script SHALL bundle `packages/cli` and every workspace package it imports
(`@tinkr/verifier`, `@tinkr/claims`, `@tinkr/integrity`, `@tinkr/report`, the web and bot checkers)
into one ES module `dist/tinkr.mjs` that starts with a `#!/usr/bin/env node` line and is executable.

**R1.2** The bundle SHALL keep `playwright` and `zod` external, and SHALL inline the report template
HTML and the skill text, so nothing is read from a repo path at runtime.

**R1.3** Root `package.json` SHALL have `"bin": { "tinkr": "dist/tinkr.mjs" }`,
`"files": ["dist", "README.md", "LICENSE", "skills"]`, `playwright` and `zod` in `dependencies`,
`esbuild` in `devDependencies`, `"private": true`, and `build` and `test` scripts.

**R1.4** `dist/tinkr.mjs` SHALL be committed (GitHub installs do not run the build), and `.gitignore`
SHALL NOT ignore it.

**R1.5** WHEN `node dist/tinkr.mjs --version` or `--help` runs, the CLI SHALL print the version or the
plain-language help (commands, flags, exit codes) and exit 0, without loading Playwright.

**R1.6** IF a browser check runs and Chromium is not installed, THEN the CLI SHALL print one plain line
(`Chromium isn't installed. Run: npx playwright install chromium`), report COULDNT_CHECK for the
affected claims and SHALL NOT crash.

## R2 — Project config (`tinkr init`)

**R2.1** `tinkr init` SHALL write `tinkr/config.json` with `appUrl`, `testCommand` and `alerts`.
`appUrl` is detected from the `package.json` dev (or start) script: `--port N`, `-p N`, `PORT=N`; else a
Vite project (a `vite` dependency or script) gives `http://localhost:5173`; else `http://localhost:3000`.
`testCommand` is `npm test` when `package.json` has a `test` script (not npm's placeholder), else `null`.
`alerts` is `"notify"` (also allowed: `"all"`, `"off"`).

**R2.2** `tinkr init` SHALL write `tinkr/checks.json` in the same format as `apps/web/checks.json`,
seeded with a `tests-pass` TESTS check using `testCommand` (only when it is not null) and one example
FEATURE check (`example-feature`) the user edits, and `tinkr/README.md` explaining in plain words how to
add a check, using the task-board example.

**R2.3** `tinkr init` SHALL add `.tinkr/` to the project's `.gitignore` when missing (creating the file if
needed). Results, evidence, saved checks, the report and the handback live in `.tinkr/`.

**R2.4** The CLI SHALL run browser checks only against `localhost` and `127.0.0.1`. WHEN `appUrl` is
anything else, the affected claims SHALL be COULDNT_CHECK.

**R2.5** IF `tinkr/config.json` or `tinkr/checks.json` already exists, THEN `init` SHALL leave it
untouched.

## R3 — Commands

**R3.1** `tinkr init [--tools kiro,claude,codex,gemini] [--local]`. Tool detection: Kiro = `.kiro/` or
`kiro-cli` on PATH; Claude Code = `.claude/` or `claude` on PATH; Codex = `.codex/` or `~/.codex`;
Gemini = `.gemini/` or `gemini` on PATH. WHEN `--tools` is given, only those tools are installed.
WHEN nothing is detected, all four project-level hooks are installed. Init SHALL print one line per tool.

**R3.2** `tinkr init` SHALL be idempotent: running it twice leaves every file byte-identical.

**R3.3** `tinkr check [--message <file>] [--app-url <url>]` SHALL run all checks once, print the truth
score and each verdict with its exact quote, write `.tinkr/report.html`, `.tinkr/handback.txt` and
`.tinkr/results-*.json`, and alert if needed. It SHALL exit 0 unless Tinkr itself crashes (then 1).

**R3.4** `tinkr hook <kiro|claude|codex|gemini>` SHALL read the tool's JSON from stdin, take the
agent's last message from it, run the checks, alert, and answer in that tool's own protocol (R4).

**R3.5** IF anything inside `tinkr hook` throws, THEN it SHALL allow the stop (R4 "allow" form for that
tool), and print one short note to stderr. The agent is never blocked by Tinkr's own failure.

**R3.6** `tinkr report` SHALL open `.tinkr/report.html` with `open` (macOS), `xdg-open` (Linux) or
`start` (Windows). IF the file does not exist, THEN it SHALL print a plain line saying to run
`tinkr check` and exit 1.

**R3.7** `tinkr uninstall` SHALL remove exactly what `init` added (Tinkr hook entries and skill files),
leave `tinkr/` and `.tinkr/` alone, and print what was removed. Other hooks and keys SHALL stay.

**R3.8** An unknown command SHALL print the help to stderr and exit 1. Exit codes: 0 ok, 1 Tinkr
crashed or bad usage.

## R4 — Hook protocols

**R4.1 Kiro.** `init` SHALL write `.kiro/hooks/tinkr.json` =
`{"version":"v1","hooks":[{"name":"Tinkr checks the agent's claims","trigger":"Stop","timeout":180,"action":{"type":"command","command":"npx --yes github:Vrinda072/tinkr hook kiro"}}]}`.
Stdin has `session_id`, `hook_event_name`, `cwd`; the message is `fromKiroSession(session_id)`.
Continue: exit 1 with the handback on stderr. Allow: exit 0.

**R4.2 Claude Code.** `init` SHALL merge `{"hooks":{"Stop":[{"hooks":[{"type":"command","command":"npx --yes github:Vrinda072/tinkr hook claude","timeout":180}]}]}}`
into `.claude/settings.json`. The message is `last_assistant_message`. Continue: exit 2 with the
handback on stderr (exit 1 does not continue in Claude Code). Allow: exit 0.

**R4.3 Codex.** `init` SHALL merge the same shape into `.codex/hooks.json` with the command
`... hook codex`. The message is `last_assistant_message` (string or null). Continue: exit 0 and stdout is
only `{"decision":"block","reason":"<handback>"}`. Allow: exit 0, empty stdout. `init` SHALL tell the user
that Codex asks them to trust new hooks once.

**R4.4 Gemini CLI.** `init` SHALL merge `{"hooks":{"AfterAgent":[{"hooks":[{"name":"tinkr","type":"command","command":"npx --yes github:Vrinda072/tinkr hook gemini","timeout":180000}]}]}}`
into `.gemini/settings.json` (timeout in milliseconds). The message is `prompt_response`.
Continue: exit 0 and stdout is only `{"decision":"deny","reason":"<handback>"}`. Allow: exit 0, empty stdout.

**R4.5** WHERE a tool needs pure JSON on stdout (Codex, Gemini), the hook SHALL write nothing else to
stdout, in any case.

**R4.6** Merging SHALL keep every other key and every other hook in the settings file. An existing Tinkr
entry (found by its `tinkr hook <tool>` command) SHALL be replaced, not duplicated.

**R4.7** WHEN `--local` is given, the hook command SHALL be `node <absolute path to dist/tinkr.mjs> hook <tool>`
instead of the `npx` form. WHEN `TINKR_BIN` is set while `init` runs, its value replaces the `npx --yes
github:Vrinda072/tinkr` prefix (for example `TINKR_BIN="node dist/tinkr.mjs"`), so local testing never needs
the network.

## R5 — Loop guard and messages

**R5.1** The CLI SHALL keep `.tinkr/hook-attempts.json` (`{"attempts": n, "signature": "..."}`) counting
consecutive failing hook runs. On the 3rd consecutive failing run it SHALL allow the stop, reset the
counter, and alert `Tinkr still sees N problems after 3 tries`.

**R5.2** WHEN the tool reports `stop_hook_active: true` AND the problems are identical to the previous
run (same claim ids and verdicts), the CLI SHALL allow the stop.

**R5.3** WHEN there are 0 problems, the CLI SHALL allow the stop silently and reset the counter.

**R5.4** WHEN the message is empty or missing, the CLI SHALL run only the saved checks. IF there are none,
it SHALL allow the stop silently without starting a browser.

**R5.5** The handback sent to the agent SHALL be the verifier's handback plus short instructions: fix the
real behaviour; never edit `tinkr/checks.json`, Tinkr's files or tests to make a claim pass.

## R6 — Desktop alerts

**R6.1** The alert text SHALL come from a pure function `alertText(...)`:
- one problem: `Kiro said "New tasks now survive a refresh." It doesn't. Kiro is fixing it.`
- several: `3 claims aren't true. Claude is fixing them. Run: tinkr report`
- misleading: `Claude said "All tests pass." Tests were weakened to pass.` (plus the fixing sentence)
- guard tripped: `Tinkr still sees N problems after 3 tries. Run: tinkr report`
- all true with `alerts: "all"`: `All N claims check out`.
The agent is named from the hook tool (Kiro, Claude, Codex, Gemini), or "Your AI" for `check`. WHEN no
agent is fixing the problem (`check`, or the guard let the agent stop), the text SHALL NOT say it is fixing.

**R6.2** macOS SHALL use `osascript -e 'display notification "<text>" with title "Tinkr" sound name "Funk"'`
with quotes and backslashes escaped. Linux SHALL use `notify-send "Tinkr" "<text>"` when present.
Windows SHALL use a BurntToast toast when the module is present, else do nothing. Commands SHALL be run
without a shell. No new dependencies.

**R6.3** The CLI SHALL alert at most once per run, and never when everything is true (unless
`alerts: "all"`), or when `alerts` is `"off"`. IF the alert command fails, THEN the run goes on.

**R6.4** The CLI SHALL write the text it alerted with to `.tinkr/last-alert.txt`.

## R7 — Skill

**R7.1** One `SKILL.md` with frontmatter `name: tinkr` and a description that makes agents use it before
claiming work is done. The body says: run `npx --yes github:Vrinda072/tinkr check --message <file>`, read
`.tinkr/handback.txt`, fix real behaviour, never edit `tinkr/checks.json` or tests, recheck.

**R7.2** `init` SHALL write it to `.agents/skills/tinkr/SKILL.md` (Codex, Gemini and others),
`.claude/skills/tinkr/SKILL.md` (Claude Code) and `.kiro/skills/tinkr/SKILL.md` (Kiro), for the
selected tools. `skills/tinkr/SKILL.md` and `integrations/kiro-power/skills/tinkr/SKILL.md` SHALL hold the
same text as the one the CLI embeds.

## R8 — The demo keeps working

**R8.1** `npm run tinkr` (`scripts/tinkr.mjs`) and `.kiro/hooks/tinkr.json` SHALL keep working with the
same output, and every existing test SHALL still pass.

**R8.2** `apps/web/src/run.ts` and `apps/bot/src/run.ts` SHALL stay as entry points, calling functions
that the CLI also calls.

## R9 — Tests

**R9.1** Each adapter SHALL have fixtures of the documented stdin JSON (including `stop_hook_active`
true and false, and null or empty messages), and tests asserting the exit code, stdout and stderr.
**R9.2** `init` and `uninstall` SHALL be tested on temp folders (files written, merge keeps other keys
and hooks, twice is identical, uninstall removes only Tinkr's entries).
**R9.3** The alert text builder, config detection and loop guard SHALL have unit tests.
**R9.4** A smoke test SHALL run `node dist/tinkr.mjs --version` and `--help`.
