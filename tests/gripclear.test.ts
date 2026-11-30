// Holgura de los dedos (encargo 92b): rejilla de distancia firmada (fuera positivo, dentro negativo), búsqueda del
// cierre de un dedo que no atraviesa y el cálculo a trozos (`lazy`) idéntico al directo.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GripSolid, bestPoses, poseCost, type ChainJob, type Tri } from "../src/game/gripclear";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Caja maciza (12 triángulos) centrada en el origen con semilado `h` (m). */
function box(h: number): Tri[] {
  const p = [V(-h, -h, -h), V(h, -h, -h), V(h, h, -h), V(-h, h, -h), V(-h, -h, h), V(h, -h, h), V(h, h, h), V(-h, h, h)];
  const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  return f.map((t) => [p[t[0]], p[t[1]], p[t[2]]] as unknown as Tri);
}

const O = V(0, 0, 0), H = 0.04;

describe("gripclear (92b)", () => {
  it("bloque sencillo: fuera positivo y dentro negativo", () => {
    const s = new GripSolid(O, 0.1, box(H));
    expect(s.dist(0, 0, 0)).toBeLessThan(0); // (centro: dentro, clavado a −CAP)
    expect(s.dist(0, H - 0.002, 0)).toBeLessThan(0); // (2 mm por debajo de la cara de arriba)
    expect(s.dist(0, H + 0.002, 0)).toBeGreaterThan(0); // (2 mm por encima)
    expect(s.dist(0.2, 0, 0)).toBeCloseTo(0.03, 6); // (fuera del cubo: `CAP`)
    // La distancia crece al separarse de la cara (chaflán en mm)
    const a = s.dist(0, H + 0.005, 0), b = s.dist(0, H + 0.015, 0);
    expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a); expect(b - a).toBeCloseTo(0.01, 3);
  });

  it("bestPoses elige la pose que no atraviesa la superficie", () => {
    const s = new GripSolid(O, 0.1, box(H));
    const m = new THREE.Matrix4().elements;
    const inside = { ang: [0], pts: [0, 0, 0] }, clear = { ang: [0], pts: [0, H + 0.02, 0] };
    const job: ChainJob = { poses: [inside, clear], want: [0], radius: 0.009, contact: 0.5, stray: 3 };
    expect(poseCost(s, job, inside, m)).toBeGreaterThan(poseCost(s, job, clear, m));
    const r = bestPoses(s, [job], m);
    expect(r.pick).toHaveLength(1);
    expect(r.pick[0]).toBe(clear);
    expect(r.cost).toBe(0); // (la de fuera no toca: ni se hunde ni se apoya)
  });

  it("lazy da exactamente lo mismo que el cálculo directo", () => {
    const direct = new GripSolid(O, 0.1, box(H));
    const lazy = new GripSolid(O, 0.1, box(H), true);
    let steps = 0;
    while (!lazy.work.next().done) steps++;
    expect(steps).toBeGreaterThan(2); // (de verdad se hace a trozos)
    for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) for (let z = -5; z <= 5; z++) {
      const px = x * 0.009, py = y * 0.009, pz = z * 0.009;
      expect(lazy.dist(px, py, pz), `${px} ${py} ${pz}`).toBe(direct.dist(px, py, pz));
    }
    // (y junto a las caras, donde el signo cambia)
    for (let k = -3; k <= 3; k++) expect(lazy.dist(0, H + k * 0.001, 0)).toBe(direct.dist(0, H + k * 0.001, 0));
  });
});
