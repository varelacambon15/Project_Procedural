// Síntesis del ambiente (pura, sin Web Audio): texturas en bucle (camas estéreo) y sucesos sueltos. Todo se calcula en
// arrays de números a partir de una semilla, así que se puede medir en los tests; ambience.ts lo convierte en búferes
// una sola vez. Sin ficheros nuevos. Las texturas cierran el bucle sin salto (cruce de cola con principio) y los tonos
// caben enteros en él. Todo sale a un nivel de referencia fijo: la mezcla la decide ambdefs.ts.
import { mulberry32, hashString, type Rng } from "../weapons/rng";

export type Stereo = [Float32Array, Float32Array];
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- mini DSP
type Kind = "lp" | "hp" | "bp";
/** Biquad RBJ en sitio; con `f1`, la frecuencia barre de `f` a `f1` a lo largo del array. */
function biq(x: Float32Array, kind: Kind, f: number, q: number, sr: number, f1 = f): Float32Array {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0; const n = x.length, sweep = f1 !== f;
  for (let i = 0; i < n; i++) {
    if (i === 0 || (sweep && i % 32 === 0)) {
      const w = (TAU * Math.min(sr * 0.45, Math.max(10, f * Math.pow(f1 / f, i / n)))) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
      if (kind === "lp") { b1 = (1 - c) / a0; b0 = b2 = b1 / 2; } else if (kind === "hp") { b1 = -(1 + c) / a0; b0 = b2 = -b1 / 2; } else { b0 = al / a0; b1 = 0; b2 = -b0; }
      a1 = (-2 * c) / a0; a2 = (1 - al) / a0;
    }
    const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}
const buf = (sec: number, sr: number) => new Float32Array(Math.ceil(sec * sr));
function white(n: number, r: Rng) { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r() * 2 - 1; return o; }
/** Ruido rosa (Kellet) y marrón, a nivel parecido. */
function pink(n: number, r: Rng) { const o = new Float32Array(n); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = r() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; o[i] = (a + b + c + w * 0.1848) * 0.22; } return o; }
function brown(n: number, r: Rng) { const o = new Float32Array(n); let l = 0; for (let i = 0; i < n; i++) { l = (l + 0.02 * (r() * 2 - 1)) / 1.02; o[i] = l * 5; } return o; }
const add = (o: Float32Array, x: Float32Array, at: number, g = 1) => { const i0 = Math.max(0, Math.floor(at)); for (let i = 0; i < x.length && i0 + i < o.length; i++) o[i0 + i] += x[i] * g; return o; };
/** Envolvente en sitio: subida suave en `att` s y caída exponencial de constante `dec` s (`hold` s a tope entre medias). */
function env(x: Float32Array, sr: number, att: number, dec: number, hold = 0) {
  for (let i = 0; i < x.length; i++) { const t = i / sr; x[i] *= t < att ? Math.sin((t / att) * Math.PI / 2) : t < att + hold ? 1 : Math.exp(-(t - att - hold) / dec); }
  return x;
}
/** Cuerpo que resuena: parciales [frecuencia, amplitud, caída s] con un ataque redondeado. Recurrencia: sin un seno por muestra. */
function modal(o: Float32Array, sr: number, at: number, parts: [number, number, number][], r: Rng, g = 1) {
  const i0 = Math.floor(at * sr);
  for (const [f, a, d] of parts) {
    if (f > sr * 0.45) continue;
    const w = (TAU * f) / sr, k = Math.exp(-1 / (d * sr)), c = 2 * k * Math.cos(w), k2 = k * k, n = Math.min(o.length - i0, Math.ceil(d * 7 * sr));
    const p = r() * 0.6; let y1 = Math.sin(p - w) * a * g, y2 = Math.sin(p - 2 * w) * a * g;
    for (let i = 0; i < n; i++) { const y = c * y1 - k2 * y2; y2 = y1; y1 = y; o[i0 + i] += y * Math.min(1, i / 24); }
  }
  return o;
}
/** Golpe de ruido filtrado (contacto, aire, polvo). */
function puff(o: Float32Array, sr: number, r: Rng, at: number, len: number, kind: Kind, f: number, q: number, g: number, f1 = f, att = 0.002) {
  const x = env(biq(white(Math.ceil(len * sr), r), kind, f, q, sr, f1), sr, att, len / 4.5); return add(o, x, at * sr, g);
}
/** Tono con barrido, para chirridos y motores. */
function sweep(o: Float32Array, sr: number, at: number, len: number, f0: number, f1: number, g: number, shape: (ph: number) => number = (p) => Math.sin(p * TAU), att = 0.02, rel = 0.05) {
  const i0 = Math.floor(at * sr), n = Math.floor(len * sr); let ph = 0;
  for (let i = 0; i < n && i0 + i < o.length; i++) { const t = i / sr, k = i / n; ph = (ph + (f0 * Math.pow(f1 / f0, k)) / sr) % 1; o[i0 + i] += shape(ph) * g * Math.min(1, t / att, (len - t) / rel); }
  return o;
}
const saw = (p: number) => 2 * p - 1;
const jit = (r: Rng, m: number) => 1 + (r() - 0.5) * 2 * m;

/** Mayor RMS en ventanas de 100 ms: el nivel con el que se igualan los sucesos. */
export function loud100(x: Float32Array, sr: number): number {
  const n = Math.min(x.length, Math.round(sr * 0.1)); let e = 0, m = 0;
  for (let i = 0; i < x.length; i++) { e += x[i] * x[i]; if (i >= n) e -= x[i - n] * x[i - n]; if (e > m) m = e; }
  return Math.sqrt(m / n);
}
export const peak = (x: Float32Array) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p; };

