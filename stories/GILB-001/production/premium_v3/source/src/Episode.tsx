import React, { useEffect, useState } from "react";
import { AbsoluteFill, Html5Audio, continueRender, delayRender, getStaticFiles, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import * as THREE from "three";
import captions from "./data/captions.json";
import cues from "./data/cues.json";
import { FPS, fontsReady, INOUT, INTER, MANROPE, T, mix, prog } from "./theme";
import { project, PU, World, X } from "./World";

const ML = 84;
type Span = { t: number; a: number; b: number; children: React.ReactNode };
/** masked slide-up line */
const Line: React.FC<Span & { size: number; color?: string; font?: string; w?: number; ls?: number; style?: React.CSSProperties }> = ({ t, a, b, size, color = T.ink, font = MANROPE, w = 800, children, ls = -0.03, style }) => {
  if (t < a || t > b) return null;
  const i = prog(t, a, a + 0.55), o = prog(t, b - 0.28, b, (x) => x * x);
  return (
    <div style={{ overflow: "hidden", padding: "0.04em 0.06em 0.28em 0", marginBottom: "-0.24em", fontSize: size, ...style }}>
      <div style={{ fontFamily: font, fontSize: size, fontWeight: w, color, letterSpacing: `${ls}em`, lineHeight: 1.02, whiteSpace: "nowrap", transform: `translateY(${(1 - i) * 135 - o * 135}%)`}}>{children}</div>
    </div>
  );
};
const Eye: React.FC<Span> = (p) => <Line {...p} size={31} color={T.muted} font={INTER} w={700} ls={0.045} style={{ marginBottom: 6 }} />;
const Top: React.FC<{ children: React.ReactNode }> = ({ children }) => <div style={{ position: "absolute", left: ML, right: ML, top: 236 }}>{children}</div>;
const count = (t: number, xs: number[]) => xs.filter((c) => t >= c).length;
/** big number with its words beside it */
const Stat: React.FC<{ t: number; a: number; b: number; n: number; color: string; lines: [number, React.ReactNode, string?][] }> = ({ t, a, b, n, color, lines }) => (
  <div style={{ display: "flex", alignItems: "flex-end", gap: 26 }}>
    <Line t={t} a={a} b={b} size={250} color={color} ls={-0.05}>{Math.max(1, n)}</Line>
    <div style={{ paddingBottom: 46 }}>{lines.map(([s, x, c], i) => <Line key={i} t={t} a={s} b={b} size={74} color={c}>{x}</Line>)}</div>
  </div>
);
const Pin: React.FC<Span & { p: [number, number, number]; dy?: number }> = ({ t, p, a, b, children, dy = 0 }) => {
  if (t < a || t > b) return null;
  const [x, y] = project(t, p), k = prog(t, a, a + 0.45) * (1 - prog(t, b - 0.25, b));
  return <div style={{ position: "absolute", left: x, top: y + dy, transform: `translate(-50%,-50%) scale(${0.82 + 0.18 * k})`, opacity: k, textAlign: "center", whiteSpace: "nowrap" }}>{children}</div>;
};
const Name: React.FC<{ c: string; children: React.ReactNode }> = ({ c, children }) => <div style={{ fontFamily: MANROPE, fontWeight: 800, fontSize: 38, color: c, letterSpacing: "-0.01em" }}>{children}</div>;
const Sub: React.FC<{ children: React.ReactNode }> = ({ children }) => <div style={{ fontFamily: INTER, fontWeight: 700, fontSize: 28, color: T.muted }}>{children}</div>;
const Face: React.FC<{ n: React.ReactNode; u?: string; c?: string; s?: number }> = ({ n, u, c = T.ink, s = 108 }) => (
  <div style={{ fontFamily: MANROPE, fontWeight: 800, color: c, lineHeight: 1 }}><span style={{ fontSize: s, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>{n}</span>{u ? <div style={{ fontSize: 38 }}>{u}</div> : null}</div>
);
const Full: React.FC<{ children: React.ReactNode }> = ({ children }) => <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>{children}</svg>;

const Overlay: React.FC<{ t: number }> = ({ t }) => {
  const tw = X.tower, pl = X.pill, pts = t >= 78.6;
  const wM = count(t, cues.winM), wH = count(t, cues.winH), dM = count(t, cues.drawM), dH = count(t, cues.drawH), l6 = count(t, cues.loss);
  const gap = prog(t, 81.2, 81.75, INOUT), lg = prog(t, 56.8, 57.4, INOUT);
  const bracket = () => {
    const [gx, y54] = project(t, [tw, 5.4, 0.75]), [, y62] = project(t, [tw, 6.2, 0.75]);
    const [hx] = project(t, [tw - 0.5, 5.4, 0.75]), [mx] = project(t, [tw + 0.5, 6.2, 0.75]);
    return (
      <Full>
        <g stroke={T.coralText} strokeWidth={6} strokeLinecap="round" opacity={1 - prog(t, 83.95, 84.2)}>
          <line x1={hx + 4} y1={y54} x2={mix(hx + 4, gx + 26, gap)} y2={y54} />
          <line x1={mx - 4} y1={y62} x2={mix(mx - 4, gx - 26, gap)} y2={y62} />
          <line x1={gx} y1={y62} x2={gx} y2={mix(y62, y54, gap)} />
        </g>
      </Full>
    );
  };
  const average = () => {
    const [ax, ay] = project(t, [pl - 2.05, 1.02 * PU, 0.75]), [bx, by] = project(t, [pl + 0.55, 1.02 * PU, 0.75]);
    return <Full><line x1={bx} y1={by} x2={mix(bx, ax, lg)} y2={mix(by, ay, lg)} stroke={T.ink} strokeWidth={5} strokeDasharray="4 14" strokeLinecap="round" /></Full>;
  };
  return (
    <>
      <Top><Eye t={t} a={-1} b={7.2}>GHANA PREMIER LEAGUE · 2025/26</Eye><Line t={t} a={-1} b={7.2} size={92}>What if I told you…</Line></Top>
      <Top><Line t={t} a={7.6} b={10.4} size={92}>…and still</Line><Line t={t} a={8.3} b={10.4} size={132} color={T.amberText}>no title?</Line></Top>
      <Top>
        <Eye t={t} a={11.0} b={20.35}>2025/26 LEAGUE SEASON</Eye><Line t={t} a={14.15} b={20.35} size={118}>Hearts of Oak</Line>
        <Stat t={t} a={14.9} b={20.35} n={count(t, cues.concede)} color={T.coralText} lines={[[15.2, "goals"], [15.5, "conceded"]]} />
      </Top>
      <Top><Eye t={t} a={21.0} b={27.2}>34 MATCHES, IN THE ORDER PLAYED</Eye><Stat t={t} a={21.2} b={27.2} n={count(t, cues.flip24)} color={T.amberText} lines={[[21.5, "clean sheets"]]} /></Top>
      <Top><Eye t={t} a={27.45} b={32.2}>OF THOSE 24 CLEAN SHEETS</Eye><Stat t={t} a={27.6} b={32.2} n={count(t, cues.flip13)} color={T.tealText} lines={[[29.4, "finished"], [29.6, "0–0", T.tealText]]} /></Top>
      <Top><Line t={t} a={33.0} b={38.1} size={88}>They couldn’t score.</Line><Line t={t} a={36.4} b={38.1} size={88} color={T.tealText}>Neither could Hearts.</Line></Top>
      <Top><Line t={t} a={38.9} b={43.75} size={96}>And that’s</Line><Line t={t} a={39.5} b={43.75} size={96}>the problem.</Line></Top>
      <Top><Line t={t} a={44.1} b={46.3} size={112}>You also have</Line><Line t={t} a={44.9} b={46.3} size={112} color={T.amberText}>to score them.</Line></Top>
      <Top><Eye t={t} a={46.55} b={50.65}>EVERY LEAGUE GOAL HEARTS SCORED</Eye><Stat t={t} a={46.7} b={50.65} n={count(t, cues.goals)} color={T.amberText} lines={[[47.4, "goals"], [49.1, "in 34 matches"]]} /></Top>
      <Top><Line t={t} a={51.2} b={57.75} size={104}>Goals per game</Line></Top>
      <Pin t={t} p={[pl - 1.3, 0.74 * PU * 0.5, 0.78]} a={52.3} b={57.8}><Face n="0.74" s={96} /></Pin>
      <Pin t={t} p={[pl + 1.3, 1.02 * PU * 0.5, 0.78]} a={56.2} b={57.8}><Face n="1.02" s={96} c="#fff" /></Pin>
      <Pin t={t} p={[pl - 1.3, -0.35, 1.5]} a={51.5} b={57.8} dy={44}><Name c={T.amberText}>Hearts of Oak</Name></Pin>
      <Pin t={t} p={[pl + 1.3, -0.35, 1.5]} a={54.6} b={57.8} dy={44}><Name c={T.ink}>League average</Name></Pin>
      {t < 57.8 && lg > 0 ? average() : null}
      <Top><Eye t={t} a={58.5} b={63.1}>SAME 34 MATCHES</Eye><Stat t={t} a={59.9} b={63.1} n={count(t, cues.blank)} color={T.ink} lines={[[60.1, "matches"], [60.5, "without a goal"]]} /></Top>
      <Top><Eye t={t} a={63.9} b={70.7}>HEARTS v THE CHAMPIONS</Eye><Line t={t} a={67.6} b={70.7} size={112}>Both lost six.</Line></Top>
      <Top><Line t={t} a={71.2} b={78.5} size={104}>Count the wins.</Line></Top>
      <Top><Line t={t} a={78.9} b={84.1} size={104}>Hearts finished</Line><Line t={t} a={81.2} b={84.1} size={124} color={T.coralText}>8 points behind.</Line></Top>
      <Pin t={t} p={[tw - 1.5, -0.35, 1.8]} a={64.0} b={84.2} dy={t > 78 ? 30 : 46}><Name c={T.amberText}>Hearts of Oak</Name>{t >= 68.5 && t < 70.8 ? <Sub>{l6} {l6 === 1 ? "defeat" : "defeats"}</Sub> : pts ? <Sub>13 won · 15 drawn</Sub> : null}</Pin>
      <Pin t={t} p={[tw + 1.5, -0.35, 1.8]} a={66.5} b={84.2} dy={t > 78 ? 30 : 46}><Name c={T.tealText}>Medeama</Name>{t >= 68.5 && t < 70.8 ? <Sub>{l6} {l6 === 1 ? "defeat" : "defeats"}</Sub> : pts ? <Sub>17 won · 11 drawn</Sub> : null}</Pin>
      {pts ? null : <><Pin t={t} p={[tw + 1.5, 1.6, 0.76]} a={72.25} b={78.6}><Face n={wM} u="wins" /></Pin><Pin t={t} p={[tw - 1.5, 1.6, 0.76]} a={75.05} b={78.6}><Face n={wH} u="wins" /></Pin></>}
      <Pin t={t} p={[tw + 1.5, 2.2, 0.76]} a={78.6} b={84.2}><Face n={51 + dM} u="points" /></Pin>
      <Pin t={t} p={[tw - 1.5, 2.2, 0.76]} a={78.6} b={84.2}><Face n={39 + dH} u="points" /></Pin>
      {gap > 0 && t < 84.2 ? bracket() : null}
      <Top><Line t={t} a={84.9} b={87.3} size={104}>An extraordinary</Line><Line t={t} a={85.5} b={87.3} size={104} color={T.amberText}>defence.</Line></Top>
      <Top><Line t={t} a={88.0} b={92.4} size={104}>Too few became</Line><Line t={t} a={90.6} b={92.4} size={132} color={T.amberText}>victories.</Line></Top>
    </>
  );
};

type Page = { s: number; e: number; w: [string, number][] };
const PAGES = captions as unknown as Page[];
const Captions: React.FC<{ t: number }> = ({ t }) => {
  const p = PAGES.find((c) => t >= c.s && t < c.e);
  // silent where the headline already shows the exact words being spoken
  if (!p || t > 92.6 || (t > 38.2 && t < 40.8) || (t > 43.9 && t < 46.4)) return null;
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top: 1462, textAlign: "center" }}>
      <span style={{ display: "inline-block", background: T.ink, borderRadius: 20, padding: "15px 30px 18px", fontFamily: INTER, fontWeight: 700, fontSize: 43, letterSpacing: "-0.012em", whiteSpace: "nowrap" }}>
        {p.w.map(([w, s], i) => <span key={i} style={{ color: t >= s - 0.04 ? "#fff" : "rgba(255,255,255,0.45)" }}>{w}{i < p.w.length - 1 ? " " : ""}</span>)}
      </span>
    </div>
  );
};

