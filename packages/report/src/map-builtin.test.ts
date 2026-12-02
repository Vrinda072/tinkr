import { describe, expect, it } from "vitest";
import type { EvidenceItem, ResultEntry } from "@tinkr/verifier";
import { MAX_BUBBLE, mapEntry, whoFor } from "./map.js";

const entry = (o: Partial<ResultEntry>): ResultEntry => ({
  claimId: "web-x", plain: "x", app: "web", source: "agent", verdict: "PASS", reason: "ok", checker: "grandma", evidence: [], ...o,
});
const step = (index: number, description: string, status: "ok" | "failed" = "ok"): EvidenceItem => ({ kind: "step", index, description, status });
const Q = (s: string): string => `\u201c${s}\u201d`;
const open = step(0, "Open your app");

const loads = (failedAt?: number): EvidenceItem[] =>
  ["Open your app", "See some text on the page", "Check there were no page errors"]
    .slice(0, failedAt === undefined ? 3 : failedAt + 1)
    .map((d, i) => step(i, d, i === failedAt ? "failed" : "ok"));

const cases: [string, ResultEntry, string, string][] = [
  ["app loads", entry({ evidence: loads() }),
    "I opened your app and it loaded with no errors.", "Your app loads with no errors."],
  ["app answered with an error", entry({ verdict: "FAIL", failedStep: 0, evidence: loads(0) }),
    "I opened your app, but it answered with an error.", "Your app didn't load properly."],
  ["blank page", entry({ verdict: "FAIL", failedStep: 1, evidence: loads(1) }),
    "I opened your app, but the page was blank.", "The page was blank."],
  ["page error", entry({ verdict: "FAIL", failedStep: 2, evidence: loads(2) }),
    "I opened your app, but the page raised an error.", "Your app didn't load properly."],
  ["not found", entry({ verdict: "FAIL", failedStep: 1, evidence: [open, step(1, `Look for a button called ${Q("Save")} on your home page`, "failed"), step(2, `Look for a button called ${Q("Save")} on /settings`, "failed")] }),
    `I couldn't find a button called ${Q("Save")} anywhere.`, `I couldn't find ${Q("Save")}.`],
  ["not found, an input", entry({ verdict: "FAIL", failedStep: 1, evidence: [open, step(1, `Look for an input called ${Q("Email")} on your home page`, "failed")] }),
    `I couldn't find an input called ${Q("Email")} anywhere.`, `I couldn't find ${Q("Email")}.`],
  ["found, exists", entry({ evidence: [open, step(1, `Found a button called ${Q("Save")} on your home page`)] }),
    `I found ${Q("Save")} on your app.`, `Found ${Q("Save")}.`],
  ["found, pressed, changed", entry({ evidence: [open, step(1, `Found a button called ${Q("Save")} on your home page`), step(2, `Pressed ${Q("Save")}`), step(3, "Saw something change")] }),
    `I found ${Q("Save")}, pressed it, and something changed.`, `Found ${Q("Save")}; it works.`],
  ["found, can't tell if it saves", entry({ verdict: "COULDNT_CHECK", reason: "long sentence", evidence: [open, step(1, `Found a button called ${Q("Save")} on your home page`), step(2, `Pressed ${Q("Save")}`), step(3, "Saw something change"), step(4, "Can't see whether it saves your notes")] }),
    `I found ${Q("Save")}, but I can't tell if it really saves.`, "Found it; can't tell if it works."],
  ["found, not pressed", entry({ verdict: "COULDNT_CHECK", reason: "long sentence", evidence: [open, step(1, `Found a button called ${Q("Delete")} on your home page`), step(2, `Didn't press ${Q("Delete")}`)] }),
    `I found ${Q("Delete")} but didn't press it, so I can't say what it does.`, "Found it, but I didn't press it."],
  ["pressed, error", entry({ verdict: "FAIL", failedStep: 3, evidence: [open, step(1, `Found a button called ${Q("Broken")} on your home page`), step(2, `Pressed ${Q("Broken")}`), step(3, "The page raised an error", "failed")] }),
    `I found ${Q("Broken")} and pressed it, but the page raised an error.`, "It raised an error when pressed."],
  ["pressed, nothing changed keeps the checker's sentence", entry({ verdict: "COULDNT_CHECK", reason: "I found the Save button and pressed it, but nothing visibly changed, so I can't tell if it works.", evidence: [open, step(1, `Found a button called ${Q("Save")} on your home page`), step(2, `Pressed ${Q("Save")}`)] }),
    "I found the Save button and pressed it, but nothing visibly changed, so I can't tell if it works.", "I couldn\u2019t check this one."],
  ["app not running keeps the plain sentence", entry({ verdict: "COULDNT_CHECK", reason: "Your app isn't running, so I couldn't try this.", evidence: [{ kind: "log", text: "I tried http://localhost:3000 and nothing answered." }] }),
    "Your app isn't running, so I couldn't try this.", "I couldn\u2019t check this one."],
];

describe("Grandma's built-in checks: voice and bubble come from the evidence", () => {
  it.each(cases)("%s", (_name, e, voice, bubble) => {
    const c = mapEntry(e);
    expect(c.who).toBe("grandma");
    expect(c.voice).toBe(voice);
    expect(c.bubble).toBe(bubble);
    expect(c.bubble.length).toBeLessThanOrEqual(MAX_BUBBLE);
  });

  it("keeps these with Grandma, not the Listener or the star", () => {
    for (const [, e] of cases) expect(whoFor(e)).toBe("grandma");
  });
});
