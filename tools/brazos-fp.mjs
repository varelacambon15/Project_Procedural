#!/usr/bin/env node
// Malla de los brazos en primera persona (guante táctico y manga), sobre el esqueleto de `brazo_v2_*.glb`, que NO se toca:
// mismos huesos, mismas medidas. La forma se modela por distancias (tools/lib/sdf.mjs), se reduce a la malla del juego y el
// detalle fino (costuras, pliegues, refuerzos, correa) se hornea en dos texturas compartidas por los dos brazos.
//   node tools/brazos-fp.mjs            → assets/equipo3d/brazo_v2_{R,L}.glb
//   node tools/brazos-fp.mjs --paleta negro|topo|coyote|grafito|pizarra → otra combinación de colores (por defecto, grafito, la que eligió el usuario)
//   node tools/brazos-fp.mjs --texturas → además brazo_v2_{color,normal}.webp (con el Chromium de Playwright)
// Marco de trabajo = hueso `hand` de la derecha: +X índice, +Y dedos, +Z palma (metros, muñeca en el origen).
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import * as THREE from "three";
import { bola, caja, clamp, cono, elipse, gradiente, lerp, mallar, quita, suave, une } from "./lib/sdf.mjs";
import { reducir, soldar, componentes, quedarse, compactar } from "./lib/malla.mjs";

