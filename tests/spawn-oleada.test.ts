// Spawn de oleada cableado al criterio de aparicion-justa: Waves.spawn (waves.ts:205) elige el punto con
// pickSpawnOnLine (spawnpoint.ts, garantiza >=6 m o el extremo mas lejano); la cola y los conteos no cambian.
import "./cortesdom";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Waves, extraWave } from "../src/game/waves";
import { pickSpawnOnLine } from "../src/game/spawnpoint";
import { rng } from "../src/game/raidgen";
import data from "../src/data/waves.json";

const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const W2 = data.spawnWidth / 2, Z = data.spawnZ;

describe("criterio de aparicion-justa consumido por la linea de oleadas", () => {
  it("jugador sobre la linea y muestras pegadas: manda el extremo mas lejano (>=6 m)", () => {
    const p = pickSpawnOnLine(-W2, W2, Z, { x: 0, z: Z }, () => 0.5, 6);
    expect(p.dist).toBeGreaterThanOrEqual(6);
    expect(Math.abs(p.x)).toBe(W2);
    expect(p.z).toBe(Z);
  });
  it("semillas 1/42/1999: siempre en la linea, en el segmento y a >=6 m, sea donde sea el jugador", () => {
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed);
      for (let i = 0; i < 20; i++) {
        const player = i % 2 === 0 ? { x: (r() - 0.5) * data.spawnWidth, z: Z } : { x: (r() - 0.5) * 60, z: Z + (r() - 0.5) * 40 };
        const p = pickSpawnOnLine(-W2, W2, Z, player, rng(seed * 100 + i), 6);
        expect(p.dist, `s${seed}i${i}`).toBeGreaterThanOrEqual(6);
        expect(Math.abs(p.x)).toBeLessThanOrEqual(W2);
        expect(p.z).toBe(Z);
      }
    }
  });
});

describe("Waves.spawn ejecuta el criterio (Dummy real nace a >=6 m)", () => {
  it("con el jugador en cinco sitios de la linea, ningun Dummy nace pegado ni fuera del segmento", () => {
    const spots = [{ x: 0, z: Z }, { x: -20, z: Z }, { x: 20, z: Z }, { x: 0, z: 10 }, { x: 5, z: -2 }];
    for (const pp of spots) {
      const dummies: unknown[] = [];
      const w = new Waves(new THREE.Scene(), dummies as never[], (document as unknown as { createElement: (t: string) => HTMLElement }).createElement("div"), () => new THREE.Vector3(pp.x, 0, pp.z), () => {}, { onWaveEnd: () => {}, onAllDone: () => {}, onPlayerHit: () => {} });
      (w as unknown as { spawn: (k: string) => void }).spawn("basic");
      const d = dummies[dummies.length - 1] as { group: THREE.Group };
      const pos = d.group.position;
      expect(Math.hypot(pos.x - pp.x, pos.z - pp.z), `jugador en ${pp.x},${pp.z}`).toBeGreaterThanOrEqual(6);
      expect(Math.abs(pos.x)).toBeLessThanOrEqual(W2);
      expect(pos.z).toBe(Z);
      w.stop();
    }
  });
});

describe("conteos y despacho de oleada intactos (citas)", () => {
  it("la cola se construye y se despacha igual; el ritmo es spawnInterval", () => {
    expect(/Object\.entries\(w\)/.test(srcWaves)).toBe(true);
    expect(/this\.spawn\(this\.queue\.shift\(\)!\)/.test(srcWaves)).toBe(true);
    expect(/this\.spawnT = data\.spawnInterval/.test(srcWaves)).toBe(true);
    expect(data.waves.map((w) => Object.values(w).reduce((a, b) => a + (b as number), 0))).toEqual([6, 8, 7, 8, 6]);
    expect(extraWave(1, 1).cyberpistol).toBeGreaterThan(0);
  });
  it("el cableado citado: waves usa pickSpawnOnLine y el camino viejo desaparecio; spawnAt intacto", () => {
    expect(/from "\.\/spawnpoint"/.test(srcWaves) && /pickSpawnOnLine\(/.test(srcWaves)).toBe(true);
    expect(/\(Math\.random\(\) - 0\.5\) \* data\.spawnWidth/.test(srcWaves)).toBe(false);
    expect(/spawnAt\(kind: keyof typeof KINDS, pos: THREE\.Vector3\)/.test(srcWaves)).toBe(true);
  });
});
