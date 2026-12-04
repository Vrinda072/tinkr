import React from "react";
import { AbsoluteFill, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Sequence } from "remotion";
import { Video } from "@remotion/media";
import { body, C, clamp, Crew, CREW, display, ease, FadeIn, Lightning, mono, Rain, Rise, Sfx, Sky, Terminal, Title, Vignette } from "./parts";
import type { CrewId } from "./theme";

const Clip: React.FC<{ src: string; dim?: number; zoom?: [number, number]; dur: number; trim?: number }> = ({ src, dim = 0, zoom = [1, 1.06], dur, trim }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ scale: `${interpolate(frame, [0, dur], zoom, clamp)}` }}>
      <Video src={staticFile(`clips/${src}`)} muted trimBefore={trim} style={{ width: 1920, height: 1080, objectFit: "cover" }} />
      {dim ? <AbsoluteFill style={{ background: C.night, opacity: dim }} /> : null}
    </AbsoluteFill>
  );
};

/* Film bars and a soft grade for the movie shots of the island. */
const Letterbox: React.FC<{ delay?: number }> = ({ delay = 0 }) => {
  const frame = useCurrentFrame();
  const h = interpolate(frame - delay, [0, 24], [0, 120], { ...clamp, easing: ease });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #ffd07e10, transparent 60%)", mixBlendMode: "screen" }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: h, background: "#05030c" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: h, background: "#05030c" }} />
    </AbsoluteFill>
  );
};

const Panel: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ background: "#1b1236e8", borderRadius: 26, boxShadow: `0 0 0 2px ${C.line}, 0 30px 70px #05030f`, padding: "34px 40px", ...style }}>{children}</div>
);

