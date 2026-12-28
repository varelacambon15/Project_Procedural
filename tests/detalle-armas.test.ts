// Detalle de las armas por código: más forma, pero con presupuesto de triángulos y sin geometría rota.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { LONG_ARCHES, LONG_MUTATIONS, longArchDesign, longMutationAllowed, type LFamily } from "../src/weapons/longgen";
import { buildLong } from "../src/weapons/longmesh";
import { PISTOL_ARCHES, archDesign } from "../src/weapons/pistolgen";
import { buildPistol } from "../src/weapons/pistolmesh";
import { fillet, loftPoly, type P2 } from "../src/weapons/loft";
import { flatWall, rectP, safeBevel, wallOf } from "../src/weapons/detail";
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
      expect(mean, k).toBeLessThan(18500);
      expect(Math.max(...l), k).toBeLessThan(22500);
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

describe("detalle de pistolas y revólveres por código", () => {
  it("más detalle, con presupuesto y sin geometría rota", () => {
    const fam: Record<string, number[]> = {}; let bad = 0;
    for (const a of PISTOL_ARCHES) for (const era of a.eras) for (const look of [{}, { rich: true, legendary: true }]) {
      const b = buildPistol(archDesign(a.id, era), look); (fam[a.family] ??= []).push(tris(b.group));
      for (const m of meshes(b.group)) for (const k of ["position", "normal"]) if (!(m.geometry.attributes[k].array as Float32Array).every(Number.isFinite)) bad++;
    }
    expect(bad).toBe(0);
    for (const [k, l] of Object.entries(fam)) { const mean = l.reduce((x, y) => x + y, 0) / l.length; expect(mean, k).toBeGreaterThan(7500); expect(mean, k).toBeLessThan(14000); expect(Math.max(...l), k).toBeLessThan(16000); }
  }, 60000);

  it("el revólver sale sin miras propias y nada del cañón tapa la línea de mira (el alza y el punto los monta hierros.ts)", () => {
    for (const a of PISTOL_ARCHES.filter((q) => q.family === "revolver")) for (const era of a.eras) {
      const b = buildPistol(archDesign(a.id, era)), box = new THREE.Box3().setFromObject(b.parts.find((p) => p.role === "barrel")!.object);
      expect(box.max.y, `${a.id} ${era}`).toBeLessThan(b.sightY + 0.0015);
    }
  });
});

describe("piezas por secciones", () => {
  const vol = (g: THREE.BufferGeometry) => { const p = g.attributes.position.array; let v = 0; for (let i = 0; i < p.length; i += 9) v += (p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6])) / 6; return v; };
  it("con ondas fuertes y extremos redondeados las caras miran hacia fuera (salían del revés: agujeros en la empuñadura)", () => {
    const lo: P2[] = [], hi: P2[] = [];
    for (let i = 0; i <= 24; i++) { lo.push([i / 200, -0.016]); hi.push([i / 200, 0.016 + 0.005 * Math.sin(i * 1.7)]); }
    const g = loftPoly([...lo, ...hi.reverse()], { half: () => 0.014, rTop: 1, rBot: 1, segs: 3, n: 3, oval: 2.5, soft: 0.004 }), p = g.attributes.position.array;
    let inward = 0, faces = 0;
    for (let i = 0; i < p.length; i += 9) {
      const a = new THREE.Vector3().fromArray(p, i), b = new THREE.Vector3().fromArray(p, i + 3), c = new THREE.Vector3().fromArray(p, i + 6), n = b.clone().sub(a).cross(c.clone().sub(a)), m = a.add(b).add(c).divideScalar(3);
      if (n.length() < 1e-9) continue; faces++; if (n.y * m.y + n.z * m.z < -1e-12 && Math.abs(n.x) < n.length() * 0.7) inward++;
    }
    expect(faces).toBeGreaterThan(300); expect(inward).toBe(0); expect(vol(g)).toBeGreaterThan(8e-5);
  });
  it("redondear un contorno no lo agranda y quita las esquinas vivas", () => {
    const r = fillet([[0, 0], [0.1, 0], [0.1, 0.04], [0, 0.04]], 0.01, 3);
    expect(r.length).toBe(16); for (const [x, y] of r) { expect(x).toBeGreaterThanOrEqual(-1e-9); expect(x).toBeLessThanOrEqual(0.1 + 1e-9); expect(y).toBeGreaterThanOrEqual(-1e-9); expect(y).toBeLessThanOrEqual(0.04 + 1e-9); }
  });
  it("las marcas se apoyan en la pared real, no en la caja envolvente", () => {
    const o = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.02)), b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.06)); b.position.set(0.05, -0.04, 0); o.add(a, b);
    const at = wallOf(o);
    expect(flatWall(at, -0.05, 0, 0.0031, 1)).toBeCloseTo(0.01, 6); expect(flatWall(at, -0.05, 0, 0.0031, -1)).toBeCloseTo(-0.01, 6);
    expect(at(-0.05, -0.04, 1)).toBeNull(); expect(at(0.05, -0.041, 1)).toBeCloseTo(0.03, 6);
  });
  it("el bisel nunca se come la pieza: se queda en lo que aguanta el tramo más estrecho", () => {
    expect(safeBevel(rectP(0, 0, 0.1, 0.02), [], 0.003)).toBe(0.003);
    expect(safeBevel(rectP(0, 0, 0.1, 0.02), [], 0.05)).toBeLessThan(0.01);
    expect(safeBevel(rectP(0, 0, 0.1, 0.02), [rectP(0.03, 0.005, 0.06, 0.015)], 0.05)).toBeLessThan(0.0025); // (5 mm entre hueco y borde)
    expect(safeBevel(fillet(rectP(0, 0, 0.1, 0.1), 0.004, 3), [], 0.05)).toBeLessThan(0.004);
  });
});

describe("cargadores de tambor", () => {
  it("van con el eje paralelo al cañón: de costado se ve el canto y de frente el disco", () => {
    const size = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    let n = 0;
    for (const id of ["ldrum", "sdrum"]) for (const era of LONG_ARCHES.find((a) => a.id === id)!.eras) {
      const s = size(buildLong(longArchDesign(id, era)).parts.find((p) => p.role === "magazine")!.object);
      expect(s.z, `${id} ${era}`).toBeGreaterThan(s.x * 1.2); n++;
    }
    for (const a of PISTOL_ARCHES.filter((q) => q.family !== "revolver")) {
      const d = archDesign(a.id, a.eras[0]); d.mag.kind = "drum"; const s = size(buildPistol(d).parts.find((p) => p.role === "magazine")!.object);
      expect(s.z, a.id).toBeGreaterThan(0.055); n++;
    }
    expect(n).toBeGreaterThan(6);
  });
});
