// E06: soldados cibernéticos (fusilero, pistolero, escopetero): patrón de disparo propio, estela y fogonazo en lugar
// de la línea del artillero, y presencia moderada en oleadas, incursiones y la campaña ProcNet.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import data from "../src/data/waves.json";
import { GUNMEN, GUNMAN, gunmanOf, pelletAngles } from "../src/game/gunmen";
import { KINDS, enemyWeapon } from "../src/game/dummies";
import { extraWave } from "../src/game/waves";
import { rng, roomEnemies } from "../src/game/raidgen";
import { coreWave } from "../src/game/defense";
import { HAND_LEVELS } from "../src/game/procnetlevels";

const ranged = data.ranged as Record<string, { range: number; interval: number; orbSpeed: number; orbDamage: number }>;
const burstDps = (k: string) => { const g = GUNMAN[k as keyof typeof GUNMAN], r = ranged[k]; return (g.shots * g.pellets * r.orbDamage) / r.interval; };

describe("soldados cibernéticos (E06)", () => {
  it("están registrados como tipos armados con el arma de su variante", () => {
    for (const k of GUNMEN) {
      expect(KINDS[k as keyof typeof KINDS], k).toBeTruthy();
      expect(enemyWeapon(k)).toBe(GUNMAN[k].weapon);
      expect((data.speed as Record<string, number>)[k], `${k}: velocidad`).toBeGreaterThan(0);
      expect((data.damage as Record<string, number>)[k], `${k}: golpe`).toBeGreaterThan(0);
      expect(ranged[k], `${k}: ranged`).toBeTruthy();
    }
    expect(gunmanOf("gunner")).toBeNull();
    expect(gunmanOf("cyberrifle")).toBe(GUNMAN.cyberrifle);
  });

  it("cada variante dispara con un patrón distinto", () => {
    const { cyberrifle: r, cyberpistol: p, cybershotgun: s } = GUNMAN;
    expect(r.shots).toBeGreaterThan(p.shots); expect(r.shots).toBeGreaterThan(1);
    expect(p.gap).toBeGreaterThan(r.gap); // (pistola: tiros más pausados dentro de la andanada, pero andanada más frecuente)
    expect(ranged.cyberpistol.interval).toBeLessThan(ranged.cyberrifle.interval);
    expect(s.pellets).toBeGreaterThanOrEqual(5); expect(s.spread).toBeGreaterThan(0.2);
    expect(ranged.cybershotgun.range).toBeLessThan(ranged.cyberpistol.range);
    expect(ranged.cyberpistol.range).toBeLessThan(ranged.cyberrifle.range);
    expect(pelletAngles(s)).toHaveLength(s.pellets);
    expect(Math.min(...pelletAngles(s))).toBeCloseTo(-s.spread / 2); expect(Math.max(...pelletAngles(s))).toBeCloseTo(s.spread / 2);
    expect(pelletAngles(r)).toEqual([0]);
    expect(new Set(GUNMEN.map((k) => GUNMAN[k].weapon)).size).toBe(3);
    expect(new Set(GUNMEN.map((k) => GUNMAN[k].tracer.color)).size).toBe(GUNMEN.length); // (estela propia por variante)
  });

  it("el daño por andanada es moderado: por debajo del francotirador y del orden del artillero", () => {
    const gunner = (3 * ranged.gunner.orbDamage) / ranged.gunner.interval;
    for (const k of GUNMEN) {
      expect(ranged[k].orbDamage, `${k}: bala`).toBeLessThan(ranged.sniper.orbDamage / 4);
      expect(burstDps(k), `${k}: dps`).toBeLessThanOrEqual(gunner * (k === "cyberelite" ? 2.2 : 1.6)); // (el cyelite pega algo más que el raso)
      expect(burstDps(k), `${k}: dps`).toBeGreaterThan(gunner * 0.5);
    }
  });

  it("entran en las oleadas generadas con peso moderado (el raso, el más numeroso)", () => {
    for (const n of [1, 3, 6, 10]) {
      const w = extraWave(n, 1);
      expect(w.cyberrifle, `n=${n}`).toBeGreaterThanOrEqual(1);
      const total = Object.values(w).reduce((a, b) => a + b, 0);
      for (const k of GUNMEN) expect((w[k] ?? 0) / total, `${k}: peso de la oleada`).toBeLessThan(0.45);
    }
    expect(extraWave(2, 1).cyberpistol).toBeGreaterThanOrEqual(1);
    expect(extraWave(3, 1).cybershotgun).toBeGreaterThanOrEqual(1);
    expect(extraWave(1, 1).cybershotgun).toBeUndefined();
  });

  it("son la tropa de las salas de incursión: el raso domina y capitán y élite pesan poco", () => {
    // (E12: sustituyen a los maniquíes, así que ya no son «presencia moderada»; se mantiene el equilibrio de roles)
    const r = rng(11), seen: Record<string, number> = {}; let total = 0;
    for (let i = 0; i < 400; i++) for (const k of roomEnemies(r, 2, 6, 3)) { seen[k] = (seen[k] ?? 0) + 1; total++; }
    for (const k of GUNMEN) expect(seen[k] ?? 0, k).toBeGreaterThan(0);
    expect(seen.cyberpistol / total, "raso: el más numeroso").toBeGreaterThan(0.15);
    expect(((seen.cyberelite ?? 0) + (seen.cybercaptain ?? 0)) / total, "élite y capitán: peso de aparición bajo").toBeLessThan(0.15);
  });

  it("salen en la defensa del núcleo y en niveles de la campaña ProcNet", () => {
    const r = rng(5), out = new Set<string>();
    for (let w = 1; w <= 30; w++) for (const k of coreWave(w, r)) out.add(k);
    for (const k of GUNMEN) expect(out.has(k), `defensa: ${k}`).toBe(true);
    const campaign = new Set(HAND_LEVELS.flatMap((l) => l.rooms.flatMap((room) => room.enemies)));
    for (const k of GUNMEN) expect(campaign.has(k), `campaña: ${k}`).toBe(true);
  });
});