/* 1. Cold open: the island in the storm, the name, the promise. */
export const Opening: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const letters = "Tinkr".split("");
  return (
    <AbsoluteFill>
      <Clip src="cine-establish.mp4" dur={9 * fps} zoom={[1.04, 1.0]} dim={interpolate(frame, [0, 30, 70, 90], [1, 0.2, 0.2, 0.5], clamp)} />
      <Rain opacity={0.35} amount={90} />
      <Vignette strength={0.8} />
      <Letterbox />
      <Lightning at={[48]} />
      <Sfx at={126} src="thunder" volume={0.6} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
        <div style={{ display: "flex", fontFamily: display, fontWeight: 800, fontSize: 300, color: C.candle, lineHeight: 1, textShadow: `0 0 60px #ffd07e66, 0 10px 40px #05030f` }}>
          {letters.map((l, i) => {
            const s = spring({ frame: frame - 52 - i * 5, fps, config: { damping: 11, stiffness: 120 } });
            return <span key={i} style={{ display: "inline-block", opacity: interpolate(frame - 52 - i * 5, [0, 6], [0, 1], clamp), translate: `0px ${(1 - s) * 80}px`, rotate: `${(1 - s) * (i % 2 ? 12 : -12)}deg` }}>{l}</span>;
          })}
        </div>
        <Rise text="Your AI says it's done." delay={95} style={{ fontFamily: body, fontWeight: 700, fontSize: 64, color: C.ink, marginTop: 10, textShadow: "0 4px 24px #05030f" }} />
        <Rise text="Tinkr checks." delay={128} style={{ fontFamily: display, fontWeight: 800, fontSize: 92, color: C.candle, marginTop: 6, textShadow: "0 4px 24px #05030f" }} />
        <FadeIn delay={170} style={{ fontFamily: body, fontSize: 30, color: C.ink3, marginTop: 34, letterSpacing: 1 }}>Kiroween 2026, Skeleton Crew</FadeIn>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* 2. The problem: your AI says done; reality disagrees. */
export const Problem: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const said = "Done! Expense tracking is in. The totals update, and all tests pass.";
  const typed = Math.floor(interpolate(frame, [40, 40 + said.length * 1.3], [0, said.length], clamp));
  const cards = [
    { at: 210, color: C.false, head: "The totals", text: "Add $62.75 and it counts $62. The cents vanish." },
    { at: 255, color: C.mis, head: "“All tests pass”", text: "One fails: “keeps the cents”." },
    { at: 300, color: C.ink3, head: "And you", text: "find out later, from your users." },
  ];
  return (
    <AbsoluteFill>
      <Sky />
      <Rain opacity={0.7} />
      <Lightning at={[196]} volume={0.7} />
      <div style={{ position: "absolute", left: 140, top: 110 }}>
        <Title text="You build by asking an AI." size={96} />
        <Rise text="It tells you when it's done. But is it?" delay={18} style={{ fontFamily: body, fontSize: 46, color: C.ink2, marginTop: 18 }} />
      </div>
      <FadeIn delay={30} style={{ position: "absolute", left: 140, top: 400, width: 760 }}>
        <div style={{ fontFamily: body, fontSize: 28, color: C.ink3, marginBottom: 12 }}>Your AI</div>
        <div style={{ background: "#f3ebff", color: "#1b1131", borderRadius: "30px 30px 30px 8px", padding: "30px 36px", fontFamily: body, fontSize: 44, lineHeight: 1.35, minHeight: 150, boxShadow: "0 24px 60px #05030f" }}>
          {said.slice(0, typed)}
          {typed < said.length ? <span style={{ opacity: Math.floor(frame / 8) % 2 ? 1 : 0.2 }}>|</span> : null}
        </div>
        <div style={{ marginTop: 40, display: "flex", alignItems: "center", gap: 20, opacity: interpolate(frame, [150, 165], [0, 1], clamp) }}>
          <div style={{ fontFamily: display, fontWeight: 800, fontSize: 120, color: C.candle, rotate: `${interpolate(frame, [150, 170], [-14, -6], clamp)}deg`, scale: `${spring({ frame: frame - 150, fps, config: { damping: 8 } })}` }}>Is it?</div>
        </div>
      </FadeIn>
      <div style={{ position: "absolute", right: 130, top: 330, width: 820, display: "flex", flexDirection: "column", gap: 28 }}>
        {cards.map((c, i) => {
          const s = spring({ frame: frame - c.at, fps, config: { damping: 13, stiffness: 120 } });
          return (
            <div key={i} style={{ opacity: interpolate(frame - c.at, [0, 8], [0, 1], clamp), translate: `${(1 - s) * 140}px 0px`, rotate: `${(1 - s) * 4}deg`, background: `linear-gradient(135deg, ${c.color}22, #1b1236ee 55%)`, borderRadius: 22, padding: "26px 32px", boxShadow: `0 0 0 2px ${c.color}88, 0 24px 60px #05030f` }}>
              <div style={{ fontFamily: display, fontWeight: 800, fontSize: 54, color: c.color }}>{c.head}</div>
              <div style={{ fontFamily: body, fontSize: 40, color: C.ink, marginTop: 6 }}>{c.text}</div>
            </div>
          );
        })}
      </div>
      {cards.map((c, i) => <Sfx key={i} at={c.at} src="thud" volume={0.55} />)}
      <Vignette />
    </AbsoluteFill>
  );
};

