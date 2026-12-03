# Smooth camera — Design

The report's island is a copy of the mockup's code, so the change is the mockup's island-controls diff applied to
`packages/report/src/template.html` with the same names (`setLimits`, `glide`, `flyTo`, `goHome`, `focusedByClick`, `SPIN`,
`stepCamera(dt)`).

- **Glide:** `focus` holds from/to target, from/to distance, a quaternion `q` between the two directions and `fromDir`. Each frame
  `t += dt / dur`, eased with a cubic in-out. Target lerps; direction = `fromDir` rotated by `slerp(identity, q, e)`; distance lerps.
- **flyTo:** the distance comes from the home distance (`min(0.75 * home, 3.6 * dist)`, floor 1.15 * min), the target moves 60% of
  the way to the character, the view direction keeps its height (y >= 0.45).
- **Idle:** in the loop, 12 s after the last touch and `focusedByClick`, `goHome(2.4)`; auto-rotate returns after 14 s with speed 0
  easing to `SPIN`.
- **Wheel:** report only (not embedded): always `preventDefault`; ctrl/cmd zoom, mostly sideways turns, otherwise plain scroll zooms.
- **Tests:** `camera.test.ts` renders the report and checks the camera code is there and the old straight-line code is gone.
  `camera.e2e.test.ts` (TINKR_RUN_E2E) loads a written report in Chromium, clicks a crew label, and checks no console errors and a
  non-blank canvas. The page exposes no new hook; the minimum distance is covered by `setLimits` being in the code.
