// Encargo 85: capturas del taller con los accesorios montados tomando el acabado del arma.
// Cuatro acabados (sand, arctic, olive, black) sobre el MISMO fusil con óptica + compensador + linterna,
// y el compensador ventilado 77b y el bípode plegable en arma sand. Dos resoluciones por escena.
// Uso: node tools/capture/acc_color85.mjs [carpeta]  (requiere dev server en el puerto 5199 y Playwright)
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = process.argv[2] ?? "docs/capturas/acc_color";
const URL_ = process.env.URL ?? "http://localhost:5199/";
const SIZES = [[960, 470], [1280, 720]];

// Acabados (los ids y colores de src/weapons/finish.ts FINISHES; RGB 0..1)
const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const FIN = {
  sand: { id: "sand", color: hex(0x857a66), secondary: hex(0x7a705e), metal: hex(0x3a3a38), accent: hex(0x222220) },
  arctic: { id: "arctic", color: hex(0x8e9296), secondary: hex(0x3a3d41), metal: hex(0x4a4e53), accent: hex(0x24262a) },
  olive: { id: "olive", color: hex(0x47493c), secondary: hex(0x2b2c28), metal: hex(0x2f3134), accent: hex(0x1a1b19) },
  black: { id: "black", color: hex(0x1d1e20), secondary: hex(0x26272a), metal: hex(0x2f3134), accent: hex(0x151617) },
};

// Escenas: tipo, semillas candidatas, accesorio de boca, óptica, bípode (ancla) y acabados a fotografiar
const SCENES = [
  { name: "fusil_optica", type: "rifle", optic: "acc:acog", muzzle: "acc:compensator", light: "pa-light-compact", finishes: ["sand", "arctic", "olive", "black"], seeds: [3, 13, 23, 33, 43, 53] },
  { name: "revolver_comp_vent", type: "revolver", muzzle: "acc:comp-vent", finishes: ["sand"], seeds: [7, 3, 17, 27, 44] },
  { name: "francotirador_bipode", type: "sniper", optic: "acc:scope6", device: "acc:bipod-fold", finishes: ["sand"], seeds: [11, 5, 29, 41, 59] },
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
  // Se busca UNA vez el arma; luego un acabado por evaluate (si los cuatro se aplicaran en un solo evaluate,
  // el banco se quedaría mostrando el último y las cuatro capturas saldrían iguales)
  const found = await p.evaluate(([type, acc, optic, device, light, seeds]) => {
    const g = window.__game;
    for (const seed of seeds) {
      const w = g.gen.generate(seed, type);
      if (acc && !g.gen.muzzleOptions(w).includes(acc)) continue;
      if (acc) w.muzzle = acc;
      if (optic) w.optic = optic;
      if (device) {
        if (!w.tweaks.device?.at) continue; // bípode: necesita el ancla bajo el cañón que dejó el generador
        w.tweaks.device = { id: device, at: w.tweaks.device.at };
      }
      if (light) w.tweaks.light = { id: light, at: w.tweaks.light?.at ?? [0.22, -0.028], side: type !== "pistol" && type !== "revolver" };
      return w;
    }
    return null;
  }, [sc.type, sc.muzzle, sc.optic, sc.device, sc.light, sc.seeds]);
  if (!found) { console.error(`${sc.name}: ninguna semilla válida`); continue; }
  for (const fid of sc.finishes) {
    await p.evaluate(([found, paint, optic, device, light]) => {
      const g = window.__game;
      const spec = structuredClone(found);
      spec.paint = { ...paint };
      g.gen.refresh(spec);
      g.apply({
        version: 3, savedAt: "", name: "85", playSeconds: 0, credits: 5000,
        weapons: [{ spec, ammo: spec.stats.cargador, area: "equip", index: 0 }], active: 0,
        bank: [
          ...(optic ? [{ uid: 6001, kind: "optic", id: optic, rarity: spec.rarity.id }] : []),
          ...(device ? [{ uid: 6002, kind: "device", id: device, rarity: spec.rarity.id }] : []),
          ...(light ? [{ uid: 6003, kind: "light", id: light, rarity: spec.rarity.id }] : []),
        ],
        shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
      });
      g.openScreen("workbench");
    }, [found, FIN[fid], sc.optic, sc.device, sc.light]);
    await p.waitForTimeout(5000); // (montaje 3D del arma y de los accesorios: GLB + oclusión)
    // Visor quieto y encuadrado: giro fijo con el lado iluminado hacia la cámara (el autoSpin aleatorio
    // pescaba el arma a contraluz y las capturas salían negras)
    await p.evaluate(() => {
      const v = window.__game.bench.view;
      v.autoSpin = false; v.yaw = -0.55; v.pitch = 0.14; v.zoom = 1.35; v.resetYaw = false;
    });
    for (const [w, h] of SIZES) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(800);
      await p.screenshot({ path: `${OUT}/${sc.name}_${fid}_${w}x${h}.png` });
      console.log(`${sc.name} ${fid} @ ${w}x${h}: ${found.name} (seed ${found.seed ?? "?"})`);
    }
  }
}
if (errs.length) console.log("ERRORES DE PÁGINA:\n" + errs.slice(0, 6).join("\n"));
await b.close();
