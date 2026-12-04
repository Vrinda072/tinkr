# Tinkr — Project Plan

> Your AI says it's done. Tinkr checks.
> Kiroween 2026 · Skeleton Crew · Deadline **Dec 4, 2026, 2:00 PM PT** (no extensions)

## Ground rules (official rules, re-read Nov 30)

- [ ] **Build it using Kiro.** The rules say insufficient use of Kiro means disqualification, and
      Kiro use is 20% of the score. They do not require every line to come from Kiro. Our choice:
      Kiro writes the product (verifier, checkers, report, Kiro Power) from specs. Claude Code
      plans, reviews, runs tests and may build the demo fixtures to save credits. Every split is
      recorded in the disclosure log.
- [ ] Built during the submission period (from Oct 30, 2026). Disclose any pre-existing code.
- [ ] Public GitHub repo with an open-source license shown in the About section (MIT).
- [ ] `/.kiro` at the repo root with real specs, hooks and steering. Never gitignored.
- [ ] Skeleton Crew: a lean template plus **two distinct apps in two separate folders**.
- [ ] Working URL for judges. Public YouTube video **under 3 minutes**.
- [ ] Write-up on how Kiro was used (specs, hooks, steering, MCP, property-based tests, Powers).
- [x] Credits requested (Nov 23). [x] Devpost ID verified (Nov 29); code expected by ~Dec 2.
- [ ] Redeem the credit code while signed in to the GitHub Kiro account, by **Dec 4**.
- [ ] Bonuses: Best Student Project (student email, LinkedIn, year, degree, school), blog post,
      #KiroweenHackathon26 social post.
- Deadline: **Fri Dec 4, 2:00 PM Pacific** = Sat Dec 5, 3:30 AM IST.
- Judging, 20% each: impact, Kiro use, design, idea, presentation.

## Direction (locked Nov 26, scoped down Nov 30)

**Your AI says it's done. Tinkr checks.**

The builder's own story is the pitch: the AI kept saying features were done, the live site
didn't work, and going back to the AI to describe a bug they didn't understand went in circles.

The moment the whole demo is built around: an agent claims success, Tinkr shows evidence that
the feature failed, the evidence goes back to Kiro, Kiro fixes it, and the same check passes.

### The skeleton: one verifier, explainable in one sentence
The verifier takes a claim, asks an app-specific checker for an observation, and returns a
verdict with evidence. Verdicts: **Pass, Fail, Couldn't check**. A new kind of check is a new
checker that plugs in; the claim format, evidence format and verdict logic stay the same.

### Two apps with different jobs
| | Tinkr for apps (`apps/web`) | Tinkr for bots (`apps/bot`) |
|---|---|---|
| Claim | "New tasks survive a refresh" | "I moved your reminder to Friday" |
| Fixture | `demo/taskboard`: local task board, task vanishes on reload | `demo/reminder-bot`: local assistant whose save writes the wrong date |
| Checker | Grandma drives a real browser (Playwright) | Reads the recorded reminder store and the bot's tool-call log |
| Evidence | Failed step + screenshot | Saved value vs claimed value |

Both import the same verifier package and run from their own folders.

### Evidence and what already exists (checked Nov 25–26)
- Agents misrepresent success: ~2% of 8,600 real sessions (LessWrong); EvilGenie benchmark caught
  agents editing or hardcoding tests; Replit agent deleted a production DB and misreported it.
- Vibe-coded apps leak data: 170 of 1,645 Lovable apps (2025, CVE-2025-48757).
- Exists: developer-side checks, agent-recorded demo videos, vibe security scanners, persona testers.
- Gap: an **independent** check of the agent's own claims against the live app, in plain words,
  with the evidence handed back to the agent.

## Architecture

```
tinkr/
├── .kiro/{steering,specs,hooks}
├── packages/
│   └── verifier/     # the skeleton: Claim, Checker, Observation, Verdict, Evidence, verify()
├── apps/
│   ├── web/          # Tinkr for apps: Grandma checker + report page
│   └── bot/          # Tinkr for bots: state checker + report page
├── integrations/
│   └── kiro-power/   # POWER.md + hook that runs checks after an agent turn + hands back fails
└── demo/
    ├── taskboard/      # planted bug: tasks are not saved
    └── reminder-bot/   # planted bug: reminder saved to the wrong day
```

The report screen is the approved `design/mockups/report.html`, filled from real results.

