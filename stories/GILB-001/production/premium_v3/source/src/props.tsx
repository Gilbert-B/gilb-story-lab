import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { MANROPE, T, mix, rnd } from "./theme";

type V3 = [number, number, number];

// ---------------------------------------------------------------- football
// Exact truncated icosahedron: for a direction d the face is argmax(d.n / h) over its 12 pentagon and 20 hexagon planes.
const ballMaps = (() => {
  let cache: { map: THREE.Texture; bump: THREE.Texture } | null = null;
  return () => {
    if (cache) return cache;
    const p = (1 + Math.sqrt(5)) / 2;
    const ico: V3[] = [];
    for (const a of [-1, 1]) for (const b of [-p, p]) ico.push([0, a, b], [a, b, 0], [b, 0, a]);
    const dod: V3[] = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) dod.push([a, b, c]);
    for (const a of [-1 / p, 1 / p]) for (const b of [-p, p]) dod.push([0, b, a], [b, a, 0], [a, 0, b]);
    const unit = (v: V3) => { const l = Math.hypot(...v); return v.map((x) => x / l) as V3; };
    const faces = [...ico.map((v) => ({ n: unit(v), h: 2.32744, pent: true })), ...dod.map((v) => ({ n: unit(v), h: 2.26728, pent: false }))];
    const w = 1024, h = 512;
    const mk = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
    const c1 = mk(), c2 = mk();
    const g1 = c1.getContext("2d")!, g2 = c2.getContext("2d")!;
    const i1 = g1.createImageData(w, h), i2 = g2.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const th = (y + 0.5) / h * Math.PI, ph = (x + 0.5) / w * 2 * Math.PI;
      const d: V3 = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)];
      let a = -9, b = -9, pent = false;
      for (const f of faces) { const v = (d[0] * f.n[0] + d[1] * f.n[1] + d[2] * f.n[2]) / f.h; if (v > a) { b = a; a = v; pent = f.pent; } else if (v > b) b = v; }
      const seam = Math.min(1, (a - b) / 0.0065);
      const k = (y * w + x) * 4;
      const base = pent ? [22, 34, 50] : [252, 251, 247];
      for (let q = 0; q < 3; q++) { i1.data[k + q] = base[q] * (pent ? 1 : 0.55 + 0.45 * seam); i2.data[k + q] = 255 * Math.sqrt(seam); }
      i1.data[k + 3] = i2.data[k + 3] = 255;
    }
    g1.putImageData(i1, 0, 0); g2.putImageData(i2, 0, 0);
    const map = new THREE.CanvasTexture(c1); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const bump = new THREE.CanvasTexture(c2);
    cache = { map, bump };
    return cache;
  };
})();
const ballGeo = new THREE.SphereGeometry(1, 48, 32);
let ballMat: THREE.MeshPhysicalMaterial | null = null;
export const Ball: React.FC<{ p: V3; r?: number; rot?: V3 }> = ({ p, r = 0.28, rot = [0, 0, 0] }) => {
  if (!ballMat) { const m = ballMaps(); ballMat = new THREE.MeshPhysicalMaterial({ map: m.map, bumpMap: m.bump, bumpScale: 1.2, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.3 }); }
  if (r <= 0.001) return null;
  return <mesh geometry={ballGeo} material={ballMat} position={p} rotation={rot} scale={r} castShadow receiveShadow />;
};

