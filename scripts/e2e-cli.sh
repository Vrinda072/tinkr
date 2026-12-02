#!/bin/sh
# End-to-end check of the Tinkr CLI in a throw-away project (run `npm run build` first).
#   sh scripts/e2e-cli.sh
# Copies the task board, starts it on port 5199, runs `tinkr init --local`, then pipes a fixture stdin
# into the exact hook command init wrote for each tool, and prints exit codes and stdout/stderr.
set -u
# Hooks run with a fake HOME (for the Kiro session), so tell Playwright where the real browsers are.
case $(uname) in Darwin) PW="$HOME/Library/Caches/ms-playwright";; *) PW="$HOME/.cache/ms-playwright";; esac
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PW}"
REPO=$(cd "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
mkdir -p "$TMP/app" "$TMP/home"
cp "$REPO/demo/taskboard/index.html" "$REPO/demo/taskboard/server.mjs" "$REPO/demo/taskboard/agent-reply.md" "$TMP/app/"
cd "$TMP/app" || exit 1
git init -q . && git add -A && git -c user.email=e@e -c user.name=e commit -qm base
PORT=5199 node server.mjs >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; rm -rf "$TMP"; echo; echo "(server stopped, $TMP deleted)"' EXIT
sleep 1

echo "== tinkr init --local --tools kiro,claude,codex,gemini"
HOME="$TMP/home" node "$REPO/dist/tinkr.mjs" init --local --tools kiro,claude,codex,gemini
echo
node -e '
const fs = require("fs");
const c = JSON.parse(fs.readFileSync("tinkr/config.json", "utf8"));
c.appUrl = "http://localhost:5199";
fs.writeFileSync("tinkr/config.json", JSON.stringify(c, null, 2) + "\n");
const lib = JSON.parse(fs.readFileSync(process.argv[1] + "/apps/web/checks.json", "utf8"))
  .filter((e) => ["survives-refresh", "keyboard-add"].includes(e.id));
const mine = JSON.parse(fs.readFileSync("tinkr/checks.json", "utf8")).filter((e) => e.id !== "example-feature");
fs.writeFileSync("tinkr/checks.json", JSON.stringify([...mine, ...lib], null, 2) + "\n");
' "$REPO"
echo "== tinkr/config.json"; cat tinkr/config.json
echo "== check ids in tinkr/checks.json"; node -e 'console.log(JSON.parse(require("fs").readFileSync("tinkr/checks.json","utf8")).map(e=>e.id).join(", "))'

# The agent's words: the assistant part of agent-reply.md (the lines after "## Assistant").
MSG=$(sed -n '/^## Assistant/,$p' agent-reply.md | tail -n +2)
mkdir -p "$TMP/home/.kiro/sessions/abc123/sess-e2e"
node -e '
const msg = process.argv[1];
const rec = (p) => JSON.stringify({ payload: p });
require("fs").writeFileSync(process.argv[2], [
  rec({ type: "turn_start", turnId: "t1" }),
  rec({ type: "assistant", operationType: "Say", turnId: "t1", content: msg }),
  rec({ type: "turn_end", turnId: "t1" }),
].join("\n") + "\n");
' "$MSG" "$TMP/home/.kiro/sessions/abc123/sess-e2e/messages.jsonl"

stdin_for() { # tool active
  node -e '
const [tool, active, msg, cwd] = process.argv.slice(1);
const a = active === "true";
const j = {
  kiro:   { session_id: "sess-e2e", hook_event_name: "Stop", cwd },
  claude: { session_id: "c1", transcript_path: "/tmp/x.jsonl", cwd, hook_event_name: "Stop", stop_hook_active: a, last_assistant_message: msg },
  codex:  { session_id: "x1", transcript_path: null, cwd, hook_event_name: "Stop", turn_id: "t1", stop_hook_active: a, last_assistant_message: msg },
  gemini: { session_id: "g1", transcript_path: "/tmp/g.json", cwd, hook_event_name: "AfterAgent", timestamp: "2026-12-02T10:00:00Z", prompt: "keep tasks", prompt_response: msg, stop_hook_active: a },
}[tool];
process.stdout.write(JSON.stringify(j));
' "$1" "$2" "$MSG" "$TMP/app"
}

hook_command() { # tool -> the command init wrote
  case "$1" in
    kiro)   node -e 'console.log(JSON.parse(require("fs").readFileSync(".kiro/hooks/tinkr.json","utf8")).hooks[0].action.command)';;
    claude) node -e 'console.log(JSON.parse(require("fs").readFileSync(".claude/settings.json","utf8")).hooks.Stop[0].hooks[0].command)';;
    codex)  node -e 'console.log(JSON.parse(require("fs").readFileSync(".codex/hooks.json","utf8")).hooks.Stop[0].hooks[0].command)';;
    gemini) node -e 'console.log(JSON.parse(require("fs").readFileSync(".gemini/settings.json","utf8")).hooks.AfterAgent[0].hooks[0].command)';;
  esac
}

run_hook() { # tool active
  CMD=$(hook_command "$1")
  echo
  echo "== $1 (stop_hook_active=$2)"
  echo "command: $CMD"
  stdin_for "$1" "$2" | HOME="$TMP/home" sh -c "$CMD" >"$TMP/out.txt" 2>"$TMP/err.txt"
  CODE=$?
  echo "exit code: $CODE"
  echo "--- stdout"; cat "$TMP/out.txt"
  echo "--- stderr"; cat "$TMP/err.txt"
  echo "--- alert text: $(cat .tinkr/last-alert.txt 2>/dev/null)"
}

for TOOL in kiro claude codex gemini; do
  rm -f .tinkr/hook-attempts.json
  run_hook "$TOOL" false
done
echo
echo "##### Loop guard: Claude again with stop_hook_active=true and the same problems (expect: allow)"
rm -f .tinkr/hook-attempts.json
run_hook claude false >/dev/null
run_hook claude true
echo
echo "== files Tinkr wrote"; ls .tinkr