## Schedule

### Mon Nov 30
- [ ] Plan rewritten (this file); old specs marked superseded
- [ ] Kiro writes the `verifier` spec (requirements, design, tasks) on free credits
- [ ] Expected evidence for both demo checks written down in the spec

### Tue Dec 1
- [ ] Kiro: `packages/verifier` with property tests (no Pass without an observation; every Fail has evidence)
- [ ] Demo fixtures: `demo/taskboard`, `demo/reminder-bot`
- [ ] Kiro: Grandma checker in `apps/web`; first end-to-end Fail on the task board

### Wed Dec 2 (credits arrive; **cutoff**)
- [ ] Kiro: bot checker in `apps/bot`; both apps run through the same verifier
- [ ] Report page renders real results for both apps
- [ ] Kiro Power hook: run checks after an agent turn, send the evidence back, recheck
- Cutoff: both apps work → stay in Skeleton Crew. Only the web app → Costume Contest with the ghost report.

### Thu Dec 3
- [ ] Hosted demo URL, README, Kiro write-up, video under 3 minutes (repair and rerun on screen)
- [ ] Update the GitHub repo description (still pitches webcam rules)

### Fri Dec 4
- [ ] Submit in the morning (IST evening Dec 4 at the latest). Buffer only.

## Stretch (only if the loop is solid)
1. Natural-language claim extraction from the agent's reply (Gemini key in `.env`)
2. The Thief (other users' data via canary text)
3. "You weren't told" (sensitive changes the AI didn't mention)
4. Misleading verdict (tests edited to pass)
5. `npx tinkr`, Claude Code plugin, Codex skill ("coming next" in the write-up)

Never cut: the shared verifier, both apps, evidence on every Fail, the repair-and-rerun loop,
the `.kiro` artifacts, the video.

## Top risks
| Risk | Mitigation |
|---|---|
| Credits late or throttled | Spec on free credits now; fixtures don't need Kiro; cutoff Dec 2 |
| Flaky browser checks | Demo apps under our control; scripted steps; "Couldn't check" instead of guessing |
| Two apps look like the same thing twice | Different jobs: browser behaviour vs recorded state |
| Misuse against others' apps | Localhost or owned preview URLs only |

## Disclosure log
Record outside help here for the submission write-up.
- Nov 23–26: Earlier directions were explored and dropped before this project began (a camera
  rule engine prototype written by Claude Code, and a Focus/Quest idea). None of that code is in
  this repository. The current direction was locked on Nov 26.
- Nov 23: Installed Kiro CLI. From then on, product code is written by **Kiro CLI in headless mode**
  (`kiro-cli chat --no-interactive`), directed and reviewed by Claude Code.
- Nov 25–26: Plan, README, steering, PRODUCT.md, DESIGN.md, the pixel crew sheet and the report
  mockup written by Claude Code as direction and design references.
- Nov 30: Re-read the official rules. No rule requires all code from Kiro; plan scoped down to one
  shared verifier and two apps (task board, reminder bot), following outside feedback the
  entrant pasted in. Plan rewritten by Claude Code.
- Nov 30: Kiro CLI run 6 wrote the `verifier` spec (`.kiro/specs/verifier`: requirements, design,
  tasks) from a Claude Code prompt. Claude Code reviewed it and found 5 issues (step numbering,
  PASS with no evidence, checker returning a verdict, claim text missing from results.json,
  duplicated reason); Kiro run 7 revised the spec. Steering scope notes written by Claude Code.
- Nov 30: Kiro CLI run 8 built Phase 1, `packages/verifier` (types, Zod schemas, judge, verify,
  results.json, handback; 61 unit and property tests), and ticked its tasks. Claude Code ran the
  tests and typecheck and probed the code: 4 bugs (sync-throwing checker rejects verify,
  unreadable Zod reasons, observation for another claim accepted, step repeated in handback).
  Fix sent to Kiro (run 9 throttled before starting); Kiro run 10 fixed all four with
  regression tests (66 tests). Claude Code re-ran the probe to confirm.
- Dec 2: Hackathon credits received. Demo fixtures `demo/taskboard` (task board, tasks vanish on
  reload) and `demo/reminder-bot` (scripted assistant that saves the old day) written by Claude
  Code as test fixtures for the checkers, to save Kiro credits for product code.
- Dec 2: Kiro CLI run 11 built Phase 2 (`apps/web`, Grandma checker with Playwright, localhost
  only) and Phase 3 (`apps/bot`, state checker), plus a `check` runner for each app. Claude Code
  re-ran all unit, e2e and type checks, viewed the failure screenshot, and confirmed a fixed copy
  of the task board gives PASS.
- Dec 2: Kiro CLI run 12 wrote the `report` spec and built `packages/report` (shared by both apps:
  results.json -> the approved navy pixel report, with real screenshots and the handback per
  claim). Claude Code checked it in the browser at desktop and phone widths.
- Dec 2: Kiro CLI run 13 wrote the `kiro-loop` spec, `scripts/tinkr.mjs` (`npm run tinkr`), hooks and
  a Power. Claude Code ran it: both problems found. Kiro run 14 then acted on the handback alone and
  fixed both demo apps without touching checkers or tests; recheck gave 0 problems (fix saved as
  `demo/kiro-fix.patch.txt`, demos reset for the video). Claude Code checked kiro.dev docs: the
  hooks used the pre-1.0 format and Powers now use the Agent Plugins format; sent back to Kiro.
- Dec 2: Live hook test (Kiro CLI v3, `--trust-workspace`, run 17). Asked Kiro only to add a
  sentence to demo/README.md. When it said "Done.", the Stop hook ran Tinkr, found both problems
  and handed back the evidence; Kiro then fixed both demo apps by itself. A recheck gave 0
  problems. Headless mode ran the hook once; the IDE runs it at every stop. The fix is saved in
  `demo/kiro-fix.patch.txt`; demos reset. Disk was full (115 MB); the entrant approved clearing
  the Hugging Face and npm caches.
- Dec 2: Studied claimcheck (MIT), Backcheck (Apache-2.0), TestSprite CLI (Apache-2.0) and
  tau2-bench (MIT) for features only; no code copied. Chosen: claims read from the agent's own
  message (sentence split, hedge/negation filters, exact quotes, truth score), saved checks rerun
  every turn; next if time: test-tamper detection and bot side effects. Found that Kiro CLI keeps
  each session in ~/.kiro/sessions/<hash>/<session>/messages.jsonl and a Stop hook receives the
  session id, so Tinkr can read the exact words Kiro just said. Recorded agent reply fixture
  `demo/taskboard/agent-reply.md` written by Claude Code. Steering scope updated.
- Dec 2: Kiro CLI run 19 wrote the `agent-claims` spec and built `packages/claims` (readers for
  Kiro sessions and transcripts, sentence split, hedge/negation rules, per-app check libraries
  with captured values, saved checks rerun every turn) plus the truth score in the verifier.
  Claude Code re-ran all 216 tests and e2e, probed 10 tricky sentences, and read a real Kiro
  session's last message through `fromKiroSession`.
- Dec 2: Kiro CLI run 20 wrote the `test-integrity` spec and built `packages/integrity` (pure
  scanner for skipped tests, weakened or removed assertions, deleted tests and test files), the
  inspector TESTS checker in apps/web, and the MISLEADING verdict. While editing, the scanner
  flagged Kiro's own test rename. Demo test fixtures and `tamper-turn.patch` by Claude Code.
- Dec 2: Claude Code checked the official hook docs for Claude Code, Codex and Gemini CLI (Cursor's
  docs were unreachable, so Cursor gets the skill only). Kiro CLI run 21 wrote the `tinkr-cli` spec
  and built `packages/cli`: one `tinkr` command (init, check, hook, report, uninstall) bundled to
  `dist/tinkr.mjs`, hook adapters for Kiro, Claude Code, Codex and Gemini, one shared SKILL.md, and
  desktop alerts. Claude Code tested it in a fresh project outside the repo: live Claude Code and
  live Kiro sessions both claimed "New tasks now survive a refresh"; Tinkr's hook caught it, raised
  the desktop alert, and each agent fixed the app; recheck PASS. Gemini and Codex adapters checked
  with their documented stdin.
- Dec 2, Claude Code: pushed to GitHub and tested the real one-line install in a fresh project:
  `npx --yes github:Vrinda072/tinkr init` (about 9 seconds) found the app port from package.json and
  added hooks and the skill for Kiro, Claude Code and Codex. `tinkr check` on the demo reply gave
  50% (refresh claim False with a screenshot, keyboard claim True), and `tinkr hook claude` sent
  Claude back with exit 2. Temp project deleted afterwards.
- Dec 2, Kiro run 22 (spec `.kiro/specs/clues/`): "What Tinkr noticed" clues. When a claim is False,
  Tinkr adds plain facts that point at why: browser errors, failed requests, what was in browser
  storage before a reload, hidden text, failing test names, and the bot's asked-vs-saved value.
  Facts only, no AI, and clues never change a verdict (property test). Shown in the CLI, handback,
  report and the one-problem alert. A first headless run had no file permissions and changed nothing;
  rerun with --trust-all-tools. Claude Code wrote the brief, reviewed the collector for privacy (no
  cookie values, bodies, headers or query strings), confirmed judge.ts is untouched, and reran tests,
  typecheck, build and the demo.
- Dec 2, Claude Code: design mockup `design/mockups/haunted-house.html` for the new UI the builder
  asked for: a soft 3D haunted house (three.js) where the crew live and do their own things
  (Grandma knits by the fire, Thief sneaks by the door, Listener at the gramophone, Night Owl reads
  test results, Trickster juggles pumpkins, the Tinkr star floats over the table), lightning and
  rain outside, optional thunder sound, click anyone to have them wave and say what they found.
  Crew who found problems keep popping up with a red "!". The report comes out of the house as a
  dark panel grouped Wrong / Right / Couldn't check. Mockup only, with demo data; Kiro wires it to
  real results once the builder approves the look.
- Dec 2, Claude Code: mockup v2 after the builder's feedback (more of everything, a whole world,
  less generated-looking). The house is now one place on a floating island you can spin all the way
  round: the house with a roof that lifts to show Grandma on her couch, the Night Owl's tower with
  bats, a graveyard and crypt where the Thief sneaks with a lantern, the pond and dock with the
  Listener's gramophone, the Trickster's pumpkin patch and scarecrow, a cauldron, a well, a swing
  tree, small floating islands, lightning bolts, rain, clouds and fireflies. The report drops boxed
  cards: each character says what they found in their own words, under a stamped verdict.
- Dec 2, Claude Code: mockup v3. Brighter island (stronger moon and sky light, lighter ground, less
  fog) and more around it: a waterfall pouring off the edge from the pond, a windmill, a campfire
  with a skeleton toasting a marshmallow, a signpost to each place, a hay cart of pumpkins, glowing
  crystals, string lights, rising paper sky lanterns, crows circling, more floating islets and
  drifting ground fog. The report now shares the island's night sky: false and misleading claims are
  moonlit tombstones with the crew member peeking out from behind, true claims are wooden signposts,
  unchecked ones sit in fog.
- Dec 2, Claude Code: mockup v4. Original spooky music written in code (a music-box waltz in D minor
  over an organ, a plucked bass and a far-off bell, plus rain and thunder) behind a "Play spooky
  music" button. The "!" on crew who found problems is smaller and pops up less often; labels,
  bubbles and report text are smaller; the Tinkr star floats high above the island. New pieces: a
  witch on a broom with her cat circling the island with a sparkle trail, a huge old tree with a
  glowing face that blinks, spirits rising from the graves, candles floating round the tower,
  autumn leaves blowing across, a swirling green portal on its own islet, and a bigger moon.
- Dec 2, Kiro run 23 (spec `.kiro/specs/report-island/`): the report Tinkr writes is now the
  approved haunted-island design filled with real results. Pure mapping picks the crew member for
  each claim (Grandma, Listener, Night Owl, Trickster, Thief, Tinkr) and builds what they say only
  from evidence. three.js 0.160.0 is a dependency, copied to .tinkr/vendor/ and also embedded so the
  report works when opened as a file offline; jsDelivr is the last fallback. Results gained two
  optional fields (checker, stepCount). Claude Code wrote the brief, reran tests, typecheck and the
  demo, and checked the vendor files.
- Dec 2, Kiro run 24: the report and desktop alerts never name an agent; they say "Your AI"
  ("Your AI said it was done.", `Your AI said "…" It doesn't. Your AI is fixing it.`). The report
  says it is being fixed only when a hook ran, and otherwise where the evidence is saved. Confirmed
  the template carries the mockup's even lawn and easier controls. Claude Code reran tests,
  typecheck and the demo, checked the report has no agent names, and opened the real report.
- Dec 2, Claude Code: second design direction, `design/mockups/pixel-quest.html` (mockup only, demo
  data). 8-bit pixel art on an original retro handheld ("Tinkr Pocket"). Screen 1 shows Tinkr inside
  a coding editor: your AI says it's done, the crew checks each claim on the console, an alert pops,
  the proof goes back to the AI, the AI fixes storage.mjs (diff shown), Tinkr rechecks, quest
  complete. Screen 2 is the report as a walkable pixel island (arrow keys, D-pad, click) with crew
  dialog boxes and a quest log (claims as quests, hearts as the truth score). Original pixel sprites
  and an original chiptune in E minor, all drawn and synthesized in code.
- Dec 2: the builder chose the soft 3D haunted island over the 8-bit pocket console. Claude Code
  pointed `.kiro/steering/design.md` at `design/mockups/haunted-house.html` and marked the old
  navy pixel `DESIGN.md` as superseded.
- Dec 2, Claude Code: `design/mockups/while-you-code.html`, Tinkr inside a coding editor in the
  chosen soft 3D style (mockup, demo data). The island runs live in a docked window (the island
  mockup gained a `?window` mode other pages drive with postMessage: greet, problem, home,
  celebrate, reset). The loop plays by itself: your AI says done, the crew checks each claim on the
  island, the alert pops, the proof goes back as a tombstone card, the AI fixes storage.mjs, Tinkr
  rechecks and every candle lights. For the video and the Devpost page.
- Dec 2, Kiro run 25 (spec `.kiro/specs/companion/`): the Tinkr companion, a small desktop app
  (Electron, started with `npx electron@33.2.1`, not a dependency) that shows the crew on the
  person's real screen next to any editor or coding agent. The CLI writes `.tinkr/status.json`
  (checking, then done with each result's crew member and bubble, reusing the report mapping);
  the companion watches it and the project's files. `tinkr companion` / `tinkr companion stop`, a
  tray menu, click-through except on the crew, auto-start from the hook. Claude Code reran tests
  and typecheck. The builder then asked for a tiny island in a corner instead of crew walking along
  the bottom; that change follows in the next run.
- Dec 2, Kiro run 26: the companion becomes a tiny version of the island in the bottom-right corner
  (200 x 200, draggable). Only the crew member who found a problem comes out of the island with a
  speech bubble and "Show me"; several problems page "1 of 3". Clicking the island opens it with
  the whole crew around it. Claude Code reran tests and typecheck, then started it on the
  builder's screen.
- Dec 2, Kiro run 27 (spec `.kiro/specs/zero-setup/`): built-in checks that work on any web project
  with no setup: the app loads (APP_LOADS), find it and try it (FIND_AND_TRY: buttons, links,
  pages, toggles named in the claim, found on the live app and pressed when safe), and tests found
  automatically (npm, pytest, go, cargo). An honesty table only allows True for what was observed;
  anything promised beyond that is "couldn't check" with a sentence saying what was and wasn't
  confirmed. Risky things (delete, pay, send, log out...) are never pressed. If the app isn't
  running, Tinkr tries the usual ports, then says so plainly. Claude Code reviewed the judge change
  and the honesty table, and reran tests (incl. browser e2e) and typecheck.
- Dec 3, Kiro run 28 (spec `.kiro/specs/real-only/`): the person only hears about real problems. Claims are read
  as markdown first (no code, quotes, italics, headings, option lists) and examples, advice, instructions, quoted
  speech and talk about Tinkr or the person's screen are dropped; built-in checks need an app subject. Saved checks
  rerun only if they passed last time, are under 14 days old and the app answers; bot checks run only when the bot
  folder changed or the message is about the bot. The site walk (40 pages / 60 s, same origin, changed pages first)
  is shared by "the app loads" and "find and try", and a new quiet built-in, "pages your AI changed still load",
  speaks only when a changed page is really broken. Alerts and pop-outs stay for FAIL and MISLEADING only. Report
  sentence fixed ("One of the 3 things it said isn’t true.").
- Dec 2, Kiro run 29 (spec `.kiro/specs/bot-anywhere/`): app 2 (Tinkr for AI assistants) works on
  any real assistant with no setup. It reads the assistant's recorded tool calls (OpenAI, Anthropic
  or a plain JSONL log, found in logs/ or transcripts/ or set in config) and checks "I sent / booked
  / moved ..." against them: no matching call, a failed call, or a different saved value is False.
  Also: sentences joined by "and" are split so a check only ever covers the part it matched.
  Claude Code reran tests and typecheck. Known follow-up: a claim with both an action and a value
  shows two verdicts; it should show one.
- Dec 2, Claude Code: website mockup (`design/mockups/website.html`) in the island style; the live
  island is the interactive hero (Make the AI fib, Meet the crew, Open the roof, Fix everything).
- Dec 2, Kiro run 30 (spec `.kiro/specs/history/`; two Kiro sessions ran this brief at once by
  mistake and coordinated: one wrote history, report and companion timing, the other the bot fix
  and the final review). `.tinkr/history.jsonl` records every check; the report gains "Everything
  Tinkr has caught" (open problems as tombstones, fixed ones as lit candles with the turn). On the
  screen, a crew member pops out for 20 seconds, the "!" fades after 2 minutes, and a problem
  already seen doesn't pop out again. A claim with an action and a value gets one verdict.
  Claude Code reran tests and typecheck; the companion timing is covered by state tests, not yet
  watched in a real window.
- Dec 3, Kiro run 31 (spec `.kiro/specs/website/`): the official website, built from the approved
  mockup into `docs/` for GitHub Pages by `npm run site`: the interactive island hero, a real
  example report produced by Tinkr over three turns (with history), local three.js, 404 page and a
  share image. Copy checked against what Tinkr does today. Claude Code removed the laptop picture
  from the mockup at the builder's request, rebuilt, and reran unit, typecheck and the site's
  browser test.
- Dec 2, recorded Dec 3 by Claude Code (missing from the run 28 entry): during Kiro run 28
  (real-only), Tinkr's own Stop hook, running in this repo, rechecked an earlier "all tests pass"
  claim and reported "Tests passed, but this turn 2 tests were deleted" in
  packages/claims/src/saved.test.ts and sentences.test.ts. Kiro had renamed the tests while changing
  their behaviour; the scanner counts a changed title as a deleted test. Kiro restored the original
  titles and kept the updated assertions, and Claude Code checked that no assertion was weakened.
- Dec 3, Kiro run 32 (spec `.kiro/specs/readme/`): README rewritten for judges and first-time
  visitors with no emojis or decorative symbols, KIRO.md ("How Kiro was used"), and GIFs recorded
  from the real island by `npm run gifs` (docs/media/island.gif, companion.gif, report.png). Kiro
  also fixed a real bug: the report showed "undefined" under its title. Claude Code added the run 28
  test-deletion catch to KIRO.md, checked both files are plain ASCII, and reran tests and typecheck.
- Dec 3, Claude Code (design mockups, at the builder's request): the website's weather is no longer
  boxed in by the island's frame. design/mockups/website.html draws rain over the whole page and a
  lightning bolt plus a full-screen flash whenever the island strikes (the island posts
  "tinkr-bolt" to the page in window mode and turns off its own square of rain and flash); the
  frame's edges fade out, and the island's zoom buttons moved inside that fade. Off for reduced
  motion. Rebuilt docs/ with `npm run site`; site tests and browser tests pass.
- Dec 3, Kiro run 33 (spec `.kiro/specs/cli-options/`): Claude Code's fresh-install test found that
  a mistyped option (`tinkr check --message-file reply.md`) was silently ignored, so nothing was
  checked. Kiro made every command accept only its own options: unknown options, missing values,
  unreadable message files and stray words now stop with one plain line and exit 1, with a "did you
  mean" hint. Hook commands that init writes are tested to still parse. Claude Code reviewed the
  diff, reran build, typecheck and all tests (CLI 201), and ran a real Claude Code Stop hook on a
  fresh copy of the plant shop: it still caught the broken About page and handed it back (exit 2).
- Dec 4, Kiro run 34 (spec `.kiro/specs/review-fixes/`): an outside review of a fresh project, six fixes. (1) A claim that
  promises a visible result ("the Save profile button shows a confirmation", opens, goes to, disappears) is True only when
  Tinkr pressed the thing and saw it (new text such as saved or success, a new alert, status, toast or dialog, the address
  changing); otherwise Couldn't check with a sentence saying what was and wasn't seen. Extra promises ("that lets you edit",
  "when ...", "on the Settings page" found elsewhere, "loads faster") are never True either. (2) One result per sentence when
  the web app and the bot app both judge it (definite beats couldn't check, the worst definite wins, both kept as evidence);
  the truth score shows coverage everywhere ("50% (3 of 5 claims checked: 1 true, 2 false; 2 couldn't check)"). (3) Hints use the
  command form that works for how Tinkr was run, README uses the npx form, new `tinkr doctor`. (4) `test:scripts` lists its
  files (Node 24), and the no-Chromium CLI test serves its own app instead of relying on one running on the machine.
  (5) A bad step in checks.json gets a plain sentence naming the check and the step. (6) README says apps/bot compares the
  assistant's words with its own recorded tool calls, not the real store. Also: the Chromium install hint now pins the
  Playwright version Tinkr uses (`npx playwright@1.63 install chromium`). Claude Code to update the website copy.
  Claude Code reproduced the review's problems on its own small app before the run, then reran the same scenarios after:
  the do-nothing Save button is now Couldn't check, a real "Profile saved" is True, web and bot results merge into one per
  claim, the bad step reads plainly, `doctor` works, and all tests pass on Node 20 plus the scripts tests on Node 24. It
  updated the website's Chromium command to the pinned version and rebuilt docs/.
- Dec 4, smoother island camera (at the builder's request; "clumsy: one click zooms all the way in").
  Claude Code (design mockups) rewrote the camera in design/mockups/haunted-house.html, the website island: a click
  leans in gently from the home view instead of diving to the character, glides ease in and out and arc around the
  island, zoom and turning are frame-rate independent, zoom stays within 0.34x..1.3x of the home view, the camera
  can't flip under the island, auto-turn eases in, and the view drifts home when left alone (on the website it
  previously never came back). On the website, plain scroll scrolls the page with a "Pinch, or hold Cmd and scroll,
  to zoom" tip, and vertical swipes on phones scroll the page. Kiro run 35 (spec `.kiro/specs/smooth-camera/`)
  ported the same camera into the report (packages/report/src/template.html) with unit and browser tests. Claude
  Code checked both in the browser (click, lean-in, drift home, page scroll, no console errors), reran every test,
  and rebuilt docs/.
- Dec 4, demo video (Claude Code, at the builder's request, with the Remotion skills): `video/` is a Remotion project
  that renders the demo (2:47 now). The footage is the real product: scripts/capture.mjs films the island, the report and each
  crew member frame by frame with a virtual clock (a capture-only `?portrait=<id>` mode was added to the island mockup;
  it does nothing without that parameter). All sound is generated by scripts/sound.mjs: an original music-box waltz in
  D minor, rain, thunder and small effects, so nothing is copyrighted. Render: `cd video && npx remotion render
  TinkrDemo out/tinkr-demo.mp4`.

- Dec 4, movie shots for the video (Claude Code, at the builder's request): a capture-only `?window&cinema` mode in
  the island mockup hides every label and button, adds a shader sky with a moon glow, film lighting (bloom, depth of
  field, deeper fog) and six scripted camera moves (`window.__cine`). It does nothing without that parameter. The
  video's opening, the crew's island, the catch, the fix and the outro now use these shots, with film bars and
  subtitles drawn in Remotion.
- Dec 4, a real run in the video (Claude Code): three scenes (video/src/example.tsx) walk through the repo's own
  task board demo using its recorded AI reply (demo/taskboard/agent-reply.md) and the example report's real results:
  the four claims Tinkr picks out, Grandma's six steps filmed on the real app (`app-taskboard` in capture.mjs, served
  with `PORT=5174 node demo/taskboard/server.mjs`), then Trickster, Listener and the "couldn't check" claim, and the
  33% truth score. The video is now 2:47.
- Dec 4, budget app example (Claude Code, at the builder's request): demo/budget is Tally, a realistic monthly budget
  app (fixture by Claude Code) with one planted bug: amounts are read with parseInt, so cents are dropped. Its own
  tinkr/checks.json and a recorded AI reply (agent-reply.md). Real Tinkr result: 60% (5 of 6 checked: 3 true, 2 false,
  1 couldn't check). The video's real-run scenes, problem scene, catch captions, handback and report footage now use
  it. The video narration script is video/scripts/lines.json, voiced with ElevenLabs by video/scripts/voice.mjs (key
  from the gitignored .env; voice "Jessica" from the builder's own ElevenLabs account). With narration the video is 2:56.
- Kiro run 36 (report-coverage, headless): the report printed "undefined." under the truth score because the template
  never copied `coverage` into REPORT. Fixed in packages/report/src/template.html with a test; report 134 and CLI 224
  tests pass. Found by Claude Code while filming the budget report.