// The DOM on top of the scene: the small label under the island, the island's red "!", the character's card (name, words,
// Show me, "1 of 3", close), the name labels and bubble when the island is open. All text goes in with textContent.

import { CREW, NAMES } from "../src/state.js";

const $ = (id) => document.getElementById(id);

export function createUi({ openReport, onPage, onClose, onPick }) {
  const label = $("label"), bang = $("islandBang"), card = $("card"), say = $("say"), closeBtn = $("close"), names = $("names");
  $("show").addEventListener("click", openReport);
  say.querySelector("button").addEventListener("click", openReport);
  $("prev").addEventListener("click", () => onPage(-1));
  $("next").addEventListener("click", () => onPage(1));
  $("cardClose").addEventListener("click", onClose);
  closeBtn.addEventListener("click", onClose);

  const buttons = {};
  for (const who of CREW) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "name"; b.hidden = true; b.dataset.hit = "";
    b.addEventListener("click", () => onPick(who));
    names.appendChild(b); buttons[who] = b;
  }

  const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  function place(el, x, bottom, W, maxRight) {
    const w = el.offsetWidth, left = Math.max(6, Math.min(maxRight - w, x - w / 2));
    el.style.left = `${left}px`; el.style.bottom = `${bottom}px`;
    el.style.setProperty("--tail", `${Math.max(16, Math.min(w - 16, x - left))}px`);
  }
  const show = (el, on) => {
    if (on && el.hidden) { el.hidden = false; requestAnimationFrame(() => el.classList.add("on")); }
    if (!on && !el.hidden) { el.hidden = true; el.classList.remove("on"); }
  };

  return {
    /**
     * v: view(state). g: { W, H, originX (from the left), star: {x,y}, labelY, headOf(who) -> {x, top} | null (or null while
     * rising), feetOf(who) -> {x,y}, arrived: whether the character who is out has reached its place }.
     */
    sync(v, g) {
      const open = v.size === "open";
      show(label, v.label !== null);
      if (v.label !== null) { set(label, v.label); label.style.left = `${g.originX}px`; label.style.bottom = "4px"; }
      show(bang, v.islandBang);
      if (v.islandBang) { bang.style.left = `${g.star.x + 14}px`; bang.style.bottom = `${g.star.y - 6}px`; }

      const c = v.card && g.arrived ? v.card : null;
      show(card, c !== null);
      if (c) {
        set($("cardName"), c.name); set($("cardText"), c.text);
        set($("pageText"), c.count > 1 ? `${c.page} of ${c.count}` : "");
        $("prev").hidden = $("next").hidden = c.count < 2;
        $("prev").disabled = !c.canPrev; $("next").disabled = !c.canNext;
        const head = g.headOf(c.who);
        if (head) place(card, head.x, head.top + 22, g.W, g.W - 160);
      }

      show(closeBtn, open);
      for (const who of CREW) {
        const b = buttons[who], mine = open && g.arrived;
        b.hidden = !mine;
        if (!mine) continue;
        const pos = who === "star" ? { x: g.star.x + 38, y: g.star.y - 8 } : { x: g.feetOf(who).x, y: g.feetOf(who).y - 22 };
        set(b, v.bang.includes(who) ? `${NAMES[who]} !` : NAMES[who]);
        b.style.left = `${pos.x}px`; b.style.bottom = `${pos.y}px`;
      }
      const s = open ? v.bubble : null;
      show(say, s !== null);
      if (s) {
        const [name, text, btn] = [say.children[0], say.children[1], say.children[2]];
        set(name, s.name); set(text, s.text); btn.hidden = !s.showMe;
        const head = g.headOf(s.who);
        if (head) place(say, head.x, head.top + 22, g.W, g.W - 6);
      }
    },
  };
}
