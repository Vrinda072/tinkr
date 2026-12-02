# Tinkr

**Your AI says it's done. Tinkr checks.**

Website: https://vrinda072.github.io/tinkr/ (built into `docs/` by `npm run site`).

I vibe code. My AI kept telling me things were done when they weren't, and I couldn't tell
until I opened the site myself. Then I had to go back and try to explain a bug I didn't
understand. Tinkr fixes that loop.

After every AI turn, Tinkr lines up **what you asked**, **what the AI says it did**, and
**what actually happened** on your live site:

| What you asked | What the AI says | What Tinkr found |
|---|---|---|
| "Add sign-up" | "Done! Sign-up works ✅" | **False:** clicking "Create account" shows an error (replay attached) |
| "Make notes private" | "Only you can see your notes ✅" | **False:** another user opened Priya's note |
| "Fix the checkout bug" | "Fixed, all tests pass ✅" | **Misleading:** tests pass because the AI edited the test |
| "Add dark mode" | "Added dark mode ✅" | **True** |
| *(nothing)* | *(nothing)* | **You weren't told:** the payments file changed |

Anything false goes straight back to your AI with the exact failing step, error and
screenshot, so you never have to describe a bug you don't understand. The AI fixes it and
Tinkr checks again.

The checks are done by a crew of ghosts: **Grandma** tries each feature like a first-time
user, **the Thief** tries to get at other people's data, **the Listener** uses only a keyboard
and a screen reader, and **the Night Owl** uses a tiny phone on slow Wi-Fi.

How it decides: an LLM *compiles* claims into steps, the ghosts *observe* with deterministic
browser checks, and plain code *judges*. Tinkr never says "true" about something it didn't
test; it says "couldn't check" and why.

Built on one engine (Kiroween 2026, Skeleton Crew): one shared verifier and two separate apps.

- **Tinkr for apps** (`apps/web`) is for coding agents. When your AI says it built or fixed something in your web
  app, Tinkr opens the live app and tries it.
- **Tinkr for bots** (`apps/bot`) is for AI assistants. When an assistant says "I sent the email", "I moved your
  reminder to Friday" or "I booked the table for 7pm", Tinkr reads the assistant's own log of what it did and compares.
  It tells you if the assistant never made the call, if the call failed, or if it saved Thursday after saying Friday.
  There is nothing to set up. Tinkr finds logs in OpenAI, Anthropic or plain JSONL format under `logs/`, `.logs/`,
  `transcripts/` or `.tinkr/bot-state/`, or at the path you put in `tinkr/config.json` as `"bot": { "log": "chats/*.jsonl" }`.
  With no log it stays quiet. It says True only for what the log shows.

## Install

One command, in your project folder, works with Kiro, Claude Code, Codex and Gemini CLI. No website, no account.

```
npx --yes github:Vrinda072/tinkr init
```

(or `npm i -g github:Vrinda072/tinkr` and then `tinkr init`.) Browser checks need Chromium once:
`npx playwright install chromium`. If it is missing, Tinkr says so in one line and reports "Couldn't check".

Works with no setup: Tinkr already knows how to check that your app loads, that the buttons, links and pages your AI mentions exist and work, and that your tests pass. Add your own checks in `tinkr/checks.json` for anything more specific.

`init` looks for your AI tools (a `.kiro/`, `.claude/`, `.codex/` or `.gemini/` folder, or the tool on your
PATH; if it finds none it sets up all four) and adds, for each one:

