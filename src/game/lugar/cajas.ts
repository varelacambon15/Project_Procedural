// Con qué se choca en un nivel a mano: muros, peldaños, pasarelas, barandas, cristales, muebles y puertas. Son las mismas cajas
// para el jugador, los enemigos, las balas, la sombra de la luz y las pruebas. Puro, sin three.
import type { Baranda, Grua, Mueble, Nivel } from "../../data/niveles/tipos";
import { PROP_DEFS, type PropKind, type PropPart } from "../props/catalog";
import { huecoEn, largoEscalera, NORMAL, peldanos, type Caja, type Obra } from "./planta";
import { pieza, type Bulto } from "./piezas";

export interface Solido { c: Caja; /** Material con el que suena. */ suena: string; /** Barandilla de tubo: para el cuerpo, no la vista ni las balas. */ hueca?: boolean; /** El mueble o la ventana de la que sale (los que se rompen). */ de?: object }
export interface Pieza { m: Mueble; partes: PropPart[]; bultos: Bulto[]; suena: string }
/** Barandas sueltas y las de los lados de las pasarelas. */
export const barandasDe = (n: Nivel): Baranda[] => [...n.barandas, ...n.pasarelas.flatMap((p) => [...(p.baranda ?? "")].map((l) => ({ y: p.y, zona: p.zona, ...(l === "n" ? { x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z0 } : l === "s" ? { x0: p.x0, x1: p.x1, z0: p.z1, z1: p.z1 } : l === "o" ? { x0: p.x0, x1: p.x0, z0: p.z0, z1: p.z1 } : { x0: p.x1, x1: p.x1, z0: p.z0, z1: p.z1 }) })))];
/** Muebles con su dibujo y su bulto: los del catálogo del juego y los propios de estos niveles. */
export const piezasDe = (n: Nivel, obra: Obra): Pieza[] => n.muebles.map((m) => {
  const def = (PROP_DEFS as Record<string, (typeof PROP_DEFS)[PropKind]>)[m.id]; if (def) return { m, partes: m.variante === 1 && def.alt ? def.alt : def.parts, bultos: [{ x: 0, y: 0, z: 0, w: def.w * 0.92, h: def.h, d: def.d * 0.92 }], suena: "metal" };
  const y = m.y ?? 0, q = pieza(m.id as never, m.variante, (huecoEn(obra, m.x, y + 0.5, m.z)?.y1 ?? 9) - y); return { m, partes: q.partes, bultos: q.bultos, suena: q.suena ?? "metal" };
});
export const gira = (b: Bulto, m: Mueble): Caja => { const a = m.giro ?? 0, c = Math.cos(a), s = Math.sin(a), hx = Math.abs(c) * b.w / 2 + Math.abs(s) * b.d / 2, hz = Math.abs(s) * b.w / 2 + Math.abs(c) * b.d / 2, x = m.x + b.x * c + b.z * s, z = m.z - b.x * s + b.z * c, y = (m.y ?? 0) + b.y; return { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, y0: y, y1: y + b.h }; };
export const choquesDe = (l: readonly Pieza[]): Solido[] => l.flatMap((p) => (p.m.blando ? [] : p.bultos.map((b) => ({ c: gira(b, p.m), suena: p.suena, de: p.m }))));
/** Patas de una pasarela: dónde van (las que caen en un hueco libre). */
export function patasDe(p: Nivel["pasarelas"][number], obra: Obra): { x: number; z: number; y: number }[] {
  if (!p.patas) return []; const w = p.x1 - p.x0, d = p.z1 - p.z0, cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, lx = w >= d, L = lx ? w : d, k = Math.max(1, Math.round(L / 4)), out: { x: number; z: number; y: number }[] = [];
  for (let i = 0; i <= k; i++) for (const s of [-1, 1]) { const a = -L / 2 + 0.3 + (i * (L - 0.6)) / k, b = s * ((lx ? d : w) / 2 - 0.2), x = cx + (lx ? a : b), z = cz + (lx ? b : a), h = huecoEn(obra, x, 0.5, z); if (h && h.y0 < p.y - 1 && h.y1 > p.y - 0.3) out.push({ x, z, y: h.y0 }); }
  return out;
}
export function cajasDe(n: Nivel, obra: Obra, piezas = piezasDe(n, obra)): Solido[] {
  const l: Solido[] = obra.macizos.map((c) => ({ c, suena: "hormigon" }));
  for (const e of n.escaleras) for (const c of peldanos(e)) l.push({ c, suena: e.maciza ? "hormigon" : "rejilla" });
  for (const p of n.pasarelas) { l.push({ c: { x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, y0: p.y - 0.2, y1: p.y }, suena: "rejilla" }); for (const q of patasDe(p, obra)) l.push({ c: { x0: q.x - 0.1, x1: q.x + 0.1, z0: q.z - 0.1, z1: q.z + 0.1, y0: q.y, y1: p.y - 0.2 }, suena: "metal" }); }
  for (const b of barandasDe(n)) l.push({ c: { x0: Math.min(b.x0, b.x1) - 0.05, x1: Math.max(b.x0, b.x1) + 0.05, z0: Math.min(b.z0, b.z1) - 0.05, z1: Math.max(b.z0, b.z1) + 0.05, y0: b.y, y1: b.y + 1.08 }, suena: b.cristal ? "cristal" : "metal", hueca: !b.cristal });
  // (barandas de escalera: que no se caiga uno por el lado)
  for (const e of n.escaleras) if (!e.maciza) { const L = largoEscalera(e), [dx, dz] = NORMAL[e.sube]; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const a = (k * L) / 4, b = ((k + 1) * L) / 4, y = e.y0 + ((e.y1 - e.y0) * k) / 4, ox = dz ? s * (e.ancho / 2) : 0, oz = dx ? s * (e.ancho / 2) : 0, xs = [e.x + dx * a + ox, e.x + dx * b + ox], zs = [e.z + dz * a + oz, e.z + dz * b + oz]; l.push({ c: { x0: Math.min(...xs) - 0.04, x1: Math.max(...xs) + 0.04, z0: Math.min(...zs) - 0.04, z1: Math.max(...zs) + 0.04, y0: y + 0.1, y1: y + (e.y1 - e.y0) / 4 + 1.0 }, suena: "metal", hueca: true }); } }
  for (const v of n.ventanas) { const [x0, x1, z0, z1] = v.eje === "x" ? [v.en - 0.05, v.en + 0.05, v.a, v.b] : [v.a, v.b, v.en - 0.05, v.en + 0.05]; l.push({ c: { x0, x1, z0, z1, y0: v.y0, y1: v.y1 }, suena: v.malla ? "metal" : "cristal", hueca: v.malla, de: v }); }
  // (borde del mundo: nadie se sale por encima de la tapia)
  if (Object.values(n.leyenda).some((s) => s.borde)) { const W = n.ancho, D = n.fondo, y1 = obra.alto; for (const c of [{ x0: 0, x1: 0.6, z0: 0, z1: D }, { x0: W - 0.6, x1: W, z0: 0, z1: D }, { x0: 0, x1: W, z0: 0, z1: 0.6 }, { x0: 0, x1: W, z0: D - 0.6, z1: D }]) l.push({ c: { ...c, y0: 3.4, y1 }, suena: "metal", hueca: true }); }
  for (const c of n.cintas ?? []) l.push({ c: { x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1, y0: 0, y1: c.y }, suena: "metal" });
  for (const c of n.cadenas ?? []) l.push({ c: { x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1, y0: c.y - 1.85, y1: c.y }, suena: "metal" });
  for (const q of n.laminadores ?? []) { // (la mesa es un escalón bajo; las cajas la tapan entera, y su motor va por el norte)
    const c = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number) => l.push({ c: { x0, x1, z0, z1, y0: q.y + y0, y1: q.y + y1 }, suena: "metal" }), a = 1.45; c(q.x0, q.x1, q.z0, q.z1, 0, 0.16);
    for (const x of q.cajas) { c(x - a, x + a, q.z0 - 1.35, q.z0, 0, 5.9); c(x - a, x + a, q.z1, q.z1 + 1.35, 0, 5.9); c(x - 0.65, x + 0.65, q.z0, q.z1, 0.6, 5.7); c(x - 0.9, x + 0.9, q.z0 - 5.6, q.z0 - 1.35, 0, 2); }
  }
  for (const g of n.gruas ?? []) for (const [x, z] of postesGrua(g)) { const y = huecoEn(obra, x, g.y - 1, z)?.y0 ?? 0; l.push({ c: { x0: x - 0.4, x1: x + 0.4, z0: z - 0.4, z1: z + 0.4, y0: y, y1: g.y - 0.9 }, suena: "metal" }); }
  return [...l, ...choquesDe(piezas)];
}
/** Postes que aguantan los carriles de una grúa, cada nueve metros o así. */
export const postesGrua = (g: Grua): [number, number][] => { const k = Math.max(1, Math.round((g.z1 - g.z0) / 9)); return [g.x0, g.x1].flatMap((x) => Array.from({ length: k + 1 }, (_, i): [number, number] => [x, g.z0 + (i * (g.z1 - g.z0)) / k])); };
/** Suelos de los montacargas en cada parada, para la red de caminos. */
export const paradasDe = (n: Nivel): { x0: number; z0: number; x1: number; z1: number; paradas: number[]; /** Lo pone una grúa: no sube ni baja a nadie. */ fijo?: boolean }[] => [...(n.plataformas ?? []).map((p) => ({ x0: p.x0, z0: p.z0, x1: p.x1, z1: p.z1, paradas: p.paradas })),
  ...(n.gruas ?? []).flatMap((g) => g.cargas.filter((c) => c.pisa).flatMap((c) => c.sitios.slice(1).map(({ en: [x, y, z] }) => ({ x0: x - c.w / 2, x1: x + c.w / 2, z0: z - c.d / 2, z1: z + c.d / 2, paradas: [y + c.h], fijo: true })))),
  ...(n.escorias ?? []).filter((e) => !e.parapeto).map((e) => ({ x0: e.x0, x1: e.x1, z0: e.z0, z1: e.z1, paradas: [e.y], fijo: true }))];
/** La caja de cada puerta cerrada. */
export const puertasDe = (n: Nivel): Caja[] => n.puertas.map((d) => { const g = d.tipo === "carga" ? 0.12 : 0.07, w = d.ancho / 2, x = d.eje === "x"; return { x0: d.x - (x ? w : g), x1: d.x + (x ? w : g), z0: d.z - (x ? g : w), z1: d.z + (x ? g : w), y0: d.y, y1: d.y + d.alto }; });
