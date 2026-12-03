// renderReport: results files -> one standalone HTML document. Pure. The template comes from
// template.ts (the build inlines it). Files on disk (the vendored three.js) are the writer's job.

import type { ResultsFile } from "@tinkr/verifier";
import { problemsSoFar, type HistoryLine } from "./history.js";
import { mapEntries, scoreOf, starIdle, subLine } from "./map.js";
import { TEMPLATE } from "./template.js";

export interface ReportOptions {
  /** Project folder name. Default "your project". */
  project?: string;
  /** App URL shown on the island. Default localhost:5173. */
  appUrl?: string;
  /** True when a hook is sending the problems back to the AI to fix. Default false. */
  fixing?: boolean;
  /** True when three.js was copied to ./vendor next to the report. Default false (jsDelivr). */
  vendor?: boolean;
  /**
   * Import map for pages opened from file://, as data: URLs by specifier. Chrome refuses module imports
   * from file://, so ./vendor alone would leave the island blank when the report is double-clicked.
   */
  inline?: Record<string, string>;
  /** Every check so far (.tinkr/history.jsonl), for "Everything Tinkr has caught". Default none. */
  history?: readonly HistoryLine[];
}

export const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** JSON that is safe inside a <script> tag: "<" can never close it. */
export const safeJson = (v: unknown): string =>
  JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

const CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0";

/**
 * The import maps the page can use. `imports` is the one for http(s) pages: local copies next to the report, or
 * the CDN of the mockup. `inline`, when given, is used instead on file:// pages (the template picks).
 */
export function importMap(vendor: boolean, inline?: Record<string, string>): { imports: Record<string, string>; inline?: Record<string, string> } {
  const imports: Record<string, string> = vendor
    ? {
        three: "./vendor/three.module.min.js",
        "three/addons/controls/OrbitControls.js": "./vendor/OrbitControls.js",
        "three/addons/geometries/RoundedBoxGeometry.js": "./vendor/RoundedBoxGeometry.js",
      }
    : { three: `${CDN}/build/three.module.js`, "three/addons/": `${CDN}/examples/jsm/` };
  return vendor && inline ? { imports, inline } : { imports };
}

export function renderReport(files: ResultsFile[], opts: ReportOptions = {}): string {
  const project = opts.project ?? "your project";
  const appUrl = opts.appUrl ?? "localhost:5173";
  // Tinkr's own checks that passed have nothing to say, so the report does not list them.
  const claims = mapEntries(files.flatMap((f) => f.results)).filter((c) => !c.quiet);
  const data = { fixing: opts.fixing === true, project, appUrl, starIdle: starIdle(claims), sub: subLine(claims), coverage: scoreOf(claims).line, claims, caught: problemsSoFar(opts.history ?? []) };

  const fills: Record<string, string> = {
    __PROJECT__: escapeHtml(project),
    __APP_URL__: escapeHtml(appUrl),
    __DATA__: safeJson(data),
    __IMPORTMAP__: safeJson(importMap(opts.vendor === true, opts.inline)),
  };
  return TEMPLATE.replace(/__[A-Z_]+__/g, (k) => fills[k] ?? k);
}
