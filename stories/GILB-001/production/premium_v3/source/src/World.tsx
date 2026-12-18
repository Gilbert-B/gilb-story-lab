import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import cues from "./data/cues.json";
import { INOUT, INTER, MANROPE, OUT, T, mix, prog, rnd } from "./theme";
import { Ball, Block, Cloth, dropY, Face, GH, Goal, GW, Hit, lerp3, Pitch, Tile, Trophy, usePrint } from "./props";

type V3 = [number, number, number];
// Sets stand side by side in one world; the camera flies between them.
export const X = { goal: 0, two: -18, grid: 18, pill: 34, tower: 50, outro: 70 };

// ---------------------------------------------------------------- camera: [time, position, look-at]; eased between keys
type Key = [number, V3, V3];
const K: Key[] = [
  [0, [1.5, 1.5, 12.6], [0.1, 2.35, 0]], [4.1, [-0.9, 2.3, 17.0], [0, 2.95, 0]], [7.2, [-0.5, 2.5, 17.2], [0, 2.95, 0]],
  [8.3, [0.5, 2.3, 18.6], [0, 3.1, 0]], [10.3, [0.8, 2.3, 18.4], [0, 3.1, 0]],
  [12.3, [8.8, 6.2, 16.6], [0, 3.3, -0.6]], [16.6, [7.8, 6.2, 16.0], [0.1, 3.3, -0.7]], [20.3, [4.2, 7.4, 16.8], [0, 3.2, -0.7]],
  [21.15, [X.grid + 0.6, 16.6, 11.2], [X.grid, 0.6, -0.7]], [24.1, [X.grid - 0.3, 16.8, 10.6], [X.grid, 0.6, -0.75]],
  [26.9, [X.grid - 1.1, 15.4, 13.0], [X.grid, 0.6, -0.5]], [28.2, [X.grid, 16.8, 10.4], [X.grid, 0.6, -0.75]], [32.1, [X.grid + 0.3, 16.4, 10.8], [X.grid, 0.6, -0.75]],
  [32.95, [X.two + 4.6, 11.2, 18.8], [X.two, 1.9, -0.4]], [35.5, [X.two + 3.2, 10.6, 18.8], [X.two, 2.0, -0.6]], [38.0, [X.two - 1.4, 10.4, 19.2], [X.two, 2.1, -0.4]],
  [38.9, [0.2, 1.1, 14.4], [0, 2.6, 0]], [41.6, [0, 1.5, 15.2], [0, 2.9, 0]], [43.6, [-0.4, 1.9, 16.6], [0, 2.95, 0]], [45.1, [-2.6, 2.3, 16.4], [0, 2.9, 0]], [46.15, [-3.2, 2.5, 15.8], [0, 2.9, -0.3]],
  [46.95, [X.grid + 2.0, 15.4, 13.6], [X.grid, 0.7, -0.5]], [50.5, [X.grid - 0.8, 15.4, 13.6], [X.grid, 0.7, -0.5]],
  [51.4, [X.pill + 1.2, 3.2, 18.4], [X.pill, 2.75, 0]], [57.7, [X.pill - 1.0, 3.3, 18.7], [X.pill, 2.75, 0]],
  [58.6, [X.grid + 1.2, 15.6, 13.0], [X.grid, 0.7, -0.5]], [62.9, [X.grid - 0.4, 16.2, 11.4], [X.grid, 0.6, -0.65]],
  [63.8, [X.tower + 3.4, 3.4, 17.0], [X.tower, 2.6, 0]], [67.4, [X.tower + 2.0, 3.9, 17.6], [X.tower, 2.6, 0]], [70.7, [X.tower - 0.6, 4.4, 18.2], [X.tower, 2.65, 0]],
  [72.6, [X.tower - 2.0, 5.6, 23.0], [X.tower, 3.75, 0]], [78.4, [X.tower - 1.0, 5.8, 23.4], [X.tower, 3.75, 0]],
  [80.2, [X.tower + 0.8, 6.8, 29.0], [X.tower, 4.85, 0]], [84.0, [X.tower + 0.2, 6.8, 28.6], [X.tower, 4.85, 0]],
  [85.0, [1.8, 2.1, 16.4], [0, 2.95, 0]], [87.2, [0.8, 2.3, 17.0], [0, 2.95, 0]],
  [88.1, [X.grid + 0.8, 16.4, 11.4], [X.grid, 0.6, -0.65]], [92.4, [X.grid - 0.4, 15.4, 12.2], [X.grid, 0.6, -0.6]],
  [93.0, [X.outro + 0.3, 3.0, 17.6], [X.outro, 3.0, 0]], [99.7, [X.outro, 3.0, 16.6], [X.outro, 3.0, 0]],
];
/** ZOOM pulls every shot back; LIFT moves the picture up (px) so captions sit on clear ground */
const WHIP = 7;
const ZOOM = 1.17, LIFT = 140;
const camAt = (t: number): { p: V3; l: V3 } => {
  let i = 0;
  while (i < K.length - 2 && t >= K[i + 1][0]) i++;
  const [a, pa, la] = K[i], [b, pb, lb] = K[i + 1];
  const far = Math.abs(pa[0] - pb[0]) > 9; // flight between sets: quick, late start
  const lin = Math.min(1, Math.max(0, (t - a) / (b - a)));
  const k = far ? prog(t, Math.max(a, b - 0.95), b, INOUT) : INOUT(lin) * 0.5 + 0.5 * lin;
  const p = lerp3(pa, pb, k), l = lerp3(la, lb, k);
  if (far) { // whip: slide out of one set and straight into the next, without crossing the empty space between them
    const dir = Math.sign(lb[0] - la[0]), x = k < 0.5 ? la[0] + dir * 2 * WHIP * k : lb[0] - dir * 2 * WHIP * (1 - k);
    p[0] += x - l[0]; l[0] = x;
  }
  for (let j = 0; j < 3; j++) p[j] = l[j] + (p[j] - l[j]) * ZOOM;
  if (far) { const arc = Math.sin(Math.PI * k); p[1] += 1.2 * arc; p[2] += 3 * arc; }
  return { p, l };
};
const near = (t: number, x: number) => Math.abs(camAt(t).l[0] - x) < 10;

