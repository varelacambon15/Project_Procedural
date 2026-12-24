// Umbrales del nucleo de defensa (defensefx.ts:210 hitCore, CORE_HP 2500 en defense.ts:66): hoy la vida
// baja en silencio (solo HUD numerico en main) y ningun umbral suena. Se ejecuta DefenseFx real con hooks
// falsos capturando sound("boom") (cue existente en main) y el emisor puro coreAlerts (defense.ts) por semilla.
// Uso: npx vite-node tools/defensa-avisos.ts [semillas=2000] [desde=1]
import "../tests/cortesdom";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { DefenseFx } from "../src/game/defensefx";
import * as defense from "../src/game/defense";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "umbral" | "repeticion" | "mudos" | "intactos";
const cats: Cat[] = ["umbral", "repeticion", "mudos", "intactos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const alertsFn = (defense as unknown as { coreAlerts?: (frac: number, seen: ReadonlySet<number>) => number[] }).coreAlerts;
const THS: readonly number[] = [0.66, 0.33]; // (declarados: misma convencion 66/33 que bossPhases de incursión)
const emisor = (frac: number, seen: ReadonlySet<number>): number[] => (typeof alertsFn === "function" ? alertsFn(frac, seen) : []);
const esperado = (frac: number, seen: ReadonlySet<number>) => THS.filter((t) => frac <= t && !seen.has(t));
const srcMain = readFileSync("src/game/main.ts", "utf8");
const srcFx = readFileSync("src/game/defensefx.ts", "utf8");

// --- Ejecucion real (submuestra): DefenseFx con sound capturado; dano por tramos + reparacion y recuadre ---
const EJ = Math.min(N, 50);
let ejecutados = 0;
for (let i = 0; i < EJ; i++) {
  const sounds: string[] = [];
  const fx = new DefenseFx(new THREE.Scene(), { enemies: () => [], onHit: () => {}, sound: (k) => { sounds.push(k); } });
  fx.setup(new THREE.Vector3(), 20, rng(FROM + i), [], "hangar");
  ejecutados++;
  fx.hitCore(1000); // (2500 -> 1500: 60 %: cruza 0,66)
  const trasPrimero = sounds.filter((s) => s === "boom").length;
  fx.hitCore(800); // (1500 -> 700: 28 %: cruza 0,33)
  const trasSegundo = sounds.filter((s) => s === "boom").length;
  mark("umbral", `ej${i}: booms tras 66%=${trasPrimero} tras33%=${trasSegundo}`, trasPrimero !== 1 || trasSegundo !== 2);
  fx.core.hp = 2000; // (reparacion por encima de ambos umbrales, como el repairer de defensefx:269)
  fx.hitCore(1500); // (2000 -> 500: recruza en papel, pero ya sonaron)
  mark("repeticion", `ej${i}: booms totales=${sounds.length} tras reparar y recruzar`, sounds.length !== 2);
  const muerto = fx.hitCore(99999);
  mark("intactos", `ej${i}: golpe letal no devuelve true (hp=${fx.core.hp})`, !muerto || fx.core.hp !== 0);
  fx.clear();
}
// --- Criterio puro por semilla: secuencia de dano hasta morir, cada umbral una sola vez ---
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const seen = new Set<number>(); const emitted: number[] = [];
  let frac = 1;
  while (frac > 0) {
    frac = Math.max(0, frac - (2 + Math.floor(r() * 23)) / 100);
    for (const t of emisor(frac, seen)) { seen.add(t); emitted.push(t); }
  }
  mark("umbral", `s${seed}: emitidos=${JSON.stringify(emitted)}`, JSON.stringify(emitted) !== JSON.stringify([...THS]));
  mark("repeticion", `s${seed}: emitidos=${JSON.stringify(emitted)}`, new Set(emitted).size !== emitted.length);
}
// --- Mudos/no-voz: el emisor devuelve numeros de umbral, jamas situacion/voz de radio ---
{
  const casos: [number, number[]][] = [[1, []], [0.7, []], [0.66, [0.66]], [0.5, []], [0.33, [0.33]], [0.1, [0.66, 0.33]]];
  for (const [frac, pre] of casos) {
    const seen = new Set(pre === undefined ? [] : []);
    const got = emisor(frac, seen) as unknown as Record<string, unknown>[] | number[];
    const voz = Array.isArray(got) && got.some((x) => typeof x === "object" && x !== null && ("situacion" in (x as object) || "voz" in (x as object)));
    mark("mudos", `frac=${frac}: got=${JSON.stringify(got)} voz=${voz}`, voz || JSON.stringify(got) !== JSON.stringify(esperado(frac, seen)));
  }
  for (const [frac, seenArr] of [[0.5, [0.66]], [0.2, [0.66, 0.33]]] as [number, number[]][]) {
    const seen = new Set(seenArr);
    const got = emisor(frac, seen);
    mark("mudos", `frac=${frac} seen=${JSON.stringify(seenArr)}: got=${JSON.stringify(got)}`, JSON.stringify(got) !== JSON.stringify(esperado(frac, seen)));
  }
}
// --- Intactos citados: toasts de oleada/fin y HUD siguen; hitCore conserva decoy/escudo con su precedencia ---
{
  mark("intactos", "toast de oleada tocada (main df.wave)", !srcMain.includes('toast(t("df.wave"'));
  mark("intactos", "toast de oleada aguantada tocada (main df.cleared)", !srcMain.includes('toast(t("df.cleared"'));
  mark("intactos", "toast de fin tocada (main df.end)", !srcMain.includes('toast(t("df.end"'));
  mark("intactos", "HUD del nucleo tocado (main df.hud)", !srcMain.includes('t("df.hud"'));
  mark("intactos", "precedencia decoy/escudo tocada (defensefx.ts:210-214)", !(srcFx.includes('behavior === "decoy"') && srcFx.includes("this.core.shield -= s")));
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { ejecutor: typeof alertsFn === "function" ? "coreAlerts (defense) + DefenseFx real" : "DefenseFx real sin emisor puro", setupsEjecutados: ejecutados },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
