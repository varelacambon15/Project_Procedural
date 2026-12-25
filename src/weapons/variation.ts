// Variaciones sobre geometría real y medida de parecido de silueta (lógica pura, compartida por generador y ensamblador).
//
// Estirado por zonas: al alargar o acortar una pieza solo se deforma su tramo central liso; los extremos (boca,
// anillas, cantonera, juntas) quedan intactos. La silueta lateral se compara en una rejilla (IoU).

export type V3 = [number, number, number];
export interface Profile { x0: number; x1: number; top: (number | null)[]; bot: (number | null)[] }

/** Zona [a, b] que se estira por `f`: lo anterior a `a` queda igual y lo posterior a `b` se desplaza. */
export interface Stretch { a: number; b: number; f: number; /** si true, el extremo final (junta) queda fijo y se mueve el inicio */ end?: boolean }
export const stretchX = (x: number, s: Stretch | null) => {
  if (!s || s.f === 1) return x;
  if (s.end) return x >= s.b ? x : x <= s.a ? x - (s.b - s.a) * (s.f - 1) : s.b - (s.b - x) * s.f;
  return x <= s.a ? x : x >= s.b ? x + (s.b - s.a) * (s.f - 1) : s.a + (x - s.a) * s.f;
};
/** Varias zonas que no se solapan (p. ej. culata y cañón de un arma entera): se aplican en orden. */
export type Stretches = Stretch | Stretch[] | null | undefined;
export const stretchAll = (x: number, s: Stretches) => (!s ? x : Array.isArray(s) ? s.reduce((v, z) => stretchX(v, z), x) : stretchX(x, s));
/** Largo de una pieza estirada por zonas (zona central de fracción `mid`). */
export const zoneLen = (L: number, f: number, mid = 0.56) => L * (1 + mid * (f - 1));
/** Zona central de una pieza que va de `x0` a `x1`: deja rígidos los extremos (`keepA` y `keepB`, fracciones). */
export const midZone = (x0: number, x1: number, f: number, keepA = 0.22, keepB = 0.22, end = false): Stretch => {
  const L = x1 - x0; return { a: x0 + L * keepA, b: x1 - L * keepB, f, end };
};

/** Pieza en la silueta: su perfil y cómo se coloca (escala, desplazamiento y estirado por zonas en su propio marco). */
export interface Placed { profile: Profile; scale?: V3; offset?: V3; stretch?: Stretches; pivotY?: number; /** Cuerpo de una pistola generada (su silueta va por tramos aparte). */ isBody?: boolean }
/** Caja simple (accesorios añadidos: raíl, tambor, linterna, mira…). */
export interface Box2 { x0: number; x1: number; y0: number; y1: number }

const W = 160, H = 56; // (tolerancia de ±2 celdas: fija en `rasterInto`)
/** Silueta en una rejilla común: lista de columnas [x, yLow, yHigh]. */
export function spans(parts: Placed[], boxes: Box2[] = []): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const p of parts) {
    const { x0, x1, top, bot } = p.profile; const N = top.length; const sc = p.scale ?? [1, 1, 1], off = p.offset ?? [0, 0, 0];
    for (let k = 0; k < N; k++) {
      const t = top[k], b = bot[k]; if (t === null || b === null) continue;
      const xa = x0 + ((x1 - x0) * k) / N, xb = x0 + ((x1 - x0) * (k + 1)) / N;
      for (const x of [xa, (xa + xb) / 2, xb]) {
        const X = stretchAll(x, p.stretch) * sc[0] + off[0];
        out.push([X, b * sc[1] + off[1], t * sc[1] + off[1]]);
      }
    }
  }
  for (const b of boxes) for (let i = 0; i <= 4; i++) out.push([b.x0 + ((b.x1 - b.x0) * i) / 4, b.y0, b.y1]);
  return out;
}

