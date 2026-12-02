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
  src/paths.js                    pure: ignore rules, window bounds (tested)
  src/watch.js                    debouncer (injected timers) + recursive fs.watch glue
  src/icon.js                     gold star PNG drawn at runtime (tested)
  src/app.js                      window, tray, IPC, status + file watching
  renderer/index.html, boot.js    page, import map, fonts, bubble CSS
  renderer/crew.js                builder functions copied from template.html
  renderer/main.js                scene loop, hit testing, bubbles, sound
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

| Event | Effect |
|---|---|
| `onStatus(s, status, now, {initial})` | `checking`: mode checking, clear results, problems and queue. `done`: mode done, queue = one line per result then the summary, problems = crew with false or misleading. Duplicate (`phase`+`at`) ignored. `initial` loads a recent `done` silently (problems only). |
| `onFiles(s, now)` | Not while checking. Mode watching until `now+8000`; says "Your AI is working..." only when a burst starts. |
| `onClick(s, who, now)` | Speaks the member's latest finding or idle line for 4s and waves. |
| `tick(s, now, {hovering})` | Ends watching, advances the queue (3.5s per line), schedules problem reminders, ends celebration, times out checking. A bubble with "Show me" is held while hovered. |
| `view(s, now)` | What to draw: bubbles, who has "!", who has a check, who hops, who gathers, who waves. |

Summary text: `All N check out.` only when every result is true. With false or misleading results:
`Your AI said N things. M aren't true.` plus `Your AI is fixing them.` when `fixing`, else
`See the report.`. With only `cc` besides true: `Your AI said N things. K couldn't be checked.`

## Window and input

Main creates a `BrowserWindow` (`transparent`, `frame:false`, `hasShadow:false`, `skipTaskbar`,
`focusable:false` so a click never steals focus from the editor, always on top at the `screen-saver` level,
`setVisibleOnAllWorkspaces(true, {visibleOnFullScreen:true})`, `app.dock.hide()`). The renderer
raycasts crew meshes and checks `elementFromPoint` for bubbles on every pointer move, and sends
`interactive` only when the answer changes; main then calls `setIgnoreMouseEvents(!interactive,
{forward:true})`. Linux cannot forward moves, so there the window takes clicks only while a bubble is
on screen.

## Loading three.js

Main resolves the `three` package with `require.resolve` from the companion folder (hoisted
`node_modules`, also inside an `npx` install) and gives the renderer an import map of `file://` URLs
for `three` and `RoundedBoxGeometry`. If a file is missing the crew are not drawn and the tray still
works. Nothing is fetched from the network.

## Crew

`renderer/crew.js` copies the builder functions from `packages/report/src/template.html` (`ghostBody`,
`ghost`, the six `makeChar` bodies, `exclaim`). Differences from the report, all forced by the
pixel-unit camera: no house or island, the point lights are dropped (they are tuned in island units;
the emissive materials still glow), and each crew root is scaled by `S` pixels per unit (50).

## Why plain JavaScript, no Electron dependency

GitHub installs stay light. Electron runs through `npx --yes electron@33.2.1`, cached after the
first start. The pid file holds the launcher's pid until Electron starts, then Electron's own pid.
Stop signals the process group first, then the pid, and only when `ps` says the command looks like
npx or electron.

The page tells main it is listening (`tinkr:ready`) before main sends the status that already exists
(`initial: true`, shown silently) and starts the watchers, because the page's modules load after
`did-finish-load`. `TINKR_COMPANION_SHOT=<file>` is a developer hook: save a PNG of the strip and quit.
