# Tinkr companion — Requirements

> **One sentence:** the Tinkr crew live on the person's real screen while they vibe code. A small
> desktop app, the "Tinkr companion", walks the soft 3D crew along the bottom of the screen above
> every other window. They watch when the AI edits files, gather and check when Tinkr's hook runs,
> and the one who found a problem pops up with a red "!" and a speech bubble in plain words.
>
> **Scope:** `.tinkr/status.json` (the contract, written by `packages/report` and called from the
> engine and the web/bot runners), new package `packages/companion` (plain JavaScript, Electron
> launched through `npx`, never bundled), the `tinkr companion` command, a `companion` config flag,
> help text, `npm run companion`. Verdicts and judging do not change. The crew's words come from the
> report's mapping (`whoFor`, `voice`, `bubble`) so the companion and the report always agree.
>
> **Design source of truth:** `design/mockups/haunted-house.html` through
> `packages/report/src/template.html` (models, colours, bubble style). The companion never names a
> specific agent: it says "Your AI".

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present).

## R1 — Status file

**R1.1** WHEN Tinkr starts checking (the hook, `tinkr check`, `npm run tinkr`), it SHALL write
`.tinkr/status.json` as `{"phase":"checking","at":<ISO>,"claims":[{"id","said","who"}]}` before any
claim is verified.

**R1.2** WHEN the checks finish, it SHALL write `.tinkr/status.json` as
`{"phase":"done","at":<ISO>,"fixing":<bool>,"truth":{"true":n,"total":n},"results":[{"id","said","who","verdict","bubble","voice"}],"report":".tinkr/report.html"}`
with `verdict` one of `true`, `false`, `misleading`, `cc`. `truth.true` is the number of true results
and `truth.total` the number of results that could be judged (true, false, misleading; not `cc`).

**R1.3** `who`, `voice` and `bubble` SHALL come from the report's mapping (`packages/report/src/map.ts`).
Before verification, `who` SHALL come from the claim's check with the same crew rules
(bot: Thief, unmatched: Tinkr, tests: Night Owl, keyboard only: Listener, else Grandma).

**R1.4** Every write SHALL be atomic: write a temporary file in `.tinkr/`, then rename it over
`status.json`.

**R1.5** IF writing or building the status fails, THEN the check SHALL still complete and report as
if nothing had happened.

**R1.6** WHEN a hook lets the agent stop although problems remain (tries used up, same problems),
the status SHALL say `fixing: false`.

## R2 — Companion window

**R2.1** The companion SHALL open one frameless, transparent, always-on-top window covering the
bottom strip of the primary display's work area (full width, 260px tall), with no shadow, off the
taskbar, visible on all workspaces and over full-screen apps where the platform allows, and hidden
from the macOS Dock.

**R2.2** The window SHALL ignore the mouse by default, forwarding moves (`setIgnoreMouseEvents(true,
{ forward: true })`). WHEN the pointer is over a crew member or a speech bubble, the renderer SHALL
tell the main process so that only then the window takes clicks.

**R2.3** A tray / menu-bar icon (a gold star drawn at runtime, no image files) SHALL offer: "Show the
report", "Hide the crew" / "Show the crew", "Sound on" / "Sound off", "Quit Tinkr companion".

**R2.4** "Show the report" and every "Show me" button SHALL open `.tinkr/report.html` in the default
browser. IF the report does not exist, THEN nothing opens and nothing crashes.

## R3 — The crew

**R3.1** The renderer SHALL draw the crew with three.js (the dependency version, loaded from local
files, never the network) on a transparent background with an orthographic camera in pixel units, so
the crew stand on the bottom edge of the screen, about 90px tall.

**R3.2** The models, colours and accessories SHALL be the report's: Grandma (bun, glasses, shawl,
knitting), Thief (mask, beanie, sack, lantern), Listener (headphones), Night Owl, Trickster (jester
hat, juggling pumpkins) and the Tinkr star with its glow.

**R3.3** WHILE idle, the crew SHALL spread along the bottom, each doing their activity, wandering a
little and blinking, and the star SHALL float above them.

**R3.4** WHEN project files change (recursive watch, ignoring `node_modules`, `.git`, `.tinkr`,
`dist`, `build` and dot-folders; debounced 400ms), the crew SHALL stop and face up at the screen for
8 seconds, and the star SHALL say "Your AI is working..." once per burst of changes.

**R3.5** WHILE the status phase is `checking`, the crew SHALL gather in the middle, and each crew
member named in `claims` SHALL hop and show a small bubble "Checking: <said, at most 60
characters>".

**R3.6** WHEN the status phase becomes `done`, each result's crew member SHALL say their `bubble` in a
speech bubble, one at a time, 3.5 seconds each. A false or misleading result SHALL show the red "!" on
that crew member, who SHALL keep popping up every few seconds until the next check, with a "Show me"
button. A true result SHALL make the crew member hop and show a small green check.

**R3.7** After all results, the star SHALL say a summary: "Your AI said N things. M aren't true. Your
AI is fixing them." (or "All N check out." when every result is true, and then the whole crew SHALL
wave and dance for 4 seconds). The summary SHALL NOT say "check out" when any result is `cc`, and SHALL
NOT say the AI is fixing the problems unless `fixing` is true.

**R3.8** WHEN the person clicks a crew member, that member SHALL stop, turn to the person, wave and say
their latest finding, or their idle line (the report's idle lines) when they have none.

**R3.9** Speech bubbles SHALL use the report's bubble style (light lilac card, Grenze Gotisch name,
Atkinson Hyperlegible Next text, system fonts as the offline fallback).

**R3.10** WHERE `prefers-reduced-motion` is set, the crew SHALL NOT wander or hop; bubbles and the "!"
SHALL still appear.

**R3.11** Sound SHALL be off by default. WHEN on, only short soft sounds play: a pop for a "!" and a
chime when everything is true. No music.

## R4 — State machine (pure)

**R4.1** The modes idle, watching, checking and done, the speaker order, the problem set and the
summary text SHALL live in one pure module (`packages/companion/src/state.js`) with no Electron,
DOM, timers or clock; time is passed in.

**R4.2** The module SHALL ignore a status it has already handled, a malformed status, and a stale one
(a `checking` older than 2 minutes, a `done` older than 30 minutes) when the companion starts.

**R4.3** A check that never finishes SHALL NOT leave the crew gathered for ever: after 5 minutes
`checking` falls back to idle.

## R5 — CLI

**R5.1** `tinkr companion` SHALL start the companion for the current project with
`npx --yes electron@33.2.1 <packages/companion/main.cjs> --project=<folder>` (Electron is not a
dependency), write `.tinkr/companion.pid` and exit at once, leaving the companion running.

**R5.2** IF a companion is already running for this project, THEN `tinkr companion` SHALL say so and
start nothing.

**R5.3** `tinkr companion stop` SHALL stop the companion it started and remove the pid file. IF none is
running, THEN it SHALL say so. It SHALL NOT signal a process that does not look like the companion.

**R5.4** `tinkr/config.json` SHALL get `"companion": true` for new projects. WHERE `companion` is
true, `tinkr hook` SHALL start the companion when it is not running, detached, never blocking or
failing the hook. A config without the field SHALL NOT start it.

**R5.5** `tinkr init` SHALL print: "The Tinkr crew will appear at the bottom of your screen the first
time your AI finishes. To see them now, run: npx github:Vrinda072/tinkr companion".

**R5.6** The help text SHALL list `companion` and `companion stop`. The root package `files` SHALL
include `packages/companion`. The repo SHALL have `npm run companion`.
