// Verifica que el generador produce combinaciones laterales válidas usando x-sniper-0 como base.
// Uso: npx vite-node tools/verificar-sniper-0.ts
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import type { Manifest } from "../src/weapons/types";

const manifest: Manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8"));
const gen = new WeaponGenerator(manifest);

const pick = new Map<string, ReturnType<WeaponGenerator["generate"]>>();
let checked = 0;
let minS = Infinity, maxS = -Infinity;
for (let seed = 0; seed < 300; seed++) {
  const w = gen.generate(seed, "sniper");
  if (w.parts[0]?.from !== "x-sniper-0") continue;
  checked++;
  // determinismo
  if (JSON.stringify(w) !== JSON.stringify(gen.generate(seed, "sniper"))) throw new Error(`no determinista: seed ${seed}`);
  // piezas existentes
  for (const p of w.parts) if (!gen.byId.has(p.from) && !gen.kit.byId.has(p.from)) throw new Error(`pieza inexistente ${p.from} (seed ${seed})`);
  // estadísticas finitas y positivas
  for (const [k, v] of Object.entries(w.stats)) if (!Number.isFinite(v) || v < 0) throw new Error(`stat ${k}=${v} (seed ${seed})`);
  // escalado razonable de las piezas laterales
  const tw = w.tweaks;
  for (const k of ["stock", "front", "grip", "magLen", "stockH"] as const) {
    const v = tw[k] ?? 1;
    if (!Number.isFinite(v) || v < 0.4 || v > 2.2) throw new Error(`escala fuera de rango ${k}=${v} (seed ${seed})`);
    minS = Math.min(minS, v); maxS = Math.max(maxS, v);
  }
  if (!Number.isFinite(tw.gripAngle) || Math.abs(tw.gripAngle) > 0.25) throw new Error(`gripAngle=${tw.gripAngle} (seed ${seed})`);
  const combo = w.parts.slice(1).map((p) => `${p.role}:${p.from}`).join("|");
  if (!pick.has(combo)) pick.set(combo, w);
  if (pick.size >= 4 && seed > 60) break;
}
if (checked < 10) throw new Error(`solo ${checked} armas con base x-sniper-0 en 300 semillas`);
if (pick.size < 3) throw new Error(`solo ${pick.size} combinaciones laterales`);
console.log(`sniper_0 con base x-sniper-0: ${checked} semillas revisadas, ${pick.size} combinaciones distintas, escalas ${minS.toFixed(3)}..${maxS.toFixed(3)}`);
let n = 0;
for (const [combo, w] of [...pick.entries()].slice(0, 3)) {
  n++;
  console.log(`#${n} ${combo}  gripAngle=${w.tweaks.gripAngle.toFixed(3)}  stock=${w.tweaks.stock.toFixed(2)} front=${w.tweaks.front.toFixed(2)} grip=${w.tweaks.grip.toFixed(2)}  stats ok`);
}
console.log("OK: 3 combinaciones laterales distintas verificadas");
