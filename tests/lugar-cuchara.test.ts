import { describe, expect, it } from "vitest";
import { NIVELES } from "../src/data/niveles";
import { Puente, vuelco } from "../src/game/lugar/grua";
import { Guion } from "../src/game/lugar/guion";

const n = NIVELES.find((q) => q.id === "e2-l4")!, g = n.gruas![0], DT = 1 / 60;
const corre = (k: Puente, m: Set<string>, s = 60) => { let t = 0; for (; t < s; t += DT) if (k.tick(DT, (q) => m.has(q)) === "quieta") break; return t; };
describe("cuchara que recorre la nave (2-4)", () => {
  it("se posa en la parada que se elige y se puede cambiar de lado", () => {
    const k = new Puente(g), G = new Guion(n), manda = (id: string) => G.usa(n.aparatos.find((a) => a.id === id)!); manda("izq1"); corre(k, G.marcas); expect(k.donde[0].map((v) => +v.toFixed(2))).toEqual([15, 0, 59]);
    manda("der1"); expect([...G.marcas]).not.toContain("izq1"); corre(k, G.marcas); expect(k.donde[0].map((v) => +v.toFixed(2))).toEqual([39, 0, 57]); manda("izq2"); corre(k, G.marcas); expect(k.donde[0][2]).toBeCloseTo(30);
    manda("der1"); expect(corre(k, G.marcas, 3)).toBeGreaterThanOrEqual(3); expect(k.donde[0][2]).toBeCloseTo(30); // (el puesto 1 ya no la hace volver)
  });
  it("en la última se queda colgada, sin soltarla, aunque haya alguien debajo", () => { const k = new Puente(g), m = new Set(["izq1"]); corre(k, m); m.add("tres"); let t = 0; for (; t < 40 && k.colgando < 0; t += DT) k.tick(DT, (q) => m.has(q), true); expect(k.colgando).toBe(0); expect(k.donde[0][1]).toBeCloseTo(4.2); expect(k.lleva).toBe(-1); expect(t).toBeLessThan(32); });
  it("viaja por encima de las pasarelas", () => { const k = new Puente(g), alto = Math.max(...n.pasarelas.map((p) => p.y)); expect(k.alto - g.cargas[0].h).toBeGreaterThan(alto + 2.5); });
  it("se vuelca de cero a uno sin saltos ni vuelta atrás", () => { let a = 0; for (let t = 0; t <= 6; t += 0.05) { const v = vuelco(t, 5); expect(v).toBeGreaterThanOrEqual(a); expect(v - a).toBeLessThan(0.03); a = v; } expect(a).toBe(1); });
});
