// The scene: the crew standing on the bottom edge of the screen (orthographic camera in pixel units), the bubbles, and
// the pointer test that makes the window click-through everywhere except on a crew member or a bubble.

import * as THREE from "three";
import { angLerp, idle, stillPose, waving } from "./animate.js";
import { createBubbles } from "./bubbles.js";
import { buildCrew, exclaim, tickMark } from "./crew.js";
import { createSound } from "./sound.js";
import { createState, onClick, onFiles, onStatus, tick, view } from "../src/state.js";

const S = 48;               // pixels per model unit: a ghost with her bun is about 90px tall
const STAR_S = S * 0.42;
const STAR_Y = 125, FEET = 8;
const ORDER = ["grandma", "thief", "listener", "owl", "trickster"];
const api = window.tinkr;
const stage = document.getElementById("stage");
const motion = matchMedia("(prefers-reduced-motion: reduce)");

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight("#d6ccff", 1.1));
const key = new THREE.DirectionalLight("#ffffff", 1.6); key.position.set(-0.4, 0.7, 1); scene.add(key);
const fill = new THREE.DirectionalLight("#c4b0ff", 0.6); fill.position.set(0.8, 0.2, 1); scene.add(fill);
const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -1000, 1000);

let W = innerWidth, H = innerHeight;
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setSize(W, H);
  Object.assign(camera, { left: 0, right: W, top: H, bottom: 0 });
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

/* ---- the crew ---- */
const chars = buildCrew();
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b0618, transparent: true, opacity: 0.28, depthWrite: false });
const clickables = [];
for (const [id, c] of Object.entries(chars)) {
  c.holder = new THREE.Group();
  c.holder.scale.setScalar(id === "star" ? STAR_S : S);
  c.holder.add(c.root);
  if (id !== "star") {
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), shadowMat);
    shadow.scale.set(1, 0.22, 1); shadow.position.set(0, 0.03, -0.3);
    c.holder.add(shadow);
  }
  c.alarm = exclaim(); c.alarm.position.y = c.headY + 0.55; c.alarm.visible = false; c.body.add(c.alarm);
  c.tick = tickMark(); c.tick.position.set(0.55, c.headY + 0.25, 0); c.tick.visible = false; c.body.add(c.tick);
  c.x = W / 2; c.y = id === "star" ? STAR_Y : FEET;
  scene.add(c.holder);
  c.root.traverse((o) => { if (o.isMesh) clickables.push(o); });
}
chars.star.alarm.visible = false;

function homeX(i) {
  const span = Math.min(W * 0.9, 1100);
  return W / 2 - span / 2 + (span * (i + 0.5)) / ORDER.length;
}

/* ---- state, input, sound ---- */
let state = createState();
const sound = createSound();
api.onStatus(({ raw, initial }) => { state = onStatus(state, raw, Date.now(), { initial }); });
api.onFiles(() => { state = onFiles(state, Date.now()); });
api.onSound((on) => sound.setOn(on));
const bubbles = createBubbles(document.getElementById("bubbles"), { openReport: () => api.openReport() });

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let pointer = null, interactive = false, overBubble = false;
function crewAt(p) {
  if (!p) return null;
  ndc.set((p.x / W) * 2 - 1, -(p.y / H) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(clickables, false)[0];
  return hit ? hit.object.userData.charId : null;
}
function pointerMoved(e) {
  pointer = { x: e.clientX, y: e.clientY };
  overBubble = !!document.elementFromPoint(e.clientX, e.clientY)?.closest(".bubble");
  const id = crewAt(pointer), want = id !== null || overBubble;
  document.body.style.cursor = id ? "pointer" : "";
  if (want !== interactive) { interactive = want; api.setInteractive(want); }
}
addEventListener("mousemove", pointerMoved);
document.addEventListener("mouseleave", () => { pointer = null; overBubble = false; if (interactive) { interactive = false; api.setInteractive(false); } });
addEventListener("click", (e) => {
  if (e.target.closest?.(".bubble")) return;
  const id = crewAt({ x: e.clientX, y: e.clientY });
  if (id) state = onClick(state, id, Date.now());
});

/* ---- the loop (30 frames a second is plenty for a strip along the edge) ---- */
let last = performance.now(), t = 0, spoke = null;
function frame(ms) {
  requestAnimationFrame(frame);
  if (ms - last < 32) return;
  const dt = Math.min((ms - last) / 1000, 0.1); last = ms; t += dt;
  const reduce = motion.matches, now = Date.now();

  state = tick(state, now, { hovering: overBubble });
  const v = view(state, now);
  if (state.speaking !== spoke) { spoke = state.speaking; if (spoke?.sound) sound.play(spoke.sound); }

  for (const [id, c] of Object.entries(chars)) {
    const i = ORDER.indexOf(id), isStar = id === "star";
    const waves = v.waving.includes(id), hops = v.hop.includes(id) && !reduce;
    c.body.position.set(0, 0, 0); c.body.rotation.set(0, 0, 0);

    const target = isStar
      ? W / 2 + (v.gather || reduce ? 0 : Math.sin(t * 0.1) * Math.min(W * 0.2, 300))
      : v.gather ? W / 2 + (i - 2) * 130 : homeX(i) + (reduce ? 0 : Math.sin(t * 0.15 + c.phase) * 50);
    const dx = target - c.x;
    c.x += reduce ? dx : dx * Math.min(1, dt * 2);
    c.holder.position.set(c.x, c.y, 0);

    if (waves) { if (reduce) stillPose(c, true); else waving(c, t, v.celebrating); }
    else if (reduce) stillPose(c, false);
    else idle(c, t, dt);
    if (hops) c.body.position.y += Math.abs(Math.sin(t * 8 + c.phase)) * 0.5;

    const face = waves || isStar || v.facingUp || Math.abs(dx) < 1.5 ? 0 : Math.sign(dx) * 0.9;
    c.root.rotation.y = isStar ? 0 : angLerp(c.root.rotation.y, face, 0.12);
    if (v.facingUp && !waves) c.body.rotation.x = -0.45;

    const bang = v.bang.includes(id);
    c.alarm.visible = bang && !isStar;
    if (c.alarm.visible) {
      const k = (t + c.phase * 3) % 8, pop = !reduce && k < 0.7 ? Math.sin((k / 0.7) * Math.PI) : 0;
      c.body.position.y += pop * 0.3; c.alarm.scale.setScalar(0.4 + pop * 0.1);
    }
    c.tick.visible = v.checks.includes(id);
    if (c.eyes) { const blink = !reduce && (t + c.phase) % 4.2 < 0.12; c.eyes.forEach((e) => (e.scale.y = blink ? 0.15 : id === "owl" ? 1 : 1.35)); }
  }

  let slot = 0;
  bubbles.sync(v.bubbles.map((b) => {
    const c = chars[b.who] ?? chars.star;
    const tier = b.kind === "checking" ? (slot++ % 2) * 50 : 0;
    const top = b.who === "star" ? STAR_Y + 34 : c.headY * S + FEET + 18;
    return { ...b, x: c.x, bottom: top + tier };
  }), W);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
api.ready();
