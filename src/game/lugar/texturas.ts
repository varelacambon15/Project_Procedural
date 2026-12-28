// Láminas de los niveles a mano: paneles con juntas, encofrado, losetas, placas de techo, rejilla y frentes de armario, con su
// relieve (normales) sacado de un dibujo de alturas. Neutras de color: el tono lo pone cada paño. Se dibujan una vez y se comparten.
import * as THREE from "three";
import { share } from "../dispose";
import { settings } from "../settings";

export type LaminaId = "panel" | "zocalo" | "hormigon" | "azulejo" | "tecnico" | "chapa" | "terrazo" | "losetas" | "epoxi" | "vinilo" | "placas" | "losa" | "rejilla" | "rack" | "rackTras" | "cartuchos" | "listones" | "yeso" | "moqueta" | "pizarra" | "vidriera" | "lomos" | "gavetas" | "carpetas";
/** Metros que cubre cada lámina: [ancho, alto]. */
export const METROS: Record<LaminaId, readonly [number, number]> = { panel: [4.8, 2.4], zocalo: [4.8, 1.2], hormigon: [4.8, 2.4], azulejo: [1.2, 1.2], tecnico: [4.8, 2.4], chapa: [2.4, 2.4], terrazo: [2.4, 2.4], losetas: [2.4, 2.4], epoxi: [4.8, 4.8], vinilo: [2.4, 2.4], placas: [2.4, 2.4], losa: [4.8, 4.8], rejilla: [1, 1], rack: [2.4, 2.4], rackTras: [2.4, 2.4], cartuchos: [2.4, 2.4], listones: [2.4, 2.4], yeso: [4.8, 2.4], moqueta: [2.4, 2.4], pizarra: [3.6, 3.6], vidriera: [3.6, 3.6], lomos: [2.4, 2.4], gavetas: [2.4, 2.4], carpetas: [2.4, 2.4] };
export interface Lam { map: THREE.Texture; normal: THREE.Texture | null; emi?: THREE.Texture; rough: number; metal: number; relieve: number }

