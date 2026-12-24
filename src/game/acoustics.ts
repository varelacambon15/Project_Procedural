// Acústica de sala (pura, sin Web Audio): del tamaño y los materiales de una sala salen su tiempo de reverberación por
// bandas (Eyring, con la absorción del aire) y su respuesta al impulso: primeros rebotes calculados con las distancias
// reales a paredes, suelo y techo, y una cola difusa que cae a distinto ritmo en graves, medios y agudos.
// La usa mixbus.ts, que mete la respuesta en una convolución y cruza de una sala a otra.
import { mulberry32, hashString } from "../weapons/rng";

/** Materiales dominantes de un sitio: absorción media de paredes, suelo y techo en graves,
 * medios y agudos, con el mobiliario y las coberturas de la sala ya contados (por eso son algo más altas que las de libro). */
export type Finish = "chapa" | "servidores" | "piedra" | "alicatado" | "archivo" | "hormigon" | "blindaje" | "vidrio" | "calle" | "tratada" | "cabina";
export const ABSORB: Record<Finish, [number, number, number]> = {
  chapa: [0.26, 0.22, 0.24],       // nave de chapa con maquinaria: larga, pero no una catedral
  servidores: [0.24, 0.3, 0.38],  // suelo técnico y armarios perforados: seca
  piedra: [0.1, 0.12, 0.16],     // muros lisos y vacíos: la más resonante
  alicatado: [0.18, 0.19, 0.24],   // azulejo y vidrio con tanques de líquido
  archivo: [0.2, 0.29, 0.42],     // papel y madera: se comen los agudos
  hormigon: [0.16, 0.17, 0.22],
  blindaje: [0.22, 0.19, 0.23],     // planchas gruesas sobre estructura
  vidrio: [0.22, 0.16, 0.2],
  calle: [0.16, 0.18, 0.24],      // fachadas y asfalto
  tratada: [0.26, 0.34, 0.42],    // hall y sala de mando: techo técnico y mobiliario
  cabina: [0.3, 0.2, 0.22],       // caja de chapa pequeña
};
/** Medidas interiores (m), material y si no tiene techo. */
export interface Space { w: number; d: number; h: number; finish: Finish; open?: boolean }

const AIR = [0.0002, 0.001, 0.006]; // absorción del aire por metro (125 Hz, 1 kHz, 4 kHz; 20 °C, 50 %)
const SKY = 0.97;                   // lo que sube y no vuelve cuando no hay techo
export const RT_LIMITS: [number, number] = [0.22, 3.2];
const C = 343;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export const volumeOf = (s: Space) => s.w * s.d * s.h;
const surfaceOf = (s: Space) => 2 * (s.w * s.d + s.w * s.h + s.d * s.h);
/** Área de absorción equivalente (m²) por banda, con el aire incluido. */
export function absorption(s: Space): [number, number, number] {
  const S = surfaceOf(s), V = volumeOf(s), top = s.w * s.d;
  return ABSORB[s.finish].map((a, b) => {
    const mean = s.open ? (a * (S - top) + SKY * top) / S : a;
    return -S * Math.log(1 - mean) + 4 * AIR[b] * V;
  }) as [number, number, number];
}
/** RT60 (s) en graves, medios y agudos: 0,161·V / A, dentro de un margen creíble para el juego. */
export function rt60(s: Space): [number, number, number] {
  const V = volumeOf(s);
  return absorption(s).map((A) => clamp((0.161 * V) / A, RT_LIMITS[0], RT_LIMITS[1])) as [number, number, number];
}
/**
 * Nivel de la reverberación respecto al sonido directo (dB) para una fuente a 0,7 m del oído (el arma): campo
 * reverberante 4/A frente a directo 1/(4πr²). Se baja 3 dB (las muestras del pack ya traen su propia cola) y se acota: ni la nave más
 * grande se queda sin cola ni la cabina la sube por encima del disparo.
 */
export function wetDb(s: Space): number {
  const A = absorption(s)[1];
  return clamp(10 * Math.log10((4 / A) * 4 * Math.PI * 0.7 * 0.7) - 3, -18, -11);
}

/** Sala redondeada: salas casi iguales comparten respuesta (menos memoria y menos cálculo). */
export function quantize(s: Space): Space {
  const q = (v: number, step: number) => Math.max(step, Math.round(v / step) * step);
  const big = Math.max(s.w, s.d) > 10 ? 4 : 1;
  return { w: q(Math.max(s.w, s.d), big), d: q(Math.min(s.w, s.d), big), h: q(s.h, s.h > 4 ? 1.5 : 0.5), finish: s.finish, ...(s.open ? { open: true } : {}) };
}
export const spaceKey = (s: Space) => { const q = quantize(s); return `${q.finish}:${q.w}x${q.d}x${q.h}${q.open ? ":abierta" : ""}`; };

