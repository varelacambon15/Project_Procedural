// Guardamanos paramétrico (metros, +X boca): cáscara de sección poligonal con ranuras caladas de verdad y su grueso, forro oscuro
// por dentro, collares con tornillos, raíles dentados, tope de mano y cañón torneado con bloque de gases y apagallamas.
import * as THREE from "three";
import { anillo, nuevo, perfilDe, torno } from "./torno.mjs";
import { normales, redondo } from "./rehacer.mjs";
const V2 = THREE.Vector2;
/**
 * o: { x0, xg, x1, y0, y1, hw, by, bz, rail, canon, estilo, ranura, filas, cono, tope, bajo, freno }
 *  x0..xg cuerpo · x1 boca · y0..y1 cuerpo sin raíles · hw medio ancho · (by, bz) eje del ánima · rail = alto (y) del raíl de arriba o null ·
 *  canon = radio · estilo "octogono" | "polimero" | "cuatro" · ranura "mlok" | "sesgada" · cono = encogido hacia la boca · tope = y del tope de mano · bajo = raíl corto de abajo
 */
export function guardamanos(o, col) {
  const S = [], C = [], cy = (o.y0 + o.y1) / 2, h = (o.y1 - o.y0) / 2, w = o.hw, k = 1 - (o.cono ?? 0), osc = 0.25;
  const tri = (a, b, c, m = 1) => { S.push(...a, ...b, ...c); C.push(m, m, m); }, quad = (a, b, c, d, m) => { tri(a, b, c, m); tri(a, c, d, m); };
  /** Triángulo o cuadrilátero mirando hacia `d`. */
  const mira = (d, m, ...v) => { const e1 = v[1].map((q, i) => q - v[0][i]), e2 = v[2].map((q, i) => q - v[0][i]), N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], u = N[0] * d[0] + N[1] * d[1] + N[2] * d[2] >= 0 ? v : [...v].reverse(); tri(u[0], u[1], u[2], m); if (u[3]) tri(u[0], u[2], u[3], m); };
  // Sección (y, z), en sentido de z hacia y; los cantos se redondean
  const base = o.estilo === "polimero" ? [[-h, -w * 0.5], [-h, w * 0.5], [-h * 0.42, w], [h * 0.5, w], [h, w * 0.55], [h, -w * 0.55], [h * 0.5, -w], [-h * 0.42, -w]]
    : o.estilo === "cuatro" ? [[-h, -w * 0.62], [-h, w * 0.62], [-h * 0.62, w * 0.94], [h * 0.62, w * 0.94], [h, w * 0.62], [h, -w * 0.62], [h * 0.62, -w * 0.94], [-h * 0.62, -w * 0.94]]
    : [[-h, -w * 0.46], [-h, w * 0.46], [-h + w * 0.56, w], [h - w * 0.5, w], [h, w * 0.5], [h, -w * 0.5], [h - w * 0.5, -w], [-h + w * 0.56, -w]];
  const r = o.estilo === "polimero" ? Math.min(0.009, w * 0.4) : 0.0022, sec = redondo(base, r), E = (x) => { const t = (x - o.x0) / (o.xg - o.x0); return 1 + (k - 1) * t; }, ay = o.by - cy; // (el cono encoge hacia el eje del ánima)
  const pt = (q, x, f = 1) => { const e = E(x) * f; return [x, o.by + (cy + q[0] - o.by) * e, q[1] * e]; };
  const xa = o.x0 + 0.012, xb = o.xg - 0.007, L = xb - xa, n = sec.length;
  for (let i = 0; i < n; i++) {
    const A = sec[i], B = sec[(i + 1) % n], l = Math.hypot(B[0] - A[0], B[1] - A[1]), nz = (B[0] - A[0]) / l, ny = -(B[1] - A[1]) / l, P = (x, s, f = 1, dentro = 0) => { const q = [A[0] + ((B[0] - A[0]) * s) / l - ny * dentro, A[1] + ((B[1] - A[1]) * s) / l - nz * dentro]; return pt(q, x, f); }, H = [];
    // Ranuras: en las caras de los costados y en los chaflanes de abajo
    const lateral = Math.abs(nz) > (o.estilo === "polimero" ? 0.985 : 0.85), chaflan = !lateral && ny < -0.25 && Math.abs(nz) > 0.3;
    if (l > 0.0085 && (lateral || (chaflan && o.estilo === "octogono"))) {
      const filas = lateral ? (o.filas ?? (l > 0.03 ? 2 : 1)) : 1, al = Math.min(0.0072, (l / filas) * 0.5), paso = o.ranura === "sesgada" ? 0.0155 : 0.037, m = Math.max(1, Math.floor((L - 0.01) / paso)), q = (L - 0.006) / m;
      for (let f = 0; f < filas; f++) for (let j = 0; j < m; j++) {
        const sm = (l * (f + 0.5)) / filas + (o.sube ?? 0) * Math.max(0, Math.min(l * 0.22, l * 0.5 - Math.min(l * 0.3, 0.012) - 0.0016)), xm = xa + 0.003 + q * (j + 0.5), a = o.ranura === "sesgada" ? 0.0036 : q * 0.5 - 0.0042, T = [];
        if (o.ranura === "sesgada") { const hh = Math.min(l * 0.3, 0.012), d = hh * 0.55 * (nz > 0 ? 1 : -1); for (const [u, v] of [[-a - d, -hh], [a - d, -hh], [a + d, hh], [-a + d, hh]]) T.push([xm + u, sm + v]); H.push(redondo(T, 0.0024)); }
        else { for (let g = 0; g <= 5; g++) { const t = -Math.PI / 2 + (Math.PI * g) / 5; T.push([xm + a - al / 2 + (Math.cos(t) * al) / 2, sm + (Math.sin(t) * al) / 2]); } for (let g = 0; g <= 5; g++) { const t = Math.PI / 2 + (Math.PI * g) / 5; T.push([xm - a + al / 2 + (Math.cos(t) * al) / 2, sm + (Math.sin(t) * al) / 2]); } H.push(T); }
      }
    }
    const orden = (a, b, c, m) => { const e1 = b.map((v, q) => v - a[q]), e2 = c.map((v, q) => v - a[q]), N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (N[1] * ny + N[2] * nz >= 0) tri(a, b, c, m); else tri(a, c, b, m); };
    if (H.length) {
      const marco = [[xa, 0], [xb, 0], [xb, l], [xa, l]].map((p) => new V2(...p)), hs = H.map((q) => { const v = q.map((p) => new V2(...p)); return THREE.ShapeUtils.isClockWise(v) ? v : v.reverse(); }), todo = [...marco, ...hs.flat()];
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(marco, hs)) orden(P(todo[a].x, todo[a].y), P(todo[b].x, todo[b].y), P(todo[c].x, todo[c].y), 1);
      for (const q of hs) { const mx = q.reduce((s, p) => s + p.x, 0) / q.length, ms = q.reduce((s, p) => s + p.y, 0) / q.length, M = P(mx, ms); for (let g = 0; g < q.length; g++) { const a = q[g], b = q[(g + 1) % q.length], p1 = P(a.x, a.y), p2 = P(b.x, b.y), p3 = P(b.x, b.y, 1, 0.0028), p4 = P(a.x, a.y, 1, 0.0028), e1 = p2.map((v, c) => v - p1[c]), e2 = p4.map((v, c) => v - p1[c]), N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; if (N[0] * (M[0] - p1[0]) + N[1] * (M[1] - p1[1]) + N[2] * (M[2] - p1[2]) >= 0) quad(p1, p2, p3, p4, 0.72); else quad(p1, p4, p3, p2, 0.72); } }
      const f = [P(xa, 0, 1, 0.0028), P(xb, 0, 1, 0.0028), P(xb, l, 1, 0.0028), P(xa, l, 1, 0.0028)]; orden(f[0], f[1], f[2], osc); orden(f[0], f[2], f[3], osc); // (forro oscuro detrás de las ranuras)
    } else { orden(P(xa, 0), P(xb, 0), P(xb, l), 1); orden(P(xa, 0), P(xb, l), P(xa, l), 1); }
    // Collares: el de atrás, partido, y el labio de la boca, un poco más gruesos que el cuerpo
    const tira = (x, f, x2, f2, m = 1) => { const a = pt(A, x, f), b = pt(A, x2, f2), c = pt(B, x2, f2), d = pt(B, x, f); mira(x2 - x < 0.0002 ? [f2 < f ? 1 : -1, 0, 0] : [0, ny, nz], m, a, b, c, d); };
    const G = 1.035; for (const [a, b] of [[o.x0, xa - 0.0012], [xb + 0.0012, o.xg]]) { tira(a, a === o.x0 ? G : G - 0.02, a + 0.0008, G); tira(a + 0.0008, G, b - 0.0014, G); tira(b - 0.0014, G, b, b === o.xg ? G - 0.06 : G - 0.02); }
    tira(xa - 0.0012, 0.985, xa, 1, 0.5); tira(xa - 0.0012, G - 0.02, xa - 0.00119, 0.985, 0.6); tira(xb, 1, xb + 0.0012, 0.985, 0.5); tira(xb + 0.0012, 0.985, xb + 0.00121, G - 0.02, 0.6);
    // Tapas: la de atrás lisa y la de la boca hundida alrededor del cañón
    const c0 = [o.x0, o.by, 0], a0 = pt(A, o.x0, G), b0 = pt(B, o.x0, G); mira([-1, 0, 0], 0.7, c0, a0, b0);
    const f1 = G - 0.06, f2 = 0.8; const aro = (x, f, x2, f2, d, m) => mira(d, m, pt(A, x, f), pt(A, x2, f2), pt(B, x2, f2), pt(B, x, f)); aro(o.xg, f1, o.xg, f2 + 0.06, [1, 0, 0], 0.95); aro(o.xg, f2 + 0.06, o.xg - 0.004, f2, [0, -ny, -nz], 0.6); const c1 = [o.xg - 0.004, o.by, o.bz], a1 = pt(A, o.xg - 0.004, f2), b1 = pt(B, o.xg - 0.004, f2); mira([1, 0, 0], osc, c1, a1, b1);
  }
  // Prisma a lo largo de X con extremos: polígono (y, z) convexo
  const pieza = (poly, xi, xf, m = 1, bis = 0) => { const N = poly.length, c = [poly.reduce((s, p) => s + p[0], 0) / N, poly.reduce((s, p) => s + p[1], 0) / N], at = (p, x, f) => [x, c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f], X = bis ? [[xi, 0.86], [xi + bis, 1], [xf - bis, 1], [xf, 0.86]] : [[xi, 1], [xf, 1]]; for (let i = 0; i < N; i++) { const p = poly[i], q = poly[(i + 1) % N], d = [0, (p[0] + q[0]) / 2 - c[0], (p[1] + q[1]) / 2 - c[1]]; for (let j = 0; j + 1 < X.length; j++) mira(d, m, at(p, ...X[j]), at(q, ...X[j]), at(q, ...X[j + 1]), at(p, ...X[j + 1])); mira([-1, 0, 0], m, [X[0][0], ...c], at(q, ...X[0]), at(p, ...X[0])); mira([1, 0, 0], m, [X.at(-1)[0], ...c], at(p, ...X.at(-1)), at(q, ...X.at(-1))); } };
  /** Raíl dentado: `dir` 0 arriba, 1 abajo, 2 derecha, 3 izquierda; `y` es la cara de arriba de los dientes. */
  const rail = (dir, xi, xf, alto, y, medio) => { const R = (a, b) => (dir === 0 ? [y - a, b] : dir === 1 ? [y + a, b] : dir === 2 ? [cy + b, y - a] : [cy + b, -y + a]), pie = [[alto + 0.0006, medio * 0.72], [0.0027, medio * 0.72], [0.0027, -medio * 0.72], [alto + 0.0006, -medio * 0.72]].map((p) => R(...p)); pieza(pie, xi, xf, 0.85); const d = 0.0098, m = Math.max(2, Math.floor((xf - xi) / d)), q = (xf - xi) / m; for (let j = 0; j < m; j++) pieza([[0.0033, medio * 0.8], [0.0021, medio], [0.0012, medio], [0, medio * 0.78], [0, -medio * 0.78], [0.0012, -medio], [0.0021, -medio], [0.0033, -medio * 0.8]].map((p) => R(...p)), xi + q * j + 0.0002, xi + q * j + q * 0.56, 1); };
  if (o.rail) rail(0, o.x0 + 0.002, o.xg - 0.002, o.rail - o.y1 + (1 - k) * (o.y1 - o.by), o.rail, Math.min(0.0095, w * 0.5));
  if (o.bajo) rail(1, xb - Math.min(0.062, L * 0.5), xb - 0.003, 0.0055 + (1 - k) * (o.by - o.y0), o.bajo, 0.0085);
  if (o.estilo === "cuatro") { for (const dir of [2, 3]) rail(dir, xa + 0.004, xb - 0.002, 0.0045, w * 0.94 + 0.0042, h * 0.42); rail(1, xa + 0.004, xb - 0.002, 0.0045, o.y0 - 0.0042, 0.0092); }
  if (o.estilo === "polimero") for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { const t = j / 3, y = -h * (0.93 - 0.42 * t), z = s * (w * (0.56 + 0.4 * t)); const u = 0.0011, xs = [xa + 0.006, xb - (o.tope != null ? 0.026 : 0.006)], R = [[-u, -u], [-u, u], [u, u], [u, -u]], P = R.map(([a, b]) => xs.map((x) => { const e = E(x); return [x, o.by + (cy + y - o.by) * e + a, z * e + b]; })); for (let q = 0; q < 4; q++) { const A = P[q], B = P[(q + 1) % 4], a = R[q], b = R[(q + 1) % 4]; mira([0, a[0] + b[0], a[1] + b[1]], 0.8, A[0], A[1], B[1], B[0]); } mira([1, 0, 0], 0.8, ...P.map((p) => p[1])); mira([-1, 0, 0], 0.8, ...P.map((p) => p[0])); } // (costillas de agarre abajo)
  if (o.tope != null) { const y = o.by + (o.y0 + 0.003 - o.by) * k, m = w * 0.42, xf = o.xg - 0.002, hh = y - o.tope, N = 6; for (let j = 0; j < N; j++) { const t0 = j / N, t1 = (j + 1) / N, a = (t) => [xf - 0.03 + 0.017 * t ** 0.7, y - hh * t], b = (t) => [xf - 0.003 * t, y - hh * t], f = (t) => m * (1 - 0.18 * t - (t > 0.99 ? 0.14 : 0)); const p = [a(t0), b(t0), b(t1), a(t1)], F = [f(t0), f(t0), f(t1), f(t1)]; const q = (i, s) => [p[i][0], p[i][1], s * F[i]]; for (const l of [1, -1]) mira([0, 0, l], 1, q(0, l), q(1, l), q(2, l), q(3, l)); mira([1, 0, 0], 1, q(1, 1), q(2, 1), q(2, -1), q(1, -1)); mira([-1, -0.3, 0], 1, q(0, -1), q(3, -1), q(3, 1), q(0, 1)); if (j === N - 1) mira([0, -1, 0], 1, q(3, 1), q(3, -1), q(2, -1), q(2, 1)); } }
  // Tornillos del collar (cabeza hexagonal) a los dos lados
  for (const s of [-1, 1]) for (const y of h > 0.024 ? [-h * 0.3, h * 0.3] : [0]) { const x = o.x0 + 0.0055, z = s * w * 1.035, c = [x, cy + y, z + s * 0.0009]; for (let j = 0; j < 10; j++) { const a = (j / 10) * Math.PI * 2, b = ((j + 1) / 10) * Math.PI * 2, p = (t, r2, z2) => [x + Math.cos(t) * r2, cy + y + Math.sin(t) * r2, z2], q = s > 0 ? [a, b] : [b, a]; tri(c.map((v, i2) => (i2 === 2 ? z + s * 0.0002 : v)), p(q[0], 0.0011, z + s * 0.0002), p(q[1], 0.0011, z + s * 0.0002), 0.3); quad(p(q[0], 0.0011, z + s * 0.0009), p(q[0], 0.0024, z + s * 0.0009), p(q[1], 0.0024, z + s * 0.0009), p(q[1], 0.0011, z + s * 0.0009), 0.75); quad(p(q[0], 0.0024, z + s * 0.0009), p(q[0], 0.0027, z - s * 0.0006), p(q[1], 0.0027, z - s * 0.0006), p(q[1], 0.0024, z + s * 0.0009), 0.75); } }
  const g = nuevo(), Ns = normales(S, 32); for (let i = 0; i < S.length / 3; i++) { const m = C[i]; g.pon([S[i * 3], S[i * 3 + 1], S[i * 3 + 2], Ns[i * 3], Ns[i * 3 + 1], Ns[i * 3 + 2], ...col.map((v) => v * m)]); }
  // Cañón: tramo bajo el guardamanos, tuerca, conicidad y apagallamas
  const R = o.canon, asoma = o.x1 - o.xg, f = Math.min(0.036, asoma * 0.55), cc = col.map((v) => v * 0.85);
  const perfil = asoma > 0.02 ? [[o.xg - 0.03, R * 1.12], [o.xg + 0.003, R * 1.12], [o.xg + 0.0045, R], [o.x1 - f - 0.006, R * 0.94], ...anillo(o.x1 - f - 0.005, R * 0.94, R * 1.25, 0.004), ...(o.freno === "liso" ? [[o.x1 - f, R * 1.28], [o.x1, R * 1.28]] : [[o.x1 - f, R * 1.3], [o.x1 - f + 0.006, R * 1.42], [o.x1, R * 1.36]])] : [[o.xg - 0.02, R], [o.x1, R]];
  torno(g, perfilDe(perfil), o.by, o.bz, cc);
  if (asoma > 0.045 && o.freno !== "liso") for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2 + 0.26, r1 = R * 1.42 + 0.0003, u = [Math.sin(a), Math.cos(a)], t = [Math.cos(a), -Math.sin(a)], p = (x, e) => [x, o.by + u[0] * r1 + t[0] * e, o.bz + u[1] * r1 + t[1] * e, 0, u[0], u[1], ...cc.map((v) => v * 0.16)], e = R * 0.24, q = [p(o.x1 - f + 0.009, -e), p(o.x1 - 0.004, -e), p(o.x1 - 0.004, e), p(o.x1 - f + 0.009, e)], v = q.map((z) => z.slice(0, 3)), e1 = v[1].map((z, i) => z - v[0][i]), e2 = v[2].map((z, i) => z - v[0][i]), nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], ok = nn[1] * u[0] + nn[2] * u[1] > 0; for (const T of ok ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) T.forEach((z) => g.pon(q[z])); }
  return g;
}
