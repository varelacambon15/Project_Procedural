// Cajas de munición y cintas de las ametralladoras. Las de los packs eran bloques torcidos con astillas de cartucho flotando;
// aquí se rehacen enteras, a la misma medida y en el mismo sitio: caja de chapa con tapa, cierre, nervios y bisagra, y la cinta
// de cartuchos completos con sus eslabones, de la tapa a la entrada del cajón.
import { caja, prisma, redondo, trozos } from "./rehacer.mjs";

const mueve = (P, x, y, z) => P.map((v, i) => v + [x, y, z][i % 3]);
/** Polígono en x-y, estirado de z0 a z1. */
const enZ = (poly, z0, z1, huecos = []) => mueve(prisma(poly, huecos, (z1 - z0) / 2), 0, 0, (z0 + z1) / 2);
/** Polígono en z-y, estirado de x0 a x1. */
const enX = (poly, x0, x1, huecos = []) => { const g = (p) => p.map(([z, y]) => [-z, y]), P = prisma(g(poly), huecos.map(g), (x1 - x0) / 2), O = []; for (let i = 0; i < P.length; i += 3) O.push(P[i + 2] + (x0 + x1) / 2, P[i + 1], -P[i]); return O; };
const rect = (a0, b0, a1, b1, r = 0.0012, n) => redondo([[a0, b0], [a1, b0], [a1, b1], [a0, b1]], r, n);
/** Cuerpo de revolución alrededor de x: `perfil` = [[x, radio]…]. */
const torno = (perfil, cy, cz, n = 9, f = 0) => {
  const O = [], p = (i, a) => { const [x, r] = perfil[i], t = f + (a / n) * Math.PI * 2; return [x, cy + Math.cos(t) * r, cz + Math.sin(t) * r]; };
  for (let i = 0; i + 1 < perfil.length; i++) for (let a = 0; a < n; a++) O.push(...p(i, a), ...p(i, a + 1), ...p(i + 1, a + 1), ...p(i, a), ...p(i + 1, a + 1), ...p(i + 1, a));
  for (const [i, s] of [[0, 1], [perfil.length - 1, -1]]) for (let a = 1; a + 1 < n; a++) O.push(...p(i, 0), ...(s > 0 ? [...p(i, a + 1), ...p(i, a)] : [...p(i, a), ...p(i, a + 1)]));
  return O;
};
/** Cartucho entero de largo `L` y radio `r`, con el culote en x0: vaina, hombro, cuello y bala. */
const cartucho = (x0, L, r, y, z) => torno([[0, 0.92], [0.02, 0.98], [0.03, 0.8], [0.045, 1], [0.6, 0.95], [0.67, 0.63], [0.76, 0.62], [0.765, 0.55], [0.87, 0.45], [0.95, 0.26], [1, 0.07]].map(([a, b]) => [x0 + a * L, b * r]), y, z);

/** Cinta (O = eslabones de acero, V = vainas y balas) que pasa por los puntos [z, y] (del interior de la caja al cajón), con la vaina hacia atrás (−x). */
export function cinta(pts, xc, { L = 0.057, r = 0.0048 } = {}) {
  const C = []; for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < 24; k++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)], t = k / 24, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); C.push([f(0), f(1)]); } C.push(pts.at(-1));
  const paso = r * 2 + 0.0012, O = [], V = [], q = []; let s = paso; for (let i = 0; i < C.length; i++) { if (i) s += Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]); if (s >= paso) { s -= paso; q.push(C[i]); } }
  const x0 = xc - L * 0.45; q.forEach(([z, y], i) => {
    V.push(...cartucho(x0, L, r, y, z)); const e = (a, b, k) => O.push(...torno([[x0 + a * L, r * k], [x0 + b * L, r * k]], y, z)); e(0.16, 0.24, 1.17); e(0.42, 0.5, 1.15); // (dos anillas por eslabón…)
    const m = q[i + 1]; if (m) { const dz = m[0] - z, dy = m[1] - y, l = Math.hypot(dz, dy), nz = (-dy / l) * r * 1.1, ny = (dz / l) * r * 1.1, g = 0.0007; for (const s of [1, -1]) O.push(...enX([[z + nz * s, y + ny * s], [m[0] + nz * s, m[1] + ny * s], [m[0] + nz * s * (1 - g / r), m[1] + ny * s * (1 - g / r)], [z + nz * s * (1 - g / r), y + ny * s * (1 - g / r)]], x0 + L * 0.26, x0 + L * 0.4)); } // (…y la chapa que las une)
  });
  return { O, V };
}

