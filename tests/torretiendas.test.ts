// 25/12 · SHAFT//: tiendas del pozo. Lógica pura.
import { describe, expect, it } from "vitest";
import { doorsOf, generateRaid } from "../src/game/raidgen";
import { floorInfo } from "../src/game/shaftpartida";
import { contenido } from "../src/game/torrecosas";
import { Modulos } from "../src/game/torremods";
import { abreCaja, Tienda, tiendaDe, TIENDAS, type TiendaId } from "../src/game/torretiendas";
import { dificultad, preparaPlanta, salasDe } from "../src/game/torreplanta";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
describe("tiendas del pozo", () => {
  it("siempre hay una antes del jefe, nunca en la primera ni en la del jefe, y salen los cinco tipos", () => {
    const v = new Set<string>(); let n = 0; for (let s = 1; s <= 200; s++) for (let f = 1; f <= 15; f++) { const t = tiendaDe(s * 911, floorInfo(s * 911, f)); if ((f - 1) % 5 === 3) expect(t).not.toBeNull(); if (f === 1 || f % 5 === 0) expect(t).toBeNull(); if (t) { n++; v.add(t); if (f <= 5) expect(t).not.toBe("negro"); } } expect(v.size).toBe(5); expect(n / 200).toBeGreaterThan(5);
  });
  it("escaparate: mismo surtido con la misma semilla, precios que suben por estrato y textos en los dos idiomas", () => {
    for (const id of Object.keys(TIENDAS) as TiendaId[]) for (const f of [4, 9, 14]) {
      const a = new Tienda(id, 77, floorInfo(77, f), new Modulos()), b = new Tienda(id, 77, floorInfo(77, f), new Modulos()); expect(a.articulos).toEqual(b.articulos); expect(a.articulos.length).toBeGreaterThanOrEqual(3);
      for (const x of a.articulos) { expect(x.precio).toBeGreaterThan(0); const k = x.mod ? [`to.m.${x.mod.id}`] : [`to.a.${x.id}`, `to.a.${x.id}.d`].slice(x.id === "rareza" ? 0 : 0, x.id === "rareza" ? 1 : 2); for (const q of k) { expect((MENUS_ES as Record<string, string>)[q], q).toBeTruthy(); expect((MENUS_EN as Record<string, string>)[q], q).toBeTruthy(); } }
    }
    const p = (f: number) => new Tienda("cerrajero", 5, floorInfo(5, f), new Modulos()).articulos[0].precio; expect(p(4)).toBe(45); expect(p(9)).toBeGreaterThan(45);
  });
  it("comprar y revender una llave nunca da beneficio, y cambiar el escaparate cuesta el doble cada vez", () => {
    for (const f of [4, 9, 14, 19]) { const l = new Tienda("cerrajero", 5, floorInfo(5, f), new Modulos()).articulos; expect(l.find((a) => a.id === "vendellave")!.precio).toBeLessThan(l.find((a) => a.id === "llave")!.precio * 0.75); }
    const t = new Tienda("proxy", 5, floorInfo(5, 4), new Modulos()), a = t.precioCambio!; t.cambia(); expect(t.precioCambio).toBe(a * 2);
  });
  it("la caja puede dar cualquier cosa", () => { const v = new Set<string>(); for (let i = 0; i < 100; i++) v.add(abreCaja(i / 100, (i * 7 % 100) / 100).t); expect(v.size).toBe(5); });
  it("el puesto queda en una pared sin puerta y no comparte sala con el santuario", () => {
    let n = 0; for (let s = 1; s <= 80; s++) for (const nn of [2, 3, 4, 7, 9]) { const seed = s * 7919, f = floorInfo(seed, nn), d = dificultad(f), map = generateRaid((seed * 31 + nn * 977) >>> 0, { rooms: salasDe(f), difficulty: d.nivel, theme: f.theme, layout: "chain", secrets: true, objectives: nn > 2 }), c = contenido(seed, f), p = preparaPlanta(map, f, c); if (!c.tienda) { expect(p.tienda).toBeNull(); continue; }
      if (!p.tienda) continue; n++; const room = map.rooms[p.tienda.sala], lado = p.tienda.dx === 1 ? "w" : p.tienda.dx === -1 ? "e" : p.tienda.dz === 1 ? "s" : "n"; expect(doorsOf(map, room)).not.toContain(lado); if (p.santuario) expect(Math.hypot(p.santuario.x - p.tienda.x, p.santuario.z - p.tienda.z)).toBeGreaterThan(6); }
    expect(n).toBeGreaterThan(100);
  });
});