const DIR = "assets/equipo3d/", MUNECA = 0.57, TRI_GUANTE = +(process.env.TRI ?? 2160), LADO = 1024;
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
// (23/12) Los dedos rectos casi se tocan y los nudillos quedaban soldados en la malla: al separar el índice hacia el gatillo, esas
// soldaduras se estiraban en puntas. Pasada la membrana, cada dedo se corta 0,9 mm antes del plano medio con el de al lado.
const SEPARA = DEDOS.slice(1).map(([, x, , r], i) => (DEDOS[i][1] - DEDOS[i][2 + 1][0] + x + r[0]) / 2);
const suelto = (i, x, y, z) => { const o = lerp(-0.006, 0.0009, suave(NUD + 0.005, NUD + 0.013, y)); let d = dedo[i](x, y, z); if (i > 0) d = Math.max(d, x - SEPARA[i - 1] + o); if (i < 3) d = Math.max(d, SEPARA[i] - x + o); return d; };
const guante = (x, y, z) => { let d = palma(x, y, z); let f = Infinity; for (let i = 0; i < 4; i++) f = y > NUD + 0.009 ? Math.min(f, suelto(i, x, y, z)) : une(f, suelto(i, x, y, z), 0.0025); d = une(d, f, 0.007); return une(d, pulgar(x, y, z), 0.007); };
// Protección de nudillos: una pieza moldeada con un lóbulo por nudillo, asentada sobre el dorso.
const LOBULO = DEDOS.map(([, x], i) => ({ x: x * 0.985, y: 0.0742 - (i === 3 ? 0.005 : i === 0 ? 0.002 : 0), w: 0.0097 - (i === 3 ? 0.0009 : 0), l: 0.0142 - (i === 3 ? 0.0016 : 0) }));
const GUARDA = (() => {
  // cada lóbulo es un bloque con la cumbre en lomo y las cuatro caras cortadas en bisel (coge la luz en facetas, no como un guijarro)
  const lob = LOBULO.map((L) => { const c = caja([L.x, L.y, -0.0108], [L.w, L.l, 0.0074], 0.0022); return (x, y, z) => { const u = Math.abs(x - L.x), v = y - L.y, h = -z; return Math.max(c(x, y, z), (h - 0.0183 + u * 0.34) * 0.94, (h - 0.0178 + Math.max(0, v - 0.002) * 0.62) * 0.85, (h - 0.0178 + Math.max(0, -v - 0.004) * 0.75) * 0.8); }; });
  const puente = (x, y, z) => Math.max(guante(x, y, z) - 0.0029, Math.abs(y - 0.0635 + 4.4 * x * x) - 0.0078, Math.abs(x + 0.0005) - 0.0405, z + 0.002);
  return (x, y, z) => { let l = Infinity; for (const q of lob) l = une(l, q(x, y, z), 0.0008); return une(l, puente(x, y, z), 0.0016); };
})();
/** Relieve y tono de la nudillera (solo textura): ranuras de ventilación, canto pulido y grano. */
function detalleGuarda(x, y) {
  let d = 0, t = 1; const L = LOBULO.reduce((a, q) => (Math.abs(x - q.x) < Math.abs(x - a.x) ? q : a)), u = x - L.x, v = y - L.y, b = Math.max(Math.abs(u) - L.w, Math.abs(v) - L.l);
  for (const c of [-0.0052, -0.0008, 0.0036]) { const e = Math.max(Math.abs(u) - 0.0052, Math.abs(v - c + Math.abs(u) * 0.35) - 0.00085); d -= 0.0009 * suave(0.0002, -0.0006, e); t *= lerp(1, 0.3, suave(0.0002, -0.0004, e)); }
  t *= 1 + 0.55 * gr(b + 0.0009, 0.0006) - 0.4 * gr(b - 0.0004, 0.0008); if (v < -L.l + 0.001) { const e = Math.abs(y - 0.0635 + 4.4 * x * x + 0.0062); d -= 0.0004 * gr(e, 0.0005); t *= 1 - 0.35 * gr(e, 0.0006); }
  return { d: d + 0.00005 * ruido(x * 2600, y * 2600, 31), t: t * (1 + 0.07 * ruido(x * 300, y * 300, 32)) };
}
// ---------------------------------------------------------------- manga
/** Medio ancho, medio alto por distancia al hombro (cae sobre la mano por fuera del manguito). */
const MANGA = [[-0.03, 0.054, 0.047], [0.12, 0.054, 0.0475], [0.22, 0.052, 0.0465], [0.3, 0.051, 0.046], [0.37, 0.0495, 0.0435], [0.45, 0.0455, 0.039], [0.51, 0.0425, 0.0352], [0.532, 0.0412, 0.0338], [0.556, 0.0398, 0.0322]];
const FIN = 0.553;
const ruido = (a, b, s = 1) => { const h = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q); }, i = Math.floor(a), j = Math.floor(b), u = suave(0, 1, a - i), v = suave(0, 1, b - j); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v) * 2 - 1; };
/** Pliegue de tela: cresta redonda y valle estrecho. */
const pliegue = (f) => { const c = Math.abs(((f % 1) + 1) % 1 - 0.5) * 2; return 1 - 2 * Math.pow(c, 2.4); };
/** Lo que el jugador ve de cada antebrazo: en el izquierdo, el lado del pulgar y la palma; en el derecho, el dorso. Ahí van el velcro con el parche y el reloj o la hebilla. */
const CARA = { L: 1.08, R: -1.32 }, CORREA = 0.505, VELCRO = [0.417, 0.0345, 0.0235];
const arcoM = (a, c) => Math.atan2(Math.sin(a - c), Math.cos(a - c)) * 0.045, rectR = (u, v, w, h, r) => { const x = Math.abs(u) - w + r, y = Math.abs(v) - h + r; return Math.min(Math.max(x, y), 0) + Math.hypot(Math.max(x, 0), Math.max(y, 0)) - r; };
const eVelcro = (s, a) => Math.min(...Object.values(CARA).map((c) => rectR(s - VELCRO[0], arcoM(a, c), VELCRO[1], VELCRO[2], 0.004)));
/** Relieve de la manga (metros) en (s, ángulo): bolsas en el codo, espiral floja en el antebrazo y tela recogida bajo la correa; lisa bajo los velcros. */
function arrugas(s, a) {
  const w = ruido(Math.cos(a) * 0.9 + 7, s * 12, 2) * 0.32 + ruido(Math.sin(a) * 1.1 + 3, s * 19, 5) * 0.18, amp = 0.72 + 0.28 * ruido(Math.cos(a) + 4, Math.sin(a) + s * 21, 9);
  const codo = Math.exp(-(((s - 0.3) / 0.045) ** 2)) * (0.35 + 0.65 * Math.max(0, Math.cos(a + 0.4))), ant = suave(0.325, 0.37, s) * (1 - suave(0.46, 0.5, s)), br = 1 - suave(0.2, 0.27, s);
  // (en el antebrazo la tela tira en diagonal, del codo a la muñeca: dos pliegues largos que se cruzan con otros más cortos)
  const tela = codo * 0.0032 * pliegue(s * 31 + 0.3 * Math.sin(a) + w) * amp + ant * (0.0019 * pliegue(s * 9 + a / Math.PI + w) + 0.001 * pliegue(s * 21 - a / (2 * Math.PI) * 2 + w * 1.4)) * amp + br * 0.002 * pliegue(s * 11 + 0.6 * Math.sin(a) + w);
  const c = Math.abs(s - CORREA), rec = suave(0.0125, 0.017, c) * (1 - suave(0.03, 0.042, c)) * (s < 0.531 ? 1 : 0); // frunce a los dos lados de la correa
  return tela * (1 - 0.92 * suave(0.008, 0, eVelcro(s, a))) + rec * (0.0016 + 0.0011 * pliegue(a * 14 / (2 * Math.PI) + w * 1.5)) * (0.6 + 0.4 * amp) - 0.0016 * (1 - suave(0.0115, 0.0145, c));
}
const TELA = { ripstop: 0, elastica: 1, velcro: 2, goma: 3, hilo: 4, dobladillo: 5 };
/** Detalle de la manga que solo va a la textura: relieve total y material de cada punto. */
function mangaZona(s, a) {
  let d = arrugas(s, a), m = TELA.ripstop; const punt = (v) => (((v / 0.0034) % 1) + 1) % 1 < 0.62;
  // costuras planas dobles: separan la tela de delante de la franja elástica del costado
  for (const c of [Math.PI * 0.68, -Math.PI * 0.72]) { const u = arcoM(a, c); d += 0.0006 * gr(u, 0.0024) - 0.0006 * gr(Math.abs(u) - 0.0036, 0.0005); if (Math.abs(Math.abs(u) - 0.0017) < 0.0004 && punt(s)) { m = TELA.hilo; d += 0.0002; } }
  const lado = Math.min(arcoM(a, Math.PI * 0.68), -arcoM(a, -Math.PI * 0.72)); if (lado > 0.0036 && m !== TELA.hilo) m = TELA.elastica;
  // codera acolchada: paño cosido con celdas en rombo
  const cu = arcoM(a, -0.35), ce = rectR(s - 0.302, cu, 0.043, 0.036, 0.012);
  if (ce < 0) { m = TELA.elastica; const p = (s - 0.302) / 0.0135, q = cu / 0.0165, h = Math.min(Math.abs((((p + q) % 1) + 1) % 1 - 0.5), Math.abs((((p - q) % 1) + 1) % 1 - 0.5)); d += 0.0011 * suave(0, -0.0016, ce) + 0.0007 * suave(0.04, 0.24, 0.5 - h) * suave(-0.004, -0.0065, ce); if (Math.abs(ce + 0.003) < 0.0004 && punt(s + cu)) { m = TELA.hilo; } } else d -= 0.0006 * gr(ce - 0.0004, 0.0006);
  // velcro del parche
  const ve = eVelcro(s, a); if (ve < 0) { m = TELA.velcro; d += 0.0009 * suave(0, -0.0012, ve) + 0.00022 * ruido(s * 2300, a * 105, 41); if (Math.abs(ve + 0.0024) < 0.0004 && punt(s + a * 0.045)) { m = TELA.hilo; d += 0.0002; } } else d -= 0.0007 * gr(ve - 0.0004, 0.0006);
  if (s > 0.531) { // puño con su lengüeta de goma
    m = TELA.dobladillo; d += 0.0009 * suave(0.531, 0.5325, s) * (1 - suave(0.5525, 0.5535, s)); for (const c of [0.5345, 0.5505]) if (Math.abs(s - c) < 0.0004 && punt(a * 0.045)) m = TELA.hilo;
    for (const c of Object.values(CARA)) { const u = arcoM(a, c), e = rectR(s - 0.5425, u, 0.0066, 0.0185, 0.0022); if (e < 0) { m = TELA.goma; d += 0.0011 * suave(0, -0.001, e) - 0.0006 * gr((((u + 1) * 1000) % 3.2) / 1000 - 0.0016, 0.0005) * suave(-0.0014, -0.002, e) * suave(-0.002, 0.001, u); } else d -= 0.0008 * gr(e - 0.0004, 0.0006); }
  }
  if (m === TELA.ripstop) d += 0.00013 * Math.max(Math.max(0, Math.cos(s * 2 * Math.PI / 0.0058)) ** 14, Math.max(0, Math.cos(a * 49)) ** 14) + 0.00007 * ruido(s * 900, a * 45, 3); else if (m === TELA.elastica) d += 0.0001 * Math.cos(a * 160) + 0.00008 * ruido(s * 500, a * 30, 3);
  return { d, m };
}
const mangaFina = (s, a) => mangaZona(s, a).d;
const mangaP = (s, a, d) => { const [w, h] = enTabla(MANGA, s), c = Math.cos(a), n = Math.sin(a), L = Math.hypot(c / w, n / h), nx = c / w / L, nz = n / h / L; return [w * c + nx * d, s - MUNECA, h * n + nz * d]; };
const mangaN = (f, s, a) => { const e = 6e-4, p = (q, b) => mangaP(q, b, f(q, b)), A = p(s + e, a), B = p(s - e, a), C = p(s, a + e / 0.045), D = p(s, a - e / 0.045); const u = [0, 1, 2].map((k) => A[k] - B[k]), v = [0, 1, 2].map((k) => C[k] - D[k]), n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = -Math.hypot(...n); return n.map((x) => x / l); };
// ---------------------------------------------------------------- detalle del guante (solo textura)
/** Distancia a lo ancho de la mano siguiendo la superficie por los cantos (x, y lo que baja desde el dorso o sube desde la palma). */
const canto = (x, z, dorso = true) => x + suave(-0.004, 0.004, x) * 0.85 * Math.max(0, dorso ? z + 0.011 : 0.007 - z) - suave(0.004, -0.004, x) * 0.85 * Math.max(0, dorso ? z + 0.011 : 0.007 - z);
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
    if (dorso > 0) { // asiento de las placas de goma, y tela de rejilla entre ellas
      const caj = (c, h, w) => Math.max(Math.abs(q.t - c) - h, arco - w), e = Math.min(q.f === 4 ? Math.abs(q.t - l1 - 0.016) < 0.0095 ? arco - 0.0092 : 9 : caj(l1 * 0.55 + 0.003, l1 * 0.25 + 0.0014, 0.0088), q.f === 4 ? 9 : caj(l1 + l2 * 0.5, l2 * 0.27 + 0.0012, 0.0081));
      if (e < 0) { m = COL.goma; d += 0.0005 * suave(0, -0.0006, e); } else d -= 0.0006 * gr(e - 0.0004, 0.0006);
      // yema reforzada: capucha cosida
      const cap = q.t - (tot - 0.0175) - 0.003 * dorso; if (cap > 0 && m !== COL.goma) { m = COL.cuero; d += 0.00045 * suave(0, 0.0008, cap); } d -= 0.0007 * gr(cap, 0.0005); if (Math.abs(cap - 0.0017) < 0.00035 && (((q.a * 9) % 1) + 1) % 1 < 0.6) { m = COL.hilo; d += 0.0002; }
    }
    if (q.t > tot - 0.02 && arco > cs) { const u = q.t / 0.0021, w = q.a * 9.2 / 2.1; d += 0.00016 * Math.max(0, Math.cos((u + w) * Math.PI) * Math.cos((u - w) * Math.PI)); }
  } else {
    const cor = Math.abs(y + 0.001) - 0.0096 + (z < 0 ? 0.0008 * Math.sin(x * 60) : 0);
    if (cor < 0) { // correa del puño: cincha tejida, lengüeta de goma en el dorso y su tirador
      m = COL.correa; d += 0.0013 * suave(0, -0.0012, cor) - 0.0004 * gr(cor + 0.0021, 0.0005) + 0.00026 * Math.cos(canto(x, z, z < 0) / 0.0021 * Math.PI) * suave(-0.0024, -0.003, cor);
      if (z < 0) { const l = rectR(x - 0.0035, y + 0.001, 0.0175, 0.0074, 0.0025); if (l < 0) { m = COL.goma; const u = x - 0.0035; d += 0.0012 * suave(0, -0.0011, l) - 0.0005 * gr(l + 0.0022, 0.0004); if (u > -0.003) d -= 0.0008 * gr((((u + Math.abs(y + 0.001) * 0.9) * 1000 + 50) % 4.2) / 1000 - 0.0021, 0.0007) * suave(-0.0026, -0.0032, l); } else d -= 0.0008 * gr(l - 0.0004, 0.0007); }
    } else if (pal > 0.12) { // palma de cuero, con parche de agarre y pliegues
      const borde = y - 0.0125; m = borde > 0 ? COL.cuero : COL.tela; d += (borde > 0 ? 0.0004 : 0) - 0.0007 * gr(borde, 0.0006) - 0.0006 * gr(pal - 0.14, 0.03);
      const g = Math.max(Math.abs(x + 0.004 - (y - 0.045) * 0.12) - 0.029, Math.abs(y - 0.063) - 0.0165); if (g < 0) { const u = x / 0.0044, v = y / 0.0038, h = Math.cos(u * 6.283) * 0.5 + Math.cos((u * 0.5 + v * 0.866) * 6.283) * 0.5 + Math.cos((u * 0.5 - v * 0.866) * 6.283) * 0.5; d += 0.0005 * suave(0, -0.001, g) + 0.00035 * clamp(h) * suave(-0.001, -0.002, g); } else d -= 0.0006 * gr(g - 0.0004, 0.0005);
      const th = Math.hypot(x - 0.018, (y - 0.012) * 0.55) - 0.027; d -= 0.0009 * gr(th, 0.0011) * suave(0.2, 0.6, pal);
    } else { // dorso: panel de neopreno cosido, con tres galones de goma, entre dos franjas de rejilla
      const yy = clamp((y - 0.014) / 0.042), ancho = lerp(0.0165, 0.0262, yy), cx = -0.0015 - 0.002 * yy, xs = canto(x, z), u = xs - cx, pn = Math.max((Math.abs(u) - ancho) * 0.96, Math.abs(y - 0.035) - 0.0205), arr = pliegue(y * 105 + xs * 9 + ruido(xs * 60, y * 40, 4) * 0.7) * (y < -0.0115 ? 0.7 : 0.5 * (1 - suave(0.012, 0.022, y)));
      if (pn < 0) {
        m = COL.cuero; d += 0.0009 * suave(0, -0.0013, pn) + 0.0002 * arr; if (Math.abs(pn + 0.0026) < 0.00038 && ((((y + u) / 0.0034) % 1) + 1) % 1 < 0.6) { m = COL.hilo; d += 0.0002; }
        for (const c of [0.0245, 0.0325, 0.0405]) { const e = Math.max(Math.abs(y - c + Math.abs(u) * 0.42) - 0.0021, Math.abs(u) - (ancho - 0.0068)); if (e < 0) { m = COL.goma; d += 0.0011 * suave(0, -0.0011, e); } else d -= 0.0004 * gr(e - 0.0003, 0.0004); }
      } else if (xs > 0.034 - (y - 0.03) * 0.12 && y > 0.0125) { // horquilla del pulgar: refuerzo de cuero cosido, donde apoya el arma
        const e = xs - 0.034 + (y - 0.03) * 0.12; m = COL.cuero; d += 0.0007 * suave(0, 0.001, e) + 0.0003 * arr; if (Math.abs(e - 0.0022) < 0.00038 && (((y / 0.0034) % 1) + 1) % 1 < 0.6) { m = COL.hilo; d += 0.0002; }
        for (const c of [0.0085, 0.0125]) d -= 0.0005 * gr(e - c, 0.0005);
      } else {
        d += 0.0005 * arr - 0.0007 * gr(pn - 0.0004, 0.0006); if (y > 0.013) { const i = Math.round(y / 0.0021), px = ((xs / 0.0024 + (i % 2 ? 0.5 : 0)) % 1 + 1) % 1 - 0.5, h = Math.hypot(px * 0.0024, y - i * 0.0021); d -= 0.00045 * suave(0.0009, 0.0004, h) * suave(0.0012, 0.0022, pn); }
        for (const [, X] of DEDOS) d += 0.0003 * gr(x - X, 0.0022) * suave(0.05, 0.058, y);
      }
      d -= 0.0007 * gr(pal - 0.1, 0.03) * suave(0.012, 0.016, y);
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
    else { const e1 = v[1].map((q, k) => q - v[0][k]), e2 = v[2].map((q, k) => q - v[0][k]), nz = e1[0] * e2[1] - e1[1] * e2[0], C = nz > 0 ? CARTA.palma : CARTA.dorso; tri.push(v.map((p) => uvPlana(p, C, nz <= 0))); }
  }
  return tri;
}
/** Dorso y palma en plano, pero desplegando los cantos: sin esto el lado del pulgar, que el jugador ve siempre, salía estirado. */
const uvPlana = ([x, y, z], C, dorso) => [C[0] + 3 + clamp((canto(x, z, dorso) + 0.056) / 0.136) * (C[2] - 6), C[1] + 4 + clamp((y + 0.058) / 0.17) * (C[3] - 8)];
/** La nudillera usa la misma proyección que el dorso (lo que tapa del guante no se ve). */
const uvDorso = (P, T) => { const C = CARTA.dorso, tri = []; for (let t = 0; t < T.length; t += 3) tri.push([0, 1, 2].map((k) => uvPlana([0, 1, 2].map((q) => P[T[t + k] * 3 + q]), C, true))); return tri; };
/** Junta posición, normal, uv y pesos por vértice (los de costura se duplican). */
function cuerpo(P, N, T, uv, W) { const map = new Map(), o = { P: [], N: [], U: [], W: [], T: [] }; for (let e = 0; e < T.length; e++) { const i = T[e], u = uv ? uv[(e / 3) | 0][e % 3] : [0, 0], k = `${i},${u[0].toFixed(2)},${u[1].toFixed(2)}`; let q = map.get(k); if (q === undefined) { map.set(k, (q = o.P.length / 3)); o.P.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); o.N.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); o.U.push(u[0] / LADO, u[1] / LADO); o.W.push(W(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); } o.T.push(q); } return o; }
function manga() {
  const LADOS = 20, S = [-0.03, 0.12, 0.2, 0.245, 0.268, 0.284, 0.299, 0.314, 0.33, 0.348, 0.367, 0.386, 0.405, 0.423, 0.44, 0.457, 0.472, 0.4835, 0.4915, 0.505, 0.5185, 0.5245, 0.531, 0.5335, 0.5505, FIN], C = CARTA.manga, o = { P: [], N: [], U: [], W: [], T: [] };
  const v = (s) => (s < 0.24 ? lerp(0, 0.12, (s + 0.03) / 0.27) : lerp(0.12, 1, (s - 0.24) / (FIN - 0.24)));
  const anillos = S.map((s, i) => ({ s, d: (a) => arrugas(s, a) + (i >= S.length - 3 ? (i === S.length - 1 ? 0.0002 : 0.0011) : 0) })); anillos.push({ s: FIN - 0.001, d: () => -0.0022, den: 1 }, { s: FIN - 0.03, d: () => -0.003, den: 1 });
  for (const [i, r] of anillos.entries()) for (let j = 0; j <= LADOS; j++) { const a = -Math.PI / 2 + (j / LADOS) * 2 * Math.PI, p = mangaP(r.s, a, r.d(a)); let n = mangaN(arrugas, r.s, a); if (r.den) n = n.map((q) => -q); else if (i === S.length - 1) n = [n[0] * 0.6, 0.8, n[2] * 0.6]; o.P.push(...p); o.N.push(...n); o.U.push((C[0] + 3 + (j / LADOS) * (C[2] - 6)) / LADO, (C[1] + 3 + (r.den ? 1 : v(r.s)) * (C[3] - 6)) / LADO); o.W.push(mezcla(pesosManga(r.s))); }
  for (let i = 0; i < anillos.length - 1; i++) for (let j = 0; j < LADOS; j++) { const a = i * (LADOS + 1) + j, b = a + 1, c = a + LADOS + 1, d = c + 1; if ((i + j) % 2) o.T.push(a, c, b, b, c, d); else o.T.push(a, c, d, a, d, b); }
  o.inv = (u, w) => ({ a: -Math.PI / 2 + ((u - C[0] - 3) / (C[2] - 6)) * 2 * Math.PI, s: ((t) => (t < 0.12 ? lerp(-0.03, 0.24, t / 0.12) : lerp(0.24, FIN, (t - 0.12) / 0.88)))(clamp((w - C[1] - 3) / (C[3] - 6))) }); return o;
}
/** Muestras de la franja libre de la textura (píxeles): [x, y, ancho, alto]. */
const MUESTRA = { cincha: [958, 6, 60, 42], goma: [958, 52, 60, 58], metal: [958, 114, 60, 18], esfera: [958, 136, 60, 60], negro: [958, 200, 60, 18], parche: [958, 222, 60, 80] };
const enMuestra = (k, u, v) => { const [x, y, w, h] = MUESTRA[k]; return [(x + 2 + clamp(u) * (w - 4)) / LADO, (y + 2 + clamp(v) * (h - 4)) / LADO]; };
/** Parche naranja sobre el velcro, en la cara que ve el jugador de cada brazo. */
function parche(c) { const o = { P: [], N: [], U: [], W: [], T: [] }, nu = 4, nv = 4; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const e = i === 0 || i === nu || j === 0 || j === nv, q = (i === 0 || i === nu) && (j === 0 || j === nv) ? 0.9 : 1, s = VELCRO[0] + (i / nu - 0.5) * 0.039 * q, a = c + (j / nv - 0.5) * 0.6 * q; const d = arrugas(s, a) + (e ? 0.0004 : 0.0024), p = mangaP(s, a, d); o.P.push(...p); o.N.push(...mangaN(arrugas, s, a)); o.U.push(...enMuestra("parche", 0.5 + (j / nv - 0.5) * q, 0.5 + (i / nu - 0.5) * q)); o.W.push(mezcla(pesosManga(s))); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; o.T.push(a, c, b, b, c, d); } return o; }
/** Cara plana (abanico) con su normal hacia `fuera`, su muestra y un mismo peso. */
function cara(o, V, fuera, k, W, uv = null) { const u = V[1].map((q, i) => q - V[0][i]), v = V[2].map((q, i) => q - V[0][i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, s = n[0] * fuera[0] + n[1] * fuera[1] + n[2] * fuera[2] < 0 ? -1 : 1; n = n.map((q) => (q * s) / l); const b = o.P.length / 3; V.forEach((p, i) => { o.P.push(...p); o.N.push(...n); o.U.push(...enMuestra(k, ...(uv ? uv[i] : [0.5, 0.5]))); o.W.push(typeof W === "function" ? W(p) : W); }); for (let i = 1; i + 1 < V.length; i++) o.T.push(...(s > 0 ? [b, b + i, b + i + 1] : [b, b + i + 1, b + i])); }
/** Placas de goma de los dedos: dos por dedo y una en el pulgar, con lomo y cantos en bisel. */
function placas(o) {
  const una = (Q, y0, y1, w, R, W) => { const z = (x) => -Math.sqrt(Math.max(0, R * R - x * x)), e = 0.0017, B = (y) => [[-w, y, z(w) + 0.0008], [w, y, z(w) + 0.0008]].map(Q), S = (y) => [[-w + e, y, z(w - e) - 0.0013], [0, y, -R - 0.0021], [w - e, y, z(w - e) - 0.0013]].map(Q), [a, b] = [B(y0), B(y1)], [c, d] = [S(y0 + e), S(y1 - e)], ce = Q([0, (y0 + y1) / 2, 0]), f = (V) => V[0].map((q, i) => (V[0][i] + V[2][i]) / 2 - ce[i]);
    for (const [V, uv] of [[[c[0], c[1], d[1], d[0]], [[0, 0], [0.5, 0], [0.5, 1], [0, 1]]], [[c[1], c[2], d[2], d[1]], [[0.5, 0], [1, 0], [1, 1], [0.5, 1]]]]) cara(o, V, f(V), "goma", W, uv);
    for (const V of [[a[0], c[0], d[0], b[0]], [a[1], c[2], d[2], b[1]], [a[0], a[1], c[2], c[1], c[0]], [b[0], b[1], d[2], d[1], d[0]]]) cara(o, V, f(V), "negro", W); };
  DEDOS.forEach(([n, X, L, r]) => { const Q = ([x, y, z]) => [X + x, NUD + y, z], u = L[0] * 0.55 + 0.003, v = L[0] + L[1] * 0.5; una(Q, u - L[0] * 0.25, u + L[0] * 0.25, 0.0074, (r[0] + r[1]) / 2 + 0.0003, [[IDX[n + "_1"], 1]]); una(Q, v - L[1] * 0.27, v + L[1] * 0.27, 0.0067, (r[1] + r[2]) / 2 + 0.0002, [[IDX[n + "_2"], 1]]); });
  una(([x, y, z]) => new THREE.Vector3(x, y, z).applyMatrix4(TH[1]).toArray(), 0.0085, 0.0235, 0.0078, 0.0115, [[IDX.thumb_2, 1]]);
}
/** Cincha alrededor de la manga y, encima, el reloj (izquierda) o la hebilla (derecha). `lcd`: donde va la pantalla del reloj. */
function correaBrazo(o, lado, lcd) {
  const W = (p) => mezcla(pesosManga(p[1] + MUNECA)), h = lado === "L" ? 0.0098 : 0.0112, N = 20, A = (j) => -Math.PI / 2 + (j / N) * 2 * Math.PI, pt = (a, ds, d) => mangaP(CORREA + ds, a, -0.0016 + d);
  for (let j = 0; j < N; j++) { const a = A(j), b = A(j + 1), f = mangaN(() => 0, CORREA, (a + b) / 2), k = o.P.length / 3; for (const [q, u] of [[a, j], [b, j + 1]]) for (const ds of [-h, h]) { o.P.push(...pt(q, ds, 0.0024)); o.N.push(...mangaN(() => 0, CORREA, q)); o.U.push(...enMuestra("cincha", ds > 0 ? 1 : 0, u === j ? 0 : 1)); o.W.push(W(pt(q, ds, 0))); } const s = f[0] * 0 + 1; o.T.push(...(s ? [k, k + 1, k + 2, k + 2, k + 1, k + 3] : [])); for (const ds of [-h, h]) cara(o, [pt(a, ds, 0.0024), pt(b, ds, 0.0024), pt(b, ds, -0.0004), pt(a, ds, -0.0004)], [0, ds, 0], "negro", W); }
  const c = CARA[lado], n = mangaN(() => 0, CORREA, c), O = pt(c, 0, 0.0014), y = [0, 1, 0], x = [n[1] * y[2] - n[2] * y[1], n[2] * y[0] - n[0] * y[2], n[0] * y[1] - n[1] * y[0]], Q = (u, v, w) => O.map((q, i) => q + x[i] * u + y[i] * v + n[i] * w), w1 = mezcla(pesosManga(CORREA));
  const prisma = (C, z0, z1, ch, lados, tapa) => { const T = C.map(([u, v]) => { const l = Math.hypot(u, v), f = (l - ch) / l; return [u * f, v * f]; }), m = C.length; for (let i = 0; i < m; i++) { const j = (i + 1) % m, f = x.map((q, k) => q * (C[i][0] + C[j][0]) + y[k] * (C[i][1] + C[j][1])); cara(o, [Q(...C[i], z0), Q(...C[j], z0), Q(...C[j], z1 - ch), Q(...C[i], z1 - ch)], f, lados, w1); cara(o, [Q(...C[i], z1 - ch), Q(...C[j], z1 - ch), Q(...T[j], z1), Q(...T[i], z1)], f.map((q, k) => q + n[k] * Math.hypot(...f)), tapa, w1); } return T; };
  const oct = (a, b, k) => [[a, b - k], [a - k, b], [k - a, b], [-a, b - k], [-a, k - b], [k - a, -b], [a - k, -b], [a, k - b]];
  if (lado === "L") { // reloj inteligente: caja redondeada de metal oscuro, cristal casi de borde a borde (malla propia, `lcd`), corona y botón
    const red = (a, b, r, k = 5) => { const L = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= k; i++) { const t = ((a0 + (90 * i) / k) * Math.PI) / 180; L.push([sx * (a - r) + r * Math.cos(t), sy * (b - r) + r * Math.sin(t)]); } return L; };
    const A = 0.0232, B = 0.0252, z = 0.0112, T = prisma(red(A, B, 0.0082), -0.0045, z, 0.0026, "negro", "metal"), V = red(A - 0.0031, B - 0.0031, 0.0062); cara(o, T.map((q) => Q(...q, z)), n, "negro", w1);
    const a = A - 0.0031, b = B - 0.0031; cara(lcd, V.map((q) => Q(...q, z + 0.0004)), n, "esfera", w1); lcd.U = V.flatMap(([u, v]) => [0.5 + u / (2 * a), 0.5 - v / (2 * b)]); // (cristal: la imagen entera, 0..1)
    for (const [v0, v1, d, h0, h1] of [[-0.0105, -0.0035, 0.0022, 0.0018, 0.0082], [0.0035, 0.0125, 0.0011, 0.0028, 0.0072]]) { const u0 = -A - d, u1 = -A + 0.0006, P = (u, v, w) => Q(u, v, w); // corona y botón, hacia la mano
      cara(o, [P(u0, v0, h0), P(u0, v1, h0), P(u0, v1, h1), P(u0, v0, h1)], x.map((q) => -q), "metal", w1); cara(o, [P(u0, v0, h1), P(u0, v1, h1), P(u1, v1, h1), P(u1, v0, h1)], n, "metal", w1); cara(o, [P(u0, v0, h0), P(u0, v1, h0), P(u1, v1, h0), P(u1, v0, h0)], n.map((q) => -q), "negro", w1); for (const [v, k] of [[v0, -1], [v1, 1]]) cara(o, [P(u0, v, h0), P(u1, v, h0), P(u1, v, h1), P(u0, v, h1)], y.map((q) => q * k), "metal", w1); }
  } else { // hebilla de suelta rápida: dos piezas con su hueco y pestañas
    const T = prisma(oct(0.0155, 0.0135, 0.004), -0.002, 0.0062, 0.0018, "negro", "metal"); cara(o, T.map((q) => Q(...q, 0.0062)), n, "goma", w1, T.map(() => [0.02, 0.02])); for (const v of [-1, 1]) cara(o, [Q(-0.0098, v * 0.0024, 0.0066), Q(0.0098, v * 0.0024, 0.0066), Q(0.0078, v * 0.0088, 0.0066), Q(-0.0078, v * 0.0088, 0.0066)], n, "metal", w1);
  }
}
const orienta = (o) => { let s = 0; for (let t = 0; t < o.T.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => o.T[t + k] * 3), u = [0, 1, 2].map((k) => o.P[b + k] - o.P[a + k]), v = [0, 1, 2].map((k) => o.P[c + k] - o.P[a + k]); s += (u[1] * v[2] - u[2] * v[1]) * o.N[a] + (u[2] * v[0] - u[0] * v[2]) * o.N[a + 1] + (u[0] * v[1] - u[1] * v[0]) * o.N[a + 2]; } if (s < 0) for (let t = 0; t < o.T.length; t += 3) [o.T[t], o.T[t + 1]] = [o.T[t + 1], o.T[t]]; return o; };

