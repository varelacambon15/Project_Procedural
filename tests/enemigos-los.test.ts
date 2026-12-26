// Línea de visión de enemigos: ni el cuerpo a cuerpo ni las curas atraviesan coberturas.
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dummy } from "../src/game/dummies";
import { setBlockers } from "../src/game/projblock";
import { Waves, type WaveEvents } from "../src/game/waves";
import { createTurretTarget, type TurretTarget } from "../src/game/turrets";

const box = (x: number, z: number, w: number, h: number, d: number) => new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h, z + d / 2));
function arena(player: THREE.Vector3) {
  const scene = new THREE.Scene(), onPlayerHit = vi.fn();
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), ev);
  return { w, onPlayerHit, scene };
}
afterEach(() => { setBlockers([]); Dummy.spotDelay = 0; });

describe("enemigos: ataques y curas con línea de visión", () => {
  it("cuerpo a cuerpo no golpea a través de una caja, y sí pega con la línea libre", () => {
    setBlockers([]);
    const P = new THREE.Vector3(0, 0, 1.2), a = arena(P), d = a.w.spawnAt("cyberblade", new THREE.Vector3(0, 0, 0));
    for (let i = 0; i < 120; i++) { a.w.update(1 / 60); d.update(1 / 60, new THREE.PerspectiveCamera(), 800, 600); }
    expect(a.onPlayerHit).toHaveBeenCalled();
    a.w.stop(); a.onPlayerHit.mockClear();

    setBlockers([box(0, 0.6, 2, 1.6, 0.6)]);
    const b = arena(P), e = b.w.spawnAt("cyberblade", new THREE.Vector3(0, 0, 0));
    for (let i = 0; i < 120; i++) { b.w.update(1 / 60); e.update(1 / 60, new THREE.PerspectiveCamera(), 800, 600); }
    expect(b.onPlayerHit).not.toHaveBeenCalled();
    expect(e.seesPlayer).toBe(false);
    b.w.stop();
  });

  it("médico y reparador no curan a un aliado tras una pared y sí al que ven", () => {
    setBlockers([box(0, 2, 2.4, 2, 0.6)]);
    const a = arena(new THREE.Vector3(0, 0, 12)), medic = a.w.spawnAt("medic", new THREE.Vector3(0, 0, 0));
    const hidden = a.w.spawnAt("cyberpistol", new THREE.Vector3(0, 0, 4)), seen = a.w.spawnAt("cyberpistol", new THREE.Vector3(5, 0, 4));
    for (const d of [hidden, seen]) { const l = d.layers[d.layers.length - 1]; l.value = l.max * 0.5; }
    const pick = (a.w as unknown as { healTarget(d: Dummy, reach?: number): Dummy | null }).healTarget.bind(a.w);
    // (el más herido está tras la pared, pero no se cura; el visible es el siguiente candidato)
    const hl = hidden.layers[hidden.layers.length - 1], sl = seen.layers[seen.layers.length - 1];
    hl.value = hl.max * 0.2; sl.value = sl.max * 0.5;
    expect(pick(medic)).toBe(seen);
    // (sin el bloqueo, gana el más herido)
    setBlockers([]);
    expect(pick(medic)).toBe(hidden);
    a.w.stop();
  });

  it("médico con el jugador tras una pared sigue curando al aliado herido que ve", () => {
    // (pared solo entre médico y jugador: el aliado visible queda de lado; con retardo de aviso >0 el spotT debe acumular)
    setBlockers([box(0, 4, 2.4, 2, 0.6)]);
    Dummy.spotDelay = 0.3;
    const P = new THREE.Vector3(0, 0, 8), a = arena(P), medic = a.w.spawnAt("medic", new THREE.Vector3(0, 0, 0));
    const ally = a.w.spawnAt("cyberpistol", new THREE.Vector3(3, 0, 2));
    medic.chase!.speed = 0; // (se queda tras la pared: no rodea al jugador para recuperar ángulo)
    const l = ally.layers[ally.layers.length - 1]; l.value = l.max * 0.5;
    const before = l.value;
    for (let i = 0; i < 120; i++) medic.update(1 / 60, new THREE.PerspectiveCamera(), 800, 600);
    expect(medic.seesPlayer).toBe(false); // (no ve al jugador, pero cura al aliado visible)
    expect(l.value).toBeGreaterThan(before);
    a.w.stop();
  });

  it("torreta: el blanco previo pierde la retención tras un muro y la conserva con la línea libre", () => {
    setBlockers([]);
    const a = arena(new THREE.Vector3(0, 0, 20)), turret = createTurretTarget("turret", new THREE.Vector3(0, 0, -2));
    a.w.turrets = () => [turret];
    const e = a.w.spawnAt("cyberpistol", new THREE.Vector3(0, 0, 0));
    const pick = (a.w as unknown as { turretTarget(d: Dummy): TurretTarget | null }).turretTarget.bind(a.w);
    const tick = (n: number) => { for (let i = 0; i < n; i++) a.w.update(1 / 60); }; // (>0,2 s: caduca la caché del blanco)
    expect(pick(e)).toBe(turret);
    tick(30);
    expect(pick(e)).toBe(turret); // (sin muro: la retención sigue)
    setBlockers([box(0, -1, 4, 2.4, 0.6)]);
    tick(30);
    expect(pick(e)).toBeNull(); // (con muro entre medias deja de ser blanco aunque era el previo)
    setBlockers([]);
    tick(30);
    expect(pick(e)).toBe(turret); // (al volver la LOS se vuelve a elegir)
    a.w.stop();
  });
});