export const Episode: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const [ready, setReady] = useState(false);
  const [h] = useState(() => delayRender("fonts"));
  useEffect(() => { fontsReady().then(() => { setReady(true); continueRender(h); }); }, [h]);
  const src = (t > 20.9 && t < 32.2) || (t > 46.5 && t < 84.2);
  const hasMix = getStaticFiles().some((s) => s.name === "mix.wav");
  const chrome = 1 - prog(t, 92.3, 92.7);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(90% 55% at 50% 42%, #FFFDF8 0%, ${T.bg} 55%, ${T.bg2} 100%)` }}>
      {ready ? (
        <>
          <ThreeCanvas width={1080} height={1920} shadows={{ type: THREE.PCFShadowMap }} gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 0.98 }} camera={{ fov: 32, near: 0.1, far: 200 }}><World t={t} /></ThreeCanvas>
          <Overlay t={t} />
          <Captions t={t} />
        </>
      ) : null}
      <div style={{ position: "absolute", left: ML, top: 126, fontFamily: MANROPE, fontSize: 50, fontWeight: 800, letterSpacing: "-0.03em", color: T.ink, opacity: chrome }}>GilB<span style={{ color: T.amber }}>.</span></div>
      <div style={{ position: "absolute", right: ML, top: 141, fontFamily: INTER, fontSize: 29, fontWeight: 600, color: T.muted, opacity: chrome }}>@Ghyl_B</div>
      {src ? <div style={{ position: "absolute", left: 0, right: 0, top: 1582, textAlign: "center", fontFamily: INTER, fontSize: 23, fontWeight: 600, color: T.muted }}>Source: Ghana Football Association · RSSSF, 2025/26</div> : null}
      {hasMix ? <Html5Audio src={staticFile("mix.wav")} /> : null}
    </AbsoluteFill>
  );
};
