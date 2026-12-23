#!/usr/bin/env node
// Guardamanos, miras, bocachas, luces, empuñaduras delanteras y palancas de montar del kit que eran cajas y tubos lisos (o cortados), hechos de nuevo por código en el mismo sitio: la lente
// conserva su centro, así que se apunta igual. El `k-att-reddot-lp5prmg338` solo pierde las piezas que flotaban.
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { circulo, espejo, modelo, redondo, rr } from "./lib/modelar.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), pr = (e) => (x, y, z) => [x + (y - e.y) * e.k, y, z];
const gajo = (h, y0, y1, c) => espejo([[h - c, y0], [h, y0 + c], [h, y1 - c], [h - c, y1]]); // (sección achaflanada)
/** Tubo con cañas: perfil exterior [x, r] y ánima [x, r] (de atrás adelante). */
const tubo = (m, fuera, dentro, y, z = 0, c = 0.9) => { m.tor("x", [dentro[0], ...fuera, dentro.at(-1)], [y, z], c); m.tor("x", [...dentro].reverse(), [y, z], 0.28); };
const anillo = (m, x0, x1, r, a, y, z = 0, c = 0.6, o = {}) => m.tor("x", [[x0, a], [x0, r - 0.5], [x0 + 0.6, r], [x1 - 0.6, r], [x1, r - 0.5], [x1, a]], [y, z], c, { n: 40, mol: 0.5, ...o });