// ---------------------------------------------------------------- cloth (clean sheet and goal net)
export type Hit = { t: number; x: number; y: number; a?: number };
const NX = 72, NY = 48;
export const Cloth: React.FC<{
  w: number; h: number; t: number; hits: Hit[]; map?: THREE.Texture | null; net?: boolean; slope?: number;
  fold?: number; fall?: number; pull?: number; p?: V3; ry?: number; sway?: number;
}> = ({ w, h, t, hits, map = null, net, slope = 0, fold = 1, fall = -1, pull = 0, p = [0, 0, 0], ry = 0, sway = 1 }) => {
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(w, h, NX, NY); g.translate(0, h / 2, 0); g.userData.base = g.attributes.position.array.slice(); return g; }, [w, h]);
  const base = geo.userData.base as Float32Array;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3], y = base[i * 3 + 1];
    const free = Math.pow(Math.max(0, 1 - y / h), 0.6); // pinned at the crossbar
    let z = net ? 0 : fold * (0.11 * Math.sin(x * 3.1 + 0.5 * Math.sin(y * 1.1)) + 0.055 * Math.sin(x * 7.3 + y * 0.7 + 1)) * (0.35 + 0.65 * free);
    z += sway * free * 0.07 * Math.sin(t * 1.7 + x * 1.3 + y * 0.8) * (net ? 0.25 : 1);
    for (const q of hits) {
      const dt = t - q.t;
      if (dt < -0.02 || dt > 1.5) continue;
      const r = Math.hypot(x - q.x, y - q.y);
      const A = (q.a ?? 1) * (0.35 + 0.65 * Math.min(1, (h - y) / (h * 0.35)));
      const push = Math.max(0, Math.sin(Math.min(1, (dt + 0.02) / 0.24) * Math.PI)) * Math.exp(-(r * r) / 0.55);
      const ring = 0.2 * Math.cos(r * 5 - dt * 17) * Math.exp(-dt * 4.2) * Math.exp(-Math.max(0, r - dt * 6) * 1.6) * Math.min(1, dt / 0.1);
      z -= A * (0.75 * push + Math.max(-0.2, ring));
    }
    z -= slope * (1 - y / h);
    let X = x, Y = y;
    if (pull > 0) { Y += pull * pull * 9 * (1 + 0.25 * Math.sin(x * 2)); z += pull * 1.2 * Math.sin(x * 2.4 + y * 1.5 + pull * 5); X *= 1 - 0.35 * pull; }
    if (fall >= 0) {
      const lag = 0.07 * (0.5 + 0.5 * Math.sin(x * 2.2));
      const dy = 7.5 * Math.max(0, fall - lag) ** 2;
      const floor = 0.05 + 0.17 * Math.abs(Math.sin(x * 4.1 + y * 5)) * (0.5 + 0.5 * Math.sin(x * 1.7 + 1));
      const landed = Math.min(1, Math.max(0, (dy - y) / 0.6 + 0.2));
      z += (0.25 + y * 0.28) * Math.min(1, fall * 1.6) + 0.1 * landed * Math.sin(x * 6 + y * 4);
      Y = Math.max(floor, y - dy);
    }
    pos.setXYZ(i, X, Y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return (
    <mesh geometry={geo} position={p} rotation={[0, ry, 0]} castShadow={!net} receiveShadow={!net}>
      {net ? <meshBasicMaterial map={netTex()} transparent side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
        : <meshPhysicalMaterial key={map ? map.uuid : "plain"} map={map} color="#f7f4ee" roughness={0.92} side={THREE.DoubleSide} sheen={0.25} sheenRoughness={0.6} />}
    </mesh>
  );
};
let _net: THREE.Texture | null = null;
const netTex = () => {
  if (_net) return _net;
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
  g.strokeStyle = "rgba(70,86,102,0.85)"; g.lineWidth = 9; g.strokeRect(0, 0, 128, 128);
  _net = new THREE.CanvasTexture(c); _net.wrapS = _net.wrapT = THREE.RepeatWrapping; _net.repeat.set(26, 17); _net.anisotropy = 16; _net.colorSpace = THREE.SRGBColorSpace;
  return _net;
};
const sideTex = () => { const t = netTex().clone(); t.repeat.set(8, 17); return t; };

