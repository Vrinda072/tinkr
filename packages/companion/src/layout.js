// Where things go on screen for each window size. Pure numbers, in pixels. "right" and "bottom" measure from the window's
// bottom-right corner, which is the corner the window stays anchored to, so the island does not jump when the window grows.

export const ISLAND = {
  tiny: { k: 3.6, right: 100, bottom: 88 },    // k: pixels per island unit
  alert: { k: 3.6, right: 100, bottom: 88 },
  open: { k: 4.6, right: 260, bottom: 215 },
};

/** Pixels per model unit for a crew member who is out: about 110px tall beside the island, a bit smaller around it. */
export const OUT_SCALE = { alert: 55, open: 40, star: 30 };

/** Where the crew stand in the open window (520 x 420): feet position from the left and bottom. */
export const OPEN_SLOTS = {
  grandma: { x: 62, y: 165 }, thief: { x: 122, y: 78 }, listener: { x: 260, y: 48 }, owl: { x: 398, y: 78 }, trickster: { x: 458, y: 165 },
};

/** Feet position of the one character who is out beside the tiny island, in a window W wide: left of the island. */
export const alertSlot = (W) => ({ x: W - 245, y: 30 });

/** The slot for `who` in this size, or null. */
export function slotFor(size, who, W) {
  if (size === "alert") return alertSlot(W);
  if (size === "open") return OPEN_SLOTS[who] ?? null;
  return null;
}

/** Ease 0..1. */
export const ease = (p) => p * p * (3 - 2 * p);

/** Move `cur` towards `target` by at most `step`. */
export const approach = (cur, target, step) => (cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step));
