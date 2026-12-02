// The house, the tower and the graveyard with its crypt, copied from packages/report/src/template.html and trimmed for a
// tiny island: no interior, no point lights, no bats, smoke, candles or flicker. Windows and the crypt door keep their glow.

import * as THREE from "three";
import { M, canvasTex, group, mesh, pumpkin, rand, rbox } from "./kit.js";

export const HW = 11, HD = 8, HH = 4.4;

export function buildHouse(parent, at) {
  const house = group(at.x, 0, at.z, -0.25, parent);
  mesh(rbox(HW + 0.6, 0.45, HD + 0.6, 0.05), M("#3d3649", { roughness: 1 }), 0, 0.22, 0, house);
  const wallTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = "#3e2b52"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#35244a"; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2);
    g.fillStyle = "#4a3462"; for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 0 : 20; x < w; x += 40) g.fillRect(x, y + 2, 2, 14);
  }, true);
  const wm = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
  const walls = group(0, 0.45, 0, 0, house);
  const wall = (w, x, z, ry) => { const geo = new THREE.BoxGeometry(w, HH, 0.35); geo.translate(0, HH / 2, 0); mesh(geo, wm, x, 0, z, walls).rotation.y = ry; };
  wall(HW, 0, -HD / 2, 0); wall(HD, -HW / 2, 0, Math.PI / 2); wall(HD, HW / 2, 0, Math.PI / 2);
  wall((HW - 1.8) / 2, -(HW / 2 - (HW - 1.8) / 4), HD / 2, 0); wall((HW - 1.8) / 2, HW / 2 - (HW - 1.8) / 4, HD / 2, 0);
  const lintel = new THREE.BoxGeometry(1.8, HH - 2.9, 0.35); lintel.translate(0, (HH - 2.9) / 2 + 2.9, 0); mesh(lintel, wm, 0, 0, HD / 2, walls);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const g = new THREE.BoxGeometry(0.45, HH + 0.1, 0.45); g.translate(0, HH / 2, 0); mesh(g, M("#2a1a14"), (x * HW) / 2, 0, (z * HD) / 2, walls); }
  // the dark doorway, so the door reads as a door
  mesh(new THREE.PlaneGeometry(1.8, 2.9), M("#0c090b"), 0, 1.9, HD / 2 - 0.1, house);
  // glowing windows
  const winMat = new THREE.MeshStandardMaterial({ color: "#ffb35c", emissive: "#ff9d3c", emissiveIntensity: 1.8 });
  const frame = M("#1e130e");
  const addWin = (x, z, ry, out) => {
    const g = group(x, 3.05, z, ry, house);
    mesh(new THREE.PlaneGeometry(1.2, 1.5), winMat, 0, 0, out * 0.2, g).rotation.y = out < 0 ? Math.PI : 0;
    for (const [w, h, dx, dy] of [[1.45, 0.14, 0, 0.8], [1.45, 0.14, 0, -0.8], [0.14, 1.6, 0.68, 0], [0.14, 1.6, -0.68, 0]]) mesh(new THREE.BoxGeometry(w, h, 0.12), frame, dx, dy, out * 0.24, g);
  };
  addWin(-3.4, HD / 2, 0, 1); addWin(3.4, HD / 2, 0, 1); addWin(-HW / 2, 0, Math.PI / 2, -1); addWin(HW / 2, 0, Math.PI / 2, 1);
  const hinge = group(-0.88, 0.45, HD / 2 - 0.05, 0.5, house);
  mesh(rbox(1.72, 2.82, 0.12, 0.04), M("#2f1a10"), 0.86, 1.41, 0, hinge);
  // porch with a pumpkin each side
  mesh(rbox(5.2, 0.3, 2.4, 0.04), M("#3a2418"), 0, 0.3, HD / 2 + 1.4, house);
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.0, 8), M("#2a1a14"), s * 2.3, 1.9, HD / 2 + 2.4, house);
    pumpkin(s * 1.2, 0.45, HD / 2 + 2.1, 0.55, house);
  }
  const pr = mesh(rbox(5.8, 0.16, 2.9, 0.03), M("#24182e"), 0, 3.45, HD / 2 + 1.45, house); pr.rotation.x = 0.16;
  // the roof, with its chimney and the glowing attic windows
  const roof = group(0, 0.45 + HH, 0, 0, house);
  const sh = new THREE.Shape(); sh.moveTo(-HD / 2 - 0.8, 0); sh.lineTo(HD / 2 + 0.8, 0); sh.lineTo(0, 3.6); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: HW + 1.2, bevelEnabled: false }); rg.rotateY(Math.PI / 2); rg.center(); rg.translate(0, 1.8, 0);
  const shingles = canvasTex(64, 64, (g) => { g.fillStyle = "#2a1f36"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#1f1729"; for (let y = 0; y < 64; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < 64; x += 16) { g.beginPath(); g.arc(x + 8, y + 8, 8, 0, Math.PI); g.fill(); } }, true);
  shingles.repeat.set(0.5, 0.5);
  mesh(rg, new THREE.MeshStandardMaterial({ map: shingles, roughness: 0.9 }), 0, 0, 0, roof);
  mesh(rbox(0.5, 0.3, HW + 1.4, 0.06), M("#1a1220"), 0, 3.7, 0, roof).rotation.y = Math.PI / 2;
  for (const s of [-1, 1]) mesh(new THREE.CircleGeometry(0.55, 14), winMat, s * (HW / 2 + 0.61), 1.25, 0, roof).rotation.y = (s * Math.PI) / 2;
  mesh(rbox(1.0, 3.2, 1.0, 0.04), M("#4a3a4c", { roughness: 1 }), 2.8, 2.4, -1.4, roof);
  mesh(rbox(1.25, 0.25, 1.25, 0.04), M("#2a2030"), 2.8, 4.05, -1.4, roof);
  return house;
}

export function buildTower(parent, at) {
  const g = group(at.x, 0, at.z, 0.5, parent);
  const stone = canvasTex(128, 128, (c) => { c.fillStyle = "#4a4258"; c.fillRect(0, 0, 128, 128); c.strokeStyle = "#332c40"; c.lineWidth = 3; for (let y = 0; y < 128; y += 21) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke(); for (let x = (y / 21) % 2 ? 0 : 21; x < 128; x += 42) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 21); c.stroke(); } } }, true);
  stone.repeat.set(4, 5);
  mesh(new THREE.CylinderGeometry(2.1, 2.6, 11, 16), new THREE.MeshStandardMaterial({ map: stone, roughness: 1 }), 0, 5.5, 0, g);
  mesh(new THREE.CylinderGeometry(3.0, 2.4, 0.5, 16), M("#3a3346"), 0, 11.1, 0, g);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; mesh(new THREE.BoxGeometry(0.6, 0.6, 0.3), M("#3a3346"), Math.cos(a) * 2.8, 11.6, Math.sin(a) * 2.8, g).rotation.y = -a; }
  mesh(new THREE.ConeGeometry(1.6, 4.2, 14), M("#22172e"), 0, 14.6, -0.8, g);
  mesh(new THREE.CylinderGeometry(1.4, 1.4, 1.4, 14), new THREE.MeshStandardMaterial({ map: stone, roughness: 1 }), 0, 12.0, -0.8, g);
  const wm = new THREE.MeshStandardMaterial({ color: "#ffbf66", emissive: "#ffa24a", emissiveIntensity: 1.8 });
  for (const [y, a] of [[3, 0.6], [6.2, 2.4], [8.8, 0.9]]) mesh(new THREE.PlaneGeometry(0.7, 1.2), wm, Math.sin(a) * 2.42, y, Math.cos(a) * 2.42, g).rotation.y = a;
  return g;
}

