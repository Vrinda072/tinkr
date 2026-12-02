# Tinkr companion — Design

## Pieces

```
packages/report/src/status.ts     pure builders + atomic safe writer (the contract)
packages/cli/src/engine.ts        writes "checking" (via onClaims) and "done"
apps/{web,bot}/src/run.ts         npm run tinkr path: write "checking"; report cli writes "done"
packages/cli/src/companion.ts     start / stop / ensure (pid file, detached npx electron)
packages/companion/
  main.cjs                        Electron entry; loads src/app.js, hands it `require("electron")`
  preload.cjs                     contextBridge: onStatus, onFiles, setInteractive, openReport, ...
  src/state.js                    pure state machine (tested)
  src/paths.js                    pure: ignore rules, window sizes and bounds, drag (tested)
  src/settings.js                 pure: the saved island position (tested)
  src/layout.js                   pure: where the island and crew go per size (tested)
  src/watch.js                    debouncer (injected timers) + recursive fs.watch glue
  src/icon.js                     gold star PNG drawn at runtime (tested)
  src/app.js                      window, tray, IPC, drag, settings, status + file watching
  renderer/                       the island and crew (see "Renderer")
```

## Status file

`.tinkr/status.json`, ignored by git with the rest of `.tinkr/`. Both shapes are in R1.
`buildCheckingStatus(claims, now)` and `buildDoneStatus(files, {fixing, now})` are pure. `writeStatus`
writes `.status.json.<pid>.<n>.tmp` and renames it. `recordStatus(build, write)` wraps both in a
try/catch and returns a boolean, so a failing status never fails a check. `whoForClaim` mirrors
`whoFor` for claims that have no result yet.

The engine passes `onClaims` to `runWebCheck` / `runBotCheck`, which calls it after the claims are
built and before verification. With a bot present the checking status is refreshed once with web and
bot claims together. `truth.total` counts judged results only, the same rule as the truth score.

A hook that lets the agent stop with problems left calls `setFixing(false)` on the status.

## State machine (`state.js`)

State is a plain object; every function returns a new one. Time is an argument.

Modes: `quiet`, `watching`, `checking`, `alert`, `open`, `allGood`. While `open`, `after` holds the mode to go
back to, and status and file events update `after` instead of `mode`.

| Event | Effect |
|---|---|
| `onStatus(s, status, now, {initial})` | `checking`: clear results and problems, mode checking. `done`: `problems` = one entry per crew member with a false or misleading result (their `bubble`); any problem gives `alert` (page 0, auto on, pop cue); all true gives `allGood` (5s, burst, chime cue); otherwise `quiet`. Duplicate (`phase`+`at`) ignored. `initial` loads a recent `done` silently: problems give `alert` with `dismissed`, so only the island "!" shows. |
| `onFiles(s, now)` | Not while checking. Sets `watchUntil` (8s). From quiet or allGood the mode becomes `watching`; in alert or open only the star pulse changes. |
| `onIslandClick(s, now)` | In alert with the character sent away: bring them back (auto paging off). In alert with someone out: nothing. Otherwise: `open`. |
| `onClose(s, now)` | Alert: send the character back (`dismissed`, island "!"). Open: back to `after`. Escape and both close buttons use it. |
| `onPage(s, delta, now)` | Alert only: previous or next problem, clamped, stops automatic paging. |
| `onClick(s, who, now)` | Open only: a bubble with their problem, finding or idle line for 4s. |
| `tick(s, now, {hovering})` | Ends watching and allGood, pages automatically every 5s (the last one stays), times out checking after 5 minutes, ends the click bubble (held while the pointer is on a "Show me" bubble). |
| `view(s, now)` | `size` (tiny, alert, open), `pulse`, `spin`, `glow`, `sparkle`, `burst` counter, `label`, `out` (who stands outside the island), `card` (name, text, "n of m", can prev/next), `islandBang`, `bang`, `bubble`, `cue` (sound and counter). |

