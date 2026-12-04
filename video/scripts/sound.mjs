// Makes every sound in the demo video from scratch (no samples, nothing copyrighted):
// an original music-box waltz in D minor with an organ pad, plucked bass and a church bell,
// a rain bed, thunder, and small effects (pop, chime, thud, whoosh).
// Usage: node scripts/sound.mjs   -> public/audio/*.wav
import { writeFileSync, mkdirSync } from "node:fs";

const SR = 44100;
const OUT = "public/audio";
mkdirSync(OUT, { recursive: true });

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function wav(name, L, R = L) {
  const n = L.length, buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 4, 40);
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const g = peak > 0.89 ? 0.89 / peak : 1;
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), 46 + i * 4);
  }
  writeFileSync(`${OUT}/${name}.wav`, buf);
  console.log(`${name}.wav  ${(n / SR).toFixed(1)} s`);
}

/* ---------- reverb (Schroeder): gives the music box its empty-chapel sound ---------- */
function reverb(x, { mix = 0.35, size = 1, damp = 0.4, offset = 0 } = {}) {
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.round((d + offset) * size));
  const out = new Float32Array(x.length);
  for (const d of combs) {
    const buf = new Float32Array(d); let idx = 0, lp = 0;
    for (let i = 0; i < x.length; i++) {
      const y = buf[idx]; lp = y * (1 - damp) + lp * damp;
      buf[idx] = x[i] + lp * 0.84; idx = (idx + 1) % d; out[i] += y * 0.25;
    }
  }
  for (const d of [225, 556].map((v) => v + offset)) {
    const buf = new Float32Array(d); let idx = 0;
    for (let i = 0; i < x.length; i++) {
      const b = buf[idx], v = out[i]; buf[idx] = v + b * 0.5; out[i] = b - v * 0.5; idx = (idx + 1) % d;
    }
  }
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] * (1 - mix) + out[i] * mix;
  return y;
}
function lowpass(x, cutoff) { const a = Math.exp(-2 * Math.PI * cutoff / SR); const y = new Float32Array(x.length); let p = 0; for (let i = 0; i < x.length; i++) { p = x[i] * (1 - a) + p * a; y[i] = p; } return y; }
function highpass(x, cutoff) { const lp = lowpass(x, cutoff); const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] - lp[i]; return y; }

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const N = { D3: 50, A2: 45, Bb2: 46, G2: 43, F2: 41, C3: 48, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, Bb4: 70, C5: 72, Cs5: 73, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, Bb5: 82, Cs4: 61, A3: 57, F3: 53, G3: 55, Bb3: 58, C4: 60, E3: 52 };

/* ---------- instruments ---------- */
function musicBox(buf, t0, midi, vel = 1, pan = 0) {
  const f = hz(midi), start = Math.round(t0 * SR), len = Math.round(2.6 * SR);
  for (let i = 0; i < len && start + i < buf.L.length; i++) {
    const t = i / SR, env = Math.exp(-t * 2.4) * Math.min(1, t * 900);
    const v = vel * env * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 4.02 * t) * Math.exp(-t * 6) + 0.18 * Math.sin(2 * Math.PI * f * 2.0 * t));
    buf.L[start + i] += v * 0.16 * (1 - pan * 0.5); buf.R[start + i] += v * 0.16 * (1 + pan * 0.5);
  }
}
function bell(buf, t0, midi, vel = 1) {
  const f = hz(midi), start = Math.round(t0 * SR), len = Math.round(6 * SR);
  const parts = [[0.5, 1, 1.2], [1, 0.9, 1.5], [1.19, 0.5, 2.2], [1.56, 0.4, 2.6], [2.0, 0.35, 3], [2.74, 0.25, 4], [3.76, 0.15, 5]];
  for (let i = 0; i < len && start + i < buf.L.length; i++) {
    const t = i / SR; let v = 0;
    for (const [r, a, d] of parts) v += a * Math.sin(2 * Math.PI * f * r * t) * Math.exp(-t * d * 0.55);
    v *= vel * 0.07 * Math.min(1, t * 400);
    buf.L[start + i] += v; buf.R[start + i] += v;
  }
}
function pluckBass(buf, t0, midi, vel = 1) {
  const f = hz(midi), start = Math.round(t0 * SR), len = Math.round(1.4 * SR);
  for (let i = 0; i < len && start + i < buf.L.length; i++) {
    const t = i / SR, env = Math.exp(-t * 3.2) * Math.min(1, t * 300);
    const v = vel * env * (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2 * t));
    buf.L[start + i] += v * 0.2; buf.R[start + i] += v * 0.2;
  }
}
function pad(buf, t0, dur, midis, vel = 1) {
  const start = Math.round(t0 * SR), len = Math.round((dur + 1.5) * SR);
  for (const m of midis) {
    const f = hz(m);
    for (let i = 0; i < len && start + i < buf.L.length; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 1.2) * (t > dur ? Math.exp(-(t - dur) * 2.5) : 1);
      const trem = 1 + 0.12 * Math.sin(2 * Math.PI * 4.6 * t);
      const vL = Math.sin(2 * Math.PI * f * 0.998 * t) + 0.4 * Math.sin(2 * Math.PI * f * 2 * t) + 0.18 * Math.sin(2 * Math.PI * f * 3 * t);
      const vR = Math.sin(2 * Math.PI * f * 1.002 * t) + 0.4 * Math.sin(2 * Math.PI * f * 2.003 * t) + 0.18 * Math.sin(2 * Math.PI * f * 3 * t);
      buf.L[start + i] += vL * env * trem * vel * 0.022; buf.R[start + i] += vR * env * trem * vel * 0.022;
    }
  }
}

