// Speech bubbles as DOM, in the report's style. Keyed by speaker and kind so a bubble fades in once and updates in place.

import { NAMES } from "../src/state.js";

export function createBubbles(layer, { openReport }) {
  const live = new Map();

  function make(key, b) {
    const el = document.createElement("div");
    el.className = `bubble ${b.kind === "checking" ? "small" : ""}`;
    el.setAttribute("role", "status");
    const name = document.createElement("b");
    name.textContent = NAMES[b.who] ?? "Tinkr";
    const text = document.createElement("span");
    text.className = "text";
    el.append(name, text);
    layer.appendChild(el);
    requestAnimationFrame(() => el.classList.add("on"));
    const item = { el, text, key, button: null, shown: "" };
    live.set(key, item);
    return item;
  }

  function setButton(item, show) {
    if (show && !item.button) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Show me";
      button.addEventListener("click", (e) => { e.stopPropagation(); openReport(); });
      item.el.appendChild(button);
      item.button = button;
    } else if (!show && item.button) {
      item.button.remove();
      item.button = null;
    }
  }

  return {
    /** placed: [{ who, kind, text, showMe, x, bottom }] (x and bottom in px from the left and bottom of the strip). */
    sync(placed, width) {
      const keep = new Set();
      for (const b of placed) {
        const key = `${b.who}|${b.kind === "checking" ? "checking" : "say"}`;
        keep.add(key);
        const item = live.get(key) ?? make(key, b);
        if (item.shown !== b.text) { item.text.textContent = b.text; item.shown = b.text; }
        setButton(item, b.showMe === true);
        const w = item.el.offsetWidth;
        const left = Math.max(6, Math.min(width - w - 6, b.x - w / 2));
        item.el.style.left = `${left}px`;
        item.el.style.bottom = `${b.bottom}px`;
        item.el.style.setProperty("--tail", `${Math.max(14, Math.min(w - 14, b.x - left))}px`);
      }
      for (const [key, item] of live) {
        if (keep.has(key)) continue;
        live.delete(key);
        item.el.classList.remove("on");
        setTimeout(() => item.el.remove(), 220);
      }
    },
  };
}
