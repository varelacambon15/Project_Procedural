// Rodante artillero (Bloque C): su ráfaga de 4 al frenar a media distancia se abre en abanico horizontal de
// ANCHO CONSTANTE EN METROS (laterales ±0,35 y ±1 fijados alrededor del blanco AL ABRIR). Así el par interior
// entra en el cuerpo (0,55 m de medio ancho, projblock.ts) a cualquier distancia ≤9 m —sin banda muerta— y
// correrse ~1 m de lado esquiva casi toda la ráfaga. A más de 9 m conserva el tiro apuntado de hoy.
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import data from "../src/data/waves.json";
import { setBlockers } from "../src/game/projblock";
import { Waves, type WaveEvents } from "../src/game/waves";

const cam = new THREE.PerspectiveCamera();
const DT = 1 / 60;
const ORB_SPEED = 36, ORB_DMG = 5;

function arena(player: THREE.Vector3) {
  const scene = new THREE.Scene(), onPlayerHit = vi.fn();
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), ev);
  return { w, scene, onPlayerHit };
}
const golpes = (a: ReturnType<typeof arena>) => a.onPlayerHit.mock.calls.filter((c) => c[1] === "orb");

/** Espía los orbes lanzados y rueda la simulación `segs` segundos; `paso(n)` corre tras cada fotograma con los orbes lanzados hasta entonces. */
function rodar(a: ReturnType<typeof arena>, d: import("../src/game/dummies").Dummy, segs: number, paso?: (n: number) => void) {
  const orb = vi.spyOn(a.w as unknown as { orb: (...x: unknown[]) => unknown }, "orb");
  for (let i = 0; i < segs * 60; i++) {
    d.update(DT, cam, 800, 600);
    a.w.update(DT);
    paso?.(orb.mock.calls.length);
  }
  const llamadas = orb.mock.calls;
  orb.mockRestore();
  return llamadas;
}
/** Desvío lateral (m) de cada orbe de abanico respecto al eje hacia el jugador (jugador en x=0, rodante en el origen). */
const desvios = (llamadas: unknown[][]) => llamadas.map((c) => (c[6] as THREE.Vector3).x);
afterEach(() => setBlockers([]));

describe("rodante: ráfaga en abanico de ancho constante al frenar a media distancia", () => {
  it("los 4 orbes salen con desvíos laterales distintos y simétricos (±0,35 y ±1 m), a la velocidad y daño de waves.json", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 4), a = arena(player);
    const llamadas = rodar(a, a.w.spawnAt("gunroller", new THREE.Vector3(0, 0, 0)), 5);
    expect(llamadas.length).toBeGreaterThanOrEqual(8); // (dos ráfagas completas en 5 s)
    for (let r = 0; r < llamadas.length / 4; r++) {
      const d = desvios(llamadas.slice(4 * r, 4 * r + 4)).sort((x, y) => x - y);
      expect(d[0]).toBeCloseTo(-1, 6);
      expect(d[1]).toBeCloseTo(-0.35, 6);
      expect(d[2]).toBeCloseTo(0.35, 6);
      expect(d[3]).toBeCloseTo(1, 6);
      expect(d[1]).not.toBe(d[2]); // (distintos: no hay par apilado en el centro)
    }
    const rg = (data.ranged as Record<string, { orbSpeed: number; orbDamage: number }>).gunroller;
    expect(rg.orbSpeed).toBe(ORB_SPEED);
    expect(rg.orbDamage).toBe(ORB_DMG);
    for (const c of golpes(a)) expect(c[0]).toBe(ORB_DMG);
    a.w.stop();
  });

  it("jugador quieto y centrado recibe EXACTAMENTE el par interior (2 por ráfaga) tanto a 4 m como a 8 m: sin banda muerta", () => {
    for (const z of [4, 8]) {
      setBlockers([]);
      const player = new THREE.Vector3(0, 0, z), a = arena(player);
      const llamadas = rodar(a, a.w.spawnAt("gunroller", new THREE.Vector3(0, 0, 0)), 5);
      const ráfagas = llamadas.length / 4;
      expect(ráfagas).toBeGreaterThanOrEqual(2);
      expect(golpes(a).length).toBe(2 * ráfagas); // (interiores a ±0,35 m: dentro de 0,55; exteriores a ±1 m: fuera)
      a.w.stop();
    }
  });

  it("correrse ≥1 m de lado al abrir esquiva casi toda: ≤1 impacto por ráfaga, a 4 m y a 8 m", () => {
    for (const z of [4, 8]) {
      setBlockers([]);
      const player = new THREE.Vector3(0, 0, z), a = arena(player);
      const d = a.w.spawnAt("gunroller", new THREE.Vector3(0, 0, 0));
      let abiertos = 0;
      const llamadas = rodar(a, d, 3, (n) => {
        if (n > abiertos) { // (acaba de abrir la ráfaga: el cono queda fijado donde estaba)
          abiertos = n;
          player.x = 1.2; // (más de 1 m de lado: solo el borde exterior a 0,2 m puede rozar)
        }
      });
      const ráfagas = llamadas.length / 4;
      expect(ráfagas).toBeGreaterThanOrEqual(1);
      expect(golpes(a).length).toBeLessThanOrEqual(ráfagas);
      expect(golpes(a).length).toBeGreaterThan(0); // (el borde exterior pasa a 0,2 m del nuevo sitio: no es una esquiva vacía)
      a.w.stop();
    }
  });

  it("lejos (> 9 m) no hay abanico: disparo de hoy, orbes apuntados con la dispersión de siempre y aún pega (≥3)", () => {
    setBlockers([]);
    const player = new THREE.Vector3(0, 0, 12), a = arena(player);
    const llamadas = rodar(a, a.w.spawnAt("gunroller", new THREE.Vector3(0, 0, 0)), 5);
    expect(llamadas.length).toBeGreaterThanOrEqual(4);
    for (const c of llamadas) {
      expect(c[6]).toBeUndefined(); // (sin blanco fijo: cada orbe re-apunta al jugador, como hoy)
      expect(Math.abs(((c[3] as number) * 180) / Math.PI)).toBeLessThan(3.5); // (jitter de hoy: ±0,03 rad ≈ ±1,7°)
    }
    expect(golpes(a).length).toBeGreaterThanOrEqual(3); // (a su distancia de frenada sigue siendo una amenaza)
    a.w.stop();
  });
});