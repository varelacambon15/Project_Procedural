// Cuerpos detallados del Tirador, el Cibergranadero, el Zapador y el Cibercapitán: piezas de los soldados que ya hay
// (mismo esqueleto y mismas ranuras de color) con el equipo de cada oficio modelado aquí, asentado sobre su superficie.
//   node tools/cuerpos-soldados.mjs        → assets/enemigos/<cuerpo>.glb y assets/enemigos/lejos/<cuerpo>.glb
import fs from "node:fs"; import * as THREE from "three"; import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js"; import { MeshoptSimplifier } from "meshoptimizer";
await MeshoptSimplifier.ready;
const DIR = new URL("../assets/enemigos/", import.meta.url), TOPE = 7990, TOPE_LEJOS = 1990;
const LADOS = ["izq", "der"], ALTO = ["mov_torso", "mov_cabeza", ...LADOS.flatMap((l) => [`mov_brazo_${l}`, `mov_antebrazo_${l}`])], BAJO = ["pelvis", ...LADOS.flatMap((l) => [`mov_muslo_${l}`, `mov_espinilla_${l}`])];

// ---------- Leer ----------
const leidos = new Map();
function lee(f) {
  if (leidos.has(f)) return leidos.get(f); const b = fs.readFileSync(new URL(f, DIR)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n), out = { mats: j.materials, nodos: new Map() };
  const acc = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = { 5120: ["readInt8", 1, 127], 5121: ["readUInt8", 1, 255], 5122: ["readInt16LE", 2, 32767], 5123: ["readUInt16LE", 2, 65535], 5125: ["readUInt32LE", 4, 1], 5126: ["readFloatLE", 4, 1] }[a.componentType], c = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], paso = v.byteStride || T[1] * c, o = (v.byteOffset || 0) + (a.byteOffset || 0), R = new Float32Array(a.count * c); for (let k = 0; k < a.count; k++) for (let q = 0; q < c; q++) R[k * c + q] = bin[T[0]](o + k * paso + q * T[1]) / (a.normalized ? T[2] : 1); return { d: R, c, n: a.count }; };
  for (const nd of j.nodes) { const s = nd.scale ?? [1, 1, 1], pr = j.meshes[nd.mesh].primitives.map((p) => { const P = acc(p.attributes.POSITION), N = acc(p.attributes.NORMAL), C = acc(p.attributes.COLOR_0); for (let i = 0; i < P.d.length; i++) P.d[i] *= s[i % 3]; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P.d, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N.d, 3)); const col = new Float32Array(C.n); for (let i = 0; i < C.n; i++) col[i] = C.d[i * C.c]; g.setAttribute("tono", new THREE.BufferAttribute(col, 1)); g.setIndex([...acc(p.indices).d]); return { mat: j.materials[p.material].name, g }; }); out.nodos.set(nd.name, { p: new THREE.Vector3(...(nd.translation ?? [0, 0, 0])), pr }); }
  leidos.set(f, out); return out;
}

// ---------- Montar un cuerpo ----------
/** `r` = { torso, piernas, brazos, cabeza }: de quién es cada parte; `k` = escalas; `cab` y `hom` = retoque del cuello y de los hombros (m). */
function cuerpo(r, lejos) {
  const de = (s) => lee((lejos ? "lejos/" : "") + s + ".glb"), T = de(r.torso), P = de(r.piernas), B = de(r.brazos ?? r.torso), C = de(r.cabeza ?? r.torso), k = { torso: 1, piernas: 1, brazos: 1, cabeza: 1, ...r.k }, O = new Map();
  const copia = (n, o, s, p) => O.set(n, { p, pr: o.nodos.get(n).pr.map((q) => ({ mat: q.mat, g: q.g.clone().scale(s, s, s) })) });
  for (const n of BAJO) copia(n, P, k.piernas, P.nodos.get(n).p.clone().multiplyScalar(k.piernas));
  // La cintura del torso va a la altura de las caderas que le tocan
  const cad = (o) => o.nodos.get("mov_muslo_der").p, dx = cad(P).x * k.piernas - cad(T).x * k.torso, dy = cad(P).y * k.piernas - cad(T).y * k.torso + (r.sube ?? 0), D = new THREE.Vector3(dx, dy, 0), tp = (n) => T.nodos.get(n).p.clone().multiplyScalar(k.torso).add(D);
  copia("mov_torso", T, k.torso, tp("mov_torso")); copia("mov_cabeza", C, k.cabeza, tp("mov_cabeza").add(new THREE.Vector3(...(r.cab ?? [0, 0, 0]))));
  for (const l of LADOS) { const s = l === "der" ? 1 : -1, h = r.hom ?? [0, 0, 0], a = tp(`mov_brazo_${l}`).add(new THREE.Vector3(h[0], h[1], h[2] * s)), v = B.nodos.get(`mov_antebrazo_${l}`).p.clone().sub(B.nodos.get(`mov_brazo_${l}`).p).multiplyScalar(k.brazos); copia(`mov_brazo_${l}`, B, k.brazos, a); copia(`mov_antebrazo_${l}`, B, k.brazos, a.clone().add(v)); }
  return O;
}

