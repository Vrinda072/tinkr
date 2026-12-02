// File watching for the main process. The debouncer takes its timers as arguments so tests need no clock.

import fs from "node:fs";
import path from "node:path";
import { shouldIgnorePath } from "./paths.js";

export const DEBOUNCE_MS = 400;

/** Calls fn once, `ms` after the last call to the returned function. */
export function createDebouncer(fn, ms = DEBOUNCE_MS, timers = { setTimeout, clearTimeout }) {
  let handle = null;
  const call = () => {
    if (handle !== null) timers.clearTimeout(handle);
    handle = timers.setTimeout(() => { handle = null; fn(); }, ms);
  };
  call.cancel = () => { if (handle !== null) { timers.clearTimeout(handle); handle = null; } };
  return call;
}

/** Recursive watch of the project folder. Returns a stop function. Never throws (a folder that cannot be watched is just not watched). */
export function watchProject(dir, onChange, ms = DEBOUNCE_MS) {
  const fire = createDebouncer(onChange, ms);
  let watcher = null;
  try {
    watcher = fs.watch(dir, { recursive: true }, (_event, name) => {
      if (name && !shouldIgnorePath(String(name))) fire();
    });
    watcher.on("error", () => undefined);
  } catch {
    watcher = null;
  }
  return () => { fire.cancel(); try { watcher?.close(); } catch { /* already closed */ } };
}

/** Watches .tinkr/status.json: fs.watch on the folder plus a slow poll, because fs.watch misses renames on some systems. */
export function watchStatus(project, onStatus, pollMs = 1000) {
  const file = path.join(project, ".tinkr", "status.json");
  let last = "";
  const read = () => {
    try {
      const text = fs.readFileSync(file, "utf-8");
      if (text === last) return;
      last = text;
      onStatus(JSON.parse(text));
    } catch { /* missing or half-written: the next tick tries again */ }
  };
  let watcher = null;
  try {
    watcher = fs.watch(path.dirname(file), (_e, name) => { if (!name || String(name) === "status.json") read(); });
    watcher.on("error", () => undefined);
  } catch { watcher = null; }
  const timer = setInterval(read, pollMs);
  return { initial: read, stop: () => { clearInterval(timer); try { watcher?.close(); } catch { /* already closed */ } } };
}