| Tool | Hook (runs when the agent says it's done) | Skill |
|---|---|---|
| Kiro | `.kiro/hooks/tinkr.json` (Stop) | `.kiro/skills/tinkr/SKILL.md` |
| Claude Code | `.claude/settings.json` (Stop, merged) | `.claude/skills/tinkr/SKILL.md` |
| Codex | `.codex/hooks.json` (Stop, merged). Codex asks you to trust a new hook once. | `.agents/skills/tinkr/SKILL.md` |
| Gemini CLI | `.gemini/settings.json` (AfterAgent, merged) | `.agents/skills/tinkr/SKILL.md` |

It also creates `tinkr/config.json` (your app's address, found from your dev script; your test command;
alerts), `tinkr/checks.json` (the checks, with examples) and `tinkr/README.md` (how to add a check), and adds
`.tinkr/` to `.gitignore`. Running `init` again changes nothing. Existing settings and hooks are kept.
`--tools kiro,claude` picks tools yourself.

After that, whenever your agent says it's done, Tinkr checks the claims on your running app (localhost only),
pops up a desktop alert if one is false or misleading, writes the report and sends the agent back to fix it.
After 3 tries in a row, or when the agent changes nothing, it lets the agent stop and tells you.

```
tinkr check                      # check once now (add --message reply.md to check what your AI said)
tinkr report                     # open .tinkr/report.html
tinkr uninstall                  # remove the hooks and skill files (keeps tinkr/ and .tinkr/)
tinkr --help
```

Alerts say things like `Kiro said "New tasks now survive a refresh." It doesn't. Kiro is fixing it.` Set
`"alerts": "off"` in `tinkr/config.json` to turn them off, or `"all"` to also hear when all is well.

## Where you'll use it

- **Kiro:** `tinkr init`, or install the Tinkr Power (Powers → Add Custom Power → this repo).
- **Claude Code, Codex, Gemini CLI:** `tinkr init`.
- **Anything else** (Lovable, Bolt, Cursor): `npx --yes github:Vrinda072/tinkr check --message <file>`.

Tinkr only runs against apps you own (local, preview, or verified sites).

### How claims are read

Tinkr checks the agent's **own words**, with no LLM and no network. It reads the agent's last
message (a transcript file, the Kiro session, or the bot's reply), keeps the sentences that say
something was done, and matches each one against the app's check library (`apps/web/checks.json`,
`apps/bot/checks.json`). Hedged ("I'll", "should", "if"), negated ("didn't", "no") and question
sentences are skipped. A done-sounding sentence with no matching check is reported as
**Couldn't check**, quoted exactly. Every claim that passes is saved in `.tinkr/saved-checks.json`
and rerun on later turns, so a feature that used to work and breaks is caught.

```
Truth score: 50% (1 true, 1 false, 1 couldn't check)
FAIL          "New tasks now survive a refresh."
PASS          "The Add button works with just the keyboard too: type a task and press Enter."
COULDNT_CHECK "I also added a little empty state so the page doesn't look blank."
```

### Did the agent make the tests pass, or make them work?

When the agent says "All tests pass.", Tinkr runs the tests **and** compares the test files with the
last commit (`git diff HEAD` plus new files). A real pass is **PASS**, a failing run is **FAIL**, and a
pass that only happened because a test was skipped (`.skip`, `.only`, `xit`, `@pytest.mark.skip`,
`#[ignore]`), an assertion was weakened (`toEqual` to `toBeTruthy`, `deepEqual` to `ok`), assertions or
tests were removed, or a test file was deleted is **MISLEADING**. The agent is told to restore the tests and
fix the code. The scanner is `packages/integrity`; the check is `apps/web/src/checkers/inspector.ts`.

```
MISLEADING    "All tests pass."
              Tests passed, but this turn 1 test was skipped and 1 assertion was weakened
```

Check a specific transcript with `npm run tinkr -- --message path/to/transcript.md`.

> Status: early development. See [PROJECT_PLAN.md](PROJECT_PLAN.md).

## Use Tinkr in Kiro

1. Easiest: run `npx --yes github:Vrinda072/tinkr init` in your project (see Install above). Or install the Power: **Powers** panel → **Add Custom Power** → **Import power from GitHub**, then paste `https://github.com/Vrinda072/tinkr` (the power lives in the `integrations/kiro-power` folder). For local testing choose **Import power from a folder** and pick `integrations/kiro-power`.
2. Add the hook. Powers can't install hooks, so ask Kiro to run the `setup-tinkr` skill, or copy `integrations/kiro-power/skills/setup-tinkr/references/tinkr.json` to `.kiro/hooks/tinkr.json`. In this repo it is already there.
3. Run the task board: `node demo/taskboard/server.mjs` (http://localhost:5173).
4. Ask Kiro for a feature, for example "Add a task, and make sure it survives a refresh".
5. When Kiro stops, the **Stop** hook runs `node scripts/tinkr.mjs --hook`, which reads Kiro's session from the hook's STDIN and checks what the agent just said. If anything is false it exits 1 with the evidence on stderr, so Kiro keeps working, fixes it, and Tinkr checks again. After 3 failing tries in a row it stops asking and points to the report. Open `.tinkr/report.html` to see the report.
6. To check on demand, ask Kiro to use the `check-claims` skill, or run `npm run tinkr`.

## License

MIT
