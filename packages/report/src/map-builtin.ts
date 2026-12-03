// Words for Grandma's built-in checks (the app loads, find it and try it). Built only from the step
// wording the checkers record; anything else returns null and map.ts falls back to its usual lines.

import type { EvidenceItem } from "@tinkr/verifier";

type Step = Extract<EvidenceItem, { kind: "step" }>;
export interface BuiltinWords { voice: string; bubble: string }

const LOOK = /^Look for (an? \w+) called \u201c(.+)\u201d on /;
const FOUND = /^Found an? \w+ called \u201c(.+)\u201d on /;
const CANT_TELL = /^Can't see whether it (\S+)/;
const NOT_PRESSED = /^Didn't press /;

const q = (s: string): string => `\u201c${s}\u201d`;

export function builtinWords(verdict: "PASS" | "FAIL" | "MISLEADING" | "COULDNT_CHECK", steps: readonly Step[], reason = ""): BuiltinWords | null {
  const texts = steps.map((s) => s.description);
  const failed = steps.find((s) => s.status === "failed")?.description;

  // The app opened but another page of the live site is broken: the checker's own sentence says which and why.
  const brokenPage = failed !== undefined ? /^Open (\/\S*)$/.exec(failed) : null;
  if (verdict === "FAIL" && brokenPage && reason !== "") return { voice: reason, bubble: `${brokenPage[1]} is broken.` };

  // "Open your app" only ever fails in the loads check (the find check treats an unreachable app as unchecked).
  if (texts.includes("See some text on the page") || texts.includes("Check there were no page errors") || failed === "Open your app") {
    if (verdict === "PASS") return { voice: "I opened your app and it loaded with no errors.", bubble: "Your app loads with no errors." };
    if (verdict !== "FAIL") return null;
    const why = failed === "Open your app" ? "it answered with an error" : failed === "See some text on the page" ? "the page was blank" : "the page raised an error";
    return { voice: `I opened your app, but ${why}.`, bubble: failed === "See some text on the page" ? "The page was blank." : "Your app didn't load properly." };
  }

  const look = texts.map((t) => LOOK.exec(t)).find(Boolean);
  const name = look?.[2] ?? texts.map((t) => FOUND.exec(t)).find(Boolean)?.[1];
  if (name === undefined) return null;

  if (verdict === "FAIL" && look && failed !== undefined && LOOK.test(failed)) {
    return { voice: `I couldn't find ${look[1]} called ${q(name)} anywhere.`, bubble: `I couldn't find ${q(name)}.` };
  }
  if (verdict === "FAIL" && failed === "The page raised an error") {
    return { voice: `I found ${q(name)} and pressed it, but the page raised an error.`, bubble: "It raised an error when pressed." };
  }
  if (verdict === "PASS") {
    const saw = texts.find((t) => /^Saw (?!something change)/.test(t));
    if (saw) return { voice: `I found ${q(name)}, pressed it, and ${saw.charAt(0).toLowerCase()}${saw.slice(1)}.`, bubble: `Found ${q(name)}; ${saw.charAt(0).toLowerCase()}${saw.slice(1)}.` };
    return texts.includes("Saw something change")
      ? { voice: `I found ${q(name)}, pressed it, and something changed.`, bubble: `Found ${q(name)}; it works.` }
      : { voice: `I found ${q(name)} on your app.`, bubble: `Found ${q(name)}.` };
  }
  if (verdict === "COULDNT_CHECK") {
    const tell = texts.map((t) => CANT_TELL.exec(t)).find(Boolean);
    if (tell) return { voice: `I found ${q(name)}, but I can't tell if it really ${tell[1]}.`, bubble: "Found it; can't tell if it works." };
    if (texts.some((t) => NOT_PRESSED.test(t))) {
      return { voice: `I found ${q(name)} but didn't press it, so I can't say what it does.`, bubble: "Found it, but I didn't press it." };
    }
  }
  return null;
}
