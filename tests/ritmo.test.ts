import { expect, it } from "vitest";
import { ResolucionAuto, Tope, graficaFloja } from "../src/game/ritmo";

/** Fotogramas por segundo que salen con una pantalla de `hz` y un juego que tarda `coste` ms. */
function fps(hz: number, coste: number, max: number) { const T = new Tope(), v = 1000 / hz; let t = 0, n = 0, t0 = 0, c = 0; for (let i = 0; i < 3000; i++) { const toca = T.toca(t, max); if (i > 200) { if (!t0) t0 = t; if (toca) c++; } t += toca ? Math.max(1, Math.ceil(coste / v)) * v : v; n++; } return (c * 1000) / (t - t0); }
it("tope de fotogramas: reparto entero y sin castigar a quien no llega", () => {
  expect(fps(120, 4, 60)).toBeCloseTo(60, 0); expect(fps(144, 4, 60)).toBeCloseTo(72, 0); expect(fps(60, 4, 60)).toBeCloseTo(60, 0); expect(fps(60, 4, 30)).toBeCloseTo(30, 0);
  expect(fps(120, 4, 0)).toBeCloseTo(120, 0); expect(fps(120, 20, 60)).toBeCloseTo(40, 0); // (20 ms a 120 Hz son tres refrescos, con tope o sin él)
});
/** Equipo cuyo fotograma cuesta `fijo` + `pixel`·escala² ms (nunca menos de 16,7). */
const juega = (r: ResolucionAuto, fijo: number, pixel: number, s: number) => { let cambios = 0; for (let t = 0; t < s * 1000;) { const ms = Math.max(16.7, fijo + pixel * r.escala ** 2); if (r.mide(ms, 16.7)) cambios++; t += ms; } return cambios; };
it("resolución: baja si ayuda, vuelve si no, y no oscila", () => {
  const a = new ResolucionAuto(); juega(a, 5, 20, 20); expect(a.escala).toBeLessThan(1);
  const b = new ResolucionAuto(); expect(juega(b, 30, 0.5, 60)).toBe(2); expect(b.escala).toBe(1); // (el freno es la CPU: una prueba y de vuelta)
  const c = new ResolucionAuto(); expect(juega(c, 5, 5, 120)).toBe(0);
  const d = new ResolucionAuto(); expect(juega(d, 5, 20, 600)).toBeLessThan(14);
});
it("gráficas flojas", () => { for (const g of ["ANGLE (Qualcomm, Adreno (TM) 740 Direct3D11)", "Mali-G715", "Intel(R) UHD Graphics 620"]) expect(graficaFloja(g), g).toBe(true); for (const g of ["NVIDIA GeForce RTX 3060", "AMD Radeon RX 580", "Intel(R) Arc(TM) A750"]) expect(graficaFloja(g), g).toBe(false); });
