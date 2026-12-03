// `tinkr check [--message <file>] [--app-url <url>]`

import { fromTranscript } from "@tinkr/claims";
import { sendAlert } from "./alert.js";
import { alertText } from "./alert-text.js";
import { loadConfig } from "./config.js";
import { HANDBACK_PATH, REPORT_PATH, runChecks } from "./engine.js";
import { onPath } from "./tools.js";
import { CHROMIUM_MISSING } from "@tinkr/web";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { cmd } from "./how.js";

export interface CheckOptions {
  cwd: string;
  message?: string;
  appUrl?: string;
  alert?: (text: string) => Promise<void>;
}

/** A plain "Can't read <file>: ..." line when the message file is unusable, else null. */
export async function messageFileProblem(file: string): Promise<string | null> {
  try {
    await readFile(file);
    return null;
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    const why = code === "ENOENT" || code === "ENOTDIR" ? "no such file"
      : code === "EISDIR" ? "it is a folder, not a file"
      : code === "EACCES" || code === "EPERM" ? "permission denied"
      : "it could not be opened";
    return `Can't read ${file}: ${why}.`;
  }
}

export async function runCheck(opts: CheckOptions): Promise<string[]> {
  const config = await loadConfig(opts.cwd);
  let text: string | null = null;
  let source = "no message (only saved checks run)";
  const out: string[] = [];
  if (opts.message) {
    text = await fromTranscript(opts.message);
    source = text === null ? `${opts.message} (no assistant message found)` : opts.message;
    if (text === null) out.push(`Couldn't read an assistant message from ${opts.message}. Only saved checks run.`);
  }

  const summary = await runChecks({ config, appUrl: opts.appUrl, text, source });
  if (!summary) return out;
  out.push(`Read from: ${source}`, "", ...summary.lines, "");
  if (summary.chromiumMissing) out.push(CHROMIUM_MISSING);
  out.push(`Handback: ${HANDBACK_PATH}`);
  if (summary.reportWritten) out.push(`Report: ${REPORT_PATH} (open it with: ${cmd("report")})`);

  const alert = alertText({ mode: config.alerts, problems: summary.problems, total: summary.allClear, fixing: false });
  if (alert) {
    await mkdir(".tinkr", { recursive: true });
    await writeFile(".tinkr/last-alert.txt", alert + "\n", "utf-8");
    await (opts.alert ?? ((t) => sendAlert(t, (b) => onPath(b))))(alert);
  }
  return out;
}