const Rig: React.FC<{ t: number }> = ({ t }) => {
  const { camera, gl, scene } = useThree();
  useMemo(() => {
    // studio light for reflections: built before the first frame is drawn, so every render tab matches
    const g = new THREE.PMREMGenerator(gl);
    Object.assign(scene, { environment: g.fromScene(new RoomEnvironment(), 0.04).texture, environmentIntensity: 0.36 });
  }, [gl, scene]);
  const { p, l } = camAt(t);
  // camera knocks on the big thumps
  const knock = [cues.sheetHits[23], 42.98, 45.22, 81.6].reduce((s, h) => s + (t >= h && t < h + 0.5 ? Math.exp(-(t - h) * 9) * Math.sin((t - h) * 60) : 0), 0);
  camera.position.set(p[0], p[1] + 0.07 * knock, p[2]);
  camera.up.set(0, 1, 0);
  camera.lookAt(l[0], l[1] + 0.05 * knock, l[2]);
  (camera as THREE.PerspectiveCamera).setViewOffset(1080, 1920, 0, LIFT, 1080, 1920);
  camera.updateMatrixWorld();
  const cx = l[0];
  const target = useMemo(() => new THREE.Object3D(), []);
  target.position.set(cx, 0, -0.5);
  target.updateMatrixWorld();
  return (
    <>
      <hemisphereLight args={["#ffffff", "#cfc4ab", 0.42]} />
      <primitive object={target} />
      <directionalLight position={[cx - 6.5, 15, 8.5]} target={target} intensity={2.2} color="#fff4e2" castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={7}>
        <orthographicCamera attach="shadow-camera" args={[-11, 11, 13, -11, 1, 46]} />
      </directionalLight>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, -0.31, 0]} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <shadowMaterial color="#3a3222" opacity={0.3} />
      </mesh>
    </>
  );
};

