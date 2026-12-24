// Montaje de robots (24/12): retoques sobre las mallas de un modelo de fuera ANTES de reducirlo, ya en metros y con +X al frente.
// Un robot generado trae las patas a medias, las palas pegadas al brazo o la mandíbula fundida con el cráneo: aquí se separan,
// se copian en espejo y se recolocan. La lista `montaje` de la receta se aplica en orden:
//   { separar: ["0"], caja: [x0,x1,y0,y1,z0,z1], a: "mandibula", tono: "pavon" }   lo de dentro de la caja pasa a ser otra malla
//      (también `cilindro: [x,z,r]` y `plano: [nx,ny,nz,d]`: lo que queda en n·p > d); `quitar: true` lo borra
//   { copiar: ["0","10"], sufijo: "b", espejo: "z", pivote: [x,y,z], giro: [gx,gy,gz], mover: [dx,dy,dz] }
//   { mover: ["7"], pivote, giro, por: [dx,dy,dz], escala: k }
import * as THREE from "three";
import * as M from "./malla.mjs";

const nT = (x) => (/^\d+$/.test(x) ? `tripo_part_${x}` : x);
const dentro = (p, o) => (!o.caja || (p[0] >= o.caja[0] && p[0] <= o.caja[1] && p[1] >= o.caja[2] && p[1] <= o.caja[3] && p[2] >= o.caja[4] && p[2] <= o.caja[5])) && (!o.cilindro || Math.hypot(p[0] - o.cilindro[0], p[2] - o.cilindro[1]) <= o.cilindro[2]) && (!o.plano || p[0] * o.plano[0] + p[1] * o.plano[1] + p[2] * o.plano[2] > o.plano[3]);
const matriz = (o, por) => { const g = (o.giro ?? [0, 0, 0]).map((x) => (x * Math.PI) / 180), c = o.pivote ?? [0, 0, 0], k = o.escala ?? 1, e = o.espejo ?? ""; return new THREE.Matrix4().makeTranslation(c[0] + (por?.[0] ?? 0), c[1] + (por?.[1] ?? 0), c[2] + (por?.[2] ?? 0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...g, "YXZ"))).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2])).multiply(new THREE.Matrix4().makeScale(e.includes("x") ? -1 : 1, e.includes("y") ? -1 : 1, e.includes("z") ? -1 : 1)); };
/** Aplica la lista. `nombres` y `tono` se amplían con las mallas nuevas. Devuelve la malla. */
export function montar(m, nombres, tono, lista, def) {
  const id = (n) => { const i = nombres.indexOf(nT(n)); if (i < 0) throw new Error(`montaje: no existe la malla «${n}»`); return i; }, nueva = (n, t) => { let i = nombres.indexOf(n); if (i < 0) i = nombres.push(n) - 1; tono.set(n, t); return i; };
  for (const o of lista) {
    if (o.separar) {
      const S = new Set(o.separar.map(id));
      if (o.limpio) { const K = []; if (o.caja) o.caja.forEach((v, i) => { if (Math.abs(v) < 50) K.push([i >> 1, v]); }); const sel = M.quedarse(m, (t) => S.has(m.R[t])), resto = M.quedarse(m, (t) => !S.has(m.R[t])); let q = sel; for (const [c, v] of K) q = M.partir(q, c, v); m = juntar(resto, q); }
      const R = Int32Array.from(m.R), nuevo = o.quitar ? -1 : null, ids = new Map(); let n = 0;
      for (let t = 0; t < R.length; t++) { if (!S.has(R[t])) continue; const c = [0, 1, 2].map((k) => (m.P[m.T[t * 3] * 3 + k] + m.P[m.T[t * 3 + 1] * 3 + k] + m.P[m.T[t * 3 + 2] * 3 + k]) / 3); if (!dentro(c, o)) continue; n++; if (nuevo === -1) { R[t] = -1; continue; } let i = ids.get(R[t]); if (i === undefined) ids.set(R[t], (i = nueva(o.a, o.tono ?? tono.get(nombres[R[t]]) ?? def))); R[t] = i; }
      if (!n) throw new Error("montaje: la caja no coge ningún triángulo de " + o.separar); m = { ...m, R }; if (nuevo === -1) m = M.compactar(M.quedarse(m, (t) => m.R[t] >= 0));
    } else if (o.copiar) {
      const X = matriz(o, o.mover), v = new THREE.Vector3(), inv = X.determinant() < 0, P = Array.from(m.P), T = Array.from(m.T), R = Array.from(m.R);
      for (const n of o.copiar) { const s = id(n), k = nueva(nT(n) + "_" + o.sufijo, tono.get(nT(n)) ?? def), mapa = new Map(), q = (i) => { let j = mapa.get(i); if (j === undefined) { mapa.set(i, (j = P.length / 3)); v.set(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]).applyMatrix4(X); P.push(v.x, v.y, v.z); } return j; }; for (let t = 0; t < m.R.length; t++) if (m.R[t] === s) { const a = q(m.T[t * 3]), b = q(m.T[t * 3 + 1]), c = q(m.T[t * 3 + 2]); T.push(a, inv ? c : b, inv ? b : c); R.push(k); } }
      m = { P: Float64Array.from(P), T: Int32Array.from(T), R: Int32Array.from(R) };
    } else if (o.mover) {
      const X = matriz(o, o.por), S = new Set(o.mover.map(id)), P = Array.from(m.P), T = Int32Array.from(m.T), mapa = new Map(), v = new THREE.Vector3(); for (let t = 0; t < m.R.length; t++) if (S.has(m.R[t])) for (let c = 0; c < 3; c++) { const i = m.T[t * 3 + c]; let j = mapa.get(i); if (j === undefined) { mapa.set(i, (j = P.length / 3)); v.set(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]).applyMatrix4(X); P.push(v.x, v.y, v.z); } T[t * 3 + c] = j; }
      m = M.compactar({ P: Float64Array.from(P), T, R: m.R });
    }
  }
  return m;
}
const juntar = (a, b) => { const n = a.P.length / 3; return { P: Float64Array.from([...a.P, ...b.P]), T: Int32Array.from([...a.T, ...Array.from(b.T, (x) => x + n)]), R: Int32Array.from([...a.R, ...b.R]) }; };
/** Piezas sencillas que se añaden ya hechas: { nodo, tono, forma: "esfera"|"caja"|"aro"|"cilindro", pos, tam: […], giro } (luces, lentes, núcleos). */
export function primitiva({ forma = "caja", pos, tam, giro = [0, 0, 0] }, mat) {
  let g = forma === "esfera" ? new THREE.SphereGeometry(tam[0], ...(Math.max(...tam) < 0.06 ? [10, 6] : [18, 12])) : forma === "aro" ? new THREE.TorusGeometry(tam[0], tam[1], 6, tam[0] < 0.1 ? 20 : 32) : forma === "cilindro" ? new THREE.CylinderGeometry(tam[0], tam[1] ?? tam[0], tam[2], tam[0] < 0.05 ? 12 : 20) : new THREE.BoxGeometry(...tam);
  if (forma === "esfera" && tam.length === 3) g.scale(1, tam[1] / tam[0], tam[2] / tam[0]); g = g.toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...giro.map((x) => (x * Math.PI) / 180), "YXZ")).setPosition(...pos));
  const P = Array.from(g.attributes.position.array), N = Array.from(g.attributes.normal.array); return { P, N, C: P.map(() => 1), mat };
}
/**
 * Quita los triángulos que no se ven desde fuera (los modelos generados traen doble pared y tripas): se dibuja la malla desde
 * `dirs` direcciones repartidas por la esfera y se queda lo que aparece en alguna. Así el presupuesto se gasta en lo visible.
 * `grupo(t)` separa piezas que se mueven: cada grupo se mira por su cuenta, para que no queden huecos al girar.
 */
