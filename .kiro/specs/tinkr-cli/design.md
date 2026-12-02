# Tinkr CLI — Design

```
npx github:Vrinda072/tinkr init            tinkr hook <tool>  (called by the tool's hook)
        │                                        │ stdin JSON
        ▼                                        ▼
  detect tools ─▶ write config, checks,     adapter.parse ─▶ { message, stopHookActive, cwd }
  hooks, skill                                   │
                                                 ▼
                                     engine.runChecks(message)
                                       ├ web: apps/web runWebCheck  (Grandma + Inspector)
                                       ├ bot: apps/bot runBotCheck  (only if bot state exists)
                                       ├ report ─▶ .tinkr/report.html   handback ─▶ .tinkr/handback.txt
                                       └ problems[]
                                                 │
                              guard.decide(problems, attempts, stopHookActive)
                                       │
                         alert (once) ◀┤├▶ adapter.respond ─▶ exit code + stdout/stderr
```

## Packages and files

```
packages/cli/src/
  bin.ts            entry: argv -> commands, top-level crash handler
  args.ts           tiny argv parser (no dependency)
  help.ts           plain-language help text and exit codes
  config.ts         Config schema (zod), detectAppUrl, detectTestCommand, load/save
  seed.ts           seeded tinkr/checks.json and tinkr/README.md text
  tools.ts          per-tool definitions: detect, hook file, merge/remove (pure on JSON), skill dir
  init.ts           runInit({ cwd, home, tools, local, which }) -> lines
  uninstall.ts      runUninstall(...)
  adapters.ts       parseInput + respond per tool (pure)
  guard.ts          loop guard: decide(...) (pure)
  alert-text.ts     alertText(...) (pure)
  alert.ts          sendAlert(text, platform, spawn) (OS commands, no shell)
  engine.ts         runChecks({ cwd, config, message, agent }) -> RunSummary
  hook.ts           runHook(tool, stdin, deps) -> { exitCode, stdout, stderr }
  check.ts          runCheck(...) for `tinkr check`
  report-cmd.ts     open the report in the browser
  embedded.ts       SKILL text (read from skills/tinkr/SKILL.md in dev; inlined by the build)
```

Apps stay thin: `apps/web/src/run.ts` and `apps/bot/src/run.ts` parse their own inputs and call
`runWebCheck(opts)` / `runBotCheck(opts)` (new files `check.ts`), which return the printed lines, the
results, the claims and the handback. The CLI calls the same functions with its own library, message and
output. Playwright is imported lazily inside Grandma (`await import("playwright")`), so `--help` never
loads it. If Chromium is missing, Grandma throws `ChromiumMissingError` (message: "Chromium isn't
installed. Run: npx playwright install chromium"); the verifier turns it into COULDNT_CHECK, and the
engine prints the line once.

## Build

`scripts/build.mjs` runs esbuild: entry `packages/cli/src/bin.ts`, `platform: node`, `format: esm`,
`target: node20`, `external: ["playwright", "zod"]`, banner `#!/usr/bin/env node` plus a `createRequire`
shim, then chmod 755. Two small plugins inline files:
- `packages/report/src/template.ts` (reads `template.html` in dev) -> a string literal.
- `packages/cli/src/embedded.ts` (reads `skills/tinkr/SKILL.md` in dev) -> a string literal.
The bot library `apps/bot/checks.json` is imported as JSON, so esbuild inlines it.

## Config and detection

`appUrl`: look at `scripts.dev`, then `scripts.start`; match `--port[= ]N`, `-p N`, `PORT=N`. Else `vite`
in dependencies, devDependencies or a script: 5173. Else 3000. `testCommand`: `"npm test"` if
`scripts.test` exists and is not npm's `no test specified` placeholder, else `null`.
`--app-url` overrides config for one run. The URL is passed to Grandma through `TINKR_WEB_URL`.

## Hook files (pure merge on parsed JSON)

Each tool has `install(json, command)` and `remove(json)`. A Tinkr entry is any hook whose `command`
matches `/tinkr(\.mjs)? hook (kiro|claude|codex|gemini)\b/`. `install` first removes Tinkr entries, then
appends ours, so it is idempotent and replaces an old command (npx -> local). `remove` deletes only
Tinkr entries and drops groups, arrays and objects that become empty because of it (a file `init`
created and nothing else uses is deleted). Output JSON is `JSON.stringify(x, null, 2) + "\n"`.

## Adapters

| Tool | Message | stopHookActive | Continue | Allow |
|---|---|---|---|---|
| kiro | `fromKiroSession(session_id)` | false (not sent) | exit 1, stderr = handback | exit 0 |
| claude | `last_assistant_message` | `stop_hook_active` | exit 2, stderr = handback | exit 0 |
| codex | `last_assistant_message` (string/null) | `stop_hook_active` | exit 0, stdout `{"decision":"block","reason"}` | exit 0, empty stdout |
| gemini | `prompt_response` | `stop_hook_active` | exit 0, stdout `{"decision":"deny","reason"}` | exit 0, empty stdout |

`respond(tool, decision)` returns `{ exitCode, stdout, stderr }`. For JSON tools stderr stays empty on
continue; on allow-with-problems a one-line note goes to stderr (never stdout).

## Loop guard

`decide({ problems, attempts, signature, lastSignature, stopHookActive })`:
1. 0 problems -> allow, silent, attempts 0.
2. attempts + 1 >= 3 -> allow, alert "still sees", attempts 0.
3. stopHookActive and signature === lastSignature -> allow, alert "still sees", attempts 0.
4. else continue, attempts + 1, store the signature.
`signature` = sorted `claimId:verdict` of FAIL and MISLEADING results, joined by `|`.

## Alerts

`alertText({ agent, problems, quotes, misleading, fixing, mode, total, guard })` is pure. `sendAlert` builds the
OS command (`alertCommand(platform, text, which)`, also pure and tested) and spawns it with `execFile`
(no shell). Windows passes the text in an environment variable so it is never parsed as script.

## Messages

`check`: `--message <file>` through `fromTranscript`; otherwise no message (saved checks only).
Hook: from the adapter. All run in `cwd` from the stdin JSON when it is an existing directory.

## Decisions

- Alerts mode `"all"` is accepted besides `"notify"` and `"off"` (R6.1 needs it).
- `check` says "Your AI said ... It doesn't." and does not claim anyone is fixing it.
- The bot check runs only when `.tinkr/bot-state/reminders.json` exists, as in `scripts/tinkr.mjs`.
- `scripts/tinkr.mjs` stays as it is (the demo, output unchanged); it and the CLI share the app functions.
