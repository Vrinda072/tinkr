# Smooth camera — Requirements

> **One sentence:** the report's island camera behaves like the approved one in `design/mockups/haunted-house.html`: calm, never
> too close, never abrupt.
>
> **Scope:** `packages/report/src/template.html`, its tests, `dist/tinkr.mjs`. Out of scope: layout, tombstones, signposts,
> history, crew, bubbles, `demo/`, `design/`, `docs/`. The report is never embedded, so the embedded-only parts of the mockup
> (zoom tip, page scroll, `pan-y`) are not ported.

EARS keywords: WHEN (event), WHILE (state), IF/THEN (unwanted case).

## R1 — Calm controls
**R1.1** The island controls SHALL use damping 0.05, rotate speed 0.55, zoom speed 0.7 and polar angle 0.3 to 1.3.
**R1.2** `setLimits()` SHALL set the minimum distance to 0.34x and the maximum to 1.3x of the home distance, and SHALL run again
whenever the home view changes (small screens).
**R1.3** WHILE the island auto-rotates, its speed SHALL ease up to 0.35 and SHALL NOT start at full speed.
**R1.4** The canvas SHALL show a grab cursor, and a grabbing cursor while pressed.

## R2 — Glides
**R2.1** WHEN the camera moves to a place, it SHALL ease in and out, swing around the island on an arc (a quaternion slerp of the
direction with an eased distance) and never pass through it.
**R2.2** The duration SHALL grow with the turn and the change of distance, up to 2.2 s.
**R2.3** WHEN a crew member or the house is clicked, the camera SHALL lean in from the home distance (at most 0.75x of it, never
closer than 1.15x the minimum), so repeated clicks never get closer.
**R2.4** WHEN the house is clicked, the roof SHALL open with the same gentle lean.
**R2.5** WHEN the home button is pressed, the camera SHALL glide home.
**R2.6** WHEN the view came from a click and nothing has been touched for 12 s, the camera SHALL drift back home.

## R3 — Frame-rate independence
**R3.1** Zoom and turn smoothing SHALL use `1 - exp(-dt * k)` in `stepCamera(dt)`, so the feel is the same at any frame rate.

## R4 — Input
**R4.1** WHEN the person scrolls, the island SHALL zoom with factors 0.003 per unit, with deltas clamped to +-60.
**R4.2** WHEN a ctrl or cmd wheel (pinch) arrives, the island SHALL zoom (0.01 for ctrl). WHEN the swipe is mostly sideways, it SHALL turn.
**R4.3** The buttons SHALL zoom by 0.78 / 1.28 and turn by 0.6; the + and - keys SHALL zoom by 0.82 / 1.22.

## R5 — Reduced motion
**R5.1** WHILE reduced motion is on, moves SHALL jump (no glides), zoom and turn SHALL apply at once, and the island SHALL NOT auto-rotate.
