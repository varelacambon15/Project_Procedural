#!/usr/bin/env node
// Rehace por código piezas pequeñas del kit con pocos triángulos (gatillo, silenciadores, compensador, linternas, puntos rojos, cargadores): misma caja, mismos
// enganches, mismo identificador y los mismos materiales.   node tools/piezas-finas.mjs [id…]
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { boxOf, build, parse, profile, r4, trisOf } from "./glb-piezas.mjs";
import { sombra } from "./lib/biselar.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), PI = Math.PI;
/** Torneado alrededor de X: perfil [x, radio]. `suave` = ángulo (grados) por debajo del cual la arista se ve redonda. */
const torno = (p, lados = 24) => { const g = new THREE.LatheGeometry(p.map(([x, r]) => new THREE.Vector2(r, x)), lados); g.rotateZ(-PI / 2); return g; };
/** Contorno antihorario y huecos horarios: si no, las paredes de los huecos salen del revés. */
const forma = (q, hue) => { const v = q.map((x) => new THREE.Vector2(...x)), cw = THREE.ShapeUtils.isClockWise, s = new THREE.Shape(cw(v) ? v.reverse() : v); for (const h of hue) { const w = h.map((x) => new THREE.Vector2(...x)); s.holes.push(new THREE.Path(cw(w) ? w : w.reverse())); } return s; };
/** Sección en el plano YZ extruida de x0 a x1, con bisel. */
const tramo = (poly, x0, x1, c = 0.0004, hue = []) => { const f = (q) => q.map(([y, z]) => [z, y]), s = forma(f(poly), hue.map(f));
  const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0 - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelOffset: -c, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, x0 + c); g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)); // (z → x, y → y, x → z)
  const i = g.index ? g.toNonIndexed() : g, P = i.attributes.position.array; for (let t = 0; t < P.length; t += 9) for (let k = 0; k < 3; k++) [P[t + 3 + k], P[t + 6 + k]] = [P[t + 6 + k], P[t + 3 + k]]; return i; }; // (la matriz invierte las caras)
