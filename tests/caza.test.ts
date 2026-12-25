// El que te sigue: oye, ve, pierde el rastro, abre el armario donde te ha visto meterte y se retira malherido.
import { describe, expect, it } from "vitest";
import type { Cazador } from "../src/data/niveles/tipos";
import { Caza, type P3, type Sentidos } from "../src/game/lugar/caza";

const D: Cazador = { encuentro: "c", desde: "ya", puntos: [[0, 0, 0], [10, 0, 0], [20, 0, 0], [30, 0, 0], [0, 0, 20], [20, 0, 20], [30, 0, 20], [10, 3.6, 10]], refugios: [[0, 0, 0], [40, 0, 0]], vel: [2, 3, 4], cura: 10, aguanta: 0.4 };
const monta = () => { const c = new Caza(D, () => 0.5); c.empieza(); return c; };
/** Lo hace andar en línea recta hacia su meta. */
const anda = (c: Caza, s: Sentidos, seg: number, cambia?: (s: Sentidos) => void) => { const pasan: string[] = []; for (let i = 0; i < seg * 60; i++) { cambia?.(s); const dx = c.meta.x - s.yo.x, dz = c.meta.z - s.yo.z, l = Math.hypot(dx, dz), v = Math.min(l, c.velocidad / 60); if (l > 0.01) { s.yo.x += (dx / l) * v; s.yo.z += (dz / l) * v; } if (l < 0.5) s.yo.y = c.meta.y; const q = c.tick(1 / 60, s); if (q) pasan.push(q); } return pasan; };
const sent = (yo: P3, tu: P3): Sentidos => ({ yo, tu, ve: false, oculto: false });

describe("cazador", () => {
  it("de ronda no se queda quieto ni repite siempre los mismos sitios", () => {
    const c = monta(), s = sent({ x: 0, y: 0, z: 0 }, { x: 25, y: 0, z: 10 }), v = new Set<string>(); anda(c, s, 120, () => v.add(`${c.meta.x},${c.meta.z}`));
    expect(v.size).toBeGreaterThan(4); expect(c.modo).toBe("ronda");
  });
  it("va a lo que oye, y no a lo que le queda lejos", () => {
    const c = monta(), yo = { x: 0, y: 0, z: 0 }; expect(c.ruido({ x: 20, y: 0, z: 0 }, 10, yo)).toBe(false); expect(c.ruido({ x: 8, y: 0, z: 0 }, 10, yo)).toBe(true);
    expect(c.modo).toBe("oye"); expect(c.meta.x).toBe(8);
  });
  it("tarda en verte de lejos y casi nada de cerca", () => {
    const t = (d: number) => { const c = monta(), s = sent({ x: 0, y: 0, z: 0 }, { x: d, y: 0, z: 0 }); s.ve = true; for (let i = 1; i < 600; i++) if (c.tick(1 / 60, s) === "teVe") return i / 60; return 99; };
    expect(t(3)).toBeLessThan(0.3); expect(t(18)).toBeGreaterThan(1.5);
  });
  it("si te pierde, busca un rato por allí y vuelve a la ronda", () => {
    const c = monta(), s = sent({ x: 0, y: 0, z: 0 }, { x: 6, y: 0, z: 0 }); s.ve = true; anda(c, s, 1); expect(c.modo).toBe("ataca");
    s.ve = false; s.tu = { x: 30, y: 0, z: 30 }; const modos = new Set<string>(); anda(c, s, 40, () => modos.add(c.modo)); expect(modos.has("busca")).toBe(true); expect(c.modo).toBe("ronda");
  });
  it("abre el armario si te ha visto meterte; si no, pasa de largo", () => {
    const c = monta(), s = sent({ x: 0, y: 0, z: 0 }, { x: 6, y: 0, z: 0 }); s.ve = true; anda(c, s, 1); s.ve = false; s.oculto = true; expect(anda(c, s, 5)).toContain("abre");
    const d = monta(), q = sent({ x: 0, y: 0, z: 0 }, { x: 6, y: 0, z: 0 }); q.oculto = true; expect(anda(d, q, 60)).not.toContain("abre");
  });
  it("malherido se va lejos de ti y vuelve al rato", () => {
    const c = monta(), s = sent({ x: 5, y: 0, z: 0 }, { x: 3, y: 0, z: 0 }); c.hiere(s.tu); expect(c.meta.x).toBe(40); expect(anda(c, s, 11)).toContain("vuelve"); expect(c.modo).toBe("ronda");
  });
  it("llega a un reclamo y lo apaga", () => {
    const c = monta(), s = sent({ x: 0, y: 0, z: 0 }, { x: 40, y: 0, z: 40 }); c.ruido({ x: 9, y: 0, z: 0 }, 25, s.yo, "tele"); expect(anda(c, s, 8)).toContain("apaga");
  });
});
