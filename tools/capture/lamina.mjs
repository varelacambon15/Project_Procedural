// Lámina de armas montadas (generador y ensamblador del juego), de lado y grandes, para revisar el encaje de las piezas.
//   node tools/capture/lamina.mjs --url http://127.0.0.1:5199/ --armas rifle:2,smg:3 --out l.png [--vista lado|izq|arriba|tres] [--roles] [--cols 3] [--ancho 640]
import { createRequire } from "node:module"; import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright"), A = process.argv, opt = (n, d) => { const i = A.indexOf("--" + n); return i > 0 ? A[i + 1] : d; };
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage();
p.on("pageerror", (e) => console.log("error", e.message)); await p.route("**/__lamina", (r) => r.fulfill({ contentType: "text/html", body: "<body></body>" })); await p.goto(opt("url", "http://127.0.0.1:5199/") + "__lamina");
const u = await p.evaluate(async ({ armas, vista, roles, cols, CW }) => {
  const T = await import("/@id/three"), { WeaponGenerator } = await import("/src/weapons/generator.ts"), { WeaponAssembler } = await import("/src/weapons/assembler.ts"), man = await (await fetch("/weapons/manifest.json")).json(), G = new WeaponGenerator(man), as = new WeaponAssembler(G, "/weapons/");
  const CH = Math.round(CW * 0.5), r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(CW, CH); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const out = document.createElement("canvas"); out.width = CW * cols; out.height = CH * Math.ceil(armas.length / cols); const g = out.getContext("2d"), TINTE = { receiver: 0x9aa0a8, stock: 0xd9a066, front: 0x6fb3d9, grip: 0x8fd07a, magazine: 0xd96f8c, scope: 0xc58fe0, muzzle: 0xe0d060 };
  for (const [i, a] of armas.entries()) {
    const [tipo, s] = a.split(":"), spec = G.generate(+s, tipo), w = await as.assemble(spec), sc = new T.Scene(); sc.background = new T.Color(0xb9bec4); sc.add(new T.HemisphereLight(0xffffff, 0x8a8f98, 2.4)); const d = new T.DirectionalLight(0xffffff, 3); d.position.set(0.6, 1.4, vista === "izq" ? -2 : 2); sc.add(d); sc.add(w.group);
    if (roles) for (const q of w.parts) q.object.traverse((o) => { if (o.isMesh) o.material = new T.MeshStandardMaterial({ color: TINTE[q.role] ?? 0x777777, roughness: 0.7 }); });
    const B = new T.Box3().setFromObject(w.group), c = B.getCenter(new T.Vector3()), z = B.getSize(new T.Vector3()), dir = { lado: [0, 0, 1], izq: [0, 0, -1], arriba: [0, 1, 0.001], tres: [-0.5, 0.45, 1] }[vista], h = Math.max(z.x / 2 * CH / CW, (vista === "arriba" ? z.z : z.y) / 2) * 1.08, cam = new T.OrthographicCamera(-h * CW / CH, h * CW / CH, h, -h, -5, 5); cam.position.copy(c).add(new T.Vector3(...dir)); cam.lookAt(c);
    r.render(sc, cam); g.drawImage(r.domElement, (i % cols) * CW, Math.floor(i / cols) * CH); g.fillStyle = "#111"; g.font = "13px monospace"; const from = ["receiver", "stock", "front", "grip"].map((k) => spec.parts?.find((q) => q.role === k)?.from ?? "-"); g.fillText(`${a} ${spec.name} · ${from.map((f, k) => (k && f === from[0] ? "=" : f)).join(" / ")}`, (i % cols) * CW + 6, Math.floor(i / cols) * CH + 15);
  }
  return out.toDataURL("image/png");
}, { armas: opt("armas", "rifle:1").split(","), vista: opt("vista", "lado"), roles: A.includes("--roles"), cols: +opt("cols", 3), CW: +opt("ancho", 640) });
writeFileSync(opt("out", "lamina.png"), Buffer.from(u.split(",")[1], "base64")); await b.close();
