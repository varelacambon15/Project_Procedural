// Modelado por código en milímetros: extrusiones con bisel por los tres ejes, torneados, moleteados y tornillería.
import * as THREE from "three";
import { normales, redondo } from "./rehacer.mjs";
export { redondo };
/** Rectángulo de cantos redondeados o achaflanados, centrado en `cu`, de `v0` a `v1`. */
export const rr = (cu, hu, v0, v1, r, n = 4) => { const O = []; for (const [su, v, a] of [[1, v0, -90], [1, v1, 0], [-1, v1, 90], [-1, v0, 180]]) for (let i = 0; i <= n; i++) { const w = ((a + (90 * i) / n) * Math.PI) / 180, c = [cu + su * (hu - r), v === v0 ? v0 + r : v1 - r]; O.push([c[0] + Math.cos(w) * r, c[1] + Math.sin(w) * r]); } return O; };
export const circulo = (cu, cv, r, n = 28) => Array.from({ length: n }, (_, i) => [cu + Math.cos((i / n) * 2 * Math.PI) * r, cv + Math.sin((i / n) * 2 * Math.PI) * r]);
export const espejo = (P) => [...P, ...P.map(([z, y]) => [-z, y]).reverse()];
export function modelo() {
  const T = { P: [], N: [], C: [] }, mete = (P, c, ang = 38) => { const N = normales(P.map((v) => v / 1000), ang); for (let i = 0; i < P.length; i++) { T.P.push(P[i] / 1000); T.N.push(N[i]); } for (let i = 0; i < P.length / 3; i++) T.C.push(...c); }, col = (c) => (typeof c === "number" ? [c, c, c] : c);
  /** Extruye `poly` por el eje dado, de `a` a `b`. Eje x: puntos (z, y); eje y: (x, z); eje z: (x, y). `def` deforma cada vértice. */
  const ext = (eje, poly, a, b, c = 0.9, { bisel = 0.5, huecos = [], def, ang } = {}) => {
    const V = (p) => new THREE.Vector2(eje === "x" ? -p[0] : p[0], eje === "y" ? -p[1] : p[1]), giro = (Q) => (THREE.ShapeUtils.isClockWise(Q) ? Q.reverse() : Q), s = new THREE.Shape(giro(poly.map(V))); for (const h of huecos) s.holes.push(new THREE.Path(giro(h.map(V)))); // (con contorno y huecos en el mismo sentido, three orienta bien las paredes de dentro)
   
    const k = Math.min(bisel, (b - a) / 2.2), g = new THREE.ExtrudeGeometry(s, { depth: b - a - 2 * k, bevelEnabled: k > 0.05, bevelThickness: k, bevelSize: k, bevelOffset: -k, bevelSegments: 1, curveSegments: 1 }), A = (g.index ? g.toNonIndexed() : g).getAttribute("position"), P = [];
    for (let i = 0; i < A.count; i++) { const u = A.getX(i), v = A.getY(i), w = A.getZ(i) + a + k; let p = eje === "x" ? [w, v, -u] : eje === "y" ? [u, w, -v] : [u, v, w]; if (def) p = def(...p); P.push(...p); }
    mete(P, col(c), ang);
  };
  /** Torneado de (h, r) alrededor de un eje; `o` = las otras dos coordenadas (x: [y, z]; y: [x, z]; z: [x, y]). `mol` = hondura del moleteado en los tramos de más radio. */
  const tor = (eje, perfil, o, c = 0.9, { n = 28, mol = 0, ang } = {}) => {
    const P = [], R = Math.max(...perfil.map((q) => q[1])), pt = ([h, r], k) => { const a = (k / n) * 2 * Math.PI, q = mol && r > R * 0.97 && k % 2 ? r - mol : r, u = Math.cos(a) * q, v = Math.sin(a) * q; return eje === "x" ? [h, o[0] + u, o[1] + v] : eje === "y" ? [o[0] + v, h, o[1] + u] : [o[0] + u, o[1] + v, h]; };
    for (let i = 0; i + 1 < perfil.length; i++) for (let k = 0; k < n; k++) { const [p1, p2, p3, p4] = [pt(perfil[i], k), pt(perfil[i + 1], k), pt(perfil[i + 1], k + 1), pt(perfil[i], k + 1)]; if (perfil[i][1] > 0) P.push(...p1, ...p4, ...p3); if (perfil[i + 1][1] > 0) P.push(...p1, ...p3, ...p2); }
    mete(P, col(c), ang ?? (mol ? 25 : 38));
  };
  /** Pomo o tapa: sale de `h0` a `h1` (en cualquier sentido) con canto matado y moleteado. */
  const pomo = (eje, h0, h1, r, o, c = 0.75, { mol = 0.5, n = 36, ranura = true } = {}) => {
    const s = Math.sign(h1 - h0), L = Math.abs(h1 - h0), p = [[h0, 0], [h0, r * 0.9], [h0 + s * L * 0.12, r * 0.9], [h0 + s * L * 0.14, r], [h1 - s * L * 0.18, r], [h1, r - L * 0.16], [h1, 0]]; tor(eje, s > 0 ? p : p.reverse(), o, c, { mol, n });
    if (!ranura) return; const q = r * 0.62, w = 0.7, a = Math.min(h1, h1 + s * 0.25), b = Math.max(h1, h1 + s * 0.25); ext(eje, eje === "x" ? rr(o[1], q, o[0] - w, o[0] + w, w * 0.8, 2) : rr(o[0], q, o[1] - w, o[1] + w, w * 0.8, 2), a, b, 0.2, { bisel: 0 });
  };
  /** Tornillo de cabeza redonda con hueco hexagonal oscuro. */
  const tornillo = (eje, h0, h1, r, o, c = 0.7) => { const s = Math.sign(h1 - h0), p = [[h0, 0], [h0, r], [h1 - s * r * 0.2, r], [h1, r * 0.8], [h1, 0]]; tor(eje, s > 0 ? p : p.reverse(), o, c, { n: 14 }); const q = [[h1 + s * 0.12, r * 0.5], [h1 + s * 0.12, 0]]; tor(eje, s > 0 ? q : [...q].reverse(), o, 0.12, { n: 6 }); };
  /** Garra de raíl: zapata de `x0` a `x1`, tuercas a la izquierda y palanca rápida (o tornillos) a la derecha. */
  const garra = (x0, x1, h, { z = 11, palanca = true } = {}) => {
    const L = x1 - x0, xs = L > 55 ? [x0 + L * 0.22, x1 - L * 0.22] : [(x0 + x1) / 2];
    ext("x", espejo([[z - 1.6, 0], [z, 1.4], [z + 1, 3], [z + 1, h - 1.4], [z - 0.4, h]]), x0, x1, 0.85, { bisel: 0.7 });
    for (const s of [1, -1]) ext("z", rr((x0 + x1) / 2, L / 2 - 3, h * 0.42, h * 0.62, 0.5, 1), Math.min(s * (z + 0.9), s * (z + 1.1)), Math.max(s * (z + 0.9), s * (z + 1.1)), 0.25, { bisel: 0 });
    for (const x of xs) { ext("z", circulo(x, h * 0.5, 3.6, 6), -z - 3.4, -z - 0.8, 0.7, { bisel: 0.4 }); tor("z", [[-z - 4.6, 0], [-z - 4.6, 1.5], [-z - 3, 1.7], [-z - 3, 0]], [x, h * 0.5], 0.5, { n: 12 }); if (!palanca) tornillo("z", z + 0.8, z + 3, 3.2, [x, h * 0.5]); }
    if (palanca) { const x = xs.at(-1), l = Math.min(20, x - x0 - 2); ext("z", redondo([[x + 4, h * 0.5 - 3], [x + 4, h * 0.5 + 3], [x - 3, h * 0.5 + 3], [x - l, h * 0.5 + 1.6], [x - l - 2, h * 0.5 - 0.2], [x - l, h * 0.5 - 1.4]], 0.8), z + 1.2, z + 3.6, 0.7); tornillo("z", z + 3.4, z + 4.4, 2.2, [x, h * 0.5], 0.9); if (xs.length > 1) tornillo("z", z + 0.8, z + 3, 3.2, [xs[0], h * 0.5]); }
  };
  /** Dientes de raíl sobre `y`. */
  const dientes = (x0, x1, y, z = 6, c = 0.8, h = 2.4) => { ext("x", espejo([[z, y], [z + 1, y + h * 0.45], [z + 1, y + h * 0.7]]), x0, x1, c, { bisel: 0.3 }); const n = Math.round((x1 - x0) / 9); for (let i = 0; i < n; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / n; ext("x", espejo([[z + 1, y + h * 0.6], [z + 0.4, y + h * 1.25]]), x - 2.4, x + 2.4, c, { bisel: 0.3 }); } };
  return { T, ext, tor, pomo, tornillo, garra, dientes };
}
