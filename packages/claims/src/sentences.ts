// sentences(): split an agent message into sentences, one line at a time.
// `text` is the exact slice of the input (used for quoting); `clean` is the
// same sentence with markdown removed (used for matching).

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

function splitLine(line: string): string[] {
  const start = markerLength(line);
  const body = line.slice(start);
  const masked = maskCode(body);
  const out: string[] = [];
  let from = 0;
  const end = /[.!?]+(?=\s|$)/g;
  let m: RegExpExecArray | null;
  while ((m = end.exec(masked))) {
    const to = m.index + m[0].length;
    if (m[0].startsWith(".") && m[0].length === 1 && ABBREVIATIONS.test(masked.slice(from, to))) continue;
    out.push(body.slice(from, to));
    from = to;
  }
  out.push(body.slice(from));
  return out;
}

export function sentences(text: string): Sentence[] {
  const result: Sentence[] = [];
  let inFence = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    for (const piece of splitLine(line)) {
      const exact = piece.trim();
      const clean = stripMarkdown(exact);
      if (!/\p{L}/u.test(clean)) continue;
      result.push({ text: exact, clean });
    }
  }
  return result;
}
