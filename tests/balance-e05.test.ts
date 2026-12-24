// E05 (19/12): medida de balance de escopetas y revólveres frente a fusiles y subfusiles.
// Daño por disparo, perdigones, caída por distancia (misma curva que gun.ts `falloff`) y TTK contra el enemigo
// estándar de su nivel («basic»: 300 de vida de diseño, escalada por nivel). Es un MODELO: no dispara en el juego.
import { claseDe, tipoManejo } from "../src/weapons/clase";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator, PELLETS, TYPE_INFO, computeStats, smallCylinder } from "../src/weapons/generator";
import { CYCLE_TIME } from "../src/game/anim";
import { PUNCH } from "../src/game/gunfeel";
import { enemyHealthMult, enemyLevel } from "../src/game/progress";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const manifest: Manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8"));
const gen = new WeaponGenerator(manifest);
const LEVEL = 12; // nivel de referencia de las armas (progress.json `refLevel`)
/** Vida del enemigo estándar de nivel `lv` (basic: 300 de diseño; dummies.ts aplica ENEMY_HEALTH_SCALE = 0,8). */
export const stdHealth = (lv: number) => Math.round(300 * enemyHealthMult(enemyLevel(lv, "basic", 1)) * 0.8);
/** Dispersión en grados de un arma apuntando (aimT = 1, quieto, sin efectos), como gun.ts `spread()`. */
const spreadDeg = (w: WeaponSpec) => (w.type === "shotgun" ? 3.4 * (1 - 0.25) : ((100 - w.stats.precision) * 0.055 + 0.08) * (1 - 0.75));
/** Caída por distancia de gun.ts: daño completo hasta `alcance`, lineal hasta el 45 % a 3× y suelo del 45 %. */
export const falloff = (alcance: number, d: number) => (d <= alcance ? 1 : Math.max(0.45, 1 - (d - alcance) / (alcance * 2)));
/**
 * Fracción de perdigones que da en un blanco de 0,6 × 1,0 m (torso con cabeza y brazos, apuntando al pecho) cuando el
 * cono mide `cone` grados y el blanco está a `d` m. Uniforme en el disco de radio tan(cone)·d (como el disparo de gun.ts).
 */
const hitCache = new Map<string, number>();
export function hitFraction(cone: number, d: number): number {
  const R = Math.tan((cone * Math.PI) / 180) * d, key = R.toFixed(2);
  const c = hitCache.get(key); if (c !== undefined) return c;
  const N = 240; let inside = 0, total = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (-1 + (2 * (i + 0.5)) / N) * R, y = (-1 + (2 * (j + 0.5)) / N) * R;
    if (x * x + y * y > R * R) continue;
    total++; if (Math.abs(x) <= 0.3 && Math.abs(y) <= 0.5) inside++;
  }
  const f = total ? inside / total : 1; hitCache.set(key, f); return f;
}
/** Arma a nivel fijo (sin tocar la generada). */
export const atLevel = (w: WeaponSpec): WeaponSpec => ({ ...w, level: LEVEL, stats: computeStats({ ...w, level: LEVEL }) });
/** Segundos entre disparos (cadencia o el ciclo de bombeo/cerrojo, si es más lento), sin efectos de cadencia. */
export const interval = (w: WeaponSpec) => Math.max(60 / w.stats.cadencia, CYCLE_TIME[w.fireMode as keyof typeof CYCLE_TIME] ?? 0);
export interface Shot { pellets: number; dmg: number; alcance: number; cone: number }
/** Daño por disparo de un arma apuntando, a `d` m (con la fracción de perdigones que entran en el blanco). */
export const damageAt = (w: WeaponSpec, d: number, s: Shot = { pellets: PELLETS[claseDe(w)] ?? 1, dmg: w.stats.dano, alcance: w.stats.alcance, cone: spreadDeg(w) }) =>
  s.dmg * s.pellets * (PUNCH[tipoManejo(w)] ?? 1) * falloff(s.alcance, d) * (s.pellets > 1 ? hitFraction(s.cone, d) : 1);
