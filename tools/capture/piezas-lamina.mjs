// Lámina de una pieza suelta (guardamanos, culata, cajón…) de cada modelo del manifest, para cazar mallas rotas o toscas.
//   node tools/capture/piezas-lamina.mjs --url http://127.0.0.1:5199/ --rol front --out f.png [--desde 0] [--n 60] [--ids a,b] [--vista tres|lado] [--cols 6] [--ancho 320]
import { createRequire } from "node:module"; import { readFileSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright"), A = process.argv, opt = (n, d) => { const i = A.indexOf("--" + n); return i > 0 ? A[i + 1] : d; }, rol = opt("rol", "front"), ids = opt("ids", "");
const out = (readFileSync("src/weapons/generator.ts", "utf8").match(/const PART_OUT[\s\S]*?\]\);/) ?? [""])[0], M = JSON.parse(readFileSync("assets/weapons/manifest.json", "utf8")).weapons.filter((e) => (rol === "todo" || e.parts?.some((p) => p.role === rol)) && !out.includes(`"${e.id}:${rol}"`) && (!ids || ids.split(",").includes(e.id))).slice(+opt("desde", 0)).slice(0, +opt("n", 60)).map((e) => ({ id: e.id, tipo: e.type, file: e.file, nodos: rol === "todo" ? null : e.parts.filter((p) => p.role === rol).map((p) => p.node) }));
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage(); p.on("pageerror", (e) => console.log("error", e.message));
await p.route("**/__piezas", (r) => r.fulfill({ contentType: "text/html", body: "<body></body>" })); await p.goto(opt("url", "http://127.0.0.1:5199/") + "__piezas");
const u = await p.evaluate(async ({ M, cols, CW, vista }) => {
  const T = await import("/@id/three"), { GLTFLoader } = await import("/@id/three/examples/jsm/loaders/GLTFLoader.js"), CH = Math.round(CW * 0.6), r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(CW, CH); r.outputColorSpace = T.SRGBColorSpace;
  const o = document.createElement("canvas"); o.width = CW * cols; o.height = CH * Math.ceil(M.length / cols); const g = o.getContext("2d"), mat = new T.MeshStandardMaterial({ color: 0x8b939c, roughness: 0.6, metalness: 0.1 });
  for (const [i, e] of M.entries()) {
    const G = (await new GLTFLoader().loadAsync("/weapons/" + e.file)).scene, sc = new T.Scene(); sc.background = new T.Color(0xd4d8dc); sc.add(new T.HemisphereLight(0xffffff, 0x70757c, 1.7)); const d = new T.DirectionalLight(0xffffff, 2.6); d.position.set(0.6, 1.4, 1.5); sc.add(d, G); G.updateMatrixWorld(true); const B = new T.Box3(); let tri = 0;
    G.traverse((q) => { if (!q.isMesh) return; let n = q, ok = !e.nodos; while (n && !ok) { ok = e.nodos.some((k) => n.name === k || n.name.startsWith(k + "_") || n.name.startsWith(k + ".") || n.userData.role === "x"); n = n.parent; } q.visible = ok; q.material = mat; if (ok) { B.expandByObject(q); tri += (q.geometry.index?.count ?? q.geometry.attributes.position.count) / 3; } });
    const c = B.getCenter(new T.Vector3()), z = B.getSize(new T.Vector3()), D = vista === "lado" ? [0, 0, 1] : [0.45, 0.45, 1], h = Math.max(z.x / 2 * CH / CW * 1.1, z.y / 2 + (vista === "lado" ? 0 : z.x * 0.1)) * 1.12, cam = new T.OrthographicCamera(-h * CW / CH, h * CW / CH, h, -h, -5, 5); cam.position.copy(c).add(new T.Vector3(...D)); cam.lookAt(c); r.render(sc, cam);
    g.drawImage(r.domElement, (i % cols) * CW, Math.floor(i / cols) * CH); g.fillStyle = "#111"; g.font = "11px monospace"; g.fillText(`${e.id} ${e.tipo} ${tri}`, (i % cols) * CW + 4, Math.floor(i / cols) * CH + 12);
  }
  return o.toDataURL("image/png");
}, { M, cols: +opt("cols", 6), CW: +opt("ancho", 320), vista: opt("vista", "tres") });
writeFileSync(opt("out", "piezas.png"), Buffer.from(u.split(",")[1], "base64")); await b.close(); console.log(M.length, "piezas");
