// 25/12 · SHAFT//: qué hay en cada planta (cofres, santuario, condición, afijos). Lógica pura.
import { describe, expect, it } from "vitest";
import { afijosDe, COFRES, CONDICIONES, contenido, TRATOS, type TratoId } from "../src/game/torrecosas";
import { floorInfo, isBossFloor } from "../src/game/shaftpartida";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
const todas = [...Array(120).keys()].flatMap((s) => [...Array(20).keys()].map((i) => ({ s: s * 977 + 5, f: i + 1, c: contenido(s * 977 + 5, floorInfo(s * 977 + 5, i + 1)) })));
describe("contenido de planta", () => {
  it("la misma semilla da lo mismo", () => { for (const x of todas.slice(0, 60)) expect(contenido(x.s, floorInfo(x.s, x.f))).toEqual(x.c); });
  it("planta 1 y plantas de jefe, sin cofres, santuario ni condición", () => { for (const x of todas) if (x.f === 1 || isBossFloor(x.f)) expect([x.c.cofres.length, x.c.tratos.length, x.c.condicion]).toEqual([0, 0, null]); });
  it("si hay cofres, siempre hay uno sin llave y alguien lleva una", () => { for (const x of todas) if (x.c.cofres.length) { expect(COFRES[x.c.cofres[0]].llaves).toBe(0); expect(x.c.llaveros.length).toBeGreaterThan(0); expect(x.c.llaveros[0]).toBeLessThanOrEqual(6); } });
  it("el santuario ofrece dos tratos distintos y permitidos a esa altura", () => { let n = 0; for (const x of todas) if (x.c.tratos.length) { n++; expect(new Set(x.c.tratos).size).toBe(2); for (const t of x.c.tratos) expect(x.f).toBeGreaterThanOrEqual(TRATOS[t].desde); } expect(n).toBeGreaterThan(300); });
  it("las condiciones no salen antes de la planta 6 y salen todas", () => { const v = new Set<string>(); for (const x of todas) if (x.c.condicion) { expect(x.f).toBeGreaterThanOrEqual(6); v.add(x.c.condicion); } expect(v.size).toBe(Object.keys(CONDICIONES).length); });
  it("afijos: ninguno al principio, uno después y dos distintos desde el estrato 3", () => { const r = () => 0.4; expect(afijosDe(2, r)).toHaveLength(0); expect(afijosDe(4, r)).toHaveLength(1); expect(new Set(afijosDe(12, r)).size).toBe(2); });
  it("textos en los dos idiomas", () => { const k = [...(Object.keys(TRATOS) as TratoId[]).flatMap((t) => [`to.t.${t}`, `to.t.${t}.paga`, `to.t.${t}.da`]), ...Object.keys(CONDICIONES).flatMap((c) => [`to.cn.${c}`, `to.cn.${c}.d`]), ...["llavero", "volatil", "dividido", "inestable", "acelerado", "invocador", "pesado", "eco"].map((a) => `to.af.${a}`)]; for (const x of k) { expect((MENUS_ES as Record<string, string>)[x], x).toBeTruthy(); expect((MENUS_EN as Record<string, string>)[x], x).toBeTruthy(); } });
});
