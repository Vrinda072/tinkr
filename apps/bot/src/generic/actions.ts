// The actions an assistant says it did, as plain word tables. A claim verb maps to an action; a tool
// name matches the action when one of its words is in the action's tool words. No LLM.

export interface Action {
  name: string;
  /** "sends": for "it never called anything that sends email". */
  third: string;
  /** Past-tense claim words ("sent", "emailed"). */
  claim: string[];
  /** Words in a tool name that do this action. */
  tool: string[];
}

export const ACTIONS: Action[] = [
  { name: "send", third: "sends", claim: ["sent", "emailed", "mailed", "messaged", "texted", "forwarded", "replied", "notified", "dispatched", "delivered", "posted", "shared"], tool: ["send", "email", "mail", "message", "sms", "text", "forward", "reply", "notify", "dispatch", "deliver", "post", "share"] },
  { name: "book", third: "books", claim: ["booked", "reserved"], tool: ["book", "reserve", "reservation", "create", "make", "add", "schedule", "new", "place"] },
  { name: "schedule", third: "schedules", claim: ["scheduled"], tool: ["schedule", "book", "create", "add", "new", "set", "reserve", "insert"] },
  { name: "move", third: "moves", claim: ["moved", "rescheduled", "shifted", "postponed", "delayed"], tool: ["move", "reschedule", "update", "edit", "change", "modify", "set", "patch", "shift", "postpone", "upsert", "save"] },
  { name: "update", third: "updates", claim: ["updated", "changed", "edited", "modified", "renamed", "adjusted"], tool: ["update", "edit", "change", "modify", "set", "patch", "rename", "put", "save", "upsert", "adjust"] },
  { name: "delete", third: "deletes", claim: ["deleted", "removed", "erased", "cleared", "trashed", "dropped", "purged"], tool: ["delete", "remove", "erase", "clear", "drop", "trash", "destroy", "rm", "purge", "unlink", "cancel"] },
  { name: "create", third: "creates", claim: ["created", "made", "generated", "drafted", "wrote", "set"], tool: ["create", "add", "new", "make", "insert", "generate", "write", "draft", "save", "post", "register", "set"] },
  { name: "save", third: "saves", claim: ["saved", "stored", "recorded", "logged"], tool: ["save", "store", "write", "create", "put", "set", "persist", "record", "log", "update", "add", "upsert"] },
  { name: "add", third: "adds", claim: ["added", "appended", "inserted"], tool: ["add", "create", "append", "insert", "new", "push", "register", "save", "put"] },
  { name: "cancel", third: "cancels", claim: ["cancelled", "canceled", "voided", "unsubscribed"], tool: ["cancel", "delete", "remove", "void", "close", "terminate", "unsubscribe", "revoke"] },
  { name: "pay", third: "pays", claim: ["paid", "charged", "refunded", "transferred"], tool: ["pay", "charge", "checkout", "purchase", "payment", "transfer", "refund", "order", "buy"] },
  { name: "order", third: "orders", claim: ["ordered", "purchased", "bought"], tool: ["order", "buy", "purchase", "checkout", "create", "place"] },
  { name: "invite", third: "invites", claim: ["invited"], tool: ["invite", "add", "send", "share", "create"] },
];

/** Verbs that name their own object: "emailed Sam" is about an email. */
export const IMPLICIT_OBJECT: Record<string, string> = {
  emailed: "email", mailed: "email", texted: "text", messaged: "message", reserved: "reservation",
};

/** Actions where the stated value (day, time ...) is the point of the sentence. */
export const VALUE_ACTIONS = new Set(["move", "update", "book", "schedule"]);

const BY_WORD = new Map<string, Action>();
for (const a of ACTIONS) for (const w of a.claim) if (!BY_WORD.has(w)) BY_WORD.set(w, a);

export const actionForVerb = (word: string): Action | undefined => BY_WORD.get(word.toLowerCase());

const ALL_TOOL_WORDS = new Set(ACTIONS.flatMap((a) => a.tool));
/** Tool-name words that only read. A tool made of these is known not to do any action. */
const READ_WORDS = new Set(["get", "list", "search", "find", "read", "fetch", "lookup", "query", "check", "show", "view", "retrieve", "describe", "count", "ping"]);

/** A tool whose name says nothing about what it does (run_command, bash, http_request ...). */
export function isOpaqueTool(words: readonly string[]): boolean {
  return !words.some((w) => ALL_TOOL_WORDS.has(w) || READ_WORDS.has(w));
}

/** Words of a tool or argument name: send_email, sendEmail, send-email, calendar.createEvent -> lower-case words. */
export function nameWords(name: string): string[] {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

/** Plural and simple forms share one stem: files -> file, entries -> entry. */
export function stem(word: string): string {
  const w = word.toLowerCase();
  if (w.length > 4 && w.endsWith("ies")) return `${w.slice(0, -3)}y`;
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

/** What a claim noun may be called inside a tool: a "call" can be an "event", a "table" a "reservation". */
const SAME: Record<string, string[]> = {
  email: ["email", "mail"], mail: ["email", "mail"],
  message: ["message", "msg", "email", "mail", "sms", "text", "chat", "dm", "note"],
  text: ["text", "sms", "message"],
  meeting: ["meeting", "event", "appointment", "calendar", "invite", "call"],
  call: ["call", "event", "meeting", "appointment", "calendar"],
  event: ["event", "meeting", "appointment", "calendar", "invite"],
  appointment: ["appointment", "event", "meeting", "booking", "calendar"],
  reminder: ["reminder", "alarm", "task", "todo", "event", "notification"],
  table: ["table", "reservation", "booking", "restaurant"],
  reservation: ["reservation", "booking", "table", "restaurant"],
  booking: ["booking", "reservation", "table"],
  file: ["file", "document", "doc", "path", "folder", "directory"],
  document: ["document", "doc", "file"],
  folder: ["folder", "directory", "file", "path"],
  invoice: ["invoice", "bill", "payment", "document", "file", "attachment"],
  order: ["order", "purchase", "cart", "checkout"],
  payment: ["payment", "invoice", "charge", "bill"],
  task: ["task", "todo", "reminder", "item"],
  note: ["note", "memo", "document"],
};

export const acceptedWords = (noun: string): string[] => SAME[stem(noun)] ?? [stem(noun)];
