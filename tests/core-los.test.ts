// Auditoría Bloque D (jefes): el láser y la onda del Núcleo no dañan a través de muros ni pilares (línea de visión
// real con `segmentBlocked`, el mismo criterio que los orbes de los módulos) y el aviso wipeAdds de la muerte llega
// una vez. Patrón enemigos-los/superplus-los: montaje real de CoreBossFight con muñeco falso y `setBlockers`.
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setBlockers } from "../src/game/projblock";
import { CoreBossFight, type CoreFightWorld } from "../src/game/waves";
import { CORE, type CoreAttack, type CoreBossState } from "../src/game/coreboss";
import type { Dummy } from "../src/game/dummies";

const caja = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));

/** Monta la pelea del Núcleo con un muñeco falso (solo lo que toca la pelea) y el mundo del juego grabado. */
function rig(player: THREE.Vector3) {
  const scene = new THREE.Scene();
  const core = {
    layers: [{ max: 1000 }], health: 1000, alive: true,
    group: { position: new THREE.Vector3(0, CORE.centreLow - CORE.radius, 0) },
    hitboxes: [], invulnerable: false, openK: 0, flyY: 0, charge: 0,
  } as unknown as Dummy;
  const hit = vi.fn(), summon = vi.fn(), wipeAdds = vi.fn();
  const w: CoreFightWorld = { player: () => player, hit, spawnModule: () => null, summon, wipeAdds, announce: vi.fn(), radius: 14 };
  const f = new CoreBossFight(scene, core, w, 7);
  return { f, hit, summon, wipeAdds, st: (f as unknown as { state: CoreBossState }).state };
}

afterEach(() => setBlockers([]));

describe("láser del Núcleo: no daña a través de pilares", () => {
  it("con un pilar entre el núcleo y el jugador no hay daño; sin pilar pega con el daño de siempre (16)", () => {
    // Un solo update(0.26): el tick de daño salta (laserTick 0,26 ≥ 0,25) y el haz lleva barrido 0,26·laserRate;
    // el jugador se coloca exactamente sobre el haz en ese instante, a 3,5 m del núcleo.
    const ang = 0.26 * CORE.laserRate;
    const P = new THREE.Vector3(3.5 * Math.cos(ang), 0, 3.5 * Math.sin(ang));
    const laser: CoreAttack = { kind: "laser", stage: "fire", t: 0, angle: 0, sweep: Math.PI, dir: 1, beams: 1, gap: 0, radius: 0, max: 0 };

    setBlockers([caja(1.5, 0, 0.15, 1.9, 3, 0.55)]); // pilar de sala de jefes (0→3 m) entre el núcleo y el jugador
    const a = rig(P);
    a.st.attack = { ...laser };
    a.f.update(0.26);
    expect(a.hit).not.toHaveBeenCalled();

    setBlockers([]); // control: la misma situación sin pilar sigue pegando (16, daño intacto)
    const b = rig(P);
    b.st.attack = { ...laser };
    b.f.update(0.26);
    expect(b.hit).toHaveBeenCalledWith(16, "orb");
  });
});

describe("onda del Núcleo: no atraviesa muros", () => {
  it("el anillo no daña tras un muro; a la vista pega (42) y el salto sigue librando", () => {
    const P = new THREE.Vector3(6, 0, 0); // a 6 m del núcleo (0,0,0)
    const wave: CoreAttack = { kind: "wave", stage: "fire", t: (6 - 0.05) / CORE.waveSpeed, angle: Math.PI, sweep: 0, dir: 1, beams: 0, gap: CORE.waveGap, radius: 0, max: CORE.waveMax };

    setBlockers([caja(2.8, 0, -0.4, 3.2, 3, 0.4)]); // muro entre el centro de la sala y el jugador
    const a = rig(P);
    a.st.attack = { ...wave };
    a.f.update(0.01); // el frente llega a ~6,04 m: |6 − 6,04| < 0,7
    expect(a.hit).not.toHaveBeenCalled();

    setBlockers([]); // control: a la vista pega con el daño de siempre (42, intacto)
    const b = rig(P);
    b.st.attack = { ...wave };
    b.f.update(0.01);
    expect(b.hit).toHaveBeenCalledWith(42, "explosive");

    setBlockers([caja(2.8, 0, -0.4, 3.2, 3, 0.4)]);
    const c = rig(new THREE.Vector3(6, 0.7, 0)); // (criterio de altura intacto: en el aire el anillo pasa por debajo)
    c.st.attack = { ...wave };
    c.f.update(0.01);
    expect(c.hit).not.toHaveBeenCalled();
  });
});

describe("muerte del Núcleo: única vía de wipeAdds", () => {
  it("al morir el núcleo se avisa wipeAdds una vez (evento «dead» → killAll), sin invocaciones ni daño en ese camino", () => {
    const a = rig(new THREE.Vector3(6, 0, 0));
    a.st.hp = 0;
    a.f.update(0.016);
    expect(a.wipeAdds).toHaveBeenCalledTimes(1);
    expect(a.summon).not.toHaveBeenCalled();
    expect(a.hit).not.toHaveBeenCalled();
  });
});