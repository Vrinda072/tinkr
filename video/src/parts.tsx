import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, random, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { body, C, CREW, CrewId, display, mono } from "./theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const ease = Easing.bezier(0.16, 1, 0.3, 1);

/* ---------- the night sky: the website's gradient plus twinkling stars ---------- */
export const Sky: React.FC<{ dim?: number }> = ({ dim = 0 }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: `radial-gradient(60% 45% at 22% 8%, #4a3388 0%, transparent 70%), radial-gradient(50% 40% at 85% 30%, #3a2a70 0%, transparent 70%), radial-gradient(70% 40% at 50% 105%, #2e2150 0%, transparent 70%), linear-gradient(180deg, ${C.dusk} 0%, #191138 45%, ${C.night} 100%)` }}>
      <svg width="1920" height="1080" style={{ position: "absolute", inset: 0 }}>
        {new Array(140).fill(0).map((_, i) => {
          const x = random(`sx${i}`) * 1920, y = random(`sy${i}`) * 1080, r = 0.6 + random(`sr${i}`) * 1.4;
          const tw = 0.45 + 0.55 * Math.abs(Math.sin(frame / 30 * (0.6 + random(`st${i}`)) + i));
          return <circle key={i} cx={x} cy={y} r={r} fill="#f4ecff" opacity={tw * 0.8} />;
        })}
      </svg>
      {dim > 0 ? <AbsoluteFill style={{ background: C.night, opacity: dim }} /> : null}
    </AbsoluteFill>
  );
};

/* ---------- rain over everything ---------- */
export const Rain: React.FC<{ amount?: number; opacity?: number }> = ({ amount = 170, opacity = 1 }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", opacity }}>
      <svg width="1920" height="1080">
        {new Array(amount).fill(0).map((_, i) => {
          const z = 0.4 + random(`rz${i}`) * 0.6, speed = 1100 * z, span = 1300;
          const y = ((t * speed + random(`ry${i}`) * span) % span) - 120;
          const x = random(`rx${i}`) * 2200 - 140 - y * 0.14;
          return <line key={i} x1={x} y1={y} x2={x + 4 * z} y2={y - 30 * z} stroke={`rgba(170,182,240,${0.14 + z * 0.22})`} strokeWidth={z * 1.6} strokeLinecap="round" />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

/* ---------- lightning: a bolt, a flash over the whole frame, and thunder ---------- */
const Strike: React.FC<{ seed: string; x: number }> = ({ seed, x }) => {
  const frame = useCurrentFrame();
  const k = frame / 30;
  const f = k < 0.08 ? 1 : k < 0.16 ? 0.15 : k < 0.26 ? 0.8 : k < 0.6 ? Math.max(0, 0.5 - (k - 0.26) * 1.5) : 0;
  const pts: string[] = []; let px = x, py = -10, i = 0;
  while (py < 560) { pts.push(`${px},${py}`); px += (random(`${seed}${i}`) - 0.5) * 110; py += 36 + random(`${seed}y${i}`) * 44; i++; }
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "#d6deff", opacity: f * 0.28, mixBlendMode: "screen" }} />
      {k < 0.3 ? (
        <svg width="1920" height="1080" style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 0 18px #b9c4ff)" }}>
          <polyline points={pts.join(" ")} fill="none" stroke="#eef1ff" strokeWidth={4} opacity={f} />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
export const Lightning: React.FC<{ at: number[]; volume?: number }> = ({ at, volume = 0.9 }) => (
  <>
    {at.map((f, i) => (
      <Sequence key={i} from={f} durationInFrames={7 * 30} layout="none">
        <Sequence durationInFrames={30} name="Lightning"><Strike seed={`b${f}`} x={300 + random(`bx${f}`) * 1320} /></Sequence>
        <Audio src={staticFile("audio/thunder.wav")} volume={volume} />
      </Sequence>
    ))}
  </>
);

/* ---------- a crew member: the real 3D character, waving, with life added on top ----------
   Pops in with a squash and stretch, then floats, sways and breathes; its shadow follows. */
export const Crew: React.FC<{ id: CrewId; size: number; x: number; y: number; delay?: number; exitAt?: number; sound?: boolean; flip?: boolean }> = ({ id, size, x, y, delay = 0, exitAt, sound = true, flip = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = frame - delay;
  if (f < 0) return null;
  const pop = spring({ frame: f, fps, config: { damping: 9, stiffness: 120, mass: 0.7 } });
  const out = exitAt === undefined ? 0 : spring({ frame: frame - exitAt, fps, config: { damping: 14, stiffness: 140 } });
  const t = f / fps, ph = random(id) * 6;
  const stretch = 1 + 0.18 * Math.sin(Math.min(1, f / 14) * Math.PI) * (1 - Math.min(1, f / 18));
  const bob = Math.sin(t * 2.1 + ph) * size * 0.025;
  const sway = Math.sin(t * 1.3 + ph) * 3.5;
  const breathe = 1 + Math.sin(t * 2.6 + ph) * 0.018;
  const scale = Math.max(0, pop) * (1 - out);
  const idx = String(Math.floor(f) % 90).padStart(4, "0");
  const starShrink = id === "star" ? 0.72 : 1;
  return (
    <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size }}>
      {sound && f === 0 ? null : null}
      <div style={{ position: "absolute", left: size * 0.28, right: size * 0.28, bottom: size * 0.12, height: size * 0.07, borderRadius: "50%", background: "radial-gradient(closest-side, #05030f99, transparent)", scale: `${scale * (1 - bob / size * 3)}`, opacity: 0.7 }} />
      <Img
        src={staticFile(`clips/crew-${id}/${idx}.png`)}
        style={{ width: size, height: size, translate: `0px ${bob - out * 80}px`, rotate: `${sway}deg`, scale: `${scale * breathe * starShrink * (flip ? -1 : 1)} ${scale * breathe * stretch * starShrink}`, transformOrigin: "50% 80%" }}
      />
      {sound ? <Sequence from={delay} durationInFrames={20} layout="none"><Audio src={staticFile("audio/pop.wav")} volume={0.5} /></Sequence> : null}
    </div>
  );
};

/* ---------- words that rise in one by one ---------- */
export const Rise: React.FC<{ text: string; delay?: number; style?: React.CSSProperties; stagger?: number }> = ({ text, delay = 0, style, stagger = 3 }) => {
  const frame = useCurrentFrame();
  const words = text.split(" ");
  return (
    <div style={style}>
      {words.map((w, i) => {
        const f = frame - delay - i * stagger;
        return (
          <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: interpolate(f, [0, 12], [0, 1], clamp), translate: `0px ${interpolate(f, [0, 18], [26, 0], { ...clamp, easing: ease })}px`, filter: `blur(${interpolate(f, [0, 12], [6, 0], clamp)}px)` }}>
            {w}{i < words.length - 1 ? " " : ""}
          </span>
        );
      })}
    </div>
  );
};

export const FadeIn: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties; from?: number }> = ({ delay = 0, children, style, from = 30 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 16, stiffness: 110 } });
  return <div style={{ ...style, opacity: interpolate(frame - delay, [0, 10], [0, 1], clamp), translate: `0px ${(1 - s) * from}px` }}>{children}</div>;
};