// ---------------------------------------------------------------- shots at the goal
const spot = (i: number): [number, number] => [(rnd(i + 2) - 0.5) * 4.0, 0.65 + rnd(i + 40) * 2.2];
const sheetHits: Hit[] = cues.sheetHits.map((t, i) => {
  const last = i === 23;
  const [x, y] = last ? [0.3, 1.7] : i === 0 ? [1.75, 2.5] : spot(i);
  return { t, x, y, a: last ? 1.5 : 0.8 };
});
/** a shot that thuds into the cloth and drops back on to the grass */
const Shot: React.FC<{ h: Hit; t: number; i: number; fly?: number; kick?: V3 }> = ({ h, t, i, fly = 0.5, kick }) => {
  const dt = t - h.t;
  if (dt < -fly || dt > 2.1) return null;
  const from: V3 = kick ?? [h.x * 0.4 + (rnd(i + 9) - 0.5) * 5, 0.6 + rnd(i + 5) * 1.6, 13];
  if (dt < 0) {
    const k = 1 + dt / fly;
    const p = lerp3(from, [h.x, h.y, 0.32], k);
    p[1] += 1.1 * Math.sin(Math.PI * k);
    return <Ball p={p} rot={[dt * -11, dt * 5, i]} />;
  }
  const z = dt < 0.24 ? mix(0.32, -0.25, Math.sin((dt / 0.24) * Math.PI)) : 0.32 + 2.3 * (1 - Math.exp(-(dt - 0.24) * 1.5));
  let y = h.y, v = 0, left = Math.max(0, dt - 0.1);
  while (left > 0) {
    const s = Math.min(left, 1 / 120);
    v -= 13 * s; y += v * s;
    if (y < 0.28) { y = 0.28; v = Math.abs(v) * 0.52; }
    left -= s;
  }
  return <Ball p={[h.x * (1 + dt * 0.12), y, z]} rot={[dt * 5, 0, i]} r={0.28 * (1 - prog(dt, 1.75, 2.1))} />;
};

const num = (g: CanvasRenderingContext2D, W: number, H: number, big: string, small: string, sub: string) => {
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillStyle = T.amberText; g.font = `800 ${H * 0.6}px ${MANROPE}`; g.fillText(big, W / 2, H * 0.6);
  g.fillStyle = T.ink; g.font = `800 ${H * 0.125}px ${MANROPE}`; g.fillText(small, W / 2, H * 0.765);
  if (sub) { g.fillStyle = T.muted; g.font = `700 ${H * 0.068}px ${INTER}`; g.fillText(sub, W / 2, H * 0.885); }
};

const GOAL_HIT = 45.2;
const ORDER = [7, 2, 11, 5, 14, 0, 9, 4, 12, 1, 8, 13, 3, 10, 6];
const REST: V3[] = Array.from({ length: 15 }, (_, i) => [-2.16 + (i * 4.32) / 14, 0.26, i % 2 ? -0.42 - 0.12 * rnd(i) : -1.12 + 0.1 * rnd(i)]);
const netHits: Hit[] = cues.concede.map((c, k) => ({ t: c - 0.28, x: REST[ORDER[k]][0], y: 0.9 + rnd(k + 70) * 1.5, a: 0.55 }));

