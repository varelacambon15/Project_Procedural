import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { contorno, tapaCulata } from "../src/game/tapaculata";

const caja = (ancho: number, alto: number) => { const g = new THREE.Group(), c = new THREE.Mesh(new THREE.BoxGeometry(0.3, alto, ancho, 1, 3, 3)); c.position.x = 0.1; g.add(c); g.position.set(3, 1, -2); return { g, c }; };
describe("tapa de la trasera del cajón al apuntar", () => {
  it("el contorno es convexo y no deja ningún punto fuera", () => {
    const P: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5], [0.5, 0]]; expect(contorno(P)).toHaveLength(4);
  });
  it("sale 4 mm por dentro de la trasera, mirando hacia atrás, y empieza escondida", () => {
    const { g, c } = caja(0.04, 0.08), t = tapaCulata(c, g)!; expect(t).not.toBeNull(); expect(t.visible).toBe(false);
    const p = t.geometry.attributes.position; for (let i = 0; i < p.count; i++) { expect(p.getX(i)).toBeCloseTo(-0.046, 4); expect(Math.abs(p.getZ(i))).toBeLessThan(0.02); }
    const [a, b, d] = [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(p, i)); expect(b.sub(a).cross(d.sub(a)).x).toBeLessThan(0);
  });
  it("en un tubo fino no pone nada", () => { const { g, c } = caja(0.015, 0.015); expect(tapaCulata(c, g)).toBeNull(); });
});
