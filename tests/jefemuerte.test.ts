// Muerte de los jefes por fases (jefemuerte.ts): orden, freno del mundo y que siempre termina. Cómo se ve no lo comprueba ningún test.
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { FRENO, frenoMuerte, guionMuerte, MuerteJefes, tipoMuerte } from "../src/game/jefemuerte";
import { KINDS } from "../src/game/dummies";

const jefes = Object.values(KINDS).filter((k) => k.boss);
describe("muerte de los jefes", () => {
  it("cada jefe tiene su guion, en orden y de menos de dos segundos", () => { expect(jefes.length).toBeGreaterThan(5); for (const k of jefes) { const g = guionMuerte(tipoMuerte(k.key)); expect(g.length, k.key).toBeGreaterThan(0); g.forEach((p, i) => expect(p.t).toBeGreaterThanOrEqual(i ? g[i - 1].t : 0)); expect(g[g.length - 1].t).toBeLessThan(2); } });
  it("el mundo se frena y vuelve solo a su ritmo", () => { expect(frenoMuerte(0)).toBe(FRENO.min); let a = 0; for (let t = 0; t <= FRENO.dura; t += 0.05) { const k = frenoMuerte(t); expect(k).toBeGreaterThanOrEqual(a); a = k; } expect(frenoMuerte(FRENO.dura)).toBe(1); });
  it("dispara cada fase una vez, espera si el cuerpo está parado y termina", () => {
    const golpe = vi.fn(), m = new MuerteJefes(new THREE.Scene(), () => new THREE.Vector3(0, 1.7, 9), golpe);
    for (const k of jefes) {
      golpe.mockClear(); const d = { alive: true, center: new THREE.Vector3(0, 1.5, 0), group: new THREE.Group(), kind: k }; m.mira(d); expect(m.activa).toBe(false); d.alive = false; m.mira(d); m.mira(d); expect(m.ritmo).toBe(FRENO.min);
      for (let i = 0; i < 60; i++) m.update(1 / 60, 0); const parado = golpe.mock.calls.length; expect(parado).toBeLessThanOrEqual(2); expect(m.ritmo).toBe(1); // (el freno no se queda puesto aunque el cuerpo no avance)
      for (let i = 0; i < 180; i++) m.update(1 / 60, 1 / 60); expect(golpe.mock.calls.length).toBe(1 + guionMuerte(tipoMuerte(k.key)).length); expect(m.activa).toBe(false);
    }
  });
});
