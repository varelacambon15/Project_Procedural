// Cañones y piezas torneadas alrededor del eje X, como sopa de triángulos con normal y color por vértice.
export const LADOS = 18;
export const nuevo = () => { const g = { P: [], N: [], C: { d: [], k: 3 }, idx: [] }; g.pon = (v) => { g.idx.push(g.P.length / 3); g.P.push(v[0], v[1], v[2]); g.N.push(v[3], v[4], v[5]); g.C.d.push(v[6], v[7], v[8]); }; return g; };
/** Perfil cerrado por la boca: canto matado y ánima de 16 mm. */
export function perfilDe(R) { const [xf, an] = R.at(-1), ch = Math.min(0.0009, an * 0.14), h = an * 0.56; return [[R[0][0] - 0.004, R[0][1] * 0.985], ...R.slice(0, -1), [xf - ch, an], [xf + 0.0004, an - ch], [xf + 0.0004, h + 0.0005], [xf - 0.0006, h], [xf - 0.016, h], [xf - 0.0161, 0]]; }
export const anillo = (x, a, b, l) => [[x, a], [x + 0.0008, b], [x + l - 0.0008, b], [x + l, a]];
/** Cañón con forma para un tubo liso de `x0` a `x1`: `fino` = recámara, conicidad y freno; `camisa` = camisa anillada y cañón que asoma. */
export function disena(x0, x1, R, [estilo, r]) {
  const L = x1 - x0;
  if (estilo === "camisa") { const xc = x1 - Math.min(0.11, L * 0.3), o = [[x0, R]], n = Math.max(2, Math.round((xc - x0) / 0.055)); for (let k = 1; k < n; k++) { const x = x0 + ((xc - x0) * k) / n; o.push([x - 0.004, R], [x - 0.003, R * 0.9], [x + 0.003, R * 0.9], [x + 0.004, R]); } o.push([xc - 0.004, R], [xc, R * 0.84], [xc + 0.0005, r * 1.35], [xc + 0.014, r * 1.3], [xc + 0.015, r]); const b = x1 - 0.042; o.push([b, r], ...anillo(b + 0.0005, r, r * 1.5, 0.012), ...anillo(b + 0.015, r * 1.15, r * 1.5, 0.012), [x1 - 0.012, r * 1.15], [x1 - 0.011, r * 1.5], [x1, r * 1.45]); return o; }
  const f = Math.min(0.03, L * 0.24); return [[x0, r * 1.32], [x0 + L * 0.2, r * 1.32], [x0 + L * 0.2 + 0.002, r * 1.08], [x1 - f - 0.012, r], ...anillo(x1 - f - 0.008, r, r * 1.16, 0.006), [x1 - f, r], [x1 - f + 0.001, r * 1.2], [x1, r * 1.2]];
}
/** Torneado de un perfil (x, r) alrededor del eje (y, z); los 4 últimos tramos (el ánima) van en oscuro si `anima`. */
export function torno(g, perfil, cy, cz, c, { lados = LADOS, anima = true } = {}) {
  const n = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  for (let i = 0; i + 1 < perfil.length; i++) { const a = perfil[i], b = perfil[i + 1], m = n(a, b), osc = anima && i >= perfil.length - 4 ? 0.22 : 1, na = i ? n(perfil[i - 1], a) : m, nb = i + 2 < perfil.length ? n(b, perfil[i + 2]) : m, mez = (o) => { if (o[0] * m[0] + o[1] * m[1] < 0.8) return m; const s = [o[0] + m[0], o[1] + m[1]], l = Math.hypot(...s); return [s[0] / l, s[1] / l]; }, A2 = mez(na), B2 = mez(nb);
    for (let k = 0; k < lados; k++) { const h = [k, k + 1].map((q) => (q / lados) * Math.PI * 2), v = (q, w, o) => [q[0], cy + Math.sin(o) * q[1], cz + Math.cos(o) * q[1], w[0], Math.sin(o) * w[1], Math.cos(o) * w[1], ...c.map((u) => u * osc)], [p1, p2, p3, p4] = [v(a, A2, h[0]), v(b, B2, h[0]), v(b, B2, h[1]), v(a, A2, h[1])]; for (const [u, w, s] of [[p1, p2, p3], [p1, p3, p4]]) { const e1 = [0, 1, 2].map((q) => w[q] - u[q]), e2 = [0, 1, 2].map((q) => s[q] - u[q]), d = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (Math.hypot(...d) < 1e-14) continue; const mm = [3, 4, 5].map((q) => u[q] + w[q] + s[q]); (d[0] * mm[0] + d[1] * mm[1] + d[2] * mm[2] >= 0 ? [u, w, s] : [u, s, w]).forEach(g.pon); } }
  }
}
