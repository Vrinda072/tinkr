// Values a claim states (a day, a time, a date, an email address, a number, a quoted name) and the same kind
// of value found in a tool call. "Same thing" means the same kind: a day is compared with days, a time with
// times, an email with email addresses. Pure.

export type ValueKind = "day" | "time" | "date" | "email" | "number" | "name";
export interface Value {
  kind: ValueKind;
  /** As the assistant wrote it: "Friday", "3pm", "sam@x.com". */
  text: string;
  /** Comparable form: "friday", "15:00", "03-07", "sam@x.com", "20", "team sync". */
  norm: string;
  /** For numbers: what is counted ("people"), else "". */
  label: string;
}

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)`;

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const ISO_DATE = /(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g;
const WORD_DATE = new RegExp(String.raw`\b(${MONTH})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b|\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(${MONTH})\b`, "gi");
const TIME = /(?<![\d:.])(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm|a\.m\.|p\.m\.)(?![a-z])|(?<![\d:.])([01]?\d|2[0-3]):([0-5]\d)(?::\d{2})?(?!\d)/gi;
const DAY = new RegExp(String.raw`\b(${DAYS.join("|")})\b`, "gi");
const QUOTED = /["\u201c]([^"\u201d]{2,60})["\u201d]/g;
const MONEY = /(?:[$\u20ac\u00a3]\s?(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s?(?:dollars|usd|euros|eur|pounds|gbp)\b)/gi;
const COUNT = /(?<![\w:$.\-/])(\d{1,4})\s+([a-z]{3,})/gi;

const monthIndex = (m: string): number => MONTHS.indexOf(m.slice(0, 3).toLowerCase()) + 1;
const two = (n: number): string => String(n).padStart(2, "0");

function timeNorm(h: string, min: string | undefined, ampm: string | undefined): string | null {
  let hour = Number(h);
  if (ampm) {
    const pm = ampm.toLowerCase().startsWith("p");
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (pm ? 12 : 0);
  }
  return `${two(hour)}:${min ?? "00"}`;
}

/** Day of the week of an ISO date, from the date alone (no clock, no time zone). */
export const weekdayOf = (y: number, m: number, d: number): string => DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]!;

/** Every value of every kind in `text`, in order of appearance. */
export function valuesIn(text: string): Value[] {
  const out: (Value & { at: number })[] = [];
  let masked = text;
  const mask = (m: RegExpMatchArray): void => { masked = masked.slice(0, m.index) + " ".repeat(m[0].length) + masked.slice(m.index! + m[0].length); };
  const scan = (re: RegExp): RegExpMatchArray[] => [...masked.matchAll(re)];

  for (const m of scan(EMAIL)) { out.push({ kind: "email", text: m[0], norm: m[0].toLowerCase(), label: "", at: m.index! }); mask(m); }
  for (const m of scan(QUOTED)) { out.push({ kind: "name", text: m[1]!, norm: m[1]!.trim().toLowerCase(), label: "", at: m.index! }); mask(m); }
  for (const m of scan(ISO_DATE)) { out.push({ kind: "date", text: m[0], norm: `${m[2]}-${m[3]}`, label: "", at: m.index! }); mask(m); }
  for (const m of scan(WORD_DATE)) {
    const mon = monthIndex(m[1] ?? m[4]!);
    out.push({ kind: "date", text: m[0], norm: `${two(mon)}-${two(Number(m[2] ?? m[3]))}`, label: "", at: m.index! });
    mask(m);
  }
  for (const m of scan(TIME)) {
    const n = m[4] !== undefined ? timeNorm(m[4], m[5], undefined) : timeNorm(m[1]!, m[2], m[3]);
    if (n) { out.push({ kind: "time", text: m[0].trim(), norm: n, label: "", at: m.index! }); mask(m); }
  }
  for (const m of scan(DAY)) { out.push({ kind: "day", text: m[0], norm: m[1]!.toLowerCase(), label: "", at: m.index! }); mask(m); }
  for (const m of scan(MONEY)) { out.push({ kind: "number", text: m[0].trim(), norm: String(Number(m[1] ?? m[2])), label: "money", at: m.index! }); mask(m); }
  for (const m of scan(COUNT)) {
    if (/^(?:am|pm|st|nd|rd|th)$/i.test(m[2]!) || /^(?:19|20)\d\d$/.test(m[1]!)) continue;
    out.push({ kind: "number", text: `${m[1]} ${m[2]}`, norm: String(Number(m[1])), label: m[2]!.toLowerCase(), at: m.index! });
  }
  return out.sort((a, b) => a.at - b.at).map(({ at: _at, ...v }) => v);
}