/**
 * Respuesta al impulso estéreo, sin el sonido directo y con energía 1 por canal (el nivel lo pone `wetDb`).
 * Determinista: la misma sala da siempre la misma respuesta.
 */
export function renderIR(space: Space, sr: number): [Float32Array, Float32Array] {
  const s = quantize(space), [lo, mid, hi] = rt60(s), V = volumeOf(s);
  const len = Math.ceil(clamp(Math.max(lo, mid) * 0.9, 0.2, 2.8) * sr); // (hasta −54 dB: el resto no se oye)
  const out: [Float32Array, Float32Array] = [new Float32Array(len), new Float32Array(len)];
  const rnd = mulberry32(hashString(spaceKey(s)));
  // Primeros rebotes: fuente imagen hasta segundo orden. El oyente no está justo en el centro (rebotes sin simetría).
  const L = [s.w, s.h, s.d], p = [s.w * 0.43, Math.min(1.6, s.h * 0.5), s.d * 0.38], refl = Math.sqrt(1 - ABSORB[s.finish][1]);
  let eEarly = 0;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) {
    const n = Math.abs(i) + Math.abs(j) + Math.abs(k); if (!n || n > 2) continue;
    if (s.open && (j > 0 || j < -1)) continue; // (sin techo solo rebota el suelo)
    const img = (o: number, a: number) => (o % 2 === 0 ? o * L[a] + p[a] : (o + 1) * L[a] - p[a]) - p[a];
    const x = img(i, 0), y = img(j, 1), z = img(k, 2), dist = Math.hypot(x, y, z); if (dist < 0.5) continue;
    const g = Math.pow(refl, n) / dist, pan = x / dist;
    for (const c of [0, 1]) {
      const side = c ? 1 : -1, at = (dist / C - side * pan * 0.0003) * sr, a = Math.floor(at), f = at - a;
      if (a + 3 >= len) continue;
      const ga = g * (1 + 0.5 * side * pan);
      // (cada rebote se ablanda un poco: la superficie se come los agudos)
      out[c][a] += ga * (1 - f) * 0.6; out[c][a + 1] += ga * (f * 0.6 + (1 - f) * 0.3); out[c][a + 2] += ga * (f * 0.3 + 0.1);
    }
  }
  for (const c of out) for (let i = 0; i < len; i++) eEarly += c[i] * c[i];
  // Cola difusa: empieza cuando los rebotes ya se han mezclado (√V milisegundos) y sube suave hasta su nivel
  const mix = clamp(Math.sqrt(V) / 1000, 0.006, 0.09) * sr, k = (t: number) => Math.exp(-6.9078 / (t * sr));
  const kl = k(lo), km = k(mid), kh = k(hi), al = 1 - Math.exp((-2 * Math.PI * 300) / sr), ah = 1 - Math.exp((-2 * Math.PI * 3200) / sr);
  const tail: [Float32Array, Float32Array] = [new Float32Array(len), new Float32Array(len)]; let eTail = 0;
  for (const c of [0, 1]) {
    let l = 0, m = 0, gl = 1, gm = 1, gh = 1; const T = tail[c];
    for (let i = 0; i < len; i++) {
      const x = rnd() * 2 - 1; l += al * (x - l); m += ah * (x - m);
      const v = (l * 1.6 * gl + (m - l) * gm + (x - m) * 0.55 * gh) * (i < mix ? i / mix : 1);
      gl *= kl; gm *= km; gh *= kh; T[i] = v; eTail += v * v;
    }
  }
  const share = s.open ? 1 : 2.6, kt = Math.sqrt((eEarly * share) / Math.max(1e-9, eTail)); // (energía de cola frente a rebotes)
  let e = 0;
  for (const c of [0, 1]) for (let i = 0; i < len; i++) { const v = (out[c][i] += tail[c][i] * kt); e += v * v; }
  const norm = 1 / Math.sqrt(Math.max(1e-9, e / 2)), fade = Math.floor(0.03 * sr);
  for (const c of out) for (let i = 0; i < len; i++) c[i] *= norm * (i > len - fade ? (len - i) / fade : 1);
  return out;
}

/** RT60 medido sobre una respuesta (Schroeder, de −5 a −25 dB, ×3): comprueba que lo generado cumple lo calculado. */
export function measureRt(ir: Float32Array, sr: number): number {
  const e = new Float64Array(ir.length); let a = 0;
  for (let i = ir.length - 1; i >= 0; i--) { a += ir[i] * ir[i]; e[i] = a; }
  const at = (db: number) => { const lim = a * Math.pow(10, db / 10); let i = 0; while (i < e.length && e[i] > lim) i++; return i / sr; };
  return (at(-25) - at(-5)) * 3;
}
