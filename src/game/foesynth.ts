// Síntesis de los enemigos (pura, sin Web Audio): pisadas por peso y suelo, motores en bucle, y disparos de
// energía (las voces son grabaciones: mezclas.ts). Mismo sistema que el ambiente (ambsynth.ts): arrays de números a partir de una semilla, medibles
// en los tests; foesound.ts los convierte en búferes una sola vez y foedefs.ts decide quién usa qué y a qué volumen.
import { mulberry32, hashString, type Rng } from "../weapons/rng";
import { biq, brown, buf, jit, loud100, metal, modal, peak, pink, puff, saw, sweep, TAU } from "./ambsynth";

/** Frecuencia de cálculo: 16 kHz de banda bastan y ocupa un tercio menos que a 48. */
export const FOE_SR = 32000;
type Make = (r: Rng, sr: number) => Float32Array;

// ---------------------------------------------------------------- pisadas
/** Peso del que pisa: ligera (raso, tirador), media, pesada (blindados), giga (gigantes y jefes) y mech. */
export type StepSize = "ligera" | "media" | "pesada" | "giga" | "mech";
/** Suelo: duro (hormigón, baldosa), metal (chapa, rejilla) y blando (tierra, madera). */
export type StepFloor = "duro" | "metal" | "blando";
interface StepSpec { len: number; /** Golpe grave: de `f0` a `f1` Hz, con caída de `th` s. */ f0: number; f1: number; th: number; body: number; /** Tacón y suela. */ click: number; fc: number; scuff: number; /** Segundos del talón a la punta. */ roll: number; /** Equipo que suena al apoyar. */ gear: number }
const STEP: Record<StepSize, StepSpec> = {
  ligera: { len: 0.24, f0: 330, f1: 96, th: 0.026, body: 0.8, click: 0.75, fc: 2300, scuff: 0.3, roll: 0.055, gear: 0.05 },
  media: { len: 0.3, f0: 290, f1: 78, th: 0.036, body: 1, click: 0.75, fc: 1850, scuff: 0.32, roll: 0.07, gear: 0.09 },
  pesada: { len: 0.42, f0: 250, f1: 60, th: 0.052, body: 1.15, click: 0.8, fc: 1400, scuff: 0.34, roll: 0.09, gear: 0.24 },
  giga: { len: 0.75, f0: 215, f1: 45, th: 0.09, body: 1.35, click: 0.95, fc: 1050, scuff: 0.36, roll: 0.12, gear: 0.3 },
  mech: { len: 1.05, f0: 190, f1: 38, th: 0.12, body: 1.35, click: 1, fc: 1200, scuff: 0.2, roll: 0, gear: 0 },
};
/** Golpe sordo con pegada: el tono cae deprisa y el cuerpo se apaga solo; algo saturado, para que se oiga en altavoces pequeños. */
function thump(o: Float32Array, sr: number, f0: number, f1: number, dec: number, g: number) {
  let ph = 0; const n = Math.min(o.length, Math.floor(dec * 7 * sr));
  for (let i = 0; i < n; i++) { const t = i / sr; ph += (f1 + (f0 - f1) * Math.exp(-t / (dec * 0.32))) / sr; o[i] += (Math.tanh(2.2 * Math.sin(TAU * ph)) * 0.75) * g * Math.min(1, t / 0.0012) * Math.exp(-t / dec); }
}
const step = (size: StepSize, floor: StepFloor): Make => (r, sr) => {
  const s = STEP[size], o = buf(s.len, sr), v = jit(r, 0.07), hard = floor === "blando" ? 0.4 : 1;
  thump(o, sr, s.f0 * v, s.f1 * v, s.th, s.body);
  // Talón: contacto seco; la punta llega un poco después y arrastra algo
  puff(o, sr, r, 0, 0.018 + s.th * 0.3, "bp", s.fc * jit(r, 0.12) * (floor === "blando" ? 0.45 : 1), 0.8, s.click * hard, undefined, 0.0006);
  puff(o, sr, r, 0, s.th * 3, "bp", 340, 0.6, s.body * 0.9);
  if (s.roll) puff(o, sr, r, s.roll * jit(r, 0.12), 0.05 + s.roll * 0.4, "bp", s.fc * 0.72, 0.6, s.scuff * (floor === "blando" ? 1.1 : 0.7), s.fc * 1.5, 0.006);
  if (floor === "metal") modal(o, sr, 0.001, metal(r, size === "giga" || size === "mech" ? 118 : 205 + (size === "ligera" ? 90 : 0), 0.07 + s.th), r, 0.16 * (0.6 + s.body * 0.4));
  if (floor === "blando") puff(o, sr, r, 0.004, 0.09 + s.th, "bp", 520, 0.6, 0.45, 300, 0.008);
  if (floor === "duro" && size === "giga") for (let i = 0; i < 5; i++) puff(o, sr, r, 0.05 + r() * 0.35, 0.02, "bp", 1500 + r() * 2200, 1.5, 0.1 * r());
  // Equipo: placas y hebillas que asientan tras el golpe
  if (s.gear) for (let i = 0; i < 3; i++) modal(o, sr, s.roll * 0.6 + r() * s.th * 2.5, [[1450 * jit(r, 0.25), 0.5, 0.012], [2700 * jit(r, 0.25), 0.35, 0.008], [4300 * jit(r, 0.2), 0.2, 0.005]], r, s.gear * (0.4 + r() * 0.6));
  if (size === "mech") { modal(o, sr, 0.004, metal(r, 94, 0.3), r, 0.4); puff(o, sr, r, 0.16, 0.6, "bp", 2300, 0.7, 0.32, 900, 0.03); sweep(o, sr, 0.14, 0.42, 210, 118, 0.1, saw, 0.03, 0.12); }
  return o;
};

