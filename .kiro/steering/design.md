---
inclusion: fileMatch
fileMatchPattern: ["apps/**", "packages/report/**", "design/**"]
---

# Tinkr — Design

**The approved design (chosen Dec 2) is the soft 3D haunted island:
`design/mockups/haunted-house.html`.** The report Tinkr writes (`packages/report/src/template.html`)
is that mockup with the real results injected; the mockup is the source of truth for the look.
`DESIGN.md` and `design/mockups/report.html` describe the earlier navy pixel report and are kept for
history only. `design/mockups/pixel-quest.html` is the 8-bit direction that was explored and not
chosen.

## Rules that matter most
- One night scene: a floating island the person can turn and zoom (drag, swipe, pinch, scroll, the
  four buttons, + / - and arrow keys), under the same purple night sky as the report text below or
  beside it, so they read as one place.
- The crew live on the island and each has a place and an activity: Grandma on the couch in the
  house (the roof lifts), the Night Owl on the tower, the Thief by the crypt, the Listener on the
  dock, the Trickster in the pumpkin patch, the Tinkr star high above. Click anyone to have them
  wave and say what they found. Only crew with a False or Misleading claim show the red "!".
- Report: false and misleading claims are tombstones, true claims are wooden signposts, unchecked
  claims sit in fog; candles for the truth score. The crew speak in their own plain words, built
  only from evidence.
- Never name a specific agent to the person: the report and alerts say "Your AI".
- Display type Grenze Gotisch, body Atkinson Hyperlegible Next, Atkinson Hyperlegible Mono for paths.
  No emojis. Verdict colours mark outcomes only (True green, False rose, Misleading amber,
  Couldn't check slate).
- Motion stops under reduced motion; music only plays after the person presses "Play spooky music".
- Tinkr checks other apps for accessibility, so its own UI must pass its own Listener: readable
  contrast, full keyboard use (crew labels are buttons), visible focus, no horizontal scroll at 360px.