export function visibles(m, grupo = () => 0, { dirs = 90, lado = 420 } = {}) {
  const n = m.T.length / 3, visto = new Uint8Array(n), G = new Map(); for (let t = 0; t < n; t++) { const g = grupo(t); (G.get(g) ?? G.set(g, []).get(g)).push(t); }
  for (const L of G.values()) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of L) for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) { const x = m.P[m.T[t * 3 + k] * 3 + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; } const C = lo.map((x, i) => (x + hi[i]) / 2), rad = Math.hypot(...hi.map((x, i) => x - lo[i])) / 2 || 1, K = (lado / 2 - 2) / rad, zb = new Float32Array(lado * lado), id = new Int32Array(lado * lado), S = new Float64Array(9);
    for (let d = 0; d < dirs; d++) {
      const y = 1 - (2 * (d + 0.5)) / dirs, r = Math.sqrt(1 - y * y), a = d * 2.399963, f = [Math.cos(a) * r, y, Math.sin(a) * r], u = Math.abs(f[1]) < 0.9 ? [f[2], 0, -f[0]] : [0, -f[2], f[1]], lu = Math.hypot(...u); u.forEach((x, i) => (u[i] = x / lu)); const v = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]; zb.fill(-1e9); id.fill(-1);
      for (const t of L) { for (let k = 0; k < 3; k++) { const i = m.T[t * 3 + k] * 3, x = m.P[i] - C[0], q = m.P[i + 1] - C[1], z = m.P[i + 2] - C[2]; S[k * 3] = lado / 2 + (x * u[0] + q * u[1] + z * u[2]) * K; S[k * 3 + 1] = lado / 2 + (x * v[0] + q * v[1] + z * v[2]) * K; S[k * 3 + 2] = (x * f[0] + q * f[1] + z * f[2]) * K; }
        const ax = S[3] - S[0], ay = S[4] - S[1], bx = S[6] - S[0], by = S[7] - S[1], A = ax * by - ay * bx; if (Math.abs(A) < 1e-9) continue; const az = S[5] - S[2], bz = S[8] - S[2];
        for (let py = Math.max(0, Math.ceil(Math.min(S[1], S[4], S[7]))), ye = Math.min(lado - 1, Math.max(S[1], S[4], S[7])); py <= ye; py++) for (let px = Math.max(0, Math.ceil(Math.min(S[0], S[3], S[6]))), xe = Math.min(lado - 1, Math.max(S[0], S[3], S[6])); px <= xe; px++) { const e = ((px - S[0]) * by - (py - S[1]) * bx) / A, h = (ax * (py - S[1]) - ay * (px - S[0])) / A; if (e < 0 || h < 0 || e + h > 1) continue; const z = S[2] + e * az + h * bz, i = py * lado + px; if (z > zb[i]) { zb[i] = z; id[i] = t; } } }
      for (const t of id) if (t >= 0) visto[t] = 1;
    }
  }
  // (los que no cayeron en ningún píxel pero tocan a uno visto se quedan: si no, la superficie saldría agujereada)
  const V = new Uint8Array(m.P.length / 3); for (let t = 0; t < n; t++) if (visto[t]) for (let k = 0; k < 3; k++) V[m.T[t * 3 + k]] = 1; const area = (t) => { const [a, b, c] = [0, 1, 2].map((k) => m.T[t * 3 + k] * 3), u = [0, 1, 2].map((q) => m.P[b + q] - m.P[a + q]), w = [0, 1, 2].map((q) => m.P[c + q] - m.P[a + q]); return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; };
  let tot = 0, fuera = 0; const r = M.quedarse(m, (t) => { const k = visto[t] || (V[m.T[t * 3]] && V[m.T[t * 3 + 1]] && V[m.T[t * 3 + 2]]); const A = area(t); tot += A; if (!k) fuera += A; return k; }); return { m: M.compactar(r), oculto: fuera / (tot || 1) };
}
