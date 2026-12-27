import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rebota, setBlockers } from "../src/game/projblock";
import { delante, puntoMirado } from "../src/game/apunta";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), caja = (a: number[], b: number[]) => new THREE.Box3(V(a[0], a[1], a[2]), V(b[0], b[1], b[2]));
/** Lanza una granada y la deja 4 s con la física de grenadefx (gravedad 18). */
function lanza(p: THREE.Vector3, v: THREE.Vector3, boxes: THREE.Box3[], dt = 1 / 60) {
  for (let t = 0; t < 4; t += dt) { const a = p.clone(); v.y -= 18 * dt; p.addScaledVector(v, dt); rebota(a, p, v, 0.07, boxes); if (p.y < 0.07) { p.y = 0.07; v.y = 0; v.multiplyScalar(0.9); } }
  return p;
}

describe("granadas, súperes y aparatos respetan paredes y pisos", () => {
  it("una granada rebota en el muro en vez de atravesarlo, también con un fotograma largo", () => {
    for (const dt of [1 / 144, 1 / 60, 1 / 15]) expect(lanza(V(0, 1.5, 0), V(0, 2, 18), [caja([-5, 0, 6], [5, 4, 6.2])], dt).z).toBeLessThan(6);
  });
  it("se queda quieta encima del piso o de la caja donde cae", () => {
    const p = lanza(V(0, 4.5, 0), V(0, 1, 5), [caja([-10, 2.8, -10], [10, 3, 10])]); expect(p.y).toBeCloseTo(3.07, 1); expect(Math.abs(p.z)).toBeLessThan(10);
  });
  it("no se escapa de una esquina", () => {
    const p = lanza(V(0, 1.5, 0), V(14, 1, 14), [caja([4, 0, -9], [4.2, 4, 9]), caja([-9, 0, 4], [9, 4, 4.2])]); expect(p.x).toBeLessThan(4); expect(p.z).toBeLessThan(4);
  });
  it("lo que cae lejos cae en el enemigo de la mira, antes del muro y en el piso que se mira", () => {
    const foe = { alive: true, center: V(0, 1.1, 12), group: { position: V(0, 0, 12) }, kind: {} }, eye = V(0, 1.65, 0), d = V(0, -0.04, 1).normalize();
    setBlockers([]); expect(puntoMirado(eye, d, 60, [foe]).z).toBeCloseTo(12); expect(puntoMirado(eye, d, 60).z).toBeGreaterThan(40);
    setBlockers([caja([-9, 0, 8], [9, 5, 8.3])]); expect(puntoMirado(eye, d, 60, [foe]).z).toBeCloseTo(7.5, 1);
    setBlockers([caja([-9, 2.8, -9], [9, 3, 9])]); const q = puntoMirado(V(0, 4.65, 0), V(0, -0.5, 1).normalize(), 60); expect(q.y).toBeCloseTo(3); expect(q.z).toBeCloseTo(3.3, 1); setBlockers([]);
  });
  it("los aparatos se plantan antes del muro y en el suelo del piso", () => {
    setBlockers([caja([-9, 2.8, -9], [9, 3, 9]), caja([-9, 3, 2], [9, 6, 2.2])]); const p = delante(V(0, 3, 0), V(0, 0, 1), 7); expect(p.z).toBeCloseTo(1.85); expect(p.y).toBeCloseTo(3.02); setBlockers([]);
  });
});
