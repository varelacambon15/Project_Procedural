import { describe, expect, it } from "vitest";
import { NIVELES } from "../src/data/niveles";
import { GRUESO, MESA, Tren } from "../src/game/lugar/laminador";

const n = NIVELES.find((q) => q.id === "e2-l5")!, l = n.laminadores![0], DT = 1 / 60;
const corre = (k: Tren, s: number, m: string[] = []) => { const r: [string, number][] = []; for (let t = 0; t < s; t += DT) { const f = k.tick(DT, (q) => m.includes(q)); if (f) r.push([f, t]); } return r; };
describe("tren de laminación", () => {
  it("avisa siempre antes de que entre la plancha y deja tiempo para cruzar", () => {
    const f = corre(new Tren(l), 60); expect(f.slice(0, 6).map((q) => q[0])).toEqual(["aviso", "entra", "sale", "aviso", "entra", "sale"]);
    f.forEach(([q, t], i) => { if (q === "entra") expect(t - f[i - 1][1]).toBeGreaterThan(1.8); if (q === "aviso" && i) expect(t - f[i - 1][1]).toBeGreaterThan(4); });
  });
  it("cada punto de la mesa queda tapado poco más de un segundo", () => { const k = new Tren(l); let q = 0; for (let t = 0; t < 16; t += DT) { k.tick(DT, () => false); if (k.pasadas === 0 && k.pilla(49, 0, 24)) q += DT; } expect(q).toBeGreaterThan(0.9); expect(q).toBeLessThan(1.4); });
  it("no pilla a quien está al lado ni a quien la salta", () => { const k = new Tren(l); let si = 0; for (let t = 0; t < 16; t += DT) { k.tick(DT, () => false); if (k.pilla(49, 0, 24)) si++; expect(k.pilla(49, 0, 26.6)).toBe(false); expect(k.pilla(49, MESA + GRUESO + 0.1, 24)).toBe(false); } expect(si).toBeGreaterThan(0); });
  it("al cortar la línea pasan más seguidas, y al acabar se para sin dejar una a medias", () => {
    const k = new Tren(l), a = corre(k, 60, ["vacia"]).filter((q) => q[0] === "entra").length, b = corre(new Tren(l), 60).filter((q) => q[0] === "entra").length; expect(a).toBeGreaterThan(b);
    corre(k, 14, ["vacia", "parada"]); expect(k.tramo()).toBeNull(); expect(corre(k, 20, ["vacia", "parada"])).toEqual([]);
  });
  it("hay que cruzar la mesa en cada caja: las vallas cierran un lado y otro por turnos", () => { const v = n.ventanas.filter((q) => q.malla); expect(v.map((q) => q.en)).toEqual(l.cajas); expect(v.map((q) => q.a > 24)).toEqual([true, false, true, false]); });
});
