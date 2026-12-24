// Detalle de los enemigos: prendas con forma dentro del presupuesto, desgaste de cantos y lo que no se toca.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { DETALLADOS, AS_IS, HUMANOID_FOR_KIND, HUMANOID_SILUETA, humanoidSilhouette } from "../src/game/enemymodels";
import { gearGeometry } from "../src/game/enemyparts";
import { EDGE_M, faceDetail, reliefTexture, toneTexture } from "../src/game/enemydetail";
import { VertexPbrMaterial, applyVertexPbr, mergeByVertexPbr } from "../src/game/vcmerge";
import { buildHumanoid, glb } from "./glb1612";

const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const kinds = Object.keys(HUMANOID_SILUETA).filter((k) => (HUMANOID_FOR_KIND as Record<string, string>)[k]);
const forma = (k: string) => (HUMANOID_FOR_KIND as Record<string, never>)[k];
const cuerpo = (k: string) => { const j = glb(forma(k)).json as unknown as { nodes: { mesh?: number }[]; meshes: { primitives: { indices: number }[] }[]; accessors: { count: number }[] }; let n = 0; for (const x of j.nodes) if (x.mesh != null) for (const p of j.meshes[x.mesh].primitives) n += j.accessors[p.indices].count / 3; return n; };
const montado = (k: string) => { const b = buildHumanoid(forma(k)); humanoidSilhouette(b.root, b.rig, k); return b.root; };

describe("detalle de los enemigos", () => {
  it("cada soldado con su equipo puesto cabe en su presupuesto (4.000 triángulos; 8.200 los detallados, que de lejos usan 1.800)", () => {
    const fuera: string[] = [];
    for (const k of kinds) { let n = cuerpo(k); montado(k).traverse((o) => { if (/^equipo_/.test(o.name)) n += tris((o as THREE.Mesh).geometry); }); if (n > (DETALLADOS.has(forma(k)) ? 8200 : 4000)) fuera.push(`${k} ${n}`); }
    expect(fuera).toEqual([]);
  });
  it("las prendas no se salen de su hueco (la capucha solo baja) y miran hacia fuera", () => {
    for (const k of kinds.filter((q) => !AS_IS.test(q))) for (const p of HUMANOID_SILUETA[k].equipo ?? []) {
      const g = gearGeometry(p.hueso, p.cara, p.tam); g.computeBoundingBox(); const b = g.boundingBox!, e = 1e-4, id = `${k} ${p.hueso} ${p.cara}`;
      p.tam.forEach((t, i) => { expect(b.max.getComponent(i), id).toBeLessThanOrEqual(t / 2 + e); if (!(i === 1 && p.cara === "alto" && /cabeza/.test(p.hueso))) expect(b.min.getComponent(i), id).toBeGreaterThanOrEqual(-t / 2 - e); });
      expect(tris(g), id).toBeLessThanOrEqual(18);
      const N = g.attributes.normal, P = g.attributes.position; let hacia = 0; for (let i = 0; i < P.count; i++) hacia += Math.sign(P.getX(i) * N.getX(i) + P.getY(i) * N.getY(i) + P.getZ(i) * N.getZ(i));
      expect(hacia, `${id}: caras del revés`).toBeGreaterThan(0);
    }
  });
  it("incinerador y granaderos conservan sus cajas", () => {
    for (const k of ["carrion", "gunner", "cybergrenadier"]) {
      expect(AS_IS.test(k)).toBe(true); let n = 0;
      montado(k).traverse((o) => { if (/^equipo_/.test(o.name)) n += tris((o as THREE.Mesh).geometry); });
      expect(n, k).toBe(12 * HUMANOID_SILUETA[k].equipo!.length);
    }
  });
  it("el desgaste sigue las aristas vivas y no las diagonales de una cara plana", () => {
    const g = new THREE.BoxGeometry(0.2, 0.2, 0.2).toNonIndexed(), { ed, duv } = faceDetail(g);
    for (let t = 0; t < ed.length / 9; t++) {
      const col = [0, 1, 2].map((k) => [0, 1, 2].map((v) => ed[t * 9 + v * 3 + k]));
      expect(col.filter((c) => c.every((x) => x === -20)).length).toBe(1); // (la diagonal)
      for (const c of col.filter((q) => q[0] !== -20)) expect((1 - Math.min(...c)) * EDGE_M).toBeCloseTo(0.2, 4); // (el vértice opuesto, a 20 cm)
    }
    expect(Math.max(...duv) - Math.min(...duv)).toBeCloseTo(0.2, 5); // (UV en metros)
  });
  it("material: atributos completos, y el clon (trozos y ragdoll) conserva el detalle", () => {
    const p = new THREE.Group(), mk = (n: string) => new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ name: n })), mat = new VertexPbrMaterial(); mat.detail = true;
    p.add(mk("mat_traje"), mk("mat_chaleco"));
    const f = mergeByVertexPbr([...p.children] as THREE.Mesh[], mat, () => false, true)!, A = f.geometry.attributes;
    for (const k of ["color", "rm", "em", "duv", "ed"]) expect(A[k].count, k).toBe(A.position.count);
    expect([A.rm.getZ(0), A.rm.getZ(A.rm.count - 1)]).toEqual([1, 0]); // (tela y placa)
    const c = mat.clone(); expect(c.detail).toBe(true); expect(c.customProgramCacheKey()).toBe(mat.customProgramCacheKey());
    const solo = mk("robot_chapa"); solo.position.x = 3; applyVertexPbr(solo, mat); solo.geometry.computeBoundingBox(); expect(solo.geometry.boundingBox!.max.x).toBeCloseTo(0.05); // (no se mueve)
  });
  it("dos texturas fijas para todos: 512 KB", () => {
    expect(toneTexture()).toBe(toneTexture()); expect(reliefTexture()).toBe(reliefTexture());
    expect(toneTexture().image.data.byteLength + reliefTexture().image.data.byteLength).toBe(512 * 1024);
  });
});
