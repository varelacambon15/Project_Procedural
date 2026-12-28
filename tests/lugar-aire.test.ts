import { describe, expect, it } from "vitest";
import type { Corriente } from "../src/data/niveles/tipos";
import { abrigo, Soplo } from "../src/game/lugar/aire";

const tiro: Corriente = { id: "a", zona: "z", x0: 0, z0: 0, x1: 4, z1: 4, y0: 0, y1: 14, hacia: "arriba", v: 5, con: "abre" };
const viento: Corriente = { id: "b", zona: "z", x0: 0, z0: 0, x1: 20, z1: 6, y0: 0, y1: 4, hacia: "o", v: 6, sin: "corta", rachas: { calma: 3, aviso: 1, dura: 2 } };
const DT = 1 / 60;

describe("corrientes de aire", () => {
  it("el tiro solo sube con su compuerta abierta, y deja flotando en la boca sin pasarse", () => {
    const s = new Soplo(tiro); for (let i = 0; i < 120; i++) s.tick(DT, () => false); expect(s.empuja(2, 1, 2)).toBeNull();
    for (let i = 0; i < 120; i++) s.tick(DT, () => true); expect(s.empuja(2, 1, 2)![1]).toBeCloseTo(5); expect(s.empuja(6, 1, 2)).toBeNull();
    let y = 0, alto = 0; for (let i = 0; i < 60 * 12; i++) { y += (s.empuja(2, y, 2)?.[1] ?? -9) * DT; alto = Math.max(alto, y); } expect(y).toBeGreaterThan(13.8); expect(alto).toBeLessThan(14.1);
  });
  it("las rachas avisan antes de soplar, empujan hacia su lado y paran", () => {
    const s = new Soplo(viento), visto: [string, number][] = []; let max = 0; for (let i = 0; i < 60 * 12; i++) { const p = s.tick(DT, () => false); if (p) visto.push([p, i * DT]); const e = s.empuja(5, 1, 3); if (e) { expect(e[0]).toBeLessThanOrEqual(0); max = Math.max(max, -e[0]); } }
    expect(visto.map((v) => v[0])).toEqual(["aviso", "racha", "aviso", "racha"]); expect(visto[1][1] - visto[0][1]).toBeCloseTo(1, 1); expect(max).toBeCloseTo(6);
    for (let i = 0; i < 120; i++) s.tick(DT, () => true); expect(s.empuja(5, 1, 3)).toBeNull();
  });
  it("lo que pasa de la cintura abriga por el lado del que viene el aire; un bordillo, no", () => {
    const caja = (h: number) => [{ x0: 10, x1: 11, y0: 0, y1: h, z0: 0, z1: 2 }] as Parameters<typeof abrigo>[0];
    expect(abrigo(caja(1.6), "o", 9, 0, 1)).toBe(true); expect(abrigo(caja(1.6), "o", 12, 0, 1)).toBe(false); expect(abrigo(caja(0.4), "o", 9, 0, 1)).toBe(false); expect(abrigo(caja(1.6), "o", 9, 0, 4)).toBe(false);
  });
});