/* 3. Meet the crew: one by one, then all together. */
const ORDER: CrewId[] = ["star", "grandma", "listener", "owl", "trickster", "thief"];
const EACH = 90;
export const MeetCrew: React.FC = () => {
  const frame = useCurrentFrame();
  const group = ORDER.length * EACH;
  return (
    <AbsoluteFill>
      <Sky />
      <Rain opacity={0.5} amount={110} />
      <div style={{ position: "absolute", left: 140, top: 90 }}>
        <Title text="Meet the crew." size={110} />
        <Rise text="Six little spirits who check your AI's work on your real app." delay={10} style={{ fontFamily: body, fontSize: 40, color: C.ink2, marginTop: 14 }} />
      </div>
      {ORDER.map((id, i) => (
        <Sequence key={id} from={i * EACH} durationInFrames={EACH + 6} layout="none" name={CREW[id].name}>
          <Crew id={id} size={600} x={560} y={620} exitAt={EACH - 4} />
          <div style={{ position: "absolute", left: 960, top: 470, width: 820 }}>
            <Rise text={CREW[id].name} delay={6} stagger={2} style={{ fontFamily: display, fontWeight: 800, fontSize: 130, color: CREW[id].color, lineHeight: 1, textShadow: "0 6px 30px #05030f" }} />
            <Rise text={CREW[id].line} delay={14} stagger={2} style={{ fontFamily: body, fontSize: 50, lineHeight: 1.3, color: C.ink, marginTop: 22 }} />
          </div>
        </Sequence>
      ))}
      <Vignette />
      <Sequence from={group} name="Their island">
        <AbsoluteFill style={{ opacity: interpolate(frame - group, [0, 14], [0, 1], clamp) }}>
          <Clip src="cine-tour.mp4" dur={150} zoom={[1.0, 1.04]} />
          <Vignette strength={0.6} />
          <Letterbox />
          <FadeIn delay={20} style={{ position: "absolute", left: 0, right: 0, bottom: 34, textAlign: "center", fontFamily: body, fontWeight: 700, fontSize: 46, color: C.ink, textShadow: "0 4px 20px #05030f" }}>
            They live on a tiny island in the corner of your screen.
          </FadeIn>
        </AbsoluteFill>
      </Sequence>
      {frame < 0 ? null : null}
    </AbsoluteFill>
  );
};

/* 4. Install: one command. */
export const Install: React.FC = () => (
  <AbsoluteFill>
    <Sky />
    <Rain opacity={0.45} amount={100} />
    <div style={{ position: "absolute", left: 140, top: 100 }}>
      <Title text="One command. Then it runs by itself." size={92} />
      <Rise text="Free and open source. Runs on your machine. No account." delay={14} style={{ fontFamily: body, fontSize: 42, color: C.ink2, marginTop: 16 }} />
    </div>
    <div style={{ position: "absolute", left: 140, top: 360 }}>
      <Terminal
        delay={20}
        width={1640}
        command="npx --yes github:Vrinda072/tinkr init"
        lines={[
          { text: "tinkr/config.json: created (app http://localhost:3000, tests none found)" },
          { text: "tinkr/checks.json: created with examples" },
          { text: "Kiro: added the Stop hook and the skill", color: C.true },
          { text: "Claude: added the Stop hook and the skill", color: C.true },
          { text: "Codex: added the Stop hook and the skill", color: C.true },
        ]}
      />
    </div>
    <Crew id="star" size={300} x={1700} y={240} delay={150} />
  </AbsoluteFill>
);

/* 5. The catch: the real island flags a real problem. */
export const Catch: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const captions = [
    { at: 0, text: "Your AI finishes a turn." },
    { at: 70, text: "Tinkr's hook reads what it said and tries it on your live app." },
    { at: 150, text: "Grandma tries your budget app. The total is wrong." },
    { at: 270, text: "Night Owl runs the tests. One fails." },
  ];
  const alert = spring({ frame: frame - 300, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill>
      <Clip src="cine-flyin.mp4" dur={225} zoom={[1.0, 1.03]} />
      <Sequence from={210} layout="none">
        <AbsoluteFill style={{ opacity: interpolate(frame, [210, 225], [0, 1], clamp) }}>
          <Clip src="cine-owl.mp4" dur={150} zoom={[1.0, 1.04]} />
        </AbsoluteFill>
      </Sequence>
      <Rain opacity={0.25} amount={60} />
      <Vignette strength={0.6} />
      <Letterbox />
      {captions.map((c, i) => {
        const next = captions[i + 1]?.at ?? 10000;
        const o = interpolate(frame, [c.at, c.at + 10, next - 6, next], [0, 1, 1, 0], clamp);
        return <div key={i} style={{ position: "absolute", left: 120, right: 120, bottom: 30, textAlign: "center", fontFamily: body, fontWeight: 700, fontSize: 50, color: C.ink, opacity: o, translate: `0px ${(1 - o) * 16}px`, textShadow: "0 4px 20px #05030f" }}>{c.text}</div>;
      })}
      <div style={{ position: "absolute", top: 150, right: 70, width: 560, padding: "22px 26px", borderRadius: 20, background: "#f3ebff", color: "#1b1131", fontFamily: body, fontSize: 30, lineHeight: 1.35, boxShadow: "0 24px 60px #05030f", translate: `${(1 - alert) * 640}px 0px` }}>
        <div style={{ fontFamily: display, fontWeight: 800, fontSize: 40, color: "#6b2a44", marginBottom: 4 }}>Tinkr</div>
        Your AI said &ldquo;Left this month&rdquo; updates. It&rsquo;s off by 75 cents. Your AI is fixing it.
      </div>
      <Sfx at={300} src="whoosh" volume={0.5} />
      <Sfx at={156} src="pop" volume={0.5} />
      <Sfx at={276} src="pop" volume={0.5} />
    </AbsoluteFill>
  );
};

