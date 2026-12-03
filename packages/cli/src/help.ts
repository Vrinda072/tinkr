// Plain-language help text.

export const VERSION = "0.1.0";

export const HELP = `Tinkr ${VERSION}: your AI says it's done. Tinkr checks.

Tinkr reads what your AI agent says it did, tries it on your running app, and tells you
(and the agent) what is true and what isn't.

Usage: tinkr <command> [options]

Commands:
  init        Set up Tinkr in this project: config, checks, skill, and a hook for each AI tool.
                --tools kiro,claude,codex,gemini   only these tools (default: the ones found,
                                                   or all four if none is found)
                --local                            hooks run this copy of Tinkr instead of npx
  check       Check the claims once and show the result.
                --message <file>                   a file with the agent's last message
                --app-url <url>                    use this app URL (localhost only)
  companion   Start the tiny Tinkr island in a corner of your screen. It watches your AI work,
              checks what it says, and a crew member comes out when something is wrong.
              Runs until you stop it.
                companion stop                     stop the island
  doctor      Check this project is ready: your app answers, Chromium is installed, the hooks
              point at a Tinkr that runs, Node is new enough. Exits 1 when something is wrong.
  report      Open the last report (.tinkr/report.html) in your browser.
  hook <tool> What the hooks call (kiro, claude, codex or gemini). Reads the tool's JSON
              from stdin. You don't run this yourself.
  uninstall   Remove what init added (hooks and skill files). Keeps tinkr/ and .tinkr/.

Options:
  --version, -v   Print the version.
  --help, -h      Print this help.

Exit codes:
  0   Fine. A false claim is a normal result, not an error.
  1   Tinkr itself crashed, or the command was used wrongly.

Browser checks run only on localhost and 127.0.0.1.
If Chromium is missing, run: npx playwright@1.63 install chromium
`;
