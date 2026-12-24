// Síntesis de los enemigos (pura, sin Web Audio): pisadas por peso y suelo, motores en bucle, voces SIN palabras y
// disparos de energía. Mismo sistema que el ambiente (ambsynth.ts): arrays de números a partir de una semilla, medibles
// en los tests; foesound.ts los convierte en búferes una sola vez y foedefs.ts decide quién usa qué y a qué volumen.
import { mulberry32, hashString, type Rng } from "../weapons/rng";
import { add, biq, brown, buf, env, jit, loud100, metal, modal, peak, pink, puff, saw, sweep, TAU, white } from "./ambsynth";

/** Frecuencia de cálculo: 16 kHz de banda bastan y ocupa un tercio menos que a 48. */
export const FOE_SR = 32000;
type Make = (r: Rng, sr: number) => Float32Array;
const square = (p: number) => (p < 0.5 ? 1 : -1), soft = (x: Float32Array, d: number) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * d); return x; };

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

// ---------------------------------------------------------------- voces (sílabas sueltas: nada que se entienda)
interface Throat { /** Tono: principio, cima y final (Hz). */ f: [number, number, number]; dur: number; /** Formantes al empezar y al acabar. */ a: [number, number, number]; b: [number, number, number]; /** Aspereza (subarmónico) y aire, 0..1. */ rough: number; air: number; att?: number; at?: number; g?: number }
/** Garganta: pulsos glotales con temblor y formantes que se mueven. Sin consonantes ni secuencia de vocales: es un quejido. */
function throat(o: Float32Array, sr: number, r: Rng, t: Throat) {
  const n = Math.floor(t.dur * sr), src = new Float32Array(n), up = 0.22; let ph = 0, sub = 0, j = 0, jT = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n, f0 = k < up ? t.f[0] + (t.f[1] - t.f[0]) * Math.sin((k / up) * Math.PI / 2) : t.f[1] + (t.f[2] - t.f[1]) * Math.pow((k - up) / (1 - up), 0.8);
    if (i % 160 === 0) jT = (r() - 0.5) * (0.03 + 0.05 * t.rough); j += 0.02 * (jT - j);
    const f = f0 * (1 + j); ph += f / sr; sub += (f * 0.5) / sr; if (ph >= 1) ph -= 1; if (sub >= 1) sub -= 1;
    // (pulso glotal: abre despacio y cierra de golpe; el cierre es lo que excita los formantes)
    const op = 0.58, g = ph < op ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / op * 1.0) : ph < op + 0.09 ? 1 - (ph - op) / 0.09 : 0;
    src[i] = (g - 0.36) * (1 - t.rough * 0.55 * (sub < 0.5 ? 1 : 0)) + (r() * 2 - 1) * t.air * (0.12 + 0.35 * g);
  }
  const mix = new Float32Array(n), G = [1, 0.72, 0.34];
  for (let q = 0; q < 3; q++) { const x = biq(src.slice(), "bp", t.a[q], [5, 8, 10][q], sr, t.b[q]); for (let i = 0; i < n; i++) mix[i] += x[i] * G[q]; }
  const lo = biq(src.slice(), "lp", t.a[0] * 0.8, 0.7, sr); for (let i = 0; i < n; i++) mix[i] += lo[i] * 0.3;
  const at = t.att ?? 0.018, rel = t.dur * 0.42;
  for (let i = 0; i < n; i++) { const s = i / sr; mix[i] *= Math.min(1, s / at) * Math.pow(Math.min(1, (t.dur - s) / rel), 1.4); }
  return add(o, mix, (t.at ?? 0) * sr, t.g ?? 1);
}
/** Altavoz del casco: banda estrecha, algo de saturación y el chasquido de abrir y cerrar. */
function helmet(o: Float32Array, sr: number, r: Rng, end: number, drive = 2.2) {
  biq(biq(o, "hp", 330, 0.8, sr), "lp", 3300, 0.9, sr); let p = Math.max(1e-6, peak(o)); for (let i = 0; i < o.length; i++) o[i] /= p; soft(o, drive); biq(o, "bp", 1250, 0.45, sr);
  p = Math.max(1e-6, peak(o)); puff(o, sr, r, 0, 0.012, "bp", 2600, 1.2, 0.16 * p, undefined, 0.0006); return puff(o, sr, r, end, 0.03, "bp", 2100, 0.8, 0.14 * p, undefined, 0.001);
}
const UH: [number, number, number] = [560, 1080, 2450], AH: [number, number, number] = [760, 1250, 2650], EH: [number, number, number] = [600, 1720, 2600], OH: [number, number, number] = [460, 830, 2300];
const lower = (v: [number, number, number], k: number): [number, number, number] => [v[0] * k, v[1] * k, v[2] * k];
/** Familia de voz humana: soldado (con casco), pequeño, bruto y coloso. `k` = largo de la garganta (menos = más grande). */
const man = (pitch: number, k: number, rough: number, cased: boolean, hurt: boolean): Make => (r, sr) => {
  const o = buf(hurt ? 0.5 : 0.62, sr), p = pitch * jit(r, 0.07), d = (hurt ? 0.24 : 0.3) * jit(r, 0.12) * (k < 0.9 ? 1.3 : 1);
  if (hurt) throat(o, sr, r, { f: [p * 1.5, p * 1.7, p * 0.92], dur: d, a: lower(r() < 0.5 ? AH : EH, k), b: lower(UH, k), rough: rough + 0.2, air: 0.5, att: 0.006 });
  else { throat(o, sr, r, { f: [p * 1.02, p * 1.42, p * 1.18], dur: d, a: lower(OH, k), b: lower(r() < 0.5 ? EH : AH, k), rough, air: 0.22 }); }
  return cased ? helmet(o, sr, r, d + 0.02) : o;
};
/** Último aliento: grito que se rompe y cae, aire que se va y, con casco, la radio que se corta con su chasquido. */
const dying = (pitch: number, k: number, rough: number, cased: boolean): Make => (r, sr) => {
  const o = buf(cased ? 1.05 : 1.25, sr), p = pitch * jit(r, 0.09), m = r(), big = k < 0.9 ? 1.3 : 1, d = (m < 0.35 ? 0.3 : 0.46 + r() * 0.16) * big; // (uno de cada tres es corto: le corta la voz el golpe)
  throat(o, sr, r, { f: [p * 1.35, p * (m < 0.35 ? 1.95 : 1.7), p * 0.62], dur: d, a: lower(r() < 0.6 ? AH : EH, k), b: lower(m < 0.5 ? OH : UH, k), rough: rough + 0.3, air: 0.45, att: 0.005 });
  throat(o, sr, r, { f: [p * 0.7, p * 0.78, p * 0.5], dur: 0.26 * big, a: lower(UH, k), b: lower(OH, k * 0.92), rough: 0.95, air: 1, att: 0.04, at: d + 0.03, g: 0.4 }); // (estertor)
  if (!cased) return o; helmet(o, sr, r, d + 0.3, 2.6); return cutRadio(o, sr, r, d + 0.31);
};
/** Radio que pierde a quien hablaba: siseo cerrado que se apaga y pitido plano de constantes. */
function cutRadio(o: Float32Array, sr: number, r: Rng, at: number) {
  const p = Math.max(1e-6, peak(o)); puff(o, sr, r, at, 0.16, "bp", 2500, 0.7, 0.42 * p, 1700, 0.004); modal(o, sr, at, [[1900, 0.4, 0.004], [3100, 0.3, 0.003]], r, 0.5 * p);
  return sweep(o, sr, at + 0.05, 0.24, 1010, 996, 0.1 * p, (q) => Math.sin(TAU * q) + 0.3 * Math.sin(TAU * 3 * q), 0.006, 0.05);
}
/** Robot que se apaga: chasquido, tono que se hunde, chispazos sueltos y chapa que cae. */
const shutdown = (f: number, len: number, junk: number): Make => (r, sr) => {
  const o = buf(len, sr), k = jit(r, 0.06); puff(o, sr, r, 0, 0.03, "bp", 2600, 0.7, 0.9, 900, 0.0006); modal(o, sr, 0, metal(r, f * 0.8, 0.09), r, 0.45);
  let q = 0; sweep(o, sr, 0.02, len * 0.72, f * 2.4 * k, f * 0.22 * k, 0.55, (p) => { q += (17 + 40 * r()) / sr; return Math.tanh(1.6 * (saw(p) + 0.5 * Math.sin(TAU * 2.01 * p))) * (0.72 + 0.28 * Math.sin(TAU * q)); }, 0.004, len * 0.3); biq(o, "lp", 3600, 0.8, sr, 700);
  for (let t = 0.03; t < len * 0.8; t += 0.03 + r() * 0.13) puff(o, sr, r, t, 0.004 + r() * 0.012, "bp", 2500 + r() * 3500, 1.2, 0.55 * (0.4 + r() * 0.6) * Math.exp(-t * 2.2), undefined, 0.0005);
  for (let i = 0; i < junk; i++) modal(o, sr, len * (0.42 + r() * 0.4), metal(r, f * (0.7 + r() * 0.9), 0.05), r, 0.3 * (0.4 + r() * 0.6)); return o;
};
const chirp = (o: Float32Array, sr: number, at: number, len: number, a: number, b: number, g: number, mod = 0, mr = 90) => { let q = 0; return sweep(o, sr, at, len, a, b, g, (p) => { q += mr / sr; return Math.sin(TAU * p + mod * Math.sin(TAU * q)); }, 0.006, len * 0.5); };

