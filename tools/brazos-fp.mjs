#!/usr/bin/env node
// Malla de los brazos en primera persona (guante táctico y manga), sobre el esqueleto de `brazo_v2_*.glb`, que NO se toca:
// mismos huesos, mismas medidas. La forma se modela por distancias (tools/lib/sdf.mjs), se reduce a la malla del juego y el
// detalle fino (costuras, pliegues, refuerzos, correa) se hornea en dos texturas compartidas por los dos brazos.
//   node tools/brazos-fp.mjs            → assets/equipo3d/brazo_v2_{R,L}.glb
//   node tools/brazos-fp.mjs --texturas → además brazo_v2_{color,normal}.webp (con el Chromium de Playwright)
// Marco de trabajo = hueso `hand` de la derecha: +X índice, +Y dedos, +Z palma (metros, muñeca en el origen).
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import * as THREE from "three";
import { bola, caja, clamp, cono, elipse, gradiente, lerp, mallar, quita, suave, une } from "./lib/sdf.mjs";
import { reducir, soldar, componentes, quedarse, compactar } from "./lib/malla.mjs";

const DIR = "assets/equipo3d/", MUNECA = 0.57, TRI_GUANTE = +(process.env.TRI ?? 2420), LADO = 1024;
// ---------------------------------------------------------------- esqueleto
const DEDOS = [["index", 0.0336, [0.046, 0.028, 0.022], [0.0104, 0.0099, 0.0092, 0.0082]], ["middle", 0.0113, [0.048, 0.03, 0.023], [0.0106, 0.0101, 0.0093, 0.0083]], ["ring", -0.0112, [0.046, 0.029, 0.022], [0.0103, 0.0098, 0.0091, 0.0081]], ["pinky", -0.0328, [0.036, 0.024, 0.019], [0.0095, 0.0090, 0.0084, 0.0075]]];
const NUD = 0.088, PULGAR = { p: new THREE.Vector3(0.03, 0.02, 0.006), q: [new THREE.Quaternion(0.123, -0.045, -0.339, 0.932), new THREE.Quaternion(0.011, 0.017, 0.061, 0.998), new THREE.Quaternion(0.01, 0.02, 0.067, 0.998)].map((q) => q.normalize()), L: [0.042, 0.032, 0.0255], r: [0.0150, 0.0118, 0.0106, 0.0088] };
const TH = (() => { const M = new THREE.Matrix4().compose(PULGAR.p, PULGAR.q[0], new THREE.Vector3(1, 1, 1)), o = []; for (let k = 0; k < 3; k++) { o.push(M.clone()); M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, PULGAR.L[k], 0), PULGAR.q[k + 1] ?? new THREE.Quaternion(), new THREE.Vector3(1, 1, 1))); } o.push(M); return o; })();
const tp = TH.map((m) => new THREE.Vector3().setFromMatrixPosition(m).toArray()), TI = TH.map((m) => m.clone().invert());
// ---------------------------------------------------------------- forma del guante
const dedo = DEDOS.map(([, x, L, r]) => {
  const y1 = NUD + L[0], y2 = y1 + L[1], y3 = y2 + L[2] - r[3];
  const a = cono([x, NUD, 0], [x, y1, 0], r[0], r[1]), b = cono([x, y1, 0], [x, y2, 0], r[1], r[2]), c = cono([x, y2, 0], [x, y3, -0.0004], r[2], r[3]);
  const n1 = bola([x, y1 - 0.001, -0.0013], r[1] + 0.0003), n2 = bola([x, y2 - 0.001, -0.0011], r[2] + 0.0002), ye = elipse([x, (y2 + y3) / 2 + 0.001, 0.0016], [r[2] - 0.0004, 0.0125, r[2] - 0.0002]), pu = elipse([x, (NUD + y1) / 2 + 0.003, 0.0014], [r[0] - 0.0004, 0.0165, r[0] - 0.0001]);
  return (X, Y, Z) => { const d = une(Math.min(a(X, Y, Z), b(X, Y, Z)), c(X, Y, Z), 0.002); return une(une(une(d, n1(X, Y, Z), 0.004), n2(X, Y, Z), 0.004), Math.min(ye(X, Y, Z), pu(X, Y, Z)), 0.005); };
});
const meta = DEDOS.map(([, x, , r], i) => cono([x * 0.62, 0.012, 0.0005], [x, NUD - 0.002, -0.0004], 0.0148, r[0] + 0.0013 - (i === 3 ? 0.0004 : 0)));
const tenar = cono([0.017, 0.008, 0.0045], tp[1], 0.0165, 0.0122), pg = [cono(tp[1], tp[2], 0.0119, 0.0107), cono(tp[2], tp[3].map((v, i) => lerp(tp[2][i], v, 0.68)), 0.0107, 0.0092)], pgNudo = bola(tp[2], 0.0111);
const hipo = cono([-0.0205, 0.012, 0.0035], [-0.0315, 0.068, 0.0035], 0.0158, 0.0112), membrana = cono([0.031, 0.05, 0.001], [0.0345, 0.079, 0.0005], 0.0105, 0.0095);
const hueco = elipse([0.002, 0.05, 0.026], [0.017, 0.032, 0.0155]);
/** Muñeca y manguito (dentro de la manga): sección ovalada. */
const PUNO = [[-0.07, 0.0345, 0.0275], [-0.03, 0.0325, 0.0255], [-0.004, 0.0297, 0.0225], [0.018, 0.0315, 0.0215], [0.03, 0.033, 0.018]];
const enTabla = (T, v) => { if (v <= T[0][0]) return T[0].slice(1); for (let i = 1; i < T.length; i++) if (v <= T[i][0]) { const t = suave(T[i - 1][0], T[i][0], v); return T[i].slice(1).map((q, k) => lerp(T[i - 1][k + 1], q, t)); } return T.at(-1).slice(1); };
const manguito = (x, y, z) => { const [a, b] = enTabla(PUNO, y), k = Math.hypot(x / a, z / b), g = Math.hypot(x / (a * a), z / (b * b)) || 1e-6; return Math.max(k > 1e-4 ? k * (k - 1) / g : -b, y - 0.02, -0.07 - y); };
const pulgar = (x, y, z) => une(une(pg[0](x, y, z), pg[1](x, y, z), 0.002), pgNudo(x, y, z), 0.004);
const palma = (x, y, z) => { let d = meta[0](x, y, z); for (let i = 1; i < 4; i++) d = une(d, meta[i](x, y, z), 0.013); d = une(d, hipo(x, y, z), 0.013); d = quita(d, hueco(x, y, z), 0.012); d = une(d, membrana(x, y, z), 0.012); d = une(d, tenar(x, y, z), 0.016); return une(d, manguito(x, y, z), 0.018); };
const guante = (x, y, z) => { let d = palma(x, y, z); let f = Infinity; for (const g of dedo) f = une(f, g(x, y, z), 0.0025); d = une(d, f, 0.007); return une(d, pulgar(x, y, z), 0.007); };
// Protección de nudillos: una pieza moldeada con un lóbulo por nudillo, asentada sobre el dorso.
const GUARDA = (() => {
  const lob = DEDOS.map(([, x], i) => caja([x * 0.985, 0.0745 - (i === 3 ? 0.005 : i === 0 ? 0.002 : 0), -0.0105], [0.0092 - (i === 3 ? 0.0009 : 0), 0.0128 - (i === 3 ? 0.0014 : 0), 0.0062], 0.0052));
  const puente = (x, y, z) => Math.max(guante(x, y, z) - 0.0024, Math.abs(y - 0.066 + 1.1 * x * x * 4) - 0.0065, Math.abs(x + 0.0005) - 0.0385, z + 0.002);
  return (x, y, z) => { let l = Infinity; for (const q of lob) l = une(l, q(x, y, z), 0.0016); return une(l, puente(x, y, z), 0.003); };
})();
// ---------------------------------------------------------------- manga
/** Medio ancho, medio alto por distancia al hombro (cae sobre la mano por fuera del manguito). */
const MANGA = [[-0.03, 0.054, 0.047], [0.12, 0.054, 0.0475], [0.22, 0.052, 0.0465], [0.3, 0.051, 0.046], [0.37, 0.0495, 0.0435], [0.45, 0.0455, 0.039], [0.51, 0.0425, 0.0352], [0.532, 0.0412, 0.0338], [0.556, 0.0398, 0.0322]];
const FIN = 0.553;
const ruido = (a, b, s = 1) => { const h = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q); }, i = Math.floor(a), j = Math.floor(b), u = suave(0, 1, a - i), v = suave(0, 1, b - j); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v) * 2 - 1; };
/** Pliegue de tela: cresta redonda y valle estrecho. */
const pliegue = (f) => { const c = Math.abs(((f % 1) + 1) % 1 - 0.5) * 2; return 1 - 2 * Math.pow(c, 2.4); };
/** Relieve de la manga (metros) en (s, ángulo): bolsas en el codo, espiral floja en el antebrazo y tela amontonada en el puño. */
function arrugas(s, a) {
  const w = ruido(Math.cos(a) * 0.9 + 7, s * 12, 2) * 0.32 + ruido(Math.sin(a) * 1.1 + 3, s * 19, 5) * 0.18, amp = 0.72 + 0.28 * ruido(Math.cos(a) + 4, Math.sin(a) + s * 21, 9);
  const codo = Math.exp(-(((s - 0.3) / 0.045) ** 2)) * (0.35 + 0.65 * Math.max(0, Math.cos(a + 0.4))), ant = suave(0.325, 0.37, s) * (1 - suave(0.46, 0.5, s)), pu = suave(0.47, 0.497, s) * (1 - suave(0.526, 0.532, s)), br = 1 - suave(0.2, 0.27, s);
  // (en el antebrazo la tela tira en diagonal, del codo a la muñeca: dos pliegues largos que se cruzan con otros más cortos)
  return codo * 0.0034 * pliegue(s * 31 + 0.3 * Math.sin(a) + w) * amp + ant * (0.0017 * pliegue(s * 9 + a / Math.PI + w) + 0.0009 * pliegue(s * 21 - a / (2 * Math.PI) * 2 + w * 1.4)) * amp + pu * 0.0026 * pliegue(s * 47 + 0.16 * Math.sin(a * 2 + 1) + w * 0.6) * (0.55 + 0.45 * amp) + br * 0.002 * pliegue(s * 11 + 0.6 * Math.sin(a) + w);
}
/** Coderas y canesú del antebrazo: tela doble cosida por debajo (la cara que roza), con pespunte en el borde. */
function REFUERZO(s, a) { const u = Math.abs(Math.atan2(Math.sin(a - Math.PI * 0.5), Math.cos(a - Math.PI * 0.5))) * 0.045, e = Math.max(u - 0.046, Math.abs(s - 0.405) - 0.1025, (u - 0.046 + Math.abs(s - 0.405) - 0.1025 + 0.012) * 0.707); return { e, d: 0.0008 * suave(0, -0.001, e) - 0.0006 * Math.exp(-(((e + 0.0034) / 0.0005) ** 2)) }; }
/** Detalle que solo va a la textura: dobladillo, costuras y tejido. */
function mangaFina(s, a) {
  let d = arrugas(s, a);
  if (s > 0.531) d += 0.0011 * suave(0.531, 0.5325, s) * (1 - suave(0.5525, 0.5535, s));            // dobladillo del puño
  for (const c of [0.5355, 0.549]) d -= 0.0005 * Math.exp(-(((s - c) / 0.0006) ** 2));
  const r = 0.045; for (const c of [Math.PI * 0.62, -Math.PI * 0.62]) { const u = Math.atan2(Math.sin(a - c), Math.cos(a - c)) * r; d += 0.0007 * Math.exp(-((u / 0.0021) ** 2)) - 0.0006 * Math.exp(-(((Math.abs(u) - 0.0032) / 0.0006) ** 2)); }
  if (s > 0.345 && s < 0.349) d -= 0.0005 * Math.exp(-(((s - 0.347) / 0.0006) ** 2));
  return d + 0.00016 * ruido(s * 420, a * 24, 3) + 0.00006 * (Math.max(0, Math.cos(s * 2 * Math.PI / 0.0075)) ** 10 + Math.max(0, Math.cos(a * 36)) ** 10) + REFUERZO(s, a).d;
}
const mangaP = (s, a, d) => { const [w, h] = enTabla(MANGA, s), c = Math.cos(a), n = Math.sin(a), L = Math.hypot(c / w, n / h), nx = c / w / L, nz = n / h / L; return [w * c + nx * d, s - MUNECA, h * n + nz * d]; };
const mangaN = (f, s, a) => { const e = 6e-4, p = (q, b) => mangaP(q, b, f(q, b)), A = p(s + e, a), B = p(s - e, a), C = p(s, a + e / 0.045), D = p(s, a - e / 0.045); const u = [0, 1, 2].map((k) => A[k] - B[k]), v = [0, 1, 2].map((k) => C[k] - D[k]), n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = -Math.hypot(...n); return n.map((x) => x / l); };
// ---------------------------------------------------------------- detalle del guante (solo textura)
const gr = (u, w) => Math.exp(-((u / w) ** 2));
/** Dónde cae un punto: dedo (0–3), pulgar (4) o palma (5), con su altura y su giro alrededor del dedo (0 = dorso). */
function zona(x, y, z) {
  const dp = palma(x, y, z), dt = pulgar(x, y, z); let f = 5, d = dp;
  if (dt < d) { d = dt; f = 4; } dedo.forEach((g, i) => { const q = g(x, y, z); if (q < d) { d = q; f = i; } });
  if (f < 4) { const [, X, L] = DEDOS[f]; return { f, t: y - NUD, a: Math.atan2(x - X, -z), L }; }
  if (f === 4) { const k = 1, v = new THREE.Vector3(x, y, z).applyMatrix4(TI[k]); return { f, t: v.y + PULGAR.L[0], a: Math.atan2(v.x, -v.z), L: PULGAR.L }; }
  return { f, t: y, a: 0, L: null };
}
/** Relieve (metros, hacia fuera) y material ([color, k]) en un punto de la superficie. */
const COL = { tela: 0, cuero: 1, goma: 2, correa: 3, hilo: 4 };
function detalle(x, y, z, n) {
  const q = zona(x, y, z), pal = n[2]; let d = 0, m = COL.tela;
  if (q.f < 4 && q.t < 0.007) q.f = 5; // (la base del dedo es de la palma)
  if (q.f < 5) {
    const [l1, l2, l3] = q.L, r = 0.0092, arco = Math.abs(q.a) * r, tot = l1 + l2 + l3, dorso = Math.cos(q.a);
    // costura lateral (une dorso y palma) y yema de cuero
    const cs = 0.0175; if (arco > cs) m = COL.cuero; d += (m === COL.cuero ? 0.0004 : 0) - 0.00075 * gr(arco - cs, 0.0005); if (Math.abs(arco - cs + 0.0016) < 0.00035 && (((q.t / 0.0032) % 1) + 1) % 1 < 0.6) { m = COL.hilo; d += 0.0002; }
    // pliegues de las articulaciones
    for (const [c, s] of [[l1, 1], [l1 + l2, 0.8]]) for (const o of [-0.0042, 0, 0.0042]) d -= 0.0007 * s * gr(q.t - c - o - 0.0006 * Math.sin(q.a * 3), 0.0008) * (0.35 + 0.65 * Math.abs(dorso));
    if (dorso > 0) { // refuerzos de goma sobre las falanges
      const caj = (c, h, w) => Math.max(Math.abs(q.t - c) - h, arco - w) ; const e = Math.min(q.f === 4 ? 9 : caj(l1 * 0.52 + 0.004, l1 * 0.26, 0.0078), caj(l1 + l2 * 0.5, l2 * 0.27, 0.0070));
      if (e < 0) { m = COL.goma; d += 0.0009 * suave(0, -0.0012, e) - 0.0005 * gr(((q.t * 1000) % 3.4) / 1000 - 0.0017, 0.0005) * suave(-0.0014, -0.002, e); } else d -= 0.0005 * gr(e - 0.0004, 0.0005);
    }
    if (q.t > tot - 0.02 && arco > cs) d += 0.00022 * Math.sin(q.t * 3100) ;
  } else {
    const cor = Math.abs(y + 0.001) - 0.0088 + (z < 0 ? 0.0012 * Math.sin(x * 60) : 0);
    if (cor < 0) { // correa de velcro del puño, con su lengüeta en el dorso
      m = COL.correa; d += 0.0011 * suave(0, -0.0012, cor) - 0.00045 * (gr(Math.abs(y + 0.001) - 0.0062, 0.0005)) + 0.00022 * pliegue(x / 0.0034) * suave(0.0058, 0.005, Math.abs(y + 0.001));
      if (z < 0) { const l = Math.max(Math.abs(x - 0.004) - 0.0135, Math.abs(y + 0.001) - 0.0066); if (l < 0) { m = COL.goma; d += 0.0009 * suave(0, -0.0012, l) - 0.0006 * gr(((x * 1000 + 50) % 4) / 1000 - 0.002, 0.0006) * suave(-0.0016, -0.0024, l); } else d -= 0.0006 * gr(l - 0.0004, 0.0006); }
    } else if (pal > 0.12) { // palma de cuero, con parche de agarre y pliegues
      const borde = y - 0.0125; m = borde > 0 ? COL.cuero : COL.tela; d += (borde > 0 ? 0.0004 : 0) - 0.0007 * gr(borde, 0.0006) - 0.0006 * gr(pal - 0.14, 0.03);
      const g = Math.max(Math.abs(x + 0.004 - (y - 0.045) * 0.12) - 0.029, Math.abs(y - 0.063) - 0.0165); if (g < 0) { const u = x / 0.0044, v = y / 0.0038, h = Math.cos(u * 6.283) * 0.5 + Math.cos((u * 0.5 + v * 0.866) * 6.283) * 0.5 + Math.cos((u * 0.5 - v * 0.866) * 6.283) * 0.5; d += 0.0005 * suave(0, -0.001, g) + 0.00035 * clamp(h) * suave(-0.001, -0.002, g); } else d -= 0.0006 * gr(g - 0.0004, 0.0005);
      const th = Math.hypot(x - 0.018, (y - 0.012) * 0.55) - 0.027; d -= 0.0009 * gr(th, 0.0011) * suave(0.2, 0.6, pal);
    } else { // dorso de tela elástica: canales a lo largo y pliegues hacia la muñeca
      const c = x - (y - 0.02) * x * 3.4; d += 0.00045 * pliegue(c / 0.0062) * suave(0.016, 0.026, y) * (1 - suave(0.052, 0.06, y)) * suave(0.3, 0.7, -pal);
      d += 0.0007 * pliegue(y * 105 + x * 9 + ruido(x * 60, y * 40, 4) * 0.7) * (suave(0.008, 0.011, y) * (1 - suave(0.018, 0.026, y)) + (y < -0.011 ? 0.7 : 0)); d -= 0.0006 * gr(pal - 0.1, 0.03) * suave(0.012, 0.016, y);
    }
  }
  const fibra = m === COL.tela ? 0.00009 : m === COL.cuero ? 0.00012 : m === COL.goma ? 0.00003 : 0.00006;
  return { d: d + fibra * ruido(x * 1900 + z * 700, y * 1900 - z * 500, 6) + (m === COL.cuero ? 0.00022 * ruido(x * 520 + z * 300, y * 520, 8) : 0), m };
}
// ---------------------------------------------------------------- pesos
const HUESO = JSON.parse((() => { const b = readFileSync(DIR + "brazo_v2_R.glb"); return b.slice(20, 20 + b.readUInt32LE(12)); })()), IDX = Object.fromEntries(HUESO.skins[0].joints.map((n, i) => [HUESO.nodes[n].name, i]));
const mezcla = (o) => { const l = Object.entries(o).filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, b) => a + b[1], 0); return l.map(([n, w]) => [IDX[n], w / s]); };
const pesosManga = (s) => { const u = suave(0, 0.05, s), f = suave(0.25, 0.35, s), t = suave(0.36, 0.545, s); return { root: 1 - u, upper: u * (1 - f), fore: u * f * (1 - t), fore_twist: u * f * t }; };
function pesosMano(x, y, z, rigido = false) {
  const h = suave(-0.03, 0.006, y); if (h < 1) return mezcla({ hand: h, fore_twist: 1 - h }); if (rigido) return mezcla({ hand: 1 });
  const q = zona(x, y, z), o = {}, R = 0.0085;
  // pulgar: por cercanía a su metacarpo y altura a lo largo
  const v = new THREE.Vector3(x, y, z), a = v.clone().applyMatrix4(TI[0]).y, dT = Math.min(tenar(x, y, z), pulgar(x, y, z)), dP = Math.min(...meta.map((f) => f(x, y, z)), hipo(x, y, z)), cerca = q.f === 4 ? 1 : q.f < 4 ? 0 : suave(-0.004, 0.012, dP - dT), w1 = cerca * suave(-0.02, 0.024, a);
  if (w1 > 0) { const b = v.clone().applyMatrix4(TI[1]).y, c = v.applyMatrix4(TI[2]).y, k1 = q.f === 4 || b > 0 ? suave(-R, R, b) : 0, k2 = k1 * suave(-R, R, c); o.thumb_1 = w1 * (1 - k1); o.thumb_2 = w1 * (k1 - k2); o.thumb_3 = w1 * k2; }
  let i = 0, m = Infinity; DEDOS.forEach(([, X], k) => { const e = Math.abs(x - X); if (e < m) { m = e; i = k; } }); const [n, , L] = DEDOS[i], t = y - NUD, r = 1 - w1, k0 = q.f === 4 ? 0 : suave(-0.011, 0.011, t), k1 = k0 * suave(-R, R, t - L[0]), k2 = k1 * suave(-R, R, t - L[0] - L[1]);
  o.hand = r * (1 - k0); o[`${n}_1`] = r * (k0 - k1); o[`${n}_2`] = r * (k1 - k2); o[`${n}_3`] = r * k2; return mezcla(o);
}
// ---------------------------------------------------------------- mallas
const doblez = (x, y, z) => { let w = 0; for (const [, X, L] of DEDOS) if (Math.abs(x - X) < 0.0115) for (const c of [NUD, NUD + L[0], NUD + L[0] + L[1]]) w = Math.max(w, 1 - Math.abs(y - c) / 0.013); for (const m of [tp[1], tp[2]]) w = Math.max(w, 1 - Math.hypot(x - m[0], y - m[1], z - m[2]) / 0.018); return Math.max(0, w); };
function mallaSDF(f, lo, hi, celda, tri, corte = null, denso = false) {
  let m = mallar(f, lo, hi, celda); if (corte) m = compactar(quedarse(m, (t) => corte([0, 1, 2].map((k) => (m.P[m.T[t * 3] * 3 + k] + m.P[m.T[t * 3 + 1] * 3 + k] + m.P[m.T[t * 3 + 2] * 3 + k]) / 3))));
  const antes = m.T.length / 3; m = reducir(m, tri, denso ? { largo: (x, y, z) => 2e-3 * (0.25 + 6 * doblez(x, y, z)) } : {});
  const N = []; for (let i = 0; i < m.P.length; i += 3) { let p = [m.P[i], m.P[i + 1], m.P[i + 2]]; for (let r = 0; r < 3; r++) { const g = gradiente(f, ...p), d = f(...p); p = p.map((q, k) => q - g[k] * d); } if (Math.hypot(p[0] - m.P[i], p[1] - m.P[i + 1], p[2] - m.P[i + 2]) < 0.002) for (let k = 0; k < 3; k++) m.P[i + k] = p[k]; N.push(...gradiente(f, ...p, 5e-4)); }
  console.log(`  malla ${antes} → ${m.T.length / 3} tri`); return { ...m, N };
}
// Cartas de la textura (píxeles de 1024): dedos y pulgar desenrollados, dorso, palma y manga.
const CARTA = { dedo: (f) => [4 + f * 190, 4, 186, 300], dorso: [4, 312, 330, 706], palma: [340, 312, 330, 706], manga: [680, 312, 340, 706] };
const ESC = 2.9e3; // píxeles por metro en los dedos
function uvGuante(P, T) {
  // cada triángulo elige carta por su centro; los que cruzan la costura del cilindro se despliegan enteros a un lado
  const tri = []; for (let t = 0; t < T.length; t += 3) {
    const v = [0, 1, 2].map((k) => [P[T[t + k] * 3], P[T[t + k] * 3 + 1], P[T[t + k] * 3 + 2]]), c = [0, 1, 2].map((k) => (v[0][k] + v[1][k] + v[2][k]) / 3); let q = zona(...c); if (q.f < 4 && Math.min(...v.map((p) => p[1])) < 0.093) q = { f: 5 }; if (q.f === 4 && Math.min(...v.map((p) => new THREE.Vector3(...p).applyMatrix4(TI[1]).y)) < 0.002) q = { f: 5 };
    if (q.f < 5) { const C = CARTA.dedo(q.f), loc = v.map((p) => { if (q.f < 4) return [Math.atan2(p[0] - DEDOS[q.f][1], -p[2]), p[1] - 0.09]; const w = new THREE.Vector3(...p).applyMatrix4(TI[1]); return [Math.atan2(w.x, -w.z), w.y]; }), a0 = loc.reduce((s, l) => s + Math.abs(l[0]), 0) / 3; if (a0 > 1.6) { const s = Math.sign(loc.reduce((x, l) => x + Math.sin(l[0]), 0)) || 1; for (const l of loc) if (l[0] * s < 0 && Math.abs(l[0]) > 1.2) l[0] += 2 * Math.PI * s; } tri.push(loc.map(([a, y]) => [C[0] + C[2] / 2 + clamp(a, -4, 4) / 4 * (C[2] / 2 - 3) * 1, C[1] + 4 + clamp(y * ESC, 0, C[3] - 8)])); }
    else { const e1 = v[1].map((q, k) => q - v[0][k]), e2 = v[2].map((q, k) => q - v[0][k]), nz = e1[0] * e2[1] - e1[1] * e2[0], C = nz > 0 ? CARTA.palma : CARTA.dorso; tri.push(v.map(([x, y]) => [C[0] + 3 + (x + 0.046) / 0.112 * (C[2] - 6), C[1] + 4 + clamp((y + 0.058) / 0.17) * (C[3] - 8)])); }
  }
  return tri;
}
/** Junta posición, normal, uv y pesos por vértice (los de costura se duplican). */
function cuerpo(P, N, T, uv, W) { const map = new Map(), o = { P: [], N: [], U: [], W: [], T: [] }; for (let e = 0; e < T.length; e++) { const i = T[e], u = uv ? uv[(e / 3) | 0][e % 3] : [0, 0], k = `${i},${u[0].toFixed(2)},${u[1].toFixed(2)}`; let q = map.get(k); if (q === undefined) { map.set(k, (q = o.P.length / 3)); o.P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); o.N.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); o.U.push(u[0] / LADO, u[1] / LADO); o.W.push(W(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); } o.T.push(q); } return o; }
function manga() {
  const LADOS = 18, S = [-0.03, 0.05, 0.12, 0.18, 0.225, 0.25, 0.268, 0.284, 0.299, 0.314, 0.33, 0.348, 0.367, 0.386, 0.405, 0.423, 0.44, 0.457, 0.472, 0.485, 0.497, 0.508, 0.519, 0.531, 0.5335, 0.5505, FIN], C = CARTA.manga, o = { P: [], N: [], U: [], W: [], T: [] };
  const v = (s) => (s < 0.24 ? lerp(0, 0.12, (s + 0.03) / 0.27) : lerp(0.12, 1, (s - 0.24) / (FIN - 0.24)));
  const anillos = S.map((s, i) => ({ s, d: (a) => arrugas(s, a) + (i >= S.length - 3 ? (i === S.length - 1 ? 0.0002 : 0.0011) : 0) })); anillos.push({ s: FIN - 0.001, d: () => -0.0022, den: 1 }, { s: FIN - 0.03, d: () => -0.003, den: 1 });
  for (const [i, r] of anillos.entries()) for (let j = 0; j <= LADOS; j++) { const a = -Math.PI / 2 + (j / LADOS) * 2 * Math.PI, p = mangaP(r.s, a, r.d(a)); let n = mangaN(arrugas, r.s, a); if (r.den) n = n.map((q) => -q); else if (i === S.length - 1) n = [n[0] * 0.6, 0.8, n[2] * 0.6]; o.P.push(...p); o.N.push(...n); o.U.push((C[0] + 3 + (j / LADOS) * (C[2] - 6)) / LADO, (C[1] + 3 + (r.den ? 1 : v(r.s)) * (C[3] - 6)) / LADO); o.W.push(mezcla(pesosManga(r.s))); }
  for (let i = 0; i < anillos.length - 1; i++) for (let j = 0; j < LADOS; j++) { const a = i * (LADOS + 1) + j, b = a + 1, c = a + LADOS + 1, d = c + 1; if ((i + j) % 2) o.T.push(a, c, b, b, c, d); else o.T.push(a, c, d, a, d, b); }
  o.inv = (u, w) => ({ a: -Math.PI / 2 + ((u - C[0] - 3) / (C[2] - 6)) * 2 * Math.PI, s: ((t) => (t < 0.12 ? lerp(-0.03, 0.24, t / 0.12) : lerp(0.24, FIN, (t - 0.12) / 0.88)))(clamp((w - C[1] - 3) / (C[3] - 6))) }); return o;
}
/** Parche naranja del brazo: placa cosida, curvada con la manga. */
function parche() { const o = { P: [], N: [], U: [], W: [], T: [] }, nu = 6, nv = 4, sg = -1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const e = i === 0 || i === nu || j === 0 || j === nv, s = 0.375 + (i / nu) * 0.04, a = Math.PI * 1.02 + (j / nv - 0.5) * 0.62; const d = Math.max(arrugas(s, a), -0.0005) + (e ? -0.0012 : 0.0022), p = mangaP(s, a, d); o.P.push(...p); o.N.push(...mangaN(arrugas, s, a)); o.U.push(0, 0); o.W.push(mezcla(pesosManga(s))); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; o.T.push(a, c, b, b, c, d); } return o; }
const orienta = (o) => { let s = 0; for (let t = 0; t < o.T.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => o.T[t + k] * 3), u = [0, 1, 2].map((k) => o.P[b + k] - o.P[a + k]), v = [0, 1, 2].map((k) => o.P[c + k] - o.P[a + k]); s += (u[1] * v[2] - u[2] * v[1]) * o.N[a] + (u[2] * v[0] - u[0] * v[2]) * o.N[a + 1] + (u[0] * v[1] - u[1] * v[0]) * o.N[a + 2]; } if (s < 0) for (let t = 0; t < o.T.length; t += 3) [o.T[t], o.T[t + 1]] = [o.T[t + 1], o.T[t]]; return o; };

