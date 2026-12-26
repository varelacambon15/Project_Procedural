// Explosiones de orbe en vuelo (virote del granadero y orbes con boom): el daño al jugador respeta cobertura con
// `segmentBlocked` desde el punto de estallido —la posición 3D real del orbe o de la pared donde impacta— hasta el
// jugador (misma pareja que el strike en waves.ts: `segmentBlocked(…, _vb.set(pl.x, pl.y, pl.z))`).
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
/** Lanza el virote del granadero (orb con boom) desde `from` hacia el jugador y vuela hasta que estalla. */
function virote(w: Waves, from: THREE.Vector3) {
  const d = w.spawnAt("cybergrenadier", from);
  (w as unknown as { bolt(d: unknown, speed: number, dmg: number, boom: number): void }).bolt(d, 30, 16, 3);
  for (let i = 0; i < 30; i++) w.update(1 / 60);
}
afterEach(() => setBlockers([]));

describe("explosiones de orbe: línea de visión en el daño", () => {
  it("pared fina entre el punto de estallido y el jugador: no daña; sin pared sí daña (mismo radio)", () => {
    setBlockers([new THREE.Box3(new THREE.Vector3(-2, 0, 0.6), new THREE.Vector3(2, 2, 0.75))]);
    const con = arena(new THREE.Vector3(0, 0, 1.5));
    virote(con.w, new THREE.Vector3(0, 0, -4));
    expect(con.onPlayerHit).not.toHaveBeenCalled();
    con.w.stop();

    setBlockers([]);
    const sin = arena(new THREE.Vector3(0, 0, 1.5));
    virote(sin.w, new THREE.Vector3(0, 0, -4));
    expect(sin.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    sin.w.stop();
  });

  it("torreta tras pared fina: el estallido no la daña; sin pared sí (mismo radio)", () => {
    const turret = createTurretTarget("turret", new THREE.Vector3(0, 0, -1)), eye = new THREE.Vector3(0, 1.3, 12);
    const boom = (w: Waves) => (w as unknown as { blast(at: THREE.Vector3, r: number, dmg: number, eye: THREE.Vector3, turret?: unknown): void }).blast(new THREE.Vector3(0, 0.5, 1.5), 3, 40, eye, turret);
    setBlockers([new THREE.Box3(new THREE.Vector3(-2, 0, 0.6), new THREE.Vector3(2, 2, 0.75))]);
    const con = arena(new THREE.Vector3(0, 0, 12));
    boom(con.w);
    expect(turret.hp).toBe(180);
    con.w.stop();

    setBlockers([]);
    const sin = arena(new THREE.Vector3(0, 0, 12));
    boom(sin.w);
    expect(turret.hp).toBeLessThan(180);
    sin.w.stop();
  });

  it("fuera de radio sigue sin dañar aunque no haya pared", () => {
    const lejos = arena(new THREE.Vector3(0, 0, 12));
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.15), new THREE.MeshBasicMaterial());
    mesh.position.set(8, 1.2, 6);
    (lejos.w as unknown as { orbs: unknown[] }).orbs.push({ mesh, v: new THREE.Vector3(), t: 0.02, dmg: 40, boom: 2.6, core: false });
    lejos.w.update(0.05);
    expect(lejos.onPlayerHit).not.toHaveBeenCalled();
    lejos.w.stop();
  });

  it("jugador de pie sobre una plataforma con LOS clara: sí daña; con la losa de lado, no", () => {
    // Bloque-collider con la cara superior exactamente a la altura de los pies del jugador (player.ts pega pos.y al suelo).
    setBlockers([new THREE.Box3(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 1, 2))]);
    const encima = arena(new THREE.Vector3(0, 1, 1.7));
    virote(encima.w, new THREE.Vector3(0, 0, 5)); // el virote pasa por encima del bloque y estalla en el cuerpo
    expect(encima.onPlayerHit).toHaveBeenCalledWith(expect.any(Number), "explosive");
    encima.w.stop();

    // Control: estallido bajo la losa con el jugador encima; el segmento la corta y no cruza.
    const slab = new THREE.Box3(new THREE.Vector3(-2, 0.8, 0.5), new THREE.Vector3(2, 1, 2.5));
    setBlockers([slab]);
    const bajo = arena(new THREE.Vector3(0, 1, 1.5));
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.15), new THREE.MeshBasicMaterial());
    mesh.position.set(0, 0.4, 1.5);
    (bajo.w as unknown as { orbs: unknown[] }).orbs.push({ mesh, v: new THREE.Vector3(), t: 0.02, dmg: 40, boom: 2.6, core: false });
    bajo.w.update(0.05);
    expect(bajo.onPlayerHit).not.toHaveBeenCalled();
    bajo.w.stop();
  });
});