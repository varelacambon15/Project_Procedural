import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { indice } from "../src/weapons/rayo";

const azar = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const plano = (h: THREE.Intersection[]) => h.map((x) => [x.faceIndex, +x.distance.toFixed(7), ...x.point.toArray().map((v) => +v.toFixed(6)), ...(x.normal?.toArray().map((v) => +v.toFixed(5)) ?? []), x.uv ? +x.uv.x.toFixed(5) : 0, x.face?.materialIndex]);

describe("rayos con índice de triángulos", () => {
  it("da lo mismo que Three en mallas con y sin índice, giradas, por dentro y a dos caras", () => {
    const R = azar(7), G: THREE.BufferGeometry[] = [new THREE.TorusKnotGeometry(1, 0.35, 120, 14), new THREE.SphereGeometry(1, 40, 24).toNonIndexed(), new THREE.BoxGeometry(1, 2, 3, 6, 6, 6)];
    let con = 0;
    for (const g of G) for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide] as const) {
      const mats = g.groups.length ? g.groups.map(() => new THREE.MeshBasicMaterial({ side })) : new THREE.MeshBasicMaterial({ side }), m = new THREE.Mesh(g, mats);
      m.rotation.set(R() * 3, R() * 3, R() * 3); m.scale.set(1, 0.6 + R(), 1.3); m.position.set(R(), R(), R()); m.updateMatrixWorld(true);
      for (let i = 0; i < 150; i++) {
        const o = new THREE.Vector3(R() * 6 - 3, R() * 6 - 3, R() * 6 - 3).multiplyScalar(i % 5 ? 1 : 0.1), d = i % 7 === 0 ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), rc = new THREE.Raycaster(o, d, 0, i % 3 ? Infinity : 2);
        indice.activo = false; const a = plano(rc.intersectObject(m)); indice.activo = true; const b = plano(rc.intersectObject(m));
        expect(b).toEqual(a); con += a.length ? 1 : 0;
      }
    }
    expect(con).toBeGreaterThan(200);
  });
  it("se entera de que la malla ha cambiado", () => {
    const g = new THREE.PlaneGeometry(1, 1, 10, 10), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()), rc = new THREE.Raycaster(new THREE.Vector3(0.03, 0.02, 5), new THREE.Vector3(0, 0, -1));
    m.updateMatrixWorld(true); for (let i = 0; i < 3; i++) expect(rc.intersectObject(m)[0].distance).toBeCloseTo(5, 6);
    g.translate(0, 0, 1); for (let i = 0; i < 3; i++) expect(rc.intersectObject(m)[0].distance).toBeCloseTo(4, 6);
  });
});
