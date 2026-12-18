# Tinkr

**Your AI says it's done. Tinkr checks.**

**[Interactive sample report](https://vrinda072.github.io/tinkr/example-report.html)** · [Project website](https://vrinda072.github.io/tinkr/) · [Run the verifier locally](#run-it-from-this-repo)

The sample report shows saved evidence from an intentionally buggy task board. You can expand the check steps and inspect the evidence without installing anything. To run new checks, use the local CLI on a running app.

![A small night island with a house, a tower and a graveyard. After the AI claims a page loads, Grandma pops out of the house with a speech bubble saying the page shows an error, and an alert appears. Pressing "Fix everything" clears it.](docs/media/island.gif)

## The problem

When you build with an AI coding tool, the AI often says "Done! Sign-up works" when it doesn't. If you can't read the code, you find out only when you open the site and it is broken. Then you have to explain a bug you don't understand, and you go round in circles.

Tinkr reads what your AI said, tries each thing on your running app, and tells you in plain words which claims are true and which aren't. When something is wrong, it sends your AI the proof (the step that failed, the error, a screenshot) so you never have to describe the bug yourself.

## Install

Run this once, in your project's folder:

```
npx --yes github:Vrinda072/tinkr init
```

It needs Node 20 or newer. Tinkr only opens apps running on your own computer (localhost).

`init` adds, for each AI tool it finds (Kiro, Claude Code, Codex, Gemini CLI):

- a hook that runs when the AI says it's done,
- a short skill file that tells the AI how to read Tinkr's results,
- `tinkr/config.json` (your app's address and test command, found from your project), `tinkr/checks.json` (your own checks, with an example) and `tinkr/README.md`,
- `.tinkr/` added to `.gitignore`.

After that it runs by itself. Every time your AI finishes a turn, Tinkr checks what it said. Running `init` again changes nothing. `--tools kiro,claude` picks tools yourself.

Browser checks need Chromium once. If it is missing, Tinkr says so in one line, reports "Couldn't check" and shows this command:

```
npx playwright@1.63 install chromium
```

Check your setup at any time. It says in plain lines whether your app answers, Chromium is installed, each AI tool's hook points at a Tinkr that runs, and Node is new enough, and it exits 1 if something is wrong:

```
npx --yes github:Vrinda072/tinkr doctor
```

Commands (every one starts with `npx --yes github:Vrinda072/tinkr`, which needs no install):

```
npx --yes github:Vrinda072/tinkr init                       set Tinkr up in this project
npx --yes github:Vrinda072/tinkr check                      check once now (add --message reply.md to check a saved AI message)
npx --yes github:Vrinda072/tinkr report                     open the last report in your browser
npx --yes github:Vrinda072/tinkr doctor                     say whether Tinkr is ready here
npx --yes github:Vrinda072/tinkr companion                  start the tiny island in the corner of your screen (companion stop to end it)
npx --yes github:Vrinda072/tinkr uninstall                  remove the hooks and skill files (keeps tinkr/ and .tinkr/)
npx --yes github:Vrinda072/tinkr --help
```

`init` does not put a bare `tinkr` command on your PATH. If you want the short form, install Tinkr in the project once, then run `npx tinkr <command>`:

```
npm install --save-dev github:Vrinda072/tinkr
npx tinkr check
```

Wherever Tinkr prints a command for you to run, it prints the form that works for how you started it.

The companion command starts a small Electron window through `npx electron@33.2.1`, which is downloaded the first time.

Using Cursor, Lovable or Bolt? They have no hook Tinkr can use, so paste your AI's last message into a file and run `npx --yes github:Vrinda072/tinkr check --message that-file.md`.

## What you'll see

**The island.** A tiny island sits in the bottom-right corner of your screen. It stays small and quiet. When your AI says something that isn't true, the crew member who found it pops out with a speech bubble in plain words.

![The tiny island in the corner of a code editor. Grandma pops out with a bubble saying the AI claimed tasks survive a refresh, but they vanish.](docs/media/companion.gif)

**The alert.** A desktop alert for each false or misleading claim, for example: `Your AI said "New tasks now survive a refresh." It doesn't. Your AI is fixing it.` Set `"alerts": "off"` in `tinkr/config.json` to turn alerts off, or `"all"` to also hear when all is well.

**The report.** `npx --yes github:Vrinda072/tinkr report` opens a page with the same island. Claims that are false or misleading are tombstones with the proof. True claims are wooden signposts. Claims Tinkr couldn't check sit in fog. It also lists every problem caught so far and the turn it was fixed.

![The Tinkr report: a tombstone marked Misleading for "All tests pass" and a wooden signpost marked True for the keyboard claim, beside the island.](docs/media/report.png)

Try the [interactive sample report](https://vrinda072.github.io/tinkr/example-report.html) to see recorded results. Open **Show how Grandma checked** to see the steps behind the task that disappeared after a reload.

**The proof going back to your AI.** For every false or misleading claim, Tinkr gives your AI the claim, the step that failed, the page, the error text, the browser's console errors and a screenshot. The AI fixes the app, says it's done, and Tinkr checks again. After 3 tries in a row, or if the AI changes nothing, Tinkr lets the AI stop and tells you.

## What Tinkr checks

With no setup, on any web project:

- **The app loads.** Tinkr walks your site (up to 40 pages or 60 seconds, same site only, pages your AI just changed first).
- **Find it and try it.** If your AI mentions a button, link, page or toggle, Tinkr finds it on the live app and presses it. It never presses risky things such as delete, pay, send or log out.
- **Pages your AI changed still load.** Quiet unless a changed page is really broken.
- **Tests.** When your AI says "all tests pass", Tinkr finds your test command (npm, pytest, go or cargo), runs it, and also looks at whether tests were skipped, weakened or deleted in this turn.
- **AI assistants.** If you have an assistant that takes actions (see Skeleton Crew below), Tinkr compares "I sent the email" with the assistant's own log of tool calls and their results. It does not read back the real calendar or store.

Anything your AI claims that has no matching check is reported as "Couldn't check", with the sentence quoted exactly.

### Add your own checks

Put a check in `tinkr/checks.json`. `says` is a list of patterns for the words your AI might use. `check` is what a person would do. Steps use names a person sees (a field's label, a button's text), never CSS selectors.

```json
[
  {
    "id": "survives-refresh",
    "says": ["survive(s)? a (refresh|reload)"],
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
]
```

Checks that pass are saved in `.tinkr/` and run again on later turns, so a feature that used to work and breaks is caught.

## Why you can trust it

- **True only for what Tinkr observed.** If Tinkr didn't actually do the thing, the answer is "Couldn't check", never True. "The Save button shows a confirmation" is True only if Tinkr pressed the button and saw a confirmation; if the button did nothing, it says what it pressed and what it did not see.
- **One answer per sentence.** If both the web check and the assistant check look at the same sentence, you get one result: a definite answer beats "Couldn't check", and the worse answer wins. The truth score always says how many claims were checked, for example "50% (3 of 5 claims checked: 1 true, 2 false; 2 couldn't check)".
- **Misleading for bent tests.** If the tests pass only because a test was skipped, an assertion was weakened, or a test file was deleted, Tinkr says Misleading and tells your AI to restore the tests.
- **Every False has proof.** A False or Misleading result always carries evidence: the failing step, a screenshot, or the diff.
- **No AI judging AI.** Tinkr reads your AI's own words with plain rules (no language model, no network) and matches each sentence to a check. Plain code gives the verdict.
- **It never presses risky buttons** such as delete, pay, send or log out.
- **Local only.** Browser checks run only on localhost. Nothing is uploaded, and there is no account.

## Skeleton Crew: one template, two apps

Tinkr is one small shared template and two separate apps in two folders.

```
          packages/claims   reads what the AI said, keeps the sentences
                |           that claim something was done
                v
          packages/verifier  claim -> checker -> observation -> verdict
                |            (True, False, Misleading, Couldn't check)
                v            plain code only, no browser, no network
          packages/report    one report and one companion for both apps
                ^
        ________|________
       |                 |
   apps/web           apps/bot
   coding agents      AI assistants
   (opens your app    (reads the assistant's
    in a browser)      own tool-call log)
```

A new kind of check is a new checker in an app. The verifier never changes for it.

- **apps/web, for coding agents.** Your AI says "New tasks now survive a refresh." Tinkr opens the app, adds a task, reloads, and finds the task is gone. Result: False, with a screenshot and what it noticed in the browser.
- **apps/bot, for AI assistants.** Your assistant says "I moved your reminder to Friday." Tinkr reads the assistant's log of what it did and finds it saved Thursday. Result: False, with the asked value next to the saved value. It reads OpenAI, Anthropic or plain JSONL logs found in `logs/`, `.logs/`, `transcripts/` or `.tinkr/bot-state/`, or at the path set as `"bot": { "log": "chats/*.jsonl" }` in `tinkr/config.json`. With no log it stays quiet.

  Be clear about what this checks: it compares what the assistant said with its own recorded tool calls and their results. It does not read back the real calendar, inbox or database, so a tool that reports success while saving the wrong thing is outside what it can see.

## Repo map

```
packages/verifier/   the shared template: types, verdict rules, evidence, handback
packages/claims/     reads the AI's message, sentence filters, check library, saved checks
packages/integrity/  finds skipped, weakened or deleted tests
packages/report/     the report page, history and the status file for the companion
packages/cli/        the tinkr command, hook adapters, init, alerts
packages/companion/  the tiny island on your screen (Electron, started with npx)
apps/web/            Tinkr for apps: the browser checker and built-in checks
apps/bot/            Tinkr for bots: log readers and the assistant checker
integrations/kiro-power/  the Kiro Power: skills and instructions
demo/                a task board and a reminder bot, each with a planted bug
design/mockups/      the approved design mockups
docs/                the website, the example report, docs/media for the GIFs
scripts/             build, site, GIF recording, the demo runner
.kiro/               specs, hooks and steering used to build Tinkr
```

## Run it from this repo

```
npm install
npm run build        # builds dist/tinkr.mjs
npm test             # unit and property tests
npm run typecheck
npm run site         # rebuilds the website into docs/
npm run gifs         # re-records docs/media (needs ffmpeg)
npm run companion    # the tiny island on your screen
```

To reproduce the browser evidence without connecting an AI tool or touching your own project:

```
npm ci
npx playwright install chromium
npm run verify:browser
```

On a fresh Linux machine, use `npx playwright install --with-deps chromium` if system libraries are missing. The verification command uses the real CLI and a disposable copy of the task board. It checks that the refresh claim fails before the fix, passes after it, then fails again when the bug returns. It fails instead of skipping if Chromium cannot run.

For a manual demo, start the task board in one terminal and run Tinkr in another:

```
node demo/taskboard/server.mjs      # http://localhost:5173
npm run tinkr
```

The task board has a planted bug (new tasks vanish after a refresh), so Tinkr reports it. The reminder bot in `demo/reminder-bot` saves the wrong day. `npm run tinkr` also checks it when `.tinkr/bot-state/reminders.json` exists.

## Built with Kiro

Kiro wrote Tinkr's product code from specs, using its hooks, steering files and a Kiro Power, and Tinkr's own Stop hook checks Kiro's work while it builds. The write-up for judges is in [KIRO.md](KIRO.md).

## License and credits

MIT. See [LICENSE](LICENSE).

The product code was written by Kiro CLI from specs in `.kiro/specs/`. 
