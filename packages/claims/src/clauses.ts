// clauses(): split one sentence into the separate things it says, e.g.
// "I added a Save button and the Settings page works" -> two clauses.
// Only splits at "; " and at ", and" / " and" followed by a new subject (the, a, it, I ...).

const SPLIT = /;\s+|,?\s+and\s+(?=(?:the|a|an|your|it|its|i|we|this|that|there|everything|all)\b)/i;

export function clauses(clean: string): string[] {
  return clean.split(SPLIT).map((c) => c.trim().replace(/^[,;]\s*/, "")).filter((c) => /\p{L}/u.test(c));
}
