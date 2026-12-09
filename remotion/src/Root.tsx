import React from "react";
import { Composition } from "remotion";
import { AberfanShort, ABERFAN_FRAMES } from "./videos/aberfan/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="AberfanShort" component={AberfanShort} durationInFrames={ABERFAN_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
