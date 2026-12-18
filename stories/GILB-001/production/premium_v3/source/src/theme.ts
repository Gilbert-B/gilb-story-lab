import { loadFont } from "@remotion/google-fonts/Inter";
import { loadFont as loadManrope } from "@remotion/google-fonts/Manrope";
import { Easing, interpolate } from "remotion";

const inter = loadFont("normal", { weights: ["600", "700", "800"], subsets: ["latin"] });
const manrope = loadManrope("normal", { weights: ["700", "800"], subsets: ["latin"] });
export const INTER = inter.fontFamily;
export const MANROPE = manrope.fontFamily;
export const fontsReady = () => Promise.all([inter.waitUntilDone(), manrope.waitUntilDone()]);

// Light GilB theme approved 2026-12-03 for GILB-007: ivory + midnight, deeper amber/teal for text.
export const T = {
  bg: "#F3F0E8", bg2: "#E4DDCD", paper: "#FFFFFF", ink: "#101C2B", muted: "#5B6B7A",
  amber: "#D9AB56", amberText: "#A87422", teal: "#36A7A3", tealText: "#17807C",
  coral: "#CF6250", coralText: "#B5463A", stone: "#CBC3B2", grass: "#2C7A63", grass2: "#34866D",
};
export const FPS = 30;
export const DUR = 2988;
const CL = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
/** 0..1 progress between two times (seconds) */
export const prog = (t: number, a: number, b: number, e: (x: number) => number = OUT) => interpolate(t, [a, b], [0, 1], { ...CL, easing: e });
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** deterministic pseudo-random 0..1 */
export const rnd = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
