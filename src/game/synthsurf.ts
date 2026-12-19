// Audio procedural por superficie (17-12): capa sintetizada de los pasos por suelo y ambiente del SHAFT por corrupción.
// Mismo patrón que surfaces.ts / sounds.ts: SOLO lógica y números (sin Web Audio ni Three.js), para poder medirla en
// tests. Las recetas se «renderizan» a un Float32Array puro; audio.ts (`playRendered`) lo convierte en AudioBuffer y lo
// suena con `playSample`, sin infraestructura nueva.
//
// Los pasos NO sustituyen a las muestras del pack: cada receta lleva la clave `paso_*` que ya suena hoy (`stepKey`) y
// la capa sintetizada se suma por encima con `layerGain` (variación por pie y por suelo, que las 3 muestras por
// superficie no dan). Todo lo que suena aquí está medido (duración y pico); cómo SUENA está «pendiente de oído».
import { mulberry32, hashString, type Rng } from "../weapons/rng";
import { SURFACES, stepKey, type Surface } from "./surfaces";

export const SR = 48000;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------- mini DSP (puro)
type FilterKind = "lowpass" | "bandpass" | "highpass";
/** Biquad RBJ sobre `x` (en sitio). */
function biquad(x: Float32Array, kind: FilterKind, freq: number, q: number, sr = SR): Float32Array {
  const w = (2 * Math.PI * clamp(freq, 10, sr * 0.45)) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * Math.max(0.05, q));
  let b0: number, b1: number, b2: number;
  if (kind === "lowpass") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; }
  else if (kind === "highpass") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; }
  else { b0 = al; b1 = 0; b2 = -al; }
  const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i], yi = (b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = xi; y2 = y1; y1 = yi; x[i] = yi;
  }
  return x;
}
/** Envolvente: subida lineal en `attack` y caída exponencial de constante `decay` (s). */
const env = (t: number, attack: number, decay: number) => (t < 0 ? 0 : t < attack ? t / attack : Math.exp(-(t - attack) / decay));

// ---------------------------------------------------------------- recetas
export interface NoiseLayer { kind: "noise"; filter: FilterKind; freq: number; q: number; gain: number; attack: number; decay: number; delay?: number }
/** Tono con caída de afinación (`drop` = frecuencia final / inicial en `dropTime`) y parciales opcionales (chapa). */
export interface ToneLayer { kind: "tone"; freq: number; drop: number; dropTime: number; gain: number; attack: number; decay: number; delay?: number; partials?: [number, number][] }
export type Layer = NoiseLayer | ToneLayer;
export interface StepRecipe {
  /** Clave de la superficie en la tabla (las de `Surface` + "shaft"). */ id: StepId;
  /** Muestra del pack que ya suena hoy para este suelo (no se sustituye). */ sample: string;
  /** Ganancia de la capa sintetizada relativa al paso de la muestra (0,3 andando en main.ts). */ layerGain: number;
  layers: Layer[];
  /** Largo del búfer (s). */ dur: number;
  /** Banda admitida de duración audible (s): hasta que la señal cae por debajo de −60 dBFS. */ band: [number, number];
  /** Qué tiene que oírse (para la revisión de oído). */ nota: string;
}
export type StepId = Surface | "shaft";
export type Foot = "L" | "R";

/**
 * Tabla de pasos por superficie. Cubre las 9 `Surface` de surfaces.ts (las que el mundo etiqueta hoy —`baldosa` en el
 * suelo del hall, `rejilla` en las pasarelas, `metal` en vigas— y las que deduce `surfaceOf` por material) y la
 * variante del SHAFT (cabina de chapa; su suelo hoy se etiqueta como metal o se deduce).
 */
