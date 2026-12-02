// The loop: the tiny island, the star, and the crew members who are out. State comes from ../src/state.js; this file only draws it.

import * as THREE from "three";
import { angLerp, idle, stillPose, waving } from "./animate.js";
import { buildCrew, exclaim } from "./crew.js";
import { createInput } from "./input.js";
import { buildIsland, HIT_LAYER } from "./island.js";
import { createSparkles } from "./sparkles.js";
import { createSound } from "./sound.js";
import { createStage } from "./stage.js";
import { createUi } from "./ui.js";
import { approach, ease, ISLAND, OUT_SCALE, slotFor } from "../src/layout.js";
import { CREW, createState, onClick, onClose, onFiles, onIslandClick, onPage, onStatus, tick, view } from "../src/state.js";

const api = window.tinkr;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const stage = createStage(document.getElementById("stage"));
const sparkles = createSparkles(stage.islandScene);

/* ---- the island, turning and bobbing ---- */
const pivot = new THREE.Group();
const { root: island, places } = buildIsland();
pivot.add(island);
stage.islandScene.add(pivot);

/* ---- the crew: at home on the island, or out in the pixel scene ---- */
const chars = buildCrew();
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b0618, transparent: true, opacity: 0.3, depthWrite: false });
for (const id of CREW) {
  const c = chars[id], place = places[id];
  c.homeScale = id === "star" ? 2.4 : 1;
  c.anchor = new THREE.Object3D();
  c.anchor.position.set(place.x, place.y, place.z); c.anchor.rotation.y = place.rotY;
  place.parent.add(c.anchor);
  c.holder = new THREE.Group();
  if (id !== "star") {
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), shadowMat);
    shadow.scale.set(1, 0.22, 1); shadow.position.set(0, 0.03, -0.3); c.shadow = shadow; c.holder.add(shadow);
  }
  c.alarm = exclaim(); c.alarm.position.y = c.headY + 0.45; c.alarm.scale.setScalar(0.45); c.alarm.visible = false; c.body.add(c.alarm);
  c.meshes = [];
  c.root.traverse((o) => { if (o.isMesh) { c.meshes.push(o); if (id === "star") o.layers.enable(HIT_LAYER); } });
  c.p = 0; c.at = "home"; c.slot = { x: 0, y: 0 }; c.outPx = OUT_SCALE.alert; c.face = 0;
  c.anchor.add(c.root); c.root.scale.setScalar(c.homeScale);
}

/* ---- state, sound, ui ---- */
let state = createState();
const sound = createSound();
api.onStatus(({ raw, initial }) => { state = onStatus(state, raw, Date.now(), { initial }); });
api.onFiles(() => { state = onFiles(state, Date.now()); });
api.onSound((on) => sound.setOn(on));
const ui = createUi({
  openReport: () => api.openReport(),
  onPage: (d) => { state = onPage(state, d, Date.now()); },
  onClose: () => { state = onClose(state, Date.now()); },
  onPick: (who) => { state = onClick(state, who, Date.now()); },
});

/* ---- hit testing ---- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function hit(x, y) {
  ndc.set((x / stage.view.W) * 2 - 1, -(y / stage.view.H) * 2 + 1);
  ray.layers.enableAll(); ray.setFromCamera(ndc, stage.crewCam);
  const out = CREW.filter((id) => chars[id].at === "out" && chars[id].p > 0.3);
  const crewHit = ray.intersectObjects(out.flatMap((id) => chars[id].meshes), false)[0];
  if (crewHit) return crewHit.object.userData.charId;
  ray.layers.set(HIT_LAYER); ray.setFromCamera(ndc, stage.islandCam);
  const h = ray.intersectObject(pivot, true)[0];
  return h ? (h.object.userData.charId === "star" ? "star" : "island") : null;
}
createInput({
  api, hit,
  onIsland: (target) => {
    const now = Date.now();
    state = state.mode === "open" ? (target === "star" ? onClick(state, "star", now) : state) : onIslandClick(state, now);
  },
  onCrew: (who) => { if (state.mode === "open") state = onClick(state, who, Date.now()); },
  onEscape: () => { state = onClose(state, Date.now()); },
});

/* ---- the loop (30 frames a second is plenty) ---- */
const cur = { ...ISLAND.tiny };
const world = new THREE.Vector3(), starWorld = new THREE.Vector3();
let last = performance.now(), t = 0, lastSize = "", lastBig = "alert", lastCue = 0, lastBurst = 0, aura = 0;

