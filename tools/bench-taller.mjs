// Benchmark de las funciones puras de la Tanda 2 del taller (sin DOM ni WebGL):
//   npx vite-node tools/bench-taller.mjs [piezas=120] [iteraciones=15]
// Mide side() con el banco sintético: "frío" = sin caché de canMount (como antes de la Tanda 2),
// "caliente" = con FitCache reutilizada entre renders del mismo arma.
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { WeaponGenerator, computeStats } from "../src/weapons/generator.ts";
import { ACCESSORIES } from "../src/weapons/accessories.ts";
import { FitCache, attach, canMount, ensureBandRef, newAcc } from "../src/weapons/accbank.ts";
import { damageText } from "../src/weapons/labels.ts";
import { statsHTML, weaponCard } from "../src/game/ui/common.ts";
import { WorkshopScreen, UndoStack } from "../src/game/ui/workshop.ts";

const manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8"));
const gen = new WeaponGenerator(manifest);
const N = Math.max(1, Number(process.argv[2] ?? 120));
const ITER = Math.max(3, Number(process.argv[3] ?? 15));

const bank = [];
for (const tune of [0, 0.25, -0.25, 0.5, -0.5]) for (const def of ACCESSORIES) bank.push(newAcc(def.kind, def.id, tune));
const items = bank.slice(0, N);
const spec = gen.generate(42, "rifle");
ensureBandRef(gen, spec);

const proto = WorkshopScreen.prototype;
const makeWs = () => Object.assign(Object.create(proto), {
  gen, sel: null, bankKind: "all", bankSort: "zone", inspect: false, loadoutsOpen: false, loPreview: null,
  undo: new UndoStack(), fitCache: new FitCache(),
  inv: { bank: items, loadouts: [], reticles: { unlocked: [], kills: {} }, credits: 0, carried: [], current: null },
});
const ws = makeWs();
const sideOnce = () => proto.side.call(ws, spec);

// Comprobación de que ambos caminos generan el mismo HTML
const warm = sideOnce();
ws.fitCache.clear();
const cold = sideOnce();
if (warm !== cold) throw new Error("side() frío y caliente no coinciden");

const median = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };

// canMount directo por pieza (lo que hacía el banco en cada render antes de la caché)
const perItem = [];
for (let i = 0; i < 200; i++) {
  const a = items[i % items.length]; ensureBandRef(gen, spec);
  const t0 = performance.now(); canMount(gen, spec, a); perItem.push(performance.now() - t0);
}
const rawMs = median(perItem);

const runSide = (fresh) => {
  const out = [];
  for (let i = 0; i < ITER; i++) {
    if (fresh) ws.fitCache.clear();
    const t0 = performance.now(); sideOnce(); out.push(performance.now() - t0);
  }
  return out;
};
const coldTimes = runSide(true);
const warmTimes = (() => { ws.fitCache.clear(); sideOnce(); return runSide(false); })();

console.log(`piezas del banco: ${items.length}, repeticiones: ${ITER}`);
console.log(`canMount directo (mediana por pieza): ${rawMs.toFixed(2)} ms`);
console.log(`side() sin caché (frío): mediana ${median(coldTimes).toFixed(2)} ms, máx ${Math.max(...coldTimes).toFixed(2)} ms`);
console.log(`side() con FitCache (caliente): mediana ${median(warmTimes).toFixed(2)} ms, máx ${Math.max(...warmTimes).toFixed(2)} ms`);
const factor = median(coldTimes) / Math.max(0.01, median(warmTimes));
console.log(`mejora mediana: x${factor.toFixed(1)}`);

// Vista previa (clone + attach + computeStats + statsHTML) y ficha de ajuste (weaponCard vs actualización en sitio)
const fitAcc = items.find((a) => canMount(gen, spec, a).ok);
if (fitAcc) {
  const pv = [];
  for (let i = 0; i < 300; i++) {
    const t0 = performance.now();
    const c = structuredClone(spec); attach(gen, c, fitAcc); c.stats = computeStats(c); statsHTML(c, spec);
    pv.push(performance.now() - t0);
  }
  console.log(`vista previa completa (clone+attach+stats+HTML): mediana ${median(pv).toFixed(3)} ms`);
}
const cardT = [], inplaceT = [];
for (let i = 0; i < 500; i++) {
  let t0 = performance.now(); weaponCard(spec, null, "", { wide: true }); cardT.push(performance.now() - t0);
  t0 = performance.now(); statsHTML(spec, null); damageText(spec); inplaceT.push(performance.now() - t0);
}
console.log(`ficha: weaponCard completa ${median(cardT).toFixed(3)} ms vs statsHTML+damageText en sitio ${median(inplaceT).toFixed(3)} ms`);
