import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { guardShield, spiderShell } from "../src/game/enemyparts";

const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
describe("piezas de enemigos por código", () => {
  it("escudo: mismo tamaño que la placa de antes, para balas en su zona y poco peso", () => {
    const s = guardShield(new THREE.MeshStandardMaterial()), solid = s.children.filter((o) => o.userData.zone === "shield") as THREE.Mesh[];
    const b = new THREE.Box3(); for (const o of solid) b.expandByObject(o); const size = b.getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(0.82); expect(size.x).toBeLessThan(0.98); expect(size.y).toBeGreaterThan(1.25); expect(size.y).toBeLessThan(1.35);
    expect(solid).toHaveLength(2); expect(s.children).toHaveLength(4);
    expect((s.children as THREE.Mesh[]).reduce((n, o) => n + tris(o.geometry), 0)).toBeLessThan(1200);
    // Una bala de frente al torso da en el escudo; solo la mirilla (34 × 13 cm) deja pasar
    const ray = (x: number, y: number) => new THREE.Raycaster(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1)).intersectObjects(solid).length > 0;
    let hit = 0, n = 0; for (let x = -0.4; x <= 0.4; x += 0.05) for (let y = -0.4; y <= 0.4; y += 0.05) { n++; if (ray(x, y)) hit++; }
    expect(hit / n).toBeGreaterThan(0.9);
  });
  it("araña: cuatro materiales y dentro del hueco de la cúpula de antes", () => {
    const g = spiderShell(), all = Object.values(g); expect(all.reduce((n, x) => n + tris(x), 0)).toBeLessThan(1000);
    const b = new THREE.Box3(); for (const x of all) { x.computeBoundingBox(); b.union(x.boundingBox!); }
    expect(b.max.x - b.min.x).toBeLessThan(0.72); expect(b.min.y).toBeGreaterThan(0.3); expect(b.max.y).toBeLessThan(0.95);
  });
});
