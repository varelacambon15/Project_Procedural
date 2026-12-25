// Síntesis de los efectos (pura, sin Web Audio): explosiones, plasma, rayos, haces, ondas, hielo, cargas y remolinos.
// Todos con la misma receta de pegada: chasquido seco (1–4 ms), grave que cae en picado, cuerpo saturado y cola que se
// apaga. Mismo sistema que ambsynth.ts y foesynth.ts: números a partir de una semilla, medibles en los tests;
// fxsound.ts los convierte en búferes una vez y decide cuándo, dónde y a qué volumen suenan.
import { hashString, mulberry32, type Rng } from "../weapons/rng";
import { add, biq, brown, buf, env, jit, metal, modal, peak, pink, puff, saw, TAU, white } from "./ambsynth";

export const FX_SR = 44100;
type Make = (r: Rng, sr: number) => Float32Array;
const sat = (x: Float32Array, d: number) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * d); return x; };
/** Bombo: seno saturado que cae de `f0` a `f1` en unas centésimas. Es lo que se nota en el pecho. */
function bombo(o: Float32Array, sr: number, at: number, f0: number, f1: number, caida: number, dec: number, g: number, d = 2.4) {
  const i0 = Math.floor(at * sr), n = Math.min(o.length - i0, Math.floor(dec * 6 * sr)); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / sr; ph += (f1 + (f0 - f1) * Math.exp(-t / caida)) / sr; o[i0 + i] += Math.tanh(d * Math.sin(TAU * ph)) * 0.8 * g * Math.min(1, t / 0.0008) * Math.exp(-t / dec); }
}
/** Chasquido inicial: el golpe seco que hace que un sonido «pegue» aunque suene bajo. */
function chasquido(o: Float32Array, sr: number, r: Rng, at: number, g: number, f = 3200) {
  puff(o, sr, r, at, 0.012, "hp", f * 0.6, 0.7, g, f * 0.6, 0.0002); puff(o, sr, r, at + 0.001, 0.05, "bp", f * 0.5, 0.7, g * 0.9, f * 0.18, 0.0004);
}
/** Granos de electricidad: chispazos sueltos de 1–6 ms, densos al principio y cada vez más separados. */
function chispas(o: Float32Array, sr: number, r: Rng, at: number, len: number, dens: number, g: number, f = 4200) {
  for (let t = 0; t < len;) { const k = 1 - t / len; puff(o, sr, r, at + t, 0.003 + r() * 0.012, "bp", f * jit(r, 0.5), 1.2, g * k * (0.35 + r() * 0.65), undefined, 0.0002); t += (0.3 + r() * 1.4) / (dens * (0.25 + 0.75 * k)); }
}
/** Voz de energía: dos dientes de sierra desafinados en FM, filtrados; suena a corriente de alta tensión, no a pitido. */
function energia(sec: number, sr: number, r: Rng, f0: number, f1: number, lp0: number, lp1: number, fm = 0.6) {
  const o = buf(sec, sr), a = 1 + r() * 0.012, m = 37 + r() * 22; let p = 0, q = 0;
  for (let i = 0; i < o.length; i++) { const t = i / sr, f = f0 * Math.pow(f1 / f0, i / o.length) * (1 + fm * 0.12 * Math.sin(TAU * m * t)); p = (p + f / sr) % 1; q = (q + (f * a * 1.5) / sr) % 1; o[i] = saw(p) * 0.6 + saw(q) * 0.4; }
  return biq(o, "lp", lp0, 1.6, sr, lp1);
}
/** Peine que se desplaza: el sonido más su propio eco (de `d0` a `d1` segundos) realimentado. Es el «avión a reacción» de los efectos de cinta. */
function peine(x: Float32Array, sr: number, d0: number, d1: number, fb: number) {
  const N = Math.ceil(Math.max(d0, d1) * sr) + 4, l = new Float32Array(N), o = new Float32Array(x.length); let w = 0;
  for (let i = 0; i < x.length; i++) { const d = d0 * Math.pow(d1 / d0, i / x.length) * sr, p = (w - d + N * 2) % N, a = Math.floor(p), f = p - a, e = l[a] * (1 - f) + l[(a + 1) % N] * f; o[i] = x[i] + e; l[w] = x[i] * 0.6 + e * fb; w = (w + 1) % N; }
  return o;
}
/** Tic de reloj grande: engranaje metálico con caja de madera. `k` baja el tono. */
function tic(o: Float32Array, sr: number, r: Rng, at: number, k: number, g: number) { puff(o, sr, r, at, 0.006, "hp", 3000 * k, 0.8, g * 0.9, undefined, 0.0002); modal(o, sr, at, [[2350 * k, 0.5, 0.018], [3920 * k, 0.32, 0.012], [870 * k, 0.6, 0.03], [310 * k, 0.5, 0.05]], r, g); }
/** Cierra un bucle sin salto: la cola se cruza con el principio. */
function bucle(x: Float32Array, sr: number, cruce = 0.12) { const c = Math.floor(cruce * sr), n = x.length - c, o = x.slice(0, n); for (let i = 0; i < c; i++) { const k = i / c; o[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k); } return o; }