/* 6. The report. */
export const Report: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const notes = [
    { at: 20, color: C.mis, head: "Tombstones", text: "False or misleading, with the proof." },
    { at: 150, color: C.true, head: "Signposts", text: "True, and checked on your live app." },
    { at: 270, color: C.ink3, head: "Fog", text: "Couldn't check it, and Tinkr says so." },
  ];
  return (
    <AbsoluteFill>
      <Clip src="report.mp4" dur={14 * fps} zoom={[1.0, 1.03]} />
      <div style={{ position: "absolute", left: 70, bottom: 70, width: 760 }}>
        {notes.map((n, i) => {
          const next = notes[i + 1]?.at ?? 10000;
          const o = interpolate(frame, [n.at, n.at + 12, next - 6, next], [0, 1, 1, 0], clamp);
          return (
            <div key={i} style={{ position: "absolute", left: 0, bottom: 0, width: 760, opacity: o, translate: `0px ${(1 - o) * 24}px` }}>
              <div style={{ background: "#120c28ee", borderRadius: 24, padding: "28px 34px", boxShadow: `0 0 0 2px ${C.line}, 0 24px 60px #05030f` }}>
                <div style={{ fontFamily: body, fontSize: 26, color: C.ink3 }}>The report</div>
                <div style={{ fontFamily: display, fontWeight: 800, fontSize: 72, color: n.color, lineHeight: 1.05 }}>{n.head}</div>
                <div style={{ fontFamily: body, fontSize: 40, color: C.ink, marginTop: 6 }}>{n.text}</div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* 7. Back to your AI, and fixed. */
export const Handback: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const text = [
    "Tinkr found 2 problems.",
    "",
    "Claim: “Left this month” now updates...",
    "What Tinkr observed: Failed at step 6 of 6:",
    "See “$1,937.25”",
    "Screenshot: .tinkr/evidence/web-left-updates...",
    "",
    "Claim: “All tests pass.”",
    "This test failed: keeps the cents",
  ];
  const fixed = spring({ frame: frame - 200, fps, config: { damping: 15 } });
  return (
    <AbsoluteFill>
      <Sky />
      <Rain opacity={0.4} amount={90} />
      <div style={{ position: "absolute", left: 120, top: 80 }}>
        <Title text="The proof goes back to your AI." size={88} />
      </div>
      <FadeIn delay={10} style={{ position: "absolute", left: 120, top: 230, width: 900 }}>
        <div style={{ borderRadius: 22, background: "#0d0920f2", boxShadow: `0 0 0 2px ${C.line}, 0 40px 90px #05030f`, padding: "30px 36px", fontFamily: mono, fontSize: 30, lineHeight: 1.5, color: C.ink2 }}>
          <div style={{ fontFamily: body, fontSize: 24, color: C.ink3, marginBottom: 12 }}>Handed back to your AI</div>
          {text.map((l, i) => <div key={i} style={{ minHeight: 30, opacity: interpolate(frame, [20 + i * 8, 28 + i * 8], [0, 1], clamp), color: i === 0 ? C.false : undefined }}>{l}</div>)}
        </div>
      </FadeIn>
      <div style={{ position: "absolute", right: 110, top: 230, width: 760, height: 560, borderRadius: 26, overflow: "hidden", boxShadow: `0 0 0 2px ${C.line}, 0 40px 90px #05030f`, opacity: fixed, scale: `${0.9 + fixed * 0.1}` }}>
        <Sequence from={200} layout="none"><Video src={staticFile("clips/cine-fixed.mp4")} muted style={{ width: 760, height: 560, objectFit: "cover" }} /></Sequence>
      </div>
      <div style={{ position: "absolute", right: 110, top: 820, width: 760, opacity: interpolate(frame, [240, 255], [0, 1], clamp) }}>
        <div style={{ fontFamily: body, fontSize: 30, color: C.ink3 }}>Your AI fixes it. Tinkr checks again.</div>
        <div style={{ fontFamily: display, fontWeight: 800, fontSize: 78, color: C.true }}>Truth score: 100%</div>
      </div>
      <Sfx at={245} src="chime" volume={0.7} />
    </AbsoluteFill>
  );
};

/* 8. Why you can trust it: four candles. */
export const Trust: React.FC = () => {
  const frame = useCurrentFrame();
  const rules = [
    { head: "True only for what it saw.", text: "Anything it couldn't see is “couldn't check”, never True." },
    { head: "Bent tests are Misleading.", text: "Skipped, weakened or deleted tests are caught, even when they pass." },
    { head: "Never presses risky buttons.", text: "Delete, Pay or Send are left alone." },
    { head: "No AI judging AI.", text: "Real checks on your real app, on your own machine." },
  ];
  return (
    <AbsoluteFill>
      <Sky />
      <Rain opacity={0.4} amount={90} />
      <div style={{ position: "absolute", left: 140, top: 90 }}>
        <Title text="Why you can trust it." size={110} />
      </div>
      <div style={{ position: "absolute", left: 140, top: 300, width: 1300, display: "flex", flexDirection: "column", gap: 34 }}>
        {rules.map((r, i) => {
          const at = 25 + i * 55;
          const lit = interpolate(frame, [at, at + 14], [0, 1], clamp);
          const flick = 1 + Math.sin(frame * 0.7 + i) * 0.06 + Math.sin(frame * 1.9 + i * 2) * 0.04;
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 36, opacity: interpolate(frame, [at - 6, at + 6], [0.25, 1], clamp) }}>
              <svg width="70" height="110" viewBox="0 0 70 110">
                <ellipse cx="35" cy="26" rx={14 * lit * flick} ry={24 * lit * flick} fill={C.candle} opacity={0.95} style={{ filter: `drop-shadow(0 0 ${18 * lit}px #ffd07e)` }} />
                <ellipse cx="35" cy="32" rx={6 * lit} ry={12 * lit} fill="#fff6dc" />
                <rect x="31" y="46" width="8" height="8" fill="#2a1d14" />
                <rect x="17" y="52" width="36" height="56" rx="6" fill="#efe3c6" />
              </svg>
              <div>
                <div style={{ fontFamily: display, fontWeight: 800, fontSize: 64, color: lit > 0.5 ? C.candle : C.ink3, lineHeight: 1.05 }}>{r.head}</div>
                <div style={{ fontFamily: body, fontSize: 38, color: C.ink2, marginTop: 4 }}>{r.text}</div>
              </div>
            </div>
          );
        })}
      </div>
      <Crew id="trickster" size={420} x={1620} y={760} delay={40} />
      <Vignette />
    </AbsoluteFill>
  );
};

/* 9. Skeleton Crew: one template, two apps. */
export const Skeleton: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const box = (delay: number) => ({ opacity: interpolate(frame - delay, [0, 10], [0, 1], clamp), translate: `0px ${(1 - spring({ frame: frame - delay, fps, config: { damping: 14 } })) * 40}px` });
  const line = (delay: number) => interpolate(frame - delay, [0, 20], [0, 1], { ...clamp, easing: ease });
  const stamp = spring({ frame: frame - 330, fps, config: { damping: 8, stiffness: 140 } });
  return (
    <AbsoluteFill>
      <Sky />
      <Rain opacity={0.4} amount={90} />
      <div style={{ position: "absolute", left: 140, top: 70 }}>
        <Title text="Skeleton Crew: one template, two apps." size={88} />
      </div>
      <div style={{ position: "absolute", left: 460, top: 200, width: 1000, ...box(15) }}>
        <Panel style={{ textAlign: "center", padding: "26px 30px" }}>
          <div style={{ fontFamily: body, fontSize: 26, color: C.ink3 }}>The shared template</div>
          <div style={{ fontFamily: mono, fontSize: 36, color: C.candle, marginTop: 6 }}>packages/verifier, claims, report</div>
          <div style={{ fontFamily: body, fontSize: 28, color: C.ink2, marginTop: 6 }}>Read the claims. Check them. Show the proof.</div>
        </Panel>
      </div>
      <svg width="1920" height="1080" style={{ position: "absolute", inset: 0 }}>
        <path d="M 860 400 C 860 450, 560 440, 560 500" stroke={C.line} strokeWidth="5" fill="none" strokeDasharray="400" strokeDashoffset={400 * (1 - line(45))} />
        <path d="M 1060 400 C 1060 450, 1360 440, 1360 500" stroke={C.line} strokeWidth="5" fill="none" strokeDasharray="400" strokeDashoffset={400 * (1 - line(60))} />
      </svg>
      <div style={{ position: "absolute", left: 150, top: 500, width: 780, ...box(70) }}>
        <Panel>
          <div style={{ fontFamily: mono, fontSize: 34, color: C.true }}>apps/web</div>
          <div style={{ fontFamily: display, fontWeight: 800, fontSize: 56, color: C.ink, marginTop: 4 }}>For AI coding agents</div>
          <div style={{ fontFamily: body, fontSize: 32, color: C.ink2, marginTop: 6 }}>Tries your live app in a real browser.</div>
        </Panel>
      </div>
      <div style={{ position: "absolute", left: 990, top: 500, width: 780, ...box(90) }}>
        <Panel>
          <div style={{ fontFamily: mono, fontSize: 34, color: "#c7a8ff" }}>apps/bot</div>
          <div style={{ fontFamily: display, fontWeight: 800, fontSize: 56, color: C.ink, marginTop: 4 }}>For AI assistants</div>
          <div style={{ fontFamily: body, fontSize: 32, color: C.ink2, marginTop: 6 }}>Reads what it really did: its tool calls.</div>
        </Panel>
      </div>
      <div style={{ position: "absolute", left: 990, top: 790, width: 780, ...box(200) }}>
        <div style={{ fontFamily: body, fontSize: 32, color: C.ink, lineHeight: 1.45 }}>
          <div><span style={{ color: C.ink3 }}>Assistant said:</span> &ldquo;I moved your reminder to Friday.&rdquo;</div>
          <div style={{ fontFamily: mono, fontSize: 28, color: C.ink2, opacity: interpolate(frame, [250, 262], [0, 1], clamp) }}>log: update_reminder(day: &ldquo;Thursday&rdquo;)</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 1500, top: 930, fontFamily: display, fontWeight: 800, fontSize: 70, color: C.false, opacity: stamp > 0.01 ? 1 : 0, scale: `${0.4 + stamp * 0.6}`, rotate: "-8deg" }}>False.</div>
      <Crew id="grandma" size={300} x={300} y={900} delay={110} />
      <Crew id="thief" size={300} x={830} y={900} delay={210} />
      <Sfx at={330} src="thud" volume={0.6} />
      <Vignette />
    </AbsoluteFill>
  );
};