// ---------- Equipo ----------
const V = (a) => new THREE.Vector3(...a), ray = new THREE.Raycaster(), DOBLE = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
/** Taller de un cuerpo: apoya piezas en su superficie. Coordenadas del modelo: +X delante, +Y arriba, +Z su derecha. */
class Taller {
  constructor(O, lejos) { this.O = O; this.lejos = lejos; this.piezas = []; this.m = new Map(); }
  seg(n, l) { return this.lejos ? l : n; }
  malla(h) { let m = this.m.get(h); if (!m) { const o = this.O.get(h); m = o.pr.map((q) => { const x = new THREE.Mesh(q.g, DOBLE); x.position.copy(o.p); x.updateMatrixWorld(true); return x; }); this.m.set(h, m); } return m; }
  /** Punto y normal de la superficie viniendo de fuera: `en` = [x, y, z] con la coordenada de `cara` ignorada. */
  toca(h, cara, en) { const D = { frente: [-1, 0, 0], atras: [1, 0, 0], der: [0, 0, -1], izq: [0, 0, 1], alto: [0, -1, 0] }[cara], d = V(D), o = V(en).addScaledVector(d, -3 - V(en).dot(d)); ray.set(o, d); let x = null; for (let i = 0; i < 6 && !x; i++) { x = ray.intersectObjects(this.malla(h), false)[0]; if (!x) o.lerp(this.O.get(h).p.clone().addScaledVector(d, -3 - this.O.get(h).p.dot(d)), 0.18); } if (!x) return null; // (si ahí no hay cuerpo, se acerca al hueso)
    const n = x.face.normal.clone(); if (n.dot(d) > 0) n.negate(); return { p: x.point, n, f: d.clone().negate() }; }
  /** Cuelga una geometría hecha con +Z hacia fuera y +Y hacia arriba. `gira` = cuánto se tumba con la superficie. */
  pega(h, cara, en, mat, g, gira = 0.4, hunde = 0.004) {
    const t = this.toca(h, cara, en); if (!t) throw new Error(`sin apoyo: ${h} ${cara} ${en}`); const z = t.f.clone().lerp(t.n, gira).normalize(), arr = Math.abs(z.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = arr.clone().cross(z).normalize(), y = z.clone().cross(x), M = new THREE.Matrix4().makeBasis(x, y, z).setPosition(t.p.clone().addScaledVector(z, -hunde));
    for (const [q, w] of Array.isArray(mat) ? mat : [[mat, g]]) this.pon(h, q, w.clone().applyMatrix4(M)); return M;
  }
  /** Geometría ya en coordenadas del modelo. */
  /** (`tono` = más claro o más oscuro que la media de su ranura) */
  pon(h, mat, g, tono = 1) {
    const s = g.index ? g.toNonIndexed() : g, P = s.attributes.position.array, Q = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); // (fuera los triángulos sin área: las puntas de los torneados)
    for (let i = 0; i < P.length; i += 9) { a.fromArray(P, i); b.fromArray(P, i + 3).sub(a); c.fromArray(P, i + 6).sub(a); if (b.cross(c).length() > 2e-7) for (let k = 0; k < 9; k++) Q.push(P[i + k]); }
    const n = new THREE.BufferGeometry(); n.setAttribute("position", new THREE.Float32BufferAttribute(Q, 3)); this.piezas.push({ h, mat: `mat_${mat}`, g: n, tono });
  }
}
/** Bloque de cantos matados, con +Z hacia fuera y la base en z = 0. */
function caja(w, h, d, c = 0.006) { const s = new THREE.Shape(), X = w / 2, Y = h / 2, e = Math.min(c * 1.4, X * 0.6, Y * 0.6); s.moveTo(-X + e, -Y); s.lineTo(X - e, -Y); s.lineTo(X, -Y + e); s.lineTo(X, Y - e); s.lineTo(X - e, Y); s.lineTo(-X + e, Y); s.lineTo(-X, Y - e); s.lineTo(-X, -Y + e); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(d - c, 0.001), bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelOffset: -c, bevelSegments: 1, steps: 1 }); return g; }
const giro = (P, n) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), n);
/** Tubo recto entre dos puntos. */
const barra = (a, b, r, n = 6, r1 = r) => { const A = V(a), B = V(b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r1, r, L, n, 1); g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate(...a); return g; };
const mueve = (g, x, y, z) => g.translate(x, y, z), aZ = (g) => g.rotateX(Math.PI / 2);
/** Lámina con grueso siguiendo una función (u, v) → punto y su normal. */
function lamina(f, nu, nv, grueso) {
  const P = [], q = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d), p = (i, j, e) => { const u = i / nu, v = j / nv, a = f(u, v), t = 1e-3, du = f(Math.min(1, u + t), v).clone().sub(f(Math.max(0, u - t), v)), dv = f(u, Math.min(1, v + t)).clone().sub(f(u, Math.max(0, v - t))), n = du.cross(dv).normalize(); return a.clone().addScaledVector(n, e).toArray(); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { q(p(i, j, grueso), p(i + 1, j, grueso), p(i + 1, j + 1, grueso), p(i, j + 1, grueso)); q(p(i, j, 0), p(i, j + 1, 0), p(i + 1, j + 1, 0), p(i + 1, j, 0)); }
  for (let i = 0; i < nu; i++) { q(p(i, 0, 0), p(i + 1, 0, 0), p(i + 1, 0, grueso), p(i, 0, grueso)); q(p(i, nv, grueso), p(i + 1, nv, grueso), p(i + 1, nv, 0), p(i, nv, 0)); }
  for (let j = 0; j < nv; j++) { q(p(0, j, grueso), p(0, j + 1, grueso), p(0, j + 1, 0), p(0, j, 0)); q(p(nu, j, 0), p(nu, j + 1, 0), p(nu, j + 1, grueso), p(nu, j, grueso)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); return g;
}
/** Granada de mano: cuerpo con surcos, espoleta y palanca. */
const granada = (t) => [["chaleco", giro(t.lejos ? [[0, -0.034], [0.028, 0], [0, 0.034]] : [[0, -0.036], [0.018, -0.032], [0.028, -0.014], [0.026, -0.011], [0.026, 0.011], [0.028, 0.014], [0.018, 0.03], [0.012, 0.034]], t.seg(8, 5)).translate(0, 0, 0.024)], ...(t.lejos ? [] : [["oscuro", giro([[0.012, 0.03], [0.012, 0.047], [0, 0.047]], 6).translate(0, 0, 0.024)], ["acento", caja(0.011, 0.058, 0.004, 0.0015).translate(0.012, 0.018, 0.047)]])];
/** Granada de 40 mm: vaina, culote y ojiva. */
const cuarenta = (t, r = 0.02, L = 0.085) => [["oscuro", giro([[0, 0], [r * 1.12, 0], ...(t.lejos ? [] : [[r, L * 0.09]]), [r, L * 0.55]], t.seg(8, 5)).translate(0, -L / 2, r * 0.9)], ["acento", giro([[r, L * 0.55], ...(t.lejos ? [] : [[r * 0.96, L * 0.72], [r * 0.7, L * 0.9]]), [0, L]], t.seg(8, 5)).translate(0, -L / 2, r * 0.9)]];

const EQUIPO = {
  // Tirador: cinta de cartuchos cruzada, granadas al cinto y teléfono de campaña al hombro
  soldado_tirador(t) {
    const h = "mov_torso", a = [1.44, -0.13], b = [1.13, 0.12], N = t.seg(15, 0), pts = [];
    for (let i = 0; i <= t.seg(10, 4); i++) { const u = i / t.seg(10, 4), y = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, q = t.toca(h, "frente", [0, y, z]); if (q) pts.push(new THREE.Vector3(Math.max(q.p.x, 0.02), y, z)); }
    // (la cinta pasa tensa: por encima de los huecos entre bolsas)
    const suave = pts.map((p, i) => { let x = p.x; for (let k = 0; k < pts.length; k++) for (let m = k; m < pts.length; m++) if (k <= i && m >= i && m > k) x = Math.max(x, pts[k].x + (pts[m].x - pts[k].x) * (i - k) / (m - k)); return p.clone().setX(x); }), c = new THREE.CatmullRomCurve3(suave), w = new THREE.Vector3(0, b[1] - a[1], a[0] - b[0]).normalize().multiplyScalar(0.034);
    t.pon(h, "oscuro", lamina((u, v) => c.getPoint(u).addScaledVector(w, 1 - v * 2).add(new THREE.Vector3(0.001, 0, 0)), t.seg(10, 4), 1, 0.007));
    for (let i = 0; i < N; i++) { const p = c.getPoint((i + 0.6) / (N + 0.2)), g = giro([[0, -0.034], [0.0095, -0.034], [0.0095, 0.014], [0.005, 0.022], [0.004, 0.038], [0, 0.042]], 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), w.clone().normalize())); t.pon(h, "acento", g.translate(p.x + 0.015, p.y, p.z), 1.5); }
    for (const z of [-0.105, -0.045]) t.pega("pelvis", "frente", [0, 0.985, z], granada(t), null, 0.3, 0.006);
    t.pega(h, "atras", [0, 1.36, 0.1], [["oscuro", caja(0.085, 0.15, 0.055, 0.01)], ["chaleco", caja(0.07, 0.03, 0.012, 0.004).translate(0, 0.045, 0.053)], ["oscuro", barra([0.025, 0.06, 0.03], [0.045, 0.4, 0.02], 0.006, t.seg(5, 3), 0.0025)]], null, 0.2, 0.012);
  },
  // Cibergranadero: seis granadas de 40 al pecho, lanzador de cuatro tubos a la espalda y filtros de humo en la máscara
  soldado_granadero(t) {
    const h = "mov_torso", c = t.O.get("mov_cabeza").p;
    for (let i = 0; i < 5; i++) t.pega(h, "frente", [0, 1.27 - Math.abs(i - 2) * 0.008, (i - 2) * 0.062], cuarenta(t, 0.025, 0.105), null, 0.35, 0.004);
    for (const l of [-1, 1]) t.pega("mov_cabeza", l > 0 ? "der" : "izq", [c.x + 0.075, c.y + 0.06, 0], [["oscuro", aZ(giro(t.lejos ? [[0.03, 0], [0, 0.04]] : [[0.028, -0.01], [0.034, 0.004], [0.034, 0.03], [0.028, 0.036], [0.028, 0.032], [0, 0.032]], t.seg(12, 6)))], ["acento", aZ(giro([[0.013, 0.03], [0.013, 0.039], [0, 0.039]], t.seg(8, 4)))]], null, 0.2, 0.004);
    const q = t.toca(h, "atras", [0, 1.36, 0]).p.x, M = new THREE.Matrix4().makeRotationZ(0.3).setPosition(q - 0.095, 1.5, 0); // (tumbado hacia atrás: las bocas asoman por encima de los hombros)
    const m = (g) => g.applyMatrix4(M);
    t.pega(h, "atras", [0, 1.36, 0], "oscuro", caja(0.27, 0.24, 0.075, 0.014), 0.1, 0.02);
    for (const z of [-0.105, -0.035, 0.035, 0.105]) {
      t.pon(h, "chaleco", m(giro(t.lejos ? [[0.033, -0.2], [0.033, 0.24], [0.02, 0.24]] : [[0, -0.2], [0.028, -0.2], [0.032, -0.185], [0.031, 0.18], [0.036, 0.186], [0.036, 0.238], [0.027, 0.238], [0.026, 0.19]], t.seg(10, 5)).translate(0, 0, z)));
      t.pon(h, "acento", m(giro([[0.026, 0.19], [0, 0.222]], t.seg(10, 5)).translate(0, 0, z)));
    }
    if (!t.lejos) for (const y of [-0.12, 0.1]) t.pon(h, "oscuro", m(caja(0.3, 0.03, 0.08, 0.006).rotateY(Math.PI / 2).translate(-0.04, y, 0)));
  },
  // Zapador: gorguera alta de traje de artificiero, bastidor con tres minas a la espalda, detector plegado y rollo de mecha
  soldado_zapador(t) {
    const h = "mov_torso", o = t.O.get("mov_cabeza").p, arco = (r, y, a0, a1, alto, abre) => (u, v) => { const a = a0 + (a1 - a0) * u, R = r + abre * v; return new THREE.Vector3(o.x + 0.025 + Math.cos(a) * R * 1.02, y + alto * v - 0.035 * (1 - Math.cos(a)) * -0.4, Math.sin(a) * R); };
    t.pon(h, "chaleco", lamina(arco(0.15, o.y - 0.08, 2.5, -2.5, 0.095, 0.022), t.seg(16, 7), t.seg(2, 1), 0.02));
    if (!t.lejos) t.pon(h, "oscuro", lamina(arco(0.172, o.y + 0.007, 2.5, -2.5, 0.016, 0.004), 16, 1, 0.012));
    const q = t.toca(h, "atras", [0, 1.32, 0]).p.x; t.pega(h, "atras", [0, 1.32, 0], "oscuro", caja(0.24, 0.42, 0.035, 0.01), 0, 0.02);
    for (const y of [1.18, 1.335, 1.49]) { // mina: plato con nervio, tapa y su piloto
      const g = (P, n) => giro(P, n).rotateZ(Math.PI / 2).translate(q - 0.012, y, 0);
      t.pon(h, "chaleco", g(t.lejos ? [[0.076, 0], [0.07, 0.055], [0, 0.055]] : [[0.068, 0], [0.076, 0.008], [0.076, 0.024], [0.07, 0.03], [0.07, 0.044], [0.06, 0.055], [0.04, 0.055]], t.seg(15, 8)));
      if (!t.lejos) { t.pon(h, "oscuro", g([[0.04, 0.055], [0.028, 0.047], [0.024, 0.062], [0, 0.062]], 9)); t.pon(h, "visor", g([[0.009, 0.061], [0.007, 0.067], [0, 0.068]], 6)); t.pon(h, "acento", caja(0.03, 0.022, 0.05, 0.004).rotateY(-Math.PI / 2).translate(q - 0.012, y, 0.082)); }
    }
    // Detector: mástil al costado del bastidor y plato por encima del hombro
    t.pon(h, "oscuro", barra([q - 0.03, 1.08, 0.135], [q - 0.05, 1.77, 0.17], 0.011, t.seg(7, 4)));
    t.pon(h, "acento", new THREE.TorusGeometry(0.075, 0.012, t.seg(5, 3), t.seg(16, 8)).rotateY(Math.PI / 2).rotateZ(0.2).translate(q - 0.055, 1.84, 0.173)); if (!t.lejos) { t.pon(h, "oscuro", new THREE.TorusGeometry(0.042, 0.007, 3, 10).rotateY(Math.PI / 2).rotateZ(0.2).translate(q - 0.055, 1.84, 0.173)); t.pon(h, "oscuro", barra([q - 0.055, 1.84, 0.1], [q - 0.055, 1.84, 0.246], 0.007, 5)); t.pon(h, "chaleco", caja(0.05, 0.1, 0.05, 0.008).translate(0, 0, -0.025).rotateY(-Math.PI / 2).translate(q - 0.034, 1.16, 0.137)); }
    t.pega("pelvis", "izq", [0.02, 0.99, 0], [["acento", new THREE.TorusGeometry(0.043, 0.016, t.seg(6, 4), t.seg(11, 7)).translate(0, 0, 0.014)]], null, 0.3, 0.004);
    if (!t.lejos) t.pega(h, "frente", [0, 1.22, -0.1], [["oscuro", caja(0.085, 0.07, 0.035)], ["visor", caja(0.05, 0.014, 0.004, 0.001).translate(0, 0.012, 0.034)], ["acento", caja(0.016, 0.016, 0.01, 0.003).translate(0.022, -0.016, 0.033)]], null, 0.4, 0.008);
  },
  // Cibercapitán: media capa de mando, cresta en el casco, charretera, gola y ordenador de muñeca
  soldado_capitan(t) {
    const h = "mov_torso", X = [], nu = t.seg(12, 6), nv = t.seg(9, 3), at = (z, y) => t.toca(h, "atras", [0, y, z])?.p.x ?? null;
    // Capa: apoyada en los hombros y suelta desde el omóplato, con pliegues que se abren abajo
    const z0 = 0.13, z1 = -0.235, y0 = 1.475, y1 = 0.93, base = Math.min(...[-0.12, -0.05, 0, 0.05].flatMap((z) => [1.42, 1.34, 1.25].map((y) => at(z, y) ?? 0)));
    const capa = (u, v) => { const z = (z0 + (z1 - z0) * u) * (1 + 0.1 * v), y = y0 + (y1 - y0) * v - Math.max(0, u - 0.7) * 0.12 * (1 - v), pl = Math.sin(u * Math.PI * 5 + 0.6) * 0.022 * Math.min(1, v * 2.2), s = at(Math.max(-0.15, Math.min(0.1, z)), y0 - 0.02) ?? base, cae = THREE.MathUtils.smoothstep(v, 0, 0.16); return new THREE.Vector3(s + (base - 0.03 - s) * cae - 0.012 - 0.075 * v * v + pl + Math.pow(Math.max(0, u - 0.72) / 0.28, 2) * 0.09 * (1 - v * 0.5), y, z); };
    t.pon(h, "acento", lamina((u, v) => capa(1 - u, v), nu, nv, 0.009), 0.55);
    t.pega("mov_brazo_izq", "alto", [t.O.get("mov_brazo_izq").p.x, 0, t.O.get("mov_brazo_izq").p.z - 0.03], [["chaleco", caja(0.12, 0.15, 0.022, 0.008)], ["acento", caja(0.02, 0.15, 0.008, 0.002).translate(0, 0, 0.02)]], null, 0.6, 0.006);
    t.pega("mov_brazo_der", "alto", [t.O.get("mov_brazo_der").p.x, 0, t.O.get("mov_brazo_der").p.z + 0.03], [["chaleco", caja(0.12, 0.15, 0.022, 0.008)], ["acento", caja(0.02, 0.15, 0.008, 0.002).translate(0, 0, 0.02)]], null, 0.6, 0.006);
    // Cresta: sigue la curva del casco de la frente a la nuca
    const c = t.O.get("mov_cabeza").p, L = []; for (let i = 0; i <= t.seg(10, 4); i++) { const x = c.x + 0.095 - (0.19 * i) / t.seg(10, 4), q = t.toca("mov_cabeza", "alto", [x, 0, 0]); if (q) L.push(q.p); }
    const k = new THREE.CatmullRomCurve3(L), ce = (z) => (u, v) => { const p = k.getPoint(u); return new THREE.Vector3(p.x - v * 0.012, p.y - 0.008 + v * (0.012 + 0.04 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.12))), z); };
    t.pon("mov_cabeza", "acento", lamina(ce(-0.008), t.seg(10, 4), 1, 0.016)); X.push(L.length);
    t.pega("mov_cabeza", "der", [c.x + 0.01, c.y + 0.1, 0], [["oscuro", aZ(giro([[0.03, -0.01], [0.03, 0.014], [0.022, 0.02], [0, 0.02]], t.seg(10, 5)))], ["oscuro", barra([0, 0.01, 0.01], [-0.03, 0.2, 0.012], 0.0055, t.seg(5, 3), 0.002)]], null, 0.2, 0.002);
    if (!t.lejos) {
      t.pega(h, "frente", [0, 1.44, 0], [["acento", caja(0.11, 0.045, 0.014, 0.004)], ["visor", caja(0.04, 0.01, 0.004, 0.001).translate(0, 0, 0.013)]], null, 0.7, 0.004);
      const f = t.O.get("mov_antebrazo_izq").p; t.pega("mov_antebrazo_izq", "izq", [f.x + 0.03, f.y - 0.12, 0], [["oscuro", caja(0.08, 0.11, 0.024, 0.006)], ["visor", caja(0.058, 0.075, 0.004, 0.001).translate(0, 0.006, 0.023)]], null, 0.7, 0.006);
      for (const [i, z] of [-0.1, -0.075, -0.05].entries()) t.pega(h, "frente", [0, 1.35, z], i === 1 ? "acento" : "chaleco", caja(0.02, 0.012, 0.006, 0.002), 0.8, 0.001);
    }
  },
};
const CUERPOS = {
  soldado_tirador: { torso: "soldado_francotirador", piernas: "soldado_francotirador", brazos: "soldado_comandante", cabeza: "humanoide_berserker", cab: [0.02, 0.0, 0] },
  soldado_granadero: { torso: "soldado_pesado", piernas: "humanoide_berserker", cabeza: "soldado_comandante", k: { torso: 0.94, piernas: 1 } },
  soldado_zapador: { torso: "humanoide_berserker", piernas: "soldado_pesado", cabeza: "soldado_pesado", brazos: "soldado_pesado", k: { torso: 0.97, piernas: 0.9, cabeza: 0.95, brazos: 0.92 }, cab: [0.01, 0.025, 0], hom: [0, 0, 0.04] },
  soldado_capitan: { torso: "soldado_comandante", piernas: "humanoide_asesino", cabeza: "humanoide_asesino", k: { piernas: 1.06 } },
};

