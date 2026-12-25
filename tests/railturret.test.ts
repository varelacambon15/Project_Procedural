// Torreta de riel (variante de torreta, oleadas): carga visible de 1,2 s (láser de aimAt), disparo único
// rápido y fuerte esquivable, cancelación con muro al disparar, enfriamiento largo y sustitución sin sumar torretas.
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import data from "../src/data/waves.json";
import { KINDS, type Dummy } from "../src/game/dummies";
import { FOE_VOICES } from "../src/game/foedefs";
import { hasKey } from "../src/i18n";
import { setBlockers } from "../src/game/projblock";
import { Waves, extraWave, type WaveEvents } from "../src/game/waves";

const ranged = data.ranged as Record<string, { range: number; interval: number; orbSpeed: number; orbDamage: number }>;
const box = (x: number, z: number, w: number, h: number, d: number) => new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h, z + d / 2));
const cam = new THREE.PerspectiveCamera();
const DT = 1 / 60;
type Aim = { d: Dummy; t: number; line: THREE.Mesh; speed: number; dmg: number };
type Orb = { dmg: number; v: THREE.Vector3 };
type Internals = { aims: Aim[]; orbs: Orb[] };

function arena(player: THREE.Vector3) {
  const scene = new THREE.Scene(), onPlayerHit = vi.fn(), onWarn = vi.fn(), onFoeShot = vi.fn();
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit, onWarn, onFoeShot } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), ev);
  return { w, scene, onPlayerHit, onWarn, onFoeShot, I: w as unknown as Internals };
}
const step = (a: ReturnType<typeof arena>, d: Dummy, n: number, each?: (t: number) => void) => {
  for (let i = 0; i < n; i++) { d.update(DT, cam, 800, 600); a.w.update(DT); each?.((i + 1) * DT); }
};
afterEach(() => { setBlockers([]); });

describe("torreta de riel: ficha y sonido reutilizados de la torreta", () => {
  it("mismo cuerpo fijo, frágil (mitad de vida), sonido de torreta y textos en es/en", () => {
    expect(KINDS.railturret.shape).toBe("turret");
    expect(KINDS.railturret.fixed).toBe(true);
    expect(KINDS.railturret.cy).toBe(KINDS.turret.cy); expect(KINDS.railturret.top).toBe(KINDS.turret.top);
    expect(KINDS.railturret.health).toBeLessThan(KINDS.turret.health);
    expect(FOE_VOICES.railturret).toEqual(FOE_VOICES.turret);
    expect(ranged.railturret.interval).toBeGreaterThan(ranged.turret.interval * 3);
    expect(ranged.railturret.orbDamage).toBeGreaterThan(ranged.turret.orbDamage * 2);
    expect(ranged.railturret.orbSpeed).toBeGreaterThan(ranged.turret.orbSpeed * 2);
    for (const l of ["es", "en"] as const) expect(hasKey(l, "dummy.railturret"), l).toBe(true);
  });
});

describe("torreta de riel: mecánica de carga y disparo", () => {
  it("carga 1,2 s con línea visible y aviso, y dispara un solo proyectil fuerte; quieto impacta", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 12), a = arena(player), d = a.w.spawnAt("railturret", new THREE.Vector3(0, 0, 0));
    let aimAt = -1, aimDone = -1, shotAt = -1, seenLine = false;
    step(a, d, 4 * 60, (t) => {
      if (aimAt < 0 && a.I.aims.length) { aimAt = t; expect(a.scene.children).toContain(a.I.aims[0].line); expect(a.I.aims[0].d).toBe(d); }
      if (aimAt >= 0 && shotAt < 0) {
        if (a.I.aims.length) seenLine = true; else { aimDone = t; shotAt = t; }
      }
    });
    expect(aimAt).toBeGreaterThan(0);
    expect(seenLine).toBe(true);
    expect(aimDone - aimAt).toBeGreaterThan(1.15); expect(aimDone - aimAt).toBeLessThan(1.27); // ~1,2 s de carga
    expect(a.onWarn.mock.calls.some((c) => c[0] === "beam" && c[2] === 1.2 && c[3] === true)).toBe(true);
    expect(shotAt).toBeGreaterThan(aimAt);
    expect(a.I.aims).toHaveLength(0);
    expect(d.shotsFired).toBe(1);
    // El proyectil ya salió (puede haber impactado en los fotogramas siguientes): un único disparo fuerte y rápido.
    expect(a.onFoeShot).toHaveBeenCalledTimes(1);
    expect(a.onFoeShot.mock.calls[0][0]).toBe(d);
    // Quieto en el punto de mira: impacta con el daño de riel (24, frente a los 7 del tiro normal de torreta).
    step(a, d, 20);
    expect(a.onPlayerHit).toHaveBeenCalledTimes(1);
    expect(a.onPlayerHit.mock.calls[0][0]).toBe(24); expect(a.onPlayerHit.mock.calls[0][1]).toBe("orb");
    a.w.stop();
  });

  it("se esquiva moviéndote: si te apartas tras el disparo, el proyectil pasa de largo", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 12), a = arena(player), d = a.w.spawnAt("railturret", new THREE.Vector3(0, 0, 0));
    let fired = false, dmg = 0, speed = 0, seenAim = false;
    step(a, d, 4 * 60, (t) => {
      if (a.I.aims.length) seenAim = true;
      if (seenAim && a.I.aims.length === 0 && !fired) {
        fired = true;
        const o = a.I.orbs[a.I.orbs.length - 1]; expect(o).toBeDefined();
        dmg = o.dmg; speed = o.v.length();
        player.x = 3; // (te apartas justo al salir el disparo)
      }
    });
    expect(fired).toBe(true);
    expect(dmg).toBe(24); expect(speed).toBeCloseTo(ranged.railturret.orbSpeed, 6);
    step(a, d, 25);
    expect(a.onPlayerHit).not.toHaveBeenCalled();
    a.w.stop();
  });

  it("con muro entre boca y objetivo al disparar, cancela sin disparar", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 12), a = arena(player), d = a.w.spawnAt("railturret", new THREE.Vector3(0, 0, 0));
    let aimed = false, cut = false;
    step(a, d, 4 * 60, (t) => {
      if (!aimed && a.I.aims.length) { aimed = true; setBlockers([box(0, 6, 4, 3, 0.3)]); } // (el muro cae a mitad de la carga)
      else if (aimed && a.I.aims.length) {
        // (la línea visible se corta en el muro, no lo atraviesa)
        const len = a.I.aims[0].line.scale.z; if (len < 6.5) cut = true;
      }
    });
    expect(aimed).toBe(true);
    expect(cut).toBe(true);
    expect(a.I.aims).toHaveLength(0);
    expect(d.shotsFired).toBe(0);
    expect(a.onFoeShot).not.toHaveBeenCalled();
    expect(a.onPlayerHit).not.toHaveBeenCalled();
    a.w.stop();
  });

  it("no enciende la línea si ya hay muro al empezar la carga", () => {
    setBlockers([box(0, 6, 4, 3, 0.3)]);
    const player = new THREE.Vector3(0, 0, 12), a = arena(player), d = a.w.spawnAt("railturret", new THREE.Vector3(0, 0, 0));
    let sawAim = false;
    step(a, d, 3 * 60, () => { if (a.I.aims.length) sawAim = true; });
    expect(sawAim).toBe(false);
    expect(d.shotsFired).toBe(0);
    expect(a.onPlayerHit).not.toHaveBeenCalled();
    a.w.stop();
  });
});

