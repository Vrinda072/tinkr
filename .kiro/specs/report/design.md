# Report — Design

- `src/template.html`: copy of the mockup with placeholders (`__PROJECT__`, `__HEADLINE__`, `__DATA__` ...) and a script that draws the list and detail from `#tinkr-data`.
- `src/map.ts`: pure mapping `ResultEntry -> ReportClaim` (verdict key, steps, screenshot, panel, handback via `buildHandback`).
- `src/render.ts`: fills the template; escapes HTML and `<` in JSON.
- `src/cli.ts`: reads results files, writes `.tinkr/report.html`.
- Bot ghost: the mockup has no Trickster sprite, so Grandma is used. The walking ghost, "Play the steps" and re-run buttons are removed (static file, real screenshot).
- App URL is not in results files; it comes from `opts.appUrl` (default `localhost:5173`).
