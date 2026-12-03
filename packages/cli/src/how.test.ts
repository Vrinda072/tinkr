import { afterEach, describe, expect, it } from "vitest";
import { cmd, howRun, NPX_FORM, setHow } from "./how.js";

const run = (script: string, o: { env?: NodeJS.ProcessEnv; onPath?: boolean } = {}) =>
  howRun({ env: o.env ?? {}, script, onPath: () => o.onPath ?? false });

describe("the command form that works for how Tinkr was run", () => {
  const table: [string, string, { env?: NodeJS.ProcessEnv; onPath?: boolean }, string][] = [
    ["through npx", "/Users/me/.npm/_npx/ab12/node_modules/.bin/tinkr", { onPath: true }, NPX_FORM],
    ["through npx on Windows", "C:\\Users\\me\\AppData\\npm-cache\\_npx\\ab12\\node_modules\\.bin\\tinkr.cmd", {}, NPX_FORM],
    ["TINKR_BIN wins", "/x/dist/tinkr.mjs", { env: { TINKR_BIN: "node /opt/tinkr.mjs" } }, "node /opt/tinkr.mjs"],
    ["a global install on PATH", "/usr/local/bin/tinkr", { onPath: true }, "tinkr"],
    ["installed in the project", "/proj/node_modules/.bin/tinkr", {}, "npx tinkr"],
    ["installed in the project, on PATH through npx", "/proj/node_modules/.bin/tinkr", { onPath: true }, "npx tinkr"],
    ["a checkout", "/repo/dist/tinkr.mjs", {}, "node /repo/dist/tinkr.mjs"],
    ["a checkout with a space", "/my repo/dist/tinkr.mjs", {}, 'node "/my repo/dist/tinkr.mjs"'],
    ["nothing known", "", {}, NPX_FORM],
  ];
  it.each(table)("%s", (_l, script, o, expected) => expect(run(script, o)).toBe(expected));
});

describe("cmd", () => {
  afterEach(() => setHow("tinkr"));
  it("puts the form in front of the command", () => {
    setHow(NPX_FORM);
    expect(cmd("report")).toBe("npx --yes github:Vrinda072/tinkr report");
    setHow("node /a/tinkr.mjs");
    expect(cmd("check --message reply.md")).toBe("node /a/tinkr.mjs check --message reply.md");
  });
});
