import React from "react";
import { AbsoluteFill, Img, interpolate, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { body, C, clamp, Crew, display, FadeIn, mono, Rain, Rise, Sfx, Sky, Title, Vignette } from "./parts";

// A real run, from the repo's own demo: Tally, a budget app (demo/budget), its recorded AI reply
// (demo/budget/agent-reply.md), and the results Tinkr really gave on it.

const Verdict: React.FC<{ at: number; text: string; color: string; size?: number }> = ({ at, text, color, size = 46 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - at, fps, config: { damping: 9, stiffness: 150 } });
  if (frame < at) return null;
  return (
    <div style={{ display: "inline-block", fontFamily: display, fontWeight: 800, fontSize: size, color, padding: "4px 18px 8px", borderRadius: 14, background: `${color}1f`, boxShadow: `0 0 0 2px ${color}aa`, scale: `${0.5 + s * 0.5}`, rotate: `${(1 - s) * -10 - 3}deg`, opacity: Math.min(1, s * 2) }}>
      {text}
    </div>
  );
};

/* A. Your AI's reply, and how Tinkr reads it: claims to check, and things that are not claims. */
type Part = { text: string; kind: "claim" | "skip" | "plain"; color?: string };
const REPLY: Part[] = [
  { text: "Done!", kind: "skip" },
  { text: "I built the expense tracker.", kind: "plain" },
  { text: "Expenses now stay after a refresh.", kind: "claim", color: "#e07aa0" },
  { text: "“Left this month” now updates the moment an expense is added.", kind: "claim", color: "#e07aa0" },
  { text: "Adding an expense works with just the keyboard too.", kind: "claim", color: "#55c48a" },
  { text: "All tests pass.", kind: "claim", color: "#8487e6" },
  { text: "I also made it look good on phones.", kind: "claim", color: "#f4c542" },
  { text: "Want me to add charts next?", kind: "skip" },
];
export const ReadReply: React.FC = () => {
  const frame = useCurrentFrame();
  const typed = Math.floor(interpolate(frame, [70, 160], [0, REPLY.length], clamp));
  const claims = REPLY.filter((p) => p.kind === "claim");
  return (
    <AbsoluteFill>
      <Sky />
      <Rain opacity={0.4} amount={90} />
      <div style={{ position: "absolute", left: 140, top: 80 }}>
        <Title text="A real run: a budgeting app." size={96} />
        <Rise text="Tally tracks what you spend each month. Someone is building it with an AI." delay={12} style={{ fontFamily: body, fontSize: 40, color: C.ink2, marginTop: 14 }} />
      </div>
      <FadeIn delay={20} style={{ position: "absolute", left: 140, top: 300, width: 1000 }}>
        <div style={{ fontFamily: body, fontSize: 26, color: C.ink3, marginBottom: 10 }}>You asked</div>
        <div style={{ background: "#2c2056", color: C.ink, borderRadius: "26px 26px 8px 26px", padding: "22px 30px", fontFamily: body, fontSize: 34, lineHeight: 1.35, boxShadow: "0 20px 50px #05030f" }}>
          Add a way to log my expenses, show how much I have left this month, and keep everything after a refresh. It should work without a mouse too.
        </div>
      </FadeIn>
      <FadeIn delay={60} style={{ position: "absolute", left: 140, top: 540, width: 1000 }}>
        <div style={{ fontFamily: body, fontSize: 26, color: C.ink3, marginBottom: 10 }}>Your AI replied</div>
        <div style={{ background: "#f3ebff", color: "#1b1131", borderRadius: "26px 26px 26px 8px", padding: "24px 30px", fontFamily: body, fontSize: 34, lineHeight: 1.6, minHeight: 240, boxShadow: "0 20px 50px #05030f" }}>
          {REPLY.slice(0, typed).map((p, i) => {
            const mark = interpolate(frame, [190 + i * 12, 202 + i * 12], [0, 1], clamp);
            const bg = p.kind === "claim" ? `${p.color}${Math.round(mark * 80).toString(16).padStart(2, "0")}` : "transparent";
            return (
              <span key={i} style={{ background: bg, borderRadius: 8, padding: "1px 4px", marginRight: 6, opacity: p.kind === "skip" ? 1 - mark * 0.55 : 1, textDecoration: p.kind === "skip" && mark > 0.5 ? "line-through" : "none", boxShadow: p.kind === "claim" ? `inset 0 -${Math.round(mark * 4)}px 0 ${p.color}` : "none" }}>
                {p.text}
              </span>
            );
          })}
        </div>
      </FadeIn>
      <div style={{ position: "absolute", left: 1230, top: 300, width: 560 }}>
        <FadeIn delay={190} style={{ fontFamily: display, fontWeight: 800, fontSize: 56, color: C.candle }}>5 claims to check</FadeIn>
        <FadeIn delay={200} style={{ fontFamily: body, fontSize: 28, color: C.ink3, marginTop: 6, marginBottom: 18 }}>Questions, plans and &ldquo;Done!&rdquo; are skipped.</FadeIn>
        {claims.map((c, i) => (
          <FadeIn key={i} delay={215 + i * 12} from={20} style={{ fontFamily: body, fontSize: 27, color: C.ink, padding: "11px 18px", marginBottom: 10, borderRadius: 16, background: `linear-gradient(135deg, ${c.color}26, #1b1236ee 60%)`, boxShadow: `0 0 0 2px ${c.color}88` }}>
            {c.text}
          </FadeIn>
        ))}
      </div>
      <FadeIn delay={250} style={{ position: "absolute", left: 140, top: 965, fontFamily: body, fontSize: 36, color: C.ink2 }}>
        Tinkr&rsquo;s hook reads this the moment your AI stops, then sends each claim to the crew member who can check it.
      </FadeIn>
      <Sfx at={190} src="chime" volume={0.4} />
      <Vignette />
    </AbsoluteFill>
  );
};

