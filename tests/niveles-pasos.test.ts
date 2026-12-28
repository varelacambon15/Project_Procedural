// Que ninguna puerta de los niveles a mano quede tapada por una escalera, una baranda o un mueble. Falló en la 0.33.0: en el 1-2 la
// escalera de servicio dejaba 40 cm tras la puerta del pasillo y un armario cerraba la de la galería; el robot daba un rodeo y no lo veía.
import { describe, expect, it } from "vitest";
import { NIVELES } from "../src/data/niveles";
import type { Nivel } from "../src/data/niveles/tipos";
import { cajasDe, type Solido } from "../src/game/lugar/cajas";
import { pieza } from "../src/game/lugar/piezas";
import { largoEscalera, levanta, NORMAL } from "../src/game/lugar/planta";

const CUERPO = 0.35, JUSTOS: Record<string, number> = { "e1-l1 acceso": 0.8 }; // (los tornos del 1-1 son así de estrechos)
/** Ancho libre, de frente y sin desviarse, a un lado de una puerta: con el cuerpo del jugador y hasta 1,4 m más allá. */
function libre(d: Nivel["puertas"][number], s: number, cajas: readonly Solido[], FONDO = 1.4) {
  let corre = 0, mejor = 0; const w = d.ancho / 2, x = d.eje === "x", eje = x ? d.z : d.x, a0 = s > 0 ? eje + 0.1 : eje - FONDO - CUERPO, a1 = s > 0 ? eje + FONDO + CUERPO : eje - 0.1;
  for (let i = 0, o = -w + CUERPO; o <= w - CUERPO + 1e-6; o = -w + CUERPO + ++i * 0.05) {
    const l0 = (x ? d.x : d.z) + o - CUERPO, l1 = l0 + CUERPO * 2;
    const choca = cajas.some(({ c }) => c.y1 > d.y + 0.45 && c.y0 < d.y + 1.8 && (x ? c.x0 < l1 && c.x1 > l0 && c.z0 < a1 && c.z1 > a0 : c.z0 < l1 && c.z1 > l0 && c.x0 < a1 && c.x1 > a0));
    corre = choca ? 0 : corre + 1; mejor = Math.max(mejor, corre);
  }
  return mejor ? (mejor - 1) * 0.05 + CUERPO * 2 : 0;
}
it("ningún mueble atraviesa el techo de su sala", () => { // (2-6: las estanterías del almacén asomaban al vestuario de arriba)
  const malos: string[] = []; for (const n of NIVELES) for (const q of n.muebles) { const y = q.y ?? 0; for (const p of n.plantas) { const s = n.leyenda[p[Math.floor(q.z)]?.[Math.floor(q.x)]]; if (!s || Math.abs(s.suelo - y) > 0.5) continue; const { bultos } = pieza(q.id as never, q.variante ?? 0, s.techo - y), alto = Math.max(0, ...(bultos ?? []).map((b) => b.y + b.h)); if (y + alto > s.techo + 0.02) malos.push(`${n.id} ${q.id} (${q.x}, ${q.z}): ${(y + alto).toFixed(2)} > ${s.techo}`); } }
  expect(malos).toEqual([]);
});
describe.each(NIVELES.map((n) => [n.id, n] as const))("pasos de %s", (id, n) => {
  it("todas las puertas tienen sitio delante y detrás", () => {
    const cajas = cajasDe(n, levanta(n)), malas = n.puertas.flatMap((d) => [-1, 1].map((s) => [d.id, s, libre(d, s, cajas)] as const)).filter(([p, , l]) => l < (JUSTOS[`${id} ${p}`] ?? 1.1) - 1e-6).map(([p, s, l]) => `${p} (${s < 0 ? "norte u oeste" : "sur o este"}): ${l.toFixed(2)} m`);
    expect(malas).toEqual([]);
  });
  it("todas las escaleras se cogen y se dejan sin estorbos", () => {
    const cajas = cajasDe(n, levanta(n)), malas: string[] = [];
    for (const e of n.escaleras) { const [dx, dz] = NORMAL[e.sube], L = largoEscalera(e), eje = dx ? ("z" as const) : ("x" as const), s = dx + dz;
      const pie = libre({ x: e.x, z: e.z, y: e.y0, ancho: e.ancho, eje } as never, -s, cajas, 0.6), cima = libre({ x: e.x + dx * L, z: e.z + dz * L, y: e.y1, ancho: e.ancho, eje } as never, s, cajas, 0.6);
      if (pie < 0.9 - 1e-6) malas.push(`pie de (${e.x}, ${e.z}): ${pie.toFixed(2)} m`); if (cima < 0.9 - 1e-6) malas.push(`cima de (${e.x}, ${e.z}): ${cima.toFixed(2)} m`); }
    expect(malas).toEqual([]);
  });
});