const GoalSet: React.FC<{ t: number }> = ({ t }) => {
  const late = t > 84;
  const stop = t > 38 && t < 47;
  const shown = late ? 24 : Math.max(1, cues.sheetHits.filter((h) => t >= h).length);
  const sub = late || t > 5.8 ? "IN 34 MATCHES" : "";
  const print = usePrint(stop ? "stop" : `n${shown}${sub}`, GW - 0.16, GH - 0.1, (g, W, H) => {
    if (stop) {
      g.textAlign = "center"; g.fillStyle = T.ink; g.font = `800 ${H * 0.235}px ${MANROPE}`;
      g.fillText("STOPPING", W / 2, H * 0.48); g.fillText("GOALS", W / 2, H * 0.73);
    } else num(g, W, H, String(shown), shown === 1 ? "CLEAN SHEET" : "CLEAN SHEETS", sub);
  });
  const pull = t > 10.9 && t < 21 ? prog(t, 11.3, 12.5, (x) => x * x) : 0;
  const fall = stop && t > 44.0 ? t - 44.0 : -1;
  const extra: Hit[] = late ? [{ t: 85.5, x: -1.5, y: 1.2, a: 0.9 }, { t: 86.35, x: 0.9, y: 1.5, a: 1.2 }] : stop ? [{ t: 42.98, x: 0.2, y: 1.15, a: 1.5 }] : [];
  const nh = t < 30 ? netHits : [{ t: GOAL_HIT, x: 0.5, y: 2.1, a: 1.15 }];
  const up = prog(t, 7.35, 8.15), go = prog(t, 8.75, 9.75, (x) => x * x);
  const scored = () => {
    const dt = t - GOAL_HIT;
    if (dt < 0) {
      const q = prog(t, GOAL_HIT - 0.6, GOAL_HIT, (x) => x);
      const p = lerp3([1.6, 0.4, 12], [0.5, 2.1, -1.0], q);
      p[1] += 0.7 * Math.sin(Math.PI * q);
      return <Ball p={p} rot={[-dt * 15, 2, 0]} />;
    }
    return <Ball p={[0.5, dt < 0.12 ? 2.1 : Math.max(0.28, 2.1 - 7 * (dt - 0.12) ** 2), mix(-1.2, -0.75, Math.min(1, dt / 0.55))]} rot={[dt * 3, 2, 0]} />;
  };
  return (
    <group>
      <Pitch w={7.2} z0={-2.6} z1={6.4} />
      <Goal t={t} netHits={nh} />
      {pull < 1 ? <Cloth w={GW - 0.16} h={GH - 0.1} t={t} hits={t < 10 ? sheetHits : extra} map={print} p={[0, 0.03, 0.1 + 1.1 * Math.min(1, pull * 5)]} pull={pull} fall={fall} /> : null}
      {t < 7 ? sheetHits.map((h, i) => <Shot key={i} h={h} t={t} i={i} />) : null}
      {extra.map((h, i) => <Shot key={`e${i}`} h={h} t={t} i={i + 30} fly={stop ? 0.42 : 0.6} kick={stop ? [0, 0.28, 5.2] : undefined} />)}
      {/* the trophy arrives in front of the goal, then leaves without Hearts */}
      {t > 7.3 && t < 9.8 ? <Trophy p={[go * 7.5, 0.5 - 3 * (1 - up) + go * 0.9, 3.1]} s={1.75} ry={t * 1.6} rz={-go * 0.25} /> : null}
      {/* fifteen conceded: each ball bulges the net, then rests in its own spot so all 15 can be counted */}
      {t > 13 && t < 21 ? cues.concede.map((c, k) => {
        const r = REST[ORDER[k]], h = netHits[k], dt = t - c;
        if (dt < -0.75) return null;
        if (dt < -0.28) {
          const q = (dt + 0.75) / 0.47;
          const p = lerp3([(rnd(k) - 0.5) * 6, 0.6, 9], [h.x, h.y, -0.95], q);
          p[1] += 0.9 * Math.sin(Math.PI * q);
          return <Ball key={k} p={p} r={0.25} rot={[-dt * 14, 0, k]} />;
        }
        const q = Math.min(1, (dt + 0.28) / 0.42);
        const y = dt < 0.14 ? mix(h.y, r[1], q * q) : r[1] + 0.2 * Math.abs(Math.sin((dt - 0.14) * 9)) * Math.exp(-(dt - 0.14) * 5);
        return <Ball key={k} p={[r[0], y, mix(-1.15, r[2], OUT(q))]} r={0.25} rot={[k * 1.3, k * 2.1, k]} />;
      }) : null}
      {stop && t > GOAL_HIT - 0.6 ? scored() : null}
      {stop && t < 42.56 ? <Ball p={[0, 0.28, 5.2]} rot={[0.4, t * 0.5, 0.2]} /> : null}
    </group>
  );
};

