// Hornea el detalle de los brazos (tools/brazos-fp.mjs) en dos texturas: color (multiplica al del material, normalizado a
// `GANANCIA`) y relieve (normales en el mismo marco tangente que usa three: derivadas de la uv por triángulo).
import { writeFileSync } from "node:fs";
import { clamp, gradiente, lerp, suave } from "./sdf.mjs";

/** El color guardado vale hasta GANANCIA veces el del material (arms.ts multiplica por lo mismo). */
export const GANANCIA = 2.2;
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], uni = (a) => { const l = Math.hypot(...a) || 1; return a.map((q) => q / l); };
export async function hornear({ MANO, MANGAM, guante, GUARDA, detalle, mangaFina, mangaN, REFUERZO, arrugas, COL, CARTA, LADO, DIR, ruido, createRequire }) {
  const n = LADO * LADO, col = new Float32Array(n * 3).fill(1), nor = new Float32Array(n * 3), lleno = new Uint8Array(n);
  for (let i = 0; i < n; i++) nor[i * 3 + 2] = 1;
  const pinta = (o, f) => {
    for (let t = 0; t < o.T.length; t += 3) {
      const I = [0, 1, 2].map((k) => o.T[t + k]), P = I.map((i) => o.P.slice(i * 3, i * 3 + 3)), N = I.map((i) => o.N.slice(i * 3, i * 3 + 3)), U = I.map((i) => [o.U[i * 2] * LADO, o.U[i * 2 + 1] * LADO]), e1 = P[1].map((q, k) => q - P[0][k]), e2 = P[2].map((q, k) => q - P[0][k]), a1 = [U[1][0] - U[0][0], U[1][1] - U[0][1]], a2 = [U[2][0] - U[0][0], U[2][1] - U[0][1]], det = a1[0] * a2[1] - a1[1] * a2[0]; if (Math.abs(det) < 1e-3) continue;
      const x0 = Math.floor(Math.min(U[0][0], U[1][0], U[2][0])) - 1, x1 = Math.ceil(Math.max(U[0][0], U[1][0], U[2][0])) + 1, y0 = Math.floor(Math.min(U[0][1], U[1][1], U[2][1])) - 1, y1 = Math.ceil(Math.max(U[0][1], U[1][1], U[2][1])) + 1;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - U[0][0], py = y + 0.5 - U[0][1], b = (px * a2[1] - py * a2[0]) / det, c = (a1[0] * py - a1[1] * px) / det, a = 1 - b - c, m = Math.min(a, b, c), fuera = m < -1e-4, i = y * LADO + x; if (x < 0 || y < 0 || x >= LADO || y >= LADO) continue;
        if (fuera) { const ex = Math.min(a * Math.abs(det) / Math.hypot(a2[0] - a1[0], a2[1] - a1[1]), b * Math.abs(det) / Math.hypot(...a2), c * Math.abs(det) / Math.hypot(...a1)); if (ex < -1.2 || lleno[i]) continue; } else if (lleno[i] === 2) continue;
        const w = [a, b, c], p = [0, 1, 2].map((k) => a * P[0][k] + b * P[1][k] + c * P[2][k]), nn = uni([0, 1, 2].map((k) => w[0] * N[0][k] + w[1] * N[1][k] + w[2] * N[2][k]));
        const r = f(p, nn, x + 0.5, y + 0.5); if (!r) continue;
        // marco de three (getTangentFrame): T y B sin ortonormalizar, con la misma escala
        const q1p = cruz(e2, nn), q0p = cruz(nn, e1), Tg = q1p.map((q, k) => q * a1[0] + q0p[k] * a2[0]), Bt = q1p.map((q, k) => q * a1[1] + q0p[k] * a2[1]), sc = 1 / Math.sqrt(Math.max(punto(Tg, Tg), punto(Bt, Bt)) || 1), sg = Math.sign(punto(cruz(e1, e2), nn)) || 1, TT = Tg.map((q) => q * sc * sg), BB = Bt.map((q) => q * sc * sg), D = punto(TT, cruz(BB, nn)); if (Math.abs(D) < 1e-6) continue;
        const v = [punto(r.n, cruz(BB, nn)) / D, punto(r.n, cruz(nn, TT)) / D, punto(r.n, cruz(TT, BB)) / D], z = Math.max(v[2], 0.5), u = uni([v[0], v[1], z]); for (let k = 0; k < 3; k++) { nor[i * 3 + k] = u[k]; col[i * 3 + k] = r.c[k]; } lleno[i] = fuera ? 1 : 2;
      }
    }
  };
  // sombra de contacto: cuánto se cierra la superficie delante del punto
  const forma = (x, y, z) => Math.min(guante(x, y, z), GUARDA(x, y, z)), oclusion = (p, m, f) => { let s = 0; for (const [d, w] of [[0.0025, 0.45], [0.006, 0.3], [0.012, 0.25]]) s += w * clamp(1 - f(p[0] + m[0] * d, p[1] + m[1] * d, p[2] + m[2] * d) / d); return 1 - 0.75 * s; };
  const TINTE = { [COL.tela]: [1, 1, 1], [COL.cuero]: [0.80, 0.74, 0.66], [COL.goma]: [0.40, 0.48, 0.66], [COL.correa]: [0.36, 0.44, 0.60], [COL.hilo]: [1.75, 1.7, 1.6] };
  pinta(MANO, (p, nn) => {
    for (let r = 0; r < 3; r++) { const g = gradiente(guante, ...p), d = guante(...p); p = p.map((q, k) => q - g[k] * d); } const m = gradiente(guante, ...p), D = detalle(...p, m), t1 = uni(cruz(m, Math.abs(m[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), t2 = cruz(m, t1), e = 1.6e-4, h = (t, s) => detalle(p[0] + t[0] * s, p[1] + t[1] * s, p[2] + t[2] * s, m).d, d1 = (h(t1, e) - h(t1, -e)) / (2 * e), d2 = (h(t2, e) - h(t2, -e)) / (2 * e), k = 1 / Math.max(1, Math.hypot(d1, d2) / 1.3), nf = uni(m.map((q, i) => q - (t1[i] * d1 + t2[i] * d2) * k));
    const ao = oclusion(p, m, forma), gro = clamp(D.d / 0.0009, -1, 1), uso = D.m === COL.hilo ? 0 : 0.09 * ruido(p[0] * 90 + p[2] * 40, p[1] * 90, 12) + 0.05 * ruido(p[0] * 420, p[1] * 420 + p[2] * 200, 13), luz = ao * (1 + (gro < 0 ? 0.42 : 0.16) * gro + uso), c = TINTE[D.m]; return { n: nf, c: c.map((q) => q * luz) };
  });
  pinta(MANGAM, (p, nn, x, y) => {
    const C = CARTA.manga; const { a, s } = MANGAM.inv(x, y); if (y > C[1] + C[3] - 3.5) return { n: nn, c: [0.5, 0.5, 0.5] };
    const alto = mangaN(mangaFina, s, a), base = mangaN(arrugas, s, a), nf = uni(nn.map((q, k) => q + (alto[k] - base[k]) * 1.15 + (base[k] - nn[k]) * 0.8)), d = arrugas(s, a), g = clamp(d / 0.0024, -1, 1), fino = clamp((mangaFina(s, a) - d) / 0.0007, -1, 1);
    let l = 0.74 * (1 + (g < 0 ? 0.34 : 0.1) * g + 0.16 * fino + 0.07 * ruido(s * 45, Math.cos(a) * 2 + a * 0.2, 21) + 0.05 * ruido(s * 300, a * 14, 22)); const R = REFUERZO(s, a).e; if (R < 0) l *= 0.68; if (s > 0.531) l *= 0.8; if (R < -0.0028 && R > -0.004 && ((s * 900 + a * 40) % 2 + 2) % 2 < 1.2) l *= 1.5;
    return { n: nf, c: [l, l, l] };
  });
  // relleno de los bordes de las cartas
  for (let r = 0; r < 6; r++) { const add = []; for (let y = 1; y < LADO - 1; y++) for (let x = 1; x < LADO - 1; x++) { const i = y * LADO + x; if (lleno[i]) continue; for (const j of [i - 1, i + 1, i - LADO, i + LADO]) if (lleno[j]) { add.push([i, j]); break; } } for (const [i, j] of add) { for (let k = 0; k < 3; k++) { col[i * 3 + k] = col[j * 3 + k]; nor[i * 3 + k] = nor[j * 3 + k]; } lleno[i] = 1; } }
  const s8 = (v) => Math.round(255 * clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)), A = Buffer.alloc(n * 4, 255), B = Buffer.alloc(n * 4, 255);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { A[i * 4 + k] = s8(col[i * 3 + k] / GANANCIA); B[i * 4 + k] = Math.round((nor[i * 3 + k] * 0.5 + 0.5) * 255); }
  const { chromium } = createRequire(import.meta.url)("playwright"), b = await chromium.launch(), pg = await b.newPage();
  for (const [f, buf, q] of [["color", A, 0.9], ["normal", B, 0.93]]) { const s = await pg.evaluate(async ([t, L, q]) => { const d = Uint8ClampedArray.from(atob(t), (c) => c.charCodeAt(0)), c = document.createElement("canvas"); c.width = c.height = L; c.getContext("2d").putImageData(new ImageData(d, L, L), 0, 0); return c.toDataURL("image/webp", q); }, [buf.toString("base64"), LADO, q]); const w = Buffer.from(s.split(",")[1], "base64"); writeFileSync(`${DIR}brazo_v2_${f}.webp`, w); console.log(`  textura ${f} ${(w.length / 1024).toFixed(0)} kB`); }
  await b.close();
}
