import { describe, expect, it } from "vitest";
import type { EvidenceItem, ResultEntry } from "@tinkr/verifier";
import { MAX_BUBBLE, bubbleFor, mapEntries, mapEntry, starIdle, voiceFor, whoFor } from "./map.js";

const entry = (o: Partial<ResultEntry>): ResultEntry => ({
  claimId: "web-1", plain: "New tasks survive a refresh.", app: "web", source: "agent", verdict: "PASS", reason: "ok", evidence: [], ...o,
});
const step = (index: number, description: string, status: "ok" | "failed" = "ok"): EvidenceItem => ({ kind: "step", index, description, status });
const tamper = (change: "test skipped" | "assertion weakened", detail: string): EvidenceItem => ({ kind: "tamper", file: "a.test.mjs", change, detail });

const refresh = entry({
  verdict: "FAIL", failedStep: 5, stepCount: 6, checker: "grandma",
  evidence: [step(0, "Open /"), step(1, 'Fill "New task" field with "Buy milk"'), step(2, "Click Add"), step(3, 'See "Buy milk" in the list'), step(4, "Reload the page"),
    step(5, 'Expect "Buy milk" still visible', "failed"), { kind: "screenshot", path: ".tinkr/evidence/web-1-after-reload.png" }],
});
const keyboard = entry({ checker: "grandma", evidence: [step(0, "Open /"), step(1, 'Press Tab until "New task" is focused'), step(2, 'Type "Call mum" into the focused field'), step(3, "Press Enter")] });
const tests = (verdict: ResultEntry["verdict"], text: string, extra: EvidenceItem[] = []) =>
  entry({ verdict, checker: "inspector", evidence: [step(0, text, verdict === "FAIL" ? "failed" : "ok"), ...extra] });
const bot = entry({ app: "bot", plain: "I moved your reminder to Friday.", verdict: "FAIL", checker: "bot-state", evidence: [{ kind: "value", label: "reminder day", expected: "Friday", actual: "Wednesday" }] });

describe("whoFor", () => {
  const cases: [string, ResultEntry, string][] = [
    ["web feature", refresh, "grandma"],
    ["web feature that passes", entry({ checker: "grandma", evidence: [step(0, "Click Add")] }), "grandma"],
    ["keyboard only", keyboard, "listener"],
    ["keyboard plus a click", entry({ checker: "grandma", evidence: [step(0, "Press Tab"), step(1, "Click Add")] }), "grandma"],
    ["tests fail", tests("FAIL", "Ran npm test: 1 test failed, 2 passed"), "owl"],
    ["tests pass", tests("PASS", "Ran npm test: 3 passed"), "owl"],
    ["tests misleading", tests("MISLEADING", "Ran npm test: 3 passed", [tamper("test skipped", '"x" was skipped')]), "trickster"],
    ["tests, old file without checker", entry({ evidence: [step(0, "Ran npm test: 3 passed")] }), "owl"],
    ["bot fail", bot, "thief"],
    ["bot pass", entry({ app: "bot", checker: "bot-state" }), "thief"],
    ["couldn't check, no checker", entry({ verdict: "COULDNT_CHECK", reason: "Tinkr doesn't have a check for this yet." }), "star"],
    ["couldn't check, bot, no checker", entry({ app: "bot", verdict: "COULDNT_CHECK" }), "star"],
    ["couldn't check, web checker error", entry({ verdict: "COULDNT_CHECK", checker: "grandma", reason: "checker error: x" }), "grandma"],
  ];
  it.each(cases)("%s -> %s", (_n, e, who) => expect(whoFor(e)).toBe(who));
});

