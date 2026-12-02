import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { extractClaims } from "./extract.js";
import { parseLibrary } from "./library.js";
import { sayTextOfLastTurn } from "./readers.js";

const repo = (p: string) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const webLib = parseLibrary(JSON.parse(readFileSync(repo("apps/web/checks.json"), "utf-8")));
const botLib = parseLibrary(JSON.parse(readFileSync(repo("apps/bot/checks.json"), "utf-8")));

describe("extractClaims on the demo reply", () => {
  const reply = readFileSync(repo("demo/taskboard/agent-reply.md"), "utf-8");
  const { claims, unmatched } = extractClaims(reply, "web", webLib);

  it("finds the two library claims with their exact sentences", () => {
    expect(claims.map((c) => [c.id, c.plain])).toEqual([
      ["web-survives-refresh", "New tasks now survive a refresh."],
      ["web-tests-pass", "All tests pass."],
      ["web-keyboard-add", "The Add button works with just the keyboard too: type a task and press Enter."],
    ]);
    expect(claims.every((c) => c.source === "agent")).toBe(true);
  });

  it("lists the empty-state sentence as unmatched, and ignores the rest", () => {
    expect(unmatched).toEqual(["I also added a little empty state so the page doesn't look blank."]);
  });
});

describe("extractClaims", () => {
  it("numbers repeated claim ids", () => {
    const { claims } = extractClaims("Tasks survive a refresh. Notes survive a reload.", "web", webLib);
    expect(claims.map((c) => c.id)).toEqual(["web-survives-refresh", "web-survives-refresh-2"]);
  });

  it("fills the bot placeholder from the reply", () => {
    const { claims } = extractClaims("I moved your reminder to Friday.\n", "bot", botLib);
    expect(claims).toHaveLength(1);
    expect(claims[0]?.check).toMatchObject({ type: "BOT_STATE", reminderId: "r1", expectedField: "day", expectedValue: "Friday" });
  });

  it("does not turn hedged or negated library phrases into claims", () => {
    const text = "I'll make sure tasks survive a refresh. Tasks don't survive a refresh yet.";
    expect(extractClaims(text, "web", webLib)).toEqual({ claims: [], unmatched: [] });
  });
});

describe("sayTextOfLastTurn via claims", () => {
  it("is used by the Kiro session reader (see readers.test.ts)", () => {
    expect(sayTextOfLastTurn("")).toBeNull();
  });
});