/* ---------- a terminal that types ---------- */
export const Terminal: React.FC<{ command: string; lines: { text: string; color?: string }[]; width?: number; delay?: number; title?: string; cps?: number }> = ({ command, lines, width = 1300, delay = 0, title = "Terminal", cps = 26 }) => {
  const frame = useCurrentFrame() - delay;
  const typed = Math.max(0, Math.min(command.length, Math.floor(frame / 30 * cps)));
  const doneAt = (command.length / cps) * 30 + 10;
  const cursorOn = Math.floor(frame / 15) % 2 === 0;
  return (
    <div style={{ width, borderRadius: 22, overflow: "hidden", background: "#0d0920f2", boxShadow: `0 0 0 2px ${C.line}, 0 40px 90px #05030f` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 22px", background: "#1a1236" }}>
        {["#ff7f99", "#ffc46b", "#8af0b6"].map((c) => <div key={c} style={{ width: 16, height: 16, borderRadius: 8, background: c }} />)}
        <div style={{ marginLeft: 14, fontFamily: body, fontSize: 24, color: C.ink3 }}>{title}</div>
      </div>
      <div style={{ padding: "28px 34px 34px", fontFamily: mono, fontSize: 32, lineHeight: 1.5, color: C.ink }}>
        <div><span style={{ color: C.candle }}>$ </span>{command.slice(0, typed)}{typed < command.length && cursorOn ? <span style={{ color: C.candle }}>|</span> : null}</div>
        {lines.map((l, i) => {
          const f = frame - doneAt - i * 7;
          return <div key={i} style={{ color: l.color ?? C.ink2, opacity: interpolate(f, [0, 6], [0, 1], clamp), translate: `${interpolate(f, [0, 10], [-14, 0], clamp)}px 0px`, fontSize: 28 }}>{l.text}</div>;
        })}
      </div>
    </div>
  );
};

/* ---------- a scene title in the gothic display face ---------- */
export const Title: React.FC<{ text: string; delay?: number; size?: number; color?: string; style?: React.CSSProperties }> = ({ text, delay = 0, size = 104, color = C.ink, style }) => (
  <Rise text={text} delay={delay} stagger={4} style={{ fontFamily: display, fontWeight: 800, fontSize: size, lineHeight: 1, color, textShadow: "0 6px 30px #05030f", ...style }} />
);

export const Sfx: React.FC<{ at: number; src: string; volume?: number }> = ({ at, src, volume = 0.6 }) => (
  <Sequence from={at} durationInFrames={90} layout="none"><Audio src={staticFile(`audio/${src}.wav`)} volume={volume} /></Sequence>
);

export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.75 }) => (
  <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(ellipse at center, transparent 45%, rgba(8,5,20,${strength}) 100%)` }} />
);

export { body, display, mono, C, CREW, clamp };
