// sentences(): split an agent message into sentences, one line at a time, reading it as markdown first:
// code blocks, block quotes, headings, option/step lists, and quoted, italic or inline-code examples never
// reach the claim rules (see markdown.ts). `text` is the exact slice of the input (used for quoting);
// `clean` is the same sentence with ignored spans cut out and markdown removed (used for matching).

import { ignoredSpans, proseLines, withoutSpans } from "./markdown.js";
import type { Span } from "./markdown.js";

export interface Sentence {
  /** Exact words as written, minus a leading list/heading marker. Always a substring of the input. */
  text: string;
  /** `text` with markdown, emoji and extra spaces removed. */
  clean: string;
}

const ABBREVIATIONS = /(?:\b(?:e\.g|i\.e|etc|vs|approx)|\b[a-z])\.$/i;

/** Remove markdown and decoration so rules and regexes see plain words. */
export function stripMarkdown(s: string): string {
  return s
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[\s(])[*_]([^*_\s][^*_]*?)[*_](?=$|[\s).,;:!?])/g, "$1$2")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u2705|\u2714/gu, "")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// Length of a leading heading, quote or list marker, e.g. "## ", "> ", "- ", "1. ", "- [x] ".
function markerLength(line: string): number {
  const m = line.match(/^\s*(?:#{1,6}\s+|>\s*|(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)*/);
  return m ? m[0].length : 0;
}

// Same length as `s`, with code-span contents blanked so their dots never split a sentence.
function maskCode(s: string): string {
  return s.replace(/`[^`]*`/g, (m) => "x".repeat(m.length));
}

interface Piece { text: string; clean: string }

function maskSpans(masked: string, spans: readonly Span[]): string {
  let out = masked;
  for (const sp of spans) out = out.slice(0, sp.start) + "x".repeat(sp.end - sp.start) + out.slice(sp.end);
  return out;
}

function splitLine(line: string): Piece[] {
  const start = markerLength(line);
  const body = line.slice(start);
  const spans = ignoredSpans(body);
  const masked = maskSpans(maskCode(body), spans);
  const out: Piece[] = [];
  const push = (from: number, to: number): void => {
    const text = body.slice(from, to).trim();
    // A sentence that is only an inline code span is a command or a name, never a claim.
    if (/^`[^`]*`[.!?]*$/.test(text)) return;
    out.push({ text, clean: stripMarkdown(withoutSpans(body, spans, from, to)) });
  };
  let from = 0;
  const end = /[.!?]+(?=\s|$)/g;
  let m: RegExpExecArray | null;
  while ((m = end.exec(masked))) {
    const to = m.index + m[0].length;
    if (m[0].startsWith(".") && m[0].length === 1 && ABBREVIATIONS.test(masked.slice(from, to))) continue;
    push(from, to);
    from = to;
  }
  push(from, body.length);
  return out;
}

export function sentences(text: string): Sentence[] {
  const result: Sentence[] = [];
  for (const line of proseLines(text)) {
    for (const piece of splitLine(line)) {
      if (!/\p{L}/u.test(piece.clean)) continue;
      result.push({ text: piece.text, clean: piece.clean });
    }
  }
  return result;
}