console.log("guante"); const G = mallaSDF(guante, [-0.056, -0.064, -0.034], [0.092, 0.2, 0.06], 0.00115, TRI_GUANTE, (c) => c[1] > -0.054, true);
console.log("nudillos"); const K = mallaSDF((x, y, z) => GUARDA(x, y, z), [-0.05, 0.04, -0.026], [0.05, 0.1, 0.012], 0.0009, 420, (c) => guante(...c) > -0.0004);
const MANO = orienta(cuerpo(G.P, G.N, G.T, uvGuante(G.P, G.T), (x, y, z) => pesosMano(x, y, z))), NUDI = orienta(cuerpo(K.P, K.N, K.T, null, (x, y, z) => pesosMano(x, y, z, true))), MANGAM = orienta(manga()), PAR = orienta(parche());
const mat = (n, hex, r, m = 0) => ({ name: n, pbrMetallicRoughness: { baseColorFactor: [...new THREE.Color(hex).toArray(), 1], metallicFactor: m, roughnessFactor: r } });
const PRIMS = [[MANGAM, mat("manga", 0x4b5462, 0.82)], [PAR, mat("parche", 0xe07a2a, 0.7)], [NUDI, mat("refuerzo", 0x2c2f34, 0.5, 0.05)], [MANO, mat("guante", 0x43392f, 0.78)]];
console.log(PRIMS.map(([o, m]) => `${m.name} ${o.T.length / 3}`).join(" · "), "· total", PRIMS.reduce((a, [o]) => a + o.T.length / 3, 0));
function escribir(lado) {
  const f = DIR + `brazo_v2_${lado}.glb`, b = readFileSync(f), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl)), bin = b.slice(28 + jl), sk = j.accessors[j.skins[0].inverseBindMatrices], sv = j.bufferViews[sk.bufferView], ibm = Buffer.from(bin.slice((sv.byteOffset ?? 0) + (sk.byteOffset ?? 0), (sv.byteOffset ?? 0) + (sk.byteOffset ?? 0) + sk.count * 64));
  const ch = [], bv = [], ac = []; let off = 0; const push = (buf, x, target) => { const p = Buffer.concat([buf, Buffer.alloc((4 - (buf.length % 4)) % 4)]); bv.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...(target ? { target } : {}) }); ch.push(p); off += p.length; return ac.push({ bufferView: bv.length - 1, ...x }) - 1; }, B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const inv = push(ibm, { componentType: 5126, count: sk.count, type: "MAT4" }), S = lado === "R" ? -1 : 1;
  const prims = PRIMS.map(([o], i) => { const n = o.P.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), J = new Uint8Array(n * 4), W = new Float32Array(n * 4), T = new Uint16Array(o.T), lo = [9, 9, 9], hi = [-9, -9, -9]; for (let v = 0; v < n; v++) { P.set([S * o.P[v * 3], -o.P[v * 3 + 2], -(MUNECA + o.P[v * 3 + 1])], v * 3); const l = Math.hypot(o.N[v * 3], o.N[v * 3 + 1], o.N[v * 3 + 2]); N.set([S * o.N[v * 3] / l, -o.N[v * 3 + 2] / l, -o.N[v * 3 + 1] / l], v * 3); o.W[v].forEach(([h, w], k) => { J[v * 4 + k] = h; W[v * 4 + k] = w; }); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[v * 3 + k]); hi[k] = Math.max(hi[k], P[v * 3 + k]); } }
    // (la izquierda es la imagen en el espejo: las caras se dan la vuelta)
    if (S > 0) for (let t = 0; t < T.length; t += 3) [T[t], T[t + 1]] = [T[t + 1], T[t]];
    return { attributes: { POSITION: push(B(P), { componentType: 5126, count: n, type: "VEC3", min: lo, max: hi }, 34962), NORMAL: push(B(N), { componentType: 5126, count: n, type: "VEC3" }, 34962), TEXCOORD_0: push(B(new Float32Array(o.U)), { componentType: 5126, count: n, type: "VEC2" }, 34962), JOINTS_0: push(B(J), { componentType: 5121, count: n, type: "VEC4" }, 34962), WEIGHTS_0: push(B(W), { componentType: 5126, count: n, type: "VEC4" }, 34962) }, indices: push(B(T), { componentType: 5123, count: T.length, type: "SCALAR" }, 34963), material: i }; });
  j.meshes[0].primitives = prims; j.materials = PRIMS.map(([, m]) => m); j.skins[0].inverseBindMatrices = inv; j.accessors = ac; j.bufferViews = bv; j.buffers = [{ byteLength: off }]; delete j.extensionsUsed; j.asset.generator = "brazos-fp";
  const js0 = Buffer.from(JSON.stringify(j)), js = Buffer.concat([js0, Buffer.alloc((4 - (js0.length % 4)) % 4, 32)]), h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write("glTF", 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(off, 0); h2.writeUInt32LE(0x004e4942, 4); writeFileSync(f, Buffer.concat([h, js, h2, ...ch]));
}
escribir("R"); escribir("L");
if (process.argv.includes("--texturas")) { console.log("texturas"); const { hornear } = await import("./lib/hornear-brazos.mjs"); await hornear({ MANO, MANGAM, guante, GUARDA, detalle, mangaFina, mangaN, REFUERZO, arrugas, COL, CARTA, LADO, DIR, ruido, createRequire }); }