const chirp = (o: Float32Array, sr: number, at: number, len: number, a: number, b: number, g: number, mod = 0, mr = 90) => { let q = 0; return sweep(o, sr, at, len, a, b, g, (p) => { q += mr / sr; return Math.sin(TAU * p + mod * Math.sin(TAU * q)); }, 0.006, len * 0.5); };

// ---------------------------------------------------------------- voces: grabaciones (`voz.*` en mezclas.ts), no se calculan
export const FOE_CALL_IDS = ["raso", "raso_ay", "soldado", "soldado_ay", "bruto", "bruto_ay", "coloso", "coloso_ay", "eter", "eter_ay", "fallo", "fallo_ay", "fallo_salto", "dron", "dron_ay", "arana", "arana_ay", "sabueso", "sabueso_ay", "enjambre", "enjambre_ay", "torreta", "torreta_ay", "centinela", "centinela_ay", "rodante", "rodante_ay", "bombardero", "bombardero_ay", "reparador", "reparador_ay", "mech", "mech_ay", "bola_ay", "raso_muere", "soldado_muere", "bruto_muere", "coloso_muere", "eter_muere", "fallo_muere", "casco_corte", "dron_muere", "robot_muere", "patas_muere", "sabueso_muere", "centinela_muere", "mech_muere", "mech_canones", "mech_vapor", "mech_alarma"] as const;
export type FoeCallId = (typeof FOE_CALL_IDS)[number];

// ---------------------------------------------------------------- disparos de energía (los que hoy salen mudos)
export type FoeShotId = "orbe_chico" | "orbe" | "orbe_grande";
const orb = (f0: number, f1: number, len: number, sub: number, air: number): Make => (r, sr) => {
  const o = buf(len + 0.12, sr), k = jit(r, 0.05); puff(o, sr, r, 0, 0.03, "bp", 3300, 0.8, 0.7, 1200, 0.0008); chirp(o, sr, 0, len, f0 * k, f1 * k, 0.8, 1.6, f1 * 0.5);
  sweep(o, sr, 0, len * 0.8, f0 * 0.5 * k, f1 * 0.5 * k, 0.35, saw, 0.002, len * 0.6); if (sub) sweep(o, sr, 0, 0.16 + sub * 0.12, 150, 42, sub, undefined, 0.0015, 0.16); puff(o, sr, r, 0.01, len * 1.2, "bp", 1500, 0.6, air, 500, 0.01);
  return o;
};
export const FOE_SHOTS: Record<FoeShotId, Make> = { orbe_chico: orb(1500, 340, 0.13, 0.25, 0.18), orbe: orb(860, 170, 0.22, 0.6, 0.3), orbe_grande: orb(520, 88, 0.34, 1, 0.45) };

