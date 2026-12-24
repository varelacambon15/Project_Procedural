// Soldado de Tripo sin textura → las 11 piezas rígidas del juego, con detalle de cerca y una versión ligera para lejos.
// Entran DOS archivos del mismo modelo: el del esqueleto (Tripo «rig», huesos de Mixamo) dice dónde se dobla, y el separado
// en piezas (Tripo «segment») dice qué es placa, tela, visor… Guía: docs/TRIPO.md, «Soldados».
import * as THREE from "three";
import { escribirGLB } from "./glb-general.mjs";
import { limpiarManchas, rincones } from "./importar.mjs";
import * as M from "./malla.mjs";

export const SEG = ["pelvis", "mov_torso", "mov_cabeza", "mov_brazo_izq", "mov_antebrazo_izq", "mov_muslo_izq", "mov_espinilla_izq", "mov_brazo_der", "mov_antebrazo_der", "mov_muslo_der", "mov_espinilla_der"];
/** Ranuras que `dummies.ts` tiñe por uniforme: color de reposo, metal y rugosidad. */
const MAT = { mat_traje: [[0.075, 0.08, 0.088], 0, 0.95], mat_oscuro: [[0.016, 0.017, 0.02], 0.1, 0.8], mat_chaleco: [[0.12, 0.13, 0.14], 0.3, 0.55], mat_acento: [[0.62, 0.2, 0.05], 0.1, 0.6], mat_visor: [[0.9, 0.35, 0.08], 0.2, 0.2] };
const material = (n) => { const [c, me, ro] = MAT[n]; return { name: n, pbrMetallicRoughness: { baseColorFactor: [...c, 1], metallicFactor: me, roughnessFactor: ro }, ...(n === "mat_visor" ? { emissiveFactor: c, extensions: { KHR_materials_emissive_strength: { emissiveStrength: 2 } } } : {}) }; };
const RAN = Object.keys(MAT);
const hueso = (n) => { const s = n.replace(/^mixamorig:?/i, ""), l = /^Left/.test(s) ? "izq" : /^Right/.test(s) ? "der" : null; if (/Shoulder/.test(s)) return 1; const id = (b) => SEG.indexOf(`mov_${b}_${l}`); if (/ForeArm|Hand/.test(s)) return id("antebrazo"); if (/Arm/.test(s)) return id("brazo"); if (/UpLeg/.test(s)) return id("muslo"); if (/Leg|Foot|Toe/.test(s)) return id("espinilla"); if (/Neck|Head/.test(s)) return 2; if (/Spine/.test(s)) return 1; return 0; };
const centros = ({ P, T }) => { const C = new Float64Array(T.length); for (let t = 0; t < T.length; t += 3) for (let c = 0; c < 3; c++) C[t + c] = (P[T[t] * 3 + c] + P[T[t + 1] * 3 + c] + P[T[t + 2] * 3 + c]) / 3; return C; };
const areas = ({ P, T }) => Float64Array.from({ length: T.length / 3 }, (_, t) => { const [a, b, c] = [0, 1, 2].map((k) => T[t * 3 + k] * 3), u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; });
/** Para cada triángulo de `C`, el más cercano de `D` (centros), por rejilla. */
function cercano(C, D, g) {
  const H = new Map(), K = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, F = (v) => Math.floor(v / g); for (let i = 0; i < D.length; i += 3) { const k = K(F(D[i]), F(D[i + 1]), F(D[i + 2])); (H.get(k) ?? H.set(k, []).get(k)).push(i); }
  return Int32Array.from({ length: C.length / 3 }, (_, t) => { const x = C[t * 3], y = C[t * 3 + 1], z = C[t * 3 + 2]; let b = Infinity, r = 0; for (let e = 1; e < 9 && b === Infinity; e *= 2) for (let i = -e; i <= e; i++) for (let j = -e; j <= e; j++) for (let h = -e; h <= e; h++) for (const q of H.get(K(F(x) + i, F(y) + j, F(z) + h)) ?? []) { const d = (D[q] - x) ** 2 + (D[q + 1] - y) ** 2 + (D[q + 2] - z) ** 2; if (d < b) { b = d; r = q / 3; } } return r; });
}
/** Bola de articulación (icosaedro partido `n` veces) que tapa el hueco al doblarse. */
function bola([x, y, z], [rx, ry, rz], n) { const g = new THREE.IcosahedronGeometry(1, n), p = g.attributes.position.array, P = [], N = []; for (let i = 0; i < p.length; i += 3) { P.push(x + p[i] * rx, y + p[i + 1] * ry, z + p[i + 2] * rz); const v = new THREE.Vector3(p[i] / rx, p[i + 1] / ry, p[i + 2] / rz).normalize(); N.push(v.x, v.y, v.z); } return { P, N }; }

