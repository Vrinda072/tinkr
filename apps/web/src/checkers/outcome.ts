// Outcome claims: "the Save button shows a confirmation", "the menu link opens a dialog", "the Login link goes to the
// dashboard". They promise something you can see after pressing. Pure: words in, words out, no browser.
// outcomeOf reads the claim (with the thing's own name and kind already removed); judgeOutcome compares the promise
// with what was observed after the press. Anything not observed is never a PASS.

export type OutcomeKind = "confirmation" | "message" | "text" | "navigation" | "open" | "appear" | "disappear";

export interface Outcome {
  kind: OutcomeKind;
  /** The quoted text the claim says will show (kind "text"). */
  text?: string;
  /** Content words of what should appear or where it should go ("dashboard"). */
  target: string[];
  /** After "I didn't see": "a confirmation", "the page change". */
  missing: string;
}

/** What was seen between before and after pressing. */
export interface Observed {
  urlBefore: string;
  urlAfter: string;
  /** Visible text lines that were not there before. */
  added: string[];
  /** Visible text lines that were there before and are gone. */
  removed: string[];
  /** Text of alert, status, toast or dialog elements that were not showing before. */
  live: string[];
  /** Messages of native dialogs (alert, confirm) raised by the press. */
  native: string[];
  /** Something expanded or opened (aria-expanded, details). */
  expanded: boolean;
}

export const NOTHING_SEEN: Observed = { urlBefore: "", urlAfter: "", added: [], removed: [], live: [], native: [], expanded: false };

const STOP = new Set(["the", "your", "you", "user", "users", "page", "screen", "view", "now", "then", "after", "when", "pressed", "clicking", "click", "clicked", "that", "this", "its", "and", "for", "with", "some", "new", "them", "they", "him", "her", "his", "right", "away", "there", "here", "up", "out", "it"]);

const SHOW = /(?<![a-z])(?:show(?:s|ed|ing)?|display(?:s|ed|ing)?|giv(?:e|es|ing)|pop(?:s|ped)?[\s-]up|appear(?:s|ed|ing)?|flash(?:es)?|bring(?:s)? up|is shown|is displayed|becom(?:e|es) visible|reveal(?:s|ed)?)(?![a-z])/i;
const NAV = /(?<![a-z])(?:redirect(?:s|ed|ing)?(?:\s+(?:you|users?|them))?(?:\s+to)?|goes\s+to|go\s+to|tak(?:es|ing)\s+(?:you|users?|them|me)\s+to|navigat(?:es|ed|ing)\s+to|leads?\s+to|links?\s+to|sends?\s+(?:you|users?)\s+to|bring(?:s)?\s+(?:you|users?)\s+to|opens?\s+(?:the\s+|your\s+)?(?=[\w -]{1,30}\s(?:page|screen)\b))\s*(.*)$/i;
const OPEN = /(?<![a-z])(?:opens?|shows?|expands?|reveals?|brings? up|pops? up)\s+(?:an?\s+|the\s+|your\s+)?(?:[\w-]+\s+)?(?:dialog|modal|popup|pop-up|menu|drawer|panel|dropdown|drop-down|sidebar|overlay|popover|tooltip|form|window)\b/i;
const GONE = /(?<![a-z])(?:disappear(?:s|ed)?|goes?\s+away|vanish(?:es)?|hides?|gets?\s+hidden|is\s+hidden|fades?\s+out)(?![a-z])/i;
const QUOTED = /["\u201c]([^"\u201d]{1,60})["\u201d]/;
const CONFIRM_NOUN = /(?<![a-z])(?:confirmation|confirmed|confirms?|success(?:ful(?:ly)?)?|saved|checkmark|check mark|tick|thank[\s-]?you|thanks|acknowledg\w+)(?![a-z])/i;
const MESSAGE_NOUN = /(?<![a-z])(?:message|toast|snackbar|notification|alert|banner|notice|feedback|status|popup|pop-up)(?![a-z])/i;

export const CONFIRM_WORDS = /(?<![a-z])(?:saved|success\w*|done|updated|confirm\w*|complete[d]?|thank(?:s|\s+you)|submitted|stored|applied|created|added|sent|all\s+set|changes\s+made)(?![a-z])|[\u2713\u2714]/i;
export const ERRORISH = /(?<![a-z])(?:errors?|invalid|required|failed|failure|couldn['\u2019]?t|can['\u2019]?t|cannot|unable|must|wrong|denied|not\s+saved|try again|please\s+(?:enter|fill|provide|select))(?![a-z])/i;

const words = (s: string): string[] =>
  (s.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) ?? []).filter((w) => w.length >= 3 && !STOP.has(w));