/** Perfil XY extruido en Z (centrado), con bisel. */
const perfil = (poly, z0, z1, c = 0.0004, hue = [], seg = 1) => { const s = forma(poly, hue), g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelOffset: -c, bevelSegments: seg, curveSegments: 1 }); g.translate(0, 0, z0 + c); return g; };
const circ = (r, n, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + (i / n) * 2 * PI) * r, Math.sin(a0 + (i / n) * 2 * PI) * r]);
/** Corona con `n` canales de `prof` metros de fondo y `f` de anchura (fracción del paso). */
const acanalada = (r, n, prof, f = 0.42) => { const o = []; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, w = (2 * PI) / n; for (const [u, h] of [[-0.5 + f / 2, 0], [-0.25 + f / 4, 0], [0, 0], [0.25 - f / 4, 0], [0.5 - f / 2, 0], [0.5 - f * 0.28, prof], [0.5, prof * 1.12], [0.5 + f * 0.28, prof]].slice(0, f > 0.3 ? 8 : 6)) o.push([Math.cos(a + u * w) * (r - h), Math.sin(a + u * w) * (r - h)]); } return o; };
const anima = (x, r, largo = 0.03) => [torno([[x - largo, 0], [x - largo, r], [x, r]], 18)];
const en = (g, x, y, z) => (g.translate(x, y, z), g);
/** Bloque biselado entre dos esquinas, con el perfil visto a lo largo de X (esquinas matadas `k`). */
const bloque = (x0, x1, y0, y1, z0, z1, k = 0.0012, c = 0.0005) => tramo([[y1, z0 + k], [y1, z1 - k], [y1 - k, z1], [y0 + k, z1], [y0, z1 - k], [y0, z0 + k], [y0 + k, z0], [y1 - k, z0]], x0, x1, c);
/** Tornillo de cabeza hexagonal hueca mirando a `eje` ("z", "-z" o "y"). */
const tornillo = (x, y, z, r, eje = "z", h = 0.0014) => { const g = torno([[-0.0005, r], [h * 0.7, r], [h, r * 0.82], [h, r * 0.52], [h * 0.35, r * 0.46], [h * 0.35, 0]], r < 0.003 ? 8 : 10); eje === "y" ? g.rotateZ(PI / 2) : g.rotateY(eje === "z" ? -PI / 2 : PI / 2); return en(g, x, y, z); };
/** Interpola una polilínea [y, x] (y decreciente). */
const inter = (L, y) => { for (let i = 1; i < L.length; i++) if (y >= L[i][0]) { const [a, b] = [L[i - 1], L[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); } return L.at(-1)[1]; };
/**
 * Cargador de fusil: cuerpo de chapa con lomos reforzados delante y detrás, canales a lo largo que siguen la curva, estrías de agarre,
 * testigos de munición, labios con el primer cartucho y zócalo con retén. `izq` y `der`: bordes [y, x]; `base` = [y del zócalo a la izquierda, inclinación, alto].
 */
const cargador = ({ izq, der, z, y1, base, est, can, tes }) => {
  const g = [], [yb, inc, hb] = base, YB = (x) => yb + hb + (x - izq.at(-1)[1]) * inc, borde = (L, d) => L.map(([y, x]) => [x + d, y]), cx = (f, y) => inter(izq, y) + (inter(der, y) - inter(izq, y)) * f;
  const ult = (L) => { const [y, x] = L.at(-1); return [x, y]; }, a = ult(izq), b = ult(der);
  g.push(perfil([...borde(der, -0.0006), [b[0] - 0.0006, YB(b[0]) - 0.001], [a[0] + 0.0006, YB(a[0]) - 0.001], ...borde(izq, 0.0006).reverse()], -z + 0.0009, z - 0.0009, 0.0016)); // cuerpo
  // Lomos delantero y trasero: la chapa doblada, más gruesa que el centro
  const franja = (f0, f1, ya, yc, h, c = 0.0004) => { const n = Math.max(2, Math.round((ya - yc) / 0.014)), p = []; for (let i = 0; i <= n; i++) { const y = ya + ((yc - ya) * i) / n; p.push([cx(f0, y), y]); } for (let i = n; i >= 0; i--) { const y = ya + ((yc - ya) * i) / n; p.push([cx(f1, y), y]); } return [1, -1].map((s) => perfil(p, s > 0 ? z - 0.002 : -z + 0.0009 - h, s > 0 ? z - 0.0009 + h : -z + 0.002, c)); };
  const yf = Math.min(YB(a[0]), YB(b[0])) + 0.004, w = Math.abs(inter(der, -0.02) - inter(izq, -0.02));
  g.push(...franja(0.02, 0.2, y1 - 0.004, yf, 0.0009), ...franja(0.8, 0.98, y1 - 0.004, YB(b[0]) + 0.003, 0.0009));
  for (const f of can.f) g.push(...franja(f - 0.0021 / w, f + 0.0021 / w, can.y[0], can.y[1], 0.0007, 0.0003)); // canales
  for (let i = 0; i < est.n; i++) { const y = est.y - i * est.p, x0 = cx(0.235, y), x1 = cx(0.765, y), t = inc * (x1 - x0); for (const s of [1, -1]) g.push(perfil([[x0, y - 0.0013], [x1, y - 0.0013 + t], [x1 - 0.0006, y + 0.0013 + t], [x0 + 0.0006, y + 0.0013]], s > 0 ? z - 0.002 : -z - 0.0001, s > 0 ? z + 0.0001 : -z + 0.002, 0.0004)); } // agarre
  for (let i = 0; i < est.n; i++) { const y = est.y - i * est.p + inc * w, x = inter(der, y); g.push(bloque(x - 0.002, x + 0.0006, y - 0.0014, y + 0.0014, -z * 0.62, z * 0.62, 0.0006, 0.0003)); }
  for (const y of tes) for (const s of [1, -1]) { const t = torno([[-0.0005, 0.0021], [0.0004, 0.0021], [0.0007, 0.0017], [0.0001, 0.0013], [0.0001, 0]], 8); t.rotateY(s > 0 ? -PI / 2 : PI / 2); g.push(en(t, cx(0.89, y), y, s * (z - 0.0003))); }
  // Zócalo: más ancho, con sus cantos rebajados y el retén por debajo
  const P = (x, d) => [x, YB(x) + d]; g.push(perfil([P(a[0] - 0.0012, 0.0012), P(a[0] - 0.0012, -hb + 0.002), P(a[0] + 0.001, -hb), P(b[0] + 0.002, -hb), P(b[0] + 0.004, -hb + 0.002), P(b[0] + 0.004, -0.001), P(b[0] + 0.002, 0.0012)], -z - 0.0008, z + 0.0008, 0.0011));
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const x = a[0] + (b[0] - a[0]) * (0.3 + i * 0.13); g.push(perfil([P(x, -hb + 0.0024), P(x + 0.0026, -hb + 0.0024), P(x + 0.0026, -0.0018), P(x, -0.0018)], s > 0 ? z : -z - 0.0014, s > 0 ? z + 0.0014 : -z, 0.0003)); }
  // Boca: labios, elevador y el primer cartucho
  const xa = inter(izq, 0) + 0.0012, xb = inter(der, 0) - 0.0012, zl = 0.0128; for (const s of [1, -1]) g.push(perfil([[xa, y1 - 0.004], [xb - 0.011, y1 - 0.004], [xb - 0.0135, 0.0026], [xa + 0.034, 0.0052], [xa + 0.029, 0.0096], [xa + 0.002, 0.0104], [xa, 0.0086]], s > 0 ? zl - 0.0052 : -zl, s > 0 ? zl : -zl + 0.0052, 0.0009));
  g.push(perfil([[xa, y1 - 0.004], [xa + 0.0018, y1 - 0.004], [xa + 0.0018, 0.0096], [xa, 0.0086]], -zl + 0.002, zl - 0.002, 0.0003), en(torno([[xa + 0.0025, 0], [xa + 0.0025, 0.0044], [xa + 0.0036, 0.0044], [xa + 0.0042, 0.0038], [xa + 0.005, 0.0047], [xa + 0.034, 0.0045], [xa + 0.0385, 0.0029], [xa + 0.044, 0.0028], [xa + 0.05, 0.0018], [xa + 0.0535, 0]], 12), 0, 0.0056, 0.0012));
  return [g]; };
