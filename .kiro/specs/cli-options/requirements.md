# CLI options — Requirements

> **Problem:** `tinkr check --message-file reply.md` ignored the mistyped option, printed
> "Read from: no message (only saved checks run)" and exited 0. The person believed their AI's message
> was checked. **Scope:** `packages/cli` (`args.ts`, `bin.ts`, `check.ts`), tests, `dist/tinkr.mjs`.
> No change to judging, hooks written by init, or any package outside the CLI.

EARS keywords: WHEN (event), IF/THEN (unwanted case). Errors go to stderr as one plain line, exit code 1,
and the command does nothing else (no files written, no check run).

**R1 Own options only.** Each command SHALL accept only its own options: `init` (`--tools <list>`, `--local`),
`check` (`--message <file>`, `--app-url <url>`), `companion`, `report`, `uninstall` and `hook` (none).
`--help`/`-h` and `--version`/`-v` SHALL work with any command and win over any other mistake.

**R2 Unknown option.** IF an option is not one of the command's own, THEN the CLI SHALL exit 1 and print
`Unknown option for <command>: <option>.`, a `Did you mean --x?` when the name is close (one contains the other, or
two edits apart), and what the command takes. An option before any command SHALL print
`Unknown option: <option>. Run tinkr --help to see the commands and options.`

**R3 Missing value.** IF a value option has no value (last word, empty `--x=`, or followed by another option),
THEN the CLI SHALL exit 1 with `--message needs a file: tinkr check --message reply.md` (each option has its own example).

**R4 Missing file.** WHEN `check --message <file>` names a file that does not exist or cannot be read, THEN the CLI
SHALL exit 1 with `Can't read <file>: no such file.` (or `it is a folder, not a file`, `permission denied`,
`it could not be opened`) and SHALL NOT run the check.

**R5 Switch with a value.** IF a switch is given a value (`--local=yes`), THEN the CLI SHALL exit 1 with
`--local doesn't take a value: use tinkr init --local.` A switch given twice is accepted.

**R6 Value option twice.** IF a value option is given twice (`--message a.md --message b.md`), THEN the CLI SHALL exit 1
with `--message was given twice. Give it once: ...`. Rule chosen because "last one wins" would again hide a choice from the person.

**R7 Stray words.** IF a command that takes no words gets one (`tinkr check reply.md`), THEN the CLI SHALL exit 1 with
`Unexpected word for check: reply.md.` plus a hint (`To check a saved message, use: tinkr check --message reply.md`;
for `init kiro`, `tinkr init --tools kiro`). `companion` keeps `stop`; `hook` keeps exactly one tool.

**R8 Hooks keep working.** WHEN init writes a hook command (npx, `--local`, or `TINKR_BIN`, for every tool), the CLI
SHALL parse that command without error.

**R9 Unchanged.** An unknown command SHALL still print `Unknown command: <word>` and the help, exit 1. Valid command
lines SHALL behave as before.
