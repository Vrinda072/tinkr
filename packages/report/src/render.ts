// renderReport: results files -> one standalone HTML document. Pure apart
// from reading the bundled template.

import { readFileSync } from "node:fs";
import type { ResultsFile } from "@tinkr/verifier";
import { mapEntry } from "./map.js";

export interface ReportOptions {
  /** Project name shown in the header. Default "demo". */
  project?: string;
  /** Show the "Demo data" badge. */
  demo?: boolean;
  /** URL shown in the browser frame and header. Default localhost:5173. */
  appUrl?: string;
}

const TEMPLATE = readFileSync(new URL("./template.html", import.meta.url), "utf-8");

export const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** JSON that is safe inside a <script> tag: "<" can never close it. */
export const safeJson = (v: unknown): string =>
  JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

function formatTime(iso: string): string {
  return iso.length >= 16 ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : iso;
}

export function renderReport(files: ResultsFile[], opts: ReportOptions = {}): string {
  const project = opts.project ?? "demo";
  const appUrl = opts.appUrl ?? "localhost:5173";
  const entries = files.flatMap((f) => f.results);
  const claims = entries.map((e, i) => mapEntry(e, i + 1));
  const total = claims.length;
  const bad = claims.filter((c) => c.v === "F" || c.v === "M").length;
  const generated = files.map((f) => f.generatedAt).sort().at(-1) ?? "";

  const headline = total === 0
    ? "No claims to check"
    : bad === 0 ? `All ${total} claims check out` : `${bad} of ${total} claims have problems`;
  const band = bad > 0
    ? `We sent ${bad === 1 ? "the problem" : `all ${bad} problems`} to Kiro with the evidence. The crew checks everything again after the fix.`
    : "Nothing needed sending to Kiro. The crew checks again after the next change.";

  const fills: Record<string, string> = {
    __PROJECT__: escapeHtml(project),
    __DEMO_BADGE__: opts.demo === true ? '<span class="badge">Demo data</span>' : "",
    __APP_URL__: escapeHtml(appUrl),
    __GENERATED__: escapeHtml(formatTime(generated)),
    __HEADLINE__: escapeHtml(headline),
    __BAND__: escapeHtml(band),
    __DATA__: safeJson({ project, appUrl, generatedAt: generated, claims }),
  };
  return TEMPLATE.replace(/__[A-Z_]+__/g, (k) => fills[k] ?? k);
}
