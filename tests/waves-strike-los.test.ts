// Explosiones de strike (bomba, andanada del mech y granada del comandante): el daño final al jugador respeta
// cobertura con `segmentBlocked` desde el punto de impacto a ras de suelo hasta el jugador (misma pareja que la
// onda del núcleo en waves.ts: `segmentBlocked(_va.set(x, 0.06, z), _vb.set(pl.x, pl.y, pl.z))`).
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setBlockers } from "../src/game/projblock";
import { createTurretTarget } from "../src/game/turrets";
import { Waves, type WaveEvents } from "../src/game/waves";

function arena(player: THREE.Vector3) {
  const scene = new THREE.Scene(), onPlayerHit = vi.fn();
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), ev);
  return { w, onPlayerHit, scene };
}
/** Lanza el strike (el mismo camino que usan bomba, andanada y granada) y lo hace estallar en el siguiente update. */
function blastStrike(w: Waves, at: THREE.Vector3) {
  (w as unknown as { strike(at: THREE.Vector3, r: number, t: number, dmg: number): void }).strike(at, 2.6, 0.02, 40);
  w.update(0.05);
}
afterEach(() => setBlockers([]));

describe("explosiones de strike: línea de visión en el daño", () => {
  it("pared fina entre el punto de impacto y el jugador: no daña; sin pared sí daña", () => {
    setBlockers([new THREE.Box3(new THREE.Vector3(-2, 0, 0.6), new THREE.Vector3(2, 2, 0.75))]);
    const con = arena(new THREE.Vector3(0, 0, 1.5)); blastStrike(con.w, new THREE.Vector3(0, 0, 0));
    expect(con.onPlayerHit).not.toHaveBeenCalled();
    con.w.stop();

    setBlockers([]);
    const sin = arena(new THREE.Vector3(0, 0, 1.5)); blastStrike(sin.w, new THREE.Vector3(0, 0, 0));
    expect(sin.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    sin.w.stop();
  });

  it("fuera de radio sigue sin dañar aunque no haya pared", () => {
    const lejos = arena(new THREE.Vector3(0, 0, 2.6)); blastStrike(lejos.w, new THREE.Vector3(0, 0, 0));
    expect(lejos.onPlayerHit).not.toHaveBeenCalled();
    lejos.w.stop();
  });

  it("torreta y núcleo tras pared fina: el strike no los daña; sin pared sí", () => {
    const turret = createTurretTarget("turret", new THREE.Vector3(0, 0, -1)), coreHit = vi.fn();
    const golpe = (w: Waves) => {
      w.core = { pos: new THREE.Vector3(1, 0, 0.2), targets: () => true, hit: coreHit };
      (w as unknown as { strike(at: THREE.Vector3, r: number, t: number, dmg: number, from?: THREE.Vector3, turret?: unknown, core?: boolean): void }).strike(new THREE.Vector3(0, 0, 1.5), 3, 0.02, 40, undefined, turret, true);
      w.update(0.05);
    };
    setBlockers([new THREE.Box3(new THREE.Vector3(-2, 0, 0.6), new THREE.Vector3(2, 2, 0.75))]);
    const con = arena(new THREE.Vector3(0, 0, 12));
    golpe(con.w);
    expect(turret.hp).toBe(180); expect(coreHit).not.toHaveBeenCalled();
    con.w.stop();

    setBlockers([]);
    const sin = arena(new THREE.Vector3(0, 0, 12));
    golpe(sin.w);
    expect(turret.hp).toBeLessThan(180); expect(coreHit).toHaveBeenCalled();
    sin.w.stop();
  });

  it("jugador de pie sobre una plataforma con LOS clara: sí daña; con el bloque de lado, no", () => {
    // Bloque-collider con la cara superior exactamente a la altura de los pies del jugador (player.ts pega pos.y al suelo).
    setBlockers([new THREE.Box3(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 1, 2))]);
    const encima = arena(new THREE.Vector3(0, 1, 1.9));
    blastStrike(encima.w, new THREE.Vector3(0, 0, 3.5)); // explosión junto al bloque, jugador a la vista
    expect(encima.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    encima.w.stop();

    // Control: explosión bajo el bloque con el jugador encima; el segmento lo corta y no cruza.
    const bajo = arena(new THREE.Vector3(0, 1, 1.9));
    blastStrike(bajo.w, new THREE.Vector3(0, 0, 1));
    expect(bajo.onPlayerHit).not.toHaveBeenCalled();
    bajo.w.stop();
  });
});