// ---------------------------------------------------------------- both goals covered: 0-0
const FAR: Hit = { t: 35.1, x: 0.3, y: 1.3, a: 1.2 };
const NEAR: Hit = { t: 37.0, x: -0.2, y: 1.2, a: 1.2 };
const TZ = 5.2;
const twoBall = (t: number): V3 => {
  // one ball: centre -> far sheet -> back -> near sheet -> back to centre
  const c: V3 = [0, 0.3, 0];
  const seg = (a: number, b: number, p: V3, q: V3, lift: number): V3 | null => {
    if (t < a || t > b) return null;
    const k = (t - a) / (b - a), r = lerp3(p, q, k);
    r[1] += lift * Math.sin(Math.PI * k);
    return r;
  };
  return seg(34.5, FAR.t, c, [0.25, 1.1, -TZ + 0.4], 0.5) ?? seg(FAR.t, 35.9, [0.25, 1.1, -TZ + 0.4], [0.1, 0.3, -1.4], 0.1) ?? seg(35.9, 36.4, [0.1, 0.3, -1.4], c, 0)
    ?? seg(36.4, NEAR.t, c, [0.2, 1.0, TZ - 0.4], 0.5) ?? seg(NEAR.t, 37.8, [0.2, 1.0, TZ - 0.4], [0, 0.3, 1.5], 0.1)
    ?? (t > 37.8 ? lerp3([0, 0.3, 1.5], c, prog(t, 37.8, 38.6)) : c);
};
const TwoSet: React.FC<{ t: number }> = ({ t }) => (
  <group position={[X.two, 0, 0]}>
    <Pitch w={6.8} z0={-7.4} z1={7.4} two />
    {[[-TZ, 0, 0], [TZ, Math.PI, 1]].map(([z, ry, k]) => (
      <group key={k} position={[0, 0, z]} rotation={[0, ry, 0]} scale={0.82}>
        <Goal t={t} net={false} />
        <Cloth w={GW - 0.16} h={GH - 0.1} t={t} hits={[k ? NEAR : FAR]} p={[0, 0.03, 0.1]} />
      </group>
    ))}
    <Ball p={twoBall(t)} r={0.3} rot={[t * 3, t, 0]} />
  </group>
);

// ---------------------------------------------------------------- the season: 34 match tiles in the order played
const cell = (i: number): V3 => [((i % 6) - 2.5) * 1.02, 0, (Math.floor(i / 6) - 2.5) * 1.02];
const M = cues.matches;
const clean = M.map((m, i) => (m.ga === 0 ? i : -1)).filter((i) => i >= 0);
const nil = clean.filter((i) => M[i].gf === 0);
const blank = M.map((m, i) => (m.gf === 0 ? i : -1)).filter((i) => i >= 0);
const goalList = M.flatMap((m, i) => Array.from({ length: m.gf }, (_, k) => ({ i, k, of: m.gf })));
const OFF: Record<number, number[][]> = {
  1: [[0.06, 0.06]], 2: [[-0.19, 0.12], [0.22, 0.12]], 3: [[-0.19, 0.22], [0.19, 0.22], [0.17, -0.16]], 4: [[-0.18, 0.2], [0.18, 0.2], [0.18, -0.16], [-0.17, -0.15]],
};
const GridSet: React.FC<{ t: number }> = ({ t }) => {
  const act = t < 40 ? 1 : t < 56 ? 2 : t < 70 ? 3 : 4;
  return (
    <group position={[X.grid, 0, 0]}>
      {M.map((m, i) => {
        const p = cell(i), score = `${m.gf}–${m.ga}`;
        let from: Face = "stone", to: Face = "stone", flip = 1, y = 0, s = 1;
        const z = nil.indexOf(i);
        if (act === 1) {
          const d = dropY(t - (20.75 + i * 0.016), 6, 0.45);
          if (d === null) return null;
          y = d;
          const c = clean.indexOf(i);
          if (c >= 0) { to = "amber"; flip = prog(t, cues.flip24[c] - 0.2, cues.flip24[c] + 0.22, INOUT); }
          if (z >= 0 && t > cues.flip13[z] - 0.25) { from = "amber"; to = "teal"; flip = prog(t, cues.flip13[z] - 0.2, cues.flip13[z] + 0.25, INOUT); }
          if (z >= 0) y += 0.16 * prog(t, 31.1, 31.6);
          if (c < 0) y -= 0.1 * prog(t, 24.2, 25);
        } else if (act === 2) {
          from = to = "paper";
        } else if (act === 3) {
          from = to = "paper";
          const b = blank.indexOf(i);
          if (b >= 0) { to = m.ga === 0 ? "teal" : "coral"; flip = prog(t, cues.blank[b] - 0.18, cues.blank[b] + 0.22, INOUT); y += 0.22 * prog(t, 61.6, 62.0); }
        } else if (m.ga !== 0) {
          y = -0.1;
        } else if (m.gf === 0) {
          from = to = "teal";
          const k = prog(t, cues.sink[z], cues.sink[z] + 0.5, INOUT);
          s = 1 - 0.28 * k; y = -0.12 * k;
        } else {
          from = to = "amber"; y = 0.34 * prog(t, 91.0, 91.6);
        }
        return <Tile key={i} n={m.n} score={score} from={from} to={to} flip={flip} p={[p[0], y, p[2]]} s={s} />;
      })}
      {act === 2 || act === 3 ? goalList.map((g, j) => {
        const d = act === 3 ? 0 : dropY(t - cues.goals[j], 3.2, 0.34);
        if (d === null) return null;
        const c = cell(g.i), r = g.of > 2 ? 0.165 : 0.2, o = OFF[g.of][g.k];
        return <Ball key={j} p={[c[0] + o[0], 0.1 + r + d, c[2] + o[1]]} r={r} rot={[j, j * 2, 0]} />;
      }) : null}
    </group>
  );
};