const RECTO = (y0) => [[[0.002, -0.0326], [y0, -0.0326]], [[0.002, 0.0326], [y0, 0.0326]]];
const PIEZAS = {
  "k-magazine-556-01": () => cargador({ izq: [[0.002, -0.0326], [-0.0515, -0.0326], [-0.067, -0.0319], [-0.0824, -0.0298], [-0.0979, -0.0277], [-0.1133, -0.0253], [-0.1288, -0.0212], [-0.1443, -0.017], [-0.158, -0.0133]], der: [[0.002, 0.0326], [-0.0515, 0.0326], [-0.067, 0.0335], [-0.0824, 0.0361], [-0.0979, 0.0393], [-0.1133, 0.0438], [-0.1288, 0.0484], [-0.142, 0.0522]], z: 0.0146, y1: 0.0015, base: [-0.1737, 0.27, 0.0115], est: { n: 6, y: -0.112, p: 0.0066 }, can: { f: [0.36, 0.5, 0.64], y: [-0.03, -0.102] }, tes: [-0.075, -0.105, -0.13] }),
  "k-magazine-556-02": () => { const [izq, der] = RECTO(-0.088); return cargador({ izq, der, z: 0.0146, y1: 0.0015, base: [-0.0985, 0.135, 0.0095], est: { n: 5, y: -0.058, p: 0.0062 }, can: { f: [0.36, 0.5, 0.64], y: [-0.02, -0.05] }, tes: [-0.04, -0.062] }); },
  "k-magazine-556-03": () => { const [izq, der] = RECTO(-0.166), L = (y0) => RECTO(y0), g = cargador({ izq, der, z: 0.0208, y1: -0.066, base: [-0.1762, 0, 0.0105], est: { n: 6, y: -0.124, p: 0.0066 }, can: { f: [0.36, 0.5, 0.64], y: [-0.08, -0.116] }, tes: [-0.09, -0.115, -0.14] })[0];
    // (cuatro hileras abajo, dos arriba: el cuello se ensancha en un faldón inclinado)
    g.push(bloque(-0.032, 0.032, -0.064, 0.0015, -0.0138, 0.0138, 0.0016, 0.0009), ...[1, -1].map((s) => tramo([[-0.0525, s * 0.013], [-0.0535, s * 0.0139], [-0.068, s * 0.0207], [-0.074, s * 0.0207], [-0.074, s * 0.01], [-0.0525, s * 0.01]], -0.032, 0.032, 0.0005)), ...[0.36, 0.5, 0.64].flatMap((f) => [1, -1].map((s) => { const x = -0.0326 + 0.0652 * f; return bloque(x - 0.0021, x + 0.0021, -0.049, -0.018, s > 0 ? 0.013 : -0.0146, s > 0 ? 0.0146 : -0.013, 0.0004, 0.0003); }))); return [g]; },
  // Linterna gruesa: cabeza con aletas y corona almenada, cuerpo moleteado, tapón con pulsador y brida al raíl
  "k-att-flashlight-west": () => { const cy = -0.037, cz = -0.0011, e = (L) => L.map((g) => en(g, 0, cy, cz)), R = 0.0258;
    return [e([torno([[0.0255, 0.0165], [0.0305, 0.0168], [0.039, 0.0236], [0.041, 0.0246], [0.0425, 0.0246], [0.0432, 0.0226], [0.0452, 0.0226], [0.0459, 0.025], [0.0488, 0.025], [0.0495, 0.0228], [0.0515, 0.0228], [0.0522, 0.0254], [0.0551, 0.0254], [0.0558, 0.0232], [0.0578, 0.0232], [0.0585, R], [0.0725, R]], 28), tramo(acanalada(R, 10, 0.0022, 0.34), 0.072, 0.0772, 0.0005, [circ(0.0222, 24)]), torno([[0.0725, 0.0222], [0.0722, 0.0205], [0.0715, 0.0174]], 24),
        torno([[-0.0375, 0.0168], [-0.0395, 0.0182], [-0.052, 0.0182], [-0.0545, 0.0168], [-0.0545, 0.0118], [-0.059, 0.0112], [-0.0601, 0.0095], [-0.0601, 0]].reverse(), 24), tramo(acanalada(0.0191, 12, 0.0009, 0.28), -0.051, -0.041, 0.0005)]),
      [...e([torno([[-0.038, 0.0158], [0.0262, 0.0158]], 26), ...[-0.0335, 0.0165].map((x) => tramo(acanalada(0.0168, 12, 0.0009, 0.28), x, x + 0.0065, 0.0004)), torno([[-0.0128, 0.0158], [-0.0124, 0.0178], [-0.0076, 0.0178], [-0.0072, 0.0158]], 26), torno([[0.0056, 0.0158], [0.006, 0.0178], [0.0108, 0.0178], [0.0112, 0.0158]], 26)]),
        bloque(-0.0185, 0.0165, cy + 0.013, -0.0048, cz - 0.0085, cz + 0.0085, 0.002), bloque(-0.03, 0.028, -0.0066, 0.0042, cz - 0.0165, cz + 0.0165, 0.0022), bloque(-0.024, -0.008, -0.0085, 0.0018, cz + 0.016, cz + 0.0192, 0.0008), bloque(0.006, 0.022, -0.0085, 0.0018, cz + 0.016, cz + 0.0192, 0.0008), tornillo(-0.016, -0.0032, cz + 0.0192, 0.0034), tornillo(0.014, -0.0032, cz + 0.0192, 0.0034), tornillo(-0.01, cy + 0.0205, cz + 0.0084, 0.0022), tornillo(0.0084, cy + 0.0205, cz + 0.0084, 0.0022)], "="]; },
  // Linterna fina: tubo moleteado con dos bridas de anilla, cabeza con aletas y tapón
  "k-att-flashlight-east": () => { const cy = -0.0311, e = (L) => L.map((g) => en(g, 0, cy, 0)), br = (x) => [en(torno([[x, 0.0118], [x + 0.0004, 0.0156], [x + 0.0126, 0.0156], [x + 0.013, 0.0118]], 24), 0, cy, 0), bloque(x + 0.0008, x + 0.0122, cy + 0.011, -0.0062, -0.0068, 0.0068, 0.001), bloque(x - 0.006, x + 0.019, -0.0078, 0.0036, -0.0142, 0.0142, 0.0018), bloque(x - 0.002, x + 0.015, -0.0092, 0.0012, 0.0136, 0.0168, 0.0008), tornillo(x + 0.0065, -0.004, 0.0168, 0.0032), tornillo(x + 0.0065, cy + 0.0158, 0.0067, 0.002)], R = 0.0205;
    return [e([torno([[0.046, 0.0122], [0.05, 0.0126], [0.064, 0.0186], [0.066, 0.019], [0.0666, 0.0172], [0.0686, 0.0172], [0.0692, 0.0194], [0.0716, 0.0194], [0.0722, 0.0176], [0.0742, 0.0176], [0.0748, 0.0198], [0.0772, 0.0198], [0.0778, 0.018], [0.0798, 0.018], [0.0806, R], [0.095, R]], 28), tramo(acanalada(0.0211, 9, 0.002, 0.34), 0.0945, 0.0996, 0.0005, [circ(0.0176, 24)]), torno([[0.0948, 0.0176], [0.0944, 0.016], [0.0938, 0.014]], 24), torno([[-0.0811, 0], [-0.0811, 0.0082], [-0.08, 0.0095], [-0.0765, 0.0098], [-0.0765, 0.0126], [-0.0745, 0.0138], [-0.062, 0.0138], [-0.0605, 0.012]], 24), tramo(acanalada(0.0145, 11, 0.0008, 0.28), -0.073, -0.0635, 0.0004)]),
      [...e([torno([[-0.0615, 0.0114], [0.0465, 0.0114]], 24), ...[-0.0125, -0.0035].map((x) => tramo(acanalada(0.0122, 12, 0.0008, 0.28), x, x + 0.0066, 0.0003)), torno([[-0.0831, 0], [-0.0831, 0.0052], [-0.0822, 0.0062], [-0.0808, 0.0062]], 18)]), ...br(-0.0385), ...br(0.02)], "="]; },
  // Silenciador de rosca rápida: tuerca hexagonal con enganche, cuerpo con chaqueta perforada y tapa atornillada
  "k-att-suppressor-lp5bokitsup": () => { const R = 0.0172, hex = circ(R, 6).flatMap(([y, z], i, a) => { const [u, v] = a[(i + 1) % 6]; return [[y * 0.94 + u * 0.06, z * 0.94 + v * 0.06], [y * 0.06 + u * 0.94, z * 0.06 + v * 0.94]]; }), aro = (x, l = 0.0032) => [[x, R], [x + 0.0007, R - 0.001], [x + l - 0.0007, R - 0.001], [x + l, R]], ov = [];
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const x = 0.052 + i * 0.021, a = Array.from({ length: 8 }, (_, q) => { const t = ((q + 0.5) / 8) * 2 * PI; return [x + Math.cos(t) * 0.0021 + Math.sign(Math.cos(t)) * 0.0042, Math.sin(t) * 0.0021]; }); const g = perfil(a, 0, 0.0013, 0.0003); g.translate(0, 0, R - 0.0006); g.rotateX(((k + (i % 2) / 2) / 6) * 2 * PI); g.fuera = (v) => v.every((w) => Math.hypot(w.y, w.z) < R - 0.0002); ov.push(g); }
    return [[torno([[0, 0.0085], [0, 0.0128], [0.0014, 0.0142], [0.0045, 0.0142]], 24), tramo(hex, 0.0035, 0.0135, 0.0007), torno([[0.013, 0.0138], [0.0155, 0.0138], [0.0162, 0.0158], [0.018, R], ...aro(0.0235), ...aro(0.029), [0.0415, R], [0.0422, R - 0.0008], [0.1368, R - 0.0008], [0.1375, R], ...aro(0.1405), [0.1505, R], [0.1525, 0.0163], [0.1565, 0.0163], [0.1585, 0.0157], [0.161, 0.0138], [0.161, 0.0112], [0.1592, 0.0104], [0.1592, 0.0062]], 28), ...ov, ...anima(0.1592, 0.0062), ...Array.from({ length: 6 }, (_, i) => { const t = torno([[0, 0.0011], [0.0009, 0.0011], [0.0013, 0.0007], [0.0013, 0]], 6); return en(t, 0.1590, Math.cos((i / 6) * 2 * PI) * 0.0083, Math.sin((i / 6) * 2 * PI) * 0.0083); })]]; },
  // Punto rojo diminuto: base con brida rápida, torretas de corrección, tapa de la pila y aro completo alrededor de la lente
  "k-att-reddot-lp4prminiqb": () => { const Z = 0.0178, ly = 0.0317, r0 = 0.0167, r1 = 0.0193, arco = (r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [ly + Math.sin(t) * r, 0.0002 + Math.cos(t) * r]; });
    const marco = [...arco(r1, -0.25, PI + 0.25, 16), [0.011, -Z], [0.011, Z]], cu = perfil([[-0.0232, 0.0055], [0.0232, 0.0055], [0.0232, 0.0128], [0.0218, 0.0142], [0.0138, 0.0142], [0.0112, 0.0162], [0.0052, 0.0168], [-0.0165, 0.0168], [-0.0215, 0.0148], [-0.0232, 0.0122]], -Z, Z, 0.0008);
    return [[cu, tramo(marco, 0.0165, 0.0232, 0.0006, [arco(r0, 0, 2 * PI, 22).slice(0, -1)]), bloque(-0.0205, 0.0205, 0, 0.006, -0.0152, 0.0152, 0.0014), bloque(-0.012, 0.012, 0.0006, 0.0074, 0.0148, 0.0186, 0.0008), tornillo(-0.0065, 0.004, 0.0186, 0.0024, "z", 0.001), tornillo(0.0065, 0.004, 0.0186, 0.0024, "z", 0.001),
      en(torno([[0, 0.0064], [0.0016, 0.0064], [0.0022, 0.0058], [0.0022, 0.0044], [0.0016, 0.004], [0.0016, 0]], 20).rotateZ(PI / 2), -0.0092, 0.0166, 0), en(perfil([[-0.0036, -0.0006], [0.0036, -0.0006], [0.0036, 0.0006], [-0.0036, 0.0006]], 0, 0.0008, 0.0002).rotateX(-PI / 2), -0.0092, 0.0181, 0), tornillo(0.0052, 0.0108, Z, 0.0034, "z", 0.0018), tornillo(-0.0128, 0.0105, -Z, 0.0036, "-z", 0.0018), tornillo(-0.0015, 0.0105, -Z, 0.0036, "-z", 0.0018),
      ...[0, 1, 2, 3].map((i) => bloque(-0.0212 + i * 0.0021, -0.0202 + i * 0.0021, 0.0135, 0.0152 + i * 0.0006, -0.0125, 0.0125, 0.0004, 0.0002))], "="]; },
  // Punto rojo de caja: capucha con paredes finas, visera, caja de mandos con botones y brida
  "k-att-reddot-lp4prcajasmg": () => { const Z = 0.0209, pared = [[-0.0463, 0.0095], [0.004, 0.0095], [0.004, 0.0175], [-0.0012, 0.0265], [-0.0036, 0.042], [-0.0085, 0.054], [-0.0415, 0.054], [-0.0463, 0.049]], g = [];
    for (const s of [1, -1]) { const z = [s * 0.0189, s * Z].sort((a, b) => a - b); g.push(perfil(pared, z[0], z[1], 0.0006)); const y = [s * (Z - 0.0006), s * (Z + 0)].sort((a, b) => a - b); g.push(perfil([[-0.0415, 0.0135], [-0.0065, 0.0135], [-0.0085, 0.0225], [-0.0125, 0.0255], [-0.0415, 0.0255]], y[0], y[1], 0.0002)); }
    g.push(perfil([[-0.0463, 0.0095], [0.0035, 0.0095], [0.0035, 0.0138], [-0.0463, 0.0138]], -0.0192, 0.0192, 0.0005), perfil([[-0.0408, 0.0523], [-0.0092, 0.0523], [-0.0086, 0.054], [-0.0412, 0.054]], -0.0192, 0.0192, 0.0005), ...[0, 1, 2, 3, 4].map((i) => bloque(-0.0375 + i * 0.0056, -0.0352 + i * 0.0056, 0.0532, 0.054, -0.0135, 0.0135, 0.0003, 0.0002)));
    g.push(perfil([[0.003, 0.0095], [0.0463, 0.0095], [0.0463, 0.0212], [0.0438, 0.0248], [0.0405, 0.0262], [0.0085, 0.0262], [0.003, 0.0232]], -0.0186, 0.0186, 0.001), bloque(-0.038, 0.04, 0, 0.0102, -0.0162, 0.0162, 0.0016), bloque(-0.03, -0.008, 0.0008, 0.0088, 0.0156, 0.0196, 0.0009), bloque(0.012, 0.034, 0.0008, 0.0088, 0.0156, 0.0196, 0.0009), tornillo(-0.019, 0.0048, 0.0196, 0.0032, "z", 0.0013), tornillo(0.023, 0.0048, 0.0196, 0.0032, "z", 0.0013));
    g.push(en(torno([[0, 0.0066], [0.0012, 0.0066], [0.0018, 0.006], [0.0018, 0.0046], [0.0012, 0.0042], [0.0012, 0]], 20).rotateY(-PI / 2), 0.0335, 0.0176, 0.0184), ...[0.0125, 0.0205].map((x) => perfil([[x - 0.0028, 0.0148], [x + 0.0028, 0.0148], [x + 0.0028, 0.0204], [x - 0.0028, 0.0204]], 0.0182, 0.0198, 0.0005)), tornillo(0.016, 0.0176, -0.0186, 0.0034, "-z", 0.0018), tornillo(0.0325, 0.0176, -0.0186, 0.0034, "-z", 0.0018), ...[0, 1, 2, 3, 4, 5].map((i) => bloque(0.0145 + i * 0.0038, 0.0163 + i * 0.0038, 0.0255, 0.0268, -0.0125, 0.0125, 0.0004, 0.0002))); return [g, "="]; },
  // Gatillo curvo con cola estriada, eje y orejeta trasera: la hoja se estrecha hacia la punta
  "k-trigger-01": () => {
    const fr = [], tr = [], n = 8, B = (t, p) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); };
    for (let i = 0; i <= n; i++) { fr.push(B(i / n, [[0.0182, -0.0062], [0.0136, -0.0135], [0.0134, -0.0245], [0.0171, -0.0296]])); tr.push(B(i / n, [[0.0051, -0.0152], [0.0062, -0.0212], [0.0098, -0.0272], [0.0156, -0.0312]])); }
    const cuerpo = [[-0.0036, -0.0024], [0.0026, 0.0018], [0.0078, 0.0032], [0.0229, 0.0032], [0.0206, -0.0014], ...fr, [0.0168, -0.0309], ...tr.reverse(), [0.0008, -0.0138], [-0.0036, -0.0112], [-0.0051, -0.0088], [-0.0051, -0.0052]];
    const g = [perfil(cuerpo, -0.0027, 0.0027, 0.0006, [circ(0.0017, 10).map(([x, y]) => [x + 0.0062, y - 0.0046])])];
    // (zapata: más ancha que la hoja, sobre la cara delantera, con tres estrías)
    const zap = (a, b, e, z) => { const p = []; for (let i = a; i <= b; i++) p.push([fr[i][0] + e, fr[i][1]]); for (let i = b; i >= a; i--) p.push([fr[i][0] - 0.0016, fr[i][1] - 0.0002]); return perfil(p, z[0], z[1], 0.0003); };
    g.push(zap(1, 7, 0.0003, [-0.00315, 0.00315])); for (let i = -1; i <= 1; i++) g.push(zap(1, 7, 0.0009, [i * 0.0017 - 0.0004, i * 0.0017 + 0.0004]));
    const eje = torno([[-0.00316, 0], [-0.00316, 0.0011], [-0.0028, 0.0015], [0.0028, 0.0015], [0.00316, 0.0011], [0.00316, 0]], 12); eje.rotateY(PI / 2); eje.translate(0.0062, -0.0046, 0); g.push(eje); return [g];
  },
  // Silenciador largo: anillo de cierre moleteado, cuerpo acanalado, cuello cónico con escalones y boca abocinada con muescas
  "k-att-suppressor-east": () => { const R = 0.0194; return [
    [...anima(0.1476, 0.0066)],
    [torno([[0.0055, 0.0146], [0.0055, 0.0176], [0.0072, R], [0.02, R], [0.0208, R - 0.0009], [0.0222, R - 0.0009], [0.023, R], [0.0285, R], [0.0298, R - 0.0013]], 26), tramo(acanalada(R, 12, 0.0017), 0.0295, 0.0922, 0.0006),
      torno([[0.0918, R - 0.0013], [0.0932, R], [0.1005, R], [0.1035, R - 0.0011], [0.1075, 0.0158], [0.1083, 0.0158], [0.1095, 0.0149], [0.1165, 0.0125], [0.1173, 0.0125], [0.1185, 0.0116], [0.1255, 0.0099], [0.1263, 0.0099], [0.1275, 0.0091], [0.1345, 0.0082], [0.1385, 0.0084], [0.1432, 0.0108], [0.1462, 0.0143]], 26),
      tramo(acanalada(0.0148, 10, 0.0012, 0.36), 0.1455, 0.1487, 0.0005, [circ(0.0104, 18)]), torno([[0.1484, 0.0104], [0.1452, 0.0066], [0.144, 0.0066]], 20)],
    [tramo(acanalada(0.0143, 16, 0.0009, 0.28), -0.0034, 0.006, 0.0005), torno([[-0.0034, 0.0082], [-0.0034, 0.0135]], 24)]]; },
  // Silenciador corto: manguito de montaje ancho y cuerpo liso con aros y rebajes ovalados
  "k-att-suppressor-west": () => { const R = 0.0153, r = []; const ov = [];
    for (let i = 0; i < 5; i++) { const x = 0.036 + i * 0.0185; r.push([x, R], [x + 0.0009, R - 0.0011], [x + 0.0024, R - 0.0011], [x + 0.0033, R]); for (let k = 0; k < 6; k++) { const p = Array.from({ length: 8 }, (_, q) => { const a = ((q + 0.5) / 8) * 2 * PI; return [x + 0.0106 + Math.cos(a) * 0.0014 + Math.sign(Math.cos(a)) * 0.0033, Math.sin(a) * 0.0014]; }); const g = perfil(p, 0, 0.0012, 0.0003); g.fuera = (v) => v.every((w) => Math.hypot(w.y, w.z) < R - 0.0003); g.translate(0, 0, R - 0.0008); g.rotateX((k / 6) * 2 * PI); ov.push(g); } }
    return [[...anima(0.1396, 0.0056)],
      [tramo(acanalada(0.0166, 16, 0.0008, 0.28), -0.0036, 0.019, 0.0006), torno([[0.0188, 0.0158], [0.0205, 0.0166], [0.0245, 0.0166], [0.0262, R], ...r, [0.1345, R], [0.1362, R - 0.0014], [0.1385, R - 0.0018], [0.1398, R - 0.0032], [0.1398, 0.0084], [0.1396, 0.0056]], 26), ...ov, torno([[-0.0036, 0.008], [-0.0036, 0.0155]], 20)],
      [torno([[-0.0007, 0.0095], [0.005, 0.0102]], 20)]]; },
  // Compensador: cilindro con pletina superior y tres cortes de escape abiertos por arriba
  "k-att-compensator-lbocompensador": () => { const R = 0.0102, arco = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [Math.sin(t) * R, Math.cos(t) * R]; }), T = 0.0124, h = [circ(0.0058, 16)], g = [];
    // (secciones [y, z]: entera, con la pletina de arriba; y de corte, abierta por encima del ánima)
    const O = [[T, -0.0034], [T, 0.0034], [T - 0.0016, 0.0046], ...arco(1.02, 0, 3), ...arco(-0.3, -PI + 0.3, 9), ...arco(-PI, -PI - 1.02, 3), [T - 0.0016, -0.0046]], U = [...arco(0.15, -PI - 0.15, 14), [0.0015, -0.0062], [-0.0034, -0.0048], [-0.006, 0], [-0.0034, 0.0048], [0.0015, 0.0062]];
    g.push(torno([[0, 0.0058], [0, 0.0092], [0.0012, 0.0103], [0.0062, 0.0103]], 24)); const c = [0.006, 0.0135, 0.0176, 0.0232, 0.0273, 0.0329, 0.037, 0.0452];
    for (let i = 0; i < c.length - 1; i++) g.push(i % 2 ? tramo(U, c[i] - 0.0003, c[i + 1] + 0.0003, 0.0003) : tramo(O, c[i], c[i + 1], 0.0004, h));
    g.push(torno([[0.0449, 0.0096], [0.0485, 0.0094], [0.05, 0.0082], [0.05, 0.0066], [0.049, 0.0058]], 24)); for (const s of [1, -1]) { const t = torno([[0, 0.0021], [0.0004, 0.0021], [0.0007, 0.0016], [0.0002, 0.0012], [0.0002, 0]], 10); t.rotateY((-s * PI) / 2); t.translate(0.0098, 0.001, s * R * 0.99); g.push(t); } return [g]; },
};
const ids = process.argv.slice(2);
for (const id of ids.length ? ids : Object.keys(PIEZAS)) {
  const e = MAN.kit.find((k) => k.id === id), ps = parse(readFileSync(DIR + e.file)), antes = trisOf(ps), B = boxOf(ps), grupos = PIEZAS[id]();
  const nuevas = grupos.map((L, i) => { if (L === "=") return ps[i]; const P = [], N = []; for (const q of L) { const e0 = q.index ? q.toNonIndexed() : q; e0.scale(1000, 1000, 1000); const g = toCreasedNormals(e0, (32 * PI) / 180), a = g.attributes; g.attributes.position.array.forEach((v, k, A) => (A[k] = v / 1000)); // (en milímetros: la función funde los puntos a menos de 1 cm)
      for (let t = 0; t < a.position.count; t += 3) { const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(a.position, t + k)); if (q.fuera?.(v)) continue; if (v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).length() < 1e-13) continue; for (let k = 0; k < 3; k++) { P.push(...v[k].toArray()); N.push(a.normal.getX(t + k), a.normal.getY(t + k), a.normal.getZ(t + k)); } } }
    return { role: ps[i].role, mat: ps[i].mat, P, N, idx: Array.from({ length: P.length / 3 }, (_, k) => k) }; });
  sombra(nuevas, { reach: 0.008 }).forEach((d, i) => { if (grupos[i] === "=") return; const P = nuevas[i].P; if (e.slot === "Muzzle") for (let k = 0; k < d.length; k += 3) if (Math.hypot(P[k + 1], P[k + 2]) < 0.0067) for (let c = 0; c < 3; c++) d[k + c] *= 0.25; nuevas[i].C = { d, k: 3 }; }); // (ánima a oscuras)
  const Q = boxOf(nuevas), d = Math.max(...[0, 1, 2].flatMap((c) => [Math.abs(Q.lo[c] - B.lo[c]), Math.abs(Q.hi[c] - B.hi[c])]));
  writeFileSync(DIR + e.file, build(nuevas)); e.bounds = { min: Q.lo.map(r4), max: Q.hi.map(r4) }; if (e.profile) e.profile = profile(nuevas, e.profile.top.length); e.triangles = Math.round(trisOf(nuevas)); e.herrajes = true; e.remaster = true;
  console.log(id, "triángulos", antes, "->", e.triangles, "· caja: diferencia máxima", (d * 1000).toFixed(2), "mm");
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
