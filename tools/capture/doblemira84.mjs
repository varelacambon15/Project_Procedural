// Encargo 84: capturas de la doble mira. El francotirador de la queja (HW-33X, semilla 11, bípode) antes de la regla
// (con la óptica 6x montada encima del visor fundido del modelo) y después (solo la mira de serie), más tres armas
// más con mira de serie y óptica montada donde solo se ve una mira. Dos resoluciones por escena.
// Uso: node tools/capture/doblemira84.mjs [carpeta]  (requiere dev server en 5199 y Playwright: NODE_PATH=…)
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = process.argv[2] ?? "docs/capturas/doble_mira";
const URL_ = process.env.URL ?? "http://localhost:5199/";
const SIZES = [[960, 470], [1280, 720]];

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

// Cuántas miras se ven en un arma ensamblada (piezas de rol scope con mallas visibles; la mira fundida del cuerpo
// no es pieza: se cuenta aparte con la lista BAKED_SCOPE del generador).
const CUENTA = async (spec) => p.evaluate(async (w) => {
  const g = window.__game;
  const { WeaponAssembler } = await import("/src/weapons/assembler.ts");
  const { BAKED_SCOPE } = await import("/src/weapons/generator.ts");
  const asm = new WeaponAssembler(g.gen, "./weapons/");
  const built = await asm.assemble(w);
  const vistas = [];
  for (const part of built.parts) {
    if (part.role !== "scope" || part.object.visible === false) continue;
    if (part.from.pack === "proc" && (part.from.id === "rail" || part.from.id === "riser")) continue; // soportes, no miras
    let n = 0;
    part.object.traverse((o) => { if (o.isMesh && o.visible) n++; });
    if (n) vistas.push(part.from.id);
  }
  if (BAKED_SCOPE.has(w.parts[0].from)) vistas.push(w.parts[0].from + " (fundida)");
  return vistas;
}, spec);

// Escenas: [nombre, tipo, semilla, óptica forzada (para reproducir el estado ANTES de la regla) o null]
const SCENES = [
  { name: "antes_francotirador_hw33x", type: "sniper", seed: 11, forceOptic: "k-att-scope-west", acc: "acc:bipod-fold" },
  { name: "despues_francotirador_hw33x", type: "sniper", seed: 11, forceOptic: null, acc: "acc:bipod-fold" },
];

// Tres armas más con mira de serie y óptica montada: cuerpos kit39 (pieza de serie oculta al montar) y cosmo (la
// suya cambia por la de otro modelo del mismo pack). La primera semilla válida por tipo.
const extraScenes = await p.evaluate((extra) => {
  const g = window.__game, gen = g.gen;
  const out = [];
  for (const e of extra) {
    for (let s = 0; s < 800; s++) {
      let w;
      try { w = gen.generate(s * 17 + 3, e.type); } catch { continue; }
      const body = gen.byId.get(w.parts[0].from);
      if (body?.pack !== e.pack) continue;
      if (e.pack === "kit39" && !body.parts.some((x) => x.role === "scope")) continue;
      if (!w.optic) continue;
      out.push({ name: `despues_${e.type}_${body.id}`, type: e.type, seed: s * 17 + 3, optic: w.optic, body: body.id });
      break;
    }
  }
  return out;
}, [{ type: "rifle", pack: "kit39" }, { type: "shotgun", pack: "kit39" }, { type: "smg", pack: "cosmo" }]);
console.log("armas extra:", JSON.stringify(extraScenes));

const shoot = async (sc, spec) => {
  const vistas = await CUENTA(spec);
  console.log(`${sc.name}: miras visibles = ${vistas.join(", ") || "(ninguna)"}`);
  await p.evaluate(([w, acc, doRefresh]) => {
    const g = window.__game;
    if (acc && w.tweaks.device?.at) w.tweaks.device = { id: acc, at: w.tweaks.device.at };
    // (el estado ANTES se reproduce sin refresh: hoy refresh desmontaría la óptica sobre una mira fundida)
    if (doRefresh) g.gen.refresh(w);
    g.apply({
      version: 3, savedAt: "", name: "84", playSeconds: 0, credits: 5000,
      weapons: [{ spec: w, ammo: w.stats.cargador, area: "equip", index: 0 }], active: 0,
      bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
    });
    g.openScreen("workbench");
  }, [spec, sc.acc ?? null, sc.forceOptic == null]);
  await p.waitForTimeout(5000); // (montaje 3D del arma: GLB + oclusión)
  for (const [w, h] of SIZES) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${OUT}/${sc.name}_${w}x${h}.png` });
  }
  await p.setViewportSize({ width: 1280, height: 720 });
  console.log(`${sc.name}: capturas escritas`);
};

for (const sc of SCENES) {
  const spec = await p.evaluate(([seed, type, force]) => {
    const w = window.__game.gen.generate(seed, type);
    if (force) w.optic = force; // (estado ANTES: la óptica del banco montada sobre la mira fundida, sin refresh)
    return JSON.parse(JSON.stringify(w));
  }, [sc.seed, sc.type, sc.forceOptic]);
  await shoot(sc, spec);
}

for (const sc of extraScenes) {
  const spec = await p.evaluate(([seed, type]) => JSON.parse(JSON.stringify(window.__game.gen.generate(seed, type))), [sc.seed, sc.type]);
  await shoot(sc, spec);
}

if (errs.length) console.log("ERRORES DE PÁGINA:\n" + errs.slice(0, 6).join("\n"));
await b.close();