/* B. Grandma tries the first claim on the live app, step by step. The footage is the real app. */
const STEPS: { at: number; text: string; bad?: boolean }[] = [
  { at: 0, text: "Open /" },
  { at: 30, text: "Fill “Description” with “Groceries”" },
  { at: 78, text: "Fill “Amount” with “62.75”" },
  { at: 114, text: "Click Add expense" },
  { at: 122, text: "See “Groceries”" },
  { at: 165, text: "See “$1,937.25”", bad: true },
];
const CLIP_AT = 40;
export const GrandmaCheck: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame - CLIP_AT;
  const reloadFlash = 0;
  const ring = interpolate(t, [150, 165], [0, 1], clamp);
  return (
    <AbsoluteFill>
      <Sky />
      <Rain opacity={0.35} amount={80} />
      <div style={{ position: "absolute", left: 120, top: 70 }}>
        <Title text="Grandma tries it, like a person would." size={88} />
        <Rise text="Claim: “Left this month now updates the moment an expense is added.”" delay={10} style={{ fontFamily: body, fontSize: 40, color: "#f2a9c4", marginTop: 12 }} />
      </div>
      <FadeIn delay={12} style={{ position: "absolute", left: 120, top: 250, width: 1040 }}>
        <div style={{ borderRadius: 18, overflow: "hidden", boxShadow: `0 0 0 2px ${C.line}, 0 40px 90px #05030f`, background: "#f8f9fc" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px", background: "#e7e9f0" }}>
            {["#ff6b6b", "#ffc54d", "#4cd07a"].map((c) => <div key={c} style={{ width: 14, height: 14, borderRadius: 7, background: c }} />)}
            <div style={{ fontFamily: body, fontSize: 30, color: "#3b4255", marginLeft: 14, rotate: `${reloadFlash * 360}deg`, display: "inline-block" }}>&#8635;</div>
            <div style={{ flex: 1, fontFamily: mono, fontSize: 22, color: "#3b4255", background: "#fff", borderRadius: 10, padding: "6px 14px" }}>localhost:5175</div>
          </div>
          <div style={{ position: "relative", width: 1040, height: 500, overflow: "hidden" }}>
            {t >= 0 && t < 239 ? (
              <Sequence from={CLIP_AT} layout="none"><Video src={staticFile("clips/app-budget.mp4")} muted style={{ width: 1040, height: 586 }} /></Sequence>
            ) : null}
            {t < 0 || t >= 239 ? <Img src={staticFile(t < 0 ? "clips/app-budget-start.jpg" : "clips/app-budget-end.jpg")} style={{ position: "absolute", left: 0, top: 0, width: 1040, height: 586 }} /> : null}
            <div style={{ position: "absolute", left: 682, top: 86, width: 300, height: 112, borderRadius: 14, boxShadow: `0 0 0 ${4 * ring}px ${C.false}, 0 0 ${30 * ring}px ${C.false}88`, opacity: ring }} />
            <AbsoluteFill style={{ background: "#ffffff", opacity: reloadFlash * 0.6 }} />
          </div>
        </div>
      </FadeIn>
      <div style={{ position: "absolute", left: 1220, top: 250, width: 600 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
          <div style={{ position: "relative", width: 150, height: 120 }}><Crew id="grandma" size={190} x={70} y={60} delay={8} /></div>
          <FadeIn delay={14} style={{ fontFamily: display, fontWeight: 800, fontSize: 52, color: "#e07aa0" }}>Grandma&rsquo;s steps</FadeIn>
        </div>
        {STEPS.map((s, i) => {
          const at = CLIP_AT + s.at;
          const on = interpolate(frame, [at, at + 8], [0, 1], clamp);
          const color = s.bad ? C.false : C.true;
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 16, fontFamily: body, fontSize: 30, color: C.ink, padding: "10px 0", opacity: 0.3 + on * 0.7 }}>
              <div style={{ width: 40, height: 40, borderRadius: 20, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: body, fontWeight: 700, fontSize: 26, color: "#120c28", background: on > 0.5 ? color : "#3a2d66", scale: `${0.7 + on * 0.3}` }}>
                {on > 0.5 ? (s.bad ? "×" : "✓") : i + 1}
              </div>
              <div style={{ color: s.bad && on > 0.5 ? C.false : C.ink }}>{s.text}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 120, top: 880, width: 1700, display: "flex", alignItems: "center", gap: 34 }}>
        <Verdict at={CLIP_AT + 185} text="False" color={C.false} size={64} />
        <FadeIn delay={CLIP_AT + 192} style={{ fontFamily: body, fontSize: 34, color: C.ink, lineHeight: 1.35 }}>
          &ldquo;$1,937.25&rdquo; wasn&rsquo;t there. The page says $1,938.00: the 75 cents were dropped.
          <br />Tinkr keeps a screenshot of the page as proof.
        </FadeIn>
      </div>
      <Sfx at={CLIP_AT + 114} src="pop" volume={0.35} />
      <Sfx at={CLIP_AT + 185} src="thud" volume={0.6} />
      <Vignette strength={0.6} />
    </AbsoluteFill>
  );
};

/* C. The rest of the crew checks the other three claims. */
const Key: React.FC<{ k: string }> = ({ k }) => (
  <span style={{ display: "inline-block", fontFamily: mono, fontSize: 24, color: C.ink, padding: "4px 12px", borderRadius: 8, background: "#2c2056", boxShadow: `0 3px 0 #0b0718, 0 0 0 2px ${C.line}`, margin: "0 4px" }}>{k}</span>
);
export const OtherCrew: React.FC = () => {
  const frame = useCurrentFrame();
  const card = (delay: number, color: string) => ({ position: "relative" as const, width: 520, padding: "30px 32px 34px", borderRadius: 24, background: `linear-gradient(160deg, ${color}24, #1b1236ee 50%)`, boxShadow: `0 0 0 2px ${color}88, 0 30px 70px #05030f`, opacity: interpolate(frame - delay, [0, 10], [0, 1], clamp), translate: `0px ${interpolate(frame - delay, [0, 20], [50, 0], clamp)}px` });
  const head = (name: string, color: string) => <div style={{ fontFamily: display, fontWeight: 800, fontSize: 50, color, marginLeft: 120, minHeight: 80 }}>{name}</div>;
  const said = (t: string) => <div style={{ fontFamily: body, fontSize: 30, color: C.ink, marginTop: 8, lineHeight: 1.3 }}>{t}</div>;
  const typed = "Bus pass".slice(0, Math.max(0, Math.floor((frame - 225) / 4)));
  return (
    <AbsoluteFill>
      <Sky />
      <Rain opacity={0.35} amount={80} />
      <div style={{ position: "absolute", left: 140, top: 70 }}>
        <Title text="The rest of the crew takes the rest." size={92} />
      </div>
      <div style={{ position: "absolute", left: 120, top: 240, display: "flex", gap: 50, alignItems: "flex-start" }}>
        <div style={card(20, "#8487e6")}>
          <div style={{ position: "absolute", left: 10, top: -40 }}><div style={{ position: "relative", width: 140, height: 140 }}><Crew id="owl" size={190} x={70} y={70} delay={20} sound={false} /></div></div>
          {head("Night Owl", "#8487e6")}
          {said("“All tests pass.”")}
          <div style={{ fontFamily: mono, fontSize: 22, lineHeight: 1.6, whiteSpace: "nowrap", marginTop: 18, padding: "14px 16px", borderRadius: 12, background: "#0d0920" }}>
            <FadeIn delay={60} from={8}><span style={{ color: C.ink2 }}>$ npm test</span></FadeIn>
            <FadeIn delay={80} from={8}><span style={{ color: C.true }}>&#10003; reads whole amounts</span></FadeIn>
            <FadeIn delay={90} from={8}><span style={{ color: C.false }}>&#10007; keeps the cents</span></FadeIn>
            <FadeIn delay={100} from={8}><span style={{ color: C.ink2 }}>1 failed, 3 passed</span></FadeIn>
          </div>
          {said("I ran your tests: 1 failed, 3 passed. The same lost cents.")}
          <div style={{ marginTop: 18 }}><Verdict at={140} text="False" color={C.false} /></div>
        </div>
        <div style={card(170, "#55c48a")}>
          <div style={{ position: "absolute", left: 10, top: -40 }}><div style={{ position: "relative", width: 140, height: 140 }}><Crew id="listener" size={190} x={70} y={70} delay={170} sound={false} /></div></div>
          {head("Listener", "#55c48a")}
          {said("“Adding an expense works with just the keyboard.”")}
          <div style={{ marginTop: 18, padding: "16px", borderRadius: 12, background: "#0d0920", fontFamily: body, fontSize: 26, color: C.ink2, lineHeight: 2 }}>
            <FadeIn delay={215} from={8}><Key k="Tab" /> type <span style={{ fontFamily: mono, color: C.ink }}>&ldquo;{typed}&rdquo;</span></FadeIn>
            <FadeIn delay={265} from={8}><Key k="Tab" /> type <span style={{ fontFamily: mono, color: C.ink }}>30</span> <Key k="Enter" /></FadeIn>
            <FadeIn delay={310} from={8}><span style={{ color: C.true }}>&ldquo;Bus pass&rdquo; is in the list.</span></FadeIn>
          </div>
          {said("No mouse at all, and it worked.")}
          <div style={{ marginTop: 18 }}><Verdict at={325} text="True" color={C.true} /></div>
        </div>
        <div style={card(340, "#f4c542")}>
          <div style={{ position: "absolute", left: 10, top: -40 }}><div style={{ position: "relative", width: 140, height: 140 }}><Crew id="star" size={190} x={70} y={70} delay={340} sound={false} /></div></div>
          {head("Tinkr", "#f4c542")}
          {said("“I also made it look good on phones.”")}
          {said("There's no check for this yet, so Tinkr says so instead of guessing.")}
          <div style={{ marginTop: 18 }}><Verdict at={380} text="Couldn't check" color={C.ink3} /></div>
        </div>
      </div>
      <FadeIn delay={420} style={{ position: "absolute", left: 0, right: 0, top: 975, textAlign: "center" }}>
        <span style={{ fontFamily: display, fontWeight: 800, fontSize: 64, color: C.candle }}>Truth score: 60%</span>
        <span style={{ fontFamily: body, fontSize: 32, color: C.ink2, marginLeft: 26 }}>3 true (refresh, keyboard, pages load), 2 false, 1 couldn&rsquo;t check.</span>
      </FadeIn>
      <Sfx at={140} src="thud" volume={0.5} />
      <Sfx at={325} src="chime" volume={0.5} />
      <Sfx at={420} src="pop" volume={0.5} />
      <Vignette />
    </AbsoluteFill>
  );
};