// ---------------------------------------------------------------- texturas en bucle
export type TextureId = "aire" | "grave" | "ventiladores" | "zumbido" | "horno" | "cinta" | "fluido" | "publico" | "papel" | "relojes" | "electrico" | "viento" | "ciudad" | "lluvia" | "vacio" | "piedra" | "nucleo" | "motor" | "cabina" | "tension";
export interface Texture { sec: number; /** Frecuencia de muestreo: los tonos graves no necesitan 48 kHz. */ sr: number; make(n: number, sr: number, r: Rng, ch: number): Float32Array }
/** Suma de tonos que caben enteros en el bucle: [frecuencia, amplitud, trémolo en Hz, profundidad]. */
const hum = (sec: number, parts: [number, number, number?, number?][]) => (n: number, sr: number, r: Rng, ch: number) => {
  const o = new Float32Array(n), fit = (f: number) => Math.max(1, Math.round(f * sec)) / sec;
  parts.forEach(([f, a, th = 0, dp = 0], j) => {
    // (senos por recurrencia, en doble precisión: diez segundos sin deriva audible y sin un Math.sin por muestra)
    const w = (TAU * fit(f)) / sr, wt = th ? (TAU * fit(th)) / sr : 0, p = ch * (0.5 + j * 0.7) + r() * 0.5, pt = ch * 1.9 + j, c = 2 * Math.cos(w), ct = 2 * Math.cos(wt);
    let y1 = Math.sin(p - w), y2 = Math.sin(p - 2 * w), z1 = Math.sin(pt - wt), z2 = Math.sin(pt - 2 * wt);
    for (let i = 0; i < n; i++) { const y = c * y1 - y2, z = ct * z1 - z2; y2 = y1; y1 = y; z2 = z1; z1 = z; o[i] += y * a * (1 - dp * 0.5 + dp * 0.5 * z); }
  });
  return o;
};
/** Reparte `count` granos por el bucle (dan la vuelta al final). `lr` = reparto propio de cada grano entre canales. */
function grains(o: Float32Array, sr: number, seed: number, ch: number, count: number, make: (r: Rng) => Float32Array, g: (r: Rng) => number) {
  const r = mulberry32(seed); // (misma semilla en los dos canales: el grano es el mismo, cambia su lado)
  for (let c = 0; c < count; c++) {
    const at = Math.floor(r() * o.length), x = make(r), pan = r() * 2 - 1, a = g(r) * Math.sqrt((1 + (ch ? 1 : -1) * pan) / 2), d = Math.floor(ch ? Math.max(0, -pan) * 0.0004 * sr : Math.max(0, pan) * 0.0004 * sr);
    for (let i = 0; i < x.length; i++) o[(at + d + i) % o.length] += x[i] * a;
  }
  return o;
}
const T = (sec: number, sr: number, make: Texture["make"]): Texture => ({ sec, sr, make });
export const TEXTURES: Record<TextureId, Texture> = {
  aire: T(7, 48000, (n, sr, r) => biq(pink(n, r), "hp", 90, 0.7, sr)),
  grave: T(9, 24000, (n, _s, r) => brown(n, r)),
  // Ventiladores de armario: soplo con el paso de las palas y un silbido de turbina muy fino
  ventiladores: T(8, 48000, (n, sr, r, ch) => {
    const o = biq(pink(n, r), "bp", 620, 0.5, sr), hi = biq(white(n, r), "bp", 3100, 1.2, sr), b = Math.round(23 * 8) / 8, b2 = Math.round(31 * 8) / 8;
    for (let i = 0; i < n; i++) { const t = i / sr; o[i] = o[i] * (1 + 0.28 * Math.sin(TAU * b * t + ch) + 0.18 * Math.sin(TAU * b2 * t + ch * 2)) + hi[i] * 0.07 + Math.sin(TAU * 186 * t + ch) * 0.02; }
    return o;
  }),
  zumbido: T(10, 12000, hum(10, [[50, 0.5], [100, 0.85, 0.3, 0.2], [150, 0.25, 0.2, 0.4], [200, 0.3, 0.5, 0.3], [300, 0.14, 0.1, 0.6], [400, 0.07, 0.7, 0.5]])),
  // Horno: rugido que tiembla y crepitar de la colada
  horno: T(8, 48000, (n, sr, r, ch) => {
    const o = biq(brown(n, r), "lp", 420, 0.6, sr), w = biq(pink(n, r), "bp", 260, 0.8, sr), fl = biq(white(n, r), "lp", 7, 0.7, sr);
    for (let i = 0; i < n; i++) o[i] = o[i] * 0.7 + w[i] * (0.8 + fl[i] * 22);
    return grains(o, sr, 911, ch, 90, (g) => env(biq(white(Math.floor(sr * 0.03), g), "bp", 900 + g() * 2600, 2, sr), sr, 0.0008, 0.004), (g) => 0.15 + g() * g() * 0.7);
  }),
  // Cinta transportadora: rodillos con paso regular y chapa que traquetea
  cinta: T(8, 48000, (n, sr, r, ch) => {
    const o = biq(pink(n, r), "bp", 340, 0.9, sr); for (let i = 0; i < n; i++) o[i] *= 0.5 + 0.3 * Math.sin((TAU * 6 * i) / sr + ch);
    for (let k = 0; k < 24; k++) { const a = modal(buf(0.25, sr), sr, 0, [[178 * jit(r, 0.02), 0.5, 0.05], [421, 0.25, 0.035], [987 * jit(r, 0.03), 0.12, 0.02]], r, k % 4 ? 0.16 : 0.34), at = Math.floor((k / 3) * sr); for (let i = 0; i < a.length; i++) o[(at + i) % n] += a[i] * (ch ? 0.8 : 1); }
    return o;
  }),
  // Tanques: burbujas (tono que sube al romper) sobre una bomba lenta
  fluido: T(10, 48000, (n, sr, r, ch) => {
    const o = biq(brown(n, r), "bp", 170, 0.8, sr); for (let i = 0; i < n; i++) o[i] *= 0.5 + 0.35 * Math.sin((TAU * 0.8 * i) / sr);
    grains(o, sr, 4242, ch, 150, (g) => { const f = 260 + g() * g() * 1500, L = 0.03 + 40 / f * 0.6; return sweep(buf(L, sr), sr, 0, L, f, f * 1.7, 1, undefined, 0.003, L * 0.8); }, (g) => 0.05 + g() * g() * 0.3);
    return o;
  }),
  // Público: seis corros de voces (formantes) que suben y bajan por su cuenta, y palmas sueltas
  publico: T(11, 24000, (n, sr, r, ch) => {
    const o = new Float32Array(n);
    for (let v = 0; v < 6; v++) {
      const a = biq(pink(n, r), "bp", 380 + v * 70 + ch * 20, 2.4, sr), b = biq(white(n, r), "bp", 1050 + v * 190, 3, sr), h1 = Math.round((2.3 + v * 0.7) * 11) / 11, h2 = Math.round((0.2 + v * 0.09) * 11) / 11;
      for (let i = 0; i < n; i++) { const t = i / sr; o[i] += (a[i] + b[i] * 0.28) * (0.55 + 0.45 * Math.sin(TAU * h1 * t + v + ch)) * (0.6 + 0.4 * Math.sin(TAU * h2 * t + v * 2)); }
    }
    return grains(o, sr, 88, ch, 60, (g) => env(biq(white(Math.floor(sr * 0.03), g), "bp", 1100 + g() * 900, 1.5, sr), sr, 0.001, 0.006), (g) => 0.05 + g() * 0.12);
  }),
  papel: T(10, 48000, (n, sr, r, ch) => grains(biq(pink(n, r), "bp", 420, 0.6, sr).map((v) => v * 0.6), sr, 77, ch, 26, (g) => { const L = 0.12 + g() * 0.3, x = biq(white(Math.floor(sr * L), g), "bp", 2200 + g() * 2600, 0.9, sr); for (let i = 0; i < x.length; i++) { const k = i / x.length; x[i] *= Math.sin(k * Math.PI) * (0.4 + 0.6 * Math.abs(Math.sin(k * 40 + g() * 0.4))); } return x; }, (g) => 0.06 + g() * 0.14)),
  // Tres relojes que no van a la vez: dos de pared y uno grande de péndulo
  relojes: T(12, 48000, (n, sr, r, ch) => {
    const o = new Float32Array(n);
    ([[1, 2100, 0.5, 0.3], [0.8, 1650, 0.35, 0.8], [1.5, 420, 0.9, 0.55]] as const).forEach(([p, f, g, l], c) => {
      for (let k = 0; k * p < 12 - 0.2; k++) { const x = modal(buf(0.2, sr), sr, 0, [[f * (k % 2 ? 0.86 : 1), 0.5, 0.012], [f * 2.71, 0.2, 0.006], [f * 0.41, 0.35, c === 2 ? 0.05 : 0.01]], r, g), at = Math.floor((k * p + c * 0.21) * sr); for (let i = 0; i < x.length; i++) o[(at + i) % n] += x[i] * (ch ? l : 1 - l); }
    });
    return o;
  }),
  // Transformador: armónicos de 100 Hz con chasquidos de arco
  electrico: T(8, 48000, (n, sr, r, ch) => {
    const o = hum(8, [[100, 0.5], [200, 0.36, 0.25, 0.3], [300, 0.2, 0.5, 0.4], [500, 0.11, 0.4, 0.6], [700, 0.06, 0.9, 0.7]])(n, sr, r, ch);
    return grains(o, sr, 313, ch, 46, (g) => env(biq(white(Math.floor(sr * 0.012), g), "bp", 2600 + g() * 3500, 1.4, sr), sr, 0.0004, 0.0016), (g) => 0.2 + g() * g() * 0.9);
  }),
  // Viento: soplo ancho y dos silbidos que se pasean (resonancias que se mueven)
  viento: T(13, 24000, (n, sr, r, ch) => {
    const o = biq(pink(n, r), "bp", 300, 0.45, sr), sr2 = sr;
    for (const [f, q, g, h] of [[480, 7, 0.55, 2], [910, 11, 0.28, 3]] as const) {
      const w = white(n, r); let y1 = 0, y2 = 0;
      for (let i = 0; i < n; i++) { const t = i / n, fr = f * (1 + 0.28 * Math.sin(TAU * h * t + ch * 0.6) + 0.12 * Math.sin(TAU * (h * 2 + 1) * t)), rr = 1 - (Math.PI * fr) / (q * sr2), y = w[i] * (1 - rr) + 2 * rr * Math.cos((TAU * fr) / sr2) * y1 - rr * rr * y2; y2 = y1; y1 = y; w[i] = y * (0.5 + 0.5 * Math.sin(TAU * h * t + 1)); }
      for (let i = 0; i < n; i++) o[i] += w[i] * g * 0.5;
    }
    for (let i = 0; i < n; i++) o[i] *= 0.68 + 0.32 * Math.sin((TAU * 3 * i) / n + ch * 0.5);
    return o;
  }),
  // Ciudad al fondo: rodadura sobre asfalto mojado que va y viene, sin coches reconocibles (esos son sucesos)
  ciudad: T(12, 48000, (n, sr, r, ch) => {
    const lo = biq(brown(n, r), "lp", 260, 0.6, sr), hi = biq(pink(n, r), "bp", 850, 0.5, sr);
    for (let i = 0; i < n; i++) { const t = i / n; lo[i] = lo[i] * (0.8 + 0.2 * Math.sin(TAU * 2 * t)) + hi[i] * (0.26 + 0.16 * Math.sin(TAU * 3 * t + ch) + 0.08 * Math.sin(TAU * 7 * t)); }
    return lo;
  }),
  lluvia: T(9, 48000, (n, sr, r, ch) => grains(biq(white(n, r), "bp", 5200, 0.5, sr).map((v) => v * 0.13), sr, 1201, ch, 420, (g) => env(biq(white(Math.floor(sr * 0.012), g), "bp", 1500 + g() * 3500, 3, sr), sr, 0.0005, 0.002), (g) => 0.1 + g() * g() * 0.6)),
  // Vacío: granos de cristal largos y desafinados que aparecen y se van
  vacio: T(14, 24000, (n, sr, r, ch) => grains(biq(brown(n, r), "bp", 130, 1.2, sr).map((v) => v * 0.7), sr, 5, ch, 22, (g) => { const L = 1.6 + g() * 2.2, f = [196, 233, 311, 392, 466, 587, 698][Math.floor(g() * 7)] * jit(g, 0.008), x = buf(L, sr); let p = 0, p2 = 0; for (let i = 0; i < x.length; i++) { p += f / sr; p2 += (f * 2.76) / sr; const e = Math.sin((Math.PI * i) / x.length); x[i] = (Math.sin(p * TAU) + 0.16 * Math.sin(p2 * TAU)) * e * e; } return x; }, (g) => 0.05 + g() * 0.09)),
  // Piedra: aire quieto dentro de galerías (cavidades que resuenan muy abajo)
  piedra: T(12, 24000, (n, sr, r, ch) => {
    const o = biq(brown(n, r), "lp", 90, 0.7, sr);
    for (const [f, q, g] of [[62, 22, 0.8], [97, 26, 0.55], [143, 30, 0.4], [231, 34, 0.18]] as const) add(o, biq(brown(n, r), "bp", f * (1 + ch * 0.006), q, sr), 0, g * 2.2);
    for (let i = 0; i < n; i++) o[i] *= 0.75 + 0.25 * Math.sin((TAU * 2 * i) / n + ch);
    return o;
  }),
  // Núcleo: pulso lento con subarmónicos y plasma que sisea al compás
  nucleo: T(8, 48000, (n, sr, r, ch) => {
    const o = hum(8, [[43, 0.8, 0.5, 0.7], [64.5, 0.4, 0.5, 0.7], [86, 0.45, 0.25, 0.5], [172, 0.16, 0.5, 0.9]])(n, sr, r, 0), p = biq(white(n, r), "bp", 1700, 0.7, sr);
    for (let i = 0; i < n; i++) o[i] += p[i] * 0.09 * Math.pow(0.5 + 0.5 * Math.sin((TAU * 0.5 * i) / sr + 0.4 * ch), 3);
    return o;
  }),
  // Motor gigantesco: pistones a tres tiempos bajo un rumor de escape
  motor: T(8, 24000, (n, sr, r, ch) => {
    const o = biq(brown(n, r), "lp", 160, 0.8, sr);
    for (let i = 0; i < n; i++) { const t = i / sr, b = (t * 2.25) % 1, e = Math.exp(-b * 5); o[i] = o[i] * (0.5 + 0.8 * e) + Math.sin(TAU * 38 * t) * 0.3 * (0.35 + e) + Math.sin(TAU * 57 * t + ch) * 0.14 * (0.3 + e); }
    return o;
  }),
  // Cabina en marcha: motor de tracción, juntas de la guía y chapa que vibra
  cabina: T(8, 48000, (n, sr, r, ch) => {
    const o = hum(8, [[58, 0.7], [116, 0.42, 0.5, 0.2], [174, 0.2, 1, 0.3], [348, 0.14, 0.25, 0.5], [521, 0.07, 1.25, 0.6]])(n, sr, r, ch);
    const w = biq(pink(n, r), "bp", 700, 0.7, sr); for (let i = 0; i < n; i++) o[i] += w[i] * (0.4 + 0.12 * Math.sin((TAU * 11 * i) / sr));
    for (let k = 0; k < 10; k++) { const x = puff(modal(buf(0.35, sr), sr, 0, [[92, 0.8, 0.05], [274, 0.3, 0.05], [733, 0.16, 0.04], [1490, 0.08, 0.02]], r, 0.55), sr, r, 0, 0.03, "bp", 1800, 1, 0.15), at = Math.floor((k * 0.8 + (k % 2) * 0.09) * sr); for (let i = 0; i < x.length; i++) o[(at + i) % n] += x[i]; }
    return o;
  }),
  // Tensión (solo en combate): latido grave y un cúmulo de tonos rozándose, sin melodía que choque con la música
  tension: T(8, 24000, (n, sr, r, ch) => {
    const o = hum(8, [[82.5, 0.16, 0.25, 0.8], [87.4, 0.16, 0.375, 0.8], [123.5, 0.09, 0.5, 0.9], [130.9, 0.09, 0.625, 0.9], [247, 0.06, 0.75, 0.9], [261.5, 0.06, 0.875, 0.9]])(n, sr, r, ch);
    for (let i = 0; i < n; i++) { const b = (i / sr) % 1, k = (x: number) => (x < 0 ? 0 : Math.min(1, x / 0.012) * Math.exp(-x / 0.09)); o[i] += Math.sin(TAU * 47 * b) * (k(b) + 0.6 * k(b - 0.26)) * 0.95; }
    return o;
  }),
};
/** Nivel de referencia de las texturas (RMS). */
export const TEXTURE_RMS = 0.1;
export function renderTexture(id: TextureId): { data: Stereo; sr: number } {
  const t = TEXTURES[id], n = Math.round(t.sec * t.sr), x = Math.round(0.4 * t.sr), out: Float32Array[] = []; let e = 0;
  const tonal = id === "zumbido" || id === "relojes" || id === "cabina" || id === "tension";
  for (const ch of [0, 1]) {
    const r = mulberry32(hashString(`${id}|${ch}`)), o = t.make(n, t.sr, r, ch);
    if (!tonal) { // cruce a potencia constante de la cola con el principio: el bucle cierra sin salto
      const m = n - x; for (let i = 0; i < x; i++) { const k = (i / x) * Math.PI / 2; o[i] = o[i] * Math.sin(k) + o[m + i] * Math.cos(k); }
      out.push(o.slice(0, m));
    } else out.push(o);
    for (const v of out[ch]) e += v * v;
  }
  const g = TEXTURE_RMS / Math.sqrt(e / (2 * out[0].length));
  for (const o of out) for (let i = 0; i < o.length; i++) o[i] *= g;
  return { data: out as unknown as Stereo, sr: t.sr };
}

