// CARRION (jefe de la etapa 3): cuerpo de Brote gigante, nódulos en vaina y un golpe con sonido propio por ataque.
import { describe, expect, it, vi } from "vitest";
vi.hoisted(() => { const n = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === "style" ? {} : k === "width" || k === "height" ? 0 : n()), set: () => true, apply: () => n() }); (globalThis as unknown as { document: unknown }).document = { createElement: n, createElementNS: n, getElementById: () => null, addEventListener() {} }; });
import * as THREE from "three";
import { KINDS } from "../src/game/dummies";
import { buildNodulo } from "../src/game/brote";
import { zoneOf, isModelShape } from "../src/game/enemymodels";
import { GOLPE } from "../src/game/bossfx";
import { esMezcla } from "../src/game/mezclas";

describe("jefe orgánico", () => {
  it("el jefe y sus nódulos usan los modelos orgánicos", () => {
    expect(KINDS.carrion.shape).toBe("brote"); expect(KINDS.nodule.shape).toBe("nodulo"); expect(isModelShape("nodulo")).toBe(true); expect(KINDS.carrion.health).toBe(9000);
  });
  it("la vaina se apoya en el suelo, cabe en 3.000 triángulos y su yema es el punto débil", () => {
    const g = buildNodulo(); g.updateMatrixWorld(true); let tri = 0; const z: Record<string, string> = {};
    g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; tri += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; z[m.name] = zoneOf("nodulo", m.name); });
    const b = new THREE.Box3().setFromObject(g); expect(tri).toBeLessThanOrEqual(3000); expect(Math.abs(b.min.y)).toBeLessThan(0.1); expect(b.max.y).toBeGreaterThan(1.1); expect(z.yema).toBe("head"); expect(z.tallo).toBe("body");
  });
  it("cada ataque tiene su golpe, todos distintos y con mezclas que existen", () => {
    const f = Object.values(GOLPE).map((l) => { for (const [m] of l) expect(esMezcla(m), m).toBe(true); return JSON.stringify(l); }); expect(f.length).toBe(5); expect(new Set(f).size).toBe(5);
  });
});
