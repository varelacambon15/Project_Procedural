// 1-10: cruzar la puerta norte mientras se cierra dejaba fuera de la sala del jefe, con todas las demás puertas ya cerradas.
import { describe, expect, it } from "vitest";
import { NIVELES } from "../src/data/niveles";
import { Guion } from "../src/game/lugar/guion";

const n = NIVELES.find((q) => q.id === "e1-l10")!;
const dentro = () => { const g = new Guion(n); g.haz([{ hacer: "marca", id: "listo" }]); g.pisa(30, 0, 20); return g; };
describe("la sala del jefe del 1-10", () => {
  it("se cierra al entrar y vuelve a abrirse si te has quedado fuera", () => {
    const g = dentro(), norte = g.puertaDe("norte"); expect(g.puerta(norte)).toBe("cerrada");
    g.pisa(30, 0, 12); expect(g.puerta(norte)).toBe("abierta");
    g.pisa(30, 0, 18); expect(g.puerta(norte)).toBe("cerrada");
  });
  it("no manda a un circuito que el jefe todavía no usa", () => {
    const g = dentro(); g.haz([{ hacer: "marca", id: "vivo1" }]); expect(g.meta()).toEqual([13, 1.4, 25.6]);
    g.haz([{ hacer: "marca", id: "corte1" }]); expect(g.meta()).toEqual(g.paso!.en); expect(g.texto()).toEqual(g.paso!.espera);
    g.haz([{ hacer: "marca", id: "vivo2" }]); expect(g.meta()).toEqual([32.6, 1.4, 46]); expect(g.texto()).toEqual(g.paso!.texto);
  });
});
