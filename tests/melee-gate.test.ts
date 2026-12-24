// Gate de meleeWind (dummies.ts:1490): "humanoides sin arma" con ritmo por tipo (enemyai.meleeWindOf) y alcance <=2,6 m.
// Antes exigia el GLB humanoide cargado: todo Dummy procedural o previo a la carga ejecutaba 0 (mudo por construccion).
import "./cortesdom";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Dummy, KINDS } from "../src/game/dummies";
import { WARN_MIN, meleeWindOf } from "../src/game/enemyai";
import { humanoidFor } from "../src/game/enemymodels";
import { TELEGRAPH_SECONDS, roleTelegraph } from "../src/game/squadai";
import data from "../src/data/waves.json";
import { rng } from "../src/game/raidgen";

const srcDummies = readFileSync("src/game/dummies.ts", "utf8");
const declaredWind = (key: string) => (/^(large|sturdy|boss|warden)$/.test(key) ? 0.5 : key === "guardian" ? 0.42 : key === "small" || key === "glitch" || key === "elite" || key === "commander" ? WARN_MIN : 0.38);
const gateOf = (d: Dummy) => (r: number) => (d as unknown as { meleeWind: (r: number) => number }).meleeWind(r);
const modelOf = (d: Dummy) => (d as unknown as { model?: { humanoid?: boolean } }).model;
function mk(key: string): Dummy {
  const overlay = (document as unknown as { createElement: (t: string) => HTMLElement }).createElement("div");
  return new Dummy({ ...KINDS[key] }, `mg-${key}`, new THREE.Vector3(), overlay, () => {});
}

describe("gate meleeWind: abierto/cerrado por condicion declarada", () => {
  it("sin GLB cargado, el humanoide sin arma a <=2,6 m ejecuta su ritmo declarado (antes: 0)", () => {
    for (const key of ["small", "guardian", "large", "sturdy", "commander", "warden", "glitch", "basic"]) {
      const d = mk(key);
      expect(modelOf(d)?.humanoid, `${key} fresco sin modelo humanoide`).toBeFalsy();
      expect(humanoidFor(key), key).toBeTruthy();
      expect(gateOf(d)(1.6), key).toBe(declaredWind(key));
      expect(gateOf(d)(2.6), key).toBe(declaredWind(key));
      d.dispose();
    }
  });
  it("cerrado fuera de condicion: alcance >2,6, con arma, o sin humanoide en los datos", () => {
    const g = mk("guardian"); expect(gateOf(g)(2.7)).toBe(0); expect(gateOf(g)(17)).toBe(0); g.dispose();
    for (const key of ["gunner", "cyberrifle", "sniper"]) { // (con arma: el amago es shotWind, no melee; elite no lleva gun y abre)
      const d = mk(key); expect(KINDS[key].gun, key).toBeTruthy();
      expect(gateOf(d)(1.6), key).toBe(0); d.dispose();
    }
    for (const key of ["spider", "hound", "roller", "swarmling", "drone", "bomber"]) { // (robots: manda robotWind)
      const d = mk(key); expect(humanoidFor(key), key).toBeNull();
      expect(gateOf(d)(1.6), key).toBe(0); d.dispose();
    }
  });
  it("con el GLB humanoide cargado, el camino viejo se conserva: arma y alcance siguen cerrando", () => {
    const sp = mk("spider");
    (sp as unknown as { model?: unknown }).model = { humanoid: true };
    expect(gateOf(sp)(1.6)).toBe(meleeWindOf("spider")); // (como antes de este arreglo)
    expect(gateOf(sp)(17)).toBe(0);
    sp.dispose();
    const gu = mk("gunner");
    (gu as unknown as { model?: unknown }).model = { humanoid: true };
    expect(gateOf(gu)(1.6)).toBe(0);
    gu.dispose();
  });
  it("semillas 1/42/1999: ejecutado == declarado en barrido de kinds y alcances de datos", () => {
    const keys = Object.keys(KINDS);
    const cache = new Map<string, Dummy>();
    const get = (k: string) => { let d = cache.get(k); if (!d) { d = mk(k); cache.set(k, d); } return d; };
    const wavesRange = (key: string) => {
      const rg = (data.ranged as Record<string, { range: number }>)[key];
      return rg?.range ?? (KINDS[key].shape === "roller" ? 1.4 : KINDS[key].shape === "hound" ? 2.1 : data.attackRange);
    };
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed);
      for (let i = 0; i < 30; i++) {
        const key = keys[Math.floor(r() * keys.length)];
        const range = r() < 0.7 ? wavesRange(key) : [1.3, 2.6, 2.7, 10][Math.floor(r() * 4)];
        const open = !!humanoidFor(key) && !KINDS[key].gun && range <= 2.6;
        expect(gateOf(get(key))(range), `s${seed} ${key} r=${range}`).toBe(open ? declaredWind(key) : 0);
      }
    }
    for (const d of cache.values()) d.dispose();
  });
});

describe("tabla e intactos citados", () => {
  it("meleeWindOf cumple la tabla declarada y el suelo WARN_MIN en los 41 kinds", () => {
    expect(Object.keys(KINDS)).toHaveLength(41);
    for (const k of Object.keys(KINDS)) {
      expect(meleeWindOf(k), k).toBe(declaredWind(k));
      expect(meleeWindOf(k), k).toBeGreaterThanOrEqual(WARN_MIN);
    }
  });
  it("el consumidor del wind y el telégrafo de rol siguen donde estaban", () => {
    expect(srcDummies.includes("this.meleeWind(c.range)")).toBe(true); // dummies.ts:2104 (ahora :2105)
    expect(srcDummies.includes("onWind?.(wind, melee)")).toBe(true);
    expect(srcDummies.includes("this.windT -= dt")).toBe(true);
    for (const t of ["press", "flank", "cover", "snipe", "shield", "heal", "support"] as const) {
      const tg = roleTelegraph(t);
      expect(tg.wind, t).toBe(TELEGRAPH_SECONDS);
      expect(tg.pose && tg.cue, t).toBeTruthy();
    }
  });
});