// ---------------------------------------------------------------- sucesos sueltos (mono, se colocan en el mundo)
export type EventId =
  | "goteo" | "chispas" | "golpe" | "tuberia" | "vapor" | "rafaga" | "crujido" | "maquina" | "rele" | "porton" | "datos" | "burbujas" | "vidrio" | "pagina" | "libro"
  | "martillo" | "colada" | "clamor" | "bocina" | "alarma" | "sirena" | "coche" | "neon" | "cable" | "onda" | "eco" | "piedras" | "lata"
  | "cierre" | "apertura" | "apagado" | "sacudida" | "cascotes" | "compuerta" | "frenada";
type Make = (r: Rng, sr: number) => Float32Array;
const metal = (r: Rng, f: number, d: number, bright = 1): [number, number, number][] => [[1, 1, 1], [1.62, 0.7, 0.8], [2.41, 0.55, 0.62], [3.13, 0.42 * bright, 0.5], [4.27, 0.32 * bright, 0.36], [5.89, 0.24 * bright, 0.25], [7.9, 0.14 * bright, 0.16]].map(([k, a, t]) => [f * k * jit(r, 0.025), a, d * t]);
/** Crujido por adherencia y deslizamiento: tirones cada vez más juntos (o más espaciados) que excitan la estructura. */
function stick(o: Float32Array, sr: number, r: Rng, at: number, len: number, r0: number, r1: number, body: number, g: number) {
  let t = at; while (t < at + len) { const k = (t - at) / len, a = Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.04)); modal(o, sr, t, [[body * jit(r, 0.05), 0.7, 0.022], [body * 2.3 * jit(r, 0.05), 0.4, 0.014], [body * 4.6 * jit(r, 0.08), 0.2, 0.008]], r, g * a * (0.5 + r() * 0.5)); t += 1 / (r0 * Math.pow(r1 / r0, k) * jit(r, 0.28)); }
  return o;
}
export const EVENTS: Record<EventId, Make> = {
  goteo: (r, sr) => { const o = buf(1.1, sr), n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const at = i * (0.22 + r() * 0.12), f = 780 + r() * 900; puff(o, sr, r, at, 0.012, "hp", 2500, 0.7, 0.25); sweep(o, sr, at + 0.012, 0.09, f, f * 1.55, 0.7 / (1 + i), undefined, 0.002, 0.085); sweep(o, sr, at + 0.02, 0.16, f * 0.44, f * 0.4, 0.2 / (1 + i), undefined, 0.004, 0.15); } return o; },
  chispas: (r, sr) => { const o = buf(0.9, sr); let t = 0; while (t < 0.6) { puff(o, sr, r, t, 0.006 + r() * 0.014, "bp", 2600 + r() * 5200, 1.1, (0.4 + r() * 0.8) * Math.exp(-t * 3), undefined, 0.0004); t += r() * r() * 0.07 + 0.003; } sweep(o, sr, 0, 0.32, 100, 96, 0.2, (p) => (p < 0.5 ? 1 : -1) * 0.5, 0.004, 0.2); return o; },
  golpe: (r, sr) => { const o = buf(1.6, sr), f = 170 + r() * 160; puff(o, sr, r, 0, 0.05, "bp", 1900, 0.8, 0.7); sweep(o, sr, 0, 0.14, 105, 52, 0.75, undefined, 0.002, 0.12); modal(o, sr, 0, metal(r, f, 0.4), r, 0.3); if (r() < 0.6) modal(o, sr, 0.16 + r() * 0.1, metal(r, f * 1.08, 0.24), r, 0.13); return o; },
  tuberia: (r, sr) => { const o = buf(2.4, sr), f = 230 + r() * 190; for (let i = 0, t = 0; i < 2 + Math.floor(r() * 3); i++, t += 0.21 + r() * 0.16) { modal(o, sr, t, [[f, 0.9, 0.5], [f * 2.76, 0.5, 0.32], [f * 5.4, 0.3, 0.18], [f * 8.93, 0.14, 0.08]], r, 0.42 * Math.pow(0.72, i)); puff(o, sr, r, t, 0.018, "bp", 3000, 1, 0.24 * Math.pow(0.72, i)); } return o; },
  vapor: (r, sr) => { const L = 1 + r() * 0.8, o = buf(L + 0.3, sr), x = biq(white(Math.floor(L * sr), r), "bp", 3800, 0.6, sr, 2100), f = biq(white(x.length, r), "lp", 28, 0.7, sr); for (let i = 0; i < x.length; i++) { const k = i / x.length; x[i] *= Math.min(1, k * 22) * Math.pow(1 - k, 1.4) * (1 + f[i] * 6); } add(o, x, 0, 0.8); puff(o, sr, r, 0, 0.05, "bp", 900, 1, 0.5); return modal(o, sr, L * 0.93, metal(r, 640, 0.05), r, 0.12); },
  rafaga: (r, sr) => { const L = 2.2 + r(), o = buf(L, sr), a = biq(pink(o.length, r), "bp", 240, 0.8, sr, 620), b = biq(white(o.length, r), "bp", 700, 9, sr, 1150); for (let i = 0; i < o.length; i++) { const k = i / o.length, e = Math.pow(Math.sin(Math.PI * Math.pow(k, 0.75)), 2); o[i] = a[i] * e * 1.6 + b[i] * e * e * 0.9; } return o; },
  crujido: (r, sr) => { const o = buf(2.1, sr), up = r() < 0.5; stick(o, sr, r, 0.02, 1 + r() * 0.6, up ? 14 : 46, up ? 58 : 11, 210 + r() * 150, 0.5); modal(o, sr, 0.5 + r() * 0.5, [[74 * jit(r, 0.1), 0.9, 0.32], [121 * jit(r, 0.1), 0.5, 0.26]], r, 0.4); return o; },
  maquina: (r, sr) => { const o = buf(2.2, sr), f = 85 + r() * 60; puff(o, sr, r, 0, 0.03, "bp", 1500, 1.2, 0.6); modal(o, sr, 0, metal(r, 260, 0.08), r, 0.2); sweep(o, sr, 0.06, 0.5, f, f * 2.1, 0.32, saw, 0.03, 0.02); sweep(o, sr, 0.56, 0.8, f * 2.1, f * 2.05, 0.3, saw, 0.01, 0.02); sweep(o, sr, 1.36, 0.45, f * 2.05, f * 0.7, 0.3, saw, 0.01, 0.2); biq(o, "lp", 1300, 0.7, sr); puff(o, sr, r, 1.78, 0.04, "bp", 1100, 1, 0.55); return modal(o, sr, 1.78, metal(r, 205, 0.12), r, 0.24); },
  rele: (r, sr) => { const o = buf(0.8, sr); for (let i = 0, t = 0; i < 2 + Math.floor(r() * 4); i++, t += 0.07 + r() * 0.16) { puff(o, sr, r, t, 0.008, "bp", 3400 * jit(r, 0.2), 1.6, 0.9, undefined, 0.0004); modal(o, sr, t, [[930 * jit(r, 0.1), 0.5, 0.008], [2270, 0.3, 0.005]], r, 0.7); } return o; },
  porton: (r, sr) => { const o = buf(2.8, sr); stick(o, sr, r, 0, 1.2, 26, 34, 160, 0.16); add(o, env(biq(brown(Math.floor(sr * 1.3), r), "lp", 420, 0.7, sr), sr, 0.15, 0.6, 0.7), 0, 0.5); sweep(o, sr, 1.3, 0.3, 88, 36, 1, undefined, 0.002, 0.26); puff(o, sr, r, 1.3, 0.12, "lp", 1400, 0.7, 0.8, 300); return modal(o, sr, 1.3, metal(r, 118, 0.55, 0.6), r, 0.34); },
  datos: (r, sr) => { const o = buf(0.9, sr), n = 4 + Math.floor(r() * 6); for (let i = 0; i < n; i++) sweep(o, sr, i * 0.062, 0.034, 900 + Math.floor(r() * 6) * 170, 900 + Math.floor(r() * 6) * 170, 0.5, (p) => Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 3), 0.003, 0.012); return biq(o, "lp", 3600, 0.7, sr); },
  burbujas: (r, sr) => { const o = buf(1.2, sr); for (let i = 0, t = 0; i < 9; i++, t += 0.03 + r() * 0.11) { const f = 230 + r() * 620, L = 0.05 + r() * 0.05; sweep(o, sr, t, L, f, f * (1.5 + r() * 0.6), 0.3 + r() * 0.5, undefined, 0.004, L * 0.7); } return o; },
  vidrio: (r, sr) => { const o = buf(1.1, sr); for (let i = 0, t = 0; i < 2 + Math.floor(r() * 3); i++, t += 0.05 + r() * 0.12) { const f = 1700 + r() * 1500; modal(o, sr, t, [[f, 0.7, 0.16], [f * 2.32, 0.4, 0.09], [f * 4.25, 0.2, 0.045]], r, 0.5 / (1 + i * 0.6)); } return o; },
  pagina: (r, sr) => { const o = buf(0.7, sr), x = biq(white(Math.floor(sr * 0.5), r), "bp", 1700, 0.8, sr, 4600), w = 30 + r() * 25; for (let i = 0; i < x.length; i++) { const k = i / x.length; x[i] *= Math.sin(Math.PI * k) * (0.35 + 0.65 * Math.pow(Math.abs(Math.sin(k * w)), 2)); } return puff(add(o, x, 0, 0.9), sr, r, 0.5, 0.05, "lp", 900, 0.8, 0.5); },
  libro: (r, sr) => { const o = buf(0.8, sr); sweep(o, sr, 0, 0.12, 150, 70, 0.9, undefined, 0.002, 0.11); puff(o, sr, r, 0, 0.07, "lp", 1300, 0.7, 0.7); puff(o, sr, r, 0.03, 0.2, "bp", 2600, 0.7, 0.2); return modal(o, sr, 0, [[212, 0.5, 0.05], [388, 0.3, 0.03]], r, 0.5); },
  martillo: (r, sr) => { const o = buf(2.2, sr), f = 390 + r() * 120; for (let i = 0; i < 2 + Math.floor(r() * 2); i++) { const t = i * 0.47, g = 1 - i * 0.18; sweep(o, sr, t, 0.1, 120, 62, 0.5 * g, undefined, 0.002, 0.09); puff(o, sr, r, t, 0.02, "hp", 2600, 0.8, 0.4 * g); modal(o, sr, t, [[f, 0.7, 0.3], [f * 2.02, 0.5, 0.42], [f * 3.41, 0.42, 0.3], [f * 5.17, 0.3, 0.2], [f * 7.7, 0.16, 0.1]], r, 0.32 * g); } return o; },
  colada: (r, sr) => { const L = 2.3, o = buf(L, sr), a = biq(brown(o.length, r), "bp", 210, 0.6, sr), b = biq(white(o.length, r), "bp", 2900, 0.5, sr); for (let i = 0; i < o.length; i++) { const k = i / o.length, e = Math.min(1, k * 7) * Math.pow(1 - k, 1.2); o[i] = (a[i] * 1.6 + b[i] * 0.3) * e; } for (let t = 0.2; t < 1.7; t += 0.02 + r() * 0.09) puff(o, sr, r, t, 0.016, "bp", 1500 + r() * 3500, 2, 0.12 + r() * 0.2); return o; },
  clamor: (r, sr) => { const L = 3, o = buf(L, sr); for (let v = 0; v < 5; v++) { const a = biq(pink(o.length, r), "bp", 480 + v * 90, 2, sr, 640 + v * 110), b = biq(white(o.length, r), "bp", 1500 + v * 210, 2.5, sr), h = 3 + r() * 3; for (let i = 0; i < o.length; i++) { const t = i / sr, e = Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t / L, 0.6))), 1.5); o[i] += (a[i] + b[i] * 0.3) * e * (0.7 + 0.3 * Math.sin(TAU * h * t + v)); } } return o; },
  bocina: (r, sr) => { const o = buf(2.6, sr), f = 146 * jit(r, 0.03); for (const k of [1, 1.26, 1.5]) sweep(o, sr, 0, 1.6, f * k, f * k * 0.985, 0.3, saw, 0.05, 0.35); return biq(biq(o, "lp", 1500, 0.8, sr), "hp", 120, 0.7, sr); },
  alarma: (r, sr) => { const o = buf(2.4, sr); void r; for (let i = 0; i < 3; i++) sweep(o, sr, i * 0.7, 0.55, 415, 311, 0.4, (p) => Math.sin(p * TAU) + 0.25 * Math.sin(p * TAU * 2), 0.09, 0.3); return biq(o, "lp", 900, 0.7, sr); },
  sirena: (r, sr) => { const o = buf(4.4, sr), f = 270 * jit(r, 0.06); sweep(o, sr, 0, 2.1, f, f * 1.75, 0.5, (p) => Math.sin(p * TAU) + 0.35 * Math.sin(p * TAU * 2) + 0.15 * Math.sin(p * TAU * 3), 0.7, 0.01); sweep(o, sr, 2.09, 2.2, f * 1.75, f * 0.92, 0.5, (p) => Math.sin(p * TAU) + 0.35 * Math.sin(p * TAU * 2) + 0.15 * Math.sin(p * TAU * 3), 0.01, 1.2); return biq(o, "lp", 820, 0.7, sr); },
  coche: (r, sr) => { const L = 3.2, o = buf(L, sr), a = biq(brown(o.length, r), "bp", 175, 0.7, sr, 130), b = biq(pink(o.length, r), "bp", 1500, 0.5, sr, 900), f = 74 * jit(r, 0.15); let p = 0; for (let i = 0; i < o.length; i++) { const x = (i / o.length - 0.45) * 7, e = 1 / (1 + x * x); p = (p + (f * (1 - 0.07 * Math.tanh(x))) / sr) % 1; o[i] = (a[i] * 1.1 + b[i] * 0.8 + saw(p) * 0.1) * e; } return o; },
  neon: (r, sr) => { const o = buf(1.3, sr); for (let t = 0; t < 1; ) { const L = 0.03 + r() * 0.13; sweep(o, sr, t, L, 100, 100, 0.4, (p) => (Math.abs(Math.sin(p * TAU)) > 0.72 ? 1 : -0.4) * 0.7, 0.002, 0.004); puff(o, sr, r, t, 0.006, "bp", 4200, 1.2, 0.5); t += L + r() * 0.12; } return biq(o, "hp", 180, 0.7, sr); },
  cable: (r, sr) => { const o = buf(2.2, sr), f = 96 * jit(r, 0.12), i0 = 0; for (let k = 1; k < 9; k++) modal(o, sr, i0, [[f * k * (1 + 0.004 * k * k), 1 / k, 0.75 / Math.sqrt(k)]], r, 0.5); puff(o, sr, r, 0, 0.03, "bp", 2100, 1, 0.4); return o; },
  onda: (r, sr) => { const L = 2.6, o = buf(L, sr), a = biq(pink(o.length, r), "bp", 190, 1.6, sr, 760), f = 98 * jit(r, 0.05); let p = 0; for (let i = 0; i < o.length; i++) { const k = i / o.length, e = Math.pow(k, 1.8) * (k > 0.78 ? Math.pow((1 - k) / 0.22, 2) : 1); p += (f * (1 + k * 0.5)) / sr; o[i] = (a[i] * 1.5 + Math.sin(p * TAU) * 0.4 + Math.sin(p * TAU * 3.01) * 0.12) * e; } return o; },
  eco: (r, sr) => { const o = buf(3, sr), f = 138 + r() * 90; for (let i = 0; i < 4; i++) { const g = Math.pow(0.5, i); modal(o, sr, i * 0.43, [[f, 0.8, 0.3], [f * 2.76, 0.4 * Math.pow(0.6, i), 0.2], [f * 5.4, 0.2 * Math.pow(0.4, i), 0.1]], r, 0.5 * g); puff(o, sr, r, i * 0.43, 0.06, "lp", 1400 * Math.pow(0.6, i), 0.8, 0.6 * g); } return o; },
  piedras: (r, sr) => { const o = buf(1.4, sr); for (let i = 0, t = 0; i < 7; i++, t += 0.05 + r() * 0.13) { const f = 600 + r() * 1100; modal(o, sr, t, [[f, 0.6, 0.014], [f * 1.83, 0.4, 0.009]], r, 0.7 * Math.pow(0.82, i)); puff(o, sr, r, t, 0.014, "bp", 2100, 1, 0.5 * Math.pow(0.82, i)); } return puff(o, sr, r, 0, 0.8, "bp", 1200, 0.6, 0.12); },
  lata: (r, sr) => { const o = buf(1.3, sr); for (let i = 0, t = 0; i < 5; i++, t += 0.19 * Math.pow(0.74, i)) { modal(o, sr, t, metal(r, 520 + r() * 60, 0.09), r, 0.4 * Math.pow(0.76, i)); puff(o, sr, r, t, 0.01, "bp", 3300, 1, 0.3 * Math.pow(0.76, i)); } return o; },
  // --- reacciones ---
  // Barrera de sala: condensador que se carga, cierre con golpe y zumbido que se queda
  cierre: (r, sr) => { const o = buf(1.5, sr); sweep(o, sr, 0, 0.34, 70, 330, 0.3, saw, 0.05, 0.02); biq(o, "lp", 1100, 0.9, sr); puff(o, sr, r, 0.32, 0.09, "bp", 1500, 0.7, 0.8, 500); sweep(o, sr, 0.33, 0.32, 118, 41, 1, undefined, 0.002, 0.28); modal(o, sr, 0.33, metal(r, 146, 0.34, 0.7), r, 0.24); sweep(o, sr, 0.36, 0.9, 100, 100, 0.12, (p) => (p < 0.5 ? 1 : -1), 0.02, 0.8); return o; },
  apertura: (r, sr) => { const o = buf(1.5, sr); puff(o, sr, r, 0, 0.03, "bp", 2300, 1, 0.6); sweep(o, sr, 0, 0.75, 310, 46, 0.32, saw, 0.004, 0.4); biq(o, "lp", 1300, 0.8, sr); add(o, env(biq(white(Math.floor(sr * 0.9), r), "bp", 2400, 0.6, sr, 700), sr, 0.02, 0.22), sr * 0.05, 0.4); sweep(o, sr, 0.08, 0.3, 92, 40, 0.7, undefined, 0.004, 0.28); return o; },
  // Sala despejada: la maquinaria de alarma se apaga y la sala suelta el aire
  apagado: (r, sr) => { const o = buf(3, sr); sweep(o, sr, 0, 1.7, 196, 41, 0.3, saw, 0.02, 0.6); sweep(o, sr, 0, 1.8, 294, 62, 0.13, saw, 0.02, 0.6); biq(o, "lp", 950, 0.8, sr, 160); add(o, env(biq(pink(Math.floor(sr * 2.2), r), "bp", 900, 0.6, sr, 260), sr, 0.4, 0.55), sr * 0.5, 0.6); sweep(o, sr, 1.65, 0.4, 72, 34, 0.8, undefined, 0.004, 0.36); return modal(o, sr, 1.65, metal(r, 128, 0.4, 0.4), r, 0.16); },
  // Explosión cerca: la estructura se queja, tarda y suelta polvo
  sacudida: (r, sr) => { const o = buf(2.8, sr); add(o, env(biq(brown(Math.floor(sr * 2), r), "lp", 120, 0.9, sr), sr, 0.03, 0.5, 0.15), 0, 1); stick(o, sr, r, 0.12, 1.5, 52, 9, 150 * jit(r, 0.12), 0.55); modal(o, sr, 0.14, [[57, 0.9, 0.5], [83 * jit(r, 0.06), 0.7, 0.42], [134, 0.4, 0.3]], r, 0.5); return o; },
  cascotes: (r, sr) => { const o = buf(2.2, sr); for (let t = 0; t < 1.6; t += r() * r() * 0.16 + 0.012) { const g = Math.exp(-t * 1.5) * (0.3 + r() * 0.7), f = 420 + r() * 1900; modal(o, sr, t, [[f, 0.6, 0.012], [f * 1.9, 0.3, 0.007]], r, g); puff(o, sr, r, t, 0.02, "bp", 1300 + r() * 1800, 1, g * 0.6); } return puff(o, sr, r, 0, 1.6, "bp", 2300, 0.5, 0.2, 1200, 0.05); },
  // Puertas de la cabina del ascensor
  compuerta: (r, sr) => { const o = buf(1.6, sr); puff(o, sr, r, 0, 0.18, "bp", 2600, 0.7, 0.5, 1500, 0.01); add(o, env(biq(pink(Math.floor(sr * 0.9), r), "bp", 480, 0.9, sr), sr, 0.06, 0.12, 0.62), sr * 0.08, 0.8); sweep(o, sr, 0.1, 0.72, 148, 196, 0.13, saw, 0.05, 0.05); biq(o, "lp", 4200, 0.7, sr); sweep(o, sr, 0.86, 0.18, 104, 50, 0.9, undefined, 0.002, 0.16); return modal(o, sr, 0.86, metal(r, 188, 0.2), r, 0.28); },
  frenada: (r, sr) => { const o = buf(2.4, sr); stick(o, sr, r, 0, 1.1, 90, 30, 330, 0.2); sweep(o, sr, 0, 1.15, 172, 58, 0.24, saw, 0.05, 0.1); biq(o, "lp", 1600, 0.7, sr); sweep(o, sr, 1.15, 0.36, 82, 33, 1, undefined, 0.002, 0.33); return modal(o, sr, 1.15, metal(r, 96, 0.6, 0.5), r, 0.34); },
};
/** Versiones distintas de cada suceso (para que no se repita el mismo golpe). */
export const VARIANTS = 3;
/** Nivel de referencia de los sucesos (RMS de los 100 ms más fuertes). El pico no pasa de 0,9. */
export const EVENT_RMS = 0.1;
export function renderEvent(id: EventId, variant = 0, sr = 48000): Float32Array {
  const x = EVENTS[id](mulberry32(hashString(`${id}#${variant}`)), sr), dc = biq(x, "hp", 28, 0.7, sr);
  const g = Math.min(EVENT_RMS / Math.max(1e-6, loud100(dc, sr)), 0.9 / Math.max(1e-6, peak(dc))), f = Math.floor(sr * 0.02), n = dc.length;
  for (let i = 0; i < n; i++) dc[i] *= g * (i > n - f ? (n - i) / f : 1);
  return dc;
}
/** Piezas de síntesis, para las recetas de los enemigos (foesynth.ts). */
export { add, biq, brown, buf, env, jit, metal, modal, pink, puff, saw, sweep, TAU, white };