/* 10. Built with Kiro. */
const Count: React.FC<{ to: number; delay: number; label: string; color?: string }> = ({ to, delay, label, color = C.candle }) => {
  const frame = useCurrentFrame();
  const v = Math.round(interpolate(frame - delay, [0, 30], [0, to], { ...clamp, easing: ease }));
  return (
    <FadeIn delay={delay} style={{ width: 380 }}>
      <div style={{ fontFamily: display, fontWeight: 800, fontSize: 150, color, lineHeight: 1 }}>{v}</div>
      <div style={{ fontFamily: body, fontSize: 36, color: C.ink2, marginTop: 4 }}>{label}</div>
    </FadeIn>
  );
};
export const Kiro: React.FC = () => (
  <AbsoluteFill>
    <Sky />
    <Rain opacity={0.4} amount={90} />
    <div style={{ position: "absolute", left: 140, top: 80 }}>
      <Title text="Built with Kiro." size={120} />
      <Rise text="Kiro wrote Tinkr's code from specs it wrote first: requirements, design, tasks." delay={14} style={{ fontFamily: body, fontSize: 40, color: C.ink2, marginTop: 14, width: 1500 }} />
    </div>
    <div style={{ position: "absolute", left: 140, top: 350, display: "flex", gap: 40 }}>
      <Count to={18} delay={40} label="specs, each with EARS requirements" />
      <Count to={35} delay={60} label="headless Kiro CLI runs" />
      <Count to={4} delay={80} label="steering files kept every run on voice" />
      <Count to={1} delay={100} label="Stop hook, plus a Kiro Power" />
    </div>
    <FadeIn delay={170} style={{ position: "absolute", left: 140, top: 700, width: 1180 }}>
      <Panel style={{ background: `linear-gradient(135deg, ${C.true}1f, #1b1236e8 55%)`, boxShadow: `0 0 0 2px ${C.true}88, 0 30px 70px #05030f` }}>
        <div style={{ fontFamily: body, fontSize: 28, color: C.ink3 }}>A true story from the build</div>
        <div style={{ fontFamily: body, fontSize: 42, color: C.ink, lineHeight: 1.35, marginTop: 8 }}>
          Tinkr&rsquo;s own hook ran on Kiro while it built Tinkr. It caught Kiro deleting 2 tests mid-run. Kiro put them back.
        </div>
      </Panel>
    </FadeIn>
    <Crew id="owl" size={420} x={1600} y={810} delay={180} />
    <Sfx at={175} src="chime" volume={0.5} />
    <Vignette />
  </AbsoluteFill>
);

