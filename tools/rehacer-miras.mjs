#!/usr/bin/env node
// Miras, supresores y palancas de montar del kit que eran cajas y tubos lisos (o cortados), hechos de nuevo por código en el mismo sitio: la lente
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
const supresor = (m, { L, r, y = 0, modo }) => {
  const b = 18, P = [[0, 0], [0, r * 0.62], [1, r * 0.68], [b - 3, r * 0.68], [b - 2, r * 0.8], [b, r * 0.94], [b + 2, r]], F = L - 8, f = (x, w, d) => P.push([x, r], [x + 0.4, r - d], [x + w, r - d], [x + w + 0.4, r]);
  if (modo === "anillos") for (let x = b + 10; x < F - 8; x += 11) f(x, 2.4, 1.1); else if (modo === "aletas") { for (let x = b + 5; x < F - 4; x += 5.4) f(x, 2.4, 2.4); } else { for (const x of [b + 8, b + 11.5, b + 15]) f(x, 1.6, 0.8); for (const x of [F - 18, F - 14.5, F - 11]) f(x, 1.6, 0.8); }
  P.push([F, r], [F + 0.5, r - 0.9], [F + 2, r - 0.9], [F + 2.5, r - 0.2], [L - 1.2, r - 0.2], [L, r - 1.6], [L, r * 0.55]); m.tor("x", P, [y, 0], 0.9, { n: 32 }); m.tor("x", [[L, r * 0.55], [L - 2, r * 0.5], [L - 2, 5.6]], [y, 0], 0.6, { n: 32 }); m.tor("x", [[L - 2, 5.6], [L - 24, 5.6], [L - 24, 0]], [y, 0], 0.15, { n: 32 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; m.tor("x", [[L - 0.1, 1.5], [L + 0.05, 1.5], [L + 0.05, 0]], [y + Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76], 0.15, { n: 10 }); }
  m.tor("x", [[4, r * 0.6], [4, r * 0.72], [12, r * 0.72], [12, r * 0.6]], [y, 0], 0.7, { n: 6, ang: 10 });
  if (modo === "liso") for (let i = 0; i < 3; i++) for (const s of [1, -1]) m.ext("z", rr(L * 0.38 + i * L * 0.13, L * 0.05, y - 2.2, y + 2.2, 2.1, 4), Math.min(s * (r - 0.6), s * (r + 0.35)), Math.max(s * (r - 0.6), s * (r + 0.35)), 0.55, { bisel: 0.2 });
};
/** Palanca de montar en T: vástago, cruceta y cerrojos estriados (uno, o uno por lado). */
const palanca = (m, { a, dos }) => {
  m.ext("y", redondo([[4, -5.4], [113, -5.4], [117, -3.4], [117, 3.4], [113, 5.4], [4, 5.4]], 0.8), -6.4, -1.2, 0.85, { bisel: 0.6 }); m.ext("y", rr(62, 40, -2.4, 2.4, 2, 3), -1.4, -0.9, 0.5, { bisel: 0.1 });
  m.ext("y", redondo([[-10, -7], [-6, -a + 3], [3, -a], [8, -a + 5], [9, -6], [18, -5], [18, 5], [9, 6], [8, a - 5], [3, a], [-6, a - 3], [-10, 7]], 1.4), -5.6, 3, 0.88, { bisel: 1 });
  for (const s of dos ? [-1, 1] : [-1]) { const q = (P) => (s > 0 ? P : P.map(([x, z]) => [x, -z]).reverse()); m.ext("y", redondo(q([[-8, 9], [6, 9], [10, a - 7], [8, a + 3], [-3, a + 4], [-8, a - 3]]), 1.2), -4.6, 4.4, 0.7, { bisel: 0.9 }); for (let i = 0; i < 5; i++) m.ext("y", rr(-3.4 + i * 2.6, 0.7, Math.min(s * (a + 2), s * (a + 4.6 - i * 0.25)), Math.max(s * (a + 2), s * (a + 4.6 - i * 0.25)), 0.5, 2), -3.6, 3.4, 0.6, { bisel: 0.25 }); m.tornillo("y", 4.2, 5, 1.9, [1, s * 13], 0.9); }
  if (!dos) for (let i = 0; i < 4; i++) m.ext("y", rr(-3 + i * 2.6, 0.7, a - 1, a + 0.8, 0.5, 2), -4, 2, 0.6, { bisel: 0.25 }); for (const z of [-4, 0, 4]) m.ext("x", rr(z, 0.7, -3.6, 1.4, 0.5, 2), -10.7, -9.6, 0.5, { bisel: 0.2 });
};
const M = {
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