export function buildGraveyard(parent, at) {
  const g = group(at.x, 0, at.z, -0.7, parent);
  mesh(new THREE.CircleGeometry(5.4, 24), M("#2b2a22", { roughness: 1 }), 0, 0.015, 0, g).rotation.x = -Math.PI / 2;
  const iron = M("#15121b", { metalness: 0.5, roughness: 0.6 });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2; if (a > 1.3 && a < 1.85) continue;
    const x = Math.cos(a) * 5.2, z = Math.sin(a) * 5.2;
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 4), iron, x, 0.7, z, g);
    mesh(new THREE.ConeGeometry(0.11, 0.26, 4), iron, x, 1.5, z, g);
  }
  const ts = new THREE.Shape(); ts.moveTo(-0.45, 0); ts.lineTo(-0.45, 0.9); ts.absarc(0, 0.9, 0.45, Math.PI, 0, true); ts.lineTo(0.45, 0); ts.closePath();
  const tg = new THREE.ExtrudeGeometry(ts, { depth: 0.18, bevelEnabled: false });
  const sm = M("#6d6878", { roughness: 1 });
  for (const [x, z] of [[-2.6, -1.2], [-0.8, -1.6], [1.0, -1.3], [-2.2, 1.0], [-0.4, 0.7], [1.4, 1.2], [-3.4, 2.6], [0.6, 2.9]]) {
    const s = mesh(tg, sm, x, 0, z, g); s.rotation.set(rand(-0.15, 0.15), rand(-0.3, 0.3) + Math.PI / 2 - 0.2, rand(-0.12, 0.12)); s.scale.setScalar(rand(0.9, 1.25));
    const mound = mesh(new THREE.SphereGeometry(0.6, 8, 6), M("#3a2e22", { roughness: 1 }), x + 0.9, 0, z, g); mound.scale.set(1.3, 0.3, 0.6);
  }
  // the crypt, its door glowing green
  const cg = group(3.0, 0, 0, -Math.PI / 2, g);
  mesh(rbox(3.4, 3.0, 3.0, 0.05), M("#585266", { roughness: 1 }), 0, 1.5, 0, cg);
  const ped = new THREE.Shape(); ped.moveTo(-2.0, 0); ped.lineTo(2.0, 0); ped.lineTo(0, 1.1); ped.closePath();
  mesh(new THREE.ExtrudeGeometry(ped, { depth: 3.4, bevelEnabled: false }), M("#4a4458"), 0, 3.0, -1.7, cg);
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.0, 8), M("#7a7488"), s * 1.3, 1.5, 1.7, cg);
  mesh(rbox(4.0, 0.25, 3.8, 0.04), M("#4a4458"), 0, 3.0, 0.2, cg);
  mesh(new THREE.PlaneGeometry(1.3, 2.2), new THREE.MeshBasicMaterial({ color: "#5cff9d" }), 0, 1.1, 1.51, cg);
  return g;
}