/* ---------- the waltz (original): D minor, 3/4, 92 beats a minute ---------- */
function waltz(seconds) {
  const buf = { L: new Float32Array(seconds * SR), R: new Float32Array(seconds * SR) };
  const beat = 60 / 92, bar = beat * 3;
  // chords per bar, 8-bar progression: i - VI - iv - V - i - VI - iv(add) - V
  const prog = [
    { bass: N.D3, pad: [N.D4, N.F4, N.A4], arp: [N.D4, N.F4, N.A4] },
    { bass: N.Bb2, pad: [N.D4, N.F4, N.Bb4], arp: [N.Bb3, N.D4, N.F4] },
    { bass: N.G2, pad: [N.D4, N.G4, N.Bb4], arp: [N.G3, N.Bb3, N.D4] },
    { bass: N.A2, pad: [N.Cs4, N.E4, N.A4], arp: [N.A3, N.Cs4, N.E4] },
    { bass: N.D3, pad: [N.D4, N.F4, N.A4], arp: [N.D4, N.F4, N.A4] },
    { bass: N.F2, pad: [N.C4, N.F4, N.A4], arp: [N.F3, N.A3, N.C4] },
    { bass: N.G2, pad: [N.D4, N.G4, N.Bb4], arp: [N.G3, N.Bb3, N.D4] },
    { bass: N.A2, pad: [N.Cs4, N.E4, N.G4], arp: [N.A3, N.Cs4, N.E4] },
  ];
  // two melodies over the progression: [beat offset in bar, midi, length in beats]
  const melodyA = [
    [[0, N.A4, 2], [2, N.D5, 1]], [[0, N.F5, 2], [2, N.E5, 1]], [[0, N.D5, 1.5], [1.5, N.Bb4, 0.5], [2, N.D5, 1]], [[0, N.Cs5, 3]],
    [[0, N.A4, 2], [2, N.D5, 1]], [[0, N.C5, 1], [1, N.A4, 1], [2, N.F4, 1]], [[0, N.G4, 1], [1, N.Bb4, 1], [2, N.D5, 1]], [[0, N.Cs5, 2], [2, N.E5, 1]],
  ];
  const melodyB = [
    [[0, N.F5, 1], [1, N.E5, 1], [2, N.D5, 1]], [[0, N.D5, 2], [2, N.F5, 1]], [[0, N.G5, 1.5], [1.5, N.F5, 0.5], [2, N.D5, 1]], [[0, N.E5, 2], [2, N.A4, 1]],
    [[0, N.D5, 1], [1, N.F5, 1], [2, N.A5, 1]], [[0, N.A5, 1], [1, N.G5, 1], [2, N.F5, 1]], [[0, N.Bb5, 1], [1, N.G5, 1], [2, N.E5, 1]], [[0, N.D5, 3]],
  ];
  const totalBars = Math.floor(seconds / bar) - 1;
  for (let b = 0; b < totalBars; b++) {
    const t = b * bar, c = prog[b % 8], section = Math.floor(b / 16);
    const intro = b < 8, outro = b >= totalBars - 4;
    pad(buf, t, bar, c.pad, intro ? 0.8 : 1);
    if (b % 8 === 0) bell(buf, t, N.D3 + 12, b === 0 ? 1.3 : 0.8);
    if (!intro) {
      pluckBass(buf, t, c.bass, 0.9);
      musicBox(buf, t + beat, c.arp[1], 0.32, -0.4); musicBox(buf, t + beat * 2, c.arp[2], 0.32, 0.4);
    } else {
      musicBox(buf, t + beat * 2, c.arp[(b % 3)] + 12, 0.25, 0.3);
    }
    if (!intro && !outro) {
      const mel = section % 2 === 0 ? melodyA : melodyB;
      for (const [off, m, len] of mel[b % 8]) musicBox(buf, t + off * beat, m + 12, 0.55 + 0.1 * len, 0);
    }
    if (outro) musicBox(buf, t, c.arp[0] + 12, 0.4, 0);
  }
  // fade the last two seconds
  const n = buf.L.length;
  for (let i = 0; i < 2 * SR; i++) { const k = i / (2 * SR); buf.L[n - 1 - i] *= k; buf.R[n - 1 - i] *= k; }
  return { L: reverb(buf.L, { mix: 0.38, size: 1.3 }), R: reverb(buf.R, { mix: 0.38, size: 1.3, offset: 23 }) };
}

