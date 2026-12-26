// Rodante artillero (Bloque C): su ráfaga de 4 al frenar a media distancia se abre en abanico horizontal
// (±6° y ±18°, mismos orbes y daño por orbe de hoy). A corta distancia el abanico cabe en el cuerpo
// (0,55 m de medio ancho, projblock.ts) y pega casi todo; desplazarse de lado esquiva parte; a más de
// 9 m conserva el tiro de hoy (orbes apuntados con dispersión de ±0,03 rad).
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import data from "../src/data/waves.json";
import { setBlockers } from "../src/game/projblock";
import { Waves, type WaveEvents } from "../src/game/waves";

const cam = new THREE.PerspectiveCamera();
const DT = 1 / 60;
const FAN_DIST = 9, ORB_SPEED = 36, ORB_DMG = 5;
const GRADOS = (rad: number) => (rad * 180) / Math.PI;

function arena(player: THREE.Vector3) {
  const scene = new THREE.Scene(), onPlayerHit = vi.fn();
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), ev);
  return { w, scene, onPlayerHit };
}

/** Corre la simulación n segundos; devuelve los ángulos (°) con que `orb` lanzó cada orbe de ráfaga. */
function rodar(a: ReturnType<typeof arena>, d: import("../src/game/dummies").Dummy, segs: number, mover?: (t: number) => void) {
  const orb = vi.spyOn(a.w as unknown as { orb: (...x: unknown[]) => unknown }, "orb");
  let t = 0;
  for (let i = 0; i < segs * 60; i++) {
    d.update(DT, cam, 800, 600);
    a.w.update(DT);
    mover?.(t);
    t += DT;
  }
  const angulos = orb.mock.calls.map((c) => GRADOS(c[3] as number));
  orb.mockRestore();
  return angulos;
}
const golpes = (a: ReturnType<typeof arena>) => a.onPlayerHit.mock.calls.filter((c) => c[1] === "orb");
afterEach(() => setBlockers([]));

describe("rodante: ráfaga en abanico al frenar a media distancia", () => {
  it("los 4 orbes salen con ángulos distintos y simétricos (±6° y ±18°), a la velocidad y daño de waves.json", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 4), a = arena(player);
    const d = a.w.spawnAt("gunroller", new THREE.Vector3(0, 0, 0));
    const angulos = rodar(a, d, 4);
    const ráfaga = angulos.filter((g) => Math.abs(g) > 4); // (los de abanico; el disparo suelto de hoy anda por ±1,7°)
    expect(ráfaga.length).toBeGreaterThanOrEqual(4);
    const primera = ráfaga.slice(0, 4).sort((x, y) => x - y);
    expect(primera[0]).toBeCloseTo(-primera[3], 1);
    expect(primera[1]).toBeCloseTo(-primera[2], 1);
    for (const g of primera) expect([6, 18]).toContain(Math.round(Math.abs(g)));
    const rg = (data.ranged as Record<string, { orbSpeed: number; orbDamage: number }>).gunroller;
    expect(rg.orbSpeed).toBe(ORB_SPEED);
    expect(rg.orbDamage).toBe(ORB_DMG);
    for (const c of golpes(a)) expect(c[0]).toBe(ORB_DMG);
    a.w.stop();
  });

  it("jugador quieto en el centro a corta distancia recibe la ráfaga (el abanico cabe en el cuerpo)", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 4), a = arena(player);
    const d = a.w.spawnAt("gunroller", new THREE.Vector3(0, 0, 0));
    rodar(a, d, 4);
    expect(golpes(a).length).toBeGreaterThanOrEqual(2); // (los 4 orbes apuntan a 4 m: el par interior ±0,42 m entra en 0,55)
    a.w.stop();
  });

  it("desplazarse de lado esquiva parte: de los 4 orbes disparados le pilla menos que al que se queda quieto", () => {
    setBlockers([]);
    const quieto = new THREE.Vector3(0, 0, 4), aQ = arena(quieto);
    rodar(aQ, aQ.w.spawnAt("gunroller", new THREE.Vector3(0, 0, 0)), 4);
    const anda = new THREE.Vector3(0, 0, 4), aA = arena(anda);
    // (paso normal, player.ts: 4,6 m/s; durante la primera ráfaga sigue a tiro —a ~7 m, dentro del abanico—
    //  y después sale de alcance: el corredor del abanico solo le pilla el orbe de su lado)
    rodar(aA, aA.w.spawnAt("gunroller", new THREE.Vector3(0, 0, 0)), 4, (t) => { anda.x = 4.6 * t; });
    expect(golpes(aA).length).toBeLessThan(golpes(aQ).length);
    expect(golpes(aA).length).toBeLessThan(4); // (de la ráfaga completa, esquivas parte)
    aQ.w.stop();
    aA.w.stop();
  });

  it("lejos (> 9 m) no hay abanico: disparo de hoy, orbes apuntados con la dispersión de siempre y aún pegan", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 12), a = arena(player);
    const d = a.w.spawnAt("gunroller", new THREE.Vector3(0, 0, 0));
    const angulos = rodar(a, d, 5);
    expect(angulos.length).toBeGreaterThanOrEqual(4);
    for (const g of angulos) expect(Math.abs(g)).toBeLessThan(3.5); // (jitter de hoy: ±0,03 rad ≈ ±1,7°; el abanico empieza en 6°)
    expect(golpes(a).length).toBeGreaterThanOrEqual(1); // (a su distancia de frenada sigue siendo una amenaza)
    a.w.stop();
  });
});