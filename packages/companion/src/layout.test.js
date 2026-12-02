import { describe, expect, it } from "vitest";
import { ISLAND, OPEN_SLOTS, OUT_SCALE, alertSlot, approach, ease, slotFor } from "./layout.js";
import { SIZES } from "./paths.js";

describe("layout", () => {
  it("the island stays on the same spot from the anchored corner when the window grows to alert", () => {
    expect(ISLAND.alert).toEqual(ISLAND.tiny);
  });
  it("the tiny island fits its 200px window", () => {
    const { k, right, bottom } = ISLAND.tiny;
    expect(right + 25 * k).toBeLessThanOrEqual(SIZES.tiny.width);
    expect(right - 25 * k).toBeGreaterThanOrEqual(0);
    expect(bottom - 18 * k).toBeGreaterThanOrEqual(0);
    expect(bottom + 25 * k).toBeLessThanOrEqual(SIZES.tiny.height);
  });
  it("the open island and crew fit the open window", () => {
    const { k, right, bottom } = ISLAND.open, { width, height } = SIZES.open;
    expect(right - 25 * k).toBeGreaterThanOrEqual(0);
    expect(right + 25 * k).toBeLessThanOrEqual(width);
    expect(bottom - 18 * k).toBeGreaterThanOrEqual(0);
    expect(bottom + 25 * k).toBeLessThanOrEqual(height);
    for (const s of Object.values(OPEN_SLOTS)) {
      expect(s.x - 35).toBeGreaterThanOrEqual(0);
      expect(s.x + 35).toBeLessThanOrEqual(width);
      expect(s.y + 2.2 * OUT_SCALE.open).toBeLessThanOrEqual(height);
    }
    expect(Object.keys(OPEN_SLOTS)).toEqual(["grandma", "thief", "listener", "owl", "trickster"]);
  });
  it("one character fits beside the tiny island in the alert window with room for a bubble above", () => {
    const { width, height } = SIZES.alert, s = alertSlot(width);
    expect(s.x - 40).toBeGreaterThanOrEqual(0);
    expect(s.x + 40).toBeLessThan(width - ISLAND.alert.right - 20 * ISLAND.alert.k + 40);
    expect(height - (s.y + 2.2 * OUT_SCALE.alert)).toBeGreaterThanOrEqual(100);
  });
  it("slotFor", () => {
    expect(slotFor("tiny", "owl", 200)).toBeNull();
    expect(slotFor("alert", "owl", 420)).toEqual(alertSlot(420));
    expect(slotFor("open", "owl", 520)).toEqual(OPEN_SLOTS.owl);
    expect(slotFor("open", "star", 520)).toBeNull();
  });
  it("ease and approach", () => {
    expect([ease(0), ease(0.5), ease(1)]).toEqual([0, 0.5, 1]);
    expect(approach(0, 1, 0.3)).toBe(0.3);
    expect(approach(0.9, 1, 0.3)).toBe(1);
    expect(approach(0.2, 0, 0.3)).toBe(0);
  });
});