type G = CanvasRenderingContext2D;
const semilla = (n: number) => { let a = n | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const lienzo = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const gris = (v: number, a = 1) => `rgba(${Math.round(v)},${Math.round(v)},${Math.round(v)},${a})`;

/** Ruido suave que se repite en los bordes (rejilla `n`×`m` interpolada, tres octavas). */
function ruido(w: number, h: number, n: number, r: () => number): Float32Array {
  const out = new Float32Array(w * h);
  for (let o = 0, am = 0.5; o < 3; o++, am *= 0.55, n *= 2) { const g = new Float32Array(n * n).map(() => r() * 2 - 1); for (let y = 0; y < h; y++) { const v = (y / h) * n, j = Math.floor(v), fv = v - j, sv = fv * fv * (3 - 2 * fv); for (let x = 0; x < w; x++) { const u = (x / w) * n, i = Math.floor(u), fu = u - i, su = fu * fu * (3 - 2 * fu), a = g[(j % n) * n + (i % n)], b = g[(j % n) * n + ((i + 1) % n)], c = g[((j + 1) % n) * n + (i % n)], d = g[((j + 1) % n) * n + ((i + 1) % n)]; out[y * w + x] += am * (a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv); } } }
  return out;
}
/** Dibuja color y alturas a la vez: todo lo que hunde o levanta algo se nota en los dos. */
class Pincel {
  readonly c: HTMLCanvasElement; readonly a: HTMLCanvasElement; readonly g: G; readonly h: G; readonly k: number;
  constructor(readonly w: number, readonly al: number, mx: number, my: number, base: number) { this.c = lienzo(w, al); this.a = lienzo(w, al); this.g = this.c.getContext("2d", { willReadFrequently: true })!; this.h = this.a.getContext("2d", { willReadFrequently: true })!; this.k = w / mx; void my; this.g.fillStyle = gris(base); this.g.fillRect(0, 0, w, al); this.h.fillStyle = gris(128); this.h.fillRect(0, 0, w, al); }
  /** Rectángulo en metros (y desde arriba): color (o null), altura (o null). */
  r(x: number, y: number, w: number, h: number, col: string | null, alt: number | null = null) { const k = this.k, X = x * k, Y = y * k, W = Math.max(1, w * k), H = Math.max(1, h * k); if (col) { this.g.fillStyle = col; this.g.fillRect(X, Y, W, H); } if (alt !== null) { this.h.fillStyle = gris(alt); this.h.fillRect(X, Y, W, H); } }
  /** Junta hundida con sombra a un lado y canto claro al otro. */
  jv(x: number, y0: number, y1: number, w = 0.012, f = 1) { this.r(x - w / 2, y0, w, y1 - y0, gris(12, 0.85 * f), 40); this.r(x + w / 2, y0, 0.006, y1 - y0, gris(255, 0.2 * f)); this.r(x - w / 2 - 0.008, y0, 0.008, y1 - y0, gris(0, 0.18 * f)); }
  jh(y: number, x0: number, x1: number, w = 0.012, f = 1) { this.r(x0, y - w / 2, x1 - x0, w, gris(12, 0.85 * f), 40); this.r(x0, y + w / 2, x1 - x0, 0.006, gris(255, 0.24 * f)); this.r(x0, y - w / 2 - 0.008, x1 - x0, 0.008, gris(0, 0.2 * f)); }
  tornillo(x: number, y: number, r = 0.011) { const k = this.k; for (const [g, v, m] of [[this.g, gris(30, 0.8), 1.5], [this.g, gris(205), 1], [this.h, gris(175), 1]] as [G, string, number][]) { g.fillStyle = v; g.beginPath(); g.arc(x * k, y * k, Math.max(0.9, r * k * m), 0, 7); g.fill(); } }
  rejilla(x: number, y: number, w: number, h: number, paso = 0.045) { this.r(x - 0.03, y - 0.03, w + 0.06, h + 0.06, gris(120), 150); this.r(x, y, w, h, gris(16), 20); for (let v = y + 0.008; v < y + h - 0.01; v += paso) { this.r(x, v, w, paso * 0.5, gris(105), 120); this.r(x, v, w, 0.006, gris(190, 0.6)); } for (const [a, b] of [[x - 0.018, y - 0.018], [x + w + 0.018, y - 0.018], [x - 0.018, y + h + 0.018], [x + w + 0.018, y + h + 0.018]]) this.tornillo(a, b, 0.008); }
  /** Chorreón: mancha que cae desde un punto. */
  chorro(x: number, y: number, l: number, w: number, a: number, r: () => number) { const k = this.k, g = this.g; for (let i = 0; i < 5; i++) { const X = (x + (r() - 0.5) * w) * k, L = l * (0.4 + r() * 0.6) * k, q = g.createLinearGradient(0, y * k, 0, y * k + L); q.addColorStop(0, `rgba(22,17,12,${a})`); q.addColorStop(1, "rgba(22,17,12,0)"); g.fillStyle = q; g.fillRect(X, y * k, Math.max(1, (0.01 + r() * 0.03) * k), L); } }
  mancha(x: number, y: number, rad: number, a: number, col = "18,15,12") { const k = this.k; for (const [ox, oy] of [[0, 0], [this.w, 0], [-this.w, 0], [0, this.al], [0, -this.al]]) { const g = this.g, X = x * k + ox, Y = y * k + oy, q = g.createRadialGradient(X, Y, 0, X, Y, rad * k); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.6, `rgba(${col},${a * 0.5})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(X - rad * k, Y - rad * k, rad * 2 * k, rad * 2 * k); } }
  roce(r: () => number, n: number, mx: number, my: number, claro = 235, a = 0.16) { const g = this.g, k = this.k; for (let i = 0; i < n; i++) { g.strokeStyle = gris(r() < 0.6 ? claro : 20, a * (0.4 + r() * 0.6)); g.lineWidth = 0.6 + r() * 1.2; const x = r() * mx * k, y = r() * my * k, t = (r() - 0.5) * 0.7, l = (0.03 + r() * 0.22) * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); } }
  /** Grano y nubes sobre todo lo dibujado. */
  grano(r: () => number, fino: number, nube: number, n = 5) { const im = this.g.getImageData(0, 0, this.w, this.al), d = im.data, q = ruido(this.w, this.al, n, r); for (let i = 0; i < q.length; i++) { const f = 1 + q[i] * nube, g = (r() - 0.5) * fino; for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.max(0, Math.min(255, d[i * 4 + c] * f + g)); } this.g.putImageData(im, 0, 0); }
  granoAlto(r: () => number, am: number, n = 24) { const im = this.h.getImageData(0, 0, this.w, this.al), d = im.data, q = ruido(this.w, this.al, n, r); for (let i = 0; i < q.length; i++) { const v = Math.max(0, Math.min(255, d[i * 4] + q[i] * am + (r() - 0.5) * am * 0.4)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; } this.h.putImageData(im, 0, 0); }
}
const pon = (c: HTMLCanvasElement, srgb: boolean) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
/** Mapa de normales desde las alturas (con el dibujo repetido en los bordes). */
function normales(a: HTMLCanvasElement, k: number): THREE.Texture {
  const w = a.width, h = a.height, s = a.getContext("2d")!.getImageData(0, 0, w, h).data, c = lienzo(w, h), g = c.getContext("2d")!, im = g.createImageData(w, h), d = im.data, H = (x: number, y: number) => s[(((y + h) % h) * w + ((x + w) % w)) * 4];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 255), i = (y * w + x) * 4; d[i] = 127.5 + (dx / l) * 127.5; d[i + 1] = 127.5 + (dy / l) * 127.5; d[i + 2] = 127.5 + (255 / l) * 127.5; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return pon(c, false);
}

const DIBUJO: Record<LaminaId, (S: number) => { p: Pincel; rough: number; metal: number; relieve: number; fuerza?: number; emi?: HTMLCanvasElement }> = {
  // Panel de pared: cuatro chapas de 1,2 m, cada una con lo suyo (lisa, partida, registro atornillado, rejilla)
  panel(S) {
    const p = new Pincel(4 * S, 2 * S, 4.8, 2.4, 188), r = semilla(11);
    for (let i = 0; i < 4; i++) { p.r(i * 1.2, 0, 1.2, 2.4, gris([190, 181, 194, 186][i])); }
    for (let i = 0; i < 4; i++) { const x = i * 1.2; p.jv(x, 0, 2.4, 0.016); for (const y of [0.09, 1.2, 2.31]) for (const o of [0.055, 1.145]) p.tornillo(x + o, y); }
    p.jh(0.004, 0, 4.8, 0.016); p.jh(1.62, 1.2, 2.4); p.jh(0.55, 3.6, 4.8);
    p.r(2.62, 0.62, 0.72, 0.92, gris(176), 150); p.jv(2.62, 0.62, 1.54, 0.01); p.jv(3.34, 0.62, 1.54, 0.01); p.jh(0.62, 2.62, 3.34, 0.01); p.jh(1.54, 2.62, 3.34, 0.01); for (const x of [2.67, 3.29]) for (const y of [0.67, 1.08, 1.49]) p.tornillo(x, y); p.r(3.2, 1.02, 0.05, 0.14, gris(70), 90); p.r(2.72, 0.72, 0.2, 0.1, gris(228)); p.r(2.735, 0.74, 0.12, 0.012, gris(60)); p.r(2.735, 0.765, 0.16, 0.012, gris(60));
    p.rejilla(3.9, 0.14, 0.6, 0.26); p.r(1.32, 1.72, 0.34, 0.1, gris(214)); p.r(1.34, 1.74, 0.2, 0.02, gris(80)); p.r(1.34, 1.775, 0.28, 0.02, gris(80));
    for (let i = 0; i < 9; i++) p.chorro(r() * 4.8, [0.02, 1.62, 1.54, 0.55][i % 4], 0.5 + r() * 0.7, 0.2, 0.1, r);
    for (let i = 0; i < 12; i++) p.mancha(r() * 4.8, 1.7 + r() * 0.7, 0.2 + r() * 0.4, 0.09); p.roce(r, 60, 4.8, 2.4); p.grano(r, 9, 0.09); p.granoAlto(r, 5); return { p, rough: 0.62, metal: 0.12, relieve: 1, fuerza: 2.2 };
  },
  // Parte baja: chapa de choque con nervios y golpes
  zocalo(S) {
    const p = new Pincel(4 * S, S, 4.8, 1.2, 150), r = semilla(23);
    for (let i = 0; i < 4; i++) { const x = i * 1.2; p.jv(x, 0, 1.2, 0.016); for (const o of [0.06, 1.14]) for (const y of [0.08, 0.6, 1.12]) p.tornillo(x + o, y, 0.013); if (i % 2) for (let k = 0; k < 5; k++) { p.r(x + 0.16, 0.24 + k * 0.15, 0.88, 0.05, gris(138), 170); p.r(x + 0.16, 0.24 + k * 0.15, 0.88, 0.007, gris(215, 0.5)); p.r(x + 0.16, 0.29 + k * 0.15, 0.88, 0.01, gris(20, 0.4)); } }
    for (let i = 0; i < 26; i++) p.mancha(r() * 4.8, 0.7 + r() * 0.5, 0.1 + r() * 0.25, 0.16); p.roce(r, 220, 4.8, 1.2, 230, 0.26); p.grano(r, 10, 0.12); p.granoAlto(r, 6); return { p, rough: 0.5, metal: 0.35, relieve: 1, fuerza: 2.2 };
  },
  // Muro encofrado: tablas, agujeros de los tirantes, coqueras y agua
  hormigon(S) {
    const p = new Pincel(4 * S, 2 * S, 4.8, 2.4, 158), r = semilla(37);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) p.r(i * 1.2, j * 1.2, 1.2, 1.2, gris(150 + r() * 18)); for (let i = 0; i < 24; i++) p.r(0, i * 0.1, 4.8, 0.004, gris(90, 0.12 + r() * 0.12), 118);
    for (let i = 0; i < 4; i++) p.jv(i * 1.2, 0, 2.4, 0.01, 0.8); for (const y of [0.004, 1.2]) p.jh(y, 0, 4.8, 0.01, 0.8);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) for (const [a, b] of [[0.3, 0.3], [0.9, 0.3], [0.3, 0.9], [0.9, 0.9]]) { p.tornillo(i * 1.2 + a, j * 1.2 + b, 0.02); p.r(i * 1.2 + a - 0.012, j * 1.2 + b - 0.012, 0.024, 0.024, gris(35), 30); }
    for (let i = 0; i < 260; i++) { const s = 0.004 + r() * 0.012; p.r(r() * 4.8, r() * 2.4, s, s, gris(70, 0.55), 70); } for (let i = 0; i < 14; i++) p.chorro(r() * 4.8, r() < 0.6 ? 0 : 1.2, 0.6 + r() * 1.3, 0.3, 0.13, r); for (let i = 0; i < 16; i++) p.mancha(r() * 4.8, r() * 2.4, 0.25 + r() * 0.5, 0.1); for (let i = 0; i < 6; i++) p.mancha(r() * 4.8, r() * 2.4, 0.2 + r() * 0.4, 0.08, "230,226,215");
    p.grano(r, 16, 0.16); p.granoAlto(r, 16, 32); return { p, rough: 0.9, metal: 0, relieve: 1, fuerza: 1.8 };
  },
  azulejo(S) {
    const p = new Pincel(S * 2, S * 2, 1.2, 1.2, 92), r = semilla(41); for (let j = 0; j < 12; j++) for (let i = 0; i < 6; i++) { const o = j % 2 ? 0.1 : 0, v = 205 + r() * 26; for (const x of [i * 0.2 + o, i * 0.2 + o - 1.2]) { p.r(x + 0.003, j * 0.1 + 0.003, 0.194, 0.094, gris(v), 160); p.r(x + 0.003, j * 0.1 + 0.003, 0.194, 0.004, gris(255, 0.5)); } }
    for (let i = 0; i < 8; i++) p.mancha(r() * 1.2, r() * 1.2, 0.1 + r() * 0.3, 0.07, "70,62,40"); p.grano(r, 5, 0.05); return { p, rough: 0.28, metal: 0, relieve: 0.8, fuerza: 2 };
  },
  // Pared técnica: chapa oscura perforada, canaletas y regletas de conexión
  tecnico(S) {
    const p = new Pincel(4 * S, 2 * S, 4.8, 2.4, 116), r = semilla(53);
    for (let i = 0; i < 8; i++) { p.r(i * 0.6, 0, 0.6, 2.4, gris(108 + r() * 18)); p.jv(i * 0.6, 0, 2.4, 0.012); } p.jh(0.004, 0, 4.8); p.jh(0.8, 0, 4.8); p.jh(1.9, 0, 4.8);
    for (const i of [1, 4, 6]) for (let y = 0.88; y < 1.84; y += 0.035) for (let x = 0.06; x < 0.55; x += 0.035) p.r(i * 0.6 + x, y, 0.017, 0.017, gris(12), 40);
    for (const i of [2, 7]) { p.r(i * 0.6 + 0.07, 0.95, 0.46, 0.8, gris(70), 90); for (let k = 0; k < 5; k++) { p.r(i * 0.6 + 0.1, 1.0 + k * 0.15, 0.4, 0.1, gris(134), 150); for (let q = 0; q < 8; q++) p.r(i * 0.6 + 0.12 + q * 0.046, 1.03 + k * 0.15, 0.03, 0.04, gris(18), 40); p.r(i * 0.6 + 0.12, 1.08 + k * 0.15, 0.3, 0.008, gris(210)); } } for (let i = 0; i < 8; i++) for (const y of [0.05, 0.75, 0.85, 1.85, 1.95, 2.35]) p.tornillo(i * 0.6 + 0.04, y, 0.009); p.rejilla(1.86, 0.2, 0.48, 0.44, 0.04);
    p.roce(r, 90, 4.8, 2.4, 220, 0.2); p.grano(r, 9, 0.1); p.granoAlto(r, 4); return { p, rough: 0.5, metal: 0.4, relieve: 1, fuerza: 2.2 };
  },
  chapa(S) {
    const p = new Pincel(2 * S, 2 * S, 2.4, 2.4, 150), r = semilla(61); for (let i = 0; i < 12; i++) { const x = i * 0.2; p.r(x, 0, 0.1, 2.4, gris(160), 190); p.r(x + 0.1, 0, 0.1, 2.4, gris(112), 70); p.r(x, 0, 0.012, 2.4, gris(215, 0.6)); p.r(x + 0.1, 0, 0.014, 2.4, gris(15, 0.6)); } p.jh(0.004, 0, 2.4, 0.02); for (let i = 0; i < 12; i++) p.tornillo(i * 0.2 + 0.05, 0.06, 0.012);
    for (let i = 0; i < 10; i++) p.chorro(r() * 2.4, 0.05, 0.5 + r() * 1.4, 0.1, 0.18, r); p.roce(r, 50, 2.4, 2.4); p.grano(r, 10, 0.14); return { p, rough: 0.55, metal: 0.4, relieve: 1, fuerza: 1.5 };
  },
  // Oficinas: listones de madera sobre fondo negro, yeso pintado con sus parches
  listones(S) {
    const p = new Pincel(3 * S, 3 * S, 2.4, 2.4, 20), r = semilla(151);
    for (let i = 0; i < 24; i++) { const x = i * 0.1, v = 176 + (r() - 0.5) * 46; p.r(x, 0, 0.1, 2.4, gris(14), 20); p.r(x + 0.012, 0, 0.07, 2.4, gris(v), 190); p.r(x + 0.012, 0, 0.006, 2.4, gris(255, 0.28)); p.r(x + 0.076, 0, 0.006, 2.4, gris(0, 0.4)); for (let k = 0; k < 12; k++) p.r(x + 0.014 + r() * 0.06, r() * 2.4, 0.003, 0.2 + r() * 1.1, gris(r() < 0.6 ? 70 : 225, 0.16)); if (i % 4 === 1) p.r(x + 0.012, r() * 2.3, 0.07, 0.005, gris(12), 40); }
    for (const y of [0.3, 1.5]) for (let i = 0; i < 24; i += 3) p.tornillo(i * 0.1 + 0.047, y, 0.007); for (let i = 0; i < 9; i++) p.mancha(r() * 2.4, r() * 2.4, 0.1 + r() * 0.35, 0.16); p.roce(r, 40, 2.4, 2.4, 230, 0.16); p.grano(r, 8, 0.12); return { p, rough: 0.62, metal: 0, relieve: 1, fuerza: 2 };
  },
  yeso(S) {
    const p = new Pincel(3 * S, 1.5 * S, 4.8, 2.4, 206), r = semilla(157);
    for (const x of [0, 2.4]) p.jv(x, 0, 2.4, 0.005, 0.3); for (let i = 0; i < 5; i++) { const x = r() * 4.6, y = r() * 2.2; p.r(x, y, 0.1 + r() * 0.4, 0.06 + r() * 0.22, gris(219, 0.5)); } for (const x of [0.7, 3.4]) { p.r(x, 2.02, 0.09, 0.09, gris(232), 170); p.r(x + 0.02, 2.045, 0.018, 0.012, gris(30)); p.r(x + 0.05, 2.045, 0.018, 0.012, gris(30)); }
    for (let i = 0; i < 9; i++) p.mancha(r() * 4.8, r() * 2.4, 0.2 + r() * 0.6, 0.09, "70,60,44"); for (let i = 0; i < 4; i++) p.chorro(r() * 4.8, 0, 0.5 + r() * 1.2, 0.3, 0.12, r); p.roce(r, 40, 4.8, 2.4, 90, 0.1); p.grano(r, 6, 0.06); p.granoAlto(r, 7, 48); return { p, rough: 0.88, metal: 0, relieve: 0.8, fuerza: 1.1 };
  },
  // Suelos
  moqueta(S) {
    const p = new Pincel(2 * S, 2 * S, 2.4, 2.4, 128), r = semilla(163), k = p.k;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = 150 + (r() - 0.5) * 26, giro = (i + j) % 2; p.r(i * 0.6, j * 0.6, 0.6, 0.6, gris(v), 128); for (let q = 0; q < 30; q++) { const o = q * 0.02, c = gris(r() < 0.5 ? v - 34 : v + 26, 0.55); if (giro) p.r(i * 0.6, j * 0.6 + o, 0.6, 0.009, c, 128 + (r() - 0.5) * 50); else p.r(i * 0.6 + o, j * 0.6, 0.009, 0.6, c, 128 + (r() - 0.5) * 50); } if ((i * 5 + j * 3) % 7 === 2) p.r(i * 0.6, j * 0.6 + 0.2, 0.6, 0.1, gris(218, 0.5)); }
    const g = p.g; for (let i = 0; i < 9000; i++) { g.fillStyle = gris(r() < 0.5 ? 40 : 235, 0.1); g.fillRect(r() * 2.4 * k, r() * 2.4 * k, 1.5, 1.5); } for (let i = 0; i < 4; i++) { p.r(i * 0.6, 0, 0.004, 2.4, gris(20, 0.7), 80); p.r(0, i * 0.6, 2.4, 0.004, gris(20, 0.7), 80); }
    for (let i = 0; i < 10; i++) p.mancha(r() * 2.4, r() * 2.4, 0.1 + r() * 0.4, 0.2); p.grano(r, 12, 0.12); return { p, rough: 0.98, metal: 0, relieve: 0.8, fuerza: 1.2 };
  },
  pizarra(S) {
    const p = new Pincel(3 * S, 3 * S, 3.6, 3.6, 120), r = semilla(167);
    for (let j = 0; j < 6; j++) for (let i = -1; i < 3; i++) { const x = i * 1.2 + (j % 2) * 0.6, y = j * 0.6, v = 112 + r() * 44; p.r(x + 0.008, y + 0.008, 1.184, 0.584, gris(v), 150 + r() * 14); p.r(x + 0.008, y + 0.008, 1.184, 0.006, gris(235, 0.35)); for (let q = 0; q < 9; q++) p.r(x + r() * 1.1, y + r() * 0.55, 0.1 + r() * 0.5, 0.004, gris(r() < 0.5 ? 60 : 190, 0.18)); }
    for (let i = 0; i < 26; i++) p.mancha(r() * 3.6, r() * 3.6, 0.15 + r() * 0.5, 0.14, r() < 0.4 ? "44,58,30" : "18,15,12"); p.roce(r, 60, 3.6, 3.6, 220, 0.14); p.grano(r, 12, 0.14); p.granoAlto(r, 12, 36); return { p, rough: 0.62, metal: 0, relieve: 1, fuerza: 1.6 };
  },
  // Lucernario: perfiles de acero y vidrio sucio con hojas secas encima
  vidriera(S) {
    const p = new Pincel(3 * S, 3 * S, 3.6, 3.6, 70), r = semilla(173);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { p.r(i * 1.2, j * 1.2, 1.2, 1.2, gris(150 + r() * 40), 110); p.mancha(i * 1.2 + 0.2 + r() * 0.8, j * 1.2 + 0.2 + r() * 0.8, 0.5, 0.3, "30,40,36"); for (let q = 0; q < 14; q++) p.r(i * 1.2 + 0.08 + r() * 1.04, j * 1.2 + 0.08 + r() * 1.04, 0.02 + r() * 0.07, 0.015 + r() * 0.03, gris(40, 0.5)); }
    for (let i = 0; i < 3; i++) { p.r(i * 1.2 - 0.05, 0, 0.1, 3.6, gris(34), 210); p.r(0, i * 1.2 - 0.05, 3.6, 0.1, gris(34), 210); p.r(i * 1.2 + 0.05, 0, 0.012, 3.6, gris(210, 0.4)); p.r(0, i * 1.2 + 0.05, 3.6, 0.012, gris(210, 0.4)); } p.r(3.55, 0, 0.05, 3.6, gris(34), 210); p.r(0, 3.55, 3.6, 0.05, gris(34), 210);
    p.grano(r, 9, 0.1); return { p, rough: 0.35, metal: 0.1, relieve: 0.9, fuerza: 2 };
  },
  terrazo(S) {
    const p = new Pincel(2 * S, 2 * S, 2.4, 2.4, 168), r = semilla(71); for (let i = 0; i < 5200; i++) { const s = 0.004 + r() * r() * 0.022, v = r(); p.g.fillStyle = v < 0.35 ? gris(105 + r() * 30, 0.75) : v < 0.7 ? gris(205 + r() * 40, 0.7) : v < 0.86 ? "rgba(150,122,96,0.7)" : gris(60, 0.6); p.g.beginPath(); const X = r() * 2.4 * p.k, Y = r() * 2.4 * p.k, R = s * p.k; p.g.moveTo(X + R, Y); for (let a = 1; a < 5; a++) p.g.lineTo(X + Math.cos(a * 1.25) * R * (0.6 + r() * 0.6), Y + Math.sin(a * 1.25) * R * (0.6 + r() * 0.6)); p.g.fill(); }
    for (const c of [0, 1.2]) { p.r(c, 0, 0.01, 2.4, gris(70), 80); p.r(0, c, 2.4, 0.01, gris(70), 80); } for (let i = 0; i < 9; i++) p.mancha(r() * 2.4, r() * 2.4, 0.2 + r() * 0.5, 0.08); p.roce(r, 46, 2.4, 2.4, 240, 0.12); p.grano(r, 6, 0.05); return { p, rough: 0.34, metal: 0, relieve: 0.7, fuerza: 1.2 };
  },
  // Suelo técnico: losetas de 0,6 m sobre pedestal; algunas perforadas para que salga el aire frío
  losetas(S) {
    const p = new Pincel(2 * S, 2 * S, 2.4, 2.4, 140), r = semilla(83);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 0.6, y = j * 0.6, perf = (i * 3 + j * 5) % 7 === 1; p.r(x, y, 0.6, 0.6, gris(130 + r() * 22), 150); p.r(x + 0.006, y + 0.006, 0.588, 0.008, gris(225, 0.4)); if (perf) { p.r(x + 0.03, y + 0.03, 0.54, 0.54, gris(112), 140); for (let b = 0; b < 12; b++) for (let a = 0; a < 12; a++) p.r(x + 0.055 + a * 0.042, y + 0.055 + b * 0.042, 0.022, 0.022, gris(8), 20); } else for (let q = 0; q < 60; q++) p.r(x + r() * 0.58, y + r() * 0.58, 0.008, 0.008, gris(r() < 0.5 ? 95 : 185, 0.5)); for (const [a, b] of [[0.03, 0.03], [0.57, 0.03], [0.03, 0.57], [0.57, 0.57]]) p.tornillo(x + a, y + b, 0.008); }
    for (let i = 0; i < 4; i++) { p.r(i * 0.6 - 0.004, 0, 0.009, 2.4, gris(10), 20); p.r(0, i * 0.6 - 0.004, 2.4, 0.009, gris(10), 20); } p.r(2.396, 0, 0.004, 2.4, gris(10), 20); p.r(0, 2.396, 2.4, 0.004, gris(10), 20);
    for (let i = 0; i < 8; i++) p.mancha(r() * 2.4, r() * 2.4, 0.15 + r() * 0.4, 0.12); p.roce(r, 120, 2.4, 2.4, 235, 0.2); p.grano(r, 9, 0.09); return { p, rough: 0.42, metal: 0.15, relieve: 1, fuerza: 1.8 };
  },
  epoxi(S) {
    const p = new Pincel(3 * S, 3 * S, 4.8, 4.8, 132), r = semilla(97); for (let i = 0; i < 40; i++) p.mancha(r() * 4.8, r() * 4.8, 0.2 + r() * 0.7, 0.13); for (let i = 0; i < 16; i++) p.mancha(r() * 4.8, r() * 4.8, 0.15 + r() * 0.5, 0.12, "205,200,188"); for (let i = 0; i < 9; i++) p.mancha(r() * 4.8, r() * 4.8, 0.06 + r() * 0.2, 0.42, "8,7,6");
    for (const c of [0, 2.4]) { p.r(c, 0, 0.014, 4.8, gris(38, 0.9), 50); p.r(0, c, 4.8, 0.014, gris(38, 0.9), 50); } for (let i = 0; i < 700; i++) { const s = 0.004 + r() * 0.02; p.r(r() * 4.8, r() * 4.8, s, s * (0.5 + r()), gris(r() < 0.6 ? 70 : 185, 0.5), 100); } p.roce(r, 190, 4.8, 4.8, 215, 0.2); p.grano(r, 15, 0.18, 6); p.granoAlto(r, 12, 40); return { p, rough: 0.55, metal: 0, relieve: 0.9, fuerza: 1.3 };
  },
  vinilo(S) {
    const p = new Pincel(2 * S, 2 * S, 2.4, 2.4, 196), r = semilla(101); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) p.r(i * 0.6, j * 0.6, 0.6, 0.6, gris((i + j) % 2 ? 186 + r() * 6 : 206 + r() * 6)); for (let i = 0; i < 4; i++) { p.r(i * 0.6, 0, 0.004, 2.4, gris(110, 0.8), 90); p.r(0, i * 0.6, 2.4, 0.004, gris(110, 0.8), 90); } for (let i = 0; i < 1500; i++) p.r(r() * 2.4, r() * 2.4, 0.01 + r() * 0.02, 0.005, gris(r() < 0.5 ? 150 : 235, 0.35));
    for (let i = 0; i < 8; i++) p.mancha(r() * 2.4, r() * 2.4, 0.2 + r() * 0.4, 0.09, "60,50,35"); p.roce(r, 60, 2.4, 2.4, 60, 0.12); p.grano(r, 6, 0.05); return { p, rough: 0.36, metal: 0, relieve: 0.6, fuerza: 1 };
  },
  // Techos
  placas(S) {
    const p = new Pincel(2 * S, 2 * S, 2.4, 2.4, 196), r = semilla(113); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = 188 + r() * 16; p.r(i * 0.6, j * 0.6, 0.6, 0.6, gris(v), 90); p.r(i * 0.6 + 0.02, j * 0.6 + 0.02, 0.56, 0.56, gris(v + 6), 128); for (let q = 0; q < 170; q++) p.r(i * 0.6 + 0.03 + r() * 0.53, j * 0.6 + 0.03 + r() * 0.53, 0.006 + r() * 0.012, 0.005, gris(95, 0.5), 90); }
    for (let i = 0; i < 5; i++) { p.r(i * 0.6 - 0.013, 0, 0.026, 2.4, gris(214), 200); p.r(0, i * 0.6 - 0.013, 2.4, 0.026, gris(214), 200); p.r(i * 0.6 + 0.013, 0, 0.008, 2.4, gris(20, 0.45)); p.r(0, i * 0.6 + 0.013, 2.4, 0.008, gris(20, 0.45)); } p.mancha(0.9, 1.5, 0.35, 0.3, "120,88,44"); p.mancha(1.0, 1.55, 0.2, 0.2, "120,88,44"); p.mancha(2.1, 0.3, 0.2, 0.2, "120,88,44"); p.grano(r, 7, 0.05); return { p, rough: 0.92, metal: 0, relieve: 0.8, fuerza: 1.6 };
  },
  losa(S) {
    const p = new Pincel(2 * S, 2 * S, 4.8, 4.8, 138), r = semilla(127); for (let i = 0; i < 5; i++) { p.r(i * 1.2 - 0.01, 0, 0.02, 4.8, gris(80, 0.8), 70); p.r(0, i * 1.2 - 0.01, 4.8, 0.02, gris(80, 0.8), 70); } for (let i = 0; i < 40; i++) p.mancha(r() * 4.8, r() * 4.8, 0.2 + r() * 0.6, 0.12); p.grano(r, 14, 0.16); return { p, rough: 0.95, metal: 0, relieve: 0.8, fuerza: 1.4 };
  },
  rejilla(S) {
    const p = new Pincel(S, S, 1, 1, 0), r = semilla(131); p.g.clearRect(0, 0, S, S); const v = (w: number) => gris(120 + r() * 45 + w); for (let i = 0; i < 25; i++) p.r(i * 0.04, 0, 0.012, 1, v(20), 180); for (let i = 0; i < 10; i++) p.r(0, i * 0.1, 1, 0.016, v(-15), 160); p.r(0, 0, 0.03, 1, v(30), 200); return { p, rough: 0.5, metal: 0.55, relieve: 0.8 };
  },
  // Frentes de armario (cuatro de 0,6 m) y su trasera de cables
  rack(S) {
    const p = new Pincel(4 * S, 4 * S, 2.4, 2.4, 34), r = semilla(139), e = lienzo(4 * S, 4 * S), g = e.getContext("2d")!, k = p.k; g.fillStyle = "#000"; g.fillRect(0, 0, e.width, e.height);
    const luz = (x: number, y: number, c: string, w = 0.007, h = 0.007) => { g.fillStyle = c; g.fillRect(x * k, y * k, Math.max(1.5, w * k), Math.max(1.5, h * k)); };
    for (let a = 0; a < 4; a++) {
      const x = a * 0.6; p.r(x, 0, 0.6, 2.4, gris(26), 70); p.r(x + 0.012, 0, 0.03, 2.4, gris(58), 150); p.r(x + 0.558, 0, 0.03, 2.4, gris(58), 150); for (let y = 0.06; y < 2.36; y += 0.0445) { p.r(x + 0.022, y, 0.009, 0.012, gris(8)); p.r(x + 0.568, y, 0.009, 0.012, gris(8)); }
      for (let y = 0.07; y < 2.28;) {
        const u = [1, 1, 2, 2, 3, 4][Math.floor(r() * 6)], h = Math.min(u * 0.0445, 2.32 - y), t = r(); const X = x + 0.045, W = 0.51;
        p.r(X, y, W, h - 0.004, gris(48 + r() * 34), 165); p.r(X, y, W, 0.003, gris(150, 0.5)); p.r(X, y + h - 0.006, W, 0.004, gris(4)); for (const o of [0.012, W - 0.02]) p.tornillo(X + o + 0.004, y + h / 2, 0.005);
        if (t < 0.4) { const n = u > 1 ? 12 : 8; for (let i = 0; i < n; i++) { const w = 0.42 / n; p.r(X + 0.04 + i * w, y + 0.006, w - 0.004, h - 0.016, gris(38 + r() * 16), 190); p.r(X + 0.044 + i * w, y + 0.01, w - 0.014, 0.006, gris(105)); if (r() < 0.85) luz(X + 0.046 + i * w, y + h - 0.02, r() < 0.8 ? "#4fd8ff" : r() < 0.6 ? "#ffb347" : "#7dffb0"); } }
        else if (t < 0.68) { for (let i = 0; i < 24; i++) { p.r(X + 0.03 + i * 0.0175, y + h / 2 - 0.007, 0.012, 0.012, gris(6), 40); if (r() < 0.6) luz(X + 0.032 + i * 0.0175, y + h / 2 - 0.013, r() < 0.75 ? "#58ff9c" : "#ffc861", 0.005, 0.004); } for (let i = 0; i < 7; i++) { const c = ["#2f6fa8", "#b88a2a", "#7a7f86", "#a33a30"][Math.floor(r() * 4)], x0 = X + 0.035 + Math.floor(r() * 23) * 0.0175; p.g.strokeStyle = c; p.g.lineWidth = Math.max(1, 0.006 * k); p.g.beginPath(); p.g.moveTo(x0 * k, (y + h / 2) * k); p.g.quadraticCurveTo((x0 + 0.02) * k, (y + h / 2 + 0.09) * k, (X + W - 0.01) * k, (y + h / 2 + 0.05 + r() * 0.12) * k); p.g.stroke(); } }
        else if (t < 0.86) { for (let q = 0.012; q < h - 0.014; q += 0.0085) p.r(X + 0.1, y + q, 0.37, 0.0035, gris(5), 60); p.r(X + 0.03, y + h / 2 - 0.01, 0.05, 0.02, gris(120)); luz(X + 0.485, y + 0.012, "#4fd8ff", 0.01, 0.006); if (r() < 0.5) luz(X + 0.485, y + 0.024, "#ffb347", 0.01, 0.006); }
        else { p.r(X + 0.03, y + 0.006, 0.2, h - 0.016, gris(12)); luz(X + 0.04, y + 0.012, "#1c6f86", 0.18, Math.max(0.01, h - 0.03)); for (let i = 0; i < 3; i++) luz(X + 0.05, y + 0.016 + i * 0.011, "#8feaff", 0.05 + r() * 0.1, 0.004); for (let i = 0; i < 4; i++) p.tornillo(X + 0.29 + i * 0.05, y + h / 2, 0.011); }
        y += h;
      }
    }
    p.grano(r, 7, 0.06); return { p, rough: 0.4, metal: 0.4, relieve: 1, fuerza: 1.6, emi: e };
  },
  // Cintoteca: huecos de 12 cm con su cartucho (canto, etiqueta de código y color), alguno vacío, y un testigo aquí y allá
  cartuchos(S) {
    const p = new Pincel(4 * S, 4 * S, 2.4, 2.4, 22), r = semilla(151), e = lienzo(4 * S, 4 * S), g = e.getContext("2d")!, k = p.k; g.fillStyle = "#000"; g.fillRect(0, 0, e.width, e.height);
    const luz = (x: number, y: number, c: string, w: number, h: number) => { g.fillStyle = c; g.fillRect(x * k, y * k, Math.max(1.5, w * k), Math.max(1.5, h * k)); };
    for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
      const x = i * 0.12, y = j * 0.12; p.r(x, y, 0.12, 0.12, gris(12), 20); p.r(x, y, 0.12, 0.006, gris(70), 160); p.r(x, y, 0.005, 0.12, gris(62), 160); if (r() < 0.12) continue;
      const t = r(), v = 40 + r() * 26; p.r(x + 0.011, y + 0.014, 0.1, 0.098, gris(v), 150); p.r(x + 0.011, y + 0.014, 0.1, 0.004, gris(v + 60), 170); p.r(x + 0.02, y + 0.028, 0.082, 0.026, gris(196 + r() * 30), 158); for (let q = 0; q < 14; q++) if (r() < 0.6) p.r(x + 0.024 + q * 0.0054, y + 0.032, 0.003, 0.018, gris(20)); p.r(x + 0.02, y + 0.064, 0.082, 0.012, t < 0.5 ? "#2c7f94" : t < 0.78 ? "#3d5f9a" : t < 0.94 ? "#8b959b" : "#a8782c"); p.r(x + 0.045, y + 0.086, 0.032, 0.012, gris(14), 90);
      if (r() < 0.2) luz(x + 0.094, y + 0.1, r() < 0.8 ? "#4fd8ff" : "#58ff9c", 0.01, 0.006);
    }
    p.grano(r, 7, 0.06); return { p, rough: 0.5, metal: 0.2, relieve: 1, fuerza: 1.6, emi: e };
  },
  // Baldas de libros: seis filas de 40 cm con los lomos por tandas (colecciones iguales y sueltos), tejuelos, filetes dorados y huecos
  lomos(S) {
    const p = new Pincel(4 * S, 4 * S, 2.4, 2.4, 9), r = semilla(173), TONOS = [[104, 44, 36], [58, 66, 48], [44, 56, 72], [120, 88, 54], [70, 48, 36], [146, 128, 98], [40, 38, 40], [92, 74, 40], [84, 32, 40], [62, 78, 80]], tono = (c: number[], k: number, a = 1) => `rgba(${c.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(",")},${a})`;
    for (let f = 0; f < 6; f++) { const pie = f * 0.4 + 0.385; let x = 0; p.r(0, f * 0.4, 2.4, 0.4, gris(9), 30); p.r(0, f * 0.4, 2.4, 0.09, gris(3, 0.6));
      while (x < 2.39) {
        const q = r(); if (q < 0.1) { x += 0.04 + r() * 0.12; continue; }
        const n = q < 0.55 ? 4 + Math.floor(r() * 8) : 1, c = TONOS[Math.floor(r() * TONOS.length)], w = 0.02 + r() * r() * 0.045, h = 0.21 + r() * 0.115, oro = r() < 0.55, teja = r() < 0.4 ? TONOS[Math.floor(r() * 4)] : null, papel = r() < 0.14;
        if (n === 1 && r() < 0.12 && x < 2.1) { let y = pie; for (let i = 0; i < 3 + Math.floor(r() * 3); i++) { const a = 0.03 + r() * 0.02, l = 0.2 + r() * 0.07, d = TONOS[Math.floor(r() * 10)]; y -= a; p.r(x, y, l, a - 0.003, tono(d, 0.9), 150 + i * 6); p.r(x, y, l, 0.005, tono(d, 1.5), 170); } x += 0.28; continue; }
        for (let i = 0; i < n && x < 2.395; i++) { const W = Math.min(w, 2.4 - x), H = h - (n === 1 ? 0 : r() * 0.006), k = 0.82 + r() * 0.3, y = pie - H, col = papel ? [178, 168, 146] : c, alt = 135 + Math.floor(r() * 50); p.r(x, y, W, H, tono(col, k), alt); p.r(x, y, W * 0.24, H, tono(col, k * 1.45, 0.55)); p.r(x + W * 0.74, y, W * 0.26, H, tono(col, k * 0.4, 0.7)); p.r(x + W - 0.002, y, 0.002, H, gris(0, 0.85), 40); p.r(x, y, W, 0.004, tono(col, k * 1.7), alt);
          if (oro) for (const v of [0.12, 0.17, 0.8]) p.r(x + W * 0.08, y + H * v, W * 0.84, 0.003, "rgba(198,154,78,.9)"); if (teja) p.r(x + W * 0.08, y + H * 0.24, W * 0.84, H * 0.15, tono(teja, 0.75)); for (let l = 0; l < 2; l++) p.r(x + W * 0.3, y + H * (0.27 + l * 0.05), W * 0.4, 0.004, papel ? gris(40, 0.8) : "rgba(214,184,120,.8)"); if (r() < 0.5) p.r(x + W * 0.12, pie - 0.045, W * 0.76, 0.024, "rgba(206,198,178,.92)"); x += W; }
      } }
    p.grano(r, 6, 0.08); return { p, rough: 0.78, metal: 0.02, relieve: 1, fuerza: 1.5 };
  },
  // Ficheros: arriba, 32 cajoncitos de ficha; debajo, seis gavetas de 1,2 × 0,6 con su tarjetero y su tirador de latón
  gavetas(S) {
    const p = new Pincel(4 * S, 4 * S, 2.4, 2.4, 40), r = semilla(181), rgb = (c: number[], k: number, a = 1) => `rgba(${c.map((v) => Math.min(255, Math.round(v * k))).join(",")},${a})`, MADERA = [112, 74, 46], ORO = [186, 146, 78];
    const frente = (x: number, y: number, w: number, h: number, chico: boolean) => {
      const k = 0.86 + r() * 0.26, m = chico ? 0.008 : 0.014; p.r(x, y, w, h, gris(7), 30); p.r(x + m, y + m, w - 2 * m, h - 2 * m, rgb(MADERA, k), 150); for (let i = 0; i < (chico ? 3 : 14); i++) p.r(x + m, y + m + r() * (h - 2 * m - 0.004), w - 2 * m, 0.002 + r() * 0.004, rgb(MADERA, k * (0.7 + r() * 0.5), 0.35)); p.r(x + m, y + m, w - 2 * m, 0.005, rgb(MADERA, k * 1.6)); p.r(x + m, y + h - m - 0.006, w - 2 * m, 0.006, rgb(MADERA, k * 0.4));
      const X = x + w / 2, a = chico ? 0.13 : 0.34, b = chico ? 0.045 : 0.13, Y = y + (chico ? 0.028 : 0.1); if (!chico) { p.r(x + 0.05, y + 0.05, w - 0.1, 0.006, rgb(MADERA, k * 0.4), 110); p.r(x + 0.05, y + h - 0.056, w - 0.1, 0.006, rgb(MADERA, k * 1.4), 130); p.r(x + 0.05, y + 0.05, 0.006, h - 0.1, rgb(MADERA, k * 0.45), 110); p.r(x + w - 0.056, y + 0.05, 0.006, h - 0.1, rgb(MADERA, k * 1.3), 130); }
      p.r(X - a / 2 - 0.008, Y - 0.008, a + 0.016, b + 0.016, rgb(ORO, 0.9), 190); p.r(X - a / 2, Y, a, b, gris(206 + r() * 24), 170); for (let i = 0; i < (chico ? 2 : 3); i++) p.r(X - a * 0.4, Y + b * (0.24 + i * 0.26), a * (0.4 + r() * 0.4), b * 0.09, gris(50, 0.85));
      const tw = chico ? 0.06 : 0.3, ty = y + h * (chico ? 0.66 : 0.62), th = chico ? 0.022 : 0.05; p.r(X - tw / 2, ty + th, tw, th * 0.8, gris(0, 0.5)); p.r(X - tw / 2, ty, tw, th, rgb(ORO, 1), 220); p.r(X - tw / 2, ty, tw, th * 0.25, rgb(ORO, 1.5), 230); p.r(X - tw / 2, ty + th * 0.75, tw, th * 0.25, rgb(ORO, 0.45), 160);
    };
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) frente(i * 0.3, j * 0.15, 0.3, 0.15, true); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) frente(i * 1.2, 0.6 + j * 0.6, 1.2, 0.6, false);
    p.grano(r, 6, 0.08); return { p, rough: 0.5, metal: 0.08, relieve: 1, fuerza: 1.5 };
  },
  // Armario compacto: cuatro baldas de 60 cm con cajas de archivo, archivadores de palanca y legajos atados
  carpetas(S) {
    const p = new Pincel(4 * S, 4 * S, 2.4, 2.4, 14), r = semilla(191), rgb = (c: number[], k: number, a = 1) => `rgba(${c.map((v) => Math.min(255, Math.round(v * k))).join(",")},${a})`, CARTON = [[150, 122, 86], [132, 108, 78], [160, 140, 110], [118, 120, 116]], CANTO = [[34, 40, 48], [52, 58, 50], [70, 34, 30], [44, 44, 46]];
    for (let f = 0; f < 4; f++) { const pie = f * 0.6 + 0.575; p.r(0, f * 0.6, 2.4, 0.6, gris(8), 30); p.r(0, pie, 2.4, 0.025, gris(96), 200); p.r(0, pie, 2.4, 0.005, gris(150), 210); let x = 0.01;
      while (x < 2.36) { const q = r(); if (q < 0.08) { x += 0.1 + r() * 0.2; continue; }
        if (q < 0.62) { const w = Math.min(0.4, 2.39 - x), h = 0.28 + r() * 0.04, c = CARTON[Math.floor(r() * 4)], n = r() < 0.55 ? 1 : 0; for (let j = 0; j <= n && w > 0.2; j++) { const H = n ? 0.255 : h + 0.1, y = pie - H * (j + 1), k = 0.82 + r() * 0.3; p.r(x, y, w - 0.012, H - 0.006, rgb(c, k), 150 + j * 5); p.r(x, y, w - 0.012, 0.045, rgb(c, k * 1.2), 162); p.r(x, y + 0.045, w - 0.012, 0.005, gris(0, 0.6), 110); p.r(x + w * 0.38, y + H * 0.62, w * 0.24, 0.03, gris(8), 60); p.r(x + w * 0.24, y + H * 0.28, w * 0.5, H * 0.24, gris(212), 156); for (let i = 0; i < 3; i++) p.r(x + w * 0.27, y + H * (0.32 + i * 0.06), w * (0.2 + r() * 0.22), 0.006, gris(40, 0.8)); } x += w; continue; }
        const n = 3 + Math.floor(r() * 5), c = CANTO[Math.floor(r() * 4)]; for (let i = 0; i < n && x < 2.3; i++) { const w = 0.078, h = 0.33, y = pie - h, k = 0.8 + r() * 0.5; p.r(x, y, w - 0.003, h, rgb(c, k), 165); p.r(x, y, 0.008, h, rgb(c, k * 1.8)); p.r(x + 0.014, y + 0.04, w - 0.032, 0.13, gris(205), 168); for (let j = 0; j < 3; j++) p.r(x + 0.02, y + 0.055 + j * 0.03, w - 0.05, 0.006, gris(40, 0.8)); p.r(x + w / 2 - 0.013, y + 0.25, 0.026, 0.026, gris(150), 120); x += w; } } }
    p.grano(r, 6, 0.08); return { p, rough: 0.8, metal: 0.03, relieve: 1, fuerza: 1.4 };
  },
  rackTras(S) {
    const p = new Pincel(2 * S, 2 * S, 2.4, 2.4, 44), r = semilla(149); for (let a = 0; a < 4; a++) { const x = a * 0.6; p.r(x, 0, 0.6, 2.4, gris(52), 128); p.jv(x, 0, 2.4, 0.014); for (let y = 0.12; y < 2.3; y += 0.028) for (let u = 0.07; u < 0.54; u += 0.028) p.r(x + u, y, 0.015, 0.015, gris(9), 60); p.r(x + 0.5, 1.12, 0.03, 0.2, gris(140), 200); } p.grano(r, 8, 0.1); return { p, rough: 0.5, metal: 0.4, relieve: 0.9 };
  },
};
const hechas = new Map<LaminaId, Lam>();
export function lamina(id: LaminaId): Lam {
  let l = hechas.get(id); if (l) return l;
  const baja = settings.quality === "low", S = baja ? 128 : 256, d = DIBUJO[id](S), map = pon(d.p.c, true);
  l = { map, normal: baja ? null : normales(d.p.a, d.fuerza ?? 1.6), rough: d.rough, metal: d.metal, relieve: d.relieve, ...(d.emi ? { emi: pon(d.emi, true) } : {}) };
  for (const t of [l.map, l.normal, l.emi]) if (t) share(t);
  hechas.set(id, l); return l;
}
