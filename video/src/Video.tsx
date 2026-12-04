import React from "react";
import { AbsoluteFill, interpolate, Sequence, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { GrandmaCheck, OtherCrew, ReadReply } from "./example";
import VOICE from "./voice.json";
import { Catch, Handback, Install, Kiro, MeetCrew, Opening, Outro, Problem, Report, Skeleton, Trust } from "./scenes";

type Say = [line: string, atFrame: number];
const BASE = [
  { name: "Opening", seconds: 9, C: Opening, say: [["opening", 95]] as Say[] },
  { name: "Problem", seconds: 13, C: Problem, say: [["problem", 20]] as Say[] },
  { name: "Meet the crew", seconds: 23, C: MeetCrew, say: [["crew-star", 10], ["crew-grandma", 100], ["crew-listener", 190], ["crew-owl", 280], ["crew-trickster", 370], ["crew-thief", 460], ["crew-island", 560]] as Say[] },
  { name: "Install", seconds: 8, C: Install, say: [["install", 20]] as Say[] },
  { name: "The catch", seconds: 12, C: Catch, say: [["catch", 10]] as Say[] },
  { name: "A real run", seconds: 11, C: ReadReply, say: [["read", 25]] as Say[] },
  { name: "Grandma's check", seconds: 12, C: GrandmaCheck, say: [["grandma", 10]] as Say[] },
  { name: "The other claims", seconds: 16, C: OtherCrew, say: [["others", 20]] as Say[] },
  { name: "The report", seconds: 11, C: Report, say: [["report", 20]] as Say[] },
  { name: "Handback", seconds: 10, C: Handback, say: [["handback", 20]] as Say[] },
  { name: "Why trust it", seconds: 10, C: Trust, say: [["trust", 20]] as Say[] },
  { name: "Skeleton Crew", seconds: 13, C: Skeleton, say: [["skeleton", 20]] as Say[] },
  { name: "Built with Kiro", seconds: 11, C: Kiro, say: [["kiro", 20]] as Say[] },
  { name: "Outro", seconds: 9, C: Outro, say: [["outro", 30]] as Say[] },
];
const V = VOICE as Record<string, number>;
// A scene lasts at least as long as its narration, plus a breath.
export const SCENES = BASE.map((s) => ({ ...s, seconds: Math.max(s.seconds, ...s.say.map(([id, at]) => (V[id] ? Math.ceil(at / 30 + V[id] + 1.2) : 0))) }));
export const FADE = 15;
export const totalFrames = (fps: number) => SCENES.reduce((s, x) => s + x.seconds * fps, 0) - (SCENES.length - 1) * FADE;

export const TinkrDemo: React.FC = () => {
  const { fps, durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#120c28" }}>
      <TransitionSeries>
        {SCENES.flatMap((s, i) => [
          <TransitionSeries.Sequence key={s.name} name={s.name} durationInFrames={s.seconds * fps}>
            <s.C />
            {s.say.filter(([id]) => V[id]).map(([id, at]) => (
              <Sequence key={id} from={at} layout="none" name={`Voice: ${id}`}><Audio src={staticFile(`voice/${id}.mp3`)} volume={1} /></Sequence>
            ))}
          </TransitionSeries.Sequence>,
          i < SCENES.length - 1 ? <TransitionSeries.Transition key={`${s.name}-fade`} presentation={fade()} timing={linearTiming({ durationInFrames: FADE })} /> : null,
        ]).filter(Boolean)}
      </TransitionSeries>
      <Audio
        src={staticFile("audio/music.wav")}
        volume={(f) => interpolate(f, [0, 2 * fps, durationInFrames - 3 * fps, durationInFrames], Object.keys(V).length ? [0, 0.32, 0.32, 0] : [0, 0.85, 0.85, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
      />
      <Audio
        src={staticFile("audio/rain.wav")}
        loop
        volume={(f) => interpolate(f, [0, fps, durationInFrames - 2 * fps, durationInFrames], Object.keys(V).length ? [0, 0.16, 0.16, 0] : [0, 0.3, 0.3, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
      />
    </AbsoluteFill>
  );
};
