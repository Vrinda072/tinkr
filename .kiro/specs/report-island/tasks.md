# Report island — Tasks

- [x] 1. Spec
- [x] 2. Verifier: optional `checker` and `stepCount`
- [x] 3. Add `three@0.160.0` (exact)
- [x] 4. `map.ts` + table tests
- [x] 5. Template from the mockup, `render.ts`, render tests (escaping, no demo strings, import map)
- [x] 6. `vendor.ts`, `write.ts`, vendor test
- [x] 7. CLI: agent name, writer; report `cli.ts`
- [x] 8. Build (three external), bundle smoke test
- [x] 9. npm install, build, test, typecheck, `npm run tinkr`, inspect `.tinkr/`

## Notes
- Old tests replaced deliberately: `packages/report/src/render.test.ts` (it asserted the old claims-list shape: `v`, `name`,
  `note`, `panel`, `sent`, the headline and the demo badge, none of which exist in the island design).
- `packages/cli/src/bundle.test.ts`: one new assertion that three.js is not bundled.
