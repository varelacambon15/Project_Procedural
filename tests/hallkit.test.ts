import { CABINA, PARADAS } from "../src/game/sitios";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { losetaTapada, SUELOS_ZONA } from "../src/game/hallplano";
import { HALL, hallKitLayout, placementBox } from "../src/game/hallkit";

const layout = hallKitLayout();
const solid = layout.filter((p) => p.collide).map(placementBox);

describe("kit del hangar (80c)", () => {
  it("el suelo cubre el hall entero (losas de 4 m, salvo las que tapa entero el suelo de una zona)", () => {
    const floor = layout.filter((p) => p.piece.startsWith("suelo"));
    let tapadas = 0; for (let x = -HALL.W / 2 + 2; x < HALL.W / 2; x += 4) for (let z = 2; z < HALL.BACK; z += 4) if (losetaTapada(x, z)) { tapadas++; expect(floor.some((p) => p.pos[0] === x && p.pos[2] === z)).toBe(false); }
    expect(tapadas).toBeGreaterThan(20); expect(floor).toHaveLength((HALL.W / 4) * (HALL.BACK / 4) - tapadas);
    const bb = new THREE.Box3(); for (const p of floor) bb.union(placementBox(p));
    for (const q of SUELOS_ZONA) bb.union(new THREE.Box3(new THREE.Vector3(q.x0 - 0.12, 0, q.z0), new THREE.Vector3(q.x1 + 0.12, 0.03, q.z1 + 0.12))); // (hasta el rodapié)
    expect(bb.min.x).toBeLessThanOrEqual(-HALL.W / 2); expect(bb.max.x).toBeGreaterThanOrEqual(HALL.W / 2);
    expect(bb.min.z).toBeLessThanOrEqual(0); expect(bb.max.z).toBeGreaterThanOrEqual(HALL.BACK);
    expect(bb.max.y).toBeLessThan(0.05); // nada del suelo sobresale más de unos centímetros
  });

  it("ninguna pieza sólida tapa la puerta de la sala de mando ni toca la cabina del ascensor", () => {
    const X = HALL.W / 2;
    const doors = [
      new THREE.Box3(new THREE.Vector3(X - 1.2, 0.1, HALL.doorRight[0] + 0.05), new THREE.Vector3(X + 1, 3, HALL.doorRight[1] - 0.05)),
      new THREE.Box3(new THREE.Vector3(PARADAS.hall.x - CABINA.lado, 0.1, PARADAS.hall.z - CABINA.frente - 2), new THREE.Vector3(PARADAS.hall.x + CABINA.lado, 3, PARADAS.hall.z + CABINA.fondo)),
    ];
    for (const d of doors) expect(solid.some((b) => b.intersectsBox(d))).toBe(false);
  });

  it("deja libres los puntos de interacción y el centro decorable", () => {
    const pts: [number, number][] = [[-22.5, 15.4], [-22.3, 12], [-21.5, 1.15], [22.5, 22], [-21.6, 18.4], [-22.6, 7.5], [0, 2], [21.5, 13.2]];
    for (const [x, z] of pts) {
      const probe = new THREE.Box3(new THREE.Vector3(x - 0.4, 0.1, z - 0.4), new THREE.Vector3(x + 0.4, 1.8, z + 0.4));
      expect(solid.some((b) => b.intersectsBox(probe)), `punto ${x},${z}`).toBe(false);
    }
    const centre = new THREE.Box3(new THREE.Vector3(-16, 0.1, 8), new THREE.Vector3(16, 3, 20));
    expect(solid.some((b) => b.intersectsBox(centre))).toBe(false);
  });

  it("las paredes del kit solo entran unos centímetros en la sala", () => {
    for (const p of layout.filter((q) => q.piece.startsWith("pared"))) {
      const b = placementBox(p), X = HALL.W / 2, r = Math.round(p.rotY / (Math.PI / 2));
      // rotY 0: pared izquierda; π: derecha; −π/2: frente (z = 0); π/2: fondo (z = BACK)
      const intrusion = r === 0 ? b.max.x + X : r === 2 ? X - b.min.x : r === -1 ? b.max.z : HALL.BACK - b.min.z;
      expect(intrusion).toBeLessThan(0.15);
    }
  });
});
