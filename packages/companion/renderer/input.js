// Pointer and keyboard. The window is click-through; this tells main when the pointer is on something (the island, a character
// who is out, a bubble or a button) so only then it takes clicks. Dragging the island moves the window (main saves the spot).

const DRAG_PX = 4;

/** hit(x, y) -> "island" | a crew id | null for what the scene has there. */
export function createInput({ api, hit, onIsland, onCrew, onEscape }) {
  let interactive = false, down = null, dragging = false;
  const want = (on) => { if (on !== interactive) { interactive = on; api.setInteractive(on); } };
  const overDom = (e) => !!document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-hit]");

  addEventListener("mousemove", (e) => {
    if (down && e.buttons & 1) {
      if (!dragging && (down.target === "island" || down.target === "star") && Math.hypot(e.screenX - down.sx, e.screenY - down.sy) > DRAG_PX) dragging = true;
      if (dragging) { api.drag(e.screenX - down.sx, e.screenY - down.sy); down.sx = e.screenX; down.sy = e.screenY; }
      return;
    }
    const target = hit(e.clientX, e.clientY);
    document.body.style.cursor = target ? "pointer" : "";
    want(target !== null || overDom(e));
  });
  document.addEventListener("mouseleave", () => { if (!dragging) want(false); });
  addEventListener("mousedown", (e) => {
    if (e.button !== 0 || overDom(e)) return;
    const target = hit(e.clientX, e.clientY);
    if (target) { down = { target, sx: e.screenX, sy: e.screenY }; dragging = false; }
  });
  addEventListener("mouseup", () => {
    const d = down; down = null;
    if (!d) return;
    if (dragging) { dragging = false; api.dragEnd(); return; }
    if (d.target === "island" || d.target === "star") onIsland(d.target);
    else onCrew(d.target);
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") onEscape(); });
}