export type FoeCallId =
  | "raso" | "raso_ay" | "soldado" | "soldado_ay" | "bruto" | "bruto_ay" | "coloso" | "coloso_ay" | "eter" | "eter_ay" | "fallo" | "fallo_ay" | "fallo_salto"
  | "dron" | "dron_ay" | "arana" | "arana_ay" | "sabueso" | "sabueso_ay" | "enjambre" | "enjambre_ay" | "torreta" | "torreta_ay" | "centinela" | "centinela_ay"
  | "rodante" | "rodante_ay" | "bombardero" | "bombardero_ay" | "reparador" | "reparador_ay" | "mech" | "mech_ay" | "bola_ay"
  | "raso_muere" | "soldado_muere" | "bruto_muere" | "coloso_muere" | "eter_muere" | "fallo_muere" | "casco_corte" | "dron_muere" | "robot_muere" | "patas_muere" | "sabueso_muere" | "centinela_muere" | "mech_muere"
  | "mech_canones" | "mech_vapor" | "mech_alarma";
/** Chispazo y chapa: daño de cualquier robot, con el tono de su tamaño. */
const spark = (f: number, len = 0.32): Make => (r, sr) => {
  const o = buf(len, sr); modal(o, sr, 0, metal(r, f, 0.06), r, 0.3); let t = 0; while (t < len * 0.6) { puff(o, sr, r, t, 0.005 + r() * 0.01, "bp", 2400 + r() * 3600, 1.2, 0.5 * (0.4 + r() * 0.6) * Math.exp(-t * 9), undefined, 0.0005); t += r() * 0.035 + 0.006; }
  return chirp(o, sr, 0.01, len * 0.7, f * 5.2, f * 2, 0.35, 2.5, f * 0.8);
};
export const FOE_CALLS: Record<FoeCallId, Make> = {
  raso: man(158, 1.06, 0.12, true, false), raso_ay: man(168, 1.06, 0.15, true, true),
  soldado: man(118, 1, 0.2, true, false), soldado_ay: man(128, 1, 0.25, true, true),
  bruto: man(82, 0.85, 0.5, false, false), bruto_ay: man(88, 0.85, 0.55, false, true),
  // Coloso: dos gargantas a la vez y pecho grave
  coloso: (r, sr) => { const o = buf(1.35, sr), p = 52 * jit(r, 0.06); throat(o, sr, r, { f: [p, p * 1.5, p * 0.95], dur: 1.15, a: lower(OH, 0.72), b: lower(AH, 0.74), rough: 0.85, air: 0.5, att: 0.05 }); throat(o, sr, r, { f: [p * 1.52, p * 2.2, p * 1.4], dur: 1, a: lower(UH, 0.8), b: lower(OH, 0.75), rough: 0.7, air: 0.35, att: 0.06, at: 0.03, g: 0.55 }); return sweep(o, sr, 0, 0.8, 58, 36, 0.12, undefined, 0.05, 0.5); },
  coloso_ay: (r, sr) => { const o = buf(0.75, sr), p = 60 * jit(r, 0.06); throat(o, sr, r, { f: [p * 1.5, p * 1.7, p * 0.9], dur: 0.55, a: lower(AH, 0.76), b: lower(UH, 0.72), rough: 0.9, air: 0.5, att: 0.01 }); return o; },
  // Lanzador: coro de aire y cristal
  eter: (r, sr) => { const o = buf(0.95, sr), p = 196 * jit(r, 0.03); for (const [k, g] of [[1, 0.4], [1.498, 0.3], [2.24, 0.18]] as const) sweep(o, sr, 0, 0.85, p * k, p * k * 1.12, g, undefined, 0.16, 0.45); add(o, env(biq(pink(Math.floor(sr * 0.8), r), "bp", 900, 2.2, sr, 2100), sr, 0.18, 0.2, 0.15), 0, 0.9); return o; },
  eter_ay: (r, sr) => { const o = buf(0.5, sr), p = 392 * jit(r, 0.05); modal(o, sr, 0, [[p * 2, 0.5, 0.09], [p * 3.01, 0.4, 0.06], [p * 5.4, 0.25, 0.03]], r, 0.5); return sweep(o, sr, 0, 0.4, p * 1.4, p * 0.6, 0.4, undefined, 0.006, 0.28); },
  // Fallo de código: la voz del soldado troceada y reducida de resolución
  fallo: (r, sr) => glitch(man(130, 1, 0.2, false, false)(r, sr), sr, r, 0.55), fallo_ay: (r, sr) => glitch(man(150, 1, 0.3, false, true)(r, sr), sr, r, 0.4),
  fallo_salto: (r, sr) => { const o = buf(0.42, sr), n = Math.floor(0.24 * sr), x = biq(white(n, r), "bp", 700, 0.9, sr, 4200); for (let i = 0; i < n; i++) x[i] *= Math.pow(i / n, 2.2); add(o, x, 0, 1.3); chirp(o, sr, 0.24, 0.1, 2600, 300, 0.5, 3, 210); return glitch(o, sr, r, 0.42); },
  dron: (r, sr) => { const o = buf(0.42, sr), k = jit(r, 0.05); chirp(o, sr, 0, 0.11, 920 * k, 1380 * k, 0.5, 1.2, 70); return chirp(o, sr, 0.14, 0.2, 1230 * k, 1900 * k, 0.55, 1.2, 90); }, dron_ay: spark(420, 0.28),
  arana: (r, sr) => { const o = buf(0.55, sr); for (let i = 0, t = 0; i < 9; i++) { modal(o, sr, t, [[2250 * jit(r, 0.08) * (1 - i * 0.03), 0.6, 0.01], [3700 * jit(r, 0.08), 0.4, 0.006]], r, 0.7); t += 0.026 + i * 0.004; } add(o, env(biq(white(Math.floor(sr * 0.42), r), "bp", 3200, 1.1, sr, 1900), sr, 0.05, 0.12), 0.05 * sr, 0.5); return o; }, arana_ay: spark(560, 0.26),
  // Sabueso: gruñido de garganta metálica
  sabueso: (r, sr) => { const o = buf(0.7, sr), p = 74 * jit(r, 0.08); throat(o, sr, r, { f: [p, p * 1.7, p * 1.05], dur: 0.5, a: [420, 1150, 2500], b: [820, 1500, 2900], rough: 1, air: 0.6, att: 0.02 }); soft(o, 4); return modal(o, sr, 0.42, [[1900, 0.5, 0.03], [3150, 0.35, 0.02]], r, 0.35); },
  sabueso_ay: (r, sr) => { const o = buf(0.42, sr); throat(o, sr, r, { f: [230, 330, 150], dur: 0.24, a: [700, 1700, 3000], b: [520, 1300, 2700], rough: 0.6, air: 0.3, att: 0.006 }); soft(o, 4); return modal(o, sr, 0, metal(r, 300, 0.05), r, 0.2); },
  enjambre: (r, sr) => { const o = buf(0.22, sr), k = jit(r, 0.1); chirp(o, sr, 0, 0.07, 2300 * k, 3000 * k, 0.5, 1.5, 120); return chirp(o, sr, 0.085, 0.08, 2600 * k, 3400 * k, 0.5, 1.5, 140); }, enjambre_ay: spark(820, 0.16),
  torreta: (r, sr) => { const o = buf(0.62, sr); sweep(o, sr, 0, 0.34, 170, 420, 0.3, saw, 0.02, 0.05); biq(o, "lp", 1500, 0.8, sr); modal(o, sr, 0.34, metal(r, 240, 0.07), r, 0.4); for (const t of [0.4, 0.5]) sweep(o, sr, t, 0.06, 620, 620, 0.3, square, 0.003, 0.02); return o; }, torreta_ay: spark(250, 0.32),
  centinela: (r, sr) => { const o = buf(0.95, sr); for (const [f, g] of [[110, 0.5], [164.8, 0.4], [220, 0.28], [329.6, 0.14]] as const) sweep(o, sr, 0, 0.9, f * jit(r, 0.004), f * 1.02, g, (p) => Math.sin(TAU * p) + 0.35 * Math.sin(TAU * 2 * p), 0.12, 0.4); return o; }, centinela_ay: spark(190, 0.4),
  rodante: (r, sr) => { const o = buf(0.55, sr); sweep(o, sr, 0, 0.42, 130, 360, 0.5, saw, 0.02, 0.12); sweep(o, sr, 0, 0.42, 131.5, 366, 0.4, saw, 0.02, 0.12); biq(o, "lp", 1700, 1.1, sr); return modal(o, sr, 0.4, metal(r, 330, 0.05), r, 0.3); }, rodante_ay: spark(330, 0.3),
  bombardero: (r, sr) => { const o = buf(0.7, sr); const k = jit(r, 0.03); for (const t of [0, 0.27]) { sweep(o, sr, t, 0.21, 196 * k, 185 * k, 0.5, saw, 0.012, 0.06); sweep(o, sr, t, 0.21, 233 * k, 220 * k, 0.4, saw, 0.012, 0.06); } return biq(o, "lp", 1300, 0.9, sr); }, bombardero_ay: spark(210, 0.36),
  reparador: (r, sr) => { const o = buf(0.45, sr); [784, 988, 1319].forEach((f, i) => chirp(o, sr, i * 0.09, 0.12, f, f * 1.02, 0.4, 0.5, 30)); return puff(o, sr, r, 0, 0.02, "bp", 2800, 1, 0.1); }, reparador_ay: spark(520, 0.26),
  // Mech: sirena de barco y turbina que arranca
  mech: (r, sr) => { const o = buf(1.5, sr); for (const [f, g] of [[55, 0.6], [82.6, 0.45], [110.6, 0.4], [165, 0.25]] as const) sweep(o, sr, 0, 1.25, f, f * 0.985, g, saw, 0.09, 0.45); biq(o, "lp", 950, 0.8, sr); add(o, env(biq(white(Math.floor(sr * 1.2), r), "bp", 500, 0.9, sr, 1600), sr, 0.4, 0.3, 0.2), 0, 0.35); return o; }, mech_ay: spark(120, 0.55),
  bola_ay: spark(470, 0.24),
  // ----- muertes -----
  raso_muere: dying(172, 1.06, 0.15, true), soldado_muere: dying(130, 1, 0.22, true), bruto_muere: dying(88, 0.85, 0.5, false),
  coloso_muere: (r, sr) => { const o = buf(1.55, sr), p = 62 * jit(r, 0.06); throat(o, sr, r, { f: [p * 1.7, p * 2.3, p * 0.6], dur: 1.2, a: lower(AH, 0.74), b: lower(OH, 0.66), rough: 0.9, air: 0.6, att: 0.02 }); throat(o, sr, r, { f: [p * 1.1, p * 1.5, p * 0.5], dur: 1.3, a: lower(EH, 0.7), b: lower(UH, 0.62), rough: 1, air: 0.7, att: 0.03, g: 0.7 }); return soft(o, 2.4); },
  eter_muere: (r, sr) => { const o = buf(1.3, sr), p = 587 * jit(r, 0.03); for (let i = 0; i < 9; i++) modal(o, sr, i * i * 0.011 + r() * 0.02, [[p * (1 + r() * 3), 0.5, 0.05 + r() * 0.1], [p * (2.5 + r() * 4), 0.3, 0.04]], r, 0.5 * (1 - i * 0.07)); for (const k of [1, 1.498, 2.02]) sweep(o, sr, 0, 1.15, p * 0.8 * k, p * 0.16 * k, 0.24, undefined, 0.01, 0.6); return puff(o, sr, r, 0.1, 0.9, "bp", 2400, 0.8, 0.3, 500, 0.12); },
  fallo_muere: (r, sr) => { const o = glitch(dying(140, 1, 0.3, false)(r, sr), sr, r, 1.1); return chirp(o, sr, 0.2, 0.7, 1900 * jit(r, 0.1), 60, 0.3, 4, 130); },
  /** Tiro a la cabeza: no hay grito, solo el casco y la radio que se corta. */
  casco_corte: (r, sr) => { const o = buf(0.55, sr); modal(o, sr, 0, metal(r, 620, 0.03), r, 0.5); puff(o, sr, r, 0, 0.03, "bp", 1500, 0.8, 0.9, 600, 0.0008); return cutRadio(o, sr, r, 0.07); },
  dron_muere: shutdown(420, 0.85, 1), robot_muere: shutdown(210, 1.1, 3), patas_muere: shutdown(620, 0.6, 2), centinela_muere: shutdown(120, 1.4, 3),
  sabueso_muere: (r, sr) => { const o = buf(1.05, sr); throat(o, sr, r, { f: [280, 390, 88], dur: 0.5, a: [760, 1750, 3000], b: [430, 1050, 2500], rough: 0.8, air: 0.4, att: 0.005 }); soft(o, 4); return add(o, shutdown(250, 0.8, 2)(r, sr), 0.18 * sr, 0.5); },
  // Mech: revienta por dentro, la turbina se va a pique y la chapa se queja
  mech_muere: (r, sr) => {
    const o = buf(1.56, sr); thump(o, sr, 210, 32, 0.16, 1.5); puff(o, sr, r, 0, 0.35, "bp", 700, 0.5, 1, 180, 0.001); for (const [f, g] of [[340, 0.4], [343.5, 0.35], [170, 0.45]] as const) sweep(o, sr, 0.03, 1.4, f, f * 0.1, g, saw, 0.02, 0.5); biq(o, "lp", 2600, 0.8, sr, 420);
    modal(o, sr, 0.01, metal(r, 74, 0.34), r, 0.6); sweep(o, sr, 0.5, 0.6, 330 * jit(r, 0.1), 205, 0.16, (p) => Math.sin(TAU * p + 3 * Math.sin(TAU * p * 0.51)), 0.2, 0.25); for (let i = 0; i < 5; i++) { const t = 0.35 + r() * 0.95; modal(o, sr, t, metal(r, 120 + r() * 240, 0.08), r, 0.35); puff(o, sr, r, t, 0.01, "bp", 3400, 1, 0.4, undefined, 0.0005); } return o;
  },
  // ----- amenazas del mech -----
  /** Cañones que cogen vueltas: engranajes, silbido que sube y el tope que encaja. */
  mech_canones: (r, sr) => {
    const o = buf(1.05, sr), k = jit(r, 0.03); let q = 0; sweep(o, sr, 0, 0.95, 62 * k, 430 * k, 0.5, (p) => { q += (9 + 50 * Math.min(1, p / 180)) / sr; return Math.tanh(2 * saw(p)) * (0.6 + 0.4 * square(q % 1)); }, 0.05, 0.12); sweep(o, sr, 0, 0.95, 240 * k, 1720 * k, 0.2, undefined, 0.1, 0.1); biq(o, "lp", 900, 0.9, sr, 4200);
    modal(o, sr, 0.0, metal(r, 190, 0.05), r, 0.45); for (let t = 0.03, d = 0.085; t < 0.9; t += d, d = Math.max(0.02, d * 0.88)) modal(o, sr, t, [[1300 * jit(r, 0.05), 0.5, 0.006], [2650, 0.3, 0.004]], r, 0.32); return modal(o, sr, 0.93, metal(r, 150, 0.03), r, 0.6);
  },
  /** Purga de calor tras la ráfaga: válvula, chorro de vapor y metal que se contrae. */
  mech_vapor: (r, sr) => { const o = buf(1.4, sr); modal(o, sr, 0, metal(r, 260, 0.05), r, 0.5); puff(o, sr, r, 0.02, 1.2, "bp", 3600, 0.6, 1, 1500, 0.03); puff(o, sr, r, 0.02, 0.9, "bp", 900, 0.8, 0.5, 380, 0.05); for (let i = 0; i < 6; i++) modal(o, sr, 0.25 + r() * 1, [[2100 * jit(r, 0.2), 0.5, 0.01], [4700 * jit(r, 0.2), 0.3, 0.006]], r, 0.22); return o; },
  /** Daño crítico: bocina de dos tonos que baja, rota. */
  mech_alarma: (r, sr) => { const o = buf(1.3, sr); for (const t of [0, 0.42, 0.84]) for (const [f, g] of [[311, 0.5], [313.8, 0.4], [155.5, 0.4]] as const) sweep(o, sr, t, 0.36, f * 1.26, f, g, (p) => Math.tanh(2.4 * saw(p)), 0.008, 0.05); biq(o, "bp", 900, 0.5, sr); return puff(o, sr, r, 0.3 + r() * 0.6, 0.03, "bp", 3000, 0.8, 0.2 * peak(o), undefined, 0.001); },
};
/** Trocea en saltos de 20-60 ms (repite, invierte o calla) y baja la resolución: 0,3 ms por muestra y 5 bits. */
function glitch(x: Float32Array, sr: number, r: Rng, secs: number): Float32Array {
  const o = buf(secs, sr), hold = Math.max(1, Math.round(sr / 5200)), pk = Math.max(1e-6, peak(x)); let i = 0, from = 0;
  while (i < o.length) {
    const n = Math.min(o.length - i, Math.floor((0.02 + r() * 0.045) * sr)), m = r(); if (m < 0.45) from = Math.min(i, Math.max(0, x.length - n - 1)); // (si no, repite el trozo de antes)
    for (let k = 0; k < n; k++) { const s = m > 0.88 ? 0 : x[from + (m > 0.72 ? n - 1 - k : k)] ?? 0, e = Math.min(1, k / 40, (n - k) / 40); o[i + k] = s * e; }
    i += n;
  }
  for (let k = 0; k < o.length; k++) { const a = o[k - (k % hold)] / pk; o[k] = (Math.round(a * 16) / 16) * 0.8; }
  return biq(o, "lp", 5200, 0.7, sr);
}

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
const rotors = (f: number, blade: number, air: number): FoeLoop["make"] => (n, sr, r) => hiss(tones(new Float32Array(n), sr, r, [[f, 0.4, 7, blade, 0.35], [f * 1.021, 0.36, 7, blade * 1.13, 0.35], [f * 0.983, 0.36, 6, blade * 0.9, 0.35], [f * 1.037, 0.3, 5]]), sr, r, f * 9, 0.7, air, blade, 0.5);
/** Garras o patas: toque seco con algo de peso. */
const claw = (f: number, thump: number, d = 0.008): Make => (r, sr) => { const o = buf(0.07, sr); modal(o, sr, 0, [[f * jit(r, 0.12), 0.6, d], [f * 1.63 * jit(r, 0.1), 0.45, d * 0.7], [f * 2.7 * jit(r, 0.1), 0.25, d * 0.45]], r, 0.8); puff(o, sr, r, 0, 0.012, "bp", f * 1.4, 0.8, 0.35, undefined, 0.0005); if (thump) sweep(o, sr, 0, 0.05, 170, 85, thump, undefined, 0.001, 0.045); return o; };
/** Apoyos repartidos por el ciclo: `at` en vueltas [fase, peso]. */
const gallop = (cyc: number, at: [number, number][], f: number, thump: number, wob: number): FoeLoop["make"] => (n, sr, r) => {
  const o = new Float32Array(n), hit = claw(f, thump); for (let c = 0; c < cyc; c++) for (const [p, w] of at) wrapAdd(o, hit(r, sr), ((c + p + (r() - 0.5) * wob) / cyc) * n, w * (0.75 + r() * 0.5)); return o;
};
export const FOE_LOOPS: Record<FoeLoopId, FoeLoop> = {
  helices: { sec: 2.4, make: rotors(212, 11, 1.1) }, helices_finas: { sec: 2.4, make: rotors(318, 14, 0.8) }, helices_graves: { sec: 3, make: rotors(96, 7.5, 1.7) },
  levita: { sec: 3, make: (n, sr, r) => hiss(tones(new Float32Array(n), sr, r, [[73, 0.7, 3, 0.9, 0.3], [74.4, 0.6, 3], [146, 0.4, 2, 1.6, 0.5], [523, 0.08, 2, 6, 0.8]]), sr, r, 640, 1.4, 0.5, 1.6, 0.6) },
  monociclo: { sec: 2.4, make: (n, sr, r) => hiss(tones(new Float32Array(n), sr, r, [[118, 0.5, 6, 9, 0.3], [236.5, 0.22, 3], [905, 0.09, 2, 18, 0.6]]), sr, r, 480, 0.8, 1.3, 9, 0.4) },
  // Bola: rueda con un golpe por vuelta
  bola: { sec: 1.6, make: (n, sr, r) => { const o = hiss(hiss(new Float32Array(n), sr, r, 260, 0.6, 1.8, 5, 0.5), sr, r, 1500, 0.8, 0.5, 5, 0.6); for (let c = 0; c < 8; c++) wrapAdd(o, modal(buf(0.09, sr), sr, 0, metal(r, 380, 0.025), r, 0.16 + 0.1 * (c % 2)), (c / 8) * n, 1); return o; } },
  servo: { sec: 2.4, make: (n, sr, r) => hiss(tones(new Float32Array(n), sr, r, [[236, 0.3, 4, 3.3, 0.6], [472, 0.12, 2, 1.7, 0.9], [59, 0.3, 2]]), sr, r, 1700, 1.2, 0.25, 3.3, 0.7) },
  turbina: { sec: 3, make: (n, sr, r) => { const o = hiss(tones(new Float32Array(n), sr, r, [[41, 0.9, 6, 2.7, 0.3], [61.4, 0.5, 4], [690, 0.07, 2, 5, 0.5]]), sr, r, 900, 0.7, 0.8, 2.7, 0.4), b = biq(brown(n, r), "lp", 160, 0.7, sr), x = Math.floor(sr * 0.05); for (let i = 0; i < n; i++) o[i] += b[i] * 0.5 * Math.min(1, i / x, (n - i) / x); return o; } },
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
  const make = group === "paso" ? step(a as StepSize, b as StepFloor) : group === "voz" ? FOE_CALLS[a as FoeCallId] : FOE_SHOTS[a as FoeShotId], x = biq(make(r, sr), "hp", 26, 0.7, sr);
  const g = Math.min(FOE_RMS / Math.max(1e-6, loud100(x, sr)), 0.9 / Math.max(1e-6, peak(x))), n = x.length, f = Math.floor(sr * 0.02);
  for (let i = 0; i < n; i++) x[i] *= g * Math.min(1, i / 12, (n - 1 - i) / f); return x;
}
