// Desafíos por partida, partida del día y de la semana y encargos de Asalto y Raid (src/game/retos.ts).
import { ORDEN_ASALTO, ORDEN_EDIFICIOS, asaltosAbiertos, edificiosAbiertos, largoAsalto } from "../src/game/retos";
import { SITIOS } from "../src/game/autor/asalto";
import { TIPOS } from "../src/game/autor/edificio";
import { describe, expect, it } from "vitest";
import { acabaFija, apunta, claveFija, encargos, fija, minutos, quedan, refrescaRetos, sorteaRetos, type Parte } from "../src/game/retos";

const DIA = (n: number, h = 12) => new Date(2026, 11, 1 + n, h), parte = (o: Partial<Parte> = {}): Parte => ({ modo: "asalto", gana: true, s: 400, bajas: 30, cabeza: 10, cerca: 6, golpes: 3, cofres: 1, retos: 2, ...o });
describe("desafíos de una partida", () => {
  it("tres distintos, iguales para la misma semilla y alcanzables", () => { for (let s = 0; s < 200; s++) for (const d of [0, 1, 2] as const) { const l = sorteaRetos(s, d, 30, 540); expect(l).toEqual(sorteaRetos(s, d, 30, 540)); expect(new Set(l.map((c) => c.type)).size).toBe(3); for (const c of l) { expect(c.reward).toBeGreaterThan(0); if (c.type === "headshots" || c.type === "close") expect(c.goal).toBeLessThan(15); if (c.type === "time") expect(c.goal).toBeGreaterThan(400); } } });
});
describe("del día y de la semana", () => {
  it("la del día cambia cada día, la de la semana aguanta de lunes a domingo, y cada modo tiene la suya", () => {
    expect(fija("asalto", "dia", DIA(0, 1))).toEqual(fija("asalto", "dia", DIA(0, 23))); expect(fija("asalto", "dia", DIA(0)).seed).not.toBe(fija("asalto", "dia", DIA(1)).seed); expect(fija("asalto", "dia", DIA(0)).seed).not.toBe(fija("raid", "dia", DIA(0)).seed);
    expect(fija("raid", "semana", new Date(2026, 11, 7)).seed).toBe(fija("raid", "semana", new Date(2026, 11, 13, 23)).seed); expect(fija("raid", "semana", new Date(2026, 11, 13)).seed).not.toBe(fija("raid", "semana", new Date(2026, 11, 14)).seed);
  });
  it("el premio se cobra una vez y el tiempo solo mejora", () => { const s = refrescaRetos(null, DIA(0)), f = fija("asalto", "semana", DIA(0)); expect(acabaFija(s, f, 500)).toEqual({ record: true, premio: f.premio }); expect(acabaFija(s, f, 520)).toEqual({ record: false, premio: null }); expect(acabaFija(s, f, 480)).toEqual({ record: true, premio: null }); expect(s.tiempos[claveFija(f)]).toBe(480); });
  it("lo que queda", () => { expect(quedan("dia", new Date(2026, 11, 7, 22, 30))).toBe(2); expect(quedan("semana", new Date(2026, 11, 13, 23, 0))).toBe(1); expect(quedan("semana", new Date(2026, 11, 7, 0, 0))).toBe(168); expect(minutos(75)).toBe("1:15"); });
});
describe("encargos", () => {
  it("tres del día y dos de la semana, sin repetir, un año entero", () => { for (let i = 0; i < 365; i++) { const l = encargos(DIA(i)); expect(l.filter((e) => e.plazo === "dia")).toHaveLength(3); expect(l.filter((e) => e.plazo === "semana")).toHaveLength(2); expect(new Set(l.map((e) => e.pide)).size).toBe(5); } });
  it("cuentan, pagan una vez y caducan; los récords se quedan", () => {
    const s = refrescaRetos(null, DIA(0)); let pagados = 0; for (let i = 0; i < 40; i++) pagados += apunta(s, parte({ modo: i % 2 ? "raid" : "asalto" }), DIA(0)).length; expect(pagados).toBe(5); expect(apunta(s, parte(), DIA(0))).toEqual([]); s.tiempos["asalto:medio"] = 300; expect(s.total).toBe(82);
    const m = refrescaRetos(JSON.parse(JSON.stringify(s)), DIA(1)); expect(m.hechos).toHaveLength(2); expect(Object.keys(m.prog)).toHaveLength(2); expect(m.tiempos["asalto:medio"]).toBe(300); expect(refrescaRetos(s, DIA(20)).hechos).toHaveLength(0);
  });
  it("perder cuenta las bajas pero no la victoria ni los desafíos; y un guardado roto no rompe nada", () => { const s = refrescaRetos({ prog: "x", hechos: [3, "asalto:dia:2020-01-01"], tiempos: { a: NaN, "raid:torre": 200 }, total: "z" }, DIA(0)); expect(s).toMatchObject({ prog: {}, hechos: [], tiempos: { "raid:torre": 200 }, total: 0 }); apunta(s, parte({ gana: false }), DIA(0)); expect(s.total).toBe(0); for (const e of encargos(DIA(0))) if (["ganar", "asalto", "raid", "retos"].includes(e.pide)) expect(s.prog[e.id]).toBe(0); });
});

describe("edificios de Raid que se abren de uno en uno", () => {
  it("se empieza con uno y ganar en cada uno abre el siguiente", () => {
    const t: Record<string, number> = {}; expect(edificiosAbiertos(t)).toEqual([ORDEN_EDIFICIOS[0]]);
    ORDEN_EDIFICIOS.forEach((id, i) => { t[`raid:${id}`] = 300; expect(edificiosAbiertos(t).length).toBe(Math.min(ORDEN_EDIFICIOS.length, i + 2)); });
  });
  it("el orden cubre todos los tipos y uno ganado en la partida del día queda abierto", () => {
    expect([...ORDEN_EDIFICIOS].sort()).toEqual(Object.keys(TIPOS).sort());
    expect(edificiosAbiertos({ "raid:torre": 200 })).toEqual(["oficinas", "torre"]);
  });
});
describe("escenarios de Asalto", () => {
  it("se abren de uno en uno y cada uno trae su longitud", () => {
    expect([...ORDEN_ASALTO].sort()).toEqual(Object.keys(SITIOS).sort()); const t: Record<string, number> = {}; expect(asaltosAbiertos(t)).toEqual([ORDEN_ASALTO[0]]);
    ORDEN_ASALTO.forEach((id, i) => { t[`asalto:${id}`] = 300; expect(asaltosAbiertos(t).length).toBe(Math.min(ORDEN_ASALTO.length, i + 2)); });
    expect(ORDEN_ASALTO.map(largoAsalto)).toEqual(["corto", "corto", "medio", "medio", "medio", "largo", "largo", "largo"]);
  });
});
