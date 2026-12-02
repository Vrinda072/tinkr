// clauses(): split one sentence into the separate things it says, e.g.
// "I added a Save button and the Settings page works" -> two clauses, and
// "I added a Dark mode toggle and refreshed the About page" -> two clauses.
// Splits at "; ", at "and" / "," / "then" before a new subject (the, a, it, I ...), and at
// "and" / "," / "then" before a past-tense verb ("... and refreshed the About page"). A verb-only
// part gets the first part's subject back ("I refreshed the About page."). Steps inside one action
// ("type a task and press Enter", "typed a task and pressed Enter") and "the bug where X vanished
// and reappeared" stay whole. Every part ends with a full stop.

const SUBJECT = "the|a|an|your|it|its|i|we|this|that|there|everything|all";
const JOIN = String.raw`(?:,\s*(?:and\s+then\s+|and\s+|then\s+)?|\s+(?:and\s+then|and|then)\s+)`;

// Past-tense verbs: regular "-ed" words (minus common non-verbs) and the usual irregular ones.
const IRREGULAR = "made|built|ran|wrote|got|took|gave|found|kept|sent|began|chose|lost|paid|rebuilt|rewrote|reran|wired";
const NOT_VERBS = "need|speed|feed|seed|embed|bed|red|shed|hundred|sacred|naked|wicked|indeed|proceed|exceed|succeed|bleed|breed|weed";
const PAST_VERB = new RegExp(String.raw`^(?:(?:${IRREGULAR})|(?!(?:${NOT_VERBS})\b)[a-z]{2,}ed)\b`, "i");
// Doing one thing in several moves is one claim.
const MOVE = /^(?:click|press|typ|enter|fill|select|tapp|hit|submitt|scroll|hover|focus)(?:ed)?\b/i;
// Words that open a clause about something else: what is on the left belongs with what follows.
const SUBORDINATE = /\b(?:where|that|which|when|because|while|who|if|after|before|so)\b/i;

function subjectOf(first: string): string | null {
  const m = /^(?:(?:done|ok|okay|all set)[!,.]?\s+)?(i|we)\b/i.exec(first.trim());
  return m ? m[1]! : null;
}

function finish(part: string): string {
  const t = part.trim().replace(/^[,;]\s*/, "").replace(/[,;]+$/, "").trim();
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

export function clauses(clean: string): string[] {
  const text = clean.trim();
  // Find where to cut: [start of the cut, start of the next part, true when the next part has no subject].
  const cuts: { from: number; to: number; verb: boolean }[] = [];
  const subject = new RegExp(String.raw`;\s+|,?\s+and\s+(?=(?:${SUBJECT})\b)`, "ig");
  for (const m of text.matchAll(subject)) cuts.push({ from: m.index!, to: m.index! + m[0].length, verb: false });
  const verb = new RegExp(JOIN, "ig");
  for (const m of text.matchAll(verb)) {
    const to = m.index! + m[0].length;
    const next = text.slice(to);
    if (!PAST_VERB.test(next) || MOVE.test(next)) continue;
    cuts.push({ from: m.index!, to, verb: true });
  }
  cuts.sort((a, b) => a.from - b.from);

  const parts: { text: string; verb: boolean }[] = [];
  let start = 0;
  let verbStart = false;
  for (const c of cuts) {
    if (c.from < start) continue; // overlaps a cut already taken
    const left = text.slice(start, c.from);
    if (c.verb && SUBORDINATE.test(left)) continue;
    parts.push({ text: left, verb: verbStart });
    start = c.to;
    verbStart = c.verb;
  }
  parts.push({ text: text.slice(start), verb: verbStart });

  const who = subjectOf(parts[0]!.text);
  return parts
    .map((p) => (p.verb && who ? `${who} ${p.text.trim()}` : p.text))
    .filter((p) => /\p{L}/u.test(p))
    .map(finish);
}
