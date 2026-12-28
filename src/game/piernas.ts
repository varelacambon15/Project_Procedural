// Pierna de la patada voladora (28/12): bota táctica, pantalón y espinillera modelados por código, con la paleta grafito
// de los brazos. De pie: tobillo en el origen, +Y hacia la rodilla, −Z hacia la puntera; `piernaPatada` la devuelve ya
// tumbada (la espinilla hacia +Z, la suela por delante) con el pivote `mov_tobillo`.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Mat = "cuero" | "puntera" | "tela" | "duro" | "duro2" | "suela" | "cordon" | "metal" | "cincha" | "naranja" | "costura";
const COLOR: Record<Mat, [number, number, number]> = {
  cuero: [0x3a332c, 0.62, 0], puntera: [0x26221e, 0.5, 0], tela: [0x3b3c3e, 0.95, 0], duro: [0x1d1f22, 0.42, 0.15], duro2: [0x33373b, 0.5, 0.2], suela: [0x151515, 0.9, 0],
  cordon: [0x6d6557, 0.9, 0], metal: [0x8b8a85, 0.35, 0.9], cincha: [0x24262a, 0.9, 0], naranja: [0xc2601e, 0.6, 0], costura: [0x80735f, 0.9, 0],
};
/** Relieve fino repetible: trama de la tela o grano del cuero (64×64, sin ficheros). */
function relieve(tela: boolean): THREE.DataTexture {
  const n = 64, d = new Uint8Array(n * n * 4), h = (x: number, y: number) => { const v = Math.sin((x % 16) * 127.1 + (y % 16) * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v: number;
    if (tela) v = 0.5 + 0.3 * Math.sin(((x + y) / 8) * Math.PI * 2) + 0.2 * (((x >> 1) + (y >> 1)) % 2 ? 1 : -1);
    else { const fx = x / 4, fy = y / 4, ix = Math.floor(fx), iy = Math.floor(fy); let m = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = (ix + i + 16) % 16, b = (iy + j + 16) % 16; m = Math.min(m, Math.hypot(ix + i + h(a, b) - fx, iy + j + h(b + 5, a) - fy)); } v = 1 - Math.min(1, m); }
    const k = (y * n + x) * 4; d[k] = d[k + 1] = d[k + 2] = Math.max(0, Math.min(255, v * 255)); d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Interpola una tabla [t, …valores] con curva continua. */
function tabla(T: readonly (readonly number[])[], t: number, c: number): number {
  let i = 1; while (i < T.length - 1 && t > T[i][0]) i++;
  const a = T[i - 1], b = T[i], p = T[Math.max(0, i - 2)], q = T[Math.min(T.length - 1, i + 1)], h = b[0] - a[0], u = Math.min(1, Math.max(0, (t - a[0]) / h)), ma = ((b[c] - p[c]) / Math.max(1e-6, b[0] - p[0])) * h, mb = ((q[c] - a[c]) / Math.max(1e-6, q[0] - a[0])) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * ma + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * mb;
}
/** Superficie por anillos (todos con los mismos puntos). `cierra`: anillos cerrados; `uv`: metros por repetición del relieve. */
function piel(R: THREE.Vector3[][], cierra = true, uv = 0.02): THREE.BufferGeometry {
  const n = R[0].length, m = cierra ? n + 1 : n, p: number[] = [], t: number[] = [], ix: number[] = []; let largo = 0;
  R.forEach((r, j) => { if (j) largo += r[0].distanceTo(R[j - 1][0]); let s = 0; for (let i = 0; i < m; i++) { const v = r[i % n]; if (i) s += v.distanceTo(r[(i - 1) % n]); p.push(v.x, v.y, v.z); t.push(s / uv, largo / uv); } });
  for (let j = 1; j < R.length; j++) for (let i = 1; i < m; i++) { const a = (j - 1) * m + i - 1, b = a + 1, c = a + m, d = c + 1; ix.push(a, c, b, b, c, d); }
  // Las caras miran hacia fuera sea cual sea el sentido de los anillos (signo del volumen que encierran)
  if (cierra) { let vol = 0; for (let k = 0; k < ix.length; k += 3) { const [a, b, c] = [ix[k] * 3, ix[k + 1] * 3, ix[k + 2] * 3], o = R[0][0]; vol += (p[a] - o.x) * ((p[b + 1] - o.y) * (p[c + 2] - o.z) - (p[b + 2] - o.z) * (p[c + 1] - o.y)) + (p[a + 1] - o.y) * ((p[b + 2] - o.z) * (p[c] - o.x) - (p[b] - o.x) * (p[c + 2] - o.z)) + (p[a + 2] - o.z) * ((p[b] - o.x) * (p[c + 1] - o.y) - (p[b + 1] - o.y) * (p[c] - o.x)); } if (vol < 0) for (let k = 0; k < ix.length; k += 3) [ix[k + 1], ix[k + 2]] = [ix[k + 2], ix[k + 1]]; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals();
  if (cierra) { const N = g.attributes.normal; for (let j = 0; j < R.length; j++) { const a = j * m, b = a + n, v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
  return g;
}
const tubo = (pts: THREE.Vector3[], r: number, seg = 24, lados = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, lados, false);
const caja = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));

/** Pie: [z, medio ancho, alto del empeine]. */
const PIE = [[-0.212, 0.006, -0.066], [-0.207, 0.022, -0.056], [-0.195, 0.035, -0.045], [-0.172, 0.045, -0.036], [-0.14, 0.05, -0.03], [-0.105, 0.05, -0.016], [-0.07, 0.045, 0.006], [-0.035, 0.041, 0.034], [0, 0.04, 0.05], [0.03, 0.039, 0.05], [0.055, 0.034, 0.03], [0.07, 0.024, 0.005], [0.077, 0.008, -0.02]] as const;
const SUELO = -0.08;
/** Caña: [y, centro z, radio x, radio z]. */
const CANA = [[-0.02, 0.02, 0.0395, 0.053], [0.03, 0.02, 0.039, 0.05], [0.07, 0.022, 0.041, 0.049], [0.12, 0.024, 0.046, 0.053], [0.16, 0.024, 0.049, 0.056], [0.185, 0.024, 0.051, 0.058]] as const;
/** Pantalón: [y, centro z, radio]. Remetido en la bota, embolsado encima y ancho hasta la rodilla. */
const PANTALON = [[0.165, 0.024, 0.05], [0.18, 0.024, 0.061], [0.205, 0.024, 0.069], [0.24, 0.026, 0.067], [0.3, 0.03, 0.069], [0.36, 0.028, 0.071], [0.42, 0.02, 0.074], [0.48, 0.02, 0.079], [0.56, 0.03, 0.085]] as const;
const anilloPie = (z: number, mas = 0, n = 32) => { const w = tabla(PIE, z, 1) + mas, top = tabla(PIE, z, 2) + mas, cy = SUELO + (top - SUELO) * 0.36; return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = s < 0 ? 0.45 : 0.86; return V(w * Math.sign(c) * Math.abs(c) ** e, cy + (s < 0 ? cy - SUELO : top - cy) * Math.sign(s) * Math.abs(s) ** e, z); }); };
/** Punto de la pierna a la altura `y`, ángulo `a` desde el frente (−Z) y `mas` metros por fuera del pantalón, con sus arrugas. */
function pantalon(y: number, a: number, mas = 0): THREE.Vector3 {
  const r0 = tabla(PANTALON, y, 2), tob = Math.exp(-(((y - 0.215) / 0.04) ** 2)), rod = Math.exp(-(((y - 0.43) / 0.05) ** 2)), arr = mas ? 0 : (0.0034 * tob * Math.sin(y * 260 + 1.6 * Math.sin(a * 2 + 0.6) + 0.8 * Math.sin(a * 3)) + 0.003 * rod * Math.sin(y * 170 + 1.9 * Math.sin(a + 1)) + 0.0018 * Math.sin(a * 5 + y * 38) + 0.0014 * Math.sin(y * 95 + a * 2)), r = r0 + mas + arr;
  return V(Math.sin(a) * r, y, tabla(PANTALON, y, 1) - Math.cos(a) * r * 1.04);
}
/** Eje del cordaje: del empeine a la boca de la caña, `x` a lo ancho y `sube` metros por encima del cuero. */
const EJE = [[0, -0.1, -0.0145], [0.16, -0.078, 0.0], [0.34, -0.052, 0.0235], [0.5, -0.0325, 0.053], [0.66, -0.0285, 0.085], [0.83, -0.0305, 0.13], [1, -0.0345, 0.178]] as const;
function cordaje(t: number, x: number, sube: number): THREE.Vector3 {
  const p = V(0, tabla(EJE, t, 2), tabla(EJE, t, 1)), q = V(0, tabla(EJE, Math.min(1, t + 0.02), 2), tabla(EJE, Math.min(1, t + 0.02), 1)), o = V(0, tabla(EJE, Math.max(0, t - 0.02), 2), tabla(EJE, Math.max(0, t - 0.02), 1)), d = q.sub(o).normalize(), n = V(0, d.z, -d.y);
  return p.addScaledVector(n, sube - x * x * 11).setX(x);
}
/** Placa curva sobre el pantalón: `forma(v)` da el medio ángulo en cada altura (v de 0 a 1). */
function placa(y0: number, y1: number, forma: (v: number) => number, fuera: number, grueso: number, relieveF: (v: number, u: number) => number, filas = 14, cols = 16): THREE.BufferGeometry {
  const R: THREE.Vector3[][] = [], aro = (v: number, gr: number) => { const y = y0 + (y1 - y0) * v, A = forma(v), o: THREE.Vector3[] = []; for (let i = 0; i <= cols; i++) { const u = (i / cols) * 2 - 1, b = Math.min(1, (1 - Math.abs(u)) * 7); o.push(pantalon(y, u * A, fuera + gr * (0.45 + 0.55 * b) + relieveF(v, u) * b)); } for (let i = cols; i >= 0; i--) o.push(pantalon(y, ((i / cols) * 2 - 1) * A, fuera)); return o; };
  R.push(aro(0, 0.0001)); for (let j = 0; j <= filas; j++) { const v = j / filas; R.push(aro(v, grueso * Math.min(1, 0.5 + Math.min(v, 1 - v) * 9))); } R.push(aro(1, 0.0001)); return piel(R, true, 0.05);
}

function construye(): { pie: [Mat, THREE.BufferGeometry][]; cana: [Mat, THREE.BufferGeometry][] } {
  const pie: [Mat, THREE.BufferGeometry][] = [], cana: [Mat, THREE.BufferGeometry][] = [], serie = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  // ----- Pie -----
  pie.push(["cuero", piel(serie(-0.212, 0.077, 44).map((z) => anilloPie(z)))]);
  const cap = serie(-0.2125, -0.142, 14).map((z) => anilloPie(z, 0.0028)); cap.push(anilloPie(-0.1405, 0.0002)); pie.push(["puntera", piel(cap)]);
  const tal = serie(0.022, 0.0775, 12).map((z) => anilloPie(z, 0.0026)); tal.unshift(anilloPie(0.0205, 0.0002)); pie.push(["puntera", piel(tal)]);
  const borde = (z: number, mas: number, de = 1, a = 15) => anilloPie(z, mas).slice(de, a + 1);
  for (const z of [-0.145, -0.149]) pie.push(["costura", tubo(borde(z, 0.0034), 0.0006, 24, 3)]); for (const z of [0.0245, 0.0285]) pie.push(["costura", tubo(borde(z, 0.0031, 0, 6), 0.0006, 10, 3)], ["costura", tubo(borde(z, 0.0031, 10, 16), 0.0006, 10, 3)]);
  // Refuerzo lateral: del suelo al cordaje, en diagonal
  for (const s of [1, -1]) { const F: THREE.Vector3[][] = serie(0, 1, 8).map((v) => serie(0, 1, 4).map((u) => { const z = -0.088 + 0.05 * v + (u - 0.5) * 0.03, A = anilloPie(z, 0.0022, 64), k = 3 + v * 10, i = Math.floor(k), P = A[i].clone().lerp(A[i + 1], k - i); return P.setX(P.x * s); })); const g = piel(s > 0 ? F.map((r) => [...r].reverse()) : F, false); pie.push(["puntera", g]); }
  // Suela: entresuela, piso con tacón y tacos que asoman por el canto
  const planta = (mas: number) => { const L: THREE.Vector2[] = [], Z = serie(-0.211, 0.076, 40); for (const z of Z) L.push(new THREE.Vector2(tabla(PIE, z, 1) + mas, -z)); for (const z of [...Z].reverse()) L.push(new THREE.Vector2(-tabla(PIE, z, 1) - mas, -z)); return new THREE.Shape(L); };
  const losa = (mas: number, y: number, h: number) => new THREE.ExtrudeGeometry(planta(mas), { depth: h, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, y, 0);
  pie.push(["duro2", losa(0.0035, -0.087, 0.006)], ["suela", losa(0.0045, -0.1, 0.011)]);
  for (let i = 0; i < 13; i++) { const z = -0.195 + i * 0.0215; if (z > -0.03 && z < 0.005) continue; const w = tabla(PIE, z, 1); for (const s of [1, -1]) pie.push(["suela", caja(0.024, 0.014, 0.0135, s * (w - 0.004), -0.104, z, 0, s * 0.25, 0)], ["suela", caja(0.022, 0.009, 0.008, s * w * 0.36, -0.105, z + 0.006, 0, -s * 0.6, 0)]); }
  // ----- Caña -----
  const C = serie(-0.02, 0.185, 34).map((y) => { const ac = Math.max(0, (y - 0.125) / 0.06), bul = ac > 0 ? 0.0032 * Math.abs(Math.sin(ac * Math.PI * 3)) : 0; return serie(0, 1, 35).slice(0, 36).map((k) => { const a = k * Math.PI * 2 * (35 / 36), del = Math.max(0, Math.cos(a)) ** 3; return V(Math.sin(a) * (tabla(CANA, y, 2) + bul * (1 - del)), y, tabla(CANA, y, 1) - Math.cos(a) * (tabla(CANA, y, 3) + bul * (1 - del))); }); });
  C.push(C[C.length - 1].map((p) => p.clone().setY(0.188).sub(V(0, 0, 0.024)).multiply(V(0.93, 1, 0.93)).add(V(0, 0, 0.024)))); cana.push(["cuero", piel(C.map((r) => [...r].reverse()))]);
  // Lengüeta y solapas de los ojetes
  const cinta = (x0: number, x1: number, sube: number, gr: number, t0: number, t1: number, n = 26) => piel(serie(t0, t1, n).map((t) => { const e = 5, a = serie(x0, x1, e).map((x, i) => cordaje(t, x, sube + (i === 0 || i === e ? gr * 0.45 : gr))), b = serie(x1, x0, e).map((x) => cordaje(t, x, sube - 0.002)); return [...a, ...b]; }), true);
  const parte = (m: Mat, f: (a: number, b: number) => THREE.BufferGeometry) => { pie.push([m, f(0, 0.4)]); cana.push([m, f(0.37, 1)]); };
  parte("puntera", (a, b) => cinta(-0.017, 0.017, 0.0005, b < 1 ? 0.002 : 0.0035, a, b)); for (const s of [1, -1]) { parte("cuero", (a, b) => cinta(s * 0.0165, s * 0.033, 0.001, 0.0034, a, b)); for (const x of [0.0185, 0.031]) parte("costura", (a, b) => tubo(serie(a, b, 12).map((t) => cordaje(t, s * x, 0.0046)), 0.0006, 18, 3)); }
  // Ojetes y cordones cruzados, con lazada
  const N = 8, ts = (i: number) => 0.05 + (i / (N - 1)) * 0.87;
  for (let i = 0; i < N; i++) {
    const L = ts(i) < 0.4 ? pie : cana;
    for (const s of [1, -1]) { const p = cordaje(ts(i), s * 0.0245, 0.0049), n = cordaje(ts(i), s * 0.0245, 0.02).sub(p).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n); L.push(["metal", i < 5 ? new THREE.TorusGeometry(0.0034, 0.0012, 6, 14).applyQuaternion(q).translate(p.x, p.y, p.z) : new THREE.CylinderGeometry(0.0026, 0.0036, 0.007, 10).rotateX(Math.PI / 2).applyQuaternion(q).translate(p.x + n.x * 0.003, p.y + n.y * 0.003, p.z + n.z * 0.003)]); }
    for (const l of [-0.0013, 0.0013]) L.push(["cordon", tubo([cordaje(ts(i) + l * 1.6, -0.0245, 0.005), cordaje(ts(i) + l * 2, -0.012, 0.0076), cordaje(ts(i) + l * 2, 0.012, 0.0076), cordaje(ts(i) + l * 1.6, 0.0245, 0.005)], 0.0013, 7, 4)]);
    if (i < N - 1) for (const s of [1, -1]) L.push(["cordon", tubo([cordaje(ts(i), s * 0.0245, 0.0052), cordaje(ts(i) + 0.04, s * 0.011, 0.0086 + (s > 0 ? 0.0012 : 0)), cordaje((ts(i) + ts(i + 1)) / 2, 0, 0.0092 + (s > 0 ? 0.0018 : 0)), cordaje(ts(i + 1) - 0.04, -s * 0.011, 0.0086), cordaje(ts(i + 1), -s * 0.0245, 0.0052)], 0.0016, 12, 5)]);
  }
  const nudo = cordaje(0.95, 0, 0.0105); cana.push(["cordon", new THREE.SphereGeometry(0.0046, 10, 8).scale(1.3, 0.9, 0.8).translate(nudo.x, nudo.y, nudo.z)]);
  for (const s of [1, -1]) cana.push(["cordon", tubo([nudo, nudo.clone().add(V(s * 0.012, 0.006, -0.006)), nudo.clone().add(V(s * 0.026, -0.004, -0.003)), nudo.clone().add(V(s * 0.019, -0.013, -0.004)), nudo], 0.0014, 22, 5)], ["cordon", tubo([nudo, nudo.clone().add(V(s * 0.006, -0.01, -0.005)), nudo.clone().add(V(s * 0.013, -0.027, -0.001))], 0.0014, 12, 5)]);
  // Tirador del talón
  cana.push(["cincha", tubo([V(-0.006, 0.15, 0.082), V(-0.007, 0.185, 0.089), V(0.007, 0.185, 0.089), V(0.006, 0.15, 0.082)], 0.0022, 16, 5)]);
  // ----- Pantalón, con costura lateral -----
  cana.push(["tela", piel(serie(0.165, 0.56, 64).map((y) => Array.from({ length: 36 }, (_, i) => pantalon(y, -(i / 36) * Math.PI * 2))), true, 0.012)]);
  for (const s of [1, -1]) for (const l of [-0.03, 0.03]) cana.push(["costura", tubo(serie(0.2, 0.55, 40).map((y) => { const p = pantalon(y, s * 1.6 + l); return p.multiply(V(1.008, 1, 1)); }), 0.0006, 44, 3)]);
  // ----- Espinillera: concha, placa superior, nervios, tornillos y cinchas con hebilla -----
  const f1 = (v: number) => 0.62 + 0.5 * Math.sin(Math.min(1, v * 1.15 + 0.12) * Math.PI * 0.5) - 0.1 * v ** 6, cresta = (_: number, u: number) => 0.0065 * Math.max(0, 1 - Math.abs(u) * 1.7);
  cana.push(["duro", placa(0.222, 0.385, f1, 0.004, 0.0065, cresta, 18, 20)], ["duro2", placa(0.25, 0.362, (v) => 0.36 + 0.2 * v, 0.0105, 0.0034, cresta, 12, 14)]);
  for (const v of [0.268, 0.28, 0.292]) cana.push(["duro", tubo(serie(-0.3, 0.3, 8).map((a) => pantalon(v + 0.012 * Math.abs(a), a, 0.0148 + 0.0065 * Math.max(0, 1 - Math.abs(a) * 3.2))), 0.0011, 20, 5)]);
  cana.push(["naranja", placa(0.332, 0.35, () => 0.2, 0.0185, 0.002, cresta, 3, 8)]);
  for (const [y, a] of [[0.24, 0.52], [0.24, -0.52], [0.372, 0.74], [0.372, -0.74]]) { const p = pantalon(y, a, 0.0125); cana.push(["metal", new THREE.CylinderGeometry(0.0036, 0.0036, 0.003, 6).rotateX(Math.PI / 2).rotateY(-a).translate(p.x, p.y, p.z)]); }
  for (const y of [0.247, 0.356]) { const w = 0.0095; cana.push(["cincha", piel([[-w, 0.001], [-w, 0.0042], [0, 0.0048], [w, 0.0042], [w, 0.001]].map(([dy, o]) => Array.from({ length: 40 }, (_, i) => pantalon(y + dy, -(i / 40) * Math.PI * 2, o))), true, 0.01)]);
    for (const s of [1, -1]) { const p = pantalon(y, s * 1.45, 0.007); cana.push(["duro2", caja(0.007, 0.026, 0.02, p.x, p.y, p.z)], ["metal", caja(0.0085, 0.004, 0.022, p.x + s * 0.0005, p.y, p.z)]); } }
  // ----- Rodillera -----
  const f2 = (v: number) => 0.45 + 0.5 * Math.sin(Math.PI * (0.12 + 0.76 * v)), copa = (v: number, u: number) => 0.016 * Math.sin(Math.PI * v) * Math.max(0, 1 - u * u);
  cana.push(["duro", placa(0.395, 0.505, f2, 0.005, 0.007, copa, 16, 18)], ["duro2", placa(0.42, 0.482, (v) => 0.34 + 0.16 * Math.sin(Math.PI * v), 0.0125, 0.003, (v, u) => 0.0165 * Math.sin(Math.PI * (0.227 + 0.564 * v)) * Math.max(0, 1 - u * u * 0.25), 10, 12)]);
  return { pie, cana };
}

let hecho: { pie: THREE.Mesh[]; cana: THREE.Mesh[] } | null = null;
function mallas() {
  if (hecho) return hecho; const cuero = relieve(false), tela = relieve(true), M = new Map<Mat, THREE.MeshStandardMaterial>(), mat = (m: Mat) => { let x = M.get(m); if (!x) { const [c, r, k] = COLOR[m], b = m === "tela" || m === "cincha" ? tela : m === "cuero" || m === "puntera" ? cuero : null; x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: k, ...(b ? { bumpMap: b, bumpScale: m === "tela" ? 0.6 : 0.8 } : {}) }); x.name = `pierna_${m}`; M.set(m, x); } return x; };
  const junta = (L: [Mat, THREE.BufferGeometry][]) => [...new Set(L.map((x) => x[0]))].map((m) => { const g = mergeGeometries(L.filter((x) => x[0] === m).map((x) => (x[1].index ? x[1].toNonIndexed() : x[1])))!, o = new THREE.Mesh(g, mat(m)); o.name = `pierna_${m}`; o.renderOrder = 9; o.frustumCulled = false; return o; });
  const { pie, cana } = construye(); hecho = { pie: junta(pie), cana: junta(cana) }; return hecho;
}
/** Pierna tumbada (espinilla hacia +Z, puntera hacia +Y), con el pie en `mov_tobillo`. La geometría se comparte. */
export function piernaPatada(): THREE.Group {
  const H = mallas(), g = new THREE.Group(), dePie = new THREE.Group(), tob = new THREE.Group(); tob.name = "mov_tobillo"; dePie.rotation.x = Math.PI / 2; for (const m of H.pie) tob.add(m.clone()); for (const m of H.cana) dePie.add(m.clone()); dePie.add(tob); g.add(dePie); return g;
}
