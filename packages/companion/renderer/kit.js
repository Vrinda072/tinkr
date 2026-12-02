// Small builders shared by the crew and the island. Copied from packages/report/src/template.html (M, glow, mesh, rbox,
// group, rand, canvasTex, the jack-o-lantern). Shadows are not used at this size, so `mesh` takes no shadow flag.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.02, ...o });
export const glow = (color, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 });
/** mesh(geometry, material, x, y, z, parent). The trailing flag of the report's version is accepted and ignored. */
export function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export const rbox = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
export const group = (x = 0, y = 0, z = 0, ry = 0, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
export const rand = (a, b) => a + Math.random() * (b - a);
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export const dark = M("#1a1030", { roughness: 0.4 });

/* jack-o-lanterns (the Trickster juggles three; the patch grows a few) */
const pumpkinGeo = (() => {
  const geo = new THREE.SphereGeometry(0.5, 16, 10), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vz = p.getZ(i), th = Math.atan2(vz, vx), k = 0.92 + 0.08 * Math.abs(Math.sin(th * 4)); p.setXYZ(i, vx * k, p.getY(i) * 0.78, vz * k); }
  geo.computeVertexNormals(); return geo;
})();
const pumpkinMat = M("#e2631b", { roughness: 0.6 }), stemMat = M("#3d5a1e"), faceMat = glow("#ffb347", 3);
const mouthGeo = (() => { const s = new THREE.Shape(); s.moveTo(-0.2, 0); s.lineTo(-0.12, -0.06); s.lineTo(-0.06, 0); s.lineTo(0, -0.07); s.lineTo(0.06, 0); s.lineTo(0.12, -0.06); s.lineTo(0.2, 0); s.lineTo(0, -0.13); s.closePath(); return new THREE.ShapeGeometry(s); })();
export function pumpkin(x, y, z, s, parent, carved = true) {
  const g = group(x, y, z, rand(-0.6, 0.6) + Math.PI / 4, parent); g.scale.setScalar(s);
  mesh(pumpkinGeo, pumpkinMat, 0, 0.39, 0, g);
  mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.18, 6), stemMat, 0, 0.82, 0, g);
  if (carved) {
    for (const k of [-1, 1]) { const e = mesh(new THREE.CircleGeometry(0.09, 3), faceMat, k * 0.15, 0.48, 0.46, g); e.rotation.z = Math.PI / 2; }
    mesh(mouthGeo, faceMat, 0, 0.36, 0.47, g);
  }
  return g;
}