/* 11. Outro. */
export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      <Clip src="cine-outro.mp4" dur={9 * fps} zoom={[1.0, 1.06]} dim={0.4} />
      <Rain opacity={0.4} amount={100} />
      <Vignette strength={0.8} />
      <Lightning at={[228]} />
      <AbsoluteFill style={{ alignItems: "center", flexDirection: "column", paddingTop: 110 }}>
        <Title text="Tinkr" size={220} color={C.candle} />
        <Rise text="Your AI says it's done. Tinkr checks." delay={14} style={{ fontFamily: body, fontWeight: 700, fontSize: 56, color: C.ink, marginTop: 6 }} />
        <FadeIn delay={40} style={{ marginTop: 44 }}>
          <div style={{ fontFamily: mono, fontSize: 42, color: C.ink, background: "#0d0920ee", padding: "20px 34px", borderRadius: 18, boxShadow: `0 0 0 2px ${C.line}` }}>
            <span style={{ color: C.candle }}>$ </span>npx --yes github:Vrinda072/tinkr init
          </div>
        </FadeIn>
        <FadeIn delay={70} style={{ marginTop: 30, fontFamily: body, fontSize: 38, color: C.ink2, textAlign: "center", lineHeight: 1.5 }}>
          vrinda072.github.io/tinkr
          <br />
          github.com/Vrinda072/tinkr
        </FadeIn>
      </AbsoluteFill>
      {(["star", "grandma", "listener", "owl", "trickster", "thief"] as CrewId[]).map((id, i) => (
        <Crew key={id} id={id} size={240} x={(i < 3 ? 170 + i * 190 : 1370 + (i - 3) * 190)} y={900 + Math.sin(i) * 20} delay={90 + i * 6} sound={false} />
      ))}
      <AbsoluteFill style={{ background: C.night, opacity: interpolate(frame, [9 * fps - 25, 9 * fps], [0, 1], clamp) }} />
    </AbsoluteFill>
  );
};