// ---------------------------------------------------------------- motores y carreras, en bucle
export type FoeLoopId = "helices" | "helices_finas" | "helices_graves" | "levita" | "monociclo" | "bola" | "servo" | "turbina" | "galope" | "patas" | "patitas";
/** `cyc` = ciclos de paso que caben en el bucle: quien corre a cuatro o más patas va sincronizado con ellos. */
export interface FoeLoop { sec: number; cyc?: number; make(n: number, sr: number, r: Rng): Float32Array }
const wrapAdd = (o: Float32Array, x: Float32Array, at: number, g: number) => { const i0 = Math.round(at); for (let i = 0; i < x.length; i++) o[(((i0 + i) % o.length) + o.length) % o.length] += x[i] * g; };
/** Tonos con armónicos que caben enteros en el bucle: [Hz, amplitud, armónicos, trémolo Hz, profundidad]. */
function tones(o: Float32Array, sr: number, r: Rng, list: [number, number, number, number?, number?][]) {
  const S = o.length / sr, fit = (f: number) => Math.max(1, Math.round(f * S)) / S;
  for (const [f, a, h, tr = 0, dp = 0] of list) {
    const w = (TAU * fit(f)) / sr, wt = tr ? (TAU * fit(tr)) / sr : 0, p = r() * TAU;
    for (let m = 1; m <= h && f * m < sr * 0.42; m++) { const pm = p * m + r() * 0.6, g = a / Math.pow(m, 1.15); for (let i = 0; i < o.length; i++) o[i] += Math.sin(w * m * i + pm) * g * (wt ? 1 - dp * 0.5 + dp * 0.5 * Math.sin(wt * i + p) : 1); }
  }
  return o;
}
/** Ruido filtrado que cierra el bucle: la cola se cruza con el principio. */
function hiss(o: Float32Array, sr: number, r: Rng, f: number, q: number, g: number, tr = 0, dp = 0) {
  const n = o.length, x = Math.floor(sr * 0.2), a = biq(pink(n + x, r), "bp", f, q, sr), S = n / sr, wt = tr ? (TAU * Math.max(1, Math.round(tr * S))) / S / sr : 0;
  for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1, v = i < x ? a[i] * Math.sqrt(k) + a[n + i] * Math.sqrt(1 - k) : a[i]; o[i] += v * g * (wt ? 1 - dp * 0.5 + dp * 0.5 * Math.sin(wt * i) : 1); }
  return o;
}
/** Palas: aire cortado a su ritmo (ruido que late a la frecuencia de cada rotor, casi afinados) y no una nota. */
const rotors = (f: number, blade: number, air: number): FoeLoop["make"] => (n, sr, r) => { const o = new Float32Array(n); for (const [k, b, g] of [[1, 3.2, 0.8], [1.021, 5.3, 0.7], [0.983, 2.1, 0.8], [1.037, 7.5, 0.4]] as const) hiss(o, sr, r, f * b, 0.6, g, f * k, 1); return hiss(o, sr, r, f * 9, 0.7, air, blade, 0.5); };
/** Garras o patas: toque seco con algo de peso. */
const claw = (f: number, thump: number, d = 0.008): Make => (r, sr) => { const o = buf(0.07, sr); modal(o, sr, 0, [[f * jit(r, 0.12), 0.6, d], [f * 1.63 * jit(r, 0.1), 0.45, d * 0.7], [f * 2.7 * jit(r, 0.1), 0.25, d * 0.45]], r, 0.8); puff(o, sr, r, 0, 0.012, "bp", f * 1.4, 0.8, 0.35, undefined, 0.0005); if (thump) sweep(o, sr, 0, 0.05, 170, 85, thump, undefined, 0.001, 0.045); return o; };
/** Apoyos repartidos por el ciclo: `at` en vueltas [fase, peso]. */
const gallop = (cyc: number, at: [number, number][], f: number, thump: number, wob: number): FoeLoop["make"] => (n, sr, r) => {
  const o = new Float32Array(n), hit = claw(f, thump); for (let c = 0; c < cyc; c++) for (const [p, w] of at) wrapAdd(o, hit(r, sr), ((c + p + (r() - 0.5) * wob) / cyc) * n, w * (0.75 + r() * 0.5)); return o;
};
export const FOE_LOOPS: Record<FoeLoopId, FoeLoop> = {
  helices: { sec: 2.4, make: rotors(212, 11, 1.1) }, helices_finas: { sec: 2.4, make: rotors(318, 14, 0.8) }, helices_graves: { sec: 3, make: rotors(96, 7.5, 1.7) },
  levita: { sec: 3, make: (n, sr, r) => hiss(tones(new Float32Array(n), sr, r, [[73, 0.7, 3, 0.9, 0.3], [74.4, 0.6, 3], [146, 0.4, 2, 1.6, 0.5]]), sr, r, 640, 1.4, 0.5, 1.6, 0.6) },
  monociclo: { sec: 2.4, make: (n, sr, r) => hiss(tones(new Float32Array(n), sr, r, [[59, 0.5, 4, 9, 0.3], [118, 0.3, 2]]), sr, r, 480, 0.8, 1.3, 9, 0.4) },
  // Bola: rueda con un golpe por vuelta
  bola: { sec: 1.6, make: (n, sr, r) => { const o = hiss(hiss(new Float32Array(n), sr, r, 260, 0.6, 1.8, 5, 0.5), sr, r, 1500, 0.8, 0.5, 5, 0.6); for (let c = 0; c < 8; c++) wrapAdd(o, modal(buf(0.09, sr), sr, 0, metal(r, 380, 0.025), r, 0.16 + 0.1 * (c % 2)), (c / 8) * n, 1); return o; } },
  servo: { sec: 2.4, make: (n, sr, r) => hiss(hiss(hiss(tones(new Float32Array(n), sr, r, [[59, 0.25, 2]]), sr, r, 760, 0.7, 0.9, 118, 1), sr, r, 1900, 0.8, 0.5, 236, 1), sr, r, 1700, 0.7, 0.3, 3.3, 0.7) },
  turbina: { sec: 3, make: (n, sr, r) => { const o = hiss(tones(new Float32Array(n), sr, r, [[41, 0.9, 6, 2.7, 0.3], [61.4, 0.5, 4]]), sr, r, 900, 0.7, 0.8, 2.7, 0.4), b = biq(brown(n, r), "lp", 160, 0.7, sr), x = Math.floor(sr * 0.05); for (let i = 0; i < n; i++) o[i] += b[i] * 0.5 * Math.min(1, i / x, (n - i) / x); return o; } },
  // Sabueso: delanteras casi juntas y traseras en contra (mismas fases que su animación); araña: dos tandas de patas por ciclo; enjambre: trípodes
  galope: { sec: 2.5, cyc: 16, make: gallop(16, [[0.194, 0.8], [0.25, 1], [0.694, 0.7], [0.75, 0.9]], 1650, 0.8, 0.012) },
  patas: { sec: 3, cyc: 16, make: gallop(16, [[0.24, 1], [0.27, 0.7], [0.3, 0.5], [0.74, 1], [0.77, 0.7], [0.8, 0.5]], 2300, 0.4, 0.02) },
  patitas: { sec: 3.3, cyc: 16, make: gallop(16, [[0.25, 1], [0.19, 0.7], [0.12, 0.6], [0.75, 1], [0.69, 0.7], [0.62, 0.6]], 3400, 0, 0.03) },
};

