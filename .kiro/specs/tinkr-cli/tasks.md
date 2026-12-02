# Tinkr CLI — Tasks

- [x] 1. Spec (requirements, design, tasks)
- [x] 2. Refactor `apps/web/src/run.ts` and `apps/bot/src/run.ts` into callable `runWebCheck` / `runBotCheck`; outputs unchanged
- [x] 3. `packages/report`: template through `template.ts` so the build can inline it
- [x] 4. Grandma: lazy `import("playwright")`, `ChromiumMissingError` with the one plain line
- [x] 5. `packages/cli`: args, help, config + detection, seed files
- [x] 6. `packages/cli`: tools (detect, merge, remove), init, uninstall
- [x] 7. `packages/cli`: adapters (kiro, claude, codex, gemini), guard
- [x] 8. `packages/cli`: alert text (pure), alert commands, `last-alert.txt`
- [x] 9. `packages/cli`: engine, check, hook, report command, bin
- [x] 10. Build script (esbuild), root `package.json`, `.gitignore`, commit `dist/tinkr.mjs`
- [x] 11. Skill: `skills/tinkr/SKILL.md`, copy under `integrations/kiro-power/skills/tinkr/`
- [x] 12. Tests: adapters (fixtures for four tools), init/uninstall, alert text, guard, config, bundle smoke
- [x] 13. Root `test` and `typecheck` include the CLI
- [x] 14. README "Install" section, `integrations/kiro-power` docs
- [x] 15. Run `npm install`, `npm run build`, `npm test`, `npm run typecheck`, `npm run tinkr`
- [x] 16. End-to-end check in a temp project (four hooks, port 5199)
- [x] 17. `scripts/e2e-cli.sh`: the end-to-end check as a rerunnable script
