// The crew's models, colours and accessories. The builder functions are copied from
// packages/report/src/template.html (ghostBody, ghost, the makeChar bodies, exclaim); do not import the template.
// Differences from the report, forced by a flat screen strip: no house or island to sit in, the point lights are
// dropped (they are tuned in island units; the emissive materials still glow), and each member is placed by main.js.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const COLORS = { star: "#f4c542", grandma: "#e07aa0", listener: "#55c48a", owl: "#8487e6", trickster: "#f08552", thief: "#a07ee6" };

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...o });
const glow = (color, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}
const rbox = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
const group = (x = 0, y = 0, z = 0, ry = 0, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
const rand = (a, b) => a + Math.random() * (b - a);
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const dark = M("#1a1030", { roughness: 0.4 });

/* jack-o-lanterns (the Trickster juggles three) */
const pumpkinGeo = (() => {
  const geo = new THREE.SphereGeometry(0.5, 28, 16), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vz = p.getZ(i), th = Math.atan2(vz, vx), k = 0.92 + 0.08 * Math.abs(Math.sin(th * 4)); p.setXYZ(i, vx * k, p.getY(i) * 0.78, vz * k); }
  geo.computeVertexNormals(); return geo;
})();
const pumpkinMat = M("#e2631b", { roughness: 0.6 }), stemMat = M("#3d5a1e"), faceMat = glow("#ffb347", 3);
const mouthGeo = (() => { const s = new THREE.Shape(); s.moveTo(-0.2, 0); s.lineTo(-0.12, -0.06); s.lineTo(-0.06, 0); s.lineTo(0, -0.07); s.lineTo(0.06, 0); s.lineTo(0.12, -0.06); s.lineTo(0.2, 0); s.lineTo(0, -0.13); s.closePath(); return new THREE.ShapeGeometry(s); })();
function pumpkin(x, y, z, s, parent) {
  const g = group(x, y, z, rand(-0.6, 0.6) + Math.PI / 4, parent); g.scale.setScalar(s);
  mesh(pumpkinGeo, pumpkinMat, 0, 0.39, 0, g);
  mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.18, 6), stemMat, 0, 0.82, 0, g);
  for (const k of [-1, 1]) { const e = mesh(new THREE.CircleGeometry(0.09, 3), faceMat, k * 0.15, 0.48, 0.46, g, false); e.rotation.z = Math.PI / 2; }
  mesh(mouthGeo, faceMat, 0, 0.36, 0.47, g, false);
  return g;
}

function ghostBody(color) {
  const pts = [];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * (Math.PI / 2); pts.push(new THREE.Vector2(0.56 * Math.sin(a) + 0.0001, 1.0 + 0.56 * Math.cos(a))); }
  pts.push(new THREE.Vector2(0.6, 0.55), new THREE.Vector2(0.64, 0.2), new THREE.Vector2(0.66, 0.1));
  const geo = new THREE.LatheGeometry(pts, 40), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0.3) { const th = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, y + (0.08 * Math.sin(th * 7) * (0.3 - y)) / 0.2); } }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.55, side: THREE.DoubleSide }));
}
function arm(parent, side, color) {
  const pivot = new THREE.Group(); pivot.position.set(side * 0.5, 0.95, 0); parent.add(pivot);
  const a = mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.22, roughness: 0.55 }), side * 0.06, -0.28, 0, pivot);
  a.scale.set(0.8, 1.5, 0.8); pivot.rotation.z = side * 0.35;
  return pivot;
}
function ghost(c, color, scale = 1, into = c.body) {
  const g = new THREE.Group(); g.scale.setScalar(scale); into.add(g);
  const b = ghostBody(color); b.castShadow = true; g.add(b);
  c.eyes = [];
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.075, 12, 10), dark, s * 0.19, 1.12, 0.5, g, false); e.scale.set(1, 1.35, 0.6); c.eyes.push(e);
    mesh(new THREE.SphereGeometry(0.07, 10, 8), M("#ff9ab8", { roughness: 0.7 }), s * 0.32, 0.95, 0.44, g, false).scale.set(1, 0.6, 0.4);
  }
  c.arms = [arm(g, -1, color), arm(g, 1, color)];
  c.g = g; c.headY = 1.6 * scale;
  return g;
}

