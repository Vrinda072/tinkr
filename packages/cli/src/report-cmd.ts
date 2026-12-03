// `tinkr report`: open .tinkr/report.html in the default browser.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { REPORT_PATH } from "./engine.js";
import { cmd as hint } from "./how.js";

/** The command that opens `file` on this system. */
export function openCommand(platform: NodeJS.Platform, file: string): { file: string; args: string[] } {
  if (platform === "darwin") return { file: "open", args: [file] };
  if (platform === "win32") return { file: "cmd", args: ["/c", "start", "", file] };
  return { file: "xdg-open", args: [file] };
}

export function runReport(cwd: string): { ok: boolean; line: string } {
  const file = path.resolve(cwd, REPORT_PATH);
  if (!existsSync(file)) return { ok: false, line: `No report yet (${REPORT_PATH}). Run: ${hint("check")}` };
  const cmd = openCommand(process.platform, file);
  try {
    const child = spawn(cmd.file, cmd.args, { detached: true, stdio: "ignore" });
    child.on("error", () => undefined);
    child.unref();
  } catch {
    return { ok: true, line: `Couldn't open a browser. Open this file yourself: ${file}` };
  }
  return { ok: true, line: `Opened ${file}` };
}