/* ---------- weather ---------- */
function rain(seconds) {
  const n = seconds * SR, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = rnd() * 2 - 1; R[i] = rnd() * 2 - 1; }
  const shape = (x) => lowpass(highpass(x, 400), 5200);
  const l = shape(L), r = shape(R);
  // drops: tiny clicks
  for (let k = 0; k < seconds * 60; k++) {
    const at = Math.floor(rnd() * (n - 400)), a = 0.15 + rnd() * 0.35, side = rnd();
    for (let i = 0; i < 300; i++) { const v = (rnd() * 2 - 1) * a * Math.exp(-i / 40); l[at + i] += v * side; r[at + i] += v * (1 - side); }
  }
  // slow swell so it breathes, and seamless-ish loop fades
  for (let i = 0; i < n; i++) { const s = 0.75 + 0.25 * Math.sin(2 * Math.PI * i / SR / 9); l[i] *= 0.35 * s; r[i] *= 0.35 * s; }
  return { L: l, R: r };
}
function thunder(seconds = 7) {
  const n = seconds * SR, x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = rnd() * 2 - 1;
  let rumble = lowpass(lowpass(x, 120), 160);
  const crack = highpass(x, 1500);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.06) * Math.exp(-t * 0.65) * (1 + 0.6 * Math.sin(t * 7.3) * Math.sin(t * 2.1));
    const c = t < 0.35 ? crack[i] * Math.exp(-t * 14) * 0.5 : 0;
    const v = rumble[i] * env * 9 + c;
    L[i] = v; R[i] = v * 0.85;
  }
  return { L: reverb(L, { mix: 0.3, size: 1.6 }), R: reverb(R, { mix: 0.3, size: 1.6, offset: 31 }) };
}

/* ---------- small effects ---------- */
function tone(seconds, fn) { const n = Math.round(seconds * SR), L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = fn(i / SR); return L; }
const pop = tone(0.35, (t) => { const f = 300 + 900 * Math.exp(-t * 30); return Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 16) * Math.min(1, t * 2000) * 0.8; });
const chime = reverb(tone(2.2, (t) => [hz(N.A5 + 12), hz(N.D5 + 12), hz(N.F5 + 12)].reduce((s, f, k) => s + (t > k * 0.08 ? Math.sin(2 * Math.PI * f * (t - k * 0.08)) * Math.exp(-(t - k * 0.08) * 3) : 0), 0) * 0.3), { mix: 0.4 });
const thud = reverb(tone(1.4, (t) => (Math.sin(2 * Math.PI * (70 + 40 * Math.exp(-t * 20)) * t) * Math.exp(-t * 5) + Math.sin(2 * Math.PI * hz(N.Bb2 + 12) * t) * 0.25 * Math.exp(-t * 3)) * 0.9), { mix: 0.3 });
const whooshN = tone(1.1, () => rnd() * 2 - 1);
const whoosh = (() => { const lp = lowpass(highpass(whooshN, 300), 2500); for (let i = 0; i < lp.length; i++) { const t = i / SR; lp[i] *= Math.sin(Math.PI * Math.min(1, t / 1.1)) ** 2 * 1.4; } return lp; })();

const music = waltz(190);
wav("music", music.L, music.R);
const r = rain(30); wav("rain", r.L, r.R);
const th = thunder(); wav("thunder", th.L, th.R);
wav("pop", pop); wav("chime", chime); wav("thud", thud); wav("whoosh", whoosh);