// ---------------------------------------------------------------- goals per game: pillars from zero, PU units = 1 goal
export const PU = 4.2;
const PillarSet: React.FC<{ t: number }> = ({ t }) => {
  const a = prog(t, 51.9, 53.0), b = prog(t, 55.5, 56.75);
  const ha = Math.max(0.02, 0.74 * PU * a), hb = Math.max(0.02, 1.02 * PU * b);
  return (
    <group position={[X.pill, 0, 0]}>
      <Block p={[0, -0.16, 0]} size={[5.6, 0.3, 2.8]} color="#E9E3D5" r={0.1} />
      {a > 0 ? <><Block p={[-1.3, ha / 2, 0]} size={[1.5, ha, 1.5]} color={T.amber} r={0.07} /><Ball p={[-1.3, ha + 0.42, 0]} r={0.42} rot={[0.3, t * 0.7, 0.2]} /></> : null}
      {b > 0 ? <><Block p={[1.3, hb / 2, 0]} size={[1.5, hb, 1.5]} color="#5E7183" r={0.07} /><Ball p={[1.3, hb + 0.42, 0]} r={0.42} rot={[0.3, -t * 0.7, 0.2]} /></> : null}
    </group>
  );
};

// ---------------------------------------------------------------- the two clubs: block height = league points (U per point)
const U = 0.1;
const pile = (t: number, w: number[], d: number[]) => w.filter((c) => t >= c - 0.1).length * 3 * U + d.filter((c) => t >= c - 0.1).length * U;
const tower = (t: number, x: number, wins: number[], draws: number[], cw: string, cd: string) => {
  const side = Math.sign(x);
  const slab = (c: number, key: string, y: number, h: number, color: string, j: number) => {
    const k = prog(t, c - 0.24, c + 0.04); // slabs slide in from the outside, under the trophy or ball
    return k <= 0 ? null : <Block key={key} p={[x + side * 4.5 * (1 - k), y, 0]} size={[2.0, h, 1.5]} color={color} r={Math.min(0.05, h / 3)} rot={[0, (rnd(j + x) - 0.5) * 0.06, 0]} />;
  };
  return [
    ...wins.map((c, i) => slab(c, `w${i}`, (i + 0.5) * 3 * U, 3 * U - 0.022, cw, i)),
    ...draws.map((c, i) => slab(c, `d${i}`, wins.length * 3 * U + (i + 0.5) * U, U - 0.016, cd, i + 50)),
  ];
};
const TowerSet: React.FC<{ t: number }> = ({ t }) => {
  const XH = -1.5, XM = 1.5;
  const big = 1 - prog(t, 70.8, 72.0, INOUT); // trophy and ball start large, then shrink to ride the towers
  let ty = 0, by = 0; // the trophy rides up on Medeama's points, the ball on Hearts'
  for (let k = 0; k < 10; k++) { ty += pile(t - k * 0.02, cues.winM, cues.drawM) / 10; by += pile(t - k * 0.02, cues.winH, cues.drawH) / 10; }
  return (
    <group position={[X.tower, 0, 0]}>
      {[XH, XM].map((x) => <Block key={x} p={[x, -0.16, 0.3]} size={[2.75, 0.3, 3.0]} color="#E9E3D5" r={0.1} />)}
      {t > 64.9 ? <Trophy p={[XM, 0.265 * (1 + 0.9 * big) + ty + 8 * (1 - prog(t, 65.0, 65.9)), 0]} s={1 + 0.9 * big} ry={0.5 + t * 0.7} /> : null}
      <Ball p={[XH, 0.42 + 0.5 * big + by, 0]} r={0.42 + 0.5 * big} rot={[0.3, t * 0.6, 0.2]} />
      {[XH, XM].map((x) => cues.loss.map((c, i) => {
        const d = dropY(t - c, 4, 0.32);
        return d === null ? null : <Block key={`${x}${i}`} p={[x - 0.9 + i * 0.36, 0.15 + d, 1.35]} size={[0.3, 0.3, 0.3]} color={T.coral} r={0.05} />;
      }))}
      {tower(t, XH, cues.winH, cues.drawH, T.amber, "#EFD9A9")}
      {tower(t, XM, cues.winM, cues.drawM, T.teal, "#A9D8D5")}
    </group>
  );
};