/**
 * `receta` = { alto, triangulos, lejos, ranuras: { mat_visor: [n…], … }, blandas: [n…], a: { "12": "mov_muslo_der" }, fuera: [n…],
 * sinBolas: true en los androides (su articulación ya está modelada),
 * franjas: [{ pieza, y: [desde, hasta], x?: [desde, hasta], ranura }] (una pieza con dos materiales: la rendija del visor) } con números de
 * pieza de Tripo. Lo que no se nombra va a `mat_chaleco`. Las piezas rígidas van enteras a un segmento; las `blandas`
 * (tela) se cortan por la articulación. Devuelve { cerca, lejos (GLB), informe }.
 */
export function importarSoldado(rig, sep, receta) {
  const V3 = THREE.Vector3, g = rig.mallas[0], hs = [...rig.huesos.values()], h = (n) => { const q = hs.find((x) => x.name.replace(/^mixamorig:?/i, "") === n); if (!q) throw new Error("falta el hueso " + n + " (en Tripo: rig con huesos de Mixamo)"); return new V3(...q.pos); };
  const cR = M.cajaDe(g.P, g.T), k = (receta.alto ?? 1.8) / (cR.hi[1] - cR.lo[1]), c0 = [h("Hips").x, cR.lo[1], (h("RightArm").z + h("LeftArm").z) / 2], pon = (v) => v.map((x, i) => (x - c0[i]) * k);
  if (h("RightArm").z < h("LeftArm").z) throw new Error("el modelo no mira a +X");
  const P = new Float64Array(g.P.length); for (let i = 0; i < P.length; i += 3) P.set(pon([g.P[i], g.P[i + 1], g.P[i + 2]]), i);
  const piv = { mov_torso: h("Spine"), mov_cabeza: h("Neck") }; for (const [l, L] of [["izq", "Left"], ["der", "Right"]]) Object.assign(piv, { [`mov_brazo_${l}`]: h(L + "Arm"), [`mov_antebrazo_${l}`]: h(L + "ForeArm"), [`mov_muslo_${l}`]: h(L + "UpLeg"), [`mov_espinilla_${l}`]: h(L + "Leg") });
  for (const n of Object.keys(piv)) piv[n] = pon(piv[n].toArray()); for (const [n, d] of Object.entries(receta.pivotes ?? {})) piv[n] = piv[n].map((x, i) => x + d[i]);
  // simetría de los pivotes: el esqueleto automático baila unos milímetros de un lado a otro
  for (const b of ["brazo", "antebrazo", "muslo", "espinilla"]) { const a = piv[`mov_${b}_izq`], d = piv[`mov_${b}_der`]; for (const c of [0, 1]) a[c] = d[c] = (a[c] + d[c]) / 2; }

  // Pieza de Tripo de cada triángulo
  const nom = [], SP = [], ST = [], SR = []; for (const m of sep.mallas) { const id = +(m.name.match(/(\d+)\s*$/)?.[1] ?? 0); nom.push(id); const o = SP.length / 3; for (const x of m.P) SP.push(x); for (const i of m.T) ST.push(i + o); for (let t = 0; t < m.T.length / 3; t++) SR.push(id); }
  const cS = M.cajaDe(SP, ST), ks = (receta.alto ?? 1.8) / (cS.hi[1] - cS.lo[1]), zc = (cR.lo[2] + cR.hi[2]) / 2 - c0[2], xc = ((cR.lo[0] + cR.hi[0]) / 2 - c0[0]) * k; for (let i = 0; i < SP.length; i += 3) { SP[i] = (SP[i] - (cS.lo[0] + cS.hi[0]) / 2) * ks + xc; SP[i + 1] = (SP[i + 1] - cS.lo[1]) * ks; SP[i + 2] = (SP[i + 2] - (cS.lo[2] + cS.hi[2]) / 2) * ks + zc * k; }
  let m = { P, T: Int32Array.from(g.T), R: new Int32Array(g.T.length / 3) };
  // Segmento por peso de los huesos
  const jt = rig.mallas[0].J, W = g.W, nV = P.length / 3, orden = [...rig.huesos.values()], porJ = new Map(orden.map((q) => [q.nodo, hueso(q.name)])), pesos = Array.from({ length: nV }, (_, i) => { const w = new Float64Array(SEG.length); for (let q = 0; q < 4; q++) if (W[i * 4 + q] > 0) w[porJ.get(jt[i * 4 + q]) ?? 0] += W[i * 4 + q]; return w; });
  const NT = m.T.length / 3, C0 = centros(m), parte = cercano(C0, centros({ P: SP, T: ST }), 0.012), id = Int32Array.from(parte, (t) => SR[t]), dom = new Int32Array(NT), A = areas(m), blandas = new Set((receta.blandas ?? []).map(Number)), fuera = new Set((receta.fuera ?? []).map(Number)), voto = new Map();
  for (let t = 0; t < NT; t++) { const w = new Float64Array(SEG.length); for (let c = 0; c < 3; c++) pesos[m.T[t * 3 + c]].forEach((x, q) => { w[q] += x; }); let b = 0; w.forEach((x, q) => { if (x > w[b]) b = q; }); dom[t] = b; const v = voto.get(id[t]) ?? voto.set(id[t], new Float64Array(SEG.length)).get(id[t]); v[b] += A[t]; }
  const mayor = new Map([...voto].map(([n, v]) => [n, receta.a?.[n] ? SEG.indexOf(receta.a[n]) : v.indexOf(Math.max(...v))]));
  const ran = new Map(); for (const [r, L] of Object.entries(receta.ranuras ?? {})) { if (!RAN.includes(r)) throw new Error("ranura desconocida: " + r); for (const n of L) ran.set(+n, RAN.indexOf(r)); }
  const K = 8, base = new Int32Array(NT); for (let t = 0; t < NT; t++) base[t] = (blandas.has(id[t]) ? dom[t] : mayor.get(id[t])) * K + (ran.get(id[t]) ?? 2);
  // Tela de codos y rodillas: corte recto a la altura del pivote (por pesos salía dentado)
  const cad = [["izq", 3, 4], ["der", 7, 8], ["izq", 5, 6], ["der", 9, 10]]; m.R = Int32Array.from({ length: NT }, (_, t) => t);
  const franjas = (receta.franjas ?? []).map((f) => ({ ...f, y: f.y.map((v) => v), r: RAN.indexOf(f.ranura) }));
  for (const y of [piv.mov_antebrazo_izq[1], piv.mov_espinilla_izq[1], ...franjas.flatMap((f) => f.y)]) m = M.partir(m, 1, y);
  { const C = centros(m); m.R = Int32Array.from(m.R, (t, q) => { let s = Math.floor(base[t] / K); if (blandas.has(id[t])) for (const [, a, b] of cad) if (s === a || s === b) s = C[q * 3 + 1] > piv[SEG[b]][1] ? a : b; const y = C[q * 3 + 1], f = franjas.find((x) => x.pieza === id[t] && y > x.y[0] && y < x.y[1] && (!x.x || (C[q * 3] > x.x[0] && C[q * 3] < x.x[1]))); return fuera.has(id[t]) ? -1 : s * K + (f ? f.r : base[t] % K); }); }
  m = M.compactar(M.quedarse(m, (t) => m.R[t] >= 0)); { const q = M.soldar(m, 1e-5), S = Int32Array.from(q.R); limpiarManchas(q, S, areas(q), 0.0006); q.R = S; m = q; }
  m = M.compactar(M.sinMotas(m, 0.006).m); M.enderezar(m); const fina = { P: m.P.slice(), T: m.T.slice(), R: m.R.slice() };
  // Bolas de articulación, de la tela del segmento de arriba
  const caja = (s, y, d) => { const L = []; for (let i = 0; i < fina.T.length; i++) if (Math.floor(fina.R[Math.floor(i / 3)] / K) === s) { const q = fina.T[i] * 3; if (Math.abs(fina.P[q + 1] - y) < d) L.push(fina.P[q], fina.P[q + 1], fina.P[q + 2]); } return L.length > 9 ? M.cajaDe(L) : null; };
  const bolas = []; if (!receta.sinBolas) for (const [, a, b] of cad) { const p = piv[SEG[b]], q = caja(b, p[1] - 0.012, 0.014); if (!q) continue; const rx = (q.hi[0] - q.lo[0]) / 2, rz = (q.hi[2] - q.lo[2]) / 2; bolas.push([a, [(q.lo[0] + q.hi[0]) / 2, p[1], (q.lo[2] + q.hi[2]) / 2], [rx * 0.78, Math.min(rx, rz) * 0.78, rz * 0.78]]); }
  if (!receta.sinBolas) for (const l of ["izq", "der"]) { const s = l === "der" ? 1 : -1, br = piv[`mov_brazo_${l}`], mu = piv[`mov_muslo_${l}`]; bolas.push([1, [br[0], br[1] - 0.01, br[2] - s * 0.012], [0.062, 0.062, 0.058]], [0, [mu[0], mu[1] - 0.02, mu[2]], [0.085, 0.08, 0.075]]); } if (!receta.sinBolas) { const c = piv.mov_cabeza; bolas.push([1, [c[0], c[1] + 0.02, c[2]], [0.058, 0.07, 0.056]]); const q = piv.mov_torso; bolas.push([0, [q[0], q[1], q[2]], [0.105, 0.09, 0.14]]); }
  const suelo = -M.cajaDe(m.P, m.T).lo[1], hacer = (meta, det) => {
    const nb = 20 * (det + 1) ** 2 * bolas.length; let q = m; M.tapar(q = { P: q.P.slice(), T: q.T.slice(), R: q.R.slice() }, { max: 0.02 });
    // (la cabeza y el pecho son lo que se mira: pesan más al repartir los triángulos; manos y botas, algo)
    const peso = (r) => { const s = Math.floor(r / K); return s === 2 ? 3 : s === 1 ? 1.4 : 1; };
    if (q.T.length / 3 > 60000) q = M.reducir(q, 60000, { peso }); q = M.reducir(q, meta - nb, { borde: det ? 12 : 2, peso }); const apoyo = -M.cajaDe(q.P, q.T).lo[1]; // (al reducir se pierde el punto más bajo de la suela: se vuelve a posar)
    const nodos = SEG.map((name, s) => { const prims = new Map(), alta = M.quedarse(fina, (t) => Math.floor(fina.R[t] / K) === s), pz = [], rs = [];
      for (let t = 0; t < q.R.length; t++) if (Math.floor(q.R[t] / K) === s) { rs.push(q.R[t] % K); for (let c = 0; c < 3; c++) { const i = q.T[t * 3 + c] * 3; pz.push(q.P[i], q.P[i + 1] + apoyo, q.P[i + 2]); } }
      const alto = { P: alta.P.map((v, i) => (i % 3 === 1 ? v + suelo : v)), T: alta.T }, N = M.normalesDe(alto, pz, det ? 0.009 : 0.022, det ? 48 : 70), O = rincones(cuerpo, pz, N, receta.alto ?? 1.8, { celdas: 180, alcance: 0.05, fuerza: 0.85 });
      const mete = (r, P2, N2, O2) => { const p = prims.get(r) ?? prims.set(r, { P: [], N: [], C: [], mat: material(RAN[r]) }).get(r); for (const v of P2) p.P.push(v); for (const v of N2) p.N.push(v); for (const v of O2) p.C.push(v); };
      rs.forEach((r, i) => mete(r, pz.slice(i * 9, i * 9 + 9), N.slice(i * 9, i * 9 + 9), O.slice(i * 9, i * 9 + 9)));
      for (const [a, o, r] of bolas) if (a === s) { const b = bola([o[0], o[1] + suelo, o[2]], r, det); mete(0, b.P, b.N, new Array(b.P.length).fill(0.6)); }
      return { name, pos: name === "pelvis" ? undefined : piv[name].map((v, i) => +(v + (i === 1 ? suelo : 0)).toFixed(4)), prims: [...prims.values()] }; });
    return { nodos, glb: escribirGLB(nodos, "importar-tripo", { compacto: true }), tris: nodos.reduce((a, n) => a + n.prims.reduce((b, p) => b + p.P.length / 9, 0), 0) }; };
  const cuerpo = { P: fina.P.map((v, i) => (i % 3 === 1 ? v + suelo : v)), T: fina.T };
  const cerca = hacer(receta.triangulos ?? 8000, 1), lejos = hacer(receta.lejos ?? 1800, 0);
  return { cerca, lejos, informe: { triangulos: [NT, cerca.tris, lejos.tris], piezas: Object.fromEntries(cerca.nodos.map((n) => [n.name, n.prims.reduce((a, p) => a + p.P.length / 9, 0)])), segmento: Object.fromEntries([...mayor].sort((a, b) => a[0] - b[0]).map(([n, s]) => [n, SEG[s] + (blandas.has(n) ? "~" : "")])), pivotes: piv } };
}
