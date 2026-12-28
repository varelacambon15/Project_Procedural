// 25/12 · SHAFT//: salas especiales. Lógica pura.
import { describe, expect, it } from "vitest";
import { ESCALERA, SALAS, SalaEspecial, salaDe, TABLA, tirada, TRAGA, type SalaId } from "../src/game/torresalas";
import { floorInfo, isBossFloor } from "../src/game/shaftpartida";
import { mulberry32 } from "../src/weapons/rng";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
describe("salas especiales", () => {
  it("cada una desde su planta, nunca con jefe ni en la 1, sin repetir seguidas, y salen todas", () => { const v = new Map<string, number>(); let n = 0; for (let s = 0; s < 200; s++) { let a: SalaId | null = null; for (let f = 1; f <= 14; f++) { const x = salaDe(s * 977 + 5, floorInfo(s * 977 + 5, f)); if (f === 1 || isBossFloor(f)) expect(x).toBeNull(); else n++; if (x) { expect(f).toBeGreaterThanOrEqual(SALAS[x].desde); expect(x).not.toBe(a); v.set(x, (v.get(x) ?? 0) + 1); } a = x; } } expect(v.size).toBe(Object.keys(SALAS).length); const t = [...v.values()].reduce((q, w) => q + w, 0) / n; expect(t).toBeGreaterThan(0.45); expect(t).toBeLessThan(0.65); });
  it("la tragaperras enseña lo que paga y no regala: devuelve entre la mitad y algo más de lo que cuesta", () => {
    expect(TABLA.reduce((a, q) => a + q.p, 0)).toBeLessThan(0.65); const r = mulberry32(7), vale = { rara: 120, epica: 280 } as Record<string, number>, mod = { comun: 70, raro: 160, legendario: 420, maldito: 80 }; let suma = 0; const N = 20000;
    for (let i = 0; i < N; i++) { const { rodillos, da } = tirada(r), m = Math.max(...rodillos.map((s) => rodillos.filter((q) => q === s).length)); expect(rodillos).toHaveLength(3); if (da.t === "nada") expect(m).toBe(1); else expect(m).toBeGreaterThanOrEqual(2); suma += da.t === "fg" ? da.n : da.t === "llaves" ? da.n * 45 : da.t === "arma" ? vale[da.r] : da.t === "modulo" ? mod[da.r] : 0; }
    expect(suma / N).toBeGreaterThan(TRAGA.precio * 0.5); expect(suma / N).toBeLessThan(TRAGA.precio * 1.15);
  });
  it("la tragaperras se apaga tras sus tiradas", () => { const s = new SalaEspecial("tragaperras", 3, 4); let n = 0; while (s.tira()) n++; expect(n).toBe(TRAGA.tope); });
  it("doble o nada: sube, se pierde o se coge una sola vez", () => {
    let arriba = 0, nada = 0; for (let k = 0; k < 400; k++) { const s = new SalaEspecial("doble", k * 31, 4); while (!s.cerrada && s.escalon.sube) s.dobla(); if (s.perdida) { nada++; expect(s.coge()).toBeNull(); } else { arriba++; expect(s.n).toBe(ESCALERA.length - 1); expect(s.coge()).toEqual(ESCALERA.at(-1)!.da); expect(s.coge()).toBeNull(); expect(s.dobla()).toBe(false); } }
    expect(arriba).toBeGreaterThan(20); expect(nada).toBeGreaterThan(arriba);
  });
  it("el cebo puede ser cualquiera de los tres", () => { const v = new Set([...Array(60).keys()].map((k) => new SalaEspecial("cebo", k * 7919, 4).cebo)); expect([...v].sort()).toEqual([0, 1, 2]); });
  it("textos en los dos idiomas", () => { for (const k of ["to.sl.tragaperras", "to.sl.doble", "to.sl.tragaperras.d", "to.sl.doble.d", "to.sl.tira", "to.sl.dobla", "to.sl.coge", "to.sl.perdido", "to.sl.apagada", "to.sl.cebo", "to.sl.nada", "to.sl.corr"]) for (const m of [MENUS_EN, MENUS_ES] as Record<string, string>[]) expect(m[k], k).toBeTruthy(); });
});
