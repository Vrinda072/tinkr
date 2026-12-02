// Where the agent's last message comes from, in order:
//   1. --message <path>        a transcript file (markdown or JSONL)
//   2. TINKR_KIRO_SESSION=<id> the Kiro CLI session (set by scripts/tinkr.mjs --hook)
//   3. demo/taskboard/agent-reply.md, when it exists
//   4. nothing: only saved checks run

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fromKiroSession, fromText, fromTranscript } from "@tinkr/claims";

export const DEMO_REPLY = "demo/taskboard/agent-reply.md";

export interface Message {
  text: string | null;
  /** Plain words for the output: where the text came from. */
  source: string;
}

export function messageArg(argv: string[]): string | undefined {
  const i = argv.indexOf("--message");
  return i >= 0 ? argv[i + 1] : undefined;
}

export async function readWebMessage(argv: string[], env: NodeJS.ProcessEnv): Promise<Message> {
  const file = messageArg(argv);
  if (file) {
    const text = await fromTranscript(file);
    return { text, source: text === null ? `${file} (no assistant message found)` : file };
  }
  const session = env.TINKR_KIRO_SESSION;
  if (session) {
    const text = await fromKiroSession(session);
    if (text !== null) return { text, source: `Kiro session ${session}` };
  }
  if (existsSync(DEMO_REPLY)) {
    const text = await fromTranscript(DEMO_REPLY);
    if (text !== null) return { text: fromText(text), source: DEMO_REPLY };
    return { text: fromText(await readFile(DEMO_REPLY, "utf-8")), source: DEMO_REPLY };
  }
  return { text: null, source: "no message (only saved checks run)" };
}
