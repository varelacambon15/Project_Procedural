// Gate de meleeWind (dummies.ts:1490-1492): declarado "humanoides sin arma" con ritmo por tipo
// (enemyai.meleeWindOf:152-153, nunca < WARN_MIN) y alcance <=2,6 m. Se ejecuta el metodo privado
// sobre Dummy fresco (sin modelo GLB cargado) por semilla y se compara con lo declarado.
// Uso: npx vite-node tools/melee-gate.ts [semillas=2000] [desde=1]
import "../tests/cortesdom";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { Dummy, KINDS } from "../src/game/dummies";
import { WARN_MIN, meleeWindOf } from "../src/game/enemyai";
import { humanoidFor } from "../src/game/enemymodels";
import { TELEGRAPH_SECONDS, roleTelegraph } from "../src/game/squadai";
import data from "../src/data/waves.json";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "gate" | "tabla" | "modelo" | "intactos";
const cats: Cat[] = ["gate", "tabla", "modelo", "intactos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const srcDummies = readFileSync("src/game/dummies.ts", "utf8");
const declaredWind = (key: string) => (/^(large|sturdy|boss|warden)$/.test(key) ? 0.5 : key === "guardian" ? 0.42 : key === "small" || key === "glitch" || key === "elite" || key === "commander" ? WARN_MIN : 0.38);
const wavesRange = (key: string) => {
  const rg = (data.ranged as Record<string, { range: number }>)[key];
  const shape = KINDS[key]?.shape;
  return rg?.range ?? (shape === "roller" ? 1.4 : shape === "hound" ? 2.1 : data.attackRange);
};
const overlay = () => (document as unknown as { createElement: (t: string) => HTMLElement }).createElement("div");
const dummyOf = new Map<string, Dummy>();
const getDummy = (key: string) => {
  let d = dummyOf.get(key);
  if (!d) { d = new Dummy({ ...KINDS[key] }, `mg-${key}`, new THREE.Vector3(), overlay(), () => {}); dummyOf.set(key, d); }
  return d;
};
const gate = (d: Dummy, range: number) => (d as unknown as { meleeWind: (r: number) => number }).meleeWind(range);
const keys = Object.keys(KINDS);
let freshHumanoid = 0;
for (const k of keys) { const d = getDummy(k); if ((d as unknown as { model?: { humanoid?: boolean } }).model?.humanoid) freshHumanoid++; }

// --- Gate por semilla: declarado = humanoide (datos) sin arma y alcance <=2,6 -> tabla; si no, 0 ---
let declaredOpen = 0;
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const key = keys[Math.floor(r() * keys.length)];
  const range = r() < 0.7 ? wavesRange(key) : [1.3, 2.6, 2.7, 10][Math.floor(r() * 4)];
  const open = !!humanoidFor(key) && !KINDS[key].gun && range <= 2.6;
  if (open) declaredOpen++;
  const want = open ? declaredWind(key) : 0;
  const got = gate(getDummy(key), range);
  mark("gate", `s${seed}: ${key} rango=${range} declarado=${want} ejecutado=${got} (modelo hum=${!!(getDummy(key) as unknown as { model?: { humanoid?: boolean } }).model?.humanoid})`, got !== want);
}
// --- Tabla pura: meleeWindOf cumple lo declarado y el suelo WARN_MIN en todos los kinds ---
for (const k of keys) {
  const v = meleeWindOf(k);
  mark("tabla", `${k}: meleeWindOf=${v} declarado=${declaredWind(k)}`, v !== declaredWind(k) || v < WARN_MIN);
}
// --- Guarda: con el modelo GLB humanoide ya cargado, el gate viejo sigue mandando (arma y alcance cierran) ---
for (const k of keys) {
  const d = getDummy(k);
  const prev = (d as unknown as { model?: unknown }).model;
  (d as unknown as { model?: unknown }).model = { humanoid: true };
  const at16 = gate(d, 1.6), at17 = gate(d, 17);
  (d as unknown as { model?: unknown }).model = prev;
  mark("modelo", `${k}: con modelo hum, rango1.6=${at16} rango17=${at17} gun=${KINDS[k].gun ?? "-"}`,
    at17 !== 0 || (KINDS[k].gun ? at16 !== 0 : at16 !== meleeWindOf(k)));
}
// --- Intactos citados: consumidor del wind en update y telégrafo de rol (telegrafos-rol, sin recontar) ---
{
  mark("intactos", "update ya no pide meleeWind(c.range) (dummies.ts:2104)", !srcDummies.includes("this.meleeWind(c.range)"));
  mark("intactos", "el wind ya no se anuncia con onWind(wind, melee) (dummies.ts:2105)", !srcDummies.includes("onWind?.(wind, melee)"));
  mark("intactos", "el wind ya no descuenta en update (dummies.ts:2015)", !srcDummies.includes("this.windT -= dt"));
  for (const t of ["press", "flank", "cover", "snipe", "shield", "heal", "support"] as const) {
    const tg = roleTelegraph(t);
    mark("intactos", `roleTelegraph(${t}) cambiado: ${JSON.stringify(tg)}`, tg.wind !== TELEGRAPH_SECONDS || !tg.pose || !tg.cue);
  }
}
for (const d of dummyOf.values()) d.dispose();
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { kinds: keys.length, frescosConModeloHumanoide: freshHumanoid, gateDeclaradosAbiertos: declaredOpen },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
