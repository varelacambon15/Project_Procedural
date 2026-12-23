// Empuñadura paramétrica: cuerpo de sección oval barrido a lo largo de su eje, con palma, ranuras de dedos, paños
// cuadrillados, costillas en el lomo, tornillos, talón y, si hace falta, guardamonte curvo con su gatillo.
const sub = (a, b) => a.map((q, i) => q - b[i]), cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Triángulo con normal por vértice (o de cara, si no se dan), orientado según ellas. */
export function tri(g, V, N, c) { const n = uni(cruz(sub(V[1], V[0]), sub(V[2], V[0]))); N ??= [n, n, n]; const o = dot(n, N[0]) + dot(n, N[1]) + dot(n, N[2]) >= 0 ? [0, 1, 2] : [0, 2, 1]; for (const k of o) g.pon([...V[k], ...N[k], ...c]); }
/**
 * `arriba`/`abajo`: { x0, x1, y } (lomo, frente y altura en la boca y en la base); `w`: medio ancho;
 * `palma`: bulto del lomo (m); `dedos`: hondura de las ranuras del frente; `n`: exponente del óvalo; `talon`: vuelo de la base.
 */
export function empunadura(g, { arriba: A, abajo: B, w, palma = 0.004, dedos = 0.0016, n = 2.5, talon = 0.0016, cuadros = true, costillas = true, ancho = () => 1 }, c, cTornillo = c.map((q) => q * 0.7)) {
  for (const q of [A, B]) q.y ??= (q.y0 + q.y1) / 2;
  const LADOS = 26, F = 22, mez = (a, b, t) => a + (b - a) * t, L = Math.hypot((B.x0 + B.x1) / 2 - (A.x0 + A.x1) / 2, B.y - A.y);
  // sección a la altura t (0 boca, 1 base): lomo, frente, altura de cada canto (la base cae hacia atrás) y medio ancho
  const sec = (t) => { const y0 = mez(A.y0 ?? A.y, B.y0 ?? B.y, t), y1 = mez(A.y1 ?? A.y, B.y1 ?? B.y, t), d = t > 0.2 && t < 0.86 ? dedos * (0.5 - 0.5 * Math.cos(((t - 0.2) / 0.66) * Math.PI * 6)) : 0; return { x0: mez(A.x0, B.x0, t) - palma * Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 1.2, x1: mez(A.x1, B.x1, t) - d + 0.0022 * Math.max(0, 1 - t / 0.12), y0, y1, w: w * ancho(t) * (1 + 0.05 * Math.sin(t * Math.PI)) }; };
  const punto = (s, a, e = 0) => { const C = Math.cos(a), Z = Math.sin(a), k = 2 / n, u = Math.sign(C) * Math.abs(C) ** k, v = Math.sign(Z) * Math.abs(Z) ** k, h = (u + 1) / 2, m = (s.x0 + s.x1) / 2, r = (s.x1 - s.x0) / 2; return [m + u * (r + e), mez(s.y0, s.y1, h), v * (s.w + e)]; };
  // perfil a lo largo: boca, cuerpo, garganta y talón con el canto matado
  const filas = []; for (let i = 0; i <= F; i++) filas.push([(i / F) * 0.93, 0]); filas.push([0.932, -0.0007], [0.94, -0.0007], [0.942, talon], [0.985, talon], [1, talon - 0.0016]);
  const R = filas.map(([t, e]) => Array.from({ length: LADOS }, (_, k) => punto(sec(t), (k / LADOS) * Math.PI * 2, e)));
  const cara = (i, k) => uni(cruz(sub(R[i + 1][(k + 1) % LADOS], R[i][k]), sub(R[i][(k + 1) % LADOS], R[i + 1][k]))), eje = [(B.x0 + B.x1 - A.x0 - A.x1) / 2, B.y - A.y, 0];
  const o0 = R[4].reduce((a, p) => a.map((q, i) => q + p[i] / LADOS), [0, 0, 0]), giro = dot(cara(4, 0), sub(R[4][0], o0)) < 0 ? -1 : 1; // (mismo sentido para toda la piel: los escalones del talón también miran hacia fuera)
  const C = R.slice(0, -1).map((_, i) => Array.from({ length: LADOS }, (_, k) => cara(i, k).map((q) => q * giro)));
  const norm = (i, k, f) => { const s = [0, 0, 0], ref = C[f][k % LADOS]; for (const a of [i - 1, i]) for (const b of [k - 1, k]) { if (a < 0 || a >= C.length) continue; const m = C[a][(b + LADOS) % LADOS]; if (dot(m, ref) > 0.75) for (let q = 0; q < 3; q++) s[q] += m[q]; } return uni(dot(s, s) ? s : ref); };
  for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < LADOS; k++) { const j = (k + 1) % LADOS, sh = filas[i][1] < 0 ? 0.55 : 1, cc = c.map((q) => q * sh); tri(g, [R[i][k], R[i][j], R[i + 1][j]], [norm(i, k, i), norm(i, k + 1, i), norm(i + 1, k + 1, i)], cc); tri(g, [R[i][k], R[i + 1][j], R[i + 1][k]], [norm(i, k, i), norm(i + 1, k + 1, i), norm(i + 1, k, i)], cc); }
  for (const [f, s] of [[R[0], -1], [R.at(-1), 1]]) { const m = f.reduce((a, p) => a.map((q, i) => q + p[i] / LADOS), [0, 0, 0]), d = uni(eje).map((q) => q * s); for (let k = 0; k < LADOS; k++) tri(g, [m, f[k], f[(k + 1) % LADOS]], [d, d, d], c); }
  // costado a (h: 0 lomo … 1 frente, t): punto de la superficie y su normal
  const costado = (h, t, s, e = 0) => { const q = sec(t), x = h * 2 - 1, v = (1 - Math.abs(x) ** n) ** (1 / n), p = [mez(q.x0, q.x1, h), mez(q.y0, q.y1, h), s * (v * q.w + e)]; return p; };
  const nor = (h, t, s) => { const a = costado(h - 0.02, t, s), b = costado(h + 0.02, t, s), o = costado(h, t - 0.02, s), u = costado(h, t + 0.02, s), v = uni(cruz(sub(b, a), sub(u, o))); return v[2] * s < 0 ? v.map((q) => -q) : v; }, sale = (h, t, s, e) => { const p = costado(h, t, s), m = nor(h, t, s); return p.map((q, i) => q + m[i] * e); };
  if (cuadros) {
    // Paño rehundido visualmente por un marco en relieve y pirámides romas en rombo
    const t0 = 0.16, t1 = 0.86, h0 = 0.2, h1 = 0.76, an = Math.abs(A.x1 - A.x0) * (h1 - h0), nh = Math.round(an / 0.0023), nt = Math.round((L * (t1 - t0)) / 0.0023), dh = (h1 - h0) / nh, dt = (t1 - t0) / nt;
    const libre = (h, t) => [0.2, 0.82].every((q) => Math.hypot((h - 0.48) * Math.abs(A.x1 - A.x0), (t - q) * L) > 0.0058);
    for (const s of [-1, 1]) for (let i = 0; i < nh; i++) for (let j = 0; j < nt; j++) { if ((i + j) % 2) continue; const h = h0 + (i + 0.5) * dh, t = t0 + (j + 0.5) * dt; if (!libre(h, t)) continue; const V = [sale(h - dh, t, s, -0.0001), sale(h, t - dt, s, -0.0001), sale(h + dh, t, s, -0.0001), sale(h, t + dt, s, -0.0001)], p = sale(h, t, s, 0.0007), m = nor(h, t, s); for (let k = 0; k < 4; k++) { const a = V[k], b = V[(k + 1) % 4], f = uni(cruz(sub(b, a), sub(p, a))), o = dot(f, m) < 0 ? f.map((q) => -q) : f; tri(g, [a, b, p], [o, o, o], c); } }
    for (const s of [-1, 1]) for (const t of [0.2, 0.82]) { const p = sale(0.48, t, s, 0); disco(g, p, s, 0.0042, 0.0012, cTornillo); }
  }
  if (costillas) for (let k = 0; k < 9; k++) { const t = 0.24 + k * 0.066, q = sec(t), q2 = sec(t + 0.03), a = [0.62, 0.3, 0, -0.3, -0.62].map((d) => Math.PI + d); for (let j = 0; j < 4; j++) { const P = [punto(q, a[j], 0), punto(q, a[j + 1], 0), punto(q2, a[j + 1], 0), punto(q2, a[j], 0)], M = [punto(sec(t + 0.009), a[j], 0.0009), punto(sec(t + 0.009), a[j + 1], 0.0009), punto(sec(t + 0.021), a[j + 1], 0.0009), punto(sec(t + 0.021), a[j], 0.0009)], o = uni([-1, 0, 0]); const cc = (v) => { const f = uni(cruz(sub(v[1], v[0]), sub(v[2], v[0]))), d = f[0] > 0 ? f.map((x) => -x) : f; tri(g, [v[0], v[1], v[2]], [d, d, d], c); tri(g, [v[0], v[2], v[3]], [d, d, d], c); }; void o; cc(M); cc([P[0], P[1], M[1], M[0]]); cc([M[3], M[2], P[2], P[3]]); } }
}
/** Tornillo de cabeza cilíndrica con hexágono, en el costado `s`. */
function disco(g, p, s, r, h, c) {
  const N = 14, z = p[2] - s * 0.0008, a = (k, R, d, m = N, f = 0) => { const o = ((k + f) / m) * Math.PI * 2; return [p[0] + Math.cos(o) * R, p[1] + Math.sin(o) * R, z + s * d]; }, H = h + 0.0008, up = [0, 0, s];
  for (let k = 0; k < N; k++) { const q = ((k + 0.5) / N) * Math.PI * 2, d = [Math.cos(q), Math.sin(q), 0]; tri(g, [a(k, r, 0), a(k + 1, r, 0), a(k + 1, r, H - 0.0003)], [d, d, d], c); tri(g, [a(k, r, 0), a(k + 1, r, H - 0.0003), a(k, r, H - 0.0003)], [d, d, d], c); const b = uni([d[0], d[1], s]); tri(g, [a(k, r, H - 0.0003), a(k + 1, r, H - 0.0003), a(k + 1, r * 0.92, H)], [b, b, b], c); tri(g, [a(k, r, H - 0.0003), a(k + 1, r * 0.92, H), a(k, r * 0.92, H)], [b, b, b], c); tri(g, [a(k, r * 0.92, H), a(k + 1, r * 0.92, H), a(k + 1, r * 0.55, H)], [up, up, up], c); tri(g, [a(k, r * 0.92, H), a(k + 1, r * 0.55, H), a(k, r * 0.55, H)], [up, up, up], c); tri(g, [a(k, r * 0.55, H), a(k + 1, r * 0.55, H), [p[0], p[1], z + s * (H - 0.0011)]], [up, up, up], c.map((q2) => q2 * 0.3)); }
}
/** Tira de sección rectangular de cantos matados a lo largo de un camino (x, y): guardamontes y gatillos. */
export function tira(g, cam, gr, w, c) {
  const n = cam.length, T = cam.map((_, i) => { const a = cam[Math.max(0, i - 1)], b = cam[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), k = 0.0006, G = (i) => (typeof gr === "function" ? gr(i / (n - 1)) : gr) / 2;
  const an = (i) => { const h = G(i), q = [[h, w - k], [h - k, w], [-h + k, w], [-h, w - k], [-h, k - w], [-h + k, -w], [h - k, -w], [h, k - w]]; return q.map(([u, z]) => [cam[i][0] + T[i][0] * u, cam[i][1] + T[i][1] * u, z]); }, R = cam.map((_, i) => an(i));
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 8; j++) { const m = (j + 1) % 8, V = [R[i][j], R[i][m], R[i + 1][m], R[i + 1][j]], f = uni(cruz(sub(V[1], V[0]), sub(V[3], V[0]))), q = [(V[0][0] + V[2][0]) / 2 - (cam[i][0] + cam[i + 1][0]) / 2, (V[0][1] + V[2][1]) / 2 - (cam[i][1] + cam[i + 1][1]) / 2, (V[0][2] + V[2][2]) / 2], d = dot(f, q) < 0 ? f.map((x) => -x) : f; tri(g, [V[0], V[1], V[2]], [d, d, d], c); tri(g, [V[0], V[2], V[3]], [d, d, d], c); }
  for (const [i, s] of [[0, -1], [n - 1, 1]]) { const d = [T[i][1] * s, -T[i][0] * s, 0]; for (let j = 1; j < 7; j++) tri(g, [R[i][0], R[i][j], R[i][j + 1]], [d, d, d], c); }
}
/** Curva de Catmull-Rom por unos puntos de control. */
export function curva(P, por = 5) { const o = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < por; k++) { const t = k / por; o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } } o.push(P.at(-1)); return o; }
/** Almohadilla (carrillera): sección oval a lo largo de X entre `x0` y `x1`, con los extremos redondeados; suelo en `y0`, lomo en `y1`. */
export function almohada(g, x0, x1, y0, y1, w, c, { n = 3.2, zc = 0, r = 0.007 } = {}) {
  const K = 24, F = []; for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; F.push([x0 + r * (1 - Math.sin(a)), r * (1 - Math.cos(a))]); } F.reverse(); const G = F.map(([x, e]) => [x0 + (x0 + r - x), e]).reverse(); void G;
  const E = []; for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; E.push([x0 + r - r * Math.cos(a), r - r * Math.sin(a)]); } const T = [...E, ...E.map(([x, e]) => [x1 - (x - x0), e]).reverse()];
  const P = T.map(([x, e]) => Array.from({ length: K }, (_, k) => { const a = (k / K) * Math.PI * 2, C = Math.cos(a), Z = Math.sin(a), q = 2 / n; return [x, (y0 + y1) / 2 + Math.sign(C) * Math.abs(C) ** q * ((y1 - y0) / 2 - e), zc + Math.sign(Z) * Math.abs(Z) ** q * (w - e)]; }));
  const cen = (i) => [T[i][0], (y0 + y1) / 2, zc], nor = (i, k) => { const o = sub(P[i][k], cen(i)), t = sub(P[i][(k + 1) % K], P[i][(k + K - 1) % K]), u = sub(P[Math.min(T.length - 1, i + 1)][k], P[Math.max(0, i - 1)][k]), m = uni(cruz(t, u)); return dot(m, o) < 0 ? m.map((v) => -v) : m; };
  for (let i = 0; i + 1 < T.length; i++) for (let k = 0; k < K; k++) { const j = (k + 1) % K, N = [nor(i, k), nor(i, j), nor(i + 1, j), nor(i + 1, k)]; tri(g, [P[i][k], P[i][j], P[i + 1][j]], [N[0], N[1], N[2]], c); tri(g, [P[i][k], P[i + 1][j], P[i + 1][k]], [N[0], N[2], N[3]], c); }
  for (const [i, s] of [[0, -1], [T.length - 1, 1]]) for (let k = 0; k < K; k++) tri(g, [cen(i), P[i][k], P[i][(k + 1) % K]], [[s, 0, 0], [s, 0, 0], [s, 0, 0]], c);
}
/** Prisma de perfil convexo `P` (x, y) entre z0 y z1, con las aristas de los costados matadas (`b`, a 45°): el perfil entero por dentro y encogido `b` en las dos caras. */
export function bisel(g, P, z0, z1, b, c) {
  const Q = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? P : [...P].reverse(), n = Q.length, L = Q.map((p, i) => { const q = Q[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }), R = Q.map((p, i) => { const a = L[(i + n - 1) % n], d = L[i], k = 1 + a[0] * d[0] + a[1] * d[1]; return [p[0] - (b * (a[1] + d[1])) / k, p[1] + (b * (a[0] + d[0])) / k]; });
  const t = (a, u, d) => { const v = u.map((q, i) => q - a[i]), w = d.map((q, i) => q - a[i]), m = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]], l = Math.hypot(...m) || 1; for (const q of [a, u, d]) g.pon([...q, ...m.map((x) => x / l), ...c]); }, qd = (a, u, d, e) => { t(a, u, d); t(a, d, e); };
  for (let i = 1; i + 1 < n; i++) { t([...R[0], z1], [...R[i], z1], [...R[i + 1], z1]); t([...R[0], z0], [...R[i + 1], z0], [...R[i], z0]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; qd([...Q[i], z0 + b], [...Q[j], z0 + b], [...Q[j], z1 - b], [...Q[i], z1 - b]); qd([...Q[i], z1 - b], [...Q[j], z1 - b], [...R[j], z1], [...R[i], z1]); qd([...R[i], z0], [...R[j], z0], [...Q[j], z0 + b], [...Q[i], z0 + b]); }
}
