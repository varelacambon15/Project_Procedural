import { describe, expect, it } from "vitest";
import { NIVELES } from "../src/data/niveles";
import { Puente, type Fase } from "../src/game/lugar/grua";

const nivel = NIVELES.find((n) => n.id === "e2-l1")!, g = nivel.gruas![0], DT = 1 / 60;
/** Deja pasar hasta `s` segundos o hasta que se pare; devuelve las fases por las que pasa y lo que ha tardado. */
function corre(k: Puente, marcas: Set<string>, s = 60, tapa = false) { const f: Fase[] = []; let t = 0; for (; t < s; t += DT) { const p = k.tick(DT, (m) => marcas.has(m), tapa); if (p) f.push(p); if (p === "quieta") break; } return { f, t }; }

describe("puente grúa", () => {
  it("sin corriente no se mueve", () => { const k = new Puente(g); expect(corre(k, new Set(["puente0"]), 5).f).toEqual([]); expect(k.donde[0]).toEqual([...g.cargas[0].sitios[0].en]); });
  it("avisa, coge el chasis, lo lleva por alto y lo posa justo en su sitio", () => {
    const k = new Puente(g), { f, t } = corre(k, new Set(["corriente", "puente0"]));
    expect(f).toEqual(["aviso", "va", "baja", "coge", "sube", "lleva", "posa", "suelta", "alza", "quieta"]); expect(k.donde[0].map((v) => +v.toFixed(3))).toEqual([20, 2.4, 38]); expect(t).toBeLessThan(26);
  });
  it("el foso solo se cruza por donde está el puente, y nunca mientras cuelga", () => {
    const k = new Puente(g), m = new Set(["corriente"]), y = 2.4 + g.cargas[0].h, paso = () => [20, 36].map((x) => !k.cierra(x, y, 38)); expect(paso()).toEqual([false, false]);
    m.add("puente0"); for (let i = 0; i < 60 * 40 && k.fase !== "lleva"; i++) k.tick(DT, (q) => m.has(q)); expect(paso()).toEqual([false, false]); corre(k, m); expect(paso()).toEqual([true, false]);
    m.delete("puente0"); m.add("puente1"); corre(k, m); expect(paso()).toEqual([false, true]);
  });
  it("con alguien debajo no baja la carga", () => { const k = new Puente(g), m = new Set(["corriente", "puente0"]); corre(k, m, 45, true); expect(k.fase).toBe("posa"); expect(k.donde[0][1]).toBeGreaterThan(5); corre(k, m); expect(k.donde[0][1]).toBeCloseTo(2.4, 3); });
  it("sin gruista ya no empieza otro viaje, pero acaba el que lleva", () => {
    const k = new Puente(g), m = new Set(["corriente", "quita2"]); for (let i = 0; i < 60 * 40 && k.fase !== "lleva"; i++) k.tick(DT, (q) => m.has(q));
    m.add("sinGruista"); m.add("quita3"); corre(k, m); expect(k.donde[2][0]).toBeCloseTo(50.6, 2); expect(corre(k, m, 5).f).toEqual([]);
  });
});
