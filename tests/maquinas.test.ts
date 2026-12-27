// Cintas y montacargas de los niveles a mano: adónde llevan y cuándo se mueven.
import { describe, expect, it } from "vitest";
import type { Cinta, Plataforma } from "../src/data/niveles/tipos";
import { arrastre, bultosEn, Montacargas, PASO_BULTO, posaBrazo, VUELTA } from "../src/game/lugar/maquinas";

const cinta = (x0: number, x1: number): Cinta => ({ id: "c", zona: "z", x0, x1, z0: 4, z1: 5.6, y: 0.4, hacia: "o", v: 1.5, bultos: true });
const P: Plataforma = { id: "m", zona: "z", x0: 0, z0: 0, x1: 4, z1: 4, y: 7.2, suelo: 0.12, paradas: [5, 7.2], auto: [{ con: "a", a: 5 }, { con: "b", a: 7.2 }] };
const corre = (m: Montacargas, s: number, yo: { x: number; y: number; z: number }, marcas: string[] = []) => { let llega = false; for (let t = 0; t < s; t += 1 / 60) { const en = m.encima(yo.x, yo.y, yo.z), r = m.tick(1 / 60, yo, (q) => marcas.includes(q)); if (en) yo.y += r.dy; llega ||= r.llega; } return llega; };
describe("cintas", () => {
  it("los bultos avanzan hacia donde va la cinta y casan de un tramo al siguiente", () => {
    const a = bultosEn(cinta(0, 10), 3).map((b) => b[0]), b = bultosEn(cinta(0, 10), 3.2).map((q) => q[0]); expect(a.length).toBeGreaterThan(1); expect(b.some((x) => Math.abs(x - (a[1] - 0.3)) < 1e-6)).toBe(true);
    const todo = bultosEn(cinta(0, 20), 7.7).map((q) => q[0]), dos = [...bultosEn(cinta(0, 10), 7.7), ...bultosEn(cinta(10, 20), 7.7)].map((q) => q[0]); dos.forEach((x, i) => expect(x).toBeCloseTo(todo[i])); expect(dos.length).toBe(todo.length); for (let i = 1; i < todo.length; i++) expect(todo[i] - todo[i - 1]).toBeCloseTo(PASO_BULTO);
  });
  it("arrastra solo a quien está encima", () => { expect(arrastre(cinta(0, 10), 5, 0.4, 5)).toEqual([-1.5, 0]); expect(arrastre(cinta(0, 10), 5, 0, 5)).toBeNull(); expect(arrastre(cinta(0, 10), 5, 0.4, 7)).toBeNull(); });
});
describe("montacargas", () => {
  it("va adonde se le manda y avisa al llegar", () => { const m = new Montacargas(P); m.ve(0.12, 6); expect(corre(m, 6.2, { x: 9, y: 0, z: 9 })).toBe(true); expect(m.y).toBeCloseTo(0.12); });
  it("sube a quien se monta, hasta donde toque, y vuelve a por quien se ha caído", () => {
    const m = new Montacargas({ ...P, y: 0.12 }), yo = { x: 2, y: 0.12, z: 2 }; corre(m, 3, yo); expect(m.y).toBeCloseTo(0.12); corre(m, 8, yo, ["a"]); expect(m.y).toBeCloseTo(5); expect(yo.y).toBeCloseTo(5, 1);
    const abajo = { x: 2, y: 0, z: 5.5 }; corre(m, 9, abajo, ["a"]); expect(m.y).toBeCloseTo(0.12); const otra = { x: 2, y: 0.12, z: 2 }; corre(m, 12, otra, ["a", "b"]); expect(m.y).toBeCloseTo(7.2);
  });
  it("baja solo a esperar a quien se ha tirado, ande por donde ande, y luego lo sube", () => {
    for (const yo of [{ x: 20, y: 0, z: 20 }, { x: 5, y: 3.6, z: 2 }, { x: -9, y: 1.24, z: 1 }]) { const m = new Montacargas({ ...P, y: 5 }); corre(m, 9, yo, ["a"]); expect(m.y).toBeCloseTo(0.12); const en = { x: 2, y: 0.12, z: 2 }; corre(m, 9, en, ["a"]); expect(en.y).toBeCloseTo(5, 1); }
    const alto = new Montacargas({ ...P, y: 7.2 }); corre(alto, 9, { x: 2, y: 7.2, z: 9 }, ["a", "b"]); expect(alto.y).toBeCloseTo(7.2); // (a quien ya ha salido arriba no se le va)
  });
  it("subido a la carga del montacargas también cuenta como montado: arranca y te lleva", () => { const m = new Montacargas({ ...P, y: 5 }), yo = { x: 3, y: 5.92, z: 1 }; corre(m, 6, yo, ["a", "b"]); expect(m.y).toBeCloseTo(7.2); expect(yo.y).toBeCloseTo(8.12, 1); });
  it("no aplasta a quien está debajo", () => { const m = new Montacargas(P); m.ve(0.12, 6); corre(m, 12, { x: 2, y: 0, z: 2 }); expect(m.y).toBeGreaterThan(1.8); });
  it("quien se cae al hueco no se queda sin montacargas: baja a buscarlo y termina en cuanto se aparta", () => { const m = new Montacargas(P); m.ve(5, 1); corre(m, 2, { x: 9, y: 0, z: 9 }, ["a"]); const yo = { x: 2, y: 0, z: 2 }; corre(m, 14, yo, ["a"]); expect(m.y).toBeGreaterThan(1.8); expect(m.y).toBeLessThan(3); corre(m, 6, { ...yo, z: 5.2 }, ["a"]); expect(m.y).toBeCloseTo(0.12); });
});
describe("brazos de la cintoteca", () => {
  const b = { zona: "z", x: 0, y: 6, z0: 0, z1: 10, techo: 12, alcance: 1, paradas: [[2, 3, "e"], [8, 2.5, "o"], [5, 4, "e"]] as const };
  it("van de parada en parada sin saltos, y solo cogen o dejan con la pinza fuera", () => {
    let a = posaBrazo(b, 0); for (let t = 1 / 60; t < VUELTA * 7; t += 1 / 60) { const q = posaBrazo(b, t); expect(Math.abs(q.z - a.z)).toBeLessThan(0.06); expect(Math.abs(q.y - a.y)).toBeLessThan(0.04); expect(Math.abs(q.giro - a.giro)).toBeLessThan(0.05); expect(Math.abs(q.saca - a.saca)).toBeLessThan(0.04); if (q.lleva !== a.lleva) expect(q.saca).toBeGreaterThan(0.95); if (q.saca > 0.02) expect(Math.abs(q.giro)).toBeCloseTo(Math.PI / 2, 2); a = q; }
  });
});
