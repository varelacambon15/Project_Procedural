// Forma de los pasillos de una incursión (puro, sin three). Antes solo había «recto» y un zigzag con un muro, y casi dos
// de cada tres pasillos seguidos eran iguales. Aquí se reparte una forma a cada pasillo según su largo y el tema, sin
// repetir la de los vecinos; raid.ts la dibuja y le pone colisión.
import { rng, type RaidCorridor, type RaidMap } from "./raidgen";

/**
 * recto = tramo liso; umbral = un arco a media altura del recorrido; esclusa = dos estrechamientos seguidos; tarima =
 * se sube y se baja un nivel de 0,8 m; zigzag = muro que obliga a rodearlo; columnas = sala hipóstila con dos calles;
 * isla = muro central largo, se elige lado; nichos = huecos alternos a los lados; control = puesto con barreras bajas.
 */
export const CORRIDOR_KINDS = ["recto", "umbral", "esclusa", "tarima", "zigzag", "columnas", "isla", "nichos", "control"] as const;
export type CorridorKind = typeof CORRIDOR_KINDS[number];
/** Pieza en ejes del tramo: u a lo largo (absoluto), v de través (desde el eje), y = base. */
export interface CorridorPiece { u: number; v: number; y: number; lu: number; lv: number; /** 0 = hasta el techo. */ h: number; m: "wall" | "cover" | "trim" | "beam" | "step"; solid: boolean }
/** Tramo recto entre la puerta (u0) y el otro extremo (u1): en un codo, el giro (`bend.first` = primer tramo). */
export interface CorridorLeg { alongZ: boolean; v: number; u0: number; u1: number; bend?: { first: boolean } }
export interface LegPlan extends CorridorLeg { kind: CorridorKind; /** Zona ensanchada: centro, largo y ancho (0 = no la hay). */ mc: number; m: number; W2: number; pieces: CorridorPiece[] }

/** Lo que se ensancha la zona central (3 m por lado). */
export const WIDEN = 6;
const WIDE: ReadonlySet<CorridorKind> = new Set(["zigzag", "columnas", "isla", "nichos", "control"]);
/** Largo mínimo de tramo para cada forma. */
const MIN_LEN: Record<CorridorKind, number> = { recto: 0, umbral: 3, esclusa: 6.5, tarima: 8.5, zigzag: 12, columnas: 11, isla: 12, nichos: 11, control: 11 };
/** Formas que le pegan a cada tema (las demás salen, pero menos). */
const FAVOURED: Record<string, CorridorKind[]> = {
  datacore: ["columnas", "esclusa", "nichos"], foundry: ["tarima", "isla", "control"], labyrinth: ["zigzag", "nichos", "isla"], arena: ["control", "umbral", "isla"],
  biolab: ["esclusa", "nichos", "umbral"], archive: ["columnas", "tarima", "umbral"], reactor: ["tarima", "esclusa", "columnas"], skyline: ["control", "tarima", "isla"],
  nexus: ["isla", "zigzag", "tarima"], citadel: ["columnas", "tarima", "control"],
};

/** Tramos de un pasillo: uno si va recto, dos si hace codo (los dos se miden desde su puerta hacia el giro). */
export function corridorLegs(map: RaidMap, c: RaidCorridor): CorridorLeg[] {
  const a = map.rooms[c.a], b = map.rooms[c.b];
  if (c.bend && c.sides) {
    const [bx, bz] = c.bend;
    return c.sides.map((s, i) => {
      const r = i ? b : a, alongZ = s === "n" || s === "s", sg = s === "n" || s === "e" ? 1 : -1;
      return { alongZ, v: alongZ ? r.cx : r.cz, u0: (alongZ ? r.cz : r.cx) + sg * ((alongZ ? r.d : r.w) / 2 + 1), u1: alongZ ? bz : bx, bend: { first: i === 0 } };
    });
  }
  const alongZ = a.cell[0] === b.cell[0];
  const [lo, hi] = alongZ ? (a.cz < b.cz ? [a, b] : [b, a]) : (a.cx < b.cx ? [a, b] : [b, a]);
  return [{ alongZ, v: alongZ ? a.cx : a.cz, u0: alongZ ? lo.cz + lo.d / 2 + 1 : lo.cx + lo.w / 2 + 1, u1: alongZ ? hi.cz - hi.d / 2 - 1 : hi.cx - hi.w / 2 - 1 }];
}
/** Parte útil de un tramo (sin el cuadrado del giro en los codos). */
function span(l: CorridorLeg, W: number): [number, number] {
  const dir = Math.sign(l.u1 - l.u0) || 1, end = l.bend ? l.u1 - dir * (W / 2 + 0.5) : l.u1;
  return (end - l.u0) * dir <= 0 ? [l.u0, l.u0] : [Math.min(l.u0, end), Math.max(l.u0, end)];
}

