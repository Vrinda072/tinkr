import React from "react";
import { Composition } from "remotion";
import { TinkrDemo, totalFrames } from "./Video";

export const RemotionRoot: React.FC = () => (
  <Composition id="TinkrDemo" component={TinkrDemo} durationInFrames={totalFrames(30)} fps={30} width={1920} height={1080} />
);