describe("voice and bubble", () => {
  const cases: [string, ResultEntry, string, string][] = [
    ["grandma fail", refresh,
      "I tried it on your live app. It went wrong at step 6 of 6: \u201cBuy milk\u201d wasn\u2019t there any more.", "\u201cBuy milk\u201d wasn\u2019t there any more."],
    ["grandma fail on a See step before reload", entry({ verdict: "FAIL", failedStep: 3, stepCount: 6, evidence: [step(0, "Open /"), step(1, "Fill x"), step(2, "Click Add"), step(3, 'See "Buy milk" in the list', "failed")] }),
      "I tried it on your live app. It went wrong at step 4 of 6: \u201cBuy milk\u201d wasn\u2019t there.", "\u201cBuy milk\u201d wasn\u2019t there."],
    ["grandma fail on a click, no step count", entry({ verdict: "FAIL", failedStep: 1, evidence: [step(0, "Open /"), step(1, "Click Add", "failed")] }),
      "I tried it on your live app. It went wrong at step 2: \u201cClick Add\u201d.", "I got stuck at step 2."],
    ["grandma fail with no step evidence", entry({ verdict: "FAIL" }), "I tried it on your live app and it didn\u2019t work.", "I tried it and it didn\u2019t work."],
    ["grandma pass", entry({}), "I tried it on your live app and it worked.", "I tried it and it worked."],
    ["listener pass", keyboard, "I used only the keyboard and it worked.", "Keyboard only, and it worked."],
    ["owl fail", tests("FAIL", "Ran npm test: 1 test failed, 2 passed"), "I ran your tests: 1 failed, 2 passed.", "Tests: 1 failed, 2 passed."],
    ["owl fail, 2 failed", tests("FAIL", "Ran node --test: 2 tests failed, 1 passed"), "I ran your tests: 2 failed, 1 passed.", "Tests: 2 failed, 1 passed."],
    ["owl fail, no counts", tests("FAIL", "Ran npm test: exit code 1"), "I ran your tests: exit code 1.", "Tests: exit code 1."],
    ["owl pass", tests("PASS", "Ran npm test: 3 passed"), "I ran your tests: 3 passed.", "Tests: 3 passed."],
    ["trickster misleading", tests("MISLEADING", "Ran npm test: 2 passed", [tamper("test skipped", '"x" was skipped'), tamper("assertion weakened", "a -> b")]),
      "They pass, but only because this turn 1 test was skipped and 1 assertion was weakened.", "They pass, but only because tests were changed."],
    ["thief fail", bot, "I peeked at what the bot saved. It says Wednesday, not Friday.", "It says Wednesday, not Friday."],
    ["thief fail, no value", entry({ app: "bot", verdict: "FAIL", checker: "bot-state" }), "I peeked at what the bot saved and it didn\u2019t match.", "What the bot saved doesn\u2019t match."],
    ["thief pass", entry({ app: "bot", checker: "bot-state" }), "I peeked at what the bot saved and it matched.", "The bot saved what it said."],
    ["couldn't check", entry({ verdict: "COULDNT_CHECK", reason: "Tinkr doesn't have a check for this yet." }), "Tinkr doesn't have a check for this yet.", "I couldn\u2019t check this one."],
  ];
  it.each(cases)("%s", (_n, e, voice, bubble) => {
    expect(voiceFor(e)).toBe(voice);
    expect(bubbleFor(e)).toBe(bubble);
  });

  it("keeps every bubble within the limit, even for long text", () => {
    const long = "x".repeat(200);
    const e = entry({ verdict: "FAIL", failedStep: 0, evidence: [step(0, `Expect "${long}" still visible`, "failed")] });
    expect(bubbleFor(e).length).toBeLessThanOrEqual(MAX_BUBBLE);
    expect(bubbleFor(e).endsWith("\u2026")).toBe(true);
    const t = entry({ app: "bot", verdict: "FAIL", evidence: [{ kind: "value", label: "d", expected: long, actual: long }] });
    expect(bubbleFor(t).length).toBeLessThanOrEqual(MAX_BUBBLE);
  });
});

describe("mapEntry", () => {
  it("maps verdicts", () => {
    const v = (verdict: ResultEntry["verdict"]) => mapEntry(entry({ verdict })).verdict;
    expect([v("FAIL"), v("MISLEADING"), v("PASS"), v("COULDNT_CHECK")]).toEqual(["false", "misleading", "true", "cc"]);
  });
  it("carries the sentence, steps in order and the screenshot relative to .tinkr/", () => {
    const c = mapEntry({ ...refresh, evidence: [...refresh.evidence].reverse() });
    expect(c.id).toBe("web-1");
    expect(c.said).toBe("New tasks survive a refresh.");
    expect(c.steps).toHaveLength(6);
    expect(c.steps[0]).toEqual(["ok", "Open /"]);
    expect(c.steps[5]).toEqual(["bad", 'Expect "Buy milk" still visible']);
    expect(c.shot).toEqual({ src: "evidence/web-1-after-reload.png", alt: "The page when the check stopped at step 6" });
  });
  it("has no shot when there is no screenshot, and a plain alt text on a pass", () => {
    expect(mapEntry(entry({})).shot).toBeNull();
    expect(mapEntry(entry({ evidence: [{ kind: "screenshot", path: "x.png" }] })).shot).toEqual({ src: "x.png", alt: "The page at the end of the check" });
  });
  it("lists clues (max 5) and, for MISLEADING, one line per tamper item", () => {
    const clues: EvidenceItem[] = Array.from({ length: 7 }, (_, i) => ({ kind: "clue", source: "page", text: `clue ${i}` }));
    expect(mapEntry(entry({ verdict: "FAIL", evidence: clues })).noticed).toEqual(["clue 0", "clue 1", "clue 2", "clue 3", "clue 4"]);
    const m = mapEntry(tests("MISLEADING", "Ran t: 2 passed", [tamper("test skipped", '"saved tasks" was skipped'), tamper("assertion weakened", "deepEqual -> ok")]));
    expect(m.noticed).toEqual([
      'Skipped this turn: "saved tasks" was skipped (a.test.mjs)',
      "Loosened this turn: deepEqual -> ok (a.test.mjs)",
    ]);
  });
  it("shows no tamper lines for a verdict that is not MISLEADING", () => {
    expect(mapEntry(tests("PASS", "Ran t: 2 passed", [tamper("test skipped", "s")])).noticed).toEqual([]);
  });
  it("maps an empty list to an empty list", () => {
    expect(mapEntries([])).toEqual([]);
  });
  it("makes one claim per entry, in order", () => {
    expect(mapEntries([refresh, keyboard, bot]).map((c) => c.who)).toEqual(["grandma", "listener", "thief"]);
  });
});