describe("torreta de riel: enfriamiento largo (la torreta normal sigue igual)", () => {
  it("5 s entre cargas: un solo disparo por ciclo", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 12), a = arena(player), d = a.w.spawnAt("railturret", new THREE.Vector3(0, 0, 0));
    const starts: number[] = []; let prev = 0, shotsBeforeSecond = -1;
    step(a, d, 12 * 60, (t) => {
      const n = a.I.aims.length;
      if (n > prev && n === 1) { starts.push(t); if (starts.length === 2) shotsBeforeSecond = d.shotsFired; }
      prev = n;
    });
    expect(starts.length).toBeGreaterThanOrEqual(2);
    expect(starts[1] - starts[0]).toBeCloseTo(ranged.railturret.interval, 1);
    expect(starts[1] - starts[0]).toBeGreaterThan(4.5);
    expect(shotsBeforeSecond).toBe(1); // (entre la 1.ª y la 2.ª carga solo hubo un disparo)
    expect(d.shotsFired).toBeGreaterThanOrEqual(2);
    a.w.stop();
  });

  it("la torreta normal no usa láser y sigue disparando a su cadencia", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 12), a = arena(player), d = a.w.spawnAt("turret", new THREE.Vector3(0, 0, 0));
    let sawAim = false;
    step(a, d, 3 * 60, () => { if (a.I.aims.length) sawAim = true; });
    expect(sawAim).toBe(false);
    expect(a.onFoeShot.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(a.onPlayerHit.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(a.onPlayerHit.mock.calls[0][0]).toBe(ranged.turret.orbDamage);
    a.w.stop();
  });
});

describe("torreta de riel: dosificación en oleadas generadas", () => {
  it("sustituye a una de cada tres torretas sin sumar torretas extra", () => {
    const old = (n: number) => (n >= 3 ? Math.floor(n / 3) : 0);
    let railWaves = 0, turretWaves = 0;
    for (let n = 1; n <= 60; n++) {
      const wave = n + data.waves.length, comp = extraWave(n, wave);
      if (wave % data.bossEvery === 0) { expect(comp.railturret).toBeUndefined(); continue; }
      const t = old(n), rail = comp.railturret ?? 0, tur = comp.turret ?? 0;
      expect(tur + rail, `generada n=${n}`).toBe(t); // (nunca suma: mismo total de torretas que antes)
      expect(rail, `generada n=${n}`).toBe(Math.floor(t / 3));
      expect(tur).toBeGreaterThanOrEqual(rail);
      if (t) turretWaves++;
      if (rail) railWaves++;
      for (const [k, c] of Object.entries(comp)) expect(c, `n=${n}: ${k}`).toBeGreaterThan(0);
      expect(comp.railturret === undefined || comp.railturret > 0).toBe(true);
    }
    expect(railWaves).toBeGreaterThan(0); // (sale de vez en cuando)
    expect(railWaves).toBeLessThan(turretWaves); // (no en todas las oleadas con torreta)
    const first = extraWave(9, 14); // (primera generada con torreta de riel: n=9 → 3 torretas → 2 + 1)
    expect(first.railturret).toBe(1); expect(first.turret).toBe(2);
    expect(extraWave(8, 13).railturret).toBeUndefined();
  });
});
