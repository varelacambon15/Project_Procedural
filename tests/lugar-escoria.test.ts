import { describe, expect, it } from "vitest";
import type { Escoria } from "../src/data/niveles/tipos";
import { AGUANTE, Vertido, VERTIDO } from "../src/game/lugar/escoria";

const e: Escoria = { id: "a", zona: "z", x0: 0, z0: 0, x1: 6, z1: 10, fondo: 0, y: 2.6, con: "si", boca: [3, 8, 5] }, D = 1 / 60;
const hasta = (v: Vertido, fase: string, peso = false) => { let t = 0; for (; v.fase !== fase && t < 60; t += D) v.tick(D, () => true, peso); return t; };
describe("escoria que se vuelca", () => {
  it("sin su marca no cae; con ella avisa, llena, quema, hace costra y queda firme, en ese orden", () => {
    const v = new Vertido(e); for (let i = 0; i < 600; i++) v.tick(D, () => false); expect(v.fase).toBe("nada"); expect(v.y).toBe(0);
    const fases: string[] = []; for (let i = 0; i < 60 * 40; i++) { const f = v.tick(D, () => true); if (f) fases.push(f); } expect(fases).toEqual(["aviso", "cae", "quema", "costra", "firme"]); expect(v.y).toBe(2.6); expect(v.calor).toBe(0);
  });
  it("avisa más de dos segundos antes de que caiga nada", () => { const v = new Vertido(e), t = hasta(v, "cae"); expect(t).toBeGreaterThan(2); expect(t).toBeCloseTo(VERTIDO.aviso, 1); });
  it("quema mientras está al rojo; la costra aguanta a quien pasa y cede bajo quien se para; firme no quema nunca", () => {
    const v = new Vertido(e); hasta(v, "quema"); expect(v.quema(3, 2.6, 5)).toBe(true); expect(v.quema(8, 2.6, 5)).toBe(false); hasta(v, "costra"); expect(v.quema(3, 2.6, 5)).toBe(false);
    for (let t = 0; t < AGUANTE - 0.2; t += D) v.tick(D, () => true, true); expect(v.quema(3, 2.6, 5)).toBe(false); for (let t = 0; t < 0.4; t += D) v.tick(D, () => true, true); expect(v.quema(3, 2.6, 5)).toBe(true);
    for (let t = 0; t < 1; t += D) v.tick(D, () => true, false); expect(v.quema(3, 2.6, 5)).toBe(false); hasta(v, "firme", true); expect(v.quema(3, 2.6, 5)).toBe(false);
  });
  it("a los enemigos les cierra lo de abajo al llenarse y no les abre lo de arriba hasta que es firme", () => {
    const v = new Vertido(e); expect(v.cierra(3, 2.6, 5)).toBe(true); expect(v.cierra(3, 0, 5)).toBe(false); hasta(v, "costra"); expect(v.cierra(3, 2.6, 5)).toBe(true); expect(v.cierra(3, 0, 5)).toBe(true); hasta(v, "firme"); expect(v.cierra(3, 2.6, 5)).toBe(false); expect(v.cierra(3, 0, 5)).toBe(true); expect(v.cierra(9, 0, 5)).toBe(false);
  });
});
