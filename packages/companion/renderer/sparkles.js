// A short burst of sparkles from the star (everything checked out). A small pool of points; each lives about 1.3 seconds.

import * as THREE from "three";
import { canvasTex } from "./kit.js";

const N = 36, LIFE = 1.3;

export function createSparkles(scene) {
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), age = new Float32Array(N).fill(LIFE);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size: 7, sizeAttenuation: false, transparent: true, depthWrite: false, depthTest: false, color: "#ffe39a", toneMapped: false, blending: THREE.AdditiveBlending,
    map: canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 1, 16, 16, 15); r.addColorStop(0, "#fff"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }),
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.visible = false;
  scene.add(points);
  return {
    /** Start a burst from `from` (island units). */
    burst(from) {
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 + Math.random() * 0.3, s = 6 + Math.random() * 9;
        pos.set([from.x, from.y, from.z], i * 3);
        vel.set([Math.cos(a) * s, Math.sin(a) * s + 3, Math.random() * 2 - 1], i * 3);
        age[i] = 0;
      }
      points.visible = true;
    },
    update(dt) {
      if (!points.visible) return;
      let alive = 0;
      for (let i = 0; i < N; i++) {
        if (age[i] >= LIFE) { pos[i * 3 + 1] = -999; continue; }
        age[i] += dt; alive++;
        for (let j = 0; j < 3; j++) pos[i * 3 + j] += vel[i * 3 + j] * dt;
        vel[i * 3 + 1] -= 9 * dt;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 1;
      if (alive === 0) points.visible = false;
    },
  };
}
