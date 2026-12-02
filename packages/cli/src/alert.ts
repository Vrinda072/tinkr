// Sends the alert through the operating system. No dependencies, no shell.

import { execFile } from "node:child_process";

export interface AlertCommand {
  file: string;
  args: string[];
  env?: Record<string, string>;
}

const oneLine = (s: string): string => s.replace(/\s+/g, " ").trim();

/** AppleScript string escaping: backslash and double quote. */
export function appleScriptEscape(s: string): string {
  return oneLine(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** The command that shows `text`, or null when this system has no way to (Windows without BurntToast is
 *  handled inside the script; Linux without notify-send gives null). */
export function alertCommand(platform: NodeJS.Platform, text: string, has: (bin: string) => boolean): AlertCommand | null {
  if (platform === "darwin") {
    return {
      file: "osascript",
      args: ["-e", `display notification "${appleScriptEscape(text)}" with title "Tinkr" sound name "Funk"`],
    };
  }
  if (platform === "linux") {
    return has("notify-send") ? { file: "notify-send", args: ["Tinkr", oneLine(text)] } : null;
  }
  if (platform === "win32") {
    // The text travels in an environment variable, so it is never parsed as script.
    return {
      file: "powershell.exe",
      args: [
        "-NoProfile", "-NonInteractive", "-Command",
        "if (Get-Module -ListAvailable -Name BurntToast) { Import-Module BurntToast; New-BurntToastNotification -Text 'Tinkr', $env:TINKR_ALERT_TEXT }",
      ],
      env: { TINKR_ALERT_TEXT: oneLine(text) },
    };
  }
  return null;
}

/** Fire the alert. Never throws; resolves when the command ends or after 5 seconds. */
export function sendAlert(
  text: string,
  has: (bin: string) => boolean,
  platform: NodeJS.Platform = process.platform,
): Promise<void> {
  const cmd = alertCommand(platform, text, has);
  if (!cmd) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      execFile(cmd.file, cmd.args, { timeout: 5000, env: { ...process.env, ...cmd.env }, windowsHide: true }, () => resolve());
    } catch {
      resolve();
    }
  });
}