// ---------------------------------------------------------------- outro: the clean sheet carries the signature
const ink = new THREE.MeshPhysicalMaterial({ color: T.ink, roughness: 0.3, clearcoat: 0.6 });
const Frame: React.FC<{ y: number; w: number }> = ({ y, w }) => (
  <group>
    <mesh position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]} material={ink} castShadow><capsuleGeometry args={[0.085, w, 8, 20]} /></mesh>
    {[-1, 1].map((s) => <mesh key={s} position={[(s * w) / 2, y / 2, 0]} material={ink} castShadow><capsuleGeometry args={[0.085, y, 8, 20]} /></mesh>)}
  </group>
);
const OutroSet: React.FC<{ t: number }> = ({ t }) => {
  const W = 4.9, H = 5.0;
  const print = usePrint("outro", W, H, (g, w, h) => {
    g.textAlign = "center"; g.fillStyle = T.muted; g.font = `700 ${h * 0.042}px ${INTER}`; g.fillText("UNPACKED BY", w / 2, h * 0.25);
    g.font = `800 ${h * 0.235}px ${MANROPE}`;
    const a = g.measureText("GilB").width, d = g.measureText(".").width;
    g.textAlign = "left"; g.fillStyle = T.ink; g.fillText("GilB", (w - a - d) / 2, h * 0.49);
    g.fillStyle = T.amber; g.fillText(".", (w + a - d) / 2, h * 0.49);
    g.textAlign = "center"; g.fillStyle = T.ink; g.font = `700 ${h * 0.066}px ${MANROPE}`; g.fillText("There’s more to the story.", w / 2, h * 0.68);
    g.fillStyle = T.amberText; g.font = `700 ${h * 0.044}px ${INTER}`; g.fillText("@Ghyl_B", w / 2, h * 0.82);
  });
  const bx = mix(5.5, 1.75, prog(t, 93.4, 95.6));
  return (
    <group position={[X.outro, 0, 0]}>
      <Frame y={5.35} w={5.5} />
      <Pitch w={7.2} z0={-2.4} z1={4.6} />
      <Cloth w={W} h={H} t={t} hits={[{ t: 93.45, x: 0, y: 0.8, a: 0.6 }]} map={print} p={[0, 0.3 + 8 * (1 - prog(t, 92.35, 93.5)), 0.36]} sway={0.8} fold={0.8} />
      <Ball p={[bx, 0.34, 1.6]} r={0.34} rot={[0.4, 0, -bx / 0.34]} />
    </group>
  );
};

export const World: React.FC<{ t: number }> = ({ t }) => (
  <>
    <Rig t={t} />
    {near(t, X.goal) ? <GoalSet t={t} /> : null}
    {near(t, X.two) && t > 31 && t < 40 ? <TwoSet t={t} /> : null}
    {near(t, X.grid) ? <GridSet t={t} /> : null}
    {near(t, X.pill) && t > 49 && t < 59 ? <PillarSet t={t} /> : null}
    {near(t, X.tower) && t > 61 && t < 86 ? <TowerSet t={t} /> : null}
    {near(t, X.outro) ? <OutroSet t={t} /> : null}
  </>
);

/** project a world point to the 1080 x 1920 frame, so labels can stick to 3D objects */
const pc = new THREE.PerspectiveCamera(32, 1080 / 1920, 0.1, 200);
export const project = (t: number, p: V3): [number, number] => {
  const c = camAt(t);
  pc.position.set(...c.p); pc.lookAt(...c.l); pc.updateMatrixWorld(); pc.updateProjectionMatrix();
  const v = new THREE.Vector3(...p).project(pc);
  return [(v.x * 0.5 + 0.5) * 1080, (-v.y * 0.5 + 0.5) * 1920 - LIFT];
};
