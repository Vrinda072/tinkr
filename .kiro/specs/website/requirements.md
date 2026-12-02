# Website — Requirements

The official Tinkr website: the approved mockup `design/mockups/website.html`, built into `docs/` so GitHub
Pages can serve it from `main` / `/docs`. Nothing is published by this spec.

## User stories
- As a visitor, I open one page and understand what Tinkr does, see the island, and copy the install command.
- As the builder, I run `npm run site` and `docs/` is rebuilt from the mockups and the real product.

## Acceptance criteria (EARS)

### Output
1. WHEN `npm run site` runs, THE build SHALL write `docs/index.html`, `docs/island.html`, `docs/example-report.html`,
   `docs/404.html`, `docs/og.png`, `docs/.nojekyll`, `docs/evidence/*.png` and `docs/vendor/` (three.module.min.js,
   OrbitControls.js, RoundedBoxGeometry.js).
2. THE `docs/index.html` page SHALL keep the design of `design/mockups/website.html`; only links, paths, metadata and
   copy that overpromised may differ.
3. THE `docs/island.html` page SHALL keep the look and behaviour of `design/mockups/haunted-house.html`, including
   the `?window`, `near` and `mini` modes and the postMessage API (greet, problem, home, roof, celebrate, reset).
4. THE `docs/example-report.html` page SHALL be produced by Tinkr itself (the CLI and the report renderer) from real
   results of the task board demo, with its evidence screenshots and history.
5. THE `docs/404.html` page SHALL use the same style and link to the home page.

### Offline and links
6. THE pages SHALL NOT load three.js from a CDN; every import map SHALL point at `./vendor/`.
7. THE pages SHALL need no network except Google Fonts, and SHALL stay readable with the fallback fonts.
8. THE files `docs/index.html` and `docs/island.html` SHALL NOT contain "localhost" or "127.0.0.1".
9. EVERY local href, src and import in the output SHALL resolve to a file in the output.

### Metadata
10. THE index page SHALL have the title "Tinkr: your AI says it's done. Tinkr checks.", a description, Open Graph tags
    and an Open Graph image `og.png` of 1200x630 pixels, rendered from the hero with Playwright at build time.

### Copy
11. THE website text SHALL match what Tinkr does today (see `README.md` and the latest specs), say "Your AI" for agents,
    use no emojis, and keep the GitHub link `https://github.com/Vrinda072/tinkr` and the install command
    `npx github:Vrinda072/tinkr init`.

### Build behaviour
12. THE build SHALL be deterministic apart from the report's timestamps.
13. THE build SHALL NOT modify `demo/*` or `design/mockups/*`; the demo checks run on a copy in a temp folder.
14. IF Chromium is missing, THEN THE build SHALL stop with one plain line saying how to install it.

### Tests
15. A test SHALL build into a temp folder and check criteria 1, 6, 8 and 9.
16. WHEN `TINKR_RUN_E2E=true`, a browser test SHALL serve `docs/` and check that the island renders in every island iframe (the approved mockup has only the hero one since the laptop picture was dropped),
    "Make the AI fib" shows the alert, the console has no errors, and there is no horizontal scroll at 360px wide.

### README
17. THE README SHALL have a "Website" line pointing at https://vrinda072.github.io/tinkr/.
