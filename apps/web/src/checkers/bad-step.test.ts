import { describe, expect, it } from "vitest";
import { FeatureCheckSchema } from "./grandma.js";
import { badCheckSentence } from "./bad-step.js";

const say = (check: unknown, id = "web-name-persists"): string => {
  const r = FeatureCheckSchema.safeParse(check);
  if (r.success) throw new Error("expected a bad check");
  return badCheckSentence(id, check, r.error.issues);
};
const steps = (...s: unknown[]) => ({ type: "FEATURE", steps: s });
const good = [{ do: "goto", path: "/" }, { do: "fill", target: "Display name", value: "Ada" }, { do: "click", target: "Save profile" }, { do: "reload" }];

describe("a bad check says which check, which step and what is wrong", () => {
  it("an unknown step", () => {
    expect(say(steps(...good, { do: "expect_value", target: "Display name", value: "Ada" }))).toBe(
      'tinkr/checks.json, check "name-persists", step 5: "expect_value" isn\'t a step Tinkr knows. Use one of: goto, fill, click, type, press, reload, expect_text.',
    );
  });
  it("a step with no do", () => {
    expect(say(steps({ target: "x" }))).toBe('tinkr/checks.json, check "name-persists", step 1: it needs a "do" saying what to do. Use one of: goto, fill, click, type, press, reload, expect_text.');
  });
  it("a known step missing a field", () => {
    expect(say(steps({ do: "fill", target: "Name" }))).toMatch(/^tinkr\/checks\.json, check "name-persists", step 1: "fill" needs "value"/);
    expect(say(steps({ do: "press" }))).toMatch(/step 1: "press" needs "key"/);
  });
  it("no steps at all", () => {
    expect(say({ type: "FEATURE" })).toBe('tinkr/checks.json, check "name-persists": it needs a "steps" list with at least one step.');
    expect(say({ type: "FEATURE", steps: [] })).toContain("at least one step");
  });
  it("a repeated claim keeps its suffix, the prefix goes", () => {
    expect(say(steps({ do: "hover" }), "web-name-persists-2")).toContain('check "name-persists-2"');
  });
});
