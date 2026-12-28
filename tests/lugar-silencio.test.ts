import { describe, expect, it } from "vitest";
import { nivelDe } from "../src/data/niveles";
import { Guion } from "../src/game/lugar/guion";
import { Medidor, SIL, type SucesoSilencio } from "../src/game/lugar/silencio";

const n = nivelDe("e3-l1")!, s = n.silencio!, DT = 1 / 60;
const nuevo = (...m: string[]) => { const k = new Medidor(s), marcas = new Set(["dentro", ...m]), tiene = (q: string) => marcas.has(q); return { k, marcas, tiene, corre: (seg: number) => { const l: SucesoSilencio[] = []; for (let t = 0; t < seg; t += DT) { const e = k.tick(DT, tiene); if (e) l.push(e); } return l; } }; };

describe("silencio", () => {
  it("antes de entrar no cuenta; dentro sube con los tiros y baja callado", () => {
    const fuera = new Medidor(s); fuera.suena("tiro", "rifle", () => false); expect(fuera.v).toBe(0);
    const { k, tiene, corre } = nuevo(); for (let i = 0; i < 6; i++) k.suena("tiro", "pistol", tiene); expect(k.v).toBeCloseTo(0.42, 5);
    corre(SIL.espera * 0.9); expect(k.v).toBeCloseTo(0.42, 5); corre(5); expect(k.v).toBe(0);
  });
  it("golpear o llevar silenciador casi no cuenta: cuarenta seguidos no la llenan", () => {
    const { k, tiene } = nuevo(); for (let i = 0; i < 20; i++) { k.suena("golpe", "", tiene); k.suena("callado", "rifle", tiene); } expect(k.v).toBeLessThan(SIL.medio);
  });
  it("avisa a media escala y, llena, cierra y manda una guardia distinta cada vez; al caer se abre", () => {
    const { k, marcas, tiene, corre } = nuevo(), vistas: string[] = [];
    for (let g = 0; g < 3; g++) { const l: SucesoSilencio[] = []; for (let i = 0; i < 30 && !k.cerrado; i++) { k.suena("tiro", "rifle", tiene); l.push(...corre(0.1)); } expect(l).toEqual(["medio", "lleno"]); vistas.push(k.guardia); expect(corre(SIL.min - 0.5)).toEqual([]); marcas.add(`limpio:${k.guardia}`); expect(corre(1)).toEqual(["abre"]); expect(k.v).toBe(0); }
    expect(vistas).toEqual(s.guardias); for (let i = 0; i < 30; i++) k.suena("tiro", "rifle", tiene); expect(corre(2)).toEqual([]); // (gastadas las tres, ya no cuenta)
  });
  it("nadie se queda encerrado para siempre: a los pocos segundos se abre aunque quede guardia", () => {
    const { k, tiene, corre } = nuevo(); for (let i = 0; i < 30; i++) k.suena("tiro", "sniper", tiene); expect(corre(SIL.max - 1)).toEqual(["lleno"]); expect(corre(2)).toEqual(["abre"]);
  });
  it("el reloj lo llena él solo en cuatro campanadas, aunque ya no quede guardia o esté cerrado", () => {
    for (const cerrado of [false, true]) { const { k, marcas, tiene, corre } = nuevo(); if (cerrado) { for (let i = 0; i < 30; i++) k.suena("tiro", "sniper", tiene); corre(1); } else k.i = 3; marcas.add("sellado"); expect(corre(SIL.gong * 4)).toEqual(["gong", "gong", "gong", "lleno"]); expect(k.guardia).toBe("hora"); marcas.add("callado"); corre(0.1); expect(k.cerrado).toBe(false); }
  });
  it("las persianas cierran la planta y dejan libre la galería", () => {
    const g = new Guion(n), cerradas = () => n.puertas.filter((p) => g.puerta(p) === "cerrada").map((p) => p.id); expect(cerradas()).toEqual(["bajada"]);
    g.haz([{ hacer: "marca", id: "persianas" }]); expect(cerradas().sort()).toEqual(["bajada", "entrada", "ficheros", "mapas", "servicio"]); g.haz([{ hacer: "quita", ids: ["persianas"] }]); expect(cerradas()).toEqual(["bajada"]);
  });
});
