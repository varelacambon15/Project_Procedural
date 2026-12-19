// Medición (15/12, revisión de capturas b2): geometría de una caja chaflanada tal como la construye
// raid.ts box() — RoundedBoxGeometry(w,h,d,1,radio) + mergeVertices — sin navegador.
// Radio replicado de propBevel (raid.ts:105-108): mn>=0.55 y mx<=6.5 -> min(0.06, mn*0.1).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const propBevel = (w: number, h: number, d: number) => {
  const mn = Math.min(w, h, d), mx = Math.max(w, h, d);
  return mn >= 0.55 && mx <= 6.5 ? Math.min(0.06, mn * 0.1) : 0;
};

interface Medida {
  size: [number, number, number]; radius: number; verts: number; tris: number;
  nanNormals: number; zeroNormals: number; normalLenDevMax: number; nanPos: number;
  idxOutOfRange: number; degenerate: number; minArea: number;
  flatTris: number; flatMaxDeg: number; bevelTris: number; bevelMaxDeg: number; globalMaxDeg: number;
  bbox: [number, number, number];
}

function medir(w: number, h: number, d: number): Medida {
  const radius = propBevel(w, h, d);
  const geo = mergeVertices(new RoundedBoxGeometry(w, h, d, 1, radius));
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index!;
  const nv = pos.count;
  let nanNormals = 0, zeroNormals = 0, nanPos = 0, normalLenDevMax = 0;
  for (let i = 0; i < nv; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) nanPos++;
    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) { nanNormals++; continue; }
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-12) zeroNormals++;
    normalLenDevMax = Math.max(normalLenDevMax, Math.abs(len - 1));
  }
  let idxOutOfRange = 0;
  for (let i = 0; i < idx.count; i++) if (idx.getX(i) >= nv || idx.getX(i) < 0) idxOutOfRange++;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3(), vn = new THREE.Vector3();
  let degenerate = 0, minArea = Infinity, flatTris = 0, flatMaxDeg = 0, bevelTris = 0, bevelMaxDeg = 0, globalMaxDeg = 0;
  for (let t = 0; t < idx.count; t += 3) {
    const ia = idx.getX(t), ib = idx.getX(t + 1), ic = idx.getX(t + 2);
    A.fromBufferAttribute(pos, ia); B.fromBufferAttribute(pos, ib); C.fromBufferAttribute(pos, ic);
    e1.subVectors(B, A); e2.subVectors(C, A); fn.crossVectors(e1, e2);
    const area2 = fn.length(), area = area2 / 2;
    if (area < 1e-12) { degenerate++; continue; }
    minArea = Math.min(minArea, area);
    fn.divideScalar(area2);
    let mx = 0;
    for (const vi of [ia, ib, ic]) {
      vn.fromBufferAttribute(nor, vi);
      const dot = THREE.MathUtils.clamp(vn.dot(fn), -1, 1);
      mx = Math.max(mx, (Math.acos(dot) * 180) / Math.PI);
    }
    globalMaxDeg = Math.max(globalMaxDeg, mx);
    // cara plana grande: normal geométrica alineada con un eje
    const axisAligned = Math.max(Math.abs(fn.x), Math.abs(fn.y), Math.abs(fn.z)) > 0.999999;
    if (axisAligned) { flatTris++; flatMaxDeg = Math.max(flatMaxDeg, mx); }
    else { bevelTris++; bevelMaxDeg = Math.max(bevelMaxDeg, mx); }
  }
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const out: Medida = {
    size: [w, h, d], radius, verts: nv, tris: idx.count / 3, nanNormals, zeroNormals, normalLenDevMax, nanPos,
    idxOutOfRange, degenerate, minArea, flatTris, flatMaxDeg, bevelTris, bevelMaxDeg, globalMaxDeg,
    bbox: [+(bb.max.x - bb.min.x).toFixed(6), +(bb.max.y - bb.min.y).toFixed(6), +(bb.max.z - bb.min.z).toFixed(6)],
  };
  console.log("MEDIDA " + JSON.stringify(out));
  return out;
}

describe("caja chaflanada (RoundedBox 1 seg + mergeVertices), como box() en raid.ts", () => {
  it("caja típica 4,4x3,2x4,4 (la de las capturas b2 rasante/cerca): normales e índice sanos, caras planas sin fuga de suavizado", () => {
    const m = medir(4.4, 3.2, 4.4);
    expect(m.radius).toBeCloseTo(0.06, 10);
    expect(m.nanNormals).toBe(0); expect(m.zeroNormals).toBe(0); expect(m.nanPos).toBe(0);
    expect(m.normalLenDevMax).toBeLessThan(1e-6);
    expect(m.idxOutOfRange).toBe(0); expect(m.degenerate).toBe(0);
    expect(m.bbox).toEqual([4.4, 3.2, 4.4]);
    expect(m.flatMaxDeg).toBeLessThan(0.01); // ~0 en caras planas: el suavizado no cruza al plano grande
    expect(m.globalMaxDeg).toBeLessThan(40); // el máximo vive en el chaflán/esquina
    expect(m.flatTris).toBeGreaterThan(0); expect(m.bevelTris).toBeGreaterThan(0);
  });
  it("otros tamaños típicos de propBevel: misma salud de datos", () => {
    for (const [w, h, d] of [[1.6, 1.2, 1.6], [2.8, 3.2, 2.8], [0.9, 0.9, 0.9], [6.5, 0.55, 2.0]] as const) {
      const m = medir(w, h, d);
      expect(m.nanNormals).toBe(0); expect(m.zeroNormals).toBe(0); expect(m.nanPos).toBe(0);
      expect(m.idxOutOfRange).toBe(0); expect(m.degenerate).toBe(0);
      expect(m.flatMaxDeg).toBeLessThan(0.01);
    }
  });
  it("torus naranja del crisol (foundry.ts:162): radios de tubo uniformes; fondo a 3,22 (2 cm sobre el techo 3,2 de la caja)", () => {
    const R = 2.15, r = 0.18;
    const g = new THREE.TorusGeometry(R, r, 6, 20);
    const p = g.attributes.position;
    let mn = Infinity, mx = 0, nan = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (!Number.isFinite(x + y + z)) nan++;
      const th = Math.atan2(y, x);
      const dist = Math.hypot(x - R * Math.cos(th), y - R * Math.sin(th), z);
      mn = Math.min(mn, dist); mx = Math.max(mx, dist);
    }
    console.log("TORUS " + JSON.stringify({ verts: p.count, nan, tubeMin: +mn.toFixed(6), tubeMax: +mx.toFixed(6), yMinRel: -r, yAbsAt3_4: +(3.4 - r).toFixed(3) }));
    expect(nan).toBe(0);
    expect(Math.abs(mn - r)).toBeLessThan(1e-6); expect(Math.abs(mx - r)).toBeLessThan(1e-6);
  });
});
