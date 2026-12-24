// Oleadas sanas: invariantes declarados en waves.ts/waves.json/defense.ts
// medidos por tools/olas-sanas.ts (2000 semillas).
import "./cortesdom";
import { describe, expect, it } from "vitest";
import { KINDS } from "../src/game/dummies";
import { extraWave } from "../src/game/waves";
import { coreWave } from "../src/game/defense";
import { rng } from "../src/game/raidgen";
import wavesData from "../src/data/waves.json";

const MANIQUI = new Set(["small", "basic", "large", "sturdy", "elite", "gunner"]); // waves.ts:53
// Composición tal como la toma Waves.next (waves.ts:192): diseño 1..5, luego extraWave(n, oleada).
const waveAt = (w: number): Record<string, number> =>
  (w <= wavesData.waves.length ? wavesData.waves[w - 1] : extraWave(w - wavesData.waves.length, w)) as Record<string, number>;
const total = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0);

describe("oleadas de supervivencia (waves.ts)", () => {
  it("jefe: exactamente un warden cada bossEvery oleadas y ninguno fuera (diseño y generadas)", () => {
    expect(wavesData.bossEvery).toBe(5);
    for (let w = 1; w <= 100; w++) expect(waveAt(w).warden ?? 0, `oleada ${w}`).toBe(w % 5 === 0 ? 1 : 0);
    expect(wavesData.waves[4].warden).toBe(1); // la 5.ª de diseño ya trae al jefe
  });
  it("escolta corta: el total de una oleada de jefe es menor que el de sus vecinas sin jefe", () => {
    for (let w = 10; w <= 60; w += 5) {
      expect(total(waveAt(w)), `oleada ${w}`).toBeLessThan(total(waveAt(w - 1)));
      expect(total(waveAt(w)), `oleada ${w}`).toBeLessThan(total(waveAt(w + 1)));
    }
  });
  it("tipos en KINDS, sin maniquíes ni tirador, ningún conteo a cero y ninguna oleada vacía", () => {
    for (let w = 1; w <= 100; w++) {
      const comp = waveAt(w);
      expect(total(comp), `oleada ${w} vacía`).toBeGreaterThan(0);
      for (const [k, n] of Object.entries(comp)) {
        expect(k in KINDS, `oleada ${w}: ${k}`).toBe(true);
        expect(MANIQUI.has(k), `oleada ${w}: ${k}`).toBe(false);
        expect(n, `oleada ${w}: ${k}`).toBeGreaterThan(0);
      }
    }
    expect(extraWave(3, 8).sentinel).toBeUndefined(); // antes: sentinel=0 en la generada 3
  });
  it("escalado: la secuencia generada sin jefe no decrece (total ni por tipo, salvo mech que oscila por su regla)", () => {
    let prevTotal = -1, prev = new Map<string, number>();
    for (let w = wavesData.waves.length + 1; w <= 60; w++) {
      if (w % 5 === 0) continue; // (la escolta del jefe es corta por declaración)
      const comp = waveAt(w), t = total(comp);
      expect(t, `oleada ${w}`).toBeGreaterThanOrEqual(prevTotal); prevTotal = t;
      for (const k of new Set([...prev.keys(), ...Object.keys(comp)])) {
        if (k === "mech") continue;
        expect(comp[k] ?? 0, `oleada ${w}: ${k}`).toBeGreaterThanOrEqual(prev.get(k) ?? 0);
      }
      prev = new Map(Object.entries(comp));
    }
  });
  it("mini-jefe mech: 1 solo en generadas pares desde la 4.ª y nunca en oleada de jefe", () => {
    for (let w = wavesData.waves.length + 1; w <= 100; w++) {
      const n = w - wavesData.waves.length;
      expect(waveAt(w).mech ?? 0, `oleada ${w}`).toBe(w % 5 !== 0 && n >= 4 && n % 2 === 0 ? 1 : 0);
    }
  });
  it("línea de aparición (datos) dentro de la sala de oleadas", () => {
    // world.ts wavesRoom: x ±30, z −76..−1,5. Las posiciones concretas las elige el llamador (waves.ts:205).
    expect(wavesData.spawnWidth / 2).toBeLessThanOrEqual(30);
    expect(wavesData.spawnZ).toBeGreaterThanOrEqual(-76); expect(wavesData.spawnZ).toBeLessThanOrEqual(-1.5);
  });
});

describe("oleadas de defensa (defense.ts coreWave)", () => {
  it("cada 5 un warden y ninguno fuera; longitud 8+3w (+1 jefe); sin vacías", () => {
    for (const seed of [1, 2, 3, 42, 999]) {
      const r = rng(seed); // (flujo continuo como dmode.rnd en main.ts:2505)
      for (let w = 1; w <= 40; w++) {
        const q = coreWave(w, r), boss = w % 5 === 0;
        expect(q.length, `s${seed} oleada ${w}`).toBe(8 + Math.floor(w * 3) + (boss ? 1 : 0));
        expect(q.filter((k) => k === "warden").length, `s${seed} oleada ${w}`).toBe(boss ? 1 : 0);
        expect(q.length).toBeGreaterThan(0);
      }
    }
  });
  it("todos los tipos de defensa existen en KINDS y ninguno es maniquí/tirador", () => {
    for (const seed of [1, 7, 42]) {
      const r = rng(seed);
      for (let w = 1; w <= 40; w++) for (const k of coreWave(w, r)) {
        expect(k in KINDS, `s${seed} oleada ${w}: ${k}`).toBe(true);
        expect(MANIQUI.has(k), `s${seed} oleada ${w}: ${k}`).toBe(false);
      }
    }
  });
});
