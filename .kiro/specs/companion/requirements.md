# Tinkr companion — Requirements

> **One sentence:** a tiny version of the whole Tinkr island floats in one corner of the person's
> real screen while they vibe code. A small desktop app, the "Tinkr companion", keeps it above every
> other window. The star pulses when the AI edits files and spins while Tinkr checks. The crew member
> who found a problem rises out of the island with a red "!" and a speech bubble in plain words.
> (Redesigned Dec 3: the earlier crew walking along the bottom of the screen is gone.)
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

**R2.1** The companion SHALL open one frameless, transparent, always-on-top window, about 200 x 200 px,
in the bottom-right corner of the primary display's work area, 24px from both edges, with no shadow,
off the taskbar, visible on all workspaces and over full-screen apps where the platform allows, and
hidden from the macOS Dock.

**R2.2** The person SHALL be able to drag the island to another spot. The companion SHALL remember the
position in its own settings file (`companion-settings.json` in the user's app data folder; one file
for all projects). IF the saved position is no longer on any display, THEN the corner default SHALL be used.

**R2.3** The window SHALL change size, staying anchored at its bottom-right corner and kept inside the
work area: tiny 200 x 200, alert 420 x 340 (grows up and to the left), open 520 x 420.

**R2.4** The window SHALL ignore the mouse by default, forwarding moves (`setIgnoreMouseEvents(true,
{ forward: true })`). WHEN the pointer is over the island, a popped-out character, a bubble or a
control, the renderer SHALL tell the main process so that only then the window takes clicks.

**R2.5** A tray / menu-bar icon (a gold star drawn at runtime, no image files) SHALL offer: "Show the
report", "Hide the island" / "Show the island", "Sound on" / "Sound off", "Quit Tinkr companion".

**R2.6** "Show the report" and every "Show me" button SHALL open `.tinkr/report.html` in the default
browser. IF the report does not exist, THEN nothing opens and nothing crashes.

## R3 — The island and the crew

**R3.1** The renderer SHALL draw with three.js (the dependency version, loaded from local files, never
the network) on a transparent background, no sky. It SHALL draw a tiny version of the report's island:
the rock with the even lawn, the house with its roof, the tower, the graveyard and crypt, the pond, the
pumpkin patch, a few trees, the Tinkr star above it and the crew in their places, with the glow of
windows and star. The scene-building code is copied from `packages/report/src/template.html` (the
template is not imported). Rain, lanterns, clouds, floating islets, leaves, the witch, string lights and
fog are left out. The Tinkr star SHALL stay above the island.

**R3.2** The models, colours and accessories SHALL be the report's: Grandma, Thief, Listener, Night
Owl, Trickster and the Tinkr star.

**R3.3** The island SHALL turn slowly and bob gently.

**R3.4** WHEN project files change (recursive watch, ignoring `node_modules`, `.git`, `.tinkr`, `dist`,
`build` and dot-folders; debounced 400ms), the state SHALL be watching for 8 seconds: the star pulses
brighter. No bubbles.

**R3.5** WHILE the status phase is `checking`, the star SHALL spin, the island SHALL glow softly and a
tiny "Checking..." label SHALL show under the island.

**R3.6** WHEN every result is true, the star SHALL burst sparkles and a tiny "All N check out" label
(N = results; "It checks out" for one) SHALL show for 5 seconds, then the island goes quiet. The label
SHALL NOT appear when any result is false, misleading or couldn't-check.

**R3.7** WHEN a crew member found a problem (false or misleading), only that member SHALL come out: the
window grows to the alert size, the character rises out of the island, about 110px tall, standing beside
it with a small red "!" above, and a speech bubble in the report's bubble style (name, their `bubble`
text, a "Show me" button). Misleading looks the same as false.

**R3.8** IF several members found problems, THEN they SHALL come out one after another, 5 seconds each,
and the last one stays out. A small "1 of 3" with previous and next arrows SHALL let the person page
through them; paging by hand stops the automatic advance.

**R3.9** The person SHALL be able to send the character back with a close button. The island then shows a
small red "!" over it until the next check; clicking the island brings the character back out.

**R3.10** WHEN the person clicks the island while nobody is out, the window grows to the open size, the
island gets bigger and the crew come out of their places and stand around it, each a little bigger with
their name label. Clicking a member (or their label) SHALL show their latest finding, or their idle line
(the report's), in a bubble. A close button and Escape SHALL shrink it back to the tiny island.

**R3.11** The companion SHALL NOT name a specific agent: it says "Your AI".

**R3.12** WHERE `prefers-reduced-motion` is set, the island SHALL NOT turn or bob and nothing SHALL
spin, pulse or burst; characters, labels and bubbles still appear.

**R3.13** Sound SHALL be off by default. WHEN on, only short soft sounds play: a pop when a character
comes out and a chime when everything is true. No music.

## R4 — State machine (pure)

**R4.1** The modes `quiet`, `watching`, `checking`, `alert` (who is out, which page), `open` (island
clicked) and `allGood`, the problem list and the summary text SHALL live in one pure module
(`packages/companion/src/state.js`) with no Electron, DOM, timers or clock; time is passed in.

**R4.2** The module SHALL ignore a status it has already handled, a malformed status, and a stale one
(a `checking` older than 2 minutes, a `done` older than 30 minutes) when the companion starts. A recent
`done` with problems at start is shown quietly: the island has its red "!" and nobody comes out until
the person clicks it.

**R4.3** A check that never finishes SHALL NOT leave the island checking for ever: after 5 minutes
`checking` falls back to quiet.

**R4.4** WHILE the mode is `open`, status and file events SHALL still be recorded, and closing SHALL return
to the mode they led to.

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

**R5.5** `tinkr init` SHALL print: "The Tinkr island will appear in the bottom-right corner of your
screen the first time your AI finishes. To see it now, run: npx github:Vrinda072/tinkr companion".

**R5.6** The help text SHALL list `companion` and `companion stop`. The root package `files` SHALL
include `packages/companion`. The repo SHALL have `npm run companion`.
