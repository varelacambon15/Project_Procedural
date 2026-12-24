// Los drones no se quedan dentro de las losas de balcones y puentes (vuelan a esa misma altura).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { clearFlight } from "../src/game/projblock";
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
const slab = box(-5, 2.8, 0, 5, 3.2, 4);
describe("altura de vuelo", () => {
  it("sin losa, la suya", () => { expect(clearFlight(0, -3, 3.2, 1.6, 0.55, 0.5, [slab])).toBe(3.2); expect(clearFlight(0, 2, 3.2, 1.6, 0.55, 0.5, [])).toBe(3.2); });
  it("bajo un balcón pasa por debajo; si el jugador está arriba, por encima; nunca dentro ni pegado al suelo", () => {
    for (const [y0, y1] of [[2.8, 3.2], [2.4, 2.8], [3.0, 3.4], [2.0, 2.4]]) for (const eye of [1.6, 5]) { const y = clearFlight(0, 2, 3.2, eye, 0.55, 0.5, [box(-5, y0, 0, 5, y1, 4)]); if (y1 > 2.7) expect(y + 0.5 <= y0 + 1e-9 || y - 0.5 >= y1 - 1e-9).toBe(true); expect(y).toBeGreaterThan(1); if (y1 > 2.7) expect(y > y1).toBe(eye > y1 + 0.6); }
  });
  it("muros, columnas y el suelo no cuentan", () => { expect(clearFlight(0, 2, 3.2, 1.6, 0.55, 0.5, [box(-5, 0, 0, 5, 8, 4), box(-50, -1, -50, 50, 0, 50)])).toBe(3.2); });
});