/** Parecido de dos siluetas en una rejilla que cubre ambas (coincidencia con tolerancia). 1 = idénticas. */
// (25/12: mismo resultado celda a celda, pero cada columna de la rejilla son 56 bits en dos enteros: rellenar, ensanchar
//  ±2 celdas y contar son operaciones de bits. Crear un arma compara decenas de siluetas y ocurre en mitad de la partida)
const MEDIO = 28, LLENO = (1 << MEDIO) - 1; // filas 0-27 en `l` y 28-55 en `h`
interface Rejilla { l: Int32Array; h: Int32Array; dl: Int32Array; dh: Int32Array }
const rejilla = (): Rejilla => ({ l: new Int32Array(W), h: new Int32Array(W), dl: new Int32Array(W), dh: new Int32Array(W) });
const RA = rejilla(), RB = rejilla(), VL = new Int32Array(W + 4), VH = new Int32Array(W + 4), HAS = new Uint8Array(W);
/** Bits a..b (0-27) a uno. */ const tramo = (a: number, b: number) => (a > b ? 0 : ((1 << (b + 1)) - 1) & ~((1 << a) - 1));
const cuenta = (v: number) => { v = v - ((v >>> 1) & 0x55555555); v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
function rasterInto(g: Rejilla, sp: [number, number, number][], xmin: number, xmax: number, ymin: number, ymax: number) {
  const { l, h } = g; l.fill(0); h.fill(0); HAS.fill(0);
  const dx = xmax - xmin || 1, dy = ymax - ymin || 1;
  for (let i = 0; i < sp.length; i++) {
    const s = sp[i], c = Math.min(W - 1, Math.max(0, Math.floor(((s[0] - xmin) / dx) * W)));
    HAS[c] = 1;
    const r0 = Math.max(0, Math.floor(((s[1] - ymin) / dy) * H)), r1 = Math.min(H - 1, Math.floor(((s[2] - ymin) / dy) * H));
    if (r0 < MEDIO) l[c] |= tramo(r0, Math.min(r1, MEDIO - 1)); if (r1 >= MEDIO) h[c] |= tramo(Math.max(0, r0 - MEDIO), r1 - MEDIO);
  }
  // Rellena huecos entre columnas con datos (las piezas son continuas a lo largo de X)
  for (let c = 1; c < W - 1; c++) if (!HAS[c]) { l[c] |= l[c - 1] & l[c + 1]; h[c] |= h[c - 1] & h[c + 1]; }
  // Ensanchada ±2 celdas: primero a lo alto (desplazando bits, con el acarreo entre las dos mitades) y luego a lo largo
  for (let c = 0; c < W; c++) {
    const a = l[c], b = h[c];
    VL[c + 2] = (a | (a << 1) | (a << 2) | (a >>> 1) | (a >>> 2) | (b << (MEDIO - 1)) | (b << (MEDIO - 2))) & LLENO;
    VH[c + 2] = (b | (b << 1) | (b << 2) | (b >>> 1) | (b >>> 2) | (a >>> (MEDIO - 1)) | (a >>> (MEDIO - 2))) & LLENO;
  }
  for (let c = 0; c < W; c++) { g.dl[c] = VL[c] | VL[c + 1] | VL[c + 2] | VL[c + 3] | VL[c + 4]; g.dh[c] = VH[c] | VH[c + 1] | VH[c + 2] | VH[c + 3] | VH[c + 4]; }
}
export function similarity(a: [number, number, number][], b: [number, number, number][]): number {
  if (!a.length || !b.length) return 0;
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (const sp of [a, b]) for (const s of sp) { if (s[0] < xmin) xmin = s[0]; if (s[0] > xmax) xmax = s[0]; if (s[1] < ymin) ymin = s[1]; if (s[2] > ymax) ymax = s[2]; }
  rasterInto(RA, a, xmin, xmax, ymin, ymax); rasterInto(RB, b, xmin, xmax, ymin, ymax);
  // Coincidencia con tolerancia (±2 celdas): cuenta qué parte de cada silueta cae cerca de la otra. Es más fiel a lo
  // que ve el ojo que la intersección exacta, que castiga mucho los desplazamientos pequeños en piezas finas.
  let na = 0, nb = 0, ab = 0, ba = 0;
  for (let c = 0; c < W; c++) {
    na += cuenta(RA.l[c]) + cuenta(RA.h[c]); nb += cuenta(RB.l[c]) + cuenta(RB.h[c]);
    ab += cuenta(RA.l[c] & RB.dl[c]) + cuenta(RA.h[c] & RB.dh[c]); ba += cuenta(RB.l[c] & RA.dl[c]) + cuenta(RB.h[c] & RA.dh[c]);
  }
  return na + nb ? (ab + ba) / (na + nb) : 0;
}

/** Rango buscado de parecido con la base ("reconocible pero nuevo"); ajustable mirando resultados. */
// Decisión del usuario (prompt 03, parte A, confirmada en el 05): la mayoría entre 70 y 90 %.
export const SIMILARITY_RANGE: [number, number] = [0.7, 0.9];
/** Por encima de esto, dos armas de un mismo lote se consideran casi iguales. */
export const BATCH_MAX_SIMILARITY = 0.9;
