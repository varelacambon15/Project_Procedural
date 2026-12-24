// Coloso (súper del mech): reparto en placas, tiro en línea y orden de la invocación.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FASES, enLinea, enPlacas } from "../src/game/coloso";
import { SUPERS } from "../src/game/supers";
import type { Dummy } from "../src/game/dummies";

const malo = (x: number, z: number, scale = 1) => ({ kind: { scale }, center: new THREE.Vector3(x, 1, z) }) as unknown as Dummy;
describe("Coloso", () => {
  it("cada triángulo va entero en una placa y las del codo (z mayor) llegan antes que las de la punta", () => {
    const g = enPlacas(new THREE.BoxGeometry(0.4, 0.4, 1.5, 3, 3, 14)), p = g.attributes.pieza, z = g.attributes.position; let codo = 1, punta = 0;
    for (let i = 0; i < p.count; i += 3) { expect(p.getW(i)).toBe(p.getW(i + 1)); expect(p.getW(i)).toBe(p.getW(i + 2)); expect(p.getW(i)).toBeGreaterThanOrEqual(0); expect(p.getW(i)).toBeLessThanOrEqual(1); if (z.getZ(i) > 0.7) codo = Math.min(codo, p.getW(i)); if (z.getZ(i) < -0.7) punta = Math.max(punta, p.getW(i)); }
    expect(codo).toBeLessThan(0.1); expect(punta).toBeGreaterThan(0.85);
  });
  it("el cañón da al primero de la línea y respeta el tope", () => {
    const o = new THREE.Vector3(0, 1.2, 0), d = new THREE.Vector3(0, 0, -1), a = malo(0.1, -8), b = malo(0, -5), c = malo(3, -4);
    expect(enLinea(o, d, 70, [a, b, c])?.d).toBe(b); expect(enLinea(o, d, 4, [a, b, c])).toBeNull(); expect(enLinea(o, d, 70, [c])).toBeNull();
  });
  it("se cierra el casco después de las placas y la armadura arranca al abrirse la vista", () => {
    expect(FASES.placas).toBeLessThan(FASES.puestas); expect(FASES.puestas).toBeLessThan(FASES.cierre); expect(FASES.cierre).toBeLessThanOrEqual(FASES.abre); expect(SUPERS.mech.hit).toBeGreaterThanOrEqual(FASES.cierre); expect(SUPERS.mech.duration).toBeGreaterThanOrEqual(FASES.lista);
  });
});
