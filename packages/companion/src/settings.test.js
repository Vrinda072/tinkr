import { describe, expect, it } from "vitest";
import { parseSettings, serializeSettings } from "./settings.js";

describe("settings", () => {
  it("round-trips the island position", () => {
    expect(parseSettings(serializeSettings({ anchor: { x: 1200.4, y: 700.6 } }))).toEqual({ anchor: { x: 1200, y: 701 } });
  });
  it.each(["", "not json", "null", "5", "[]", "{}", '{"anchor":null}', '{"anchor":{"x":"1","y":2}}', '{"anchor":{"x":1}}', '{"anchor":{"x":null,"y":2}}'])("falls back to no position for %j", (text) => {
    expect(parseSettings(text)).toEqual({ anchor: null });
  });
  it("writes null when there is no position", () => expect(JSON.parse(serializeSettings({ anchor: null }))).toEqual({ anchor: null }));
});
