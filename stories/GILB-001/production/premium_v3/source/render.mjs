// full silent picture render; audio is muxed afterwards.  node render.mjs out/picture.mp4
import { bundle } from "@remotion/bundler"; import { renderMedia, selectComposition } from "@remotion/renderer";
const t0 = Date.now(); const serveUrl = await bundle({ entryPoint: process.cwd() + "/src/index.ts", rspack: true });
const o = { chromiumOptions: { gl: "angle" } }; const composition = await selectComposition({ serveUrl, id: "HeartsPremium", ...o });
let last = 0;
await renderMedia({ composition, serveUrl, codec: "h264", crf: 16, x264Preset: "medium", pixelFormat: "yuv420p", colorSpace: "bt709", imageFormat: "jpeg", jpegQuality: 96, muted: true, concurrency: 4, outputLocation: process.argv[2], timeoutInMilliseconds: 120000, ...o,
  onProgress: ({ progress }) => { if (progress - last >= 0.1) { last = progress; console.log((progress * 100).toFixed(0) + "%", ((Date.now() - t0) / 1000).toFixed(0) + "s"); } } });
console.log("done", (Date.now() - t0) / 1000); process.exit(0);
