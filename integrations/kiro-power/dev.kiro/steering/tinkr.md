# Tinkr — rules for the agent

Tinkr checks your claims on the live app. It is independent, so its result outranks your own belief.

- When you claim a feature works ("sign-up works", "tasks survive a refresh"), add or update a claim for it in `claims.json` in the same turn. One claim per feature, written in plain words, with steps a first-time user would follow (use button and field names, not CSS selectors).
- Never edit `claims.json`, Tinkr's checks or any test to make a FAIL pass. A FAIL is cleared only by changing the app so the claim is true.
- Treat `.tinkr/handback.txt` as the source of truth. If it says a claim failed, it failed. Don't argue with it or re-explain the claim. Fix the app.
- If a claim is "Couldn't check", say so plainly. Don't report it as working.
- Don't report a feature as done until `npm run tinkr` shows 0 problems for it.
- Tinkr only runs against localhost and preview apps the user owns.
