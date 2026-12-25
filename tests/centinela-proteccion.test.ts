// Centinela de protección (C1): el aura reduce el daño de los aliados cercanos mientras el centinela vive.
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { Dummy, SENTINEL_GUARD_MULT, SENTINEL_GUARD_RADIUS } from "../src/game/dummies";
import { Waves, type WaveEvents } from "../src/game/waves";

const abiertas: Waves[] = [];
afterEach(() => { while (abiertas.length) abiertas.pop()!.stop(); });
function arena() {
  const w = new Waves(new THREE.Scene(), [], { appendChild: () => {} } as unknown as HTMLElement, () => new THREE.Vector3(0, 0, 60), () => {},
    { onWaveEnd() {}, onAllDone() {}, onPlayerHit() {} } as unknown as WaveEvents);
  abiertas.push(w);
  return w;
}
const hit = (d: Dummy, amount: number) => d.damage(amount, null, false, d.center);

describe("centinela: aura de protección a aliados cercanos", () => {
  it("aliado en radio recibe reducido; fuera o sin centinela, normal; el centinela no se reduce a sí mismo", () => {
    const w = arena(), solo = w.spawnAt("cyberpistol", new THREE.Vector3(20, 0, 0));
    expect(hit(solo, 40)).toBeCloseTo(40);

    const centinela = w.spawnAt("sentinel", new THREE.Vector3(0, 0, 0));
    const cerca = w.spawnAt("cyberpistol", new THREE.Vector3(SENTINEL_GUARD_RADIUS - 1, 0, 0));
    expect(hit(cerca, 40)).toBeCloseTo(40 * SENTINEL_GUARD_MULT);
    const lejos = w.spawnAt("cyberpistol", new THREE.Vector3(SENTINEL_GUARD_RADIUS + 1, 0, 0));
    expect(hit(lejos, 40)).toBeCloseTo(40);
    expect(hit(centinela, 40)).toBeCloseTo(40);
  });

  it("al morir el centinela, el aliado vuelve a recibir el daño normal", () => {
    const w = arena(), centinela = w.spawnAt("sentinel", new THREE.Vector3(0, 0, 0));
    const aliado = w.spawnAt("cyberpistol", new THREE.Vector3(2, 0, 0));
    expect(hit(aliado, 20)).toBeCloseTo(20 * SENTINEL_GUARD_MULT);
    expect(centinela.alive).toBe(true);
    hit(centinela, 1e9);
    expect(centinela.alive).toBe(false);
    expect(hit(aliado, 20)).toBeCloseTo(20);
  });
});
