// Dron de descarga (variante de dron, oleadas): mismo cuerpo volador y frágil del dron base, acecha en altura,
// avisa y pica hacia donde estabas (solo con línea de visión); un calambrazo al contacto y asciende; si te
// apartas, falla. Sustituye a uno de cada cuatro drones sin sumar drones extra.
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import data from "../src/data/waves.json";
import { KINDS, type Dummy } from "../src/game/dummies";
import { FOE_VOICES } from "../src/game/foedefs";
import { debilidad, familia } from "../src/game/facciones";
import { hasKey } from "../src/i18n";
import { setBlockers } from "../src/game/projblock";
import { Waves, extraWave, type WaveEvents } from "../src/game/waves";

const box = (x: number, z: number, w: number, h: number, d: number) => new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h, z + d / 2));
const cam = new THREE.PerspectiveCamera();
const DT = 1 / 60;

function arena(player: THREE.Vector3) {
  const scene = new THREE.Scene(), onPlayerHit = vi.fn(), onWarn = vi.fn();
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit, onWarn } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), ev);
  return { w, scene, onPlayerHit, onWarn };
}
const step = (a: ReturnType<typeof arena>, d: Dummy, n: number, each?: () => void, dt = DT) => {
  for (let i = 0; i < n; i++) { d.update(dt, cam, 800, 600); a.w.update(dt); each?.(); }
};
afterEach(() => { setBlockers([]); });

describe("dron de descarga: ficha, familia y sonido reutilizados del dron", () => {
  it("mismo cuerpo volador, misma vida frágil y daño; sin escudos y sin disparo de esferas", () => {
    expect(KINDS.zapdrone).toEqual({ key: "zapdrone", health: 260, level: 11, shape: "drone", fly: 3.2, cy: 0, top: 0.7 });
    expect(KINDS.zapdrone.health).toBe(KINDS.drone.health);
    expect(KINDS.zapdrone.fly).toBe(KINDS.drone.fly);
    expect(KINDS.zapdrone.shield).toBeUndefined();
    expect((data.ranged as Record<string, unknown>).zapdrone).toBeUndefined(); // (no dispara esferas: pica)
    expect((data.speed as Record<string, number>).zapdrone).toBe((data.speed as Record<string, number>).drone);
    expect((data.damage as Record<string, number>).zapdrone).toBe((data.damage as Record<string, number>).drone);
  });
  it("misma voz que el dron (no hay sonido eléctrico propio que reutilizar) y familia máquina con su punto flojo", () => {
    expect(FOE_VOICES.zapdrone).toEqual(FOE_VOICES.drone);
    expect(familia("zapdrone")).toBe(familia("drone"));
    expect(debilidad("zapdrone", "electrico")).toBe(debilidad("drone", "electrico"));
    for (const l of ["es", "en"] as const) expect(hasKey(l, "dummy.zapdrone"), l).toBe(true);
  });
});

describe("dron de descarga: mecánica del picado", () => {
  it("acecha, avisa y pica con línea de visión: al contacto, un calambrazo con el daño del dron base", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 7), a = arena(player), d = a.w.spawnAt("zapdrone", new THREE.Vector3(0, 0, 0));
    let avisos = 0;
    step(a, d, 5 * 60, () => { if (a.onWarn.mock.calls.length > avisos) { avisos = a.onWarn.mock.calls.length; } });
    expect(a.onWarn).toHaveBeenCalled(); // (el amago de la carga avisa antes de picar)
    expect(a.onPlayerHit.mock.calls.length).toBeGreaterThanOrEqual(1);
    expect(a.onPlayerHit.mock.calls[0][0]).toBe(8); // (waves.json: damage.zapdrone, el mismo golpe del dron)
    expect(a.onPlayerHit.mock.calls[0][1]).toBe("melee");
    expect(d.zapDive ?? null).toBeNull(); // (tras el calambrazo suelta el picado y asciende)
    a.w.stop();
  });

  it("sin línea de visión no pica: ni calambrazo ni picado, se queda acechando", () => {
    setBlockers([box(0, 3.5, 6, 3, 0.3)]); // (muro entre el dron y el jugador)
    const player = new THREE.Vector3(0, 0, 7), a = arena(player), d = a.w.spawnAt("zapdrone", new THREE.Vector3(0, 0, 0));
    step(a, d, 6 * 60);
    expect(a.onPlayerHit).not.toHaveBeenCalled();
    expect(d.zapDive ?? null).toBeNull();
    a.w.stop();
  });

  it("a pocos fps (dt grande) el picado impacta igual: el avance horizontal se barre en subpasos de ≤0,25 m", () => {
    for (const dt of [0.1, 0.2]) {
      setBlockers([]);
      const player = new THREE.Vector3(0, 0, 7), a = arena(player), d = a.w.spawnAt("zapdrone", new THREE.Vector3(0, 0, 0));
      step(a, d, Math.ceil(6 / dt), undefined, dt);
      expect(a.onPlayerHit.mock.calls.length, `dt=${dt}: calambrazos`).toBeGreaterThanOrEqual(1);
      expect(a.onPlayerHit.mock.calls[0][0], `dt=${dt}: daño`).toBe(8);
      expect(a.onPlayerHit.mock.calls[0][1], `dt=${dt}: tipo`).toBe("melee");
      a.w.stop();
    }
  });

  it("si te apartas mientras pica, falla: no toca, suelta el picado y asciende a su altura de acecho", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 7), a = arena(player), d = a.w.spawnAt("zapdrone", new THREE.Vector3(0, 0, 0));
    let dove = false;
    step(a, d, 5 * 60, () => {
      if (d.zapDive && !dove) { dove = true; player.x = 30; } // (te apartas en cuanto arranca el picado)
    });
    expect(dove).toBe(true);
    expect(a.onPlayerHit).not.toHaveBeenCalled();
    expect(d.zapDive ?? null).toBeNull();
    step(a, d, 2 * 60);
    expect(d.group.position.y).toBeGreaterThan(2.6); // (de vuelta hacia los 3,2 m del dron)
    a.w.stop();
  });

  it("enfriamiento entre picados: los calambrazos van separados por el intervalo (3,2 s), uno por picado", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 7), a = arena(player), d = a.w.spawnAt("zapdrone", new THREE.Vector3(0, 0, 0));
    const hits: number[] = []; let t = 0;
    step(a, d, 12 * 60, () => { t += DT; if (a.onPlayerHit.mock.calls.length > hits.length) hits.push(t); });
    expect(hits.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < hits.length; i++) expect(hits[i] - hits[i - 1]).toBeGreaterThanOrEqual(2.6);
    a.w.stop();
  });
});

describe("dron de descarga: dosificación en oleadas generadas", () => {
  it("sustituye a uno de cada cuatro drones sin sumar drones extra", () => {
    const old = (n: number) => 1 + Math.floor(n / 2);
    let zapWaves = 0, droneWaves = 0;
    for (let n = 1; n <= 60; n++) {
      const wave = n + data.waves.length, comp = extraWave(n, wave);
      if (wave % data.bossEvery === 0) { expect(comp.zapdrone).toBeUndefined(); expect(comp.drone).toBeUndefined(); continue; }
      const dr = old(n), zap = comp.zapdrone ?? 0, dro = comp.drone ?? 0;
      expect(dro + zap, `generada n=${n}`).toBe(dr); // (nunca suma: mismos drones que antes)
      expect(zap, `generada n=${n}`).toBe(Math.floor(n / 4));
      expect(dro).toBeGreaterThanOrEqual(zap);
      if (dro) droneWaves++;
      if (zap) zapWaves++;
      for (const [k, c] of Object.entries(comp)) expect(c, `n=${n}: ${k}`).toBeGreaterThan(0);
    }
    expect(zapWaves).toBeGreaterThan(0); // (sale de vez en cuando)
    expect(zapWaves).toBeLessThan(droneWaves); // (no en todas las oleadas con dron)
    const first = extraWave(4, 9); // (primera generada con dron de descarga: 3 drones → 2 + 1)
    expect(first.zapdrone).toBe(1); expect(first.drone).toBe(2);
    expect(extraWave(3, 8).zapdrone).toBeUndefined();
  });
});