// The tiny floating island: rock with the even lawn, house, tower, graveyard and crypt, pond and dock, pumpkin patch and a few
// trees. Copied from packages/report/src/template.html and trimmed (no sky, rain, lanterns, clouds, islets, leaves, witch,
// string lights, fog, bats or smoke). Returns the group, where each crew member lives, and invisible shapes for hit testing.

import * as THREE from "three";
import { buildGraveyard, buildHouse, buildTower, HD } from "./buildings.js";
import { M, canvasTex, group, mesh, pumpkin, rand } from "./kit.js";

export const R = 22;
export const HIT_LAYER = 1;
const P = {
  house: new THREE.Vector3(3, 0, -7), tower: new THREE.Vector3(-12, 0, -7), grave: new THREE.Vector3(12, 0, 6),
  patch: new THREE.Vector3(-1, 0, 13), pond: new THREE.Vector3(-12, 0, 6),
};

function rock(root) {
  const top = new THREE.CylinderGeometry(R, R - 1.5, 2.4, 64, 1), p = top.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (Math.hypot(x, z) > 1) { const a = Math.atan2(z, x), k = 1 + 0.05 * Math.sin(a * 5) + 0.03 * Math.sin(a * 13 + 1); p.setX(i, x * k); p.setZ(i, z * k); }
  }
  top.computeVertexNormals();
  const lawn = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#566b3a"; g.fillRect(0, 0, w, h);
    const greens = ["#62793f", "#4b5f32", "#6c8447", "#526838", "#5d7340"];
    for (let i = 0; i < 3000; i++) {
      const x = Math.random() * w, y = Math.random() * h, l = 2 + Math.random() * 4, a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;
      g.strokeStyle = greens[i % greens.length]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }, true);
  lawn.repeat.set(5, 5);
  mesh(top, new THREE.MeshStandardMaterial({ map: lawn, roughness: 1 }), 0, -1.2, 0, root);
  const under = new THREE.ConeGeometry(R - 1.2, 18, 40, 6), q = under.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), k = 1 + 0.12 * Math.sin(a * 7 + y * 0.6) + 0.08 * Math.sin(a * 17 - y);
    q.setX(i, x * k); q.setZ(i, z * k);
  }
  under.computeVertexNormals();
  mesh(under, M("#2b2337", { flatShading: true, roughness: 1 }), 0, -11.4, 0, root).rotation.x = Math.PI;
  mesh(new THREE.TorusGeometry(R - 0.6, 0.5, 6, 64), M("#3a2e2a", { roughness: 1 }), 0, -0.25, 0, root).rotation.x = Math.PI / 2;
}

const bark = M("#1d1520", { roughness: 1 });
function branch(parent, len, rad, depth) {
  const g = new THREE.Group(); parent.add(g);
  const geo = new THREE.CylinderGeometry(rad * 0.55, rad, len, 5); geo.translate(0, len / 2, 0);
  mesh(geo, bark, 0, 0, 0, g);
  if (depth > 0) for (let i = 0; i < 2; i++) {
    const b = branch(g, len * rand(0.5, 0.72), rad * 0.6, depth - 1);
    b.position.y = len * rand(0.55, 0.95);
    b.rotation.set(rand(0.4, 0.9) * (i % 2 ? 1 : -1), (i / 2) * Math.PI * 2 + rand(-0.4, 0.4), rand(-0.3, 0.3));
  }
  return g;
}
function deadTree(root, x, z, s) { const g = group(x, 0, z, rand(0, 6), root); g.scale.setScalar(s); branch(g, 3.4, 0.4, 3).rotation.z = rand(-0.12, 0.12); }

function pumpkinPatch(root) {
  const g = group(P.patch.x, 0, P.patch.z, 0, root);
  mesh(new THREE.CircleGeometry(4.2, 24), M("#33241a", { roughness: 1 }), 0, 0.02, 0, g).rotation.x = -Math.PI / 2;
  for (const [x, z, s, carved] of [[-2.6, -1.2, 1.2, true], [-1.2, -2.6, 0.9], [0.6, -2.2, 1.5, true], [2.4, -1.4, 0.8], [-2.8, 1.2, 1.0], [-1.4, 2.4, 1.3, true], [0.8, 2.8, 0.9], [2.8, 1.8, 1.1], [3.4, -0.4, 1.0, true]]) pumpkin(x, 0, z, s, g, carved === true);
}

function pond(root) {
  const g = group(P.pond.x, 0, P.pond.z, 0, root);
  mesh(new THREE.CircleGeometry(5.2, 32), new THREE.MeshStandardMaterial({ color: "#16343a", emissive: "#1d4a52", emissiveIntensity: 0.8, roughness: 0.12, metalness: 0.3 }), 0, 0.04, 0, g).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; mesh(new THREE.DodecahedronGeometry(rand(0.35, 0.6)), M("#4a4458", { flatShading: true }), Math.cos(a) * 5.4, 0.05, Math.sin(a) * 5.4, g); }
  const dock = group(4.0, 0, -0.6, 0, g);
  for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(0.45, 0.1, 1.8), M(i % 2 ? "#5c3b29" : "#513322"), -i * 0.5, 0.45, 0, dock);
  for (const [x, z] of [[0, -0.85], [0, 0.85], [-4, -0.85], [-4, 0.85]]) mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 6), M("#3a2418"), x, 0.3, z, dock);
}

/** Shapes nobody sees (their own layer) that the raycaster tests: the whole island, the tower, the house, the star. */
function hitShapes(root) {
  const mat = new THREE.MeshBasicMaterial();
  const add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.layers.set(HIT_LAYER); root.add(m); };
  add(new THREE.CylinderGeometry(R, R - 1.5, 2.4, 12), 0, -1.2, 0);
  add(new THREE.CylinderGeometry(R - 1.2, 1, 18, 12), 0, -11.4, 0);
  add(new THREE.CylinderGeometry(3, 3, 17, 8), P.tower.x, 8, P.tower.z);
  add(new THREE.BoxGeometry(12, 9, 9), P.house.x, 4.5, P.house.z);
}

/** { root, places: { who: { parent, x, y, z, rotY } } }. The star's place is set by main.js (it floats above the island). */
export function buildIsland() {
  const root = new THREE.Group();
  rock(root);
  const house = buildHouse(root, P.house);
  buildTower(root, P.tower);
  const crypt = buildGraveyard(root, P.grave);
  pond(root);
  pumpkinPatch(root);
  deadTree(root, 17.5, -10, 1.3); deadTree(root, -18, -1, 1.1); deadTree(root, 8.5, 16.5, 1.0); deadTree(root, -16.5, 13.5, 1.2);
  hitShapes(root);
  const places = {
    grandma: { parent: house, x: 0, y: 0.45, z: HD / 2 + 1.1, rotY: 0 }, // on the porch: the house has no inside at this size
    thief: { parent: crypt, x: 0.6, y: 0, z: 2.2, rotY: 1.2 },
    listener: { parent: root, x: P.pond.x + 1.2, y: 0.5, z: P.pond.z - 0.2, rotY: 1.2 },
    owl: { parent: root, x: P.tower.x + 1.6, y: 11.35, z: P.tower.z + 1.6, rotY: 0.8 },
    trickster: { parent: root, x: P.patch.x - 0.6, y: 0, z: P.patch.z + 0.4, rotY: 0.6 },
    star: { parent: root, x: 0, y: 22, z: 0, rotY: 0 },
  };
  return { root, places };
}