/** ACOG: ocular, cuerpo de fundición, objetivo acampanado, torretas y pie calado. */
const acog = (m, { x0, x1, y, k, h }) => {
  const q = (v) => v * k; tubo(m, [[x0, q(15)], [x0 + 1, q(16)], [x0 + q(13), q(16)], [x0 + q(14), q(14.4)], [x0 + q(26), q(13.6)], [x1 - q(56), q(13.6)], [x1 - q(42), q(15)], [x1 - q(24), q(19)], [x1 - q(12), q(20.6)], [x1 - 1, q(20.6)], [x1, q(19.8)]], [[x0, q(12.4)], [x0 + 5, q(11.4)], [x1 - q(24), q(12.5)], [x1 - 5, q(17)], [x1, q(18)]], y);
  anillo(m, x0 + 2, x0 + q(11), q(16.8), q(15), y); anillo(m, x1 - q(8), x1 - q(4), q(21.4), q(19), y, 0, 0.6, { mol: 0 });
  const a = x0 + q(36), b = x1 - q(42), yb = h + q(5), yt = y + q(15);
  m.ext("x", espejo([[q(8), yb], [q(12.5), yb + q(5)], [q(16), y - q(6)], [q(16), y + q(6)], [q(10), yt]]), a, b, 0.85, { bisel: 1.6, huecos: [circulo(0, y, q(12.8))] });
  for (const s of [1, -1]) { m.ext("z", redondo([[a + 7, y - q(4.6)], [b - 5, y - q(4.6)], [b - 9, y + q(4.6)], [a + 11, y + q(4.6)]], 1.5), Math.min(s * q(15.8), s * (q(16) + 0.7)), Math.max(s * q(15.8), s * (q(16) + 0.7)), 0.7, { bisel: 0.3 }); for (const x of [a + 4, b - 4]) m.tornillo("z", s * q(15.8), s * (q(16) + 0.9), 1.5, [x, y - q(1)]); }
  const xm = (a + b) / 2; m.pomo("y", yt - 1, yt + q(6), q(6.4), [xm + 6, 0]); m.pomo("z", q(16), q(22), q(6.4), [xm + 6, y]); m.dientes(a + 3, xm - 4, yt - 0.4, q(5));
  m.ext("z", [[a - 2, h - 0.5], [b + 2, h - 0.5], [b - 4, yb + 1.5], [a + 4, yb + 1.5]], -q(9), q(9), 0.85, { bisel: 0.8, huecos: [redondo([[xm - 9, h + 0.8], [xm + 9, h + 0.8], [xm + 7, yb - 0.6], [xm - 7, yb - 0.6]], 0.8)] }); m.garra(a - 6, b + 6, h);
};
/** Visor de prisma: cuerpo achaflanado con nervios, ocular de goma, parasol y mando de iluminación. */
const prisma = (m, { x0, x1, y, h, punto }) => {
  tubo(m, [[x0, 16.4], [x0 + 1, 17.6], [x0 + 17, 17.6], [x0 + 18, 16.4], [x0 + 24, 16.4]], [[x0, 14.6], [x0 + 24, 14]], y); anillo(m, x0 + 2.5, x0 + 13, 18.4, 17, y);
  const a = x0 + 20, b = x1 - 12, t = y + 19.5, s0 = gajo(18, h + 4.5, t, 6), I = circulo(0, y, 14.2); m.ext("x", s0, a, b, 0.88, { bisel: 1.2, huecos: [I] }); m.ext("x", gajo(16.6, y - 16.6, y + 16.6, 7), b - 1, x1, 0.6, { bisel: 0.8, huecos: [gajo(14.6, y - 14.6, y + 14.6, 6)] }); m.ext("x", gajo(17.6, y - 17.6, y + 17.6, 7), x1 - 4, x1 - 1, 0.75, { bisel: 0.6, huecos: [gajo(14.8, y - 14.8, y + 14.8, 6)] });
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const yy = y - 9 + i * 6; if (s > 0 && i > 0 && i < 3) continue; m.ext("z", rr((a + b) / 2, (b - a) / 2 - 4, yy - 0.8, yy + 0.8, 0.7, 2), Math.min(s * 17.8, s * 19), Math.max(s * 17.8, s * 19), 0.7, { bisel: 0.3 }); }
  m.pomo("z", 17.8, 24, 8, [(a + b) / 2, y + 1]); for (const x of [a + 4, b - 4]) for (const s of [1, -1]) m.tornillo("z", s * 17.8, s * 18.6, 1.4, [x, h + 14]);
  if (!punto) { m.dientes(a + 2, b - 2, t - 0.4, 5.5); } else { // mini punto rojo encima
    const xc = (a + b) / 2; m.ext("z", redondo([[xc - 15, t - 0.5], [xc + 15, t - 0.5], [xc + 13, t + 5], [xc - 14, t + 5]], 1), -10.5, 10.5, 0.8, { bisel: 0.7 }); m.ext("x", rr(0, 11.5, t + 3, t + 22, 4), xc + 3, xc + 8, 0.7, { bisel: 0.7, huecos: [rr(0, 9.2, t + 5.5, t + 20, 3)], def: (x, yy, z) => [x + (yy - t) * 0.12, yy, z] }); m.pomo("y", t + 4.8, t + 6.2, 5, [xc - 7, 0], 0.65, { n: 28 }); for (const s of [1, -1]) m.ext("z", redondo([[xc - 5, t + 4], [xc + 8, t + 4], [xc + 10, t + 18], [xc + 5, t + 18]], 1), Math.min(s * 10.4, s * 12), Math.max(s * 10.4, s * 12), 0.7, { bisel: 0.4 }); }
  m.ext("z", [[a - 3, h - 0.5], [b + 3, h - 0.5], [b - 2, h + 6], [a + 2, h + 6]], -9.5, 9.5, 0.8, { bisel: 0.7 }); m.garra(x0 + 11, x1 - 7, h);
};
/** Supresor: rosca con planos, cuerpo anillado y tapa con muescas. */
const supresor = (m, { x0 = 0, L, r, y = 0, modo, b = 18 + x0 }) => {
  const P = [[x0, 0], [x0, r * 0.62], [x0 + 1, r * 0.68], [b - 3, r * 0.68], [b - 2, r * 0.8], [b, r * 0.94], [b + 2, r]], F = L - 8, f = (x, w, d) => P.push([x, r], [x + 0.4, r - d], [x + w, r - d], [x + w + 0.4, r]);
  if (modo === "anillos") for (let x = b + 10; x < F - 8; x += 11) f(x, 2.4, 1.1); else if (modo === "aletas") { for (let x = b + 5; x < F - 4; x += 5.4) f(x, 2.4, 2.4); } else { for (const x of [b + 8, b + 11.5, b + 15]) f(x, 1.6, 0.8); for (const x of [F - 18, F - 14.5, F - 11]) f(x, 1.6, 0.8); }
  P.push([F, r], [F + 0.5, r - 0.9], [F + 2, r - 0.9], [F + 2.5, r - 0.2], [L - 1.2, r - 0.2], [L, r - 1.6], [L, r * 0.55]); m.tor("x", P, [y, 0], 0.9, { n: 32 }); m.tor("x", [[L, r * 0.55], [L - 2, r * 0.5], [L - 2, 5.6]], [y, 0], 0.6, { n: 32 }); m.tor("x", [[L - 2, 5.6], [L - 24, 5.6], [L - 24, 0]], [y, 0], 0.15, { n: 32 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.tor("x", [[L - 0.1, 1.5], [L + 0.05, 1.5], [L + 0.05, 0]], [y + Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76], 0.15, { n: 10 }); }
  if (b - x0 > 14) m.tor("x", [[x0 + 4, r * 0.6], [x0 + 4, r * 0.72], [x0 + 12, r * 0.72], [x0 + 12, r * 0.6]], [y, 0], 0.7, { n: 6, ang: 10 });
  if (modo === "liso") for (let i = 0; i < 3; i++) for (const s of [1, -1]) m.ext("z", rr(L * 0.38 + i * L * 0.13, L * 0.05, y - 2.2, y + 2.2, 2.1, 4), Math.min(s * (r - 0.6), s * (r + 0.35)), Math.max(s * (r - 0.6), s * (r + 0.35)), 0.55, { bisel: 0.2 });
};
/** Palanca de montar en T: vástago, cruceta y cerrojos estriados (uno, o uno por lado). */
const palanca = (m, { a, dos }) => {
  m.ext("y", redondo([[4, -5.4], [113, -5.4], [117, -3.4], [117, 3.4], [113, 5.4], [4, 5.4]], 0.8), -6.4, -1.2, 0.85, { bisel: 0.6 }); m.ext("y", rr(62, 40, -2.4, 2.4, 2, 3), -1.4, -0.9, 0.5, { bisel: 0.1 });
  m.ext("y", redondo([[-10, -7], [-6, -a + 3], [3, -a], [8, -a + 5], [9, -6], [18, -5], [18, 5], [9, 6], [8, a - 5], [3, a], [-6, a - 3], [-10, 7]], 1.4), -5.6, 3, 0.88, { bisel: 1 });
  for (const s of dos ? [-1, 1] : [-1]) { const q = (P) => (s > 0 ? P : P.map(([x, z]) => [x, -z]).reverse()); m.ext("y", redondo(q([[-8, 9], [6, 9], [10, a - 7], [8, a + 3], [-3, a + 4], [-8, a - 3]]), 1.2), -4.6, 4.4, 0.7, { bisel: 0.9 }); for (let i = 0; i < 5; i++) m.ext("y", rr(-3.4 + i * 2.6, 0.7, Math.min(s * (a + 2), s * (a + 4.6 - i * 0.25)), Math.max(s * (a + 2), s * (a + 4.6 - i * 0.25)), 0.5, 2), -3.6, 3.4, 0.6, { bisel: 0.25 }); m.tornillo("y", 4.2, 5, 1.9, [1, s * 13], 0.9); }
  if (!dos) for (let i = 0; i < 4; i++) m.ext("y", rr(-3 + i * 2.6, 0.7, a - 1, a + 0.8, 0.5, 2), -4, 2, 0.6, { bisel: 0.25 }); for (const z of [-4, 0, 4]) m.ext("x", rr(z, 0.7, -3.6, 1.4, 0.5, 2), -10.7, -9.6, 0.5, { bisel: 0.2 });
};
const gajoR = (r0, r1, a0, a1, n = 6) => { const g = (r, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r]; }; return [...Array.from({ length: n + 1 }, (_, i) => g(r1, i)), ...Array.from({ length: n + 1 }, (_, i) => g(r0, n - i))]; };
/** Compensador de bloque: tacos con ánima unidos por el suelo y los costados, con lumbreras arriba. */
const bloque = (m, { x0, x1, z, y, a, n }) => {
  const L = x1 - x0, B = [circulo(0, 0, a, 24)], w = L * 0.2, q = (L - 2 * w) / n; for (const [p, r] of [[x0, x0 + w], [x1 - w, x1]]) m.ext("x", rr(0, z, -y, y, z * 0.28), p, r, 0.88, { bisel: 0.8, huecos: B }); for (let i = 1; i < n; i++) m.ext("x", rr(0, z - 0.3, -y + 0.3, y - 0.3, z * 0.28), x0 + w + q * i - q * 0.18, x0 + w + q * i + q * 0.18, 0.8, { bisel: 0.4, huecos: B });
  for (const s of [1, -1]) m.ext("z", rr((x0 + x1) / 2, L / 2 - w * 0.6, -y * 0.86, y * 0.1, 0.8, 2), Math.min(s * (a + 0.8), s * (z - 0.8)), Math.max(s * (a + 0.8), s * (z - 0.8)), 0.8, { bisel: 0.3 }); m.ext("y", rr((x0 + x1) / 2, L / 2 - w * 0.6, -z * 0.8, z * 0.8, 0.8, 2), -y + 0.6, -a - 0.4, 0.8, { bisel: 0.3 });
  for (const s of [1, -1]) { m.tornillo("z", s * (z - 0.2), s * (z + 0.7), y * 0.16, [x0 + w * 0.55, -y * 0.3]); m.ext("z", rr(x1 - w * 0.5, w * 0.12, -y * 0.6, y * 0.6, w * 0.1, 2), Math.min(s * (z - 0.3), s * (z + 0.2)), Math.max(s * (z - 0.3), s * (z + 0.2)), 0.35, { bisel: 0 }); }
};
/** Montura para el raíl de abajo: canal abierto arriba (o placa si `placa`) con mordaza y tornillos a los lados. */
const colgar = (m, x0, x1, { placa } = {}) => {
  m.ext("x", espejo(placa ? [[9, 0], [12.4, -1.4], [12.4, -6], [8.5, -10]] : [[7, -2], [8.8, 2], [10.2, 3.3], [11.6, 2.2], [11.6, -5], [8, -9]]), x0, x1, 0.85, { bisel: 0.7 }); const L = x1 - x0, xs = L > 34 ? [x0 + L * 0.25, x1 - L * 0.25] : [(x0 + x1) / 2], y = placa ? -3.8 : -1.8, z = placa ? 12.2 : 11.4;
  for (const x of xs) { m.tornillo("z", z, z + 1.6, 2.8, [x, y]); m.ext("z", circulo(x, y, 2.8, 6), -z - 1.6, -z, 0.7, { bisel: 0.3 }); } for (const s of [1, -1]) m.ext("z", rr((x0 + x1) / 2, L / 2 - 2.5, y - 3.6, y - 2.9, 0.3, 1), Math.min(s * (z - 0.1), s * (z + 0.3)), Math.max(s * (z - 0.1), s * (z + 0.3)), 0.25, { bisel: 0 });
};
/** Empuñadura vertical: torneado con cinturas para los dedos, bandas estriadas y tapa roscada. */
const vertical = (m, { y0, y1, r, ondas = 4 }) => {
  const H = y0 - y1, P = [[y1, 0], [y1, r * 0.9], [y1 + 1.4, r * 1.12], [y1 + 8, r * 1.12], [y1 + 9, r * 1.02], [y1 + 9.5, r * 0.96]], a = y1 + 10, b = y0 - 8; for (let i = 0; i <= ondas * 8; i++) { const t = i / (ondas * 8); P.push([a + (b - a) * t, r * (0.95 + 0.06 * Math.cos(t * ondas * 2 * Math.PI))]); } P.push([b + 3, r * 0.92], [y0, r * 0.98], [y0, 0]); m.tor("y", P, [0, 0], 0.8, { n: 28 });
  m.tor("y", [[y1 + 2, r], [y1 + 2, r * 1.17], [y1 + 7.4, r * 1.17], [y1 + 7.4, r]], [0, 0], 0.6, { n: 40, mol: 0.6 }); for (let k = 0; k < ondas; k++) { const c = a + ((b - a) * (k + 0.5)) / ondas; for (const d of [-3.2, 0, 3.2]) m.tor("y", [[c + d - 0.8, r * 0.86], [c + d - 0.6, r * 0.97], [c + d + 0.6, r * 0.97], [c + d + 0.8, r * 0.86]], [0, 0], 0.6, { n: 28 }); }
  m.ext("y", rr(0, r * 0.5, -0.9, 0.9, 0.7, 2), y1 - 0.2, y1 + 0.3, 0.2, { bisel: 0 }); void H;
};
/** Foco: casquillo con dientes, reflector y cristal. */
const foco = (m, x0, x1, r, y, z) => { m.tor("x", [[x0, r * 0.7], [x0, r * 0.94], [x0 + 1, r], [x1 - 1.4, r], [x1 - 0.8, r * 0.94], [x1 - 0.8, r * 0.82]], [y, z], 0.85); m.tor("x", [[x1 - 0.8, r * 0.82], [x1 - 5.5, r * 0.3], [x1 - 5.5, 0]], [y, z], 1); for (let i = 0; i < 8; i++) m.ext("x", gajoR(r * 0.8, r * 0.99, i * 45 + 6, i * 45 + 34, 3).map(([a, b]) => [z + a, y + b]), x1 - 1.6, x1, 0.8, { bisel: 0.2 }); };
const M = {
  "k-handguard-556-02": (m) => { // guardamanos flotante de ranuras: paredes caladas de verdad y raíl corrido (eran cuatro listones con bloques)
    const L = 318, O = gajo(21.5, -24.5, 21.5, 9), I = gajo(18.6, -21.6, 18.6, 7.8), f = 0.86; m.ext("x", gajo(17.2, -20.2, 17.2, 7.2), 1, L - 3, 0.22, { bisel: 0, huecos: [circulo(0, -1.5, 14.5, 24)] });
    m.ext("x", O, 0, 27, f, { bisel: 0.9, huecos: [I] }); m.ext("x", gajo(22.4, -25.4, 22.2, 9.4), 3, 21, 0.75, { bisel: 0.7, huecos: [I] }); m.ext("x", O, L - 19, L, f, { bisel: 1.2, huecos: [I] });
    for (const s of [1, -1]) { m.ext("z", [[26, -15.6], [L - 18, -15.6], [L - 18, 12.6], [26, 12.6]], s > 0 ? 18.6 : -21.5, s > 0 ? 21.5 : -18.6, f, { bisel: 0.3, huecos: Array.from({ length: 6 }, (_, i) => rr(55 + i * 44, 16.5, -5, 2, 3.4, 3)) });
      for (const [y0, y1, q0, q1] of [[12.5, 21.5, 21.5, 12.5], [-24.5, -15.5, 12.5, 21.5]]) { const n = y0 > 0 ? [0.707, 0.707] : [0.707, -0.707], P = [[s * q0, y0], [s * q1, y1], [s * (q1 - 2.9 * n[0]), y1 - 2.9 * n[1]], [s * (q0 - 2.9 * n[0]), y0 - 2.9 * n[1]]]; m.ext("x", P, 26, L - 18, f, { bisel: 0 }); }
      for (const x of [8, 16]) m.tornillo("z", s * 22.2, s * 23.4, 2, [x, -8]); for (let i = 0; i < 7; i++) m.ext("z", rr(33 + i * 44, 0.8, -12, 9.5, 0.7, 2), Math.min(s * 21.4, s * 22), Math.max(s * 21.4, s * 22), 0.65, { bisel: 0.2 }); m.tor("z", s > 0 ? [[21.4, 6], [22.4, 5.6], [22.4, 3.6], [20.6, 3.2], [20.6, 0]] : [[-20.6, 0], [-20.6, 3.2], [-22.4, 3.6], [-22.4, 5.6], [-21.4, 6]], [L - 10, -1.5], 0.6, { n: 24 }); }
    m.ext("y", [[26, -12.6], [L - 18, -12.6], [L - 18, 12.6], [26, 12.6]], -24.5, -21.6, f, { bisel: 0.3, huecos: Array.from({ length: 6 }, (_, i) => rr(55 + i * 44, 16.5, -3.5, 3.5, 3.4, 3)) }); m.ext("y", [[26, -12.6], [L - 18, -12.6], [L - 18, 12.6], [26, 12.6]], 18.6, 21.5, f, { bisel: 0.2 }); m.dientes(2, L - 3, 21.2, 9.4, 0.85, 4.6);
    m.ext("z", redondo([[1, -24], [30, -24], [24, -30], [6, -32], [1, -31]], 1.4), -7, 7, 0.8, { bisel: 1 }); for (const x of [8, 19]) { m.tornillo("z", 6.8, 8.4, 2.4, [x, -27.4]); m.ext("z", circulo(x, -27.4, 2.6, 6), -8.4, -6.8, 0.7, { bisel: 0.3 }); }
  },
  "k-device-flashlight-01": (m) => {
    const y = -22.6; colgar(m, -20, 18); m.ext("z", redondo([[-16, -7], [14, -7], [11, -16], [-13, -16]], 1.2), -6, 6, 0.8, { bisel: 0.8 }); m.ext("x", circulo(0, y, 11, 28), -11, 9, 0.75, { bisel: 0.7, huecos: [circulo(0, y, 8.6, 28)] });
    m.pomo("x", -17, -28, 9.8, [y, 0], 0.7, { ranura: false }); m.tor("x", [[-29.4, 0], [-29.4, 4], [-28.4, 5.4], [-27.6, 5.4]], [y, 0], 0.4, { n: 20 }); m.tor("x", [[-18, 0], [-18, 8.8], [-13, 8.8], [-12.6, 8.2], [10, 8.2], [10.6, 8.8], [14, 8.8], [16, 10.4], [18, 12.2], [22, 12.2], [22.5, 10.8], [24, 10.8], [24.5, 12.2], [26, 12.2], [26.5, 10.8], [28, 10.8], [28.5, 12.2], [30, 12.2], [30.5, 10.8], [32, 10.8], [32.5, 12.2], [37, 12.2]], [y, 0], 0.88); foco(m, 36, 44.7, 12.9, y, 0); m.pomo("z", 10.4, 13.4, 3.6, [-1, y], 0.7, { n: 20 });
  },
  "k-device-laser-01": (m) => {
    const y = -20.6; colgar(m, -20, 18); m.ext("x", gajo(10.8, -32, -7.6, 4), -25, 33, 0.88, { bisel: 1.1 }); m.tor("x", [[32, 8.6], [35, 8.6], [36, 7.6], [39, 7.6], [39, 5]], [y, 0], 0.75); m.tor("x", [[39, 5], [36.4, 2.4], [36.4, 0]], [y, 0], 0.25); m.pomo("x", -24.5, -29, 8.4, [y, 0]);
    for (const s of [1, -1]) { m.ext("z", rr(-4, 15, -26, -14, 1.4), Math.min(s * 10.5, s * 11.5), Math.max(s * 10.5, s * 11.5), 0.65, { bisel: 0.4 }); for (const [x, yy] of [[-21, -12], [-21, -28], [28.5, -12]]) m.tornillo("z", s * 10.6, s * 11.4, 1.3, [x, yy]); m.pomo("z", s * 10.5, s * 12.6, 3, [21.5, -19], 0.7, { n: 18 }); } m.pomo("y", -31.8, -34, 3, [21.5, 0], 0.7, { n: 18 }); for (const x of [-12, -6, 0, 6]) m.ext("y", rr(x, 1, -6, 6, 0.8, 2), -32.7, -31.6, 0.55, { bisel: 0.3 });
  },
  "k-device-laserlight-01": (m) => {
    colgar(m, -14, 16); m.ext("x", rr(0, 16.6, -27.6, -7.4, 4), -21, 23, 0.88, { bisel: 1.4 }); foco(m, 22, 28.6, 7.2, -17.4, 7.6); m.tor("x", [[22, 4.6], [27, 4.6], [27.6, 4], [27.6, 2.6]], [-17.4, -8.4], 0.75, { n: 20 }); m.tor("x", [[27.6, 2.6], [25.6, 1.4], [25.6, 0]], [-17.4, -8.4], 0.25, { n: 20 });
    for (const s of [1, -1]) { m.ext("x", rr(s * 8.4, 5.6, -22, -13, 1.6), -24, -20.6, 0.45, { bisel: 0.7 }); m.ext("z", rr(1, 14, -22, -12.6, 1.4), Math.min(s * 16.2, s * 17.3), Math.max(s * 16.2, s * 17.3), 0.7, { bisel: 0.4 }); m.tornillo("z", s * 16.2, s * 17.2, 1.4, [-17, -17.4]); m.pomo("z", s * 16.2, s * 18, 2.4, [19, -13], 0.7, { n: 16 }); } m.ext("y", rr(0, 15, -10, 10, 2), -28.4, -27, 0.7, { bisel: 0.4 }); m.pomo("y", -27.8, -29.4, 4.6, [8, 0], 0.7, { n: 24 });
  },
  "k-device-foregrip-01": (m) => { colgar(m, -26.8, 26.8); m.ext("z", redondo([[-25, -8], [25, -8], [16, -17], [-16, -17]], 2), -10, 10, 0.85, { bisel: 1.4 }); vertical(m, { y0: -16, y1: -105, r: 14.4 }); },
  "k-device-foregrip-02": (m) => {
    colgar(m, -22, 28); m.ext("z", redondo([[-20, -7.5], [27, -7.5], [27, -16], [-20, -16]], 2), -10, 10, 0.85, { bisel: 1.4 }); m.ext("z", redondo([[-14, -14], [18, -14], [18, -24], [12, -36], [9, -52], [2, -66], [-2, -83], [-34, -72], [-27, -54], [-20, -40], [-13, -28]], 3), -12.4, 12.4, 0.8, { bisel: 3.6 }); m.ext("z", redondo([[-1, -81], [-3.4, -87], [-37, -75.5], [-34.6, -70]], 1.4), -13, 13, 0.6, { bisel: 1 });
    for (const s of [1, -1]) { for (let i = 0; i < 9; i++) { const y = -31 - i * 4.4, x = -4 - i * 1.55; m.ext("z", redondo([[x - 8.5, y - 1.6], [x + 8.5, y + 1.4], [x + 8.5, y + 2.8], [x - 8.5, y - 0.2]], 0.5), Math.min(s * 12, s * 13.1), Math.max(s * 12, s * 13.1), 0.6, { bisel: 0.4 }); } m.tornillo("z", s * 12, s * 13, 2.4, [0, -21]); }
  },
  "k-device-foregrip-lagvertical": (m) => { colgar(m, -20, 20, { placa: true }); vertical(m, { y0: -9, y1: -100, r: 13.4, ondas: 3 }); },
  "k-device-foregrip-lagangulado": (m) => {
    colgar(m, -30, 30, { placa: true }); m.ext("z", redondo([[-39, -9], [39, -9], [36, -14.5], [-15, -40], [-25, -41], [-38, -30]], 3), -11.6, 11.6, 0.82, { bisel: 2.4, huecos: [redondo([[-29, -15], [14, -15], [-16, -30.5], [-28, -26]], 2.4)] });
    for (let i = 0; i < 10; i++) { const t = i / 9, x = 26 - t * 36, y = -19.7 - t * 18; m.ext("z", redondo([[x - 1, y - 1.4], [x + 1, y - 0.4], [x + 1, y + 1.6], [x - 1, y + 0.6]], 0.4), -8.4, 8.4, 0.6, { bisel: 0.4 }); } for (const s of [1, -1]) for (const [x, y] of [[-33.5, -13.5], [25, -12.6]]) m.tornillo("z", s * 11.4, s * 12.2, 1.5, [x, y]);
  },
  "k-device-foregrip-lagtope": (m) => {
    colgar(m, -20, 20, { placa: true }); m.ext("z", redondo([[-18, -9], [18, -9], [14, -17], [11, -31], [6, -35], [-1, -34], [-8, -22]], 2.4), -10.8, 10.8, 0.82, { bisel: 2, huecos: [redondo([[-6, -13.5], [9, -13.5], [6, -27], [2, -27]], 1.8)] }); for (let i = 0; i < 5; i++) { const t = i / 4, x = -9.6 + t * 8, y = -20 - t * 11.6; m.ext("z", rr(x, 1, y - 1, y + 1, 0.6, 2), -8, 8, 0.6, { bisel: 0.3 }); }
  },
  "k-muzzledevice-556-01": (m) => supresor(m, { x0: -7.8, L: 128.6, r: 13, modo: "anillos" }),
  "k-muzzledevice-556-02": (m) => supresor(m, { x0: -7.8, L: 128.6, r: 13.4, modo: "aletas" }),
  "k-muzzledevice-9-01": (m) => supresor(m, { x0: -3.3, L: 108.6, r: 13.4, modo: "liso" }),
  "k-muzzledevice-9-02": (m) => supresor(m, { x0: -3.3, L: 62, r: 17.4, modo: "aletas", b: 8 }),
  "k-muzzledevice-12ga-01": (m) => supresor(m, { x0: -10.1, L: 128.6, r: 19, modo: "anillos" }),
  "k-muzzledevice-9-03": (m) => bloque(m, { x0: -3.3, x1: 27, z: 12.4, y: 10.6, a: 6, n: 3 }),
  "k-muzzledevice-12ga-03": (m) => bloque(m, { x0: -10, x1: 70, z: 19, y: 17.4, a: 11, n: 5 }),
  "k-muzzledevice-556-03": (m) => { // apagallamas de tres puntas
    m.tor("x", [[-7.8, 6], [-7.8, 9.6], [-7, 10.2], [-1, 10.2], [0, 9.2], [6, 9.2], [7, 10.6], [12, 10.6], [14, 10.6], [14, 5]], [0, 0], 0.88); m.tor("x", [[-6, 9], [-6, 10.9], [-2, 10.9], [-2, 9]], [0, 0], 0.7, { n: 6, ang: 10 }); m.tor("x", [[14, 5.2], [-7.8, 5.2]], [0, 0], 0.2);
    for (let i = 0; i < 3; i++) m.ext("x", gajoR(6.2, 10.6, i * 120 + 14, i * 120 + 106, 8), 12, 49.8, 0.88, { bisel: 0.5, def: (x, y, z) => { const k = 1 - Math.max(0, x - 40) * 0.012; return [x, y * k, z * k]; } });
  },
  "k-muzzledevice-12ga-02": (m) => { // rompepuertas con corona
    m.tor("x", [[-10, 11], [-10, 16.4], [-9, 17.2], [4, 17.2], [6, 19], [16, 19], [16.6, 17.6], [18.6, 17.6], [19.2, 19], [40, 19], [40, 11]], [0, 0], 0.88, { n: 32 }); m.tor("x", [[40, 11], [-10, 11]], [0, 0], 0.2, { n: 32 }); m.tor("x", [[58, 12.6], [58, 19], [66, 19], [66, 12.6]], [0, 0], 0.88, { n: 32 }); m.tor("x", [[66, 12.6], [58, 12.6]], [0, 0], 0.4, { n: 32 });
    for (let i = 0; i < 6; i++) { m.ext("x", gajoR(12.6, 18.7, i * 60 + 6, i * 60 + 34, 4), 39, 59, 0.85, { bisel: 0.4 }); m.ext("x", gajoR(12.6, 18.9, i * 60, i * 60 + 42, 6), 65, 80, 0.8, { bisel: 0.5, def: (x, y, z) => { const k = x > 70 ? 1 - (x - 70) * 0.012 : 1; return [x, y * k, z * k]; } }); m.tor("x", [[8 + 0, 18.6], [8, 19.7], [9.4, 19.7], [9.4, 18.6]], [0, 0], 0.6, { n: 40, mol: 0.4 }); }
  },
  "k-charginghandle-556-01": (m) => palanca(m, { a: 23 }),
  "k-charginghandle-556-02": (m) => palanca(m, { a: 25, dos: true }),
  "k-att-reddot-lprabiertocompacto": (m) => { // microrrojo cerrado de caja
    m.garra(-21, 21, 7); m.ext("z", redondo([[-19, 6.5], [17, 6.5], [15, 15.5], [-18, 15.5]], 1), -10.5, 10.5, 0.8, { bisel: 0.8, huecos: [redondo([[-11, 9], [10, 9], [8, 13], [-10, 13]], 1.2)] });
    m.ext("x", rr(0, 14.5, 14.5, 43.5, 4), -19, 17, 0.9, { bisel: 0.8, huecos: [rr(0, 11, 18, 40, 3)] }); for (const [a, b] of [[14, 19.5], [-21, -17.5]]) m.ext("x", rr(0, 15.3, 13.9, 44.2, 4.4), a, b, 0.6, { bisel: 0.8, huecos: [rr(0, 11.2, 17.8, 40.2, 3)] });
    m.pomo("z", 14.3, 19, 7, [-2, 28]); for (const x of [-10, 1]) m.ext("z", rr(x, 4.2, 25, 32, 1.4), -16, -14.2, 0.4, { bisel: 0.5 }); for (const x of [-10, 1]) m.ext("z", rr(x, 1.8, 28.1, 28.9, 0.3, 1), -16.15, -16, 0.95, { bisel: 0 }); m.ext("z", rr(1, 0.4, 26.7, 30.3, 0.3, 1), -16.15, -16, 0.95, { bisel: 0 });
    for (const z of [-7, 0, 7]) m.ext("y", rr(-2, 11, z - 1, z + 1, 0.9, 2), 43.4, 44.1, 0.6, { bisel: 0.2 }); m.tornillo("y", 43.3, 44.6, 2.6, [12, -9]); m.tornillo("z", 14.3, 15.6, 2.4, [11, 20]); for (const z of [-12.9, 12.9]) for (const y of [16.3, 41.8]) m.tornillo("x", -20.8, -21.4, 0.95, [y, z]);
    return rr(0, 11.6, 17.4, 40.6, 3.2);
  },
  "k-att-reddot-lprabiertogrande": (m) => { // réflex abierto con aletas
    m.garra(-27, 27, 7); m.ext("z", redondo([[-28, 6.5], [27, 6.5], [27, 13], [18, 17], [-9, 17], [-15, 14.5], [-28, 14.5]], 1.2), -14, 14, 0.88, { bisel: 1 });
    const d = pr({ y: 33, k: 0.13 }); m.ext("x", rr(0, 17, 14.5, 51.5, 7), -5, 6, 0.8, { bisel: 0.9, huecos: [rr(0, 14, 18.5, 48.5, 5.5)], def: d }); m.ext("x", rr(0, 17.7, 30, 52.2, 7), 1, 7.5, 0.6, { bisel: 0.7, huecos: [rr(0, 14.6, 26, 49, 5.5)].map((h) => h.map(([a, b]) => [a, Math.max(b, 30.8)])), def: d });
    for (const s of [1, -1]) { m.ext("z", redondo([[-17, 13], [20, 13], [14, 24], [9, 44], [2, 44], [-6, 26]], 1.4), Math.min(s * 14.2, s * 18), Math.max(s * 14.2, s * 18), 0.88, { bisel: 0.7, huecos: [redondo([[-4, 19], [7, 19], [4, 32], [0, 32]], 1.2)] }); for (const x of [-11, 14]) m.tornillo("z", s * 17.8, s * 18.9, 1.7, [x, 15.6]); }
    m.pomo("y", 14.3, 16.3, 6.4, [-21, 0], 0.65); for (const z of [-10.5, 10.5]) m.ext("y", rr(-22, 3.6, z - 2.4, z + 2.4, 1.2), 14.2, 15.8, 0.4, { bisel: 0.4 }); m.ext("x", rr(0, 4.2, 16.5, 19.2, 1), -9, -5, 0.5, { bisel: 0.5 }); m.pomo("z", -13.8, -17, 4.4, [-22, 10.4], 0.7, { n: 24 }); for (const x of [2, 8, 14, 20]) m.ext("z", rr(x, 1.5, 9, 12.2, 0.6, 1), 13.8, 14.6, 0.5, { bisel: 0.2 });
    return [rr(0, 14.6, 18, 49, 5.8), d];
  },
  "k-att-holographic-lholocaja": (m) => { // holográfica grande con jaula
    m.garra(-40, 38, 8); m.ext("z", redondo([[-45, 7.5], [40, 7.5], [40, 17], [33, 22.5], [-15, 22.5], [-20, 25], [-45, 23]], 1.4), -17, 17, 0.88, { bisel: 1.2 });
    const d = (x, y, z) => [x > 0 ? x - ((y - 20) * 0.24 * x) / 30 : x, y, z]; m.ext("x", rr(0, 19.6, 19, 63.5, 5), -14, 30, 0.8, { bisel: 0.9, huecos: [rr(0, 17, 23, 60.8, 3.5)], def: d }); m.ext("x", rr(0, 20.2, 19, 64.1, 5.4), -16, -11.5, 0.55, { bisel: 0.7, huecos: [rr(0, 17.1, 22.8, 60.9, 3.5)] });
    for (const s of [1, -1]) { m.ext("z", redondo([[-9, 19], [27, 19], [20, 54], [14, 59], [-5, 59], [-9, 54]], 1.8), Math.min(s * 19.2, s * 22), Math.max(s * 19.2, s * 22), 0.9, { bisel: 0.8, huecos: [redondo([[-4, 30], [18, 30], [15, 48], [-4, 48]], 1.8)] }); for (const [x, y] of [[-5.5, 23.5], [21.5, 23.5], [-5, 55], [12.5, 55]]) m.tornillo("z", s * 21.8, s * 22.8, 1.6, [x, y]); for (const x of [-30, -23]) m.tornillo("z", s * 16.8, s * 18, 2.2, [x, 15]); m.pomo("z", s * 16.8, s * 21, 6.6, [32, 14.6]); m.ext("z", rr(4, 14, 11, 16, 1), Math.min(s * 16.8, s * 17.7), Math.max(s * 16.8, s * 17.7), 0.7, { bisel: 0.4 }); }
    for (const z of [-7.5, 7.5]) m.ext("x", rr(z, 5, 12, 19, 1.8), -47, -44.6, 0.4, { bisel: 0.6 }); m.ext("x", rr(0, 1.1, 13, 18, 0.8, 2), -46, -44.6, 0.5, { bisel: 0.3 }); for (let i = 0; i < 4; i++) m.ext("y", rr(-24 - i * 5, 1.4, -11, 11, 1, 2), 23.4, 25 - i * 0.35, 0.6, { bisel: 0.4 });
    return rr(0, 17.6, 22.4, 61.4, 3.8);
  },
  "k-att-holographic-lholocompacta": (m) => { // holográfica de una pieza, ochavada
    m.garra(-28, 28, 7); m.ext("z", redondo([[-30, 6.5], [30, 6.5], [30, 15], [24, 20], [-22, 20], [-30, 15.5]], 1.2), -15, 15, 0.88, { bisel: 1 });
    const d = (x, y, z) => [x < 0 ? x + Math.max(0, y - 34) * 0.35 : x - (y - 18) * 0.1, y, z]; m.ext("x", gajo(17.6, 16.5, 54.5, 8), -19, 27, 0.9, { bisel: 0.9, huecos: [gajo(14.6, 20.5, 51.5, 6.6)], def: d });
    for (const s of [1, -1]) { for (const y of [28, 33, 38, 43]) m.ext("z", rr(5 - (y - 28) * 0.1, 11, y - 1, y + 1, 0.9, 2), Math.min(s * 17.4, s * 18.7), Math.max(s * 17.4, s * 18.7), 0.6, { bisel: 0.4 }); m.tornillo("z", s * 14.8, s * 16, 2, [-24, 12]); m.ext("z", redondo([[-13, 13], [16, 13], [20, 22], [-13, 22]], 1.4), Math.min(s * 14.6, s * 17), Math.max(s * 14.6, s * 17), 0.8, { bisel: 0.7 }); }
    m.pomo("z", 14.8, 20, 5.6, [23, 12.6]); for (const z of [-6, 6]) m.ext("x", rr(z, 4.2, 9, 13.6, 1.4), -31.6, -29.6, 0.4, { bisel: 0.5 }); for (const x of [-4, 1, 6, 11, 16]) m.ext("y", rr(x, 1.3, -7, 7, 1, 2), 54.3, 55.3, 0.55, { bisel: 0.3 });
    return gajo(15.2, 19.9, 52.1, 6.8);
  },
  "k-att-magnified-lacog4x": (m) => { acog(m, { x0: -72, x1: 72, y: 40, k: 1, h: 9 }); return circulo(0, 40, 12.4, 24); },
  "k-att-magnified-lacogcompacto3x": (m) => { acog(m, { x0: -60, x1: 56, y: 36, k: 0.86, h: 8 }); return circulo(0, 36, 10.8, 24); },
  "k-att-magnified-lprisma2x": (m) => { prisma(m, { x0: -45, x1: 40, y: 37, h: 8 }); return circulo(0, 37, 14.6, 24); },
  "k-att-magnified-lprisma3xconpunto": (m) => { prisma(m, { x0: -48, x1: 50, y: 37, h: 8, punto: true }); return circulo(0, 37, 14.6, 24); },
  "k-att-magnified-ltermica": (m) => {
    m.garra(-46, 46, 10); m.ext("z", [[-44, 9.5], [44, 9.5], [38, 16], [-38, 16]], -11, 11, 0.8, { bisel: 0.8 }); m.ext("x", espejo([[13, 14], [22, 20], [23.5, 30], [23.5, 62], [16, 73], [0, 74]]).filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]), -52, 50, 0.88, { bisel: 1.6, huecos: [circulo(0, 45, 17)] });
    tubo(m, [[-75, 18.6], [-73, 21], [-66, 19], [-60, 18.4], [-51, 18.4]], [[-75, 16.4], [-51, 15]], 45, 0, 0.5); for (const x of [-64, -60, -56]) anillo(m, x, x + 2.4, 19.6, 18, 45, 0, 0.45, { mol: 0, n: 28 }); tubo(m, [[49, 22], [54, 22], [55, 23], [70, 23], [71, 24], [74, 24], [75, 23]], [[49, 17], [66, 19], [75, 20.5]], 45); anillo(m, 57, 68, 24.4, 22, 45, 0, 0.6, { n: 48, mol: 0.7 });
    for (const s of [1, -1]) { for (let i = 0; i < 8; i++) m.ext("z", rr(8 + i * 5, 1.2, 44, 62, 1, 2), Math.min(s * 23, s * 25.4), Math.max(s * 23, s * 25.4), 0.65, { bisel: 0.4 }); for (const [x, y] of [[-47, 24], [45, 24], [-47, 61], [45, 34]]) m.tornillo("z", s * 23, s * 24.3, 1.7, [x, y]); }
    m.ext("z", rr(-25, 16, 27, 56, 2.5), 23.2, 24.8, 0.7, { bisel: 0.7 }); m.ext("z", rr(-12, 2.2, 36, 47, 1), 24.6, 26.4, 0.5, { bisel: 0.5 }); m.ext("z", rr(-25, 14, 34, 54, 2), -24.6, -23.2, 0.7, { bisel: 0.6 }); for (const y of [39, 49]) m.pomo("z", -24.4, -26.8, 3.4, [-31, y], 0.6, { n: 20 }); m.ext("z", rr(-18, 5, 38, 50, 1), -25, -24.4, 0.3, { bisel: 0.2 });
    for (const x of [-34, -23, -12]) m.tor("y", [[73, 0], [73, 4], [76, 4], [77, 3], [77, 0]].map((p) => p), [x, 0], 0.4, { n: 20 }); m.ext("y", rr(-23, 18, -6.5, 6.5, 2.5), 73.2, 74.8, 0.7, { bisel: 0.5 }); m.dientes(8, 44, 73.4, 6);
    return circulo(0, 45, 16.4, 28);
  },
  "k-att-reddot-lprtubo30": (m) => { // punto rojo de tubo con anilla
    const y = 47; tubo(m, [[-35, 15.6], [-34.2, 16.8], [-24, 16.8], [-23, 15.4], [23, 15.4], [24, 16.8], [34.2, 16.8], [35, 15.8]], [[-35, 14.2], [35, 14.2]], y); anillo(m, -33, -26, 17.5, 16, y); anillo(m, 28, 33, 17.5, 16, y, 0, 0.6, { mol: 0 });
    m.ext("x", circulo(0, y, 18.4, 32), -8, 8, 0.8, { bisel: 0.7, huecos: [circulo(0, y, 15.2, 32)] }); for (const s of [1, -1]) { m.ext("x", rr(s * 20, 3, y - 5, y + 5, 1), -8, 8, 0.8, { bisel: 0.7 }); for (const x of [-4, 4]) m.tornillo("y", y + 4.8, y + 6.4, 1.9, [x, s * 20.6]); m.ext("x", rr(s * 21.2, 2, y - 0.35, y + 0.35, 0.3, 1), -8.2, 8.2, 0.15, { bisel: 0 }); }
    m.ext("z", redondo([[-17, 7], [17, 7], [9, 17], [8, 32.5], [-8, 32.5], [-9, 17]], 1.6), -8.5, 8.5, 0.85, { bisel: 1, huecos: [redondo([[-7.5, 10], [7.5, 10], [4.5, 18], [4.5, 26], [-4.5, 26], [-4.5, 18]], 1.4)] }); m.garra(-20, 20, 7.5);
    m.pomo("y", y + 14.6, y + 20.5, 5.6, [15, 0]); m.pomo("z", -14.6, -20, 5.6, [15, y]); m.pomo("z", 14.6, 22, 7.6, [-16, y]); m.ext("x", rr(0, 4, y + 14, y + 17.6, 1.2), -24, -9, 0.8, { bisel: 0.7 });
    return circulo(0, y, 14.8, 28);
  },
  "k-att-reddot-lprtuboalto": (m, e) => { // microrrojo sobre pie calado (antes, 16 mm más alto sobre un taco macizo)
    const y = 46; e.lens = [0.0025, 0.046, 0]; tubo(m, [[-30, 14.2], [-29, 15.4], [-20, 15.4], [-19, 14.6], [22, 14.6], [23, 15.6], [34, 15.6], [35, 14.6]], [[-30, 13], [35, 13]], y); anillo(m, -28.5, -21, 16, 15, y); m.ext("x", gajo(15.6, y - 17, y + 16.4, 8), -14, 20, 0.88, { bisel: 1, huecos: [circulo(0, y, 14)] });
    m.pomo("z", 15.4, 23, 8.4, [2, y], 0.7, { n: 40 }); m.pomo("y", y + 16, y + 20.4, 5.4, [2, 0]); m.pomo("z", -15.4, -19.4, 5.4, [2, y]); for (const s of [1, -1]) for (const x of [-11, 17]) m.tornillo("z", s * 15.4, s * 16.4, 1.4, [x, y - 6]);
    m.ext("z", redondo([[-20, 6.5], [22, 6.5], [18, 30], [-12, 30]], 1.4), -9, 9, 0.85, { bisel: 1, huecos: [redondo([[-14, 10], [2, 10], [-8.5, 25]], 1.2), redondo([[6, 10], [16.5, 10], [14, 25.5], [-4, 25.5]], 1.2)] }); m.garra(-22, 24, 7.5); return circulo(0, y, 13.6, 28);
  },
  "k-att-reddot-lpuntorojolupa": (m) => { // microrrojo y lupa abatida a un lado
    const y = 47; tubo(m, [[-6, 14.6], [-5, 15.8], [3, 15.8], [4, 15], [42, 15], [43, 16], [53, 16], [54, 15]], [[-6, 13.4], [54, 13.4]], y); m.ext("x", gajo(16, y - 17, y + 16.8, 8), 8, 40, 0.88, { bisel: 1, huecos: [circulo(0, y, 14.4)] }); m.pomo("z", 15.8, 22, 7.6, [24, y]); m.pomo("y", y + 16.4, y + 20.5, 5.2, [24, 0]); anillo(m, 44.5, 51, 16.6, 15.4, y);
    m.ext("z", redondo([[8, 7], [44, 7], [38, 31], [12, 31]], 1.4), -9, 9, 0.85, { bisel: 1, huecos: [redondo([[15, 11], [37, 11], [33.5, 25], [17, 25]], 1.4)] }); m.garra(4, 50, 8); m.garra(-60, -12, 8);
    m.ext("z", redondo([[-54, 7], [-18, 7], [-21, 24], [-51, 24]], 1.4), -9.5, 9.5, 0.85, { bisel: 1 }); m.tor("x", [[-54, 0], [-54, 4.4], [-18, 4.4], [-18, 0]], [22, -12], 0.65, { n: 20 }); for (const x of [-50, -36, -22]) anillo(m, x - 3, x + 3, 5.6, 0, 22, -12, 0.8, { mol: 0, n: 20 });
    m.ext("x", redondo([[-9, 17], [-14, 18], [-25, 34], [-20, 38]], 1), -46, -26, 0.8, { bisel: 0.8 }); m.ext("x", circulo(-34, y, 17, 28), -44, -28, 0.8, { bisel: 0.7, huecos: [circulo(-34, y, 13.6, 28)] }); tubo(m, [[-68, 14], [-67, 15.4], [-55, 15.4], [-54, 14], [-24, 14], [-22, 15.6], [-13, 15.6], [-12, 14.6]], [[-68, 11.4], [-12, 12.4]], y, -34); anillo(m, -66, -57, 16, 15, y, -34); m.pomo("y", y + 16, y + 20, 5, [-36, -34]); m.tornillo("z", 9.3, 11, 3, [-36, 16]);
    return circulo(0, y, 14, 28);
  },
  "k-att-suppressor-lbosupresorcorto": (m) => supresor(m, { L: 145, r: 17.7, modo: "anillos" }),
  "k-att-suppressor-lbosupresorlargo": (m) => supresor(m, { L: 205, r: 19.4, modo: "liso" }),
  "k-att-suppressor-lp4supapb": (m) => supresor(m, { L: 200, r: 16.5, modo: "canas" }),
  "k-att-suppressor-lp5supmg338": (m) => supresor(m, { L: 96, r: 16.4, modo: "aletas" }),
};
for (const [id, f] of Object.entries(M)) {
  const e = MAN.kit.find((k) => k.id === id), ps = parse(readFileSync(DIR + e.file)), kit = ps.find((p) => p.role !== "lens"), lens = ps.find((p) => p.role === "lens"), m = modelo(), v = f(m, e), out = [{ ...kit, P: m.T.P, N: m.T.N, C: { d: m.T.C, k: 3 }, idx: m.T.P.map((_, i) => i).slice(0, m.T.P.length / 3) }];
  if (lens) { const [poly, def] = Array.isArray(v[0][0]) ? v : [v], x0 = e.lens[0] * 1000, c = lens.C ? [0, 1, 2].map((q) => lens.C.d[q]) : [1, 1, 1], g = modelo(); g.ext("x", poly, x0, x0 + 0.2, c, { bisel: 0, def }); out.push({ ...lens, P: g.T.P, N: g.T.N, C: { d: g.T.C, k: 3 }, idx: g.T.P.map((_, i) => i).slice(0, g.T.P.length / 3) }); }
  writeFileSync(DIR + e.file, build(out)); const b = boxOf(out); e.bounds = { min: b.lo.map(r4), max: b.hi.map(r4) }; if (e.profile) e.profile = profile(out, e.profile.top?.length ?? 16); const n = Math.round(out.reduce((a, p) => a + p.idx.length / 3, 0)); console.log(id, e.triangles, "->", n, JSON.stringify(e.bounds)); e.triangles = n;
}
{ // Punto rojo de la MG338: dientes de raíl, tornillos y tapas que quedaron en el aire al recortar el arma de la que salió.
  const e = MAN.kit.find((k) => k.id === "k-att-reddot-lp5prmg338"), ps = parse(readFileSync(DIR + e.file)), p = ps.find((q) => q.role !== "lens"), pad = Array.from({ length: p.P.length / 3 }, (_, i) => i), ra = (i) => { while (pad[i] !== i) i = pad[i] = pad[pad[i]]; return i; }, K = new Map();
  for (const i of p.idx) { const k = [0, 1, 2].map((c) => Math.round(p.P[i * 3 + c] * 2e4)).join(); if (K.has(k)) pad[ra(i)] = ra(K.get(k)); else K.set(k, i); } for (let t = 0; t < p.idx.length; t += 3) { pad[ra(p.idx[t])] = ra(p.idx[t + 1]); pad[ra(p.idx[t + 1])] = ra(p.idx[t + 2]); }
  const B = new Map(); for (const i of p.idx) { const r = ra(i); let b = B.get(r); if (!b) B.set(r, (b = { lo: [9, 9, 9], hi: [-9, -9, -9], n: 0 })); b.n++; for (let c = 0; c < 3; c++) { const x = p.P[i * 3 + c]; b.lo[c] = Math.min(b.lo[c], x); b.hi[c] = Math.max(b.hi[c], x); } }
  const L = [...B], ok = new Set([L.reduce((a, b) => (b[1].n > a[1].n ? b : a))[0]]); for (let mas = true; mas; ) { mas = false; for (const [r, b] of L) if (!ok.has(r) && L.some(([q, a]) => ok.has(q) && [0, 1, 2].every((c) => a.lo[c] < b.hi[c] + 0.0006 && b.lo[c] < a.hi[c] + 0.0006))) { ok.add(r); mas = true; } }
  const fuera = (r) => { const b = B.get(r); return !ok.has(r) || b.lo[0] > 0.043 || b.lo[0] < -0.0715 || (b.n === 72 && b.hi[1] < 0.0173 && b.hi[0] - b.lo[0] < 0.011) || (b.hi[0] < -0.03 && b.lo[1] > 0.0365); }, n0 = p.idx.length / 3; p.idx = p.idx.filter((_, i) => !fuera(ra(p.idx[i - (i % 3)])));
  if (p.idx.length / 3 !== n0) { writeFileSync(DIR + e.file, build(ps)); const b = boxOf(ps); e.bounds = { min: b.lo.map(r4), max: b.hi.map(r4) }; if (e.profile) e.profile = profile(ps, e.profile.top?.length ?? 16); e.triangles = Math.round(ps.reduce((a, q) => a + q.idx.length / 3, 0)); console.log(e.id, n0, "->", p.idx.length / 3); }
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
