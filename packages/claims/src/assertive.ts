// isAssertive(): does this sentence state, as fact, that something is done or true now?
// The rules are plain word lists, applied to the markdown-free sentence. They are
// listed with examples in .kiro/specs/agent-claims/design.md. Deterministic, no LLM.

import { stripMarkdown } from "./sentences.js";

const w = (words: string) => new RegExp(`(?<![\\w'])(?:${words})(?![\\w'])`, "i");

// 1. Questions and offers to the user.
const QUESTION_START = /^(?:want me to|would you|do you|did you|shall i|should i|can i|could you|can you|are you|is it)\b/i;

// 2. Hedged, future or conditional: a promise or a maybe, not a report.
const HEDGE = w(
  "let me|let's|i'll|we'll|i will|we will|i'd|i'm going to|going to|gonna|about to|will|would|could|should|might|may|maybe|" +
    "perhaps|probably|hopefully|try|tries|trying|tried|attempt|attempts|if|once|unless|next|later|soon|todo|" +
    "need to|needs to|want to|wants to|plan to|plans to|i can|we can|ready to",
);

// 3. Negated. Only the main clause counts: "so the page doesn't look blank" is a purpose clause.
const NEGATION = w(
  "[a-z]+n't|not|no|never|cannot|none|nothing|nobody|neither|nor|unable|fail|fails|failed|failing|without success|skipped",
);
const PURPOSE_CLAUSE = w("so|because|since|which|while|although|though|whereas");

// 4. Describes the past, the user's request, or advice, not the app's state now.
const NOT_NOW = w(
  "was|were|used to|previously|before|earlier|originally|had been|you asked|you said|you wanted|you mentioned|you requested|" +
    "please|make sure|remember to|note that|keep in mind",
);

// 5. Not a report of the work: examples, advice, instructions, quoted speech, and talk about Tinkr or the
//    person's own screen. Listed with examples in .kiro/specs/real-only/design.md.
const EXAMPLE_OR_ADVICE = w(
  "for example|for instance|e\\.g\\.?|i\\.e\\.?|such as|like when|imagine|suppose|say,? (?:your|the) ai|" +
    "you can|you could|you might|you may|you should|you'd|you'll|you will|you need|you have to|you want|try|if you|when you|whenever you|once you",
);
const INSTRUCTION_START = /^(?:(?:then|first|next|also|now|just|and|or|so)[,:]?\s+)?(?:run|click|open|type|press|go\s+to|install|cd|npm|npx|visit|restart|copy|paste|choose|select|pick|enter)\b/i;
const TO_DO_X = /^to\s+[^,]{2,60},\s*(?:run|click|open|press|type|go|use|visit|start|install)\b/i;
const SOMEONE_SAYS = new RegExp(
  "(?<![\\w'])(?:it|the ai|your ai|ai|they|he|she|the agent|your agent|claude|kiro|codex|cursor|someone|the assistant)\\s+(?:says?|said|tells?|told|claims?|claimed|replies|replied|writes?|wrote|reports?)(?![\\w'])" +
    "|(?<![\\w'])(?:says?|said)\\s*:|(?:^|\\s)then says\\b",
  "i",
);
const EXPLAINS = /^(?:this|that|which)\s+(?:means|is why|is how|lets|allows|ensures)\b|^(?:that's|this is) (?:why|how|because)\b|^(?:here(?:'s| is| are)|in other words|in short|the reason|note:|basically)\b/i;
// About Tinkr, the checking process, or the person's own screen, not about their app.
const NOT_THE_APP = w(
  "tinkr|your ai|the ai|the ai's|your ai's|ai's|your agent|the companion|the crew|the hook|your screen|your desktop",
);

function mainClause(s: string): string {
  const m = PURPOSE_CLAUSE.exec(s);
  return m ? s.slice(0, m.index) : s;
}

/** Why a sentence is not assertive, or null when it is. Exposed for tests and the design doc. */
export function whyNotAssertive(sentence: string): string | null {
  const s = stripMarkdown(sentence).trim();
  if (!/\p{L}/u.test(s)) return "no words";
  if (s.endsWith("?") || QUESTION_START.test(s)) return "question";
  if (s.endsWith(":")) return "introduces a list";
  if (HEDGE.test(s)) return "hedged, future or conditional";
  if (NEGATION.test(mainClause(s))) return "negated";
  if (NOT_NOW.test(s)) return "past or something else";
  if (EXAMPLE_OR_ADVICE.test(s)) return "an example, advice or a hypothetical";
  if (INSTRUCTION_START.test(s) || TO_DO_X.test(s)) return "an instruction to the person";
  if (SOMEONE_SAYS.test(s)) return "someone's words, quoted";
  if (EXPLAINS.test(s)) return "an explanation";
  if (NOT_THE_APP.test(s)) return "about Tinkr, the process or the person's screen";
  return null;
}

export function isAssertive(sentence: string): boolean {
  return whyNotAssertive(sentence) === null;
}