function pieces(kind: CorridorKind, a: number, b: number, W: number, m: number, r: () => number, bend: boolean): CorridorPiece[] {
  const out: CorridorPiece[] = [], L = b - a, mc = (a + b) / 2, W2 = W + WIDEN, flip = r() < 0.5 ? -1 : 1;
  const P = (u: number, v: number, lu: number, lv: number, h: number, mat: CorridorPiece["m"], solid = true, y = 0) => out.push({ u, v, y, lu, lv, h, m: mat, solid });
  /** Arco: dos jambas que dejan `gap` libre y un dintel por encima de la cabeza. */
  const arch = (u: number, gap: number) => {
    const jw = (W - gap) / 2;
    for (const s of [-1, 1]) { P(u, s * (W / 2 - jw / 2), 0.7, jw, 0, "beam"); P(u, s * gap / 2, 0.08, 0.05, 2.3, "trim", false, 0.35); }
    P(u, 0, 0.7, gap, 0.35, "beam", false, 2.95);
  };
  // (en los codos el arco va descentrado y la esclusa abre más: se entra girando y hace falta sitio)
  if (kind === "umbral") arch(mc + (bend ? flip * Math.min(1.2, L * 0.2) : 0), Math.max(3.4, W - 1.6));
  else if (kind === "esclusa") { const o = Math.min(3.2, L * 0.28), gap = Math.max(3, W * (bend ? 0.66 : 0.55)); arch(mc - o, gap); arch(mc + o, gap); }
  else if (kind === "tarima") {
    const top = Math.min(7, L - 4.6);
    P(mc, 0, top, W, 0.8, "step");
    for (const s of [-1, 1]) { P(mc + s * (top / 2 + 0.6), 0, 1.2, W, 0.4, "step"); P(mc + s * (top / 2 - 0.05), 0, 0.12, W, 0.05, "trim", false, 0.79); }
    for (const s of [-1, 1]) P(mc, s * (W / 2 - 0.25), top * 0.55, 0.5, 0.75, "cover", true, 0.8); // (bancada baja a los lados)
  } else if (kind === "zigzag") { const mw = W2 - 3.2; P(mc, flip * (W2 / 2 - mw / 2), 1.2, mw, 0, "wall"); P(mc, flip * (W2 / 2 - mw / 2), 1.24, mw, 0.15, "trim", false, 1.03); }
  else if (kind === "columnas") {
    const n = Math.max(2, Math.floor((m - 1.5) / 3.4)), st = (m - 1.5) / n;
    for (let i = 0; i < n; i++) { const u = mc - (m - 1.5) / 2 + st * (i + 0.5); for (const s of W >= 7 ? [-1, 1] : [0]) { P(u, s * 2.2, 1.1, 1.1, 0, "beam"); P(u, s * 2.2, 1.16, 1.16, 0.1, "trim", false, 1.5); } }
  } else if (kind === "isla") {
    const l = Math.max(3, m - 4.4); P(mc, 0, l, 1.7, 0, "wall"); P(mc, 0, l + 0.04, 1.74, 0.12, "trim", false, 1.1);
    P(mc + flip * l * 0.2, flip * (W2 / 2 - 0.7), 2, 1.4, 1.15, "cover");
  } else if (kind === "nichos") {
    // Media zona se ensancha por un lado y la otra media por el contrario: el paso se desplaza
    const h = m / 2 - 0.5;
    for (const s of [-1, 1]) { P(mc + s * h / 2, s * flip * (W / 2 + WIDEN / 4), h, WIDEN / 2, 0, "wall"); P(mc + s * h / 2, -s * flip * (W2 / 2 - 0.8), Math.min(2.6, h * 0.6), 1.5, 1.2, "cover"); }
  } else if (kind === "control") {
    P(mc - m * 0.22, flip * 1.9, 0.7, 3, 1.1, "cover"); P(mc + m * 0.22, -flip * 1.9, 0.7, 3, 1.1, "cover"); P(mc, flip * (W2 / 2 - 1.1), 2.2, 2.2, 2.3, "cover");
    for (const s of [-1, 1]) P(mc + s * m * 0.22, 0, 0.3, W2, 0.3, "beam", false, 2.95);
  }
  return out;
}

const cache = new WeakMap<RaidMap, LegPlan[][]>();
/** Plan de todos los pasillos (uno o dos tramos por pasillo). La misma semilla da siempre el mismo. */
export function planCorridors(map: RaidMap): LegPlan[][] {
  const hit = cache.get(map); if (hit) return hit;
  const r = rng((map.seed ^ 0x3c6ef35f) >>> 0), fav = FAVOURED[map.theme] ?? [], used = new Map<CorridorKind, number>(), byRoom = new Map<number, CorridorKind[]>();
  const plan = map.corridors.map((c) => {
    const near = [...(byRoom.get(c.a) ?? []), ...(byRoom.get(c.b) ?? [])];
    const legs = corridorLegs(map, c).map((l): LegPlan => {
      const [a, b] = span(l, c.width), L = b - a;
      const fits = CORRIDOR_KINDS.filter((k) => c.service ? k === "recto" : L >= MIN_LEN[k] && !(l.bend && WIDE.has(k)));
      // Peso: lo del tema, menos lo ya usado en el mapa y nada igual al pasillo de al lado (si hay otra que quepa)
      const w = fits.map((k) => (k === "recto" ? 0.35 : fav.includes(k) ? 2.6 : 1) / (1 + 1.6 * (used.get(k) ?? 0)) * (near.includes(k) ? 0.02 : 1));
      let k = r() * w.reduce((x, y) => x + y, 0), kind = fits[0];
      for (let i = 0; i < fits.length; i++) { k -= w[i]; if (k <= 0) { kind = fits[i]; break; } }
      used.set(kind, (used.get(kind) ?? 0) + 1); near.push(kind);
      for (const i of [c.a, c.b]) byRoom.set(i, [...(byRoom.get(i) ?? []), kind]);
      const m = WIDE.has(kind) ? Math.min(kind === "zigzag" ? 10 : 14, L * (kind === "zigzag" ? 0.55 : 0.72)) : 0;
      return { ...l, kind, mc: (a + b) / 2, m, W2: c.width + WIDEN, pieces: pieces(kind, a, b, c.width, m, r, !!l.bend) };
    });
    return legs;
  });
  cache.set(map, plan);
  return plan;
}
/** Nombre de la forma de cada pasillo (para medir la variedad). */
export const corridorKinds = (map: RaidMap): string[] => planCorridors(map).map((legs) => legs.map((l) => l.kind).join("+"));