function place(c, id, v, dt, reduce) {
  const wantOut = v.out.includes(id);
  const slot = wantOut ? slotFor(v.size, id, stage.view.W) : null;
  if (slot) { c.slot = slot; c.outPx = id === "star" ? OUT_SCALE.star : OUT_SCALE[v.size]; c.face = v.size === "open" ? Math.sign(260 - slot.x) * 0.5 : 0.5; }
  c.p = reduce ? (slot ? 1 : 0) : approach(c.p, slot ? 1 : 0, dt / 0.55);
  if (c.p === 0 && c.at === "out") { c.anchor.add(c.root); c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.root.scale.setScalar(c.homeScale); stage.crewScene.remove(c.holder); c.at = "home"; }
  if (c.p > 0 && c.at === "home") { c.holder.add(c.root); c.root.scale.setScalar(1); c.root.position.set(0, 0, 0); stage.crewScene.add(c.holder); c.at = "out"; }
  if (c.at === "out") {
    const e = ease(c.p);
    c.anchor.getWorldPosition(world);
    const from = stage.toScreen(world), px = (1 - e) * stage.view.k * c.homeScale + e * c.outPx;
    c.holder.position.set(from.x + (c.slot.x - from.x) * e, from.y + (c.slot.y - from.y) * e + Math.sin(e * Math.PI) * 26, 0);
    c.holder.scale.setScalar(px);
    if (c.shadow) c.shadow.visible = e > 0.6;
  }
}

function frame(ms) {
  requestAnimationFrame(frame);
  if (ms - last < 32) return;
  const dt = Math.min((ms - last) / 1000, 0.1); last = ms; t += dt;
  const reduce = motion.matches, now = Date.now();

  state = tick(state, now, { hovering: !!document.querySelector("#say:hover, #card:hover") });
  const v = view(state, now);
  if (v.cue.n !== lastCue) { lastCue = v.cue.n; if (v.cue.sound) sound.play(v.cue.sound); }

  // the window is only as big as it needs to be, and shrinks after everyone is back in
  const anyOut = CREW.some((id) => chars[id].p > 0);
  if (v.size !== "tiny") lastBig = v.size;
  const size = v.size === "tiny" && anyOut ? lastBig : v.size;
  if (size !== lastSize) { lastSize = size; api.setSize(size); }

  const goal = ISLAND[size];
  for (const key of ["k", "right", "bottom"]) cur[key] = reduce ? goal[key] : cur[key] + (goal[key] - cur[key]) * Math.min(1, dt * 9);
  stage.setIsland(cur.k, cur.right, cur.bottom);

  if (!reduce) { pivot.rotation.y += dt * 0.16; pivot.position.y = Math.sin(t * 0.9) * 0.7; }
  pivot.updateMatrixWorld(true);

  aura += ((v.glow ? 0.5 : 0) - aura) * Math.min(1, dt * 4);
  stage.aura.material.opacity = aura;

  const speaker = v.bubble?.who;
  for (const id of CREW) {
    const c = chars[id];
    c.body.position.set(0, 0, 0); c.body.rotation.set(0, 0, 0);
    place(c, id, v, dt, reduce);
    if (id === "star") {
      const k = v.pulse ? (reduce ? 1 : 0.5 + 0.5 * Math.sin(t * 6)) : 0;
      c.starMat.emissiveIntensity = 1.1 + k * 1.8 + aura * 1.2;
      c.halo.scale.setScalar(4.5 * (1 + k * 0.6 + aura * 0.5));
      if (!reduce) { c.g.rotation.y += dt * (v.spin ? 7 : 0.6); c.body.position.y = Math.sin(t * 1.1) * 0.35; }
      else c.g.rotation.y = 0;
      if (speaker === id) { if (reduce) stillPose(c, true); }
    } else if (speaker === id) { if (reduce) stillPose(c, true); else waving(c, t, false); }
    else if (reduce) stillPose(c, false);
    else idle(c, t, dt);
    if (c.at === "out" && id !== "star") c.root.rotation.y = angLerp(c.root.rotation.y, c.face * ease(c.p), 0.2);
    c.alarm.visible = v.bang.includes(id) && c.at === "out" && c.p > 0.9;
    if (c.eyes) { const blink = !reduce && (t + c.phase) % 4.2 < 0.12; c.eyes.forEach((e) => (e.scale.y = blink ? 0.15 : id === "owl" ? 1 : 1.35)); }
  }

  chars.star.anchor.getWorldPosition(starWorld);
  if (v.burst !== lastBurst) { lastBurst = v.burst; if (!reduce) sparkles.burst(starWorld); }
  sparkles.update(dt);

  const starAt = chars.star.at === "out" ? chars.star.holder.position : stage.toScreen(starWorld);
  ui.sync(v, {
    W: stage.view.W, H: stage.view.H, originX: stage.view.W - cur.right, star: { x: starAt.x, y: starAt.y },
    arrived: CREW.every((id) => !v.out.includes(id) || chars[id].p > 0.95),
    headOf: (who) => { const c = chars[who]; return c.at === "out" ? { x: c.holder.position.x, top: c.holder.position.y + (who === "star" ? 40 : (c.headY + 0.8) * c.outPx) } : null; },
    feetOf: (who) => ({ x: chars[who].holder.position.x, y: chars[who].holder.position.y }),
  });
  stage.render();
}
requestAnimationFrame(frame);
api.ready();