Summary text: `All N check out` only when every result is true. The "!" on the island stays from the moment the
character is sent away until the next `checking` status.

## Window and input

`paths.js` holds the sizes (tiny 200 x 200, alert 420 x 340, open 520 x 420) and `windowBounds`, which hangs the
window up and to the left of an anchor (its bottom-right corner) and keeps it inside the work area. The
default anchor is 24px in from the primary work area's corner. Dragging calls `dragAnchor`; the anchor is saved
by `settings.js` (`companion-settings.json` in `app.getPath("userData")`) and checked with `anchorOnScreen` on start.

Main creates a `BrowserWindow` (`transparent`, `frame:false`, `hasShadow:false`, `skipTaskbar`, `focusable:false`
so a click never steals focus from the editor, always on top at the `screen-saver` level,
`setVisibleOnAllWorkspaces(true, {visibleOnFullScreen:true})`, `app.dock.hide()`). The renderer tells main the
size it needs (`tinkr:size`). The window only shrinks after every character is back in the island. Only while open
does main make the window focusable, so Escape reaches the page.

The renderer raycasts the island (invisible shapes on their own layer), the star and the characters who are out,
and checks `elementFromPoint` for `[data-hit]` elements on every pointer move. It sends `interactive` only when
the answer changes; main then calls `setIgnoreMouseEvents(!interactive, {forward:true})`. A press on the island
that moves more than 4px drags the window (`tinkr:drag`, `tinkr:drag-end`); otherwise it is a click.
Linux cannot forward moves, so there the window takes clicks only while a bubble is on screen.

## Renderer

```
renderer/kit.js        M, glow, mesh, group, canvasTex, pumpkin (copied from the template)
renderer/island.js     rock and lawn, trees, pond, pumpkin patch, hit shapes, where each member lives
renderer/buildings.js  house, tower, graveyard and crypt
renderer/crew.js       the six characters and the "!" sprite
renderer/stage.js      transparent canvas, island scene (orthographic, tilted), crew scene (pixel units)
renderer/sparkles.js   the burst from the star
renderer/ui.js         label, island "!", the card, name labels, bubble
renderer/input.js      pointer, drag, Escape
renderer/main.js       the loop
src/layout.js          where the island and the crew go per size (pure, tested)
```

The scene code is copied from `template.html`, not imported. Left out: sky, moon, clouds, rain, lightning, sky
lanterns, lantern posts, floating islets, leaves, the witch, string lights, fog, bats, smoke, flagstones, point
lights and shadows. Windows, the crypt door and the star keep their emissive glow. The house has no interior at
this size, so Grandma stands on the porch.

A character who comes out is moved from the island into the pixel scene and tweened from its place on the
island (projected live, so it follows the turning island) to its slot, growing from island scale to 55px per
unit (about 110px tall) beside the island, or 40px per unit around the open island. The star always stays above the
island (drawn 2.4 times larger) unless it is the one with the problem.

## Loading three.js

Main resolves the `three` package with `require.resolve` from the companion folder (hoisted
`node_modules`, also inside an `npx` install) and gives the renderer an import map of `file://` URLs
for `three` and `RoundedBoxGeometry`. If a file is missing nothing is drawn and the tray still
works. Nothing is fetched from the network.

## Why plain JavaScript, no Electron dependency

GitHub installs stay light. Electron runs through `npx --yes electron@33.2.1`, cached after the
first start. The pid file holds the launcher's pid until Electron starts, then Electron's own pid.
Stop signals the process group first, then the pid, and only when `ps` says the command looks like
npx or electron.

The page tells main it is listening (`tinkr:ready`) before main sends the status that already exists
(`initial: true`, shown silently) and starts the watchers, because the page's modules load after
`did-finish-load`. `TINKR_COMPANION_SHOT=<file>` is a developer hook: save a PNG of the window and quit
(`TINKR_COMPANION_SHOT_CLICK=x,y` clicks there first, to see the alert or open view).