/** Caja de chapa. x0..x1 = ancho, y0..y1 = alto con tapa, z0..z1 = fondo; `lado` = cara de la bisagra (la otra lleva el cierre). */
export function cajon({ x0, x1, y0, y1, z0, z1, lado = 1, estilo = "acero", cuello = null }) {
  const O = [], put = (P) => { for (const v of P) O.push(v); }, W = x1 - x0, tapa = Math.min(0.017, (y1 - y0) * 0.12), yt = y1 - tapa, lona = estilo === "lona", e = 0.0022, c = lona ? 0.009 : 0.0055, bx0 = x0 + e, bx1 = x1 - e, bz0 = z0 + e, bz1 = z1 - e;
  // Cuerpo con los cantos vueltos, faldón bajo la tapa y zócalo
  put(enZ(redondo([[bx0 + c, y0 + 0.004], [bx1 - c, y0 + 0.004], [bx1, y0 + 0.004 + c], [bx1, yt], [bx0, yt], [bx0, y0 + 0.004 + c]], 0.0016), bz0, bz1));
  put(enZ(rect(bx0 + c * 0.7, y0, bx1 - c * 0.7, y0 + 0.006, 0.0014), bz0 + 0.004, bz1 - 0.004));
  put(enZ(rect(x0 + 0.0008, yt - 0.0062, x1 - 0.0008, yt - 0.0018, 0.0012), z0 + 0.0008, z1 - 0.0008)); // (cordón del borde)
  // Tapa: con vuelo, a dos aguas en los cantos y dos nervios estampados a lo largo
  put(enZ(redondo([[x0, yt], [x1, yt], [x1, y1 - 0.005], [x1 - 0.005, y1], [x0 + 0.005, y1], [x0, y1 - 0.005]], 0.0012), z0, z1));
  for (const f of [0.3, 0.7]) put(enZ(redondo([[x0 + W * f - 0.0038, y1 - 0.001], [x0 + W * f + 0.0038, y1 - 0.001], [x0 + W * f + 0.0022, y1 + 0.0014], [x0 + W * f - 0.0022, y1 + 0.0014]], 0.0006), z0 + 0.016, z1 - 0.016));
  // Caras grandes (±x): recuadro estampado con aspa (acero), nervios verticales (polímero) o cinchas (lona)
  const ya = y0 + 0.014, yb = yt - 0.013, za = bz0 + 0.011, zb = bz1 - 0.011, h = 0.0013, X = (f) => { f(bx1 - 0.0004, bx1 + h); f(bx0 - h, bx0 + 0.0004); };
  if (estilo === "acero") X((a, b) => { put(enX(rect(za, ya, zb, yb, 0.006), a, b, [rect(za + 0.0055, ya + 0.0055, zb - 0.0055, yb - 0.0055, 0.004)])); const k = 0.0021, zm = (za + zb) / 2, ym = (ya + yb) / 2, u = (zb - za) / 2 - 0.005, v = (yb - ya) / 2 - 0.005, l = Math.hypot(u, v), n = [-v / l * k, u / l * k]; for (const s of [1, -1]) put(enX([[zm - u * s + n[0] * s, ym - v - n[1]], [zm - u * s - n[0] * s, ym - v + n[1]], [zm + u * s - n[0] * s, ym + v + n[1]], [zm + u * s + n[0] * s, ym + v - n[1]]].map(([z, y]) => [z, y]), a, s > 0 ? b : b - 0.0002)); });
  else if (estilo === "polimero") X((a, b) => { const n = Math.max(4, Math.round((zb - za) / 0.021)); for (let i = 0; i < n; i++) { const z = za + ((zb - za) * (i + 0.5)) / n; put(enX(rect(z - 0.0048, ya, z + 0.0048, yb, 0.0022), a, b)); } });
  else X((a, b) => { for (const f of [0.28, 0.72]) { const z = za + (zb - za) * f; put(enX(rect(z - 0.011, y0 + 0.006, z + 0.011, yt - 0.008, 0.0008), a, b)); put(enX(rect(z - 0.0145, yb - 0.02, z + 0.0145, yb - 0.004, 0.002), a, b + 0.0016, [rect(z - 0.0112, yb - 0.0165, z + 0.0112, yb - 0.0075, 0.001)])); } });
  // Caras cortas (±z): panel hundido con nervios; en una la bisagra, en la otra el cierre de palanca
  const pa = bx0 + 0.008, pb = bx1 - 0.008; if (pb - pa > 0.02) for (const s of [1, -1]) { const z = s > 0 ? bz1 : bz0, zz = (d0, d1) => (s > 0 ? [z + d0, z + d1] : [z - d1, z - d0]), F = (poly, d1, hu) => put(enZ(poly, ...zz(-0.0004, d1), hu));
    const top = yt - 0.036, m = (pa + pb) / 2; F(rect(pa, ya, pb, top, 0.004), h, [rect(pa + 0.0045, ya + 0.0045, pb - 0.0045, top - 0.0045, 0.0025)]); const n = Math.max(2, Math.round((top - ya) / 0.026)); for (let i = 0; i < n; i++) { const y = ya + 0.0045 + ((top - ya - 0.009) * (i + 0.5)) / n; F(rect(pa + 0.008, y - 0.0022, pb - 0.008, y + 0.0022, 0.0014), h * 0.8); }
    if (s === lado) { for (const f of [0.27, 0.73]) { const x = x0 + W * f, w = Math.min(0.009, W * 0.14); put(torno([[x - w, 0.0031], [x + w, 0.0031]], yt - 0.0004, s > 0 ? z1 + 0.0014 : z0 - 0.0014, 10)); F(rect(x - w * 0.8, yt - 0.017, x + w * 0.8, yt - 0.003, 0.001), e + 0.0012); } }
    else { const w = Math.min(0.0115, W * 0.17); F(rect(m - w, yt - 0.03, m + w, yt - 0.003, 0.0016), e + 0.0008); F(redondo([[m - w * 0.62, yt - 0.026], [m + w * 0.62, yt - 0.026], [m + w * 0.72, yt + 0.004], [m - w * 0.72, yt + 0.004]], 0.001), e + 0.0034); put(torno([[m - w * 1.12, 0.0024], [m + w * 1.12, 0.0024]], yt + 0.0052, s > 0 ? z1 + 0.0022 : z0 - 0.0022, 10)); F(rect(m - w * 0.4, yt - 0.0335, m + w * 0.4, yt - 0.0265, 0.001), e + 0.006); }
  }
  if (cuello) { const [a, b, y, c0, c1] = cuello; put(enZ(redondo([[a - 0.005, y1 - 0.001], [b + 0.005, y1 - 0.001], [b, y1 + 0.006], [b, y], [a, y], [a, y1 + 0.006]], 0.0012), c0, c1)); } // (cola de milano que la cuelga del cajón)
  return O;
}
/** Brocal por donde sale la cinta: marco abierto sobre la tapa. */
const brocal = (xc, L, z, y, r) => enX([[z - r * 2.6, y - 0.001], [z - r * 1.7, y - 0.001], [z - r * 1.5, y + 0.007], [z - r * 2.2, y + 0.007]], xc - L * 0.5, xc + L * 0.6).concat(enX([[z + r * 1.7, y - 0.001], [z + r * 2.6, y - 0.001], [z + r * 2.2, y + 0.007], [z + r * 1.5, y + 0.007]], xc - L * 0.5, xc + L * 0.6), ...[-0.5, 0.57].map((k) => enX([[z - r * 2.2, y - 0.001], [z + r * 2.2, y - 0.001], [z + r * 1.9, y + 0.007], [z - r * 1.9, y + 0.007]], xc + L * k, xc + L * (k + 0.03))));

