// What a tool call carries: the days, times, dates, emails, numbers and strings in its arguments (and, when the
// arguments say nothing of that kind, in its result). Pure.

import { isObject } from "../log/common.js";
import type { ToolCall } from "../log/types.js";
import { nameWords, stem } from "./actions.js";
import { valuesIn, weekdayOf } from "./values.js";
import type { Value } from "./values.js";

export interface Leaf { key: string; text: string; number?: number }

/** Every string and number in a value, with the name of the field it sits in. */
export function leaves(v: unknown, key = "", out: Leaf[] = []): Leaf[] {
  if (typeof v === "string") out.push({ key, text: v });
  else if (typeof v === "number" && Number.isFinite(v)) out.push({ key, text: String(v), number: v });
  else if (Array.isArray(v)) for (const x of v) leaves(x, key, out);
  else if (isObject(v)) for (const [k, x] of Object.entries(v)) leaves(x, k, out);
  return out;
}

export type Compare = { result: "equal" | "different"; actual: string } | { result: "absent" };

const MONEY_KEYS = new Set(["price", "amount", "total", "cost", "fee", "payment", "charge", "value", "sum", "subtotal"]);
const COUNT_KEYS = new Set(["quantity", "qty", "count", "number", "size", "party", "guests", "guest", "people", "seats", "covers", "persons", "diners", "attendees", "tickets"]);
const NAME_KEYS = new Set(["name", "title", "subject", "summary", "label", "text", "description", "body", "message", "event", "reminder", "note"]);

const isoDay = (t: string): string[] =>
  [...t.matchAll(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g)].map((m) => weekdayOf(Number(m[1]), Number(m[2]), Number(m[3])));

/** Compare one claimed value with the values of the same kind among `from` (null when the call has none). */
function against(value: Value, from: Leaf[]): Compare {
  const pick = (kind: Value["kind"]): { text: string; norm: string }[] =>
    from.flatMap((l) => valuesIn(l.text).filter((v) => v.kind === kind).map((v) => ({ text: v.text, norm: v.norm })));
  let found: { text: string; norm: string }[] = [];

  if (value.kind === "day") {
    found = from.flatMap((l) => [...valuesIn(l.text).filter((v) => v.kind === "day").map((v) => ({ text: v.text, norm: v.norm })),
      ...isoDay(l.text).map((d) => ({ text: d, norm: d }))]);
  } else if (value.kind === "number") {
    const keys = value.label === "money" ? MONEY_KEYS : COUNT_KEYS;
    const near = from.filter((l) => nameWords(l.key).some((w) => keys.has(w) || (value.label !== "money" && stem(w) === stem(value.label))));
    found = near.flatMap((l) => {
      const n = l.number ?? Number(l.text.replace(/[^0-9.]/g, ""));
      return Number.isFinite(n) && /\d/.test(l.text) ? [{ text: l.text, norm: String(n) }] : [];
    });
  } else if (value.kind === "name") {
    const text = from.map((l) => l.text.toLowerCase());
    if (text.some((t) => t.includes(value.norm))) return { result: "equal", actual: value.text };
    const named = from.filter((l) => l.number === undefined && nameWords(l.key).some((w) => NAME_KEYS.has(w)) && !/[@\d]{4}/.test(l.text));
    return named.length > 0 ? { result: "different", actual: named[0]!.text } : { result: "absent" };
  } else {
    found = pick(value.kind);
  }
  if (found.length === 0) return { result: "absent" };
  if (found.some((f) => f.norm === value.norm)) return { result: "equal", actual: value.text };
  const seen = [...new Set(found.map((f) => (value.kind === "day" ? f.text.replace(/^./, (c) => c.toUpperCase()) : f.text)))];
  return { result: "different", actual: seen.slice(0, 3).join(" and ") };
}

/** Arguments first; the result only when the arguments hold nothing of that kind. */
export function compareValue(value: Value, call: Pick<ToolCall, "args" | "result">): Compare {
  const fromArgs = against(value, leaves(call.args));
  if (fromArgs.result !== "absent") return fromArgs;
  return call.result === undefined ? fromArgs : against(value, leaves(call.result));
}
