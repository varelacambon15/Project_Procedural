// El agua que sube y baja: fases, hondura y cuánto frena.
import { describe, expect, it } from "vitest";
import { Aguas, CUBRE, frenoAgua, VADO } from "../src/game/lugar/agua";

const b = [{ id: "b", zona: "z", x0: 0, z0: 0, x1: 10, z1: 10, y: 0, fondo: 0 }];
describe("agua de los niveles", () => {
  it("sube por fases y se para en cada una lo que toca", () => {
    const a = new Aguas(b); a.fases("b", [[0.4, 2], [0.4, 3], [1.6, 4]]); const pasa = (s: number) => { for (let t = 0; t < s - 1e-6; t += 0.05) a.tick(0.05); return a.y[0]; };
    expect(pasa(2)).toBeCloseTo(0.4, 1); expect(pasa(2.8)).toBeCloseTo(0.4, 1); expect(pasa(2.2)).toBeGreaterThan(0.6); expect(pasa(4)).toBeCloseTo(1.6, 1); expect(a.tick(0.05)).toBe(false);
  });
  it("mide la hondura solo dentro de la balsa", () => {
    const a = new Aguas(b); a.pon("b", 2); expect(a.hondo(5, 0, 5)).toBeCloseTo(2); expect(a.hondo(5, 3, 5)).toBeLessThanOrEqual(0); expect(a.hondo(12, 0, 5)).toBeLessThanOrEqual(0); expect(a.dentro(5, 1.6, 5)).toBe(true); expect(a.dentro(5, 2.4, 5)).toBe(false);
  });
  it("frena más cuanto más cubre, sin llegar a parar", () => {
    expect(frenoAgua(0)).toBe(1); expect(frenoAgua(0.8)).toBeLessThan(frenoAgua(0.3)); expect(frenoAgua(3)).toBeGreaterThan(0.3); expect(VADO).toBeLessThan(CUBRE);
  });
});