const boom = (grande: boolean): Make => (r, sr) => {
  const o = buf(grande ? 2.6 : 1.35, sr), s = grande ? 1 : 0.62;
  chasquido(o, sr, r, 0, 1.5, 3400); bombo(o, sr, 0.001, grande ? 210 : 260, grande ? 40 : 52, 0.045 * s + 0.012, 0.26 * s, 1.5);
  bombo(o, sr, 0.05, 92, 34, 0.09, 0.42 * s, 0.4, 1.4);
  // Cuerpo: aire que se rompe, con el filtro cerrándose; segunda embestida a las 70 ms (la bola que se abre)
  add(o, env(biq(pink(Math.ceil(1.5 * s * sr), r), "lp", 6200, 0.7, sr, 180), sr, 0.001, 0.17 * s, 0.02), 0, 2.1);
  add(o, env(biq(white(Math.ceil(1.1 * s * sr), r), "bp", 900, 0.6, sr, 160), sr, 0.03, 0.2 * s), 0.045 * sr, 1.1);
  sat(o, 1.9);
  // Cola: retumbo y cascotes
  add(o, env(biq(brown(Math.ceil(2.3 * s * sr), r), "lp", 260, 0.7, sr, 70), sr, 0.16, 0.55 * s), 0.1 * sr, grande ? 0.75 : 0.42);
  for (let i = 0, n = grande ? 16 : 7; i < n; i++) puff(o, sr, r, 0.25 * s + r() * r() * 1.6 * s, 0.03 + r() * 0.05, "bp", 700 + r() * 2600, 1.4, 0.1 * r());
  return o;
};
const plasma = (grande: boolean): Make => (r, sr) => {
  const o = buf(grande ? 2.4 : 1.2, sr), s = grande ? 1 : 0.6;
  chasquido(o, sr, r, 0, 1.4, 4600); bombo(o, sr, 0, grande ? 330 : 420, grande ? 41 : 55, 0.05 * s + 0.01, 0.24 * s, 1.5, 3);
  add(o, env(energia(0.9 * s, sr, r, 420, 46, 7600, 260), sr, 0.001, 0.15 * s, 0.015), 0, 1.0); // (la descarga: cae en picado)
  add(o, env(biq(white(Math.ceil(1.1 * s * sr), r), "bp", 5200, 0.7, sr, 340), sr, 0.001, 0.13 * s), 0, 1.5);
  sat(o, 1.8);
  // Resuello: la energía que se recoge y vuelve a abrirse, chispas y armónicos que quedan flotando
  add(o, env(energia(1.6 * s, sr, r, 62, 41, 900, 120, 1.4), sr, 0.08, 0.42 * s), 0.09 * sr, 0.42);
  chispas(o, sr, r, 0.05, 1.1 * s, 46, 0.5, 5200); modal(o, sr, 0.004, metal(r, 310, 0.34 * s), r, 0.13);
  return o;
};
const FX: Record<string, Make> = {
  boom: boom(false), boomGrande: boom(true), plasma: plasma(false), plasmaGrande: plasma(true),
  /** Rayo cercano: latigazo, arco que zumba y chispas. */
  rayo: (r, sr) => {
    const o = buf(0.75, sr); chasquido(o, sr, r, 0, 1.7, 5200); chasquido(o, sr, r, 0.018 + r() * 0.014, 1.1, 4200); chasquido(o, sr, r, 0.05 + r() * 0.03, 0.7, 3600);
    bombo(o, sr, 0, 380, 58, 0.018, 0.09, 1.05, 3); const z = energia(0.4, sr, r, 118, 92, 6800, 1400, 2.4); for (let i = 0; i < z.length; i++) z[i] *= 0.35 + 0.65 * (Math.sin(TAU * 61 * i / sr + 2 * Math.sin(TAU * 13 * i / sr)) > 0 ? 1 : 0.15);
    add(o, env(z, sr, 0.001, 0.09, 0.03), 0, 0.9); chispas(o, sr, r, 0.01, 0.55, 90, 0.75); return sat(o, 1.5);
  },
  /** Rayo del cielo: el latigazo se parte en varios y detrás viene el trueno. */
  trueno: (r, sr) => {
    const o = buf(2.7, sr); for (let i = 0, t = 0; i < 6; i++, t += 0.008 + r() * 0.045) chasquido(o, sr, r, t, 1.8 * Math.pow(0.8, i), 4600 * jit(r, 0.25));
    bombo(o, sr, 0.004, 240, 42, 0.05, 0.3, 1.5); add(o, env(biq(white(Math.ceil(0.9 * sr), r), "bp", 3800, 0.5, sr, 300), sr, 0.001, 0.12, 0.03), 0, 1.7); sat(o, 1.8);
    const c = biq(brown(Math.ceil(2.5 * sr), r), "lp", 420, 0.7, sr, 80); let k = 0.6; for (let i = 0; i < c.length; i++) { if (i % 2600 === 0) k = 0.35 + r() * 0.65; c[i] *= k; }
    add(o, env(biq(c, "lp", 600, 0.7, sr), sr, 0.1, 0.62), 0.09 * sr, 0.95); chispas(o, sr, r, 0.02, 0.6, 60, 0.45); return o;
  },
  /** Haz: «vwoom» con pegada, columna que ruge y se apaga. */
  haz: (r, sr) => {
    const o = buf(1.5, sr); chasquido(o, sr, r, 0, 1.4, 5200); bombo(o, sr, 0, 300, 38, 0.06, 0.3, 1.3, 3);
    add(o, env(energia(1.3, sr, r, 880, 74, 9000, 380, 1.1), sr, 0.002, 0.24, 0.05), 0, 0.85); add(o, env(energia(1.3, sr, r, 222, 55, 3200, 300), sr, 0.002, 0.3, 0.08), 0, 0.75);
    add(o, env(biq(white(Math.ceil(1.2 * sr), r), "bp", 6400, 0.8, sr, 700), sr, 0.002, 0.2, 0.04), 0, 0.9); return sat(o, 1.6);
  },
  /** Onda por el suelo: golpe hondo y aire que se aleja. */
  onda: (r, sr) => {
    const o = buf(1.9, sr); chasquido(o, sr, r, 0, 1.0, 2000); bombo(o, sr, 0, 170, 38, 0.07, 0.3, 1.6);
    add(o, env(biq(pink(Math.ceil(1.6 * sr), r), "bp", 240, 0.7, sr, 2600), sr, 0.05, 0.3, 0.05), 0.01 * sr, 2.1); sat(o, 1.6);
    add(o, env(biq(brown(Math.ceil(1.7 * sr), r), "lp", 210, 0.7, sr, 60), sr, 0.12, 0.45), 0.09 * sr, 0.75); for (let i = 0; i < 9; i++) puff(o, sr, r, 0.12 + r() * 0.8, 0.04, "bp", 500 + r() * 1700, 1.2, 0.14 * r()); return o;
  },
  /** Hielo: crujido seco, cristales que brotan y polvo helado. */
  hielo: (r, sr) => {
    const o = buf(1.5, sr); chasquido(o, sr, r, 0, 1.3, 5600); bombo(o, sr, 0, 220, 52, 0.03, 0.14, 1.1);
    for (let i = 0; i < 22; i++) { const t = 0.4 * Math.pow(r(), 1.6), f = 1700 * Math.pow(2, r() * 2); modal(o, sr, t, [[f, 0.5, 0.03 + r() * 0.09], [f * 2.76, 0.3, 0.02], [f * 5.4 < 18000 ? f * 5.4 : f, 0.16, 0.012]], r, 0.34 * (1 - t)); puff(o, sr, r, t, 0.012, "hp", 4200, 0.8, 0.5 * (1 - t), undefined, 0.0002); }
    add(o, env(biq(white(Math.ceil(1.3 * sr), r), "hp", 5200, 0.7, sr, 9500), sr, 0.02, 0.26), 0.02 * sr, 0.3); return sat(o, 1.3);
  },
  /** Pulso: burbuja de energía que se hincha. */
  pulso: (r, sr) => {
    const o = buf(0.95, sr); chasquido(o, sr, r, 0, 0.8, 3000); bombo(o, sr, 0, 240, 62, 0.05, 0.2, 1.2, 1.6); add(o, env(energia(0.7, sr, r, 130, 390, 700, 5200, 0.8), sr, 0.05, 0.11, 0.05), 0, 0.42);
    modal(o, sr, 0.002, [[587 * jit(r, 0.01), 0.5, 0.2], [880, 0.35, 0.16], [1175, 0.2, 0.12]], r, 0.35); puff(o, sr, r, 0.01, 0.6, "bp", 900, 0.8, 0.5, 4200, 0.06); return sat(o, 1.3);
  },
  /** Chispazo corto: saltos de cadena y remates eléctricos. */
  chispa: (r, sr) => { const o = buf(0.3, sr); chasquido(o, sr, r, 0, 1.3, 5600); bombo(o, sr, 0, 520, 110, 0.01, 0.035, 0.8); add(o, env(energia(0.2, sr, r, 190, 120, 7200, 1800, 2.6), sr, 0.001, 0.035), 0, 0.7); chispas(o, sr, r, 0.004, 0.22, 120, 0.6, 5600); return sat(o, 1.4); },
  /** Implosión: todo se aspira hacia dentro (acaba en seco, justo antes del estallido). */
  succion: (r, sr) => { const o = buf(0.7, sr), x = biq(pink(o.length, r), "bp", 300, 0.9, sr, 4200), e = energia(0.7, sr, r, 70, 520, 500, 6000); for (let i = 0; i < o.length; i++) { const k = i / o.length; o[i] = (x[i] * 1.6 + e[i] * 0.5) * k * k * k * Math.min(1, (1 - k) / 0.02); } return sat(o, 1.6); },
  /** El tiempo se para: golpe hondo y un «zuuum» que cae en picado pasando por un peine (el mismo sonido sumado a su eco de
   *  milisegundos, cada vez más largo), con el temblor frenándose como una cinta que se detiene, y el tictac que se espacia y se hunde. */
  tiempoPara: (r, sr) => {
    const o = buf(3.1, sr); chasquido(o, sr, r, 0, 1.2, 2600); bombo(o, sr, 0, 190, 27, 0.09, 0.5, 1.5, 2.2); bombo(o, sr, 0.42, 88, 25, 0.12, 0.55, 0.9, 1.6);
    const z = energia(1.9, sr, r, 760, 34, 9000, 240, 0.9), a = energia(1.9, sr, r, 1140, 51, 7000, 200, 0.4), n = biq(white(z.length, r), "bp", 7200, 0.6, sr, 260); let ph = 0;
    for (let i = 0; i < z.length; i++) { const t = i / sr, u = t / 1.9; ph += (15 * Math.pow(1 - u, 1.6) + 1.2) / sr; z[i] = (z[i] * 0.75 + a[i] * 0.45 + n[i] * 1.1) * (0.62 + 0.38 * Math.sin(TAU * ph)) * Math.min(1, t / 0.03) * Math.pow(1 - u, 1.15); }
    add(o, peine(z, sr, 0.0004, 0.0125, 0.72), 0, 1.15); modal(o, sr, 0.003, metal(r, 196, 0.9), r, 0.32); sat(o, 1.5);
    for (const [t, k] of [[0.34, 1], [0.47, 0.96], [0.64, 0.9], [0.88, 0.83], [1.22, 0.75], [1.7, 0.66], [2.36, 0.56]]) tic(o, sr, r, t, k, 0.62 * Math.sqrt(k));
    add(o, env(biq(brown(Math.ceil(2.4 * sr), r), "lp", 130, 0.8, sr, 45), sr, 0.3, 0.9), 0.3 * sr, 0.7); return o;
  },
  /** El tiempo sigue: lo mismo al revés (el tictac se acelera, el peine se cierra subiendo) y el mundo entra de golpe. */
  tiempoSigue: (r, sr) => {
    const o = buf(1.9, sr), L = 0.72; for (const t of [0, 0.2, 0.35, 0.46, 0.54, 0.6, 0.65]) tic(o, sr, r, t, 0.6 + 0.6 * t, 0.5);
    const z = energia(L, sr, r, 44, 820, 260, 9000, 0.9), n = biq(white(z.length, r), "bp", 320, 0.6, sr, 7000); for (let i = 0; i < z.length; i++) z[i] = (z[i] * 0.8 + n[i] * 1.1) * Math.pow(i / z.length, 2.2);
    add(o, peine(z, sr, 0.0125, 0.0004, 0.72), 0, 1.2); chasquido(o, sr, r, L, 1.7, 3800); bombo(o, sr, L, 230, 36, 0.06, 0.32, 1.6); add(o, env(biq(pink(Math.ceil(1.1 * sr), r), "lp", 5200, 0.7, sr, 200), sr, 0.002, 0.24), L * sr, 1.3); return sat(o, 1.5);
  },
  // ---- bucles (duran lo que dure el efecto; el tono sube con la carga)
  carga: (r, sr) => { const o = energia(1.72, sr, r, 74, 74, 1500, 1500, 1.8); add(o, energia(1.72, sr, r, 111, 111, 2600, 2600, 0.7), 0, 0.5); add(o, biq(pink(o.length, r), "bp", 900, 0.7, sr), 0, 0.9); chispas(o, sr, r, 0, 1.7, 9, 0.5); chispas(o, sr, r, 0.6, 1.1, 14, 0.4); return bucle(sat(o, 1.1), sr); },
  zumbido: (r, sr) => { const o = energia(1.32, sr, r, 148, 148, 1900, 1900, 3); for (let i = 0; i < o.length; i++) o[i] *= 0.7 + 0.3 * Math.sin(TAU * 11.67 * i / sr); chispas(o, sr, r, 0, 1.3, 12, 0.45); chispas(o, sr, r, 0.65, 0.65, 12, 0.3); return bucle(o, sr); },
  chorro: (r, sr) => { const o = energia(1.52, sr, r, 104, 104, 4200, 4200, 2); add(o, biq(white(o.length, r), "bp", 3100, 0.5, sr), 0, 1.1); add(o, energia(1.52, sr, r, 52, 52, 700, 700, 1), 0, 1.1); chispas(o, sr, r, 0, 1.5, 22, 0.5); chispas(o, sr, r, 0.7, 0.8, 22, 0.35); return bucle(sat(o, 1.4), sr); },
  vortice: (r, sr) => { const o = biq(brown(Math.ceil(2.12 * sr), r), "lp", 420, 1.1, sr), h = biq(pink(o.length, r), "bp", 760, 2.4, sr); for (let i = 0; i < o.length; i++) { const t = i / sr; o[i] = o[i] * 1.9 * (0.65 + 0.35 * Math.sin(TAU * 3 * t)) + h[i] * 2.4 * (0.5 + 0.5 * Math.sin(TAU * 3 * t + 1.4)); } add(o, energia(2.12, sr, r, 43, 43, 420, 420, 2), 0, 0.8); return bucle(sat(o, 1.2), sr); },
  /** Roce de deslizarse: tela y suela contra el suelo, con granos de arenilla. */
  roce: (r, sr) => { const o = biq(pink(Math.ceil(1.32 * sr), r), "bp", 620, 0.6, sr); add(o, biq(white(o.length, r), "bp", 2600, 0.7, sr), 0, 0.22); add(o, biq(brown(o.length, r), "lp", 190, 0.8, sr), 0, 0.7); for (let i = 0; i < 60; i++) puff(o, sr, r, r() * 1.28, 0.004 + r() * 0.012, "bp", 1500 + r() * 3800, 1.6, 0.3 * r()); return bucle(o, sr); },
  /** Dron de reconocimiento: cuatro rotores pequeños casi afinados y aire cortado. */
  rotores: (r, sr) => { const o = buf(1.52, sr); for (const [f, g] of [[176, 0.5], [178.3, 0.45], [181.1, 0.4], [352, 0.24], [528, 0.12]] as const) { let p = r(); for (let i = 0; i < o.length; i++) { p += f / sr; o[i] += Math.tanh(1.8 * Math.sin(TAU * p)) * g * (0.8 + 0.2 * Math.sin(TAU * 13.2 * i / sr + f)); } } biq(o, "lp", 2600, 0.7, sr); add(o, biq(pink(o.length, r), "bp", 1500, 0.6, sr), 0, 0.9); return bucle(o, sr); },
  /** Coche teledirigido: motor eléctrico que chilla con sus engranajes y rodadura. */
  motorcito: (r, sr) => { const o = buf(1.32, sr); let p = 0, q = 0; for (let i = 0; i < o.length; i++) { p += 224 / sr; q += 672 / sr; o[i] = Math.tanh(2.2 * (2 * (p % 1) - 1)) * 0.5 + Math.sin(TAU * q + 1.4 * Math.sin(TAU * p * 0.5)) * 0.3; } biq(o, "bp", 1250, 0.5, sr); add(o, biq(pink(o.length, r), "bp", 420, 0.7, sr), 0, 1.1); for (let i = 0; i < 40; i++) puff(o, sr, r, r() * 1.28, 0.004 + r() * 0.008, "bp", 900 + r() * 2200, 1.4, 0.22 * r()); return bucle(o, sr); },
  /** Cañón rotatorio del Coloso: disparo corto y gordo, con el casquillo detrás. */
  canon: (r, sr) => { const o = buf(0.34, sr); chasquido(o, sr, r, 0, 1.9, 3600 * jit(r, 0.12)); bombo(o, sr, 0, 210 * jit(r, 0.08), 52, 0.02, 0.06, 1.7, 3.4); puff(o, sr, r, 0.001, 0.15, "bp", 1500, 0.6, 1.5, 320, 0.0004); modal(o, sr, 0.05 + r() * 0.03, metal(r, 1900, 0.05), r, 0.1); return sat(o, 2); },
  /** Placa que encaja: golpe de acero, cierre y un soplo de aire a presión. */
  placa: (r, sr) => { const o = buf(0.75, sr); chasquido(o, sr, r, 0, 1.2, 2600); bombo(o, sr, 0, 150, 62, 0.02, 0.07, 1); modal(o, sr, 0, metal(r, 300 * jit(r, 0.2), 0.07, 1.2), r, 0.5); const t = 0.05 + r() * 0.03; chasquido(o, sr, r, t, 0.8, 3800); modal(o, sr, t, metal(r, 720 * jit(r, 0.2), 0.035), r, 0.3); puff(o, sr, r, 0.1, 0.5, "hp", 4200, 0.7, 0.35, 2600, 0.02); return sat(o, 1.6); },
  /** Pisada del Coloso: toneladas sobre el suelo y el servo que la acompaña. */
  pisada: (r, sr) => { const o = buf(0.8, sr); chasquido(o, sr, r, 0, 0.8, 1500); bombo(o, sr, 0, 105, 31, 0.04, 0.17, 1.8, 2.8); puff(o, sr, r, 0, 0.3, "lp", 700, 0.7, 1.1, 160, 0.001); modal(o, sr, 0.004, metal(r, 170 * jit(r, 0.15), 0.16), r, 0.32); return sat(o, 1.7); },
  /** Disco cortante: hoja de energía girando (dos sierras casi afinadas), dientes que baten y metal que canta. */
  sierra: (r, sr) => {
    const o = energia(1.4, sr, r, 236, 236, 5200, 5200, 2.2), b = energia(1.4, sr, r, 59, 59, 700, 700, 0.6), n = biq(white(o.length, r), "bp", 5200, 1.1, sr); let p = 0, q = 0;
    for (let i = 0; i < o.length; i++) { const t = i / sr; p += 1180 / sr; q += 2363 / sr; const d = 0.55 + 0.45 * Math.abs(Math.sin(Math.PI * 23.3 * t)); o[i] = o[i] * 0.55 * d + b[i] * 0.7 + n[i] * 0.4 * d * d + (Math.sin(TAU * p + 1.6 * Math.sin(TAU * 23.3 * t)) * 0.16 + Math.sin(TAU * q) * 0.07) * d; }
    return bucle(sat(o, 1.5), sr);
  },
  /** Giro de la torreta: servo corto. */
  servo: (r, sr) => { const o = buf(1.12, sr); for (const [f, am, g] of [[700, 78, 1], [1650, 156, 0.7], [3100, 156, 0.3]] as const) { const x = biq(pink(o.length, r), "bp", f, 0.7, sr); for (let i = 0; i < x.length; i++) o[i] += x[i] * g * (0.5 + 0.5 * Math.sin((TAU * am * i) / sr)); } for (let i = 0; i < 26; i++) puff(o, sr, r, i * 0.043, 0.005, "bp", 2400 + r() * 1500, 1, 0.35); return bucle(o, sr); },
  fuego: (r, sr) => { const o = biq(brown(Math.ceil(2.12 * sr), r), "lp", 520, 0.7, sr); for (let i = 0; i < o.length; i++) o[i] *= 1.6; add(o, biq(pink(o.length, r), "bp", 1100, 0.5, sr), 0, 0.8); for (let i = 0; i < 46; i++) puff(o, sr, r, r() * 2, 0.004 + r() * 0.02, "bp", 1200 + r() * 3600, 1, 0.5 * r() * r(), undefined, 0.0003); return bucle(o, sr); },
};
export type FxSoundId = "boom" | "boomGrande" | "plasma" | "plasmaGrande" | "rayo" | "trueno" | "haz" | "onda" | "hielo" | "pulso" | "chispa" | "succion" | "tiempoPara" | "tiempoSigue" | "carga" | "zumbido" | "chorro" | "vortice" | "fuego" | "roce" | "rotores" | "motorcito" | "servo" | "sierra" | "canon" | "placa" | "pisada";
export const FX_BUCLES = ["carga", "zumbido", "chorro", "vortice", "fuego", "roce", "rotores", "motorcito", "servo", "sierra"] as const;
export type FxBucle = (typeof FX_BUCLES)[number];
export const FX_IDS = Object.keys(FX) as FxSoundId[];
/** Variantes: las que se repiten mucho, tres; así no suena dos veces igual seguidas. */
export const variantes = (id: FxSoundId) => ((FX_BUCLES as readonly string[]).includes(id) ? 1 : id === "succion" || id.startsWith("tiempo") ? 1 : ["boom", "plasma", "rayo", "chispa", "canon", "placa"].includes(id) ? 3 : 2);
export function renderFx(id: FxSoundId, v = 0, sr = FX_SR): Float32Array {
  const loop = (FX_BUCLES as readonly string[]).includes(id), x = FX[id](mulberry32(hashString(`fx:${id}:${v}`)), sr);
  // Pegada: los primeros 50 ms van por delante de todo lo demás; la saturación del final los redondea
  if (!loop && id !== "succion" && !id.startsWith("tiempo")) { const p = peak(x); for (let i = 0; i < x.length; i++) x[i] = Math.tanh((x[i] / p) * (0.95 + 1.15 * Math.exp(-i / (sr * 0.045)))); }
  let m = 0; for (const s of x) m += s; m /= x.length; const k = (loop ? 0.6 : 0.95) / Math.max(1e-6, peak(x)); // (sin componente continua y con el pico fijo: el volumen lo decide fxsound.ts)
  for (let i = 0; i < x.length; i++) x[i] = (x[i] - m) * k * (loop ? 1 : Math.min(1, (x.length - i) / (sr * 0.03)));
  return x;
}
