// Minas del francotirador: la detonación por proximidad respeta la altura (MELEE_MAX_DY, el mismo margen del
// cuerpo a cuerpo) y la línea de visión desde la mina a ras de suelo hasta el jugador (mismo patrón que la onda
// del núcleo en waves.ts: `segmentBlocked(_va.set(x, 0.06, z), _vb.set(pl.x, pl.y, pl.z))`).
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MELEE_MAX_DY } from "../src/game/enemyai";
import { setBlockers } from "../src/game/projblock";
import { Waves, type WaveEvents } from "../src/game/waves";

function arena(player: THREE.Vector3) {
  const scene = new THREE.Scene(), onPlayerHit = vi.fn();
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), ev);
  return { w, onPlayerHit, scene };
}
function addMine(a: ReturnType<typeof arena>, x: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.5, 24), new THREE.MeshBasicMaterial());
  a.scene.add(mesh);
  (a.w as unknown as { mines: unknown[] }).mines.push({ at: new THREE.Vector3(x, 0, z), r: 2.6, dmg: 40, arm: 0, t: 18, mesh });
}
const mineCount = (w: Waves) => (w as unknown as { mines: unknown[] }).mines.length;
afterEach(() => setBlockers([]));

describe("minas del francotirador: altura y línea de visión", () => {
  it("jugador más de MELEE_MAX_DY por encima (bajo una pasarela) no la detona ni recibe daño; a ras de suelo sí", () => {
    const hi = arena(new THREE.Vector3(0.5, MELEE_MAX_DY + 0.8, 0)); addMine(hi, 0, 0); hi.w.update(1 / 60);
    expect(hi.onPlayerHit).not.toHaveBeenCalled();
    expect(mineCount(hi.w)).toBe(1); // (sigue armada: no estalla desde abajo)
    hi.w.stop();

    const lo = arena(new THREE.Vector3(0.5, 0, 0)); addMine(lo, 0, 0); lo.w.update(1 / 60);
    expect(lo.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    expect(mineCount(lo.w)).toBe(0);
    lo.w.stop();
  });

  it("una pared entre la mina y el jugador a ras de suelo impide detonación y daño; sin pared sí estalla", () => {
    setBlockers([new THREE.Box3(new THREE.Vector3(-2, 0, 0.6), new THREE.Vector3(2, 2, 0.8))]);
    const con = arena(new THREE.Vector3(0, 0, 1.0)); addMine(con, 0, 0); con.w.update(1 / 60);
    expect(con.onPlayerHit).not.toHaveBeenCalled();
    expect(mineCount(con.w)).toBe(1);
    con.w.stop();

    setBlockers([]);
    const sin = arena(new THREE.Vector3(0, 0, 1.0)); addMine(sin, 0, 0); sin.w.update(1 / 60);
    expect(sin.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    expect(mineCount(sin.w)).toBe(0);
    sin.w.stop();
  });
});
