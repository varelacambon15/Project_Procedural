import { describe, expect, it } from "vitest";
import type { Escoria } from "../src/data/niveles/tipos";
import { CASTIGO, castiga } from "../src/game/lugar/castigo";
import { Vertido } from "../src/game/lugar/escoria";
import { EMBISTE, enCarril, faseDe } from "../src/game/lugar/jefe";

const quien = (boss: boolean) => { const q = { kind: { boss }, maxHp: 1000, center: {}, vulnT: 0, vuln: 1, golpes: [] as number[], quieto: 0, damage(n: number) { q.golpes.push(n); }, aturde(t: number) { q.quieto = t; } }; return q; };
describe("jefe por fases y máquinas del nivel", () => {
  it("lo que mata a la tropa a un jefe solo lo aturde y lo abre, y no se encadena", () => {
    const t = quien(false), j = quien(true); castiga(t as never, 1200); expect(t.golpes).toEqual([1200]); expect(t.quieto).toBe(0);
    castiga(j as never, 1200); expect(j.golpes).toEqual([1000 * CASTIGO.parte]); expect(j.quieto).toBe(CASTIGO.aturde); expect(j.vulnT).toBe(CASTIGO.abierto); expect(j.vuln).toBe(CASTIGO.dano);
    castiga(j as never, 1200); expect(j.golpes).toHaveLength(1);
  });
  it("las fases van con la vida, no se saltan atrás y admiten un golpe que se lleve dos", () => {
    const l = [{ hasta: 1 }, { hasta: 0.66 }, { hasta: 0.33 }]; expect(faseDe(l, -1, 1)).toBe(0); expect(faseDe(l, 0, 0.67)).toBe(0); expect(faseDe(l, 0, 0.66)).toBe(1); expect(faseDe(l, 1, 0.9)).toBe(1); expect(faseDe(l, 0, 0.1)).toBe(2);
  });
  it("la embestida avisa más de un segundo y se esquiva de lado", () => {
    expect(EMBISTE.avisa).toBeGreaterThan(1); expect(enCarril(0, 0, 0, 1, 0, 8, 15, EMBISTE.w)).toBe(true); expect(enCarril(0, 0, 0, 1, 2.1, 8, 15, EMBISTE.w)).toBe(false); expect(enCarril(0, 0, 0, 1, 0, 16, 15, EMBISTE.w)).toBe(false);
  });
  it("el suelo que se pierde no se enfría nunca y ningún enemigo lo pisa", () => {
    const e: Escoria = { id: "a", zona: "z", x0: 0, z0: 0, x1: 6, z1: 6, fondo: 0, y: 0.16, con: "si", boca: [3, 8, 3], eterna: true }, v = new Vertido(e); expect(v.cierra(3, 0, 3)).toBe(false);
    for (let i = 0; i < 60 * 90; i++) v.tick(1 / 60, () => true); expect(v.fase).toBe("quema"); expect(v.quema(3, 0.16, 3)).toBe(true); expect(v.cierra(3, 0, 3)).toBe(true); expect(v.calor).toBeGreaterThan(0.6);
  });
});
