// Correo neumático (etapa 3, nivel 4): la cuenta de una cápsula por su tubo, sin pintar nada.
import { describe, expect, it } from "vitest";
import { tuboCorreo, Viaje } from "../src/game/lugar/correo";
import type { Envio } from "../src/data/niveles/tipos";
const e = (q: Partial<Envio> = {}): Envio => ({ id: "a", con: "va", via: [[0, 1, 0], [0, 5, 0], [6, 5, 0]], carga: "bomba", v: 5, ...q });
const corre = (v: Viaje, s: number, devuelta = false) => { const l: string[] = []; for (let i = 0; i < s * 60; i++) { const f = v.tick(1 / 60, false, devuelta); if (f) l.push(f); } return l; };
describe("correo neumático", () => {
  it("no sale sin su marca, y al salir recorre el tubo entero", () => {
    const v = new Viaje(e()); expect(v.largo).toBe(10); expect(corre(v, 1)).toEqual([]); expect(v.tick(0.01, true, false)).toBe("sale"); expect(corre(v, 1)).toEqual([]); expect(v.en().p[0]).toBeGreaterThan(0.5); expect(v.en().d).toEqual([1, 0, 0]); expect(corre(v, 1.2)).toEqual(["llega"]); expect(v.fase).toBe("casa");
  });
  it("la que espera revienta si nadie la devuelve", () => { const v = new Viaje(e({ espera: 2 })); v.tick(0.01, true, false); expect(corre(v, 2.1)).toEqual(["llega"]); expect(v.fase).toBe("espera"); expect(corre(v, 2.1)).toEqual(["revienta"]); });
  it("devuelta, vuelve por donde vino y no revienta en la bandeja", () => { const v = new Viaje(e({ espera: 5 })); v.tick(0.01, true, false); corre(v, 2.1); expect(corre(v, 3, true)).toEqual(["vuelve", "devuelta"]); expect(v.s).toBe(0); });
  it("un tubo de 33 m se hace con menos de 60 piezas", () => { expect(tuboCorreo([[0, 0, 0], [0, 3, 0], [30, 3, 0]], 4).length).toBeLessThan(60); });
});
