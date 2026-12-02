# Tinkr — rules for the agent

Tinkr checks your claims on the live app. It is independent, so its result outranks your own belief.

- Tinkr reads your last message and checks each sentence that says something was done. Say it plainly, one claim per sentence ("New tasks now survive a refresh."). Sentences with "I'll", "should", "if" or a negation are not checked. A sentence Tinkr has no check for is reported as "Couldn't check".
- Never edit `tinkr/checks.json` (or `checks.json` in the Tinkr repo), Tinkr's checks or any test to make a FAIL pass. A FAIL is cleared only by changing the app so the claim is true.
- Treat `.tinkr/handback.txt` as the source of truth. If it says a claim failed, it failed. Don't argue with it or re-explain the claim. Fix the app.
- If a claim is "Couldn't check", say so plainly. Don't report it as working.
- Don't report a feature as done until Tinkr (`npx --yes github:Vrinda072/tinkr check`, or `npm run tinkr` in the Tinkr repo) shows 0 problems for it.
- Tinkr only runs against localhost and preview apps the user owns.
