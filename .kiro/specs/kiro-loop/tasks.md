# Kiro loop — Tasks

- [x] 1. `scripts/tinkr.mjs` + root `tinkr` script
- [x] 2. Replace the two `.kiro.hook` files with `.kiro/hooks/tinkr.json` (Stop, command, timeout 180)
- [x] 3. `--hook` mode in `scripts/tinkr.mjs` with loop guard (`.tinkr/hook-attempts.json`)
- [x] 4. `scripts/hook-decision.mjs` + `node:test` tests; `test:scripts` npm script, included in root `test`
- [x] 5. Power as Agent Plugin: `plugin.json`, `dev.kiro/INSTRUCTIONS.md`, `dev.kiro/steering/tinkr.md`, skills `check-claims` and `setup-tinkr`; legacy `POWER.md`, `steering/`, `hooks/` removed
- [x] 6. README "Use Tinkr in Kiro"
- [x] 7. Test end to end with the demo bugs (exit 1, then guard exit 2 on the 3rd failure); `npm test`; `npm run typecheck`
