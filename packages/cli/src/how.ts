// How the person runs Tinkr, and the command text every hint should use. `init` does not put `tinkr` on PATH,
// so a hint that says bare `tinkr check` fails on a fresh project. bin.ts works out the form once at start-up
// (setHow); until then, and in unit tests, the hints say `tinkr`.
//   npx --yes github:Vrinda072/tinkr   run through npx (the README quickstart)
//   npx tinkr                          installed in the project (npm install --save-dev ...)
//   tinkr                              installed globally, or on PATH
//   node /path/dist/tinkr.mjs          this copy (--local, TINKR_BIN, or running from a checkout)

import path from "node:path";

export const NPX_FORM = "npx --yes github:Vrinda072/tinkr";

export interface HowInput {
  env: NodeJS.ProcessEnv;
  /** process.argv[1]: the file or link that was run. */
  script: string;
  onPath: (bin: string) => boolean;
}

const quote = (file: string): string => (/[\s"'$`\\]/.test(file) ? JSON.stringify(file) : file);

/** The text before a command's name that works for how Tinkr was run. */
export function howRun({ env, script, onPath }: HowInput): string {
  if (env.TINKR_BIN) return env.TINKR_BIN;
  const parts = script.split(/[\\/]/);
  if (parts.includes("_npx")) return NPX_FORM;
  const base = path.basename(script).replace(/\.(?:cmd|ps1)$/i, "");
  if (parts.includes("node_modules")) return "npx tinkr";
  if (base === "tinkr" && onPath("tinkr")) return "tinkr";
  if (/\.(?:mjs|js|cjs|ts)$/.test(script)) return `node ${quote(script)}`;
  return NPX_FORM;
}

let how = "tinkr";
export const setHow = (value: string): void => { how = value; };
export const getHow = (): string => how;

/** "<how> check", for a hint: cmd("check --message reply.md"). */
export const cmd = (tail: string): string => `${how} ${tail}`.trim();