/** Printed artwork for the sheet */
export const usePrint = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void) =>
  useMemo(() => {
    const c = document.createElement("canvas"); c.width = 1560; c.height = Math.round(1560 * h / w);
    const g = c.getContext("2d")!; g.fillStyle = "#FFFDF8"; g.fillRect(0, 0, c.width, c.height);
    draw(g, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

// ---------------------------------------------------------------- goal
export const GW = 5.2, GH = 3.4, GD = 1.7;
const postMat = new THREE.MeshPhysicalMaterial({ color: T.ink, roughness: 0.3, clearcoat: 0.6 });
const Bar: React.FC<{ a: V3; b: V3; r?: number }> = ({ a, b, r = 0.085 }) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return <mesh position={A.clone().add(B).multiplyScalar(0.5)} quaternion={q} material={postMat} castShadow><capsuleGeometry args={[r, A.distanceTo(B), 8, 20]} /></mesh>;
};
export const Goal: React.FC<{ t: number; netHits?: Hit[]; net?: boolean }> = ({ t, netHits = [], net = true }) => {
  const side = useMemo(sideTex, []);
  const sg = useMemo(() => { const s = new THREE.BufferGeometry(); s.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, GH, 0, 0, GH, -0.7, 0, 0, -GD], 3)); s.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0.41, 1, 1, 0], 2)); s.setIndex([0, 1, 2, 0, 2, 3]); return s; }, []);
  return (
    <group>
      <Bar a={[-GW / 2, 0, 0]} b={[-GW / 2, GH, 0]} /><Bar a={[GW / 2, 0, 0]} b={[GW / 2, GH, 0]} /><Bar a={[-GW / 2, GH, 0]} b={[GW / 2, GH, 0]} />
      {[-1, 1].map((s) => <group key={s} position={[s * GW / 2, 0, 0]}>
        <Bar a={[0, GH, 0]} b={[0, GH, -0.7]} r={0.035} /><Bar a={[0, GH, -0.7]} b={[0, 0, -GD]} r={0.035} /><Bar a={[0, 0, 0]} b={[0, 0, -GD]} r={0.035} />
        {net ? <mesh geometry={sg}><meshBasicMaterial map={side} transparent side={THREE.DoubleSide} depthWrite={false} /></mesh> : null}
      </group>)}
      <Bar a={[-GW / 2, 0, -GD]} b={[GW / 2, 0, -GD]} r={0.035} />
      {net ? <Cloth net w={GW} h={GH} t={t} hits={netHits} slope={GD - 0.7} p={[0, 0, -0.7]} /> : null}
    </group>
  );
};

// ---------------------------------------------------------------- pitch slab
export const Pitch: React.FC<{ w: number; z0: number; z1: number; two?: boolean }> = ({ w, z0, z1, two }) => {
  const d = z1 - z0;
  const tex = useMemo(() => {
    const px = 150, c = document.createElement("canvas"); c.width = w * px; c.height = d * px; const g = c.getContext("2d")!;
    const n = Math.round(d / 1.15);
    for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? T.grass : T.grass2; g.fillRect(0, (i * c.height) / n, c.width, c.height / n + 1); }
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,255,255" : "0,30,20"},${0.03 + 0.05 * rnd(i + 0.3)})`; g.fillRect(rnd(i * 1.7) * c.width, rnd(i * 2.3) * c.height, 2, 7); }
    g.strokeStyle = "rgba(250,248,240,0.95)"; g.lineWidth = 11;
    const X = (x: number) => (x + w / 2) * px, Y = (z: number) => (z - z0) * px;
    const line = (a: number, b: number, e: number, f: number) => { g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(e), Y(f)); g.stroke(); };
    if (two) {
      const a = z0 + 1.9, b = z1 - 1.9; g.strokeRect(X(-w / 2 + 0.3), Y(a), (w - 0.6) * px, (b - a) * px);
      line(-w / 2 + 0.3, (a + b) / 2, w / 2 - 0.3, (a + b) / 2); g.beginPath(); g.arc(X(0), Y((a + b) / 2), 1.25 * px, 0, 7); g.stroke();
    } else { line(-w / 2, 0, w / 2, 0); g.strokeRect(X(-w / 2 + 0.35), Y(0), (w - 0.7) * px, 3.6 * px); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
  }, [w, d, z0, z1, two]);
  return (
    <group position={[0, 0, (z0 + z1) / 2]}>
      <mesh position={[0, -0.16, 0]} castShadow receiveShadow geometry={useMemo(() => new RoundedBoxGeometry(w + 0.1, 0.3, d + 0.1, 4, 0.12), [w, d])}><meshStandardMaterial color="#235F4E" roughness={0.9} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={tex} roughness={0.95} /></mesh>
    </group>
  );
};

