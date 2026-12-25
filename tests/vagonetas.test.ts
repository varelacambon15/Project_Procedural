// Vagonetas de los niveles a mano: solo andan con alguien encima, respetan los topes, no atropellan y mantienen la distancia.
import { describe, expect, it } from "vitest";
import type { Vagoneta } from "../src/data/niveles/tipos";
import { Rodante } from "../src/game/lugar/vagonetas";

const BASE: Vagoneta = { id: "v", zona: "z", x0: 10, z: 5, largo: 5, ancho: 2, alto: 0.4, v: 3, topes: [{ hasta: 10 }, { con: "a", hasta: 40 }], carga: [] };
const rueda = (r: Rodante, s: number, marcas: string[], o: { ref?: number; monta?: boolean; tapa?: boolean } = {}) => { for (let i = 0; i < s * 60; i++) r.tick(1 / 60, (m) => marcas.includes(m), o.ref ?? null, !!o.monta, !!o.tapa); return r.x; };

describe("vagonetas", () => {
  it("espera a su marca y frena justo en el tope, sin pasarse", () => {
    const r = new Rodante(BASE);
    expect(rueda(r, 5, [])).toBe(10);
    expect(rueda(r, 30, ["a"])).toBeGreaterThan(39.9);
    expect(r.x).toBeLessThanOrEqual(40);
    expect(r.v).toBe(0);
  });
  it("la que se monta solo anda con alguien encima, y se para al bajarse", () => {
    const r = new Rodante({ ...BASE, monta: true });
    expect(rueda(r, 4, ["a"])).toBe(10);
    const x = rueda(r, 4, ["a"], { monta: true });
    expect(x).toBeGreaterThan(15);
    expect(rueda(r, 4, ["a"]) - x).toBeLessThan(3);
    expect(r.v).toBe(0);
  });
  it("con `sola` sigue rodando aunque se salte de ella, a la velocidad `lenta`", () => {
    const r = new Rodante({ ...BASE, monta: true, sola: "arde", lenta: ["arde", 1] });
    rueda(r, 5, ["a", "arde"]);
    expect(r.v).toBeCloseTo(1, 1);
  });
  it("se para en seco si hay alguien delante", () => {
    const r = new Rodante(BASE); rueda(r, 4, ["a"]);
    const x = r.x; expect(rueda(r, 2, ["a"], { tapa: true })).toBe(x);
  });
  it("la que va delante guarda la distancia con la que la sigue", () => {
    const r = new Rodante({ ...BASE, tras: { id: "o", d: 20 } });
    expect(rueda(r, 30, ["a"], { ref: 5 })).toBeLessThanOrEqual(25);
    expect(rueda(r, 30, ["a"], { ref: 30 })).toBeGreaterThan(39.9);
  });
});