// ---------- Escribir ----------
const tri = (g) => g.index.count / 3;
/** Funde el equipo con las mallas de su hueso, con normales suaves salvo en los cantos y el tono medio de su ranura. */
function remata(O, piezas) {
  const media = new Map(); for (const o of O.values()) for (const q of o.pr) { const a = q.g.attributes.tono.array, m = media.get(q.mat) ?? [0, 0]; for (const v of a) m[0] += v; m[1] += a.length; media.set(q.mat, m); }
  const G = new Map(); for (const { h, mat, g, tono } of piezas) { const o = O.get(h), q = (g.index ? g.toNonIndexed() : g.clone()).translate(-o.p.x, -o.p.y, -o.p.z); for (const n of Object.keys(q.attributes)) if (n !== "position") q.deleteAttribute(n); arruga(q, 38); const n = q.attributes.position.count, m = media.get(mat) ?? [0.3, 1], b = (m[0] / m[1]) * tono, T = new Float32Array(n), N = q.attributes.normal; for (let i = 0; i < n; i++) T[i] = Math.min(1, b * (1.05 + 0.3 * Math.max(0, N.getY(i)) - 0.35 * Math.max(0, -N.getY(i)))); q.setAttribute("tono", new THREE.BufferAttribute(T, 1)); (G.get(`${h}|${mat}`) ?? G.set(`${h}|${mat}`, []).get(`${h}|${mat}`)).push(q); }
  for (const [k, L] of G) { const [h, mat] = k.split("|"), o = O.get(h), g = mergeVertices(mergeGeometries(L, false), 1e-5), y = o.pr.find((q) => q.mat === mat); if (y) y.g = mergeGeometries([y.g, g], false); else o.pr.push({ mat, g }); }
}
/** Normales por vértice que solo se promedian entre caras que forman menos de `gr` grados. */
function arruga(g, gr) {
  const P = g.attributes.position, n = P.count, F = [], M = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cos = Math.cos((gr * Math.PI) / 180), N = new Float32Array(n * 3), cl = (i) => `${Math.round(P.getX(i) * 1e5)},${Math.round(P.getY(i) * 1e5)},${Math.round(P.getZ(i) * 1e5)}`;
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); const f = b.sub(a).cross(c.sub(a)).clone(); F.push(f); for (let k = 0; k < 3; k++) (M.get(cl(i + k)) ?? M.set(cl(i + k), []).get(cl(i + k))).push(f); }
  for (let i = 0; i < n; i++) { const f = F[Math.floor(i / 3)], u = f.clone().normalize(), s = new THREE.Vector3(); for (const q of M.get(cl(i))) if (q.lengthSq() > 0 && q.clone().normalize().dot(u) > cos) s.add(q); s.normalize().toArray(N, i * 3); } g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
}
/** Suelda por posición (con el tono medio): sin costuras de normales, el simplificador puede trabajar. */
function suelda(g) {
  const P = g.attributes.position.array, T = g.attributes.tono.array, M = new Map(), p = [], t = [], n = [], de = []; for (let i = 0; i < T.length; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; let q = M.get(k); if (q === undefined) { M.set(k, (q = t.length)); p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); t.push(0); n.push(0); } t[q] += T[i]; n[q]++; de.push(q); }
  const o = new THREE.BufferGeometry(), I = []; for (let i = 0; i < g.index.count; i += 3) { const a = de[g.index.array[i]], b = de[g.index.array[i + 1]], c = de[g.index.array[i + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); } o.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); o.setAttribute("tono", new THREE.Float32BufferAttribute(t.map((x, i) => x / n[i]), 1)); o.setIndex(I); return o;
}
function aligera(O, sobra) {
  const L = [...O.values()].flatMap((o) => o.pr), cuenta = () => L.reduce((n, q) => n + tri(q.g), 0); if (sobra >= cuenta()) return; for (const q of L) q.g = suelda(q.g); let queda = cuenta();
  for (let e = 0.004, v = 0; queda > sobra && v < 24; v++, e = Math.min(1, e * 1.35)) { const f = Math.max(0.6, (sobra / queda) * 0.98); for (const q of L) { if (queda <= sobra) break; const g = q.g, n = tri(g); if (n < 24) continue; const [I] = MeshoptSimplifier.simplify(new Uint32Array(g.index.array), g.attributes.position.array, 3, Math.max(8, Math.floor(n * f)) * 3, e); queda -= n - I.length / 3; g.setIndex([...I]); } }
  for (const q of L) { const g = q.g.toNonIndexed(); arruga(g, 46); q.g = mergeVertices(g, 1e-5); }
}
function escribe(f, O, mats) {
  const bin = [], views = [], accs = [], meshes = [], nodes = []; let off = 0; const mete = (buf, stride, target) => { while (off % 4) { bin.push(Buffer.alloc(1)); off++; } views.push({ buffer: 0, byteOffset: off, byteLength: buf.length, target, ...(stride ? { byteStride: stride } : {}) }); bin.push(buf); off += buf.length; return views.length - 1; };
  const orden = mats.filter((m) => [...O.values()].some((o) => o.pr.some((q) => q.mat === m.name)));
  for (const [name, o] of O) {
    let S = 0; for (const q of o.pr) for (const v of q.g.attributes.position.array) S = Math.max(S, Math.abs(v)); const primitives = [];
    for (const q of o.pr) {
      const U = new Map(), I = q.g.index.array, idx = []; for (const i of I) { if (!U.has(i)) U.set(i, U.size); idx.push(U.get(i)); } // (fuera los vértices que ya no usa nadie)
      const n = U.size, P = Buffer.alloc(n * 8), N = Buffer.alloc(n * 4), C = Buffer.alloc(n * 4), A = q.g.attributes, mn = [9e9, 9e9, 9e9], mx = [-9e9, -9e9, -9e9];
      for (const [i, k] of U) { for (let c = 0; c < 3; c++) { const v = Math.round((A.position.array[i * 3 + c] / S) * 32767); P.writeInt16LE(v, k * 8 + c * 2); mn[c] = Math.min(mn[c], v); mx[c] = Math.max(mx[c], v); N.writeInt8(Math.round(A.normal.array[i * 3 + c] * 127), k * 4 + c); C[k * 4 + c] = Math.round(A.tono.array[i] * 255); } C[k * 4 + 3] = 255; }
      const J = Buffer.alloc(idx.length * 2); idx.forEach((v, i) => J.writeUInt16LE(v, i * 2)); const at = (o) => accs.push(o) - 1;
      primitives.push({ attributes: { POSITION: at({ bufferView: mete(P, 8, 34962), componentType: 5122, normalized: true, count: n, type: "VEC3", min: mn, max: mx }), NORMAL: at({ bufferView: mete(N, 4, 34962), componentType: 5120, normalized: true, count: n, type: "VEC3" }), COLOR_0: at({ bufferView: mete(C, 4, 34962), componentType: 5121, normalized: true, count: n, type: "VEC4" }) }, indices: at({ bufferView: mete(J, 0, 34963), componentType: 5123, count: idx.length, type: "SCALAR" }), material: orden.findIndex((m) => m.name === q.mat) });
    }
    meshes.push({ name, primitives }); nodes.push({ name, mesh: meshes.length - 1, ...(o.p.lengthSq() ? { translation: o.p.toArray() } : {}), scale: [S, S, S] });
  }
  while (off % 4) { bin.push(Buffer.alloc(1)); off++; } const j = { asset: { version: "2.0", generator: "cuerpos-soldados" }, extensionsUsed: ["KHR_materials_emissive_strength", "KHR_mesh_quantization"], extensionsRequired: ["KHR_mesh_quantization"], scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: orden, accessors: accs, bufferViews: views, buffers: [{ byteLength: off }] };
  let T = Buffer.from(JSON.stringify(j)); T = Buffer.concat([T, Buffer.alloc((4 - (T.length % 4)) % 4, 32)]); const c = Buffer.alloc(12), a = Buffer.alloc(8), b = Buffer.alloc(8); c.write("glTF", 0); c.writeUInt32LE(2, 4); c.writeUInt32LE(28 + T.length + off, 8); a.writeUInt32LE(T.length, 0); a.writeUInt32LE(0x4e4f534a, 4); b.writeUInt32LE(off, 0); b.writeUInt32LE(0x004e4942, 4); fs.writeFileSync(new URL(f, DIR), Buffer.concat([c, a, T, b, ...bin]));
}
for (const [n, r] of Object.entries(CUERPOS)) for (const lejos of [false, true]) {
  const O = cuerpo(r, lejos), t = new Taller(O, lejos); EQUIPO[n](t); const eq = t.piezas.reduce((s, q) => s + (q.g.index ? q.g.index.count : q.g.attributes.position.count) / 3, 0), antes = [...O.values()].flatMap((o) => o.pr).reduce((s, q) => s + tri(q.g), 0);
  aligera(O, (lejos ? TOPE_LEJOS : TOPE) - eq); remata(O, t.piezas); let alto = 0, tot = 0; for (const o of O.values()) for (const q of o.pr) { tot += tri(q.g); const P = q.g.attributes.position; if (o === O.get("mov_cabeza")) for (let i = 0; i < P.count; i++) alto = Math.max(alto, P.getY(i) + o.p.y); }
  escribe(`${lejos ? "lejos/" : ""}${n}.glb`, O, lee(`${r.torso}.glb`).mats); console.log(n, lejos ? "lejos" : "cerca", `cuerpo ${antes} + equipo ${eq} = ${tot} triángulos`, `alto ${alto.toFixed(3)}`);
}
