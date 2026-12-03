# CLI options — Design

- `args.ts` holds a table `COMMANDS`: for each command its options (name, switch or value, usage text, "needs" text,
  example) and an optional hint for a stray word. `parseArgs(argv)` stays pure and now returns `error?: string`.
- One walk over argv. The first non-option word is the command. A value option takes the next word unless that word
  looks like an option. Only the first mistake is kept. Help/version flags clear any mistake except a value given to
  them (`--help=x`). An unknown command is left to `bin.ts`.
- Did you mean: option name starts with, or is started by, the typed name (3+ letters), else edit distance <= 2.
  Only the command's own options are suggested.
- `bin.ts` prints `args.error` to stderr and returns 1 before anything else. For `check --message`, `check.ts`
  `messageFileProblem(file)` reads the file first and reports `Can't read <file>: <why>.`; `runCheck` is untouched.
- `help.ts` already lists every command and option; no change.
- Hooks: the parse test splits each command from `hookCommand` / `TOOL_DEFS[tool].install` (npx, `node <path>`,
  quoted path with a space, `TINKR_BIN`-style prefix) and parses `hook <tool>`.
- Tests: `args.test.ts` (table), `bin-options.test.ts` (runs `dist/tinkr.mjs`, so build first).