export const STEP_TABLE: Record<StepId, StepRecipe> = {
  baldosa: {
    id: "baldosa", sample: stepKey("baldosa"), layerGain: 0.5, dur: 0.2, band: [0.06, 0.17], nota: "suelo del hall: tacón seco y corto, algo de brillo",
    layers: [
      { kind: "noise", filter: "bandpass", freq: 2600, q: 1.1, gain: 0.5, attack: 0.001, decay: 0.012 },
      { kind: "tone", freq: 140, drop: 0.7, dropTime: 0.04, gain: 0.3, attack: 0.002, decay: 0.018 },
    ],
  },
  hormigon: {
    id: "hormigon", sample: stepKey("hormigon"), layerGain: 0.5, dur: 0.22, band: [0.07, 0.19], nota: "hormigón: golpe sordo, poco agudo",
    layers: [
      { kind: "noise", filter: "lowpass", freq: 1400, q: 0.7, gain: 0.55, attack: 0.002, decay: 0.016 },
      { kind: "tone", freq: 95, drop: 0.65, dropTime: 0.05, gain: 0.35, attack: 0.003, decay: 0.022 },
    ],
  },
  metal: {
    id: "metal", sample: stepKey("metal"), layerGain: 0.45, dur: 0.45, band: [0.18, 0.4], nota: "chapa: golpe con resonancia metálica que se apaga",
    layers: [
      { kind: "noise", filter: "bandpass", freq: 3200, q: 1.4, gain: 0.4, attack: 0.001, decay: 0.01 },
      { kind: "tone", freq: 110, drop: 0.7, dropTime: 0.04, gain: 0.3, attack: 0.002, decay: 0.02 },
      { kind: "tone", freq: 820, drop: 1, dropTime: 0.1, gain: 0.09, attack: 0.001, decay: 0.05, partials: [[1, 1], [2.76, 0.6], [5.4, 0.35]] },
    ],
  },
  rejilla: {
    id: "rejilla", sample: stepKey("rejilla"), layerGain: 0.45, dur: 0.36, band: [0.1, 0.3], nota: "rejilla: golpe + traqueteo corto de la parrilla",
    layers: [
      { kind: "noise", filter: "bandpass", freq: 2200, q: 1.0, gain: 0.45, attack: 0.001, decay: 0.012 },
      { kind: "noise", filter: "highpass", freq: 3500, q: 0.7, gain: 0.22, attack: 0.001, decay: 0.012, delay: 0.035 },
      { kind: "noise", filter: "highpass", freq: 3800, q: 0.7, gain: 0.14, attack: 0.001, decay: 0.012, delay: 0.07 },
      { kind: "tone", freq: 620, drop: 1, dropTime: 0.1, gain: 0.06, attack: 0.001, decay: 0.03, partials: [[1, 1], [2.3, 0.5]] },
    ],
  },
  arena: {
    id: "arena", sample: stepKey("arena"), layerGain: 0.6, dur: 0.3, band: [0.1, 0.26], nota: "tierra del campo de tiro: crujido grueso y largo, sin golpe agudo",
    layers: [
      { kind: "noise", filter: "bandpass", freq: 900, q: 0.6, gain: 0.5, attack: 0.008, decay: 0.03 },
      { kind: "noise", filter: "highpass", freq: 4000, q: 0.7, gain: 0.12, attack: 0.01, decay: 0.025, delay: 0.01 },
      { kind: "tone", freq: 75, drop: 0.7, dropTime: 0.06, gain: 0.25, attack: 0.004, decay: 0.025 },
    ],
  },
  madera: {
    id: "madera", sample: stepKey("madera"), layerGain: 0.5, dur: 0.28, band: [0.09, 0.22], nota: "madera: golpe hueco con algo de cuerpo",
    layers: [
      { kind: "noise", filter: "bandpass", freq: 1200, q: 1.2, gain: 0.4, attack: 0.002, decay: 0.014 },
      { kind: "tone", freq: 210, drop: 0.85, dropTime: 0.05, gain: 0.3, attack: 0.002, decay: 0.03 },
    ],
  },
  cristal: {
    id: "cristal", sample: stepKey("cristal"), layerGain: 0.4, dur: 0.24, band: [0.06, 0.2], nota: "cristal: tacón brillante con un tintineo breve",
    layers: [
      { kind: "noise", filter: "highpass", freq: 3000, q: 0.8, gain: 0.35, attack: 0.001, decay: 0.01 },
      { kind: "tone", freq: 2400, drop: 1, dropTime: 0.1, gain: 0.05, attack: 0.001, decay: 0.025, partials: [[1, 1], [2.1, 0.4]] },
    ],
  },
  plastico: {
    id: "plastico", sample: stepKey("plastico"), layerGain: 0.45, dur: 0.2, band: [0.05, 0.16], nota: "plástico: golpe apagado y corto",
    layers: [
      { kind: "noise", filter: "bandpass", freq: 1600, q: 0.9, gain: 0.4, attack: 0.002, decay: 0.012 },
      { kind: "tone", freq: 160, drop: 0.8, dropTime: 0.04, gain: 0.22, attack: 0.002, decay: 0.016 },
    ],
  },
  carne: {
    id: "carne", sample: stepKey("carne"), layerGain: 0.4, dur: 0.24, band: [0.07, 0.2], nota: "pisar un cuerpo: blando, grave, sin agudos",
    layers: [
      { kind: "noise", filter: "lowpass", freq: 600, q: 0.7, gain: 0.45, attack: 0.006, decay: 0.022 },
      { kind: "tone", freq: 70, drop: 0.8, dropTime: 0.05, gain: 0.3, attack: 0.005, decay: 0.025 },
    ],
  },
  shaft: {
    id: "shaft", sample: stepKey("metal"), layerGain: 0.5, dur: 0.6, band: [0.22, 0.5], nota: "cabina del SHAFT: chapa más grave y hueca, con cola que vibra",
    layers: [
      { kind: "noise", filter: "bandpass", freq: 2400, q: 1.3, gain: 0.35, attack: 0.001, decay: 0.012 },
      { kind: "tone", freq: 72, drop: 0.75, dropTime: 0.06, gain: 0.35, attack: 0.003, decay: 0.03 },
      { kind: "tone", freq: 430, drop: 0.98, dropTime: 0.3, gain: 0.08, attack: 0.002, decay: 0.07, partials: [[1, 1], [2.76, 0.5], [4.1, 0.3]] },
    ],
  },
};