// ---------------------------------------------------------------- salida común
export type FoeSoundId = `paso:${StepSize}:${StepFloor}` | `voz:${FoeCallId}` | `tiro:${FoeShotId}` | `bucle:${FoeLoopId}`;
export const FOE_VARIANTS = 3;
/** Nivel de referencia: RMS de los 100 ms más fuertes en los sonidos sueltos y RMS medio en los bucles. */
export const FOE_RMS = 0.1;
export const isLoop = (id: FoeSoundId) => id.startsWith("bucle:");
export const variantsOf = (id: FoeSoundId) => (isLoop(id) ? 1 : FOE_VARIANTS);
export function renderFoe(id: FoeSoundId, variant = 0, sr = FOE_SR): Float32Array {
  const [group, a, b] = id.split(":"), r = mulberry32(hashString(`${id}#${variant}`));
  if (group === "bucle") {
    const l = FOE_LOOPS[a as FoeLoopId], x = l.make(Math.round(l.sec * sr), sr, r); let m = 0, e = 0; for (const v of x) m += v; m /= x.length; for (const v of x) e += (v - m) ** 2;
    const g = Math.min(FOE_RMS / Math.sqrt(e / x.length), 0.9 / Math.max(1e-6, peak(x))); for (let i = 0; i < x.length; i++) x[i] = (x[i] - m) * g; return x;
  }
  const make = group === "paso" ? step(a as StepSize, b as StepFloor) : FOE_SHOTS[a as FoeShotId], x = biq(make(r, sr), "hp", 26, 0.7, sr);
  const g = Math.min(FOE_RMS / Math.max(1e-6, loud100(x, sr)), 0.9 / Math.max(1e-6, peak(x))), n = x.length, f = Math.floor(sr * 0.02);
  for (let i = 0; i < n; i++) x[i] *= g * Math.min(1, i / 12, (n - 1 - i) / f); return x;
}