/** What the claim promises will be seen, or null when it promises no visible result (it is only about existing or working). */
export function outcomeOf(rest: string): Outcome | null {
  const nav = NAV.exec(rest);
  if (nav) return { kind: "navigation", target: words(nav[1] ?? ""), missing: "the page change" };
  const shows = SHOW.test(rest);
  const quoted = QUOTED.exec(rest);
  if (shows && quoted) return { kind: "text", text: quoted[1]!.trim(), target: [], missing: `\u201c${quoted[1]!.trim()}\u201d appear` };
  if (OPEN.test(rest)) return { kind: "open", target: [], missing: "anything open" };
  if (GONE.test(rest)) return { kind: "disappear", target: [], missing: "anything go away" };
  if (!shows) return null;
  if (CONFIRM_NOUN.test(rest)) return { kind: "confirmation", target: [], missing: "a confirmation" };
  if (MESSAGE_NOUN.test(rest)) return { kind: "message", target: [], missing: "a message" };
  const after = rest.slice(SHOW.exec(rest)!.index + SHOW.exec(rest)![0].length);
  const target = words(after.length > 0 ? after : rest.slice(0, SHOW.exec(rest)!.index));
  return { kind: "appear", target, missing: target.length > 0 ? `\u201c${target.slice(0, 3).join(" ")}\u201d appear` : "anything new appear" };
}

const q = (s: string): string => `\u201c${s.length > 60 ? `${s.slice(0, 59)}\u2026` : s}\u201d`;
const lower = (a: string[]): string[] => a.map((s) => s.toLowerCase());
const hasWord = (texts: string[], target: string[]): string | undefined =>
  texts.find((t) => target.some((w) => t.toLowerCase().includes(w.replace(/s$/, ""))));

export interface Verdict { matched: boolean; saw: string }

/** Did the observed change match what the claim promised? `saw` says what was seen (for the evidence). */
export function judgeOutcome(o: Outcome, s: Observed): Verdict {
  const none: Verdict = { matched: false, saw: "" };
  const fresh = [...s.added, ...s.live, ...s.native];
  switch (o.kind) {
    case "navigation": {
      if (s.urlBefore === s.urlAfter) return none;
      const path = (() => { try { const u = new URL(s.urlAfter); return `${u.pathname}${u.search}${u.hash}`; } catch { return s.urlAfter; } })();
      const hit = o.target.length === 0 || o.target.some((w) => path.toLowerCase().includes(w) || lower(fresh).some((t) => t.includes(w)));
      return hit ? { matched: true, saw: `Saw the address change to ${path}` } : none;
    }
    case "text": {
      const want = o.text!.toLowerCase();
      const hit = fresh.find((t) => t.toLowerCase().includes(want));
      return hit ? { matched: true, saw: `Saw ${q(o.text!)} appear` } : none;
    }
    case "confirmation": {
      const ok = fresh.filter((t) => !ERRORISH.test(t));
      const words = ok.find((t) => CONFIRM_WORDS.test(t));
      if (words) return { matched: true, saw: `Saw ${q(words)} appear` };
      const live = s.live.find((t) => !ERRORISH.test(t));
      return live ? { matched: true, saw: `Saw ${q(live)} appear` } : none;
    }
    case "message": {
      const hit = [...s.live, ...s.native][0] ?? s.added.find((t) => CONFIRM_WORDS.test(t) || ERRORISH.test(t));
      return hit ? { matched: true, saw: `Saw ${q(hit)} appear` } : none;
    }
    case "open": {
      const hit = s.live[0] ?? s.native[0] ?? s.added[0];
      if (hit) return { matched: true, saw: `Saw something open: ${q(hit)}` };
      return s.expanded ? { matched: true, saw: "Saw something expand" } : none;
    }
    case "appear": {
      if (o.target.length === 0) {
        const hit = fresh[0];
        return hit ? { matched: true, saw: `Saw ${q(hit)} appear` } : none;
      }
      const hit = hasWord(fresh, o.target);
      return hit ? { matched: true, saw: `Saw ${q(hit)} appear` } : none;
    }
    case "disappear":
      return s.removed.length > 0 ? { matched: true, saw: `Saw ${q(s.removed[0]!)} go away` } : none;
  }
}