/** Variación por pie: izquierdo algo más grave y oscuro, derecho algo más agudo (±3 %), más un ±2 % por pisada. */
export const FOOT: Record<Foot, { pitch: number; bright: number; delay: number }> = {
  L: { pitch: 0.97, bright: 0.94, delay: 0.004 },
  R: { pitch: 1.03, bright: 1.06, delay: 0 },
};
/** Aterrizaje (el mismo suelo, más fuerte y grave: main.ts lo hace con la muestra a 0,9 de velocidad). */
export const LANDING = { gain: 1.3, pitch: 0.85, decay: 1.25 };

export interface StepOpts { landing?: boolean; /** Número de pisada (semilla de la variación fina). */ step?: number }

/** Receta de paso para un suelo (y opcionalmente el SHAFT, que manda sobre el material). */
export function stepRecipe(s: Surface, shaft = false): StepRecipe { return shaft ? STEP_TABLE.shaft : STEP_TABLE[s]; }

/** Renderiza la capa sintetizada de un paso (determinista para la misma receta, pie y pisada). */
export function renderStep(r: StepRecipe, foot: Foot, opts: StepOpts = {}, sr = SR): Float32Array {
  const rand: Rng = mulberry32(hashString(`${r.id}|${foot}|${opts.step ?? 0}|${opts.landing ? 1 : 0}`));
  const f = FOOT[foot], jit = 1 + (rand() - 0.5) * 0.04;
  const land = opts.landing ? LANDING : { gain: 1, pitch: 1, decay: 1 };
  const n = Math.ceil(r.dur * sr * (opts.landing ? LANDING.decay : 1)), out = new Float32Array(n);
  for (const L of r.layers) {
    const d0 = (L.delay ?? 0) + f.delay, dec = L.decay * land.decay, g = L.gain * land.gain;
    if (L.kind === "noise") {
      const buf = new Float32Array(n);
      for (let i = 0; i < n; i++) buf[i] = rand() * 2 - 1;
      biquad(buf, L.filter, L.freq * f.bright * jit * (opts.landing ? 0.8 : 1), L.q, sr);
      for (let i = 0; i < n; i++) out[i] += buf[i] * g * env(i / sr - d0, L.attack, dec);
    } else {
      const parts = L.partials ?? [[1, 1]];
      const f0 = L.freq * f.pitch * jit * land.pitch;
      for (const [ratio, pg] of parts) {
        let ph = 0;
        for (let i = 0; i < n; i++) {
          const t = i / sr - d0;
          if (t < 0) continue;
          const fr = f0 * ratio * (1 + (L.drop - 1) * Math.min(1, t / L.dropTime));
          ph += (2 * Math.PI * fr) / sr;
          out[i] += Math.sin(ph) * g * pg * env(t, L.attack, dec * (ratio > 1 ? 1 / Math.sqrt(ratio) : 1));
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- medidas (las usan los tests y la revisión)
export const peakOf = (x: Float32Array) => { let p = 0; for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i])); return p; };
/** Duración audible: último instante por encima de `floor` (−60 dBFS por defecto). */
export function audibleDur(x: Float32Array, floor = 1e-3, sr = SR): number {
  for (let i = x.length - 1; i >= 0; i--) if (Math.abs(x[i]) >= floor) return (i + 1) / sr;
  return 0;
}

// ---------------------------------------------------------------- ambiente del SHAFT por corrupción (0–100 %)
/** Zumbido del pozo: sube de tono, de brillo, de ruido y de desafinación con la corrupción. */
export interface HumParams { freq: number; gain: number; cutoff: number; detuneCents: number; noise: number; wobbleHz: number }
export function shaftHum(corruption: number): HumParams {
  const k = clamp(corruption, 0, 100) / 100;
  return {
    freq: 42 + 30 * k,                 // 42 → 72 Hz
    gain: 0.05 + 0.13 * k ** 1.5,      // casi nada al entrar; presente al final
    cutoff: 150 + 1050 * k * k,        // se abre el filtro: el zumbido se ensucia
    detuneCents: 4 + 26 * k,           // batido entre dos osciladores
    noise: 0.01 + 0.05 * k,
    wobbleHz: 0.08 + 0.7 * k,          // trémolo lento → nervioso
  };
}
/** Latido grave: solo en el aviso (90 % ≤ corrupción < 100 %); se acelera hacia el 99 %. */
export interface BeatParams { bpm: number; freq: number; gain: number; lubDub: number; decay: number }
export const WARN: [number, number] = [90, 100];
export function shaftHeartbeat(corruption: number): BeatParams | null {
  if (!(corruption >= WARN[0] && corruption < WARN[1])) return null;
  const k = (corruption - WARN[0]) / (WARN[1] - WARN[0] - 1); // 90 → 0, 99 → 1
  return { bpm: 60 + 45 * clamp(k, 0, 1), freq: 55 - 8 * clamp(k, 0, 1), gain: 0.4 + 0.2 * clamp(k, 0, 1), lubDub: 0.2, decay: 0.05 };
}
/** Un latido («lub-dub»): dos golpes sinusoidales graves con caída de afinación. */
export function renderBeat(b: BeatParams, sr = SR): Float32Array {
  const n = Math.ceil((b.lubDub + b.decay * 8) * sr), out = new Float32Array(n);
  for (const [at, fr, g] of [[0, b.freq, b.gain], [b.lubDub, b.freq * 0.85, b.gain * 0.7]] as const) {
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr - at;
      if (t < 0) continue;
      ph += (2 * Math.PI * fr * (1 - 0.25 * Math.min(1, t / 0.08))) / sr;
      out[i] += Math.sin(ph) * g * env(t, 0.006, b.decay);
    }
  }
  return out;
}
/** Un tramo del zumbido (para medir pico y comprobar el nivel; el reproductor lo haría en bucle). */
export function renderHum(p: HumParams, seconds = 1, sr = SR, seed = 1): Float32Array {
  const n = Math.ceil(seconds * sr), out = new Float32Array(n), rand = mulberry32(seed);
  const f2 = p.freq * 2 ** (p.detuneCents / 1200);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    a = (a + p.freq / sr) % 1; b = (b + f2 / sr) % 1;
    out[i] = ((a * 2 - 1) + (b * 2 - 1)) * 0.5 + (rand() * 2 - 1) * (p.noise / Math.max(1e-6, p.gain));
  }
  biquad(out, "lowpass", p.cutoff, 0.7, sr);
  for (let i = 0; i < n; i++) out[i] *= p.gain * (0.85 + 0.15 * Math.sin((2 * Math.PI * p.wobbleHz * i) / sr));
  return out;
}

/** Ids de todas las recetas (comprobación de cobertura). */
export const STEP_IDS = [...SURFACES, "shaft"] as const;
