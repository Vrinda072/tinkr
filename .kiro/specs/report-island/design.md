# Report island — Design

- `packages/verifier`: `Result.checker?` (the checker's `kind`, set in `verify`), `ResultEntry.checker?` and
  `ResultEntry.stepCount?` (steps planned by the check, counted from `claim.check.steps` when it is an array, so
  "step 6 of 6" is true). Both optional; judging is untouched.
- `src/map.ts` (pure): `whoFor(entry)`, `voiceFor`, `bubbleFor`, `mapEntry(entry)`, `starIdle(claims)`.
  Uses `tamperSummary` and `relativeToReport`. Keyboard-only = at least one "Press"/"Type" step and no "Click"/"Fill" step.
- `src/template.html`: the mockup. Two scripts: a classic script (data, `CREW`, icons, report drawing, click handler; calls
  `window.tinkrGreet` when the scene exists) and the module script (three.js scene), so the report shows if three fails.
  The module reads the same globals. Placeholders: `__IMPORTMAP__`, `__DATA__`, `__TITLE__`.
- `src/render.ts`: `renderReport(files, opts)` (pure). Options: `project`, `appUrl`, `agent`, `vendor` (boolean).
  Injects `safeJson({ agent, project, appUrl, claims, starIdle })`.
- `src/vendor.ts` (node only): `findThree()`, `copyVendor(dir)` -> boolean, `inlineVendor(dir)` -> data: URL map. `src/write.ts`: `writeReport(files, opts, dir)`
  copies the vendor files, renders with `vendor` set accordingly, writes `report.html`. Used by the CLI engine and `cli.ts`.
- `packages/cli`: `EngineInput.agent`; `hook.ts` passes `AGENT_NAME[tool]`, `check.ts` passes "Your AI".
  `scripts/tinkr.mjs` runs `@tinkr/report` whose cli reads `--agent` / `TINKR_AGENT` (default "Your AI") and uses the folder name.
- `scripts/build.mjs`: `three` external; the template is still inlined.

## Decisions
- `CREW.owl.idle` and `CREW.star.idle` held demo numbers in the mockup. Owl becomes a plain description of its job; the star's
  line is built from the real counts (`starIdle`).
- Only addition to the mockup CSS: `.sub.ok` (green when nothing is wrong), because the mockup's sub line is always red.
- Chrome blocks ES module imports from `file://` (measured: CORS errors, blank island). So the import map is chosen in the page:
  `#tinkr-imports` holds `imports` (./vendor or jsDelivr) and, when the vendor copy exists, `inline` (the same three files as
  `data:` URLs, about 1 MB). A tiny classic script writes the real `<script type="importmap">`, using `inline` on `file://`.
  Served over http(s) the page uses ./vendor. Measured after the change: the island renders from file:// with no page errors.
- "Fixing" is claimed only when the agent is known; a plain check says where the details are.
