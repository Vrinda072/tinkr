# Report island — Requirements

> **One sentence:** the report Tinkr writes (`.tinkr/report.html`) becomes the approved haunted-island design
> (`design/mockups/haunted-house.html`), showing the real results instead of demo data.
>
> **Scope:** `packages/report` (template, map, render, writer), `packages/verifier` (two optional result fields),
> `packages/cli` (agent name, writer), `scripts/build.mjs`, root `package.json` (three.js).
> Out of scope: any change to the look, the scene, the crew, the music or the controls; `demo/`; the mockup file.
> Supersedes the template and map parts of `.kiro/specs/report/` (the old claims-list layout).

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present).
Verdict keys: `false` (FAIL), `misleading` (MISLEADING), `true` (PASS), `cc` (COULDNT_CHECK).
Crew keys: `grandma`, `listener`, `owl`, `trickster`, `thief`, `star`.

## R1 — Template
**R1.1** The template SHALL be the mockup's HTML, CSS and scene code unchanged, except that the demo `REPORT` constant and the
per-claim data are replaced by one JSON block injected the way the old template injected its data.
**R1.2** `CREW` (names, colours, places, idle lines) SHALL stay in the template.
**R1.3** The island text SHALL read "The crew checked `<project>` on `<app url>`" with the real project folder name and app URL.
**R1.4** The agent name SHALL be "Kiro", "Claude", "Codex" or "Gemini" for a hook, and "Your AI" for a plain `tinkr check`
(the same names as the desktop alert). It is used wherever the mockup says "Kiro".
**R1.5** WHERE the agent is "Your AI", the line "`<agent>` got all of this and is fixing it." SHALL NOT claim it is fixing;
it SHALL say the details are in `.tinkr/handback.txt`. The line SHALL appear only for False and Misleading claims.
**R1.6** The injected JSON SHALL escape `<`, U+2028 and U+2029 so claim text can never close the script; all text drawn from
the data SHALL be HTML-escaped.
**R1.7** The report text (claims, places, candles) SHALL render even when three.js fails to load.
**R1.8** The template SHALL stay inlined in `dist/tinkr.mjs`.

## R2 — three.js without the internet
**R2.1** The root `package.json` SHALL list `three` at exactly `0.160.0` in `dependencies`.
**R2.2** WHEN the report is written and the three files can be found, the writer SHALL copy `three.module.min.js`,
`OrbitControls.js` and `RoundedBoxGeometry.js` into `.tinkr/vendor/`, and the import map SHALL point at `./vendor/...`.
**R2.3** IF any of the files can't be found or copied, THEN the import map SHALL use the jsDelivr URLs of the mockup and
the report SHALL still be written.
**R2.4** The bundle SHALL keep `three` external.
**R2.5** The Google Fonts link SHALL stay; the CSS font fallbacks keep the page readable offline.

## R3 — Data mapping (`map.ts`, pure)
**R3.1** One claim per `ResultEntry`: `id, verdict, said, who, voice, bubble, steps, noticed, shot`.
**R3.2** Verdict: FAIL→`false`, MISLEADING→`misleading`, PASS→`true`, COULDNT_CHECK→`cc`.
**R3.3** `who`, in this order: COULDNT_CHECK without a checker → `star`; bot entry → `thief`; web TESTS (inspector) entry →
`trickster` if MISLEADING else `owl`; web entry whose steps use Press/Type and no Click/Fill → `listener`; other web → `grandma`.
**R3.4** `voice` SHALL be first person, plain, and built only from evidence:
Grandma FAIL "I tried it on your live app. It went wrong at step N of M: ..." (Expect/See steps become "“X” wasn’t there any more."
/ "“X” wasn’t there."; other steps are quoted); Listener PASS "I used only the keyboard and it worked."; Night Owl
"I ran your tests: 1 failed, 2 passed."; Trickster MISLEADING "They pass, but only because this turn " + tamper summary + ".";
Thief FAIL "I peeked at what the bot saved. It says Wednesday, not Friday."; other PASS "I tried it on your live app and it worked.";
COULDNT_CHECK the entry's reason.
**R3.5** `bubble` SHALL be at most 60 characters.
**R3.6** `steps` SHALL be the step items in order as `[ok|bad, description]`. `noticed` SHALL be the clue texts (max 5) plus, for
MISLEADING, one line per tamper item ("Skipped this turn: …", "Loosened this turn: …"). `shot` SHALL be the screenshot path
relative to `.tinkr/` with a plain alt text, or null.
**R3.7** The mapping SHALL NOT invent facts: where evidence is missing, the line says less, never more.
**R3.8** `ResultEntry` MAY gain optional fields (`checker`, `stepCount`); older results files SHALL still parse.

## R4 — Report layout
**R4.1** False and Misleading claims SHALL be tombstones, True claims signposts, Couldn't check claims fog lines, any number of each.
**R4.2** One candle per judged claim (not Couldn't check), lit when True; truth score = True / judged.
**R4.3** Every crew member SHALL appear on the island. The "!" and the popping SHALL show only for crew with a False or
Misleading claim. Crew with no claim use their idle line.
**R4.4** WHEN one crew member has several problems, their bubble SHALL use the claim being opened.
**R4.5** WHEN there are no claims, the report SHALL show the island and "Nothing to check this turn." instead of candles and places.
**R4.6** A place section with no claims SHALL be left out.

## R5 — Where it is written
**R5.1** `tinkr check`, the hooks, `npm run tinkr` and `tinkr report` SHALL all produce this report through one writer.
**R5.2** `dist/tinkr.mjs` SHALL be rebuilt and its smoke test SHALL pass.
