// The two scenes and the renderer. Both draw on one transparent canvas:
//  - the island scene: the island seen from a little above, orthographic, `k` pixels per island unit;
//  - the crew scene: crew members who are out, in plain pixel units (0,0 is the bottom-left of the window).
// The island camera is set so the island's centre lands `right`/`bottom` pixels from the window's bottom-right corner.

import * as THREE from "three";
import { canvasTex } from "./kit.js";

const TILT = (28 * Math.PI) / 180;

export function createStage(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.6;
  renderer.autoClear = false;
  host.appendChild(renderer.domElement);

  const islandScene = new THREE.Scene();
  islandScene.add(new THREE.AmbientLight("#6a58a0", 1.35), new THREE.HemisphereLight("#9a88e0", "#2a1c20", 1.2));
  const moon = new THREE.DirectionalLight("#b0bcff", 2.0); moon.position.set(-30, 45, -10);
  const fill = new THREE.DirectionalLight("#c4b0ff", 1.3); fill.position.set(30, 25, 40);
  islandScene.add(moon, fill);
  const islandCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -400, 400);
  islandCam.position.set(0, Math.sin(TILT) * 100, Math.cos(TILT) * 100);
  islandCam.lookAt(0, 0, 0);

  const crewScene = new THREE.Scene();
  crewScene.add(new THREE.AmbientLight("#d6ccff", 1.1));
  const key = new THREE.DirectionalLight("#ffffff", 1.6); key.position.set(-0.4, 0.7, 1);
  const crewFill = new THREE.DirectionalLight("#c4b0ff", 0.6); crewFill.position.set(0.8, 0.2, 1);
  crewScene.add(key, crewFill);
  const crewCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1000, 1000);

  // A soft lilac glow behind the island: shown while Tinkr is checking.
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({
    transparent: true, depthWrite: false, opacity: 0, toneMapped: false,
    map: canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, "rgba(190,160,255,.75)"); r.addColorStop(1, "rgba(190,160,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }),
  }));
  aura.scale.setScalar(78); aura.position.set(0, 4, -30);
  islandScene.add(aura);

  const view = { W: 1, H: 1, k: 3.6, right: 100, bottom: 88 };
  function frustum() {
    const { W, H, k, right, bottom } = view;
    Object.assign(islandCam, { left: -(W - right) / k, right: right / k, top: (H - bottom) / k, bottom: -bottom / k });
    islandCam.updateProjectionMatrix();
  }
  function resize() {
    view.W = innerWidth; view.H = innerHeight;
    renderer.setSize(view.W, view.H);
    Object.assign(crewCam, { left: 0, right: view.W, top: view.H, bottom: 0 });
    crewCam.updateProjectionMatrix();
    frustum();
  }
  addEventListener("resize", resize);
  resize();

  const tmp = new THREE.Vector3();
  return {
    renderer, islandScene, islandCam, crewScene, crewCam, aura, view,
    /** Where the island sits: k pixels per unit, centre `right`/`bottom` px from the bottom-right corner. */
    setIsland(k, right, bottom) { Object.assign(view, { k, right, bottom }); frustum(); },
    /** A point in the island scene as window pixels (x from the left, y from the bottom). */
    toScreen(v3) { tmp.copy(v3).project(islandCam); return { x: ((tmp.x + 1) / 2) * view.W, y: ((tmp.y + 1) / 2) * view.H }; },
    render() {
      renderer.clear();
      renderer.render(islandScene, islandCam);
      renderer.clearDepth();
      renderer.render(crewScene, crewCam);
    },
  };
}