// ---------------------------------------------------------------- trophy (generic, original shape)
const gold = new THREE.MeshPhysicalMaterial({ color: "#FFD27A", metalness: 1, roughness: 0.27, clearcoat: 0.5, envMapIntensity: 2.4 });
const cup = new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.36, 0.05], [0.3, 0.1], [0.12, 0.2], [0.075, 0.34], [0.1, 0.44], [0.075, 0.52], [0.16, 0.62], [0.36, 0.78], [0.47, 1.02], [0.5, 1.32], [0.54, 1.4], [0.5, 1.4], [0.45, 1.3], [0.4, 1.0], [0.1, 0.72], [0, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)), 72);
const ear = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.47, 1.26], [0.72, 1.3], [0.8, 1.08], [0.62, 0.86], [0.35, 0.8]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 40, 0.038, 12);
export const Trophy: React.FC<{ p: V3; s?: number; ry?: number; rz?: number }> = ({ p, s = 1, ry = 0, rz = 0 }) => (
  <group position={p} scale={s} rotation={[0, ry, rz]}>
    <mesh geometry={cup} material={gold} castShadow /><mesh geometry={ear} material={gold} castShadow /><mesh geometry={ear} material={gold} rotation={[0, Math.PI, 0]} castShadow />
    <mesh position={[0, -0.13, 0]} castShadow receiveShadow material={postMat}><cylinderGeometry args={[0.38, 0.44, 0.27, 48]} /></mesh>
  </group>
);

// ---------------------------------------------------------------- match tiles
export type Face = "stone" | "amber" | "teal" | "paper" | "coral";
const FILL: Record<Face, string> = { stone: "#D6CFC0", amber: T.amber, teal: T.teal, paper: "#FAF6EC", coral: T.coral };
const TXT: Record<Face, string> = { stone: "#8B8676", amber: T.ink, teal: T.ink, paper: "#A49E8F", coral: "#FFFFFF" };
const tileGeo = new RoundedBoxGeometry(0.92, 0.2, 0.92, 5, 0.07);
const faceCache = new Map<string, THREE.Texture>();
const faceTex = (n: number, f: Face, score: string) => {
  const k = `${n}${f}${score}`; const hit = faceCache.get(k); if (hit) return hit;
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!;
  g.fillStyle = FILL[f]; g.fillRect(0, 0, 256, 256); g.fillStyle = TXT[f];
  const showScore = f === "teal" || f === "coral";
  g.textBaseline = "middle";
  if (showScore) { g.font = `800 92px ${MANROPE}`; g.textAlign = "center"; g.fillText(score, 128, 146); g.font = `700 40px ${MANROPE}`; g.textAlign = "left"; g.globalAlpha = 0.75; g.fillText(String(n), 24, 42); }
  else if (f === "paper") { g.font = `700 40px ${MANROPE}`; g.textAlign = "left"; g.fillText(String(n), 22, 40); }
  else { g.font = `800 104px ${MANROPE}`; g.textAlign = "center"; g.fillText(String(n), 128, 138); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; faceCache.set(k, t); return t;
};
export const Tile: React.FC<{ n: number; score: string; from: Face; to: Face; flip: number; p: V3; s?: number }> = ({ n, score, from, to, flip, p, s = 1 }) => {
  if (s <= 0.001) return null;
  const f = flip < 0.5 ? from : to;
  const a = flip <= 0 || flip >= 1 ? 0 : flip < 0.5 ? flip * Math.PI : (flip - 1) * Math.PI;
  return (
    <group position={[p[0], p[1] + 0.75 * Math.sin(Math.PI * Math.min(1, Math.max(0, flip))), p[2]]} rotation={[a, 0, 0]} scale={s}>
      <mesh geometry={tileGeo} castShadow receiveShadow><meshPhysicalMaterial color={FILL[f]} roughness={0.5} clearcoat={0.25} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1015, 0]} receiveShadow><planeGeometry args={[0.78, 0.78]} /><meshPhysicalMaterial map={faceTex(n, f, score)} roughness={0.5} clearcoat={0.25} /></mesh>
    </group>
  );
};

// ---------------------------------------------------------------- blocks and pillars
export const Block: React.FC<{ p: V3; size: V3; color: string; r?: number; rot?: V3 }> = ({ p, size, color, r = 0.04, rot }) => {
  const g = useMemo(() => new RoundedBoxGeometry(size[0], size[1], size[2], 4, Math.min(r, size[1] / 2.1)), [size[0], size[1], size[2], r]);
  return <mesh geometry={g} position={p} rotation={rot} castShadow receiveShadow><meshPhysicalMaterial color={color} roughness={0.42} clearcoat={0.35} /></mesh>;
};
/** drop with a small settle bounce: height above rest, for seconds since landing (negative = still falling) */
export const dropY = (dt: number, from = 5, dur = 0.38) => dt < -dur ? null : dt < 0 ? from * (1 - ((dt + dur) / dur) ** 2) : 0.16 * Math.abs(Math.sin(dt * 13)) * Math.exp(-dt * 9);
export const lerp3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
