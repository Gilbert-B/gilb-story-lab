// fast stills: one bundle, one browser, several tabs.  node shots.mjs <cols> <scale> t1 t2 ...
import { bundle } from "@remotion/bundler"; import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import fs from "fs"; import { execFileSync } from "child_process";
const [cols, scale, ...ts] = process.argv.slice(2).map(Number);
const t0 = Date.now(); const serveUrl = await bundle({ entryPoint: process.cwd() + "/src/index.ts", rspack: true });
const o = { chromiumOptions: { gl: "angle" } }; const puppeteerInstance = await openBrowser("chrome", o);
const composition = await selectComposition({ serveUrl, id: "HeartsPremium", puppeteerInstance, ...o });
fs.rmSync("out/s", { recursive: true, force: true }); fs.mkdirSync("out/s", { recursive: true });
let i = 0; const go = async () => { while (i < ts.length) { const k = i++; await renderStill({ composition, serveUrl, output: `out/s/x${String(k).padStart(3, "0")}.jpg`, imageFormat: "jpeg", jpegQuality: 92, frame: Math.round(ts[k] * 30), scale, puppeteerInstance, timeoutInMilliseconds: 90000, ...o }); } };
await Promise.all([go(), go(), go()]); await puppeteerInstance.close({ silent: true });
execFileSync("ffmpeg", ["-y", "-v", "error", "-i", "out/s/x%03d.jpg", "-vf", `scale=400:-1,tile=${cols}x${Math.ceil(ts.length / cols)}:padding=8:color=gray`, "-frames:v", "1", "out/sheet.png"]);
console.log("done", (Date.now() - t0) / 1000, "s"); process.exit(0);
