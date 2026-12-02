# README and write-up: Design

## Files
- `README.md`: plain headings, short paragraphs, lists, one small text diagram. Media by relative path.
- `KIRO.md`: five-minute read for judges, facts taken from `.kiro/`, `PROJECT_PLAN.md` and the code.
- `scripts/record-gifs.mjs`: `npm run gifs`.
- `docs/media/`: committed outputs.

## Recording
1. Find ffmpeg with `ffmpeg -version`; if missing print one message and exit 0.
2. Serve `docs/` with `node:http` on port 0.
3. Launch Chromium with software GL flags so WebGL works headless.
4. island.gif: open `index.html` at 1280 x 800 with video recording on, wait for the island, click the real
   buttons "Make the AI fib" then "Fix everything". The page is clipped to the hero block.
5. companion.gif: open `island.html?window&mini` in a 240 px frame over a dark editor-like page, post `greet`
   and `problem` messages to the island window.
6. report.png: open `example-report.html`, wait for the scene, screenshot the report area with a tombstone and
   a signpost visible.
7. ffmpeg: trim to the wanted seconds, `fps=12,scale=W:-1`, `palettegen` then `paletteuse` with bayer dither.
   Reduce fps or colours if a file is over its limit.

## Truth rules
Every sentence in the README is checked against `tinkr --help`, `scripts/` and the package code before it is kept.
The Dec 2 story in KIRO.md uses the exact wording the disclosure log supports.
