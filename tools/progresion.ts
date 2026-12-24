// Simulación de la progresión (progreso.ts): qué tipos de arma salen a cada nivel, a qué nivel se llega con cada nivel de
// la campaña, cuándo se abre cada cosa y qué lleva encima un jugador típico tras los cinco primeros.
//   npx vite-node tools/progresion.ts [jugadores=400]
import "../tests/fakedom";
import { levelId, newCampaign } from "../src/game/campaign";
import { DESBLOQUEOS, ORDEN_TIPOS, Progresion, parteBullpup, pesosTipo, type TipoArma } from "../src/game/progreso";
import { newProgress } from "../src/game/progress";
import { PARTE_BULLPUP } from "../src/weapons/clase";
import { LootDirector } from "../src/weapons/loot";
import { mulberry32 } from "../src/weapons/rng";
import type { Variante } from "./sim-economia";

process.env.VITEST = "1"; // (que la simulación de economía no imprima lo suyo)
const { HIP, jugar } = await import("./sim-economia");
const N = Number(process.argv[2]) || 400, f = (x: number, d = 1) => x.toFixed(d).replace(".", ","), fila = (...c: (string | number)[]) => console.log(`| ${c.join(" | ")} |`);
const media = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const NIV = [1, 3, 5, 8, 12, 20];
console.log("### Tipos por nivel (%, antes → después)\n"); fila("Tipo", ...NIV.map((n) => `Nv ${n}`)); fila("---", ...NIV.map(() => "---"));
for (const t of ORDEN_TIPOS) fila(t, ...NIV.map((n) => `14,3 → ${f(pesosTipo(n)[t])}`));
const bp = (n: number, k: number) => ORDEN_TIPOS.reduce((a, t) => a + pesosTipo(n)[t] * (PARTE_BULLPUP[t] ?? 0) * k, 0);
fila("(de ellas, bullpup)", ...NIV.map((n) => `${f(bp(99, 1))} → ${f(bp(n, parteBullpup(n)))}`));

const v: Variante = { id: "campaign", nombre: "", modo: "campaign" };
const nivel: number[][] = [], minutos: number[][] = [], tiene: Record<string, number>[] = [], abre = new Map<string, number[]>(), cuantas: number[][] = [], repite: number[] = [];
for (let i = 0; i < N; i++) {
  const r = mulberry32(900 + i * 77), j = { r, prog: newProgress(), loot: new LootDirector(mulberry32(i * 31 + 7)), reloj: 0, mejor: null, camp: newCampaign(), ritmo: HIP.ritmo, riesgo: HIP.riesgo } as Parameters<typeof jugar>[0];
  const g = new Progresion(() => ({ nivel: j.prog.level, camp: j.camp })); g.p.tipos.push("pistol"); const mochila: TipoArma[] = ["pistol"]; let min = 0;
  for (let k = 0; k < 24; k++) {
    const id = levelId(1 + Math.floor(k / 10), 1 + (k % 10));
    for (let intento = 0; !j.camp.levels[id]?.done && intento < 20; intento++) {
      const p = jugar(j, v, HIP, {}); min += p.seg / 60 + HIP.hall / 60;
      // El arma fija del nivel es la última y, la primera vez, estrena tipo; las demás salen del reparto del nivel
      p.armas.forEach((a, q) => { const est = a.fijo && q === p.armas.findIndex((x) => x.fijo) ? g.estreno() : null, s = g.sortea(r, est ? { fijo: est } : {}); mochila.push(s.tipo); g.anota([{ type: s.tipo }]); });
      for (const d of g.pendientes()) { g.avisa([d.id]); (abre.get(d.id) ?? abre.set(d.id, []).get(d.id)!).push(min); }
    }
    (nivel[k] ??= []).push(j.prog.level); (minutos[k] ??= []).push(min); (cuantas[k] ??= []).push(mochila.length); tiene[k] ??= {}; for (const t of new Set(mochila)) tiene[k][t] = (tiene[k][t] ?? 0) + 1;
    if (k === 4) for (const t of ORDEN_TIPOS) repite.push(mochila.filter((x) => x === t).length);
  }
}
console.log(`\n### Campaña desde cero (${N} jugadores simulados)\n`); fila("Superado", "Nivel", "Minutos", "Armas vistas", ...ORDEN_TIPOS.map((t) => `ha tenido ${t}`)); fila("---", "---", "---", "---", ...ORDEN_TIPOS.map(() => "---"));
for (const k of [0, 1, 2, 3, 4, 5, 7, 9, 13, 19]) fila(`${1 + Math.floor(k / 10)}-${1 + (k % 10)}`, f(media(nivel[k])), f(media(minutos[k]), 0), f(media(cuantas[k])), ...ORDEN_TIPOS.map((t) => `${f((100 * (tiene[k][t] ?? 0)) / N, 0)} %`));
console.log("\n### Qué lleva encima tras 1-5 (armas de cada tipo, media)\n"); fila(...ORDEN_TIPOS); fila(...ORDEN_TIPOS.map(() => "---")); fila(...ORDEN_TIPOS.map((_, q) => f(media(repite.filter((_x, y) => y % ORDEN_TIPOS.length === q)))));
console.log("\n### Cuándo se abre cada cosa (minutos de juego, media)\n"); fila("Qué", "Condición", "Minutos"); fila("---", "---", "---");
for (const d of DESBLOQUEOS) if (d.nivel !== 1) fila(d.id, d.tras ?? `nivel ${d.nivel}`, f(media(abre.get(d.id) ?? []), 0));
