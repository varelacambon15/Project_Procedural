// Encargo 77b: capturas del taller con las piezas 77a montadas — revólver con compensador ventilado,
// escopeta con choke cerrado y francotirador con bípode plegable. Dos resoluciones por escena.
// Uso: node tools/capture/accesorios77.mjs [carpeta]  (requiere dev server en el puerto 5199 y Playwright)
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = process.argv[2] ?? "docs/capturas/accesorios77";
const URL_ = process.env.URL ?? "http://localhost:5199/";
const SIZES = [[960, 470], [1280, 720]];

// Escenas: tipo, accesorio 77b, ranura y semillas candidatas (la primera que dé un arma con zona libre)
const SCENES = [
  { name: "revolver_compensador", type: "revolver", acc: "acc:comp-vent", kind: "muzzle", seeds: [7, 3, 17, 27, 44] },
  { name: "escopeta_choke", type: "shotgun", acc: "acc:choke-full", kind: "muzzle", seeds: [3, 13, 23, 33, 51] },
  { name: "francotirador_bipode", type: "sniper", acc: "acc:bipod-fold", kind: "device", seeds: [11, 5, 29, 41, 59] },
];

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await p.goto(URL_);
await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(() => { const g = window.__game; g.setLang("es"); g.newGame(); g.start.close(); });
await mkdir(OUT, { recursive: true });

for (const sc of SCENES) {
  const ok = await p.evaluate(([type, acc, kind, seeds]) => {
    const g = window.__game;
    for (const seed of seeds) {
      const w = g.gen.generate(seed, type);
      if (kind === "muzzle") {
        if (!g.gen.muzzleOptions(w).includes(acc)) continue;
        w.muzzle = acc;
      } else {
        // Bípode: armas con ancla bajo el cañón (la que dejó el generador); si no hay, no es candidata
        if (!w.tweaks.device?.at) continue;
        w.tweaks.device = { id: acc, at: w.tweaks.device.at };
      }
      g.gen.refresh(w);
      g.apply({
        version: 3, savedAt: "", name: "77b", playSeconds: 0, credits: 5000,
        weapons: [{ spec: w, ammo: w.stats.cargador, area: "equip", index: 0 }], active: 0,
        bank: [{ uid: 5001, kind, id: acc, rarity: w.rarity.id }],
        shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
      });
      g.openScreen("workbench");
      return { name: w.name, seed };
    }
    return null;
  }, [sc.type, sc.acc, sc.kind, sc.seeds]);
  if (!ok) { console.error(`${sc.name}: ninguna semilla válida`); continue; }
  await p.waitForTimeout(5000); // (montaje 3D del arma y del accesorio: GLB + oclusión)
  for (const [w, h] of SIZES) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${OUT}/${sc.name}_${w}x${h}.png` });
    console.log(`${sc.name} @ ${w}x${h}: ${ok.name} (seed ${ok.seed})`);
  }
}
if (errs.length) console.log("ERRORES DE PÁGINA:\n" + errs.slice(0, 6).join("\n"));
await b.close();