/** The red "!" the report puts over a crew member who found a problem. */
export function exclaim() {
  const tex = canvasTex(128, 128, (g) => { g.fillStyle = "#ff7590"; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill(); g.fillStyle = "#fff"; g.font = "bold 92px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", 64, 70); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false })); s.scale.setScalar(0.62); s.renderOrder = 10; return s;
}
/** The small green check for a true result (same badge, the report's True green). */
export function tickMark() {
  const tex = canvasTex(128, 128, (g) => {
    g.fillStyle = "#8af0b6"; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill();
    g.strokeStyle = "#0e3a22"; g.lineWidth = 15; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(36, 66); g.lineTo(56, 87); g.lineTo(93, 42); g.stroke();
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false })); s.scale.setScalar(0.5); s.renderOrder = 10; return s;
}

function makeChar(id, build) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const c = { id, root, body, arms: [], headY: 1.7, phase: Math.random() * 5, face: 0 };
  build(c);
  root.traverse((o) => { if (o.isMesh) o.userData.charId = id; });
  return c;
}

/** Builds the six crew members. Returns { id: character }. Each has root, body, arms, eyes, headY and its accessories. */
export function buildCrew() {
  const chars = {};
  /* Grandma: bun, glasses, shawl, knitting */
  chars.grandma = makeChar("grandma", (c) => {
    const gg = ghost(c, COLORS.grandma, 0.95);
    mesh(new THREE.SphereGeometry(0.2, 12, 10), M("#d8d2e6"), 0, 1.62, -0.25, gg);
    mesh(new THREE.TorusGeometry(0.6, 0.12, 8, 24), M("#5a3c8c", { roughness: 1 }), 0, 0.82, 0, gg).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 20), M("#c9a44a", { metalness: 0.6 }), s * 0.19, 1.12, 0.56, gg, false);
    mesh(new THREE.SphereGeometry(0.2, 12, 10), M("#c0304a"), 0.05, 0.62, 0.68, gg);
    c.needles = [];
    for (const s of [-1, 1]) { const n = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 4), M("#d8d2e6"), s * 0.12, 0.8, 0.72, gg, false); n.rotation.z = s * 0.6; c.needles.push(n); }
    c.headY = 1.9;
  });
  /* Thief: mask, beanie, sack, lantern */
  chars.thief = makeChar("thief", (c) => {
    const g = ghost(c, COLORS.thief);
    mesh(new THREE.CylinderGeometry(0.585, 0.585, 0.2, 32, 1, true), M("#140c22", { side: THREE.DoubleSide }), 0, 1.12, 0, g, false);
    for (const e of c.eyes) { e.material = M("#ffffff", { emissive: "#ffffff", emissiveIntensity: 0.5 }); e.position.z = 0.6; }
    mesh(new THREE.SphereGeometry(0.58, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), M("#2a2140"), 0, 1.06, 0, g);
    mesh(new THREE.SphereGeometry(0.42, 16, 12), M("#8a6a3a", { roughness: 1 }), -0.45, 1.15, -0.55, g).scale.set(1, 1.1, 1);
    const lan = new THREE.Group(); lan.position.set(0.15, -0.45, 0.1); c.arms[1].add(lan);
    mesh(rbox(0.22, 0.3, 0.22, 0.03), M("#1c1420"), 0, -0.1, 0, lan, false);
    mesh(new THREE.BoxGeometry(0.15, 0.22, 0.15), glow("#ffcf6a", 3), 0, -0.1, 0, lan, false);
    g.position.y = 0.12;
  });
  /* Listener: headphones */
  chars.listener = makeChar("listener", (c) => {
    const g = ghost(c, COLORS.listener);
    const band = mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 24, Math.PI), dark, 0, 1.08, 0, g, false); band.rotation.y = Math.PI / 2;
    for (const s of [-1, 1]) { const cup = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 16), M("#2a2140"), s * 0.6, 1.08, 0, g); cup.rotation.z = Math.PI / 2; }
    g.position.y = 0.1;
  });
  /* Night Owl */
  chars.owl = makeChar("owl", (c) => {
    const g = new THREE.Group(); c.body.add(g); c.g = g;
    const fur = new THREE.MeshStandardMaterial({ color: COLORS.owl, emissive: COLORS.owl, emissiveIntensity: 0.2, roughness: 0.7 });
    mesh(new THREE.SphereGeometry(0.55, 24, 18), fur, 0, 0.6, 0, g).scale.set(1, 1.15, 0.95);
    mesh(new THREE.SphereGeometry(0.4, 18, 14), M("#c6c3f2"), 0, 0.5, 0.25, g).scale.set(1, 1.1, 0.6);
    for (const s of [-1, 1]) { const t = mesh(new THREE.ConeGeometry(0.12, 0.35, 8), fur, s * 0.32, 1.25, 0, g); t.rotation.z = -s * 0.35; mesh(new THREE.SphereGeometry(0.17, 16, 12), M("#f4ecff", { roughness: 0.3 }), s * 0.19, 0.92, 0.42, g, false); }
    c.eyes = [];
    for (const s of [-1, 1]) c.eyes.push(mesh(new THREE.SphereGeometry(0.085, 12, 10), dark, s * 0.19, 0.92, 0.56, g, false));
    const beak = mesh(new THREE.ConeGeometry(0.07, 0.18, 6), M("#ffb347"), 0, 0.78, 0.55, g); beak.rotation.x = Math.PI;
    c.arms = [];
    for (const s of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(s * 0.5, 0.85, 0); g.add(pv); const w = mesh(new THREE.SphereGeometry(0.2, 12, 10), fur, s * 0.05, -0.3, 0, pv); w.scale.set(0.5, 1.4, 0.9); pv.rotation.z = s * 0.15; c.arms.push(pv); }
    c.headY = 1.5;
  });
  /* Trickster: jester hat, juggling pumpkins */
  chars.trickster = makeChar("trickster", (c) => {
    const g = ghost(c, COLORS.trickster);
    const hatM = M("#7a2fd0", { roughness: 0.8 }), bell = M("#ffd34d", { metalness: 0.4, roughness: 0.4 });
    for (const s of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(0.2, 0.75, 10), hatM, s * 0.3, 1.75, 0, g); h.rotation.z = -s * 0.9; mesh(new THREE.SphereGeometry(0.09, 10, 8), bell, s * 0.65, 1.95, 0, g); }
    c.balls = [0, 1, 2].map(() => pumpkin(0, 0, 0, 0.42, c.body));
    g.position.y = 0.25; c.headY = 2.2;
  });
  /* The Tinkr star with its glow */
  chars.star = makeChar("star", (c) => {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.55 : 1.25, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 4 }); geo.center();
    const g = new THREE.Group(); c.body.add(g); c.g = g;
    mesh(geo, new THREE.MeshStandardMaterial({ color: "#f4c542", emissive: "#f4a72a", emissiveIntensity: 1.1, roughness: 0.35, metalness: 0.2 }), 0, 0, 0, g, false);
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.09, 10, 8), M("#2a1a08"), s * 0.24, 0.1, 0.38, g, false);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvasTex(128, 128, (x) => { const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, "rgba(255,214,110,.6)"); gr.addColorStop(1, "rgba(255,214,110,0)"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }) }));
    halo.scale.setScalar(4.5); c.body.add(halo);
    c.headY = 1.3;
  });
  return chars;
}
