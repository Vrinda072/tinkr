import { describe, expect, it, vi } from "vitest";
import { DEBOUNCE_MS, createDebouncer } from "./watch.js";

/** A fake clock that implements only what the debouncer uses. */
function fakeTimers() {
  let now = 0, id = 0;
  const pending = new Map();
  return {
    setTimeout: (fn, ms) => { pending.set(++id, { at: now + ms, fn }); return id; },
    clearTimeout: (h) => pending.delete(h),
    advance(ms) {
      now += ms;
      for (const [h, t] of [...pending]) if (t.at <= now) { pending.delete(h); t.fn(); }
    },
  };
}

describe("createDebouncer", () => {
  it("is 400ms", () => expect(DEBOUNCE_MS).toBe(400));
  it("fires once, 400ms after the last change", () => {
    const timers = fakeTimers(), fn = vi.fn(), d = createDebouncer(fn, DEBOUNCE_MS, timers);
    d(); timers.advance(300); d(); timers.advance(300); d();
    expect(fn).not.toHaveBeenCalled();
    timers.advance(399);
    expect(fn).not.toHaveBeenCalled();
    timers.advance(1);
    expect(fn).toHaveBeenCalledTimes(1);
    timers.advance(5000);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it("fires again for a later burst, and cancel stops a pending call", () => {
    const timers = fakeTimers(), fn = vi.fn(), d = createDebouncer(fn, 400, timers);
    d(); timers.advance(400); d(); timers.advance(400);
    expect(fn).toHaveBeenCalledTimes(2);
    d(); d.cancel(); timers.advance(1000);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
