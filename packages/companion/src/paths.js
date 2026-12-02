// Pure helpers for the main process: which changes to ignore, where the window goes.

export const STRIP_HEIGHT = 260;

const IGNORED = new Set(["node_modules", ".git", ".tinkr", "dist", "build"]);

/** True for a path (relative to the project, any separator) that must not count as "your AI is working". */
export function shouldIgnorePath(rel) {
  if (typeof rel !== "string" || rel === "") return true;
  const parts = rel.split(/[\\/]+/).filter(Boolean);
  if (parts.length === 0) return true;
  const folders = parts.slice(0, -1);
  if (folders.some((p) => IGNORED.has(p) || p.startsWith("."))) return true;
  const name = parts[parts.length - 1];
  return IGNORED.has(name) || name === ".DS_Store" || name.endsWith("~") || name.endsWith(".swp") || name.endsWith(".tmp");
}

/** The bottom strip of a work area: full width, 260px tall (less on a very short screen). */
export function stripBounds(workArea, height = STRIP_HEIGHT) {
  const h = Math.min(height, workArea.height);
  return { x: workArea.x, y: workArea.y + workArea.height - h, width: workArea.width, height: h };
}

/** Where `--project=<dir>` points, else null. */
export function projectFromArgv(argv) {
  const a = argv.find((x) => typeof x === "string" && x.startsWith("--project="));
  return a ? a.slice("--project=".length) || null : null;
}
