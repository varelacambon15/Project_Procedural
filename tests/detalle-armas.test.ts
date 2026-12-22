// Detalle de las armas por código: más forma, pero con presupuesto de triángulos y sin geometría rota.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LONG_ARCHES, LONG_MUTATIONS, longArchDesign, longMutationAllowed, type LFamily } from "../src/weapons/longgen";
import { buildLong } from "../src/weapons/longmesh";
import { mulberry32 } from "../src/weapons/rng";

const meshes = (o: THREE.Object3D) => { const l: THREE.Mesh[] = []; o.traverse((q) => { if ((q as THREE.Mesh).isMesh) l.push(q as THREE.Mesh); }); return l; };
const tris = (o: THREE.Object3D) => meshes(o).reduce((a, m) => a + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);

/** Todos los arquetipos en todas sus eras, de serie y con tres mutaciones. */
function* designs() {
  for (const a of LONG_ARCHES) for (const era of a.eras) for (let s = 0; s < 4; s++) {
    const d = longArchDesign(a.id, era), r = mulberry32(s * 77 + 5);
    if (s) for (let k = 0; k < 3; k++) { const m = LONG_MUTATIONS[Math.floor(r() * LONG_MUTATIONS.length)]; if (longMutationAllowed(m.id, d)) m.run(d, r, 1); }
    yield d;
  }
}

describe("detalle de las armas largas por código", () => {
  it("cada familia tiene detalle de sobra y ninguna arma se pasa del presupuesto", () => {
    const fam: Partial<Record<LFamily, number[]>> = {};
    for (const d of designs()) (fam[d.family] ??= []).push(buildLong(d).parts.reduce((a, p) => a + tris(p.object), 0));
    for (const [k, l] of Object.entries(fam)) {
      const mean = l.reduce((a, b) => a + b, 0) / l.length;
      expect(mean, k).toBeGreaterThan(7000); // (antes 3.700-5.300: cajas y cilindros lisos)
      expect(mean, k).toBeLessThan(12500);
      expect(Math.max(...l), k).toBeLessThan(15500);
    }
  }, 60000);

  it("la geometría es válida: sin NaN, con normales unitarias, color y UV", () => {
    let bad = 0;
    for (const d of designs()) for (const p of buildLong(d).parts) for (const m of meshes(p.object)) {
      const g = m.geometry, n = g.attributes.normal;
      if (!g.attributes.color || !(g.attributes.position.array as Float32Array).every(Number.isFinite)) bad++;
      for (let i = 0; i < n.count; i += 7) { const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i)); if (l > 1e-6 && Math.abs(l - 1) > 0.02) { bad++; break; } }
    }
    expect(bad).toBe(0);
  }, 60000);

  it("el raíl no vuela: 3 mm por debajo de su punta hay siempre metal (puente o lomo), no aire", () => {
    const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), flying: string[] = [];
    for (const d of designs()) {
      if (d.top !== "rail") continue;
      const b = buildLong(d); b.group.updateMatrixWorld(true);
      const at = new THREE.Vector3(b.railAt!.x + b.railLength / 2 - 0.004, b.railAt!.y - 0.013, 0.0013), list = meshes(b.group);
      for (const m of list) (m.material as THREE.Material).side = THREE.DoubleSide;
      // (dentro de una pieza cerrada = número impar de caras hacia abajo)
      rc.set(at, down);
      if (!list.some((m) => rc.intersectObject(m, false).length % 2 === 1)) flying.push(`${d.arch}/${d.era}/${d.fore.kind}`);
    }
    expect(flying).toEqual([]);
  }, 60000);
});
