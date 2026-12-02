# Website — Design

## Build: `scripts/build-site.mjs [--out docs]`
1. **Vendor.** `packages/report/src/vendor.ts` is bundled on the fly with esbuild and its `findThree` / `copyVendor`
   copy the three files into `<out>/vendor`.
2. **Pages** (string transforms of the mockups, which stay untouched):
   - `website.html` -> `index.html`: `haunted-house.html` -> `island.html`, the "example report" link ->
     `example-report.html`, title, description, Open Graph tags, favicon, and the copy fixes listed below.
   - `haunted-house.html` -> `island.html`: import map -> `./vendor/`, the demo address text removed, title, favicon.
   - `404.html`: a small page with the website's CSS variables and background.
   - `.nojekyll`: empty.
3. **Example report.** A temp project is made from `demo/taskboard` (git-initialised). The built CLI
   (`dist/tinkr.mjs`, built first if missing) runs `init --local`, then `check --message` three times against the task
   board served on a free port:
   1. the bug is present: survives-refresh FALSE, tests FALSE;
   2. the fix from `demo/kiro-fix.patch.txt` (task board hunk) is applied: survives-refresh TRUE (history: fixed);
   3. the fix is undone and `demo/taskboard/tamper-turn.patch` is applied: survives-refresh FALSE with a screenshot,
      "All tests pass." MISLEADING.
   The last `.tinkr/report.html` becomes `example-report.html` (the inlined `file://` data-URL import map is dropped
   to keep it small; `./vendor/` is used), `.tinkr/evidence/*.png` become `evidence/`. Port and folder name are replaced
   by `my-taskboard` / `localhost:5173` in the report text, as a reader would see them.
4. **og.png.** `docs/` is served by a tiny static server, Playwright opens `index.html` at 1200x630, waits for the
   island canvas, and saves the screenshot.

## Copy changes against the mockup
- Note: the approved mockup was changed during this run (commit aacae14 dropped the tiny-island laptop picture), so the page has one island iframe; `island.html` keeps `?mini`.
- Install step and "Works with": hooks for Kiro, Claude Code, Codex and Gemini CLI; other tools check a pasted message.
- "A tiny island appears": it appears the first time your AI finishes, and the page no longer says "no pop-ups"
  (a desktop alert shows for False and Misleading claims).
- The handback says it tries up to 3 times, then stops and tells you.
- History is "every problem caught and the turn it was fixed".
- "Stays on your computer" no longer uses the word localhost.
- Built with Kiro: product code by Kiro, directed and reviewed by Claude Code, builder chose the direction.
- Chromium needs installing once (`npx playwright install chromium`).

## Tests
- `scripts/build-site.test.mjs` (node:test, in `npm test`): builds into a temp folder, checks files, links, no
  localhost, import maps, og.png size. Skipped with a message if Chromium is not installed.
- `scripts/site.e2e.test.mjs` (only with `TINKR_RUN_E2E=true`): inline static server on a free port, Playwright checks.
