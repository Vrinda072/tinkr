// Pure helpers for the main process: which changes to ignore, where the window goes, how big it is.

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

export const MARGIN = 24;
/** The window sizes: the tiny island, a character out with its bubble, and the crew standing around the island. */
export const SIZES = { tiny: { width: 200, height: 200 }, alert: { width: 420, height: 340 }, open: { width: 520, height: 420 } };

/** Where the window's bottom-right corner sits by default: 24px in from the work area's bottom-right. */
export function defaultAnchor(workArea) {
  return { x: workArea.x + workArea.width - MARGIN, y: workArea.y + workArea.height - MARGIN };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The window for a size, hanging up and to the left of `anchor` (its bottom-right corner), kept inside the work area. */
export function windowBounds(workArea, size, anchor) {
  const want = SIZES[size] ?? SIZES.tiny;
  const width = Math.min(want.width, workArea.width), height = Math.min(want.height, workArea.height);
  return {
    x: clamp(anchor.x - width, workArea.x, workArea.x + workArea.width - width),
    y: clamp(anchor.y - height, workArea.y, workArea.y + workArea.height - height),
    width, height,
  };
}

/** The anchor after dragging by (dx, dy): the bottom-right corner of the window as it ends up inside the work area. */
export function dragAnchor(workArea, size, anchor, dx, dy) {
  const b = windowBounds(workArea, size, { x: anchor.x + dx, y: anchor.y + dy });
  return { x: b.x + b.width, y: b.y + b.height };
}

/** True when the whole tiny window for this anchor sits inside one of the work areas. */
export function anchorOnScreen(anchor, workAreas) {
  if (!anchor || !Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) return false;
  const { width, height } = SIZES.tiny;
  return workAreas.some((w) => anchor.x - width >= w.x && anchor.y - height >= w.y && anchor.x <= w.x + w.width && anchor.y <= w.y + w.height);
}

/** Where `--project=<dir>` points, else null. */
export function projectFromArgv(argv) {
  const a = argv.find((x) => typeof x === "string" && x.startsWith("--project="));
  return a ? a.slice("--project=".length) || null : null;
}
