import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { COFRE, ocupado, pisada, sitioLibre } from "../src/game/torresitio";
const caja = (x: number, z: number, w: number, d: number, h = 1) => new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h, z + d / 2)), sala = { x0: -8, x1: 8, z0: -8, z1: 8 };
describe("sitio para los cofres y los muebles del Shaft", () => {
  it("si el sitio está libre no se mueve", () => { const s = { x: 0, z: 0, dx: 0, dz: 1 }; expect(sitioLibre(s, COFRE, sala, [])).toBe(s); });
  it("con algo encima o delante busca el hueco más cercano, con el frente libre y dentro de la sala", () => {
    for (const c of [caja(0, 0, 2, 2, 3), caja(0, 1.3, 3, 0.5), caja(0, 0, 9, 1)]) { const q = sitioLibre({ x: 0, z: 0, dx: 0, dz: 1 }, COFRE, sala, [c])!; expect(q).not.toBeNull(); const r = pisada(q, COFRE); expect(ocupado(r, [c])).toBe(false); expect(Math.min(r.x0, r.z0)).toBeGreaterThan(-8); expect(Math.max(r.x1, r.z1)).toBeLessThan(8); expect(Math.hypot(q.x, q.z)).toBeLessThan(4); }
  });
  it("los muebles se corren a lo largo de las paredes, siempre de espaldas a una", () => {
    const b = { ancho: 1.4, fondo: 0.6, delante: 1.4 }, q = sitioLibre({ x: 0, z: -7.28, dx: 0, dz: 1 }, b, sala, [caja(0, -6, 3, 1)], true)!; expect(Math.min(8 - Math.abs(q.x), 8 - Math.abs(q.z))).toBeCloseTo(0.72, 2);
  });
  it("sin hueco lo dice, no lo mete a la fuerza", () => { expect(sitioLibre({ x: 0, z: 0, dx: 0, dz: 1 }, COFRE, sala, [caja(0, 0, 20, 20)])).toBeNull(); });
});
