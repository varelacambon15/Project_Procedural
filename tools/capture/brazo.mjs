// Lámina del brazo en primera persona suelto (sin arma): reposo, agarre y puño, por dorso, palma y lados.
//   node tools/capture/brazo.mjs --url http://127.0.0.1:5199/ --out brazo.png [--lado R|L] [--zoom mano|brazo] [--malla]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const A = process.argv, opt = (n, d) => { const i = A.indexOf("--" + n); return i > 0 ? A[i + 1] : d; };
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
p.on("pageerror", (e) => console.log("error", e.message)); await p.route("**/__lamina", (r) => r.fulfill({ contentType: "text/html", body: "<body style='margin:0;background:#777'></body>" }));
await p.goto(opt("url", "http://127.0.0.1:5199/") + "__lamina");
await p.evaluate(async ({ lado, zoom, malla }) => {
  const T = await import("/@id/three"), M = await import("/src/game/arms.ts"); const t = await M.armV2Ready(), src = lado === "L" ? t.left : t.right;
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(1500, 1000); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; document.body.append(r.domElement); r.setScissorTest(true);
  const S = new T.Scene(); S.background = new T.Color(0x8a8f96); S.add(new T.HemisphereLight(0xffffff, 0x555a60, 1.6)); const l = new T.DirectionalLight(0xffffff, 2.6); l.position.set(1, 2, 0.6); S.add(l); const l2 = new T.DirectionalLight(0xbfd4ff, 0.9); l2.position.set(-2, -0.4, -1); S.add(l2); const l3 = new T.DirectionalLight(0xfff0e0, 1.3); l3.position.set(0.5, -2, 0.8); S.add(l3); S.add(src);
  src.traverse((o) => { if (o.isMesh) M.dressArm?.(o); }); await new Promise((q) => setTimeout(q, 1200));
  if (malla) src.traverse((o) => { if (o.isMesh) { const w = new T.SkinnedMesh(o.geometry, new T.MeshBasicMaterial({ color: 0, wireframe: true, transparent: true, opacity: 0.35 })); w.bind(o.skeleton, o.bindMatrix); o.parent.add(w); } });
  src.traverse((o) => { o.frustumCulled = false; }); const q0 = {}; src.traverse((o) => { if (o.isBone) q0[o.name] = o.quaternion.clone(); }); const s = lado === "L" ? -1 : 1, X = (a) => new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), a), Z = (a) => new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a);
  const poses = [[[0, 0, 0], [0, 0, 0], 0], [[0.7, 1.0, 0.6], [0.5, 0.5, 0.4], 0.25], [[1.45, 1.6, 1.0], [0.8, 0.9, 0.8], 0.0]], c = new T.Vector3(0, 0, zoom === "brazo" ? -0.45 : -0.645), R = zoom === "brazo" ? 0.95 : 0.52;
  const vis = [[0, 1, 0.15], [0, -1, 0.15], [-s, 0.15, 0.1], [s, 0.45, 0.75]], cam = new T.PerspectiveCamera(28, 375 / 333, 0.01, 5);
  poses.forEach(([d, th, w], i) => { for (const n in q0) src.getObjectByName(n).quaternion.copy(q0[n]); for (const f of ["index", "middle", "ring", "pinky"]) for (let k = 0; k < 3; k++) src.getObjectByName(`${f}_${k + 1}`).quaternion.multiply(X(d[k])); src.getObjectByName("thumb_1").quaternion.multiply(Z(th[0] * s)); for (let k = 1; k < 3; k++) src.getObjectByName(`thumb_${k + 1}`).quaternion.multiply(X(th[k])); src.getObjectByName("hand").quaternion.multiply(X(-w)); src.updateMatrixWorld(true);
    vis.forEach((v, j) => { cam.position.copy(c).addScaledVector(new T.Vector3(...v).normalize(), R); cam.up.set(0, Math.abs(v[1]) > 0.9 ? 0 : 1, Math.abs(v[1]) > 0.9 ? -1 : 0); cam.lookAt(c); const vp = [j * 375, (2 - i) * 333, 375, 333]; r.setViewport(...vp); r.setScissor(...vp); r.render(S, cam); }); });
}, { lado: opt("lado", "R"), zoom: opt("zoom", "mano"), malla: A.includes("--malla") });
await p.screenshot({ path: opt("out", "brazo.png") }); await b.close();
