// The companion's own settings file (companion-settings.json in the user's app data folder). One file for all projects.
// Pure: parse and serialize only; main reads and writes the file.

export const SETTINGS_FILE = "companion-settings.json";

/** Clean settings from the file's text. Anything wrong falls back to the defaults ({ anchor: null }). */
export function parseSettings(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return { anchor: null }; }
  const a = raw && typeof raw === "object" ? raw.anchor : null;
  const ok = a && typeof a === "object" && Number.isFinite(a.x) && Number.isFinite(a.y);
  return { anchor: ok ? { x: Math.round(a.x), y: Math.round(a.y) } : null };
}

export function serializeSettings(settings) {
  const a = settings.anchor;
  return `${JSON.stringify({ anchor: a ? { x: Math.round(a.x), y: Math.round(a.y) } : null }, null, 2)}\n`;
}
