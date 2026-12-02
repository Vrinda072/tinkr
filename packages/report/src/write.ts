// writeReport: the one place that writes <dir>/report.html (and <dir>/vendor). Used by the CLI and `npm run report`.

import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { ResultsFile } from "@tinkr/verifier";
import { readHistory } from "./history.js";
import { renderReport } from "./render.js";
import type { ReportOptions } from "./render.js";
import { copyVendor, inlineVendor } from "./vendor.js";

/** Writes the report into `dir` (default .tinkr) and returns the file path. `opts.vendor` is decided here. */
export async function writeReport(
  files: ResultsFile[],
  opts: Omit<ReportOptions, "vendor"> = {},
  dir = ".tinkr",
  threeRoot?: string | null,
): Promise<string> {
  await mkdir(dir, { recursive: true });
  const vendor = await (threeRoot === undefined ? copyVendor(dir) : copyVendor(dir, threeRoot));
  const file = path.join(dir, "report.html");
  const inline = vendor ? await inlineVendor(dir) : undefined;
  await writeFile(file, renderReport(files, { history: await readHistory(dir), ...opts, vendor, inline }), "utf-8");
  return file;
}