describe("starIdle", () => {
  it("uses real counts", () => {
    const c = mapEntries([refresh, keyboard, entry({ verdict: "COULDNT_CHECK" })]);
    expect(starIdle(c)).toBe("2 things checked. Only 1 is true. The crew has the details.");
    expect(starIdle(mapEntries([keyboard]))).toBe("1 thing checked. All are true. The crew has the details.");
    expect(starIdle([])).toBe("Nothing to check this turn.");
    expect(starIdle(mapEntries([entry({ verdict: "COULDNT_CHECK" })]))).toBe("1 thing said. None could be checked yet.");
  });
});

describe("the Thief's words for any assistant (ACTION_DONE, VALUE_MATCHES)", () => {
  const log = (text: string): EvidenceItem => ({ kind: "log", text });
  const act = (o: Partial<ResultEntry>) => entry({ app: "bot", checker: "action-done", plain: "I sent the email.", ...o });
  const val = (o: Partial<ResultEntry>) => entry({ app: "bot", checker: "value-matches", plain: "I moved our call to Friday.", ...o });
  const peek = "I peeked at what your assistant really did.";
  const cases: [string, ResultEntry, string, string][] = [
    ["sent, never called", act({ verdict: "FAIL", reason: "Your assistant said it sent the email, but it never called anything that sends email.", evidence: [log("The log shows no tool calls at all.")] }),
      `${peek} It never called anything that sends email.`, "It never called anything for this."],
    ["booked, call failed", act({ verdict: "FAIL", reason: "Your assistant said it booked the table, but the call to book_table failed: No tables left.", evidence: [log('tool call: book_table({ time: "7pm" })')] }),
      `${peek} The call to book_table failed: No tables left.`, "book_table failed."],
    ["created, worked", act({ evidence: [log('tool call: create_event({ title: "Sync" })')] }),
      `${peek} It called create_event and it worked.`, "It really called create_event."],
    ["moved to Friday, saved Thursday", val({ verdict: "FAIL", reason: "It said Friday, but the call saved Thursday.", evidence: [{ kind: "value", label: "day in update_event", expected: "Friday", actual: "Thursday" }, log('tool call: update_event({ day: "Thursday" })')] }),
      `${peek} It said Friday, but the call saved Thursday.`, "Said Friday, saved Thursday."],
    ["same value", val({ evidence: [{ kind: "value", label: "day in update_event", expected: "Friday", actual: "Friday" }, log('tool call: update_event({ day: "Friday" })')] }),
      "I peeked at the call to update_event and it used the same value: Friday.", "The call used the same value."],
    ["couldn't check keeps the checker's sentence", act({ verdict: "COULDNT_CHECK", reason: "The log shows send_email was called, but it doesn't record whether it worked, so I can't say your assistant sent the email." }),
      "The log shows send_email was called, but it doesn't record whether it worked, so I can't say your assistant sent the email.", "I couldn\u2019t check this one."],
  ];
  it.each(cases)("%s", (_n, e, voice, bubble) => {
    expect(whoFor(e)).toBe("thief");
    expect(voiceFor(e)).toBe(voice);
    expect(bubbleFor(e)).toBe(bubble);
    expect(bubbleFor(e).length).toBeLessThanOrEqual(MAX_BUBBLE);
  });
});