const C556 = { L: 0.057, r: 0.0049 }, C762 = { L: 0.071, r: 0.006 }, C338 = { L: 0.084, r: 0.0068 };
// `sale` = centro de la salida en la tapa; `entra` = puntos [z, y] hasta la bandeja del cajón
const ARMAS = {
  "x-p4-m249": { caja: { x0: -0.097, x1: 0.0105, y0: -0.153, y1: 0.036, z0: -0.122, z1: 0.112, lado: 1, estilo: "polimero", cuello: [-0.07, -0.016, 0.056, -0.03, 0.022] }, bala: C556, xc: -0.045, entra: [[-0.096, 0.02], [-0.1, 0.05], [-0.093, 0.076], [-0.072, 0.0905]] },
  "x-p5-mg4hk": { caja: { x0: -0.139, x1: -0.04, y0: -0.127, y1: 0.034, z0: 0.0425, z1: 0.172, lado: 1, estilo: "lona", cuello: null }, bala: C556, xc: -0.09, entra: [[0.082, 0.02], [0.083, 0.042], [0.07, 0.0575], [0.046, 0.058]], soporte: [-0.12, -0.06, -0.012, 0.012, 0.0435] },
  "x-p5-mg338": { caja: { x0: -0.182, x1: -0.041, y0: -0.135, y1: -0.02, z0: -0.146, z1: 0.112, lado: -1, estilo: "acero", cuello: [-0.14, -0.08, 0.004, -0.03, 0.02] }, bala: C338, xc: -0.115, entra: [[0.076, -0.036], [0.08, -0.004], [0.073, 0.022], [0.05, 0.035]] },
  "x-k-bastion-l": { caja: { x0: -0.038, x1: 0.056, y0: -0.143, y1: -0.004, z0: -0.0875, z1: 0.114, lado: -1, estilo: "acero", cuello: [-0.016, 0.036, 0.018, -0.02, 0.016] }, bala: C762, xc: 0.008, entra: [[0.074, -0.02], [0.077, 0.014], [0.07, 0.044], [0.046, 0.058]] },
  "w-m249": { caja: { x0: -0.0765, x1: 0.0025, y0: -0.112, y1: -0.006, z0: -0.079, z1: 0.079, lado: 1, estilo: "acero", cuello: [-0.058, -0.016, 0.006, -0.02, 0.02] }, bala: C556, xc: -0.037, entra: [[-0.052, -0.02], [-0.054, 0.02], [-0.051, 0.06], [-0.043, 0.082], [-0.024, 0.094]] },
};
/** Cargador nuevo de una ametralladora de cinta, o null si no es una de ellas. */
export function cargadorCinta(id, P) {
  const a = ARMAS[id]; if (a) { const k = a.bala, S = a.entra[0], top = a.caja.y1, B = cinta(a.entra, a.xc, k), O = [...cajon(a.caja), ...brocal(a.xc, k.L, S[0], top, k.r), ...B.O]; if (a.soporte) { const [x0, x1, y0, y1, z] = a.soporte; O.push(...enZ(rect(x0, y0, x1, y1, 0.003), 0.012, z)); } return { O, V: B.V }; }
  if (id !== "x-p5-rpd") return null;
  // RPD: el tambor vale (liso y entero); fuera las vainas rotas y la chapa suelta, y dentro la cinta de verdad con su portillo
  const T = trozos(P).sort((p, q) => q.length - p.length)[0], b = caja(T), xc = (b.lo[0] + b.hi[0]) / 2, zc = (b.lo[2] + b.hi[2]) / 2, yc = b.lo[1] + b.s[2] / 2, R = b.s[2] / 2, O = [...T];
  // (las tapas están algo inclinadas: se ajusta un plano x = a + b·y + c·z a cada una y el relieve se apoya en él)
  const plano = (s) => { const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (let i = 0; i < T.length; i += 3) { const d = Math.hypot(T[i + 1] - yc, T[i + 2] - zc); if (d < R * 0.45 || d > R * 0.8 || (T[i] - xc) * s < 0) continue; const v = [1, T[i + 1] - yc, T[i + 2] - zc]; for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) M[r][c] += v[r] * v[c]; M[r][3] += v[r] * T[i]; } }
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let q = c; q < 4; q++) M[r][q] -= k * M[c][q]; } const [A, B, C] = [0, 1, 2].map((r) => M[r][3] / M[r][r]); return (y, z) => A + B * (y - yc) + C * (z - zc); };
  for (const s of [1, -1]) { const F = plano(s), D = []; // relieve dibujado en plano (x = altura sobre la tapa) y luego apoyado
    for (const [f, w] of [[0.88, 0.0036], [0.52, 0.003], [0.2, 0.007]]) { const g = 0.0017, n = 40, p = (h, r, i) => [h * s, yc + Math.cos((i / n) * 6.28318) * r, zc + Math.sin((i / n) * 6.28318) * r], q = [[-0.001, R * f - w], [g, R * f - w + 0.0008], [g, R * f - 0.0008], [-0.001, R * f]]; for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) { const A = p(...q[e], i), B = p(...q[e], i + 1), C = p(...q[e + 1], i + 1), E = p(...q[e + 1], i); if (s > 0) D.push(...A, ...E, ...C, ...A, ...C, ...B); else D.push(...A, ...C, ...E, ...A, ...B, ...C); } }
    for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.28318 + 0.26, u = [Math.cos(t), Math.sin(t)], v = [-u[1], u[0]], f = (r, w) => [zc + u[1] * r + v[1] * w, yc + u[0] * r + v[0] * w]; D.push(...enX([f(R * 0.56, -0.0026), f(R * 0.56, 0.0026), f(R * 0.82, 0.0026), f(R * 0.82, -0.0026)].reverse(), s > 0 ? -0.001 : -0.0013, s > 0 ? 0.0013 : 0.001)); }
    for (let i = 0; i < D.length; i += 3) O.push(D[i] + F(D[i + 1], D[i + 2]), D[i + 1], D[i + 2]); }
  const zs = zc + R * 0.52, y0 = yc + Math.sqrt(R * R - (R * 0.52) ** 2); const B = cinta([[zs - 0.002, y0 - 0.014], [zs + 0.001, y0 + 0.006], [zs - 0.001, 0.046], [0.036, 0.0585]], xc, { L: 0.067, r: 0.006 }); O.push(...brocal(xc, C762.L * 0.94, zs, y0 - 0.002, 0.0062), ...B.O); return { O, V: B.V };
}
