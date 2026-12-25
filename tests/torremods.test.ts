import { describe, expect, it } from "vitest";
import { MOD, MODULOS, Modulos, SINERGIAS, modDef } from "../src/game/torremods";
import { MOD_ICONS } from "../src/game/ui/modicons";
import { hasKey } from "../src/i18n";

const con = (...ids: string[]) => { const m = new Modulos(); for (const i of ids) m.coge(i); return m; };
describe("Módulos del pozo (Descenso)", () => {
  it("tres cartas distintas, siempre las mismas para la misma planta, con una maldita como mucho y sin repetir lo que ya no cabe", () => {
    const cuenta: Record<string, number> = {};
    for (let s = 1; s <= 400; s++) for (const p of [2, 3, 7, 16]) {
      const m = con("gracia"), c = m.cartas(s * 7919, p); expect(new Set(c.map((x) => x.id)).size).toBe(3); expect(m.cartas(s * 7919, p)).toEqual(c);
      expect(c.filter((x) => x.r === "maldito").length).toBeLessThanOrEqual(1); expect(c.some((x) => x.id === "gracia")).toBe(false); expect(c.some((x) => x.r !== "comun")).toBe(true); for (const x of c) { expect(x.desde ?? 1).toBeLessThanOrEqual(p); cuenta[x.id] = (cuenta[x.id] ?? 0) + 1; }
      expect(m.cartas(s, p, true).every((x) => x.r !== "comun")).toBe(true);
    }
    for (const d of MODULOS) if (d.id !== "gracia") expect(cuenta[d.id] ?? 0, d.id).toBeGreaterThan(10);
  });
  it("con todo cogido no se queda colgado y el tope de copias se respeta", () => {
    const m = new Modulos(); for (const d of MODULOS) { for (let i = 0; i < d.max; i++) expect(m.coge(d.id)).not.toBeUndefined(); expect(m.coge(d.id)).toBeUndefined(); } expect(m.cartas(1, 9)).toEqual([]);
  });
  it("armas: daño, remate, sexto impacto, desenfunde y balas ardiendo", () => {
    expect(con("calibre", "calibre").dano(0, false, 2)).toBeCloseTo(1.24); expect(con("firma").dano(50, false, 2)).toBeCloseTo(1.2);
    expect(con("ultima").dano(0, false, 1)).toBeCloseTo(1.6); expect(con("ultima").dano(0, false, 2)).toBe(1); expect(con("simbiosis").dano(0, true, 2)).toBeCloseTo(1.4);
    expect(con("gracia").remata(0.19)).toBe(true); expect(con("gracia").remata(0.21)).toBe(false); expect(new Modulos().remata(0.01)).toBe(false);
    const g = con("gatillo"); expect(Array.from({ length: 12 }, () => g.impacto()).map((x, i) => (x ? i + 1 : 0)).filter(Boolean)).toEqual([6, 12]);
    const d = con("desenfunde"); d.saca(0); expect([d.disparo(), d.disparo()]).toEqual([2, 1]); expect([1, 3, 4].map((n) => con("caliente").arde(n))).toEqual([true, true, false]);
  });
  it("cuerpo: segundo aliento una vez por planta y la vida de reserva se gasta", () => {
    const m = con("aliento", "vida"); expect(m.salva(1)).toBe(0.01); expect(m.salva(1)).toBe(MOD.vida); expect(m.salva(1)).toBe(0); expect(m.salva(2)).toBe(0.01); expect(m.has("vida")).toBe(false);
    const r = con("reactivo"); expect(r.golpe(0.1)).toBeNull(); expect(r.golpe(0.3)).not.toBeNull(); expect(r.golpe(0.3)).toBeNull(); r.tick(MOD.reactivo.espera); expect(r.golpe(0.3)).not.toBeNull();
  });
  it("sinergias: se avisan al completar la pareja, y solo entonces", () => {
    for (const s of SINERGIAS) { const m = new Modulos(); expect(m.coge(s.a)).toBeNull(); expect(m.coge(s.b), s.id).toBe(s.id); expect(modDef(s.a) && modDef(s.b)).toBeTruthy(); }
    expect(con("gatillo", "descarga").pulso!.radio).toBeGreaterThan(con("descarga").pulso!.radio);
    const p = con("desenfunde", "gracia"); p.saca(10); expect(p.rellena(12)).toBe(true); expect(p.rellena(13)).toBe(false);
  });
  it("sin módulos nada cambia, y malditos con su coste", () => {
    const m = new Modulos(); expect([m.dano(80, true, 1), m.cadencia, m.cargador, m.velocidad, m.vidaMax, m.aguante, m.fragmentos, m.codicia(1.4), m.precio, m.tope, m.disparo()]).toEqual([1, 1, 1, 1, 1, 1, 1, 1.4, 1, 100, 1]);
    expect(con("hambre", "prisa").ritmo).toEqual([0.25, 0.2]); expect(con("avaricia").tope).toBe(80); expect(con("avaricia").codicia(1.4)).toBeCloseTo(1.8); expect(con("pacto").vidaMax).toBeCloseTo(0.7);
  });
  it("icono propio y textos en los dos idiomas", () => {
    expect([...MOD_ICONS].sort()).toEqual(MODULOS.map((m) => m.id).sort());
    for (const l of ["es", "en"] as const) for (const k of [...MODULOS.map((m) => `to.m.${m.id}`), ...SINERGIAS.map((s) => `to.s.${s.id}`)]) for (const x of [k, `${k}.d`]) expect(hasKey(l, x), `${l} ${x}`).toBe(true);
  });
});
