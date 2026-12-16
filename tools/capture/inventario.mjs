// Sonda de inventario real: qué familias, arcos, clases y rarezas ofrece el generador en HEAD.
// Uso: node tools/capture/inventario.mjs [url]   (solo lee, no captura)
import { createRequire } from "node:module";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const URLA = process.argv[2] ?? "http://127.0.0.1:5199/";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 640, height: 400 } });
p.on("pageerror", (e) => console.error("PAGEERROR", String(e).slice(0, 300)));
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
const out = await p.evaluate(async () => {
  const g = window.__game;
  const r = {};
  const imp = async (path) => { try { return await import(path); } catch (e) { return { __error: String(e).slice(0, 120) }; } };
  const pg = await imp("/src/weapons/pistolgen.ts");
  const lg = await imp("/src/weapons/longgen.ts");
  const ge = await imp("/src/weapons/generator.ts");
  const ty = await imp("/src/weapons/types.ts");
  const lo = await imp("/src/weapons/loadouts.ts");
  const asm = await imp("/src/weapons/assembler.ts");
  const pp = await imp("/src/weapons/procparts.ts");
  const fd = await imp("/src/weapons/finish-data.ts");
  const ab = await imp("/src/weapons/accbank.ts");
  r.pistolExports = Object.keys(pg); r.longExports = Object.keys(lg);
  r.assemblerExports = Object.keys(asm).slice(0, 40);
  r.procExports = Object.keys(pp).slice(0, 40);
  r.finishExports = Object.keys(fd).slice(0, 40);
  r.accExports = Object.keys(ab).slice(0, 40);
  r.genExports = Object.keys(ge).filter((k) => !/^(default)/.test(k)).slice(0, 80);
  r.loadoutExports = Object.keys(lo);
  // lista REAL de familias: tabla del generador (la única fuente con sentido de gameplay)
  r.tiposGen = Object.keys(ge.TYPE_INFO ?? {});
  r.rarezas = (ge.RARITIES ?? []).map((x) => x.id);
  r.tiposDelJuego = Object.keys(ge.TYPE_INFO ?? {}).map((t) => ({ t, letra: ge.TYPE_INFO[t].letter, calibres: ge.TYPE_INFO[t].calibers?.length ?? 0, arq: (ge.TYPE_INFO[t].archetypes ?? []).map((a) => a.id) }));
  r.archesPistol = (pg.PISTOL_ARCHES ?? []).map((a) => ({ id: a.id, family: a.family, label: a.label, eras: a.eras }));
  r.archesLong = (lg.LONG_ARCHES ?? []).map((a) => ({ id: a.id, family: a.family, label: a.label }));
  // clases de revólver: buscar tablas con ids r*
  for (const [k, v] of Object.entries(ge)) {
    if (Array.isArray(v) && v.some((x) => x && typeof x === "object" && /^r[a-z]+$/.test(String(x.id ?? "")))) {
      r["tabla_" + k] = v.map((x) => x.id + (x.label ? "/" + x.label : ""));
    }
  }
  // qué acepta gen.generate como familia: mirar firma y datos de un arma de cada familia larga
  r.genFirma = String(g.gen.generate).slice(0, 200);
  const rar = [];
  try { const w = g.gen.generate(7, "revolver"); rar.push({ rev: w.rarity && w.rarity.id, parts: (w.parts ?? []).length }); } catch (e) { rar.push({ err: String(e).slice(0, 120) }); }
  r.ejemplo = rar;
  // rarezas: tabla en el generador o en datos
  for (const [k, v] of Object.entries(ge)) {
    if (Array.isArray(v) && v.length && v[0] && v[0].id && ("peso" in v[0] || "p" in v[0] || "color" in v[0])) r["rar_" + k] = v.map((x) => x.id);
  }
  // kinds del juego (qué puede empuñar el jugador)
  try { r.invKinds = (g.inv?.weapons ?? []).map((w) => w.kind ?? w.family ?? "?"); } catch (e) { r.invKinds = String(e).slice(0, 80); }
  return r;
});
console.log(JSON.stringify(out, null, 1));
await b.close();
