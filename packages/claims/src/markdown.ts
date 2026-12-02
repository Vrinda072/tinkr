// Reading the agent's message as markdown. Decides which lines are prose the agent wrote about its own
// work, and which spans inside a line are quotes, examples or code that must never become claims.
// Pure and deterministic. Rules and examples: .kiro/specs/real-only/design.md.

const FENCE = /^\s*(```|~~~)/;
const HEADING = /^\s{0,3}#{1,6}(?:\s|$)/;
const BLOCK_QUOTE = /^\s*>/;
const LIST_ITEM = /^(\s*)(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;

// A list intro that hands the person options or steps: "You can:", "Options:", "To start it:".
const INTRO = /\b(?:you (?:can|could|might|may|should|need|'ll|will|'d)|options?|steps?|instructions?|how to|to (?:do|fix|run|try|start|see|use|test|check|open|install)|try (?:this|these|one)|for example|e\.g|such as|choose|pick|next)\b/i;

// A list item that starts with an instruction to the person.
const INSTRUCTION_ITEM = new RegExp(
  "^(?:(?:then|first|next|finally|also|or|and)[,:]?\\s+)?(?:option\\s+\\w+[:.)]?\\s*)?" +
    "(?:run|click|open|type|press|go\\s+to|install|cd|npm|npx|use|visit|start|restart|copy|paste|choose|select|pick|try|enter|log\\s?in|sign\\s?in)\\b",
  "i",
);

export interface Span { start: number; end: number }

const words = (s: string): string[] => s.trim().split(/\s+/).filter(Boolean);

/** Quoted or emphasised text that reads like a whole sentence: an example or someone's words, not a name. */
export function looksLikeSentence(inner: string): boolean {
  const n = words(inner).length;
  if (n >= 5) return true;
  if (n >= 3 && /[.!?]\s*$|(?<![\w'])(?:works?|loads?|is|are|was|done|added|fixed|says?|passes|pass|now)(?![\w'])/i.test(inner)) return true;
  return n >= 2 && /[.!?]\s+\S/.test(inner);
}

function collect(body: string, re: RegExp, innerGroup: number, out: Span[]): void {
  for (const m of body.matchAll(re)) {
    const inner = (innerGroup === 0 ? (m[1] ?? m[2]) : m[innerGroup]) ?? "";
    if (looksLikeSentence(inner)) out.push({ start: m.index!, end: m.index! + m[0].length });
  }
}

/** Spans the claim reader must ignore: sentence-like quotes, italics and inline code. */
export function ignoredSpans(body: string): Span[] {
  const spans: Span[] = [];
  collect(body, /`([^`\n]+)`/g, 1, spans);
  collect(body, /\u201c([^\u201d\n]*)\u201d|"([^"\n]*)"/g, 0, spans);
  collect(body, /(?<![\w'\u2019])[\u2018']([^'\u2019\n]+?)[\u2019'](?![\w'\u2019])/g, 1, spans);
  collect(body, /(?<![*\w])\*(?![*\s])([^*\n]+?)(?<!\s)\*(?![*\w])/g, 1, spans);
  collect(body, /(?<![_\w])_(?![_\s])([^_\n]+?)(?<!\s)_(?![_\w])/g, 1, spans);
  return spans.sort((a, b) => a.start - b.start);
}

/** `text` with the part between `from` and `to` kept and any ignored span cut out. */
export function withoutSpans(text: string, spans: readonly Span[], from: number, to: number): string {
  let out = "";
  let at = from;
  for (const s of spans) {
    if (s.end <= at || s.start >= to) continue;
    out += text.slice(at, Math.max(at, s.start));
    at = Math.min(to, Math.max(at, s.end));
  }
  return out + text.slice(at, to);
}

/** The prose lines of a message (markers kept: the sentence splitter strips them). */
export function proseLines(text: string): string[] {
  const out: string[] = [];
  let inFence = false;
  let introDrops = false;
  for (const line of text.split(/\r?\n/)) {
    if (FENCE.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (line.trim() === "") continue;
    if (BLOCK_QUOTE.test(line) || HEADING.test(line)) { introDrops = false; continue; }
    const item = LIST_ITEM.exec(line);
    if (item) {
      const body = line.slice(item[0].length);
      if (introDrops || INSTRUCTION_ITEM.test(body)) continue;
      out.push(line);
      continue;
    }
    introDrops = line.trim().endsWith(":") && INTRO.test(line);
    out.push(line);
  }
  return out;
}
