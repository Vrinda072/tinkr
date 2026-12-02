# README and write-up: Requirements

> **One sentence:** the repo front page (README.md), the Kiro write-up (KIRO.md) and three media files
> (docs/media/island.gif, companion.gif, report.png) explain Tinkr to judges and to people who have never coded.
>
> **Scope:** README.md, KIRO.md, scripts/record-gifs.mjs, `npm run gifs`, docs/media/. Out of scope: product
> behaviour, `demo/`, `design/mockups/`, the website layout.

EARS keywords: WHEN (event), IF/THEN (unwanted case), WHILE (state), WHERE (feature present).

## README.md
1. The README shall open with the name, the line "Your AI says it's done. Tinkr checks.", the website link
   https://vrinda072.github.io/tinkr/ and the hero GIF.
2. The README shall state the problem in two or three sentences without technical terms.
3. The README shall give the install command, what it adds, the commands `tinkr companion`, `tinkr check`,
   `tinkr report` and `tinkr uninstall`, and the requirements (Node 20+, the Chromium command).
4. The README shall describe the island, the alert, the report and the proof going back to the AI, with the
   companion GIF and a report screenshot.
5. The README shall list the built-in checks and show one example of `tinkr/checks.json`.
6. The README shall explain why the results can be trusted, using only behaviour the code has today.
7. The README shall explain the Skeleton Crew shape: shared template, two apps in two folders, one example each.
8. The README shall include a repo map, the commands to test and run the demo, a "Built with Kiro" section linking
   KIRO.md, the MIT license and credits matching the disclosure log.
9. IF a command or claim in the README cannot be confirmed by running it or reading the code, THEN the README shall
   not include it.
10. The README and KIRO.md shall contain no emojis, check marks or decorative symbols.

## KIRO.md
11. KIRO.md shall list every spec in `.kiro/specs/` with one line each and trace one requirement through design,
    task, code and test.
12. KIRO.md shall describe the Stop hook, the steering files, the Kiro Power, real property-based tests, and the
    headless runs, with the run count taken from PROJECT_PLAN.md.
13. WHERE the disclosure log differs from a remembered story, KIRO.md shall follow the log.

## Media
14. WHEN `npm run gifs` runs, the script shall serve `docs/` on a free local port, record the website island and the
    mini island with Playwright, and encode with ffmpeg using a palette pass.
15. IF ffmpeg is not installed, THEN the script shall print a clear message and exit 0 without changing files.
16. The outputs shall be island.gif (800 px wide, about 8 to 10 s, under 6 MB), companion.gif (about 6 s, under 3 MB)
    and report.png showing a tombstone and a signpost.
