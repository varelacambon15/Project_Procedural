import { expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import * as THREE from "three";

// (los enemigos dibujan sus texturas con canvas al cargarse el módulo: en Node, un lienzo de mentira)
vi.hoisted(() => {
  const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4), addColorStop() {} }), set: () => true }), g = globalThis as unknown as Record<string, unknown>;
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }), createElementNS: () => ({ style: {}, setAttribute() {}, addEventListener() {} }) }; g.self = { ...globalThis };
});
import { abre, armados, ficheroArma, guarda } from "../src/game/enemyguns";
import { TRIS_LIGERA, mallaLigera } from "../src/weapons/ligera";

it("cada tipo armado tiene su arma cocida (si no: node tools/armas-enemigas.mjs)", () => {
  for (const k of armados()) {
    const f = new URL(`../assets/enemigos/armas/${ficheroArma(k)}`, import.meta.url); expect(existsSync(f), k).toBe(true);
    const b = readFileSync(f), a = abre(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), m = a.group.children[0] as THREE.Mesh, g = m.geometry; g.computeBoundingBox();
    expect(g.index!.count / 3, k).toBeLessThanOrEqual(TRIS_LIGERA); const caja = g.boundingBox!.clone().expandByScalar(0.03);
    expect(caja.containsPoint(a.grip), `${k}: empuñadura`).toBe(true); expect(caja.containsPoint(a.muzzle), `${k}: boca`).toBe(true); expect(a.muzzle.x).toBeGreaterThan(a.grip.x);
  }
});
it("guardar y abrir conserva la malla", () => {
  const g = new THREE.TorusGeometry(0.1, 0.03, 12, 20).toNonIndexed(), n = g.attributes.position.count; g.deleteAttribute("uv");
  const col = new Float32Array(n * 3).fill(0.05), rm = new Float32Array(n * 2).fill(0.6), em = new Float32Array(n * 3).fill(1.8); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("rm", new THREE.BufferAttribute(rm, 2)); g.setAttribute("em", new THREE.BufferAttribute(em, 3));
  const group = new THREE.Group(); group.add(mallaLigera(g)); const v = new THREE.Vector3(1, 2, 3), u = guarda({ group, grip: v, muzzle: v, support: v, mag: v, short: true }), a = abre(u.buffer as ArrayBuffer), h = (a.group.children[0] as THREE.Mesh).geometry;
  expect(a.grip.equals(v) && a.short).toBe(true); for (let i = 0; i < n; i += 7) { const j = h.index!.getX(i); expect(h.attributes.position.getX(j)).toBeCloseTo(g.attributes.position.getX(i), 4); expect(h.attributes.normal.getY(j)).toBeCloseTo(g.attributes.normal.getY(i), 1); expect(h.attributes.color.getX(j)).toBeCloseTo(0.05, 2); expect(h.attributes.em.getX(j)).toBeCloseTo(1.8, 3); }
});
