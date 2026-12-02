// The three.js files the report loads, copied next to the report so it works without the internet.
// Node only. Never throws: a missing file means "use the CDN".

import { copyFile, mkdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

/** [file inside the three package, name inside .tinkr/vendor/] */
export const VENDOR_FILES: readonly (readonly [string, string])[] = [
  ["build/three.module.min.js", "three.module.min.js"],
  ["examples/jsm/controls/OrbitControls.js", "OrbitControls.js"],
  ["examples/jsm/geometries/RoundedBoxGeometry.js", "RoundedBoxGeometry.js"],
];

/** The folder of the installed three package, or null. `from` is a file URL or path to resolve from. */
export function findThree(from: string = import.meta.url): string | null {
  try {
    const main = createRequire(from).resolve("three"); // .../three/build/three.cjs
    const root = path.dirname(path.dirname(main));
    return VENDOR_FILES.every(([f]) => existsSync(path.join(root, f))) ? root : null;
  } catch {
    return null;
  }
}

/** Copies the files into `<dir>/vendor`. True only when all of them are there afterwards. */
export async function copyVendor(dir: string, threeRoot: string | null = findThree()): Promise<boolean> {
  if (threeRoot === null || !VENDOR_FILES.every(([f]) => existsSync(path.join(threeRoot, f)))) return false;
  try {
    const out = path.join(dir, "vendor");
    await mkdir(out, { recursive: true });
    for (const [file, name] of VENDOR_FILES) await copyFile(path.join(threeRoot, file), path.join(out, name));
    return true;
  } catch {
    return false;
  }
}

const SPECIFIERS: Record<string, string> = {
  "three.module.min.js": "three",
  "OrbitControls.js": "three/addons/controls/OrbitControls.js",
  "RoundedBoxGeometry.js": "three/addons/geometries/RoundedBoxGeometry.js",
};

/** The copied files as data: URLs by specifier, for pages opened from file://. Undefined if any can't be read. */
export async function inlineVendor(dir: string): Promise<Record<string, string> | undefined> {
  try {
    const out: Record<string, string> = {};
    for (const [name, specifier] of Object.entries(SPECIFIERS)) {
      out[specifier] = `data:text/javascript;base64,${(await readFile(path.join(dir, "vendor", name))).toString("base64")}`;
    }
    return out;
  } catch {
    return undefined;
  }
}
