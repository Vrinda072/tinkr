// Poses, from the report's idle() and waving() (packages/report/src/template.html). Position along the strip is
// decided by main.js, so the Thief no longer paces by itself; everything else (arms, knitting, juggling) is the report's.

const angLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export { angLerp };

/** What each crew member does while nothing else is going on. */
export function idle(c, t, dt) {
  const ph = t + c.phase;
  if (c.id === "grandma") {
    c.body.position.y = Math.sin(t * 1.3) * 0.03;
    c.needles[0].rotation.x = Math.sin(t * 8) * 0.3; c.needles[1].rotation.x = -Math.sin(t * 8) * 0.3;
    c.arms[0].rotation.z = -0.5 + Math.sin(t * 8) * 0.12; c.arms[1].rotation.z = 0.5 - Math.sin(t * 8) * 0.12;
  } else if (c.id === "thief") {
    c.body.rotation.z = Math.sin(t * 0.9) * 0.12;
    c.body.position.y = Math.abs(Math.sin(t * 3)) * 0.07;
    c.arms[0].rotation.z = -0.9; c.arms[1].rotation.z = 0.7;
  } else if (c.id === "listener") {
    c.body.rotation.z = Math.sin(t * 4.2) * 0.12;
    c.body.position.y = Math.abs(Math.sin(t * 4.2)) * 0.1 + Math.sin(ph) * 0.05;
    c.arms[0].rotation.z = -0.4 - Math.abs(Math.sin(t * 4.2)) * 0.5; c.arms[1].rotation.z = 0.4 + Math.abs(Math.cos(t * 4.2)) * 0.5;
  } else if (c.id === "owl") {
    c.g.rotation.x = Math.sin(t * 0.3) > 0.5 ? -0.15 : 0.2;
  } else if (c.id === "trickster") {
    c.body.position.y = Math.sin(ph * 1.6) * 0.08;
    c.balls.forEach((b, i) => { const a = t * 3.2 + (i * Math.PI * 2) / 3; b.position.set(Math.cos(a) * 0.65, 2.3 + Math.sin(a) * 0.5, 0.55); b.rotation.y = a; });
    c.arms[0].rotation.z = -1.2 + Math.sin(t * 6.4) * 0.4; c.arms[1].rotation.z = 1.2 + Math.cos(t * 6.4) * 0.4;
  } else if (c.id === "star") {
    c.g.rotation.y += dt * 0.6;
    c.body.position.y = Math.sin(t * 1.1) * 0.35;
  }
}

/** Waving at the person (clicked, or the dance after an all-true check). */
export function waving(c, t, dance) {
  const w = Math.sin(t * 12) * 0.4;
  if (c.id === "star") { c.g.rotation.y = angLerp(c.g.rotation.y, 0, 0.15); c.body.position.y = Math.abs(Math.sin(t * 6)) * 0.6; c.g.rotation.z = Math.sin(t * 10) * 0.2; return; }
  if (c.arms[1]) c.arms[1].rotation.z = 2.5 + w;
  if (c.arms[0]) c.arms[0].rotation.z = dance ? -2.5 - w : -0.35;
  c.body.position.y = Math.abs(Math.sin(t * 6)) * 0.14;
  if (dance) c.body.rotation.z = Math.sin(t * 7 + c.phase) * 0.2;
  if (c.balls) c.balls.forEach((b, i) => b.position.set(-0.9 + i * 0.35, 0.25, 0.6));
}

/** A still pose for reduced motion: arms up when waving, nothing moves. */
export function stillPose(c, isWaving) {
  if (c.arms[1]) c.arms[1].rotation.z = isWaving ? 2.5 : 0.35;
  if (c.arms[0]) c.arms[0].rotation.z = -0.35;
  if (c.balls) c.balls.forEach((b, i) => b.position.set(-0.9 + i * 0.35, 0.25, 0.6));
}