/** Segundos en matar al enemigo estándar del nivel del arma con disparos al cuerpo, a `d` m. */
export const ttk = (w: WeaponSpec, d: number, s?: Shot, hp = stdHealth(LEVEL)) => {
  const dmg = damageAt(w, d, s); if (dmg <= 0) return Infinity;
  return (Math.ceil(hp / dmg) - 1) * interval(w);
};
const num = (x: number, cap = 100) => (Number.isNaN(x) ? "-" : cap > 0 && x >= cap ? `${cap}+` : x.toFixed(1));
const ttkTxt = (x: number) => (!Number.isFinite(x) || x > 60 ? ">60" : x.toFixed(1));
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const D = [5, 10, 15, 20, 30];
const keyOf = (w: WeaponSpec) => w.archetype + (w.tweaks.pistol?.cyl ? `/${w.tweaks.pistol.cyl.cal}` : "");
/** Lote de armas comunes de un tipo a nivel de referencia (120: generar es lento y la media ya es estable). */
const batch = (type: WeaponSpec["type"]) => {
  const by = new Map<string, WeaponSpec[]>(); const all: WeaponSpec[] = [];
  for (let s = 0; s < 400 && all.length < 120; s++) {
    const w = atLevel(gen.generate(s * 7 + 1, type, "comun")); all.push(w);
    const k = keyOf(w); by.set(k, [...(by.get(k) ?? []), w]);
  }
  return { all, by };
};
const CACHE = new Map<string, ReturnType<typeof batch>>();
const batchOf = (type: WeaponSpec["type"]) => CACHE.get(type) ?? (CACHE.set(type, batch(type)), CACHE.get(type)!);

