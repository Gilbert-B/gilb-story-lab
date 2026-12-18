import React from "react";
import { Composition } from "remotion";
import { Episode } from "./Episode";
import { DUR, FPS } from "./theme";
export const RemotionRoot: React.FC = () => <Composition id="HeartsPremium" component={Episode} durationInFrames={DUR} fps={FPS} width={1080} height={1920} />;