console.log("guante"); const G = mallaSDF(guante, [-0.056, -0.064, -0.034], [0.092, 0.2, 0.06], 0.00115, TRI_GUANTE, (c) => c[1] > -0.054, true);
console.log("nudillos"); const K = mallaSDF((x, y, z) => GUARDA(x, y, z), [-0.05, 0.04, -0.026], [0.05, 0.1, 0.012], 0.0009, 430, (c) => guante(...c) > -0.0004);
const MANO = orienta(cuerpo(G.P, G.N, G.T, uvGuante(G.P, G.T), (x, y, z) => pesosMano(x, y, z))), NUDI = orienta(cuerpo(K.P, K.N, K.T, uvDorso(K.P, K.T), (x, y, z) => pesosMano(x, y, z, true))), MANGAM = orienta(manga());
const junta = (...L) => { const o = { P: [], N: [], U: [], W: [], T: [] }; for (const q of L) { const b = o.P.length / 3; for (const k of ["P", "N", "U"]) o[k] = o[k].concat(q[k]); o.W = o.W.concat(q.W); o.T = o.T.concat(q.T.map((i) => i + b)); } return o; }, vacia = () => ({ P: [], N: [], U: [], W: [], T: [] });
const mat = (n, hex, r, m = 0) => ({ name: n, pbrMetallicRoughness: { baseColorFactor: [...new THREE.Color(hex).toArray(), 1], metallicFactor: m, roughnessFactor: r } });
/** Combinaciones de color: manga, guante, piezas duras y parche. (23/12: el usuario pidió brazos más oscuros y sin azul; «pizarra» es la anterior.) */
const PALETA = { negro: [0x232325, 0x3a2f24, 0x161618, 0xc2601e], grafito: [0x2f2f30, 0x2a2520, 0x17181a, 0xc2601e], topo: [0x38322c, 0x211e1c, 0x17171a, 0xc2601e], coyote: [0x4a3b2a, 0x25221e, 0x18181a, 0xc2601e], pizarra: [0x4b5462, 0x43392f, 0x2c2f34, 0xe07a2a] }, iP = process.argv.indexOf("--paleta"), TONO = PALETA[iP > 0 ? process.argv[iP + 1] : "grafito"];
if (!TONO) throw new Error("paletas: " + Object.keys(PALETA).join(", "));
const PIEZAS = Object.fromEntries(["R", "L"].map((lado) => {
  const dura = vacia(), lcd = vacia(); placas(dura); correaBrazo(dura, lado, lcd); // (las caras sueltas ya salen orientadas; la cincha se comprueba aparte)
  for (let t = 0; t < dura.T.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => dura.T[t + k] * 3), u = [0, 1, 2].map((k) => dura.P[b + k] - dura.P[a + k]), v = [0, 1, 2].map((k) => dura.P[c + k] - dura.P[a + k]); if ((u[1] * v[2] - u[2] * v[1]) * dura.N[a] + (u[2] * v[0] - u[0] * v[2]) * dura.N[a + 1] + (u[0] * v[1] - u[1] * v[0]) * dura.N[a + 2] < 0) [dura.T[t], dura.T[t + 1]] = [dura.T[t + 1], dura.T[t]]; }
  const L = [[MANGAM, mat("manga", TONO[0], 0.82)], [orienta(parche(CARA[lado])), mat("parche", TONO[3], 0.7)], [junta(NUDI, dura), mat("refuerzo", TONO[2], 0.64, 0.02)], [MANO, mat("guante", TONO[1], 0.78)], ...(lado === "L" ? [[lcd, mat("pantalla", 0x050506, 0.09)]] : [])];
  console.log(lado, L.map(([o, m]) => `${m.name} ${o.T.length / 3}`).join(" · "), "· total", L.reduce((a, [o]) => a + o.T.length / 3, 0)); return [lado, L];
}));
function escribir(lado) {
  const PRIMS = PIEZAS[lado];
  const f = DIR + `brazo_v2_${lado}.glb`, b = readFileSync(f), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl)), bin = b.slice(28 + jl), sk = j.accessors[j.skins[0].inverseBindMatrices], sv = j.bufferViews[sk.bufferView], ibm = Buffer.from(bin.slice((sv.byteOffset ?? 0) + (sk.byteOffset ?? 0), (sv.byteOffset ?? 0) + (sk.byteOffset ?? 0) + sk.count * 64));
  const ch = [], bv = [], ac = []; let off = 0; const push = (buf, x, target) => { const p = Buffer.concat([buf, Buffer.alloc((4 - (buf.length % 4)) % 4)]); bv.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...(target ? { target } : {}) }); ch.push(p); off += p.length; return ac.push({ bufferView: bv.length - 1, ...x }) - 1; }, B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const inv = push(ibm, { componentType: 5126, count: sk.count, type: "MAT4" }), S = lado === "R" ? -1 : 1;
  const prims = PRIMS.map(([o], i) => { const n = o.P.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), J = new Uint8Array(n * 4), W = new Float32Array(n * 4), T = new Uint16Array(o.T), lo = [9, 9, 9], hi = [-9, -9, -9]; for (let v = 0; v < n; v++) { P.set([S * o.P[v * 3], -o.P[v * 3 + 2], -(MUNECA + o.P[v * 3 + 1])], v * 3); const l = Math.hypot(o.N[v * 3], o.N[v * 3 + 1], o.N[v * 3 + 2]); N.set([S * o.N[v * 3] / l, -o.N[v * 3 + 2] / l, -o.N[v * 3 + 1] / l], v * 3); o.W[v].forEach(([h, w], k) => { J[v * 4 + k] = h; W[v * 4 + k] = w; }); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[v * 3 + k]); hi[k] = Math.max(hi[k], P[v * 3 + k]); } }
    // (la izquierda es la imagen en el espejo: las caras se dan la vuelta)
    if (S > 0) for (let t = 0; t < T.length; t += 3) [T[t], T[t + 1]] = [T[t + 1], T[t]];
    return { attributes: { POSITION: push(B(P), { componentType: 5126, count: n, type: "VEC3", min: lo, max: hi }, 34962), NORMAL: push(B(N), { componentType: 5126, count: n, type: "VEC3" }, 34962), TEXCOORD_0: push(B(new Float32Array(o.U)), { componentType: 5126, count: n, type: "VEC2" }, 34962), ...(o.C ? { COLOR_0: push(B(new Float32Array(o.C)), { componentType: 5126, count: n, type: "VEC3" }, 34962) } : {}), JOINTS_0: push(B(J), { componentType: 5121, count: n, type: "VEC4" }, 34962), WEIGHTS_0: push(B(W), { componentType: 5126, count: n, type: "VEC4" }, 34962) }, indices: push(B(T), { componentType: 5123, count: T.length, type: "SCALAR" }, 34963), material: i }; });
  j.meshes[0].primitives = prims; j.materials = PRIMS.map(([, m]) => m); j.skins[0].inverseBindMatrices = inv; j.accessors = ac; j.bufferViews = bv; j.buffers = [{ byteLength: off }]; delete j.extensionsUsed; j.asset.generator = "brazos-fp";
  const js0 = Buffer.from(JSON.stringify(j)), js = Buffer.concat([js0, Buffer.alloc((4 - (js0.length % 4)) % 4, 32)]), h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write("glTF", 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + off, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(off, 0); h2.writeUInt32LE(0x004e4942, 4); writeFileSync(f, Buffer.concat([h, js, h2, ...ch]));
}
escribir("R"); escribir("L");
if (process.argv.includes("--texturas")) { console.log("texturas"); const { hornear } = await import("./lib/hornear-brazos.mjs"); await hornear({ MANO, MANGAM, NUDI, guante, GUARDA, detalle, detalleGuarda, mangaFina, mangaZona, mangaN, TELA, MUESTRA, arrugas, COL, CARTA, LADO, DIR, ruido, createRequire }); }