describe("E05: medida de balance (modelo, no juego)", () => {
  it("imprime la tabla: daño por disparo, perdigones, alcance, cargador, cadencia y TTK al cuerpo a 5/10/15/20/30 m", () => {
    const lines: string[] = [];
    lines.push(`Enemigo estándar de nivel ${LEVEL}: ${stdHealth(LEVEL)} de vida. Armas comunes de nivel ${LEVEL} (sin efectos). Disparos al cuerpo apuntando y quieto, sin críticos ni ventajas del árbol.`);
    lines.push("| tipo / variante | n | daño/disparo | perdig. | alcance (m) | cargador | cadencia | TTK 5 m | TTK 10 m | TTK 15 m | TTK 20 m | TTK 30 m |");
    lines.push("|---|---|---|---|---|---|---|---|---|---|---|---|");
    const row = (name: string, ws: WeaponSpec[]) => {
      const st = ws.map((w) => w.stats);
      const per = ws.map((w) => (PELLETS[claseDe(w)] ?? 1) * w.stats.dano * (PUNCH[tipoManejo(w)] ?? 1));
      const cells = D.map((d) => ttkTxt(mean(ws.map((w) => Math.min(61, ttk(w, d))))));
      lines.push(`| ${name} | ${ws.length} | ${num(mean(per), 0)} | ${PELLETS[ws[0].type] ?? 1} | ${num(mean(st.map((s) => s.alcance)))} | ${num(mean(st.map((s) => s.cargador)))} | ${num(mean(st.map((s) => s.cadencia)))} | ${cells.join(" | ")} |`);
    };
    for (const type of ["pistol", "revolver", "smg", "rifle", "bullpup", "shotgun", "sniper", "lmg"] as const) {
      const { all, by } = batchOf(type);
      row(type, all);
      for (const [k, list] of by) row(`· ${type} ${k}`, list);
    }
    console.log("\n" + lines.join("\n"));
    // La misma cuenta contra un enemigo «fuerte» del nivel (sturdy: 750 de diseño × 0,8): aquí se nota el golpe por disparo
    const hps = stdHealth(LEVEL) * 2.5;
    const lines2: string[] = [`Contra un enemigo fuerte de nivel ${LEVEL} (${hps} de vida): TTK al cuerpo.`];
    lines2.push("| tipo / variante | daño/disparo | TTK 5 m | TTK 10 m | TTK 15 m | TTK 20 m | TTK 30 m |");
    lines2.push("|---|---|---|---|---|---|---|");
    for (const type of ["revolver", "smg", "rifle", "shotgun", "sniper"] as const) {
      const { all, by } = batchOf(type);
      const per = (ws: WeaponSpec[]) => num(mean(ws.map((w) => (PELLETS[claseDe(w)] ?? 1) * w.stats.dano * (PUNCH[tipoManejo(w)] ?? 1))));
      lines2.push(`| ${type} | ${per(all)} | ${D.map((d) => ttkTxt(mean(all.map((w) => Math.min(61, ttk(w, d, undefined, hps)))))).join(" | ")} |`);
      for (const [k, list] of by) if (type === "revolver" || type === "shotgun") lines2.push(`| · ${k} | ${per(list)} | ${D.map((d) => ttkTxt(mean(list.map((w) => Math.min(61, ttk(w, d, undefined, hps)))))).join(" | ")} |`);
    }
    console.log("\n" + lines2.join("\n"));
    expect(lines.length).toBeGreaterThan(20);
  });

  it("escopetas: +15 % de daño y +25 % de alcance entrando por la base del tipo (todo lo demás es relativo a ella)", () => {
    const b = TYPE_INFO.shotgun.base;
    expect(b.dano).toBeCloseTo(15 * 1.15, 6); expect(b.alcance).toBeCloseTo(14 * 1.25, 6);
    // Misma curva de caída de gun.ts: daño completo hasta el alcance; antes a 20 m ya perdía el 21 %
    expect(falloff(14, 20)).toBeCloseTo(1 - 6 / 28, 6); expect(falloff(b.alcance, 17.5)).toBe(1); expect(falloff(b.alcance, 20)).toBeCloseTo(1 - 2.5 / 35, 6);
    expect(falloff(14, 30)).toBe(0.45); expect(falloff(b.alcance, 30)).toBeCloseTo(1 - 12.5 / 35, 6);
    const { all } = batchOf("shotgun");
    // Media antes (base 15 / 14 m): TTK 1,3 s a 15 m, 3,1 s a 20 m y 11,6 s a 30 m
    expect(mean(all.map((w) => ttk(w, 15)))).toBeLessThan(1.1);
    expect(mean(all.map((w) => ttk(w, 20)))).toBeLessThan(2.5);
    expect(mean(all.map((w) => ttk(w, 30)))).toBeLessThan(9);
  });

  it("revólver de tambor reducido (≤5 balas, cadencia baja): más daño por disparo, sin alcanzar al francotirador", () => {
    const { by } = batchOf("revolver");
    const dmg = (ws: WeaponSpec[]) => mean(ws.map((w) => w.stats.dano));
    const small = [...by].filter(([k, ws]) => ws.every((w) => smallCylinder("revolver", w.stats))).flatMap(([, ws]) => ws);
    expect(small.length).toBeGreaterThan(10);
    expect(small.every((w) => w.tweaks.pistol!.cyl!.cal === "magnum" || w.tweaks.pistol!.cyl!.cal === "super")).toBe(true);
    const heavy6 = by.get("heavy")!;
    expect(dmg(by.get("heavy/magnum")!) / dmg(heavy6)).toBeGreaterThan(1.25);
    expect(dmg(by.get("heavy/super")!) / dmg(heavy6)).toBeGreaterThan(1.25);
    // Contra el enemigo estándar sigue necesitando más de un disparo, como antes: ni el de tambor reducido mata de un golpe
    expect(small.every((w) => damageAt(w, 5) < stdHealth(LEVEL))).toBe(true);
    const sniper = batchOf("sniper").all.filter((w) => w.archetype === "bolt");
    expect(sniper.length).toBeGreaterThan(10);
    const rev = small.map((w) => w.stats.dano * (PUNCH.revolver ?? 1));
    expect(mean(rev)).toBeLessThan(mean(sniper.map((w) => w.stats.dano * (PUNCH.sniper ?? 1))));
    // Y mata más despacio que cualquier francotirador del nivel, a cualquier distancia
    const snipers = batchOf("sniper").all;
    for (const d of D) expect(mean(small.map((w) => Math.min(61, ttk(w, d))))).toBeGreaterThanOrEqual(mean(snipers.map((w) => Math.min(61, ttk(w, d)))) - 0.05);
  });
});
