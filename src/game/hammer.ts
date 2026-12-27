// Martillo móvil de los revólveres de acción simple: en el modelo viene dentro del cajón; aquí se separa y se cuelga de
// un pivote propio (`mov_martillo`) para poder echarlo atrás al amartillar.
import * as THREE from "three";

/** Caja del martillo (metros, espacio del modelo) y eje sobre el que gira, por cajón. */
export const MARTILLO: Record<string, { lo: [number, number, number]; hi: [number, number, number]; eje: [number, number] }> = {
  "x-p3-rev-45lc": { lo: [-0.0825, 0.0195, -0.0025], hi: [-0.0545, 0.0525, 0.0025], eje: [-0.06, 0.0235] },
  "x-p5-magnum": { lo: [-0.0905, 0.0225, -0.0055], hi: [-0.0695, 0.0465, 0.0045], eje: [-0.074, 0.026] },
};
/** Giro del martillo montado (radianes; + = hacia atrás, porque la boca mira a +X). */
export const MARTILLO_ATRAS = 0.62;

/**
 * Separa el martillo de las mallas de `cajon` y devuelve su pivote (null si ese cajón no lo tiene). Solo se lleva grupos
 * de triángulos unidos entre sí que caben ENTEROS en la caja: así no arranca paredes del cajón.
 */
export function separarMartillo(cajon: THREE.Object3D, id: string): THREE.Group | null {
  const d = MARTILLO[id]; return d ? separarPieza(cajon, d, "mov_martillo") : null;
}
/** Lo mismo con cualquier trozo: se lleva a un pivote `nombre` los grupos de triángulos que caben enteros en la caja. */
export function separarPieza(cajon: THREE.Object3D, d: { lo: [number, number, number]; hi: [number, number, number]; eje: [number, number] }, nombre: string): THREE.Group | null {
  const ya = cajon.getObjectByName(nombre); if (ya) return ya as THREE.Group;
  const piv = new THREE.Group(); piv.name = nombre; piv.position.set(d.eje[0], d.eje[1], 0);
  cajon.updateMatrixWorld(true);
  const inv = cajon.matrixWorld.clone().invert(), mallas: THREE.Mesh[] = [];
  cajon.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas.push(o as THREE.Mesh); });
  // Grupos unidos por posición, contando todas las mallas a la vez (el modelo va partido por materiales)
  const v = new THREE.Vector3(), ids = new Map<string, number>(), padre: number[] = [], fuera: boolean[] = [];
  const raiz = (i: number): number => { while (padre[i] !== i) i = padre[i] = padre[padre[i]]; return i; };
  const tris = mallas.map((m) => {
    const g = m.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, M = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), out = new Int32Array(n);
    for (let k = 0; k < n; k++) {
      v.fromBufferAttribute(p as THREE.BufferAttribute, ix ? ix.getX(k) : k).applyMatrix4(M);
      const c = `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`; let i = ids.get(c);
      if (i === undefined) { i = padre.length; ids.set(c, i); padre.push(i); fuera.push(v.x < d.lo[0] || v.x > d.hi[0] || v.y < d.lo[1] || v.y > d.hi[1] || v.z < d.lo[2] || v.z > d.hi[2]); }
      out[k] = i;
    }
    for (let k = 0; k < n; k += 3) { const a = raiz(out[k]); padre[raiz(out[k + 1])] = a; padre[raiz(out[k + 2])] = a; }
    return out;
  });
  const malo = new Set<number>(); fuera.forEach((f, i) => { if (f) malo.add(raiz(i)); });
  let hay = false;
  mallas.forEach((m, q) => {
    const g = m.geometry, ix = g.index, t = tris[q], si: number[] = [], no: number[] = [];
    for (let k = 0; k < t.length; k += 3) { const L = malo.has(raiz(t[k])) ? no : si; for (let c = 0; c < 3; c++) L.push(ix ? ix.getX(k + c) : k + c); }
    if (!si.length) return; hay = true;
    // (misma geometría con otro índice: ni copia vértices ni toca la compartida entre armas iguales)
    const con = (L: number[]) => { const r = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) r.setAttribute(n, a); r.setIndex(L); return r; };
    const h = new THREE.Mesh(con(si), m.material); h.name = m.name; h.castShadow = m.castShadow; h.receiveShadow = m.receiveShadow; Object.assign(h.userData, m.userData); h.userData.noMerge = true; // (si no, `mergeStatic` lo volvería a fundir con el cajón)
    h.matrixAutoUpdate = true; new THREE.Matrix4().makeTranslation(-d.eje[0], -d.eje[1], 0).multiply(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)).decompose(h.position, h.quaternion, h.scale);
    piv.add(h); m.geometry = con(no);
  });
  if (!hay) return null;
  cajon.add(piv); return piv;
}

/** Cuánto está echado atrás el martillo (0 en reposo, 1 montado) a lo largo del gesto de amartillar `c` 0..1. */
export function martilloEn(c: number | null): number {
  if (c === null) return 1; // en reposo, listo para disparar: montado
  // (tiempos del pulgar en vmhammer.ts: lo engancha a 155 ms y hace clic a 220 ms, de 420)
  if (c < 0.37) return 0; // recién disparado: caído
  const t = Math.min(1, (c - 0.37) / 0.154); return t * t * (3 - 2 * t);
}

type Trozo = { lo: [number, number, number]; hi: [number, number, number]; eje: [number, number]; /** Giro al montarse, si no es el de siempre. */ giro?: number };
/** Doble acción con el martillo suelto dentro del cajón: su caja y su eje. */
export const MARTILLO_DOBLE: Record<string, Trozo> = {
  "x-rev-h": { lo: [-0.0935, 0.0333, -0.0055], hi: [-0.0715, 0.0465, 0.0055], eje: [-0.0745, 0.0345], giro: 0.4 },
  "x-p4-nagant": { lo: [-0.0735, 0.02, -0.007], hi: [-0.0373, 0.0612, 0.0055], eje: [-0.047, 0.0275] },
  "x-p2-rb-454": { lo: [-0.1182, 0.0498, -0.005], hi: [-0.0751, 0.0737, 0.0045], eje: [-0.0815, 0.054] },
  "x-k-desperado": { lo: [-0.1021, 0.0188, -0.0042], hi: [-0.0698, 0.0473, 0.0041], eje: [-0.08, 0.027] },
  "x-k-judge-44": { lo: [-0.0787, 0.0145, -0.0032], hi: [-0.0586, 0.0347, 0.0033], eje: [-0.0655, 0.0185] },
  "x-k-orsini-6": { lo: [-0.0962, 0.0302, -0.0043], hi: [-0.0668, 0.054, 0.0038], eje: [-0.076, 0.037], giro: 0.36 },
};
/** Doble acción con el martillo fundido con el cajón: recta `a`→`b` por la que se corta (el martillo queda detrás), techo del corte, eje y, si el cajón asoma a los lados, medio ancho del martillo. */
export const MARTILLO_FUNDIDO: Record<string, { a: [number, number]; b: [number, number]; alto: number; eje: [number, number]; ancho?: number }> = {
  "x-t-tejon": { a: [-0.0565, 0.0635], b: [-0.0705, 0.0445], alto: 0.066, eje: [-0.065, 0.044] },
  "x-t-jabali": { a: [-0.0565, 0.0625], b: [-0.0565, 0.046], alto: 0.0675, eje: [-0.052, 0.046] },
  "x-t-vencejo": { a: [-0.0493, 0.0635], b: [-0.063, 0.048], alto: 0.0655, eje: [-0.056, 0.0465], ancho: 0.0031 },
  "x-t-alce": { a: [-0.0562, 0.065], b: [-0.0685, 0.0495], alto: 0.0665, eje: [-0.061, 0.0475], ancho: 0.0032 },
  "x-p6-mp412rex": { a: [-0.0605, 0.0545], b: [-0.0665, 0.0465], alto: 0.0565, eje: [-0.059, 0.0455], ancho: 0.0032 },
};
/** Tambor suelto dentro del cajón (modelos sin pieza de tambor): gira con cada tiro. */
export const TAMBOR_CAJON: Record<string, Trozo> = {
  "x-k-judge-44": { lo: [-0.0528, 0.0055, -0.0155], hi: [-0.0227, 0.0358, 0.0155], eje: [-0.0378, 0.02065] },
  "x-k-desperado": { lo: [-0.0655, 0.0153, -0.0201], hi: [-0.0227, 0.0561, 0.0201], eje: [-0.0441, 0.0357] },
};
const OSCURO = new THREE.MeshStandardMaterial({ color: 0x08090a, metalness: 0.2, roughness: 0.9 });
/**
 * Corta el martillo fundido por su recta (los triángulos que la cruzan se parten) y lo cuelga de `mov_martillo`. El corte se
 * tapa por los dos lados: chapa del propio martillo y ranura oscura en el cajón.
 */
export function cortarMartillo(cajon: THREE.Object3D, d: { a: [number, number]; b: [number, number]; alto: number; eje: [number, number]; ancho?: number }): THREE.Group | null {
  const ya = cajon.getObjectByName("mov_martillo"); if (ya) return ya as THREE.Group;
  cajon.updateMatrixWorld(true); const inv = cajon.matrixWorld.clone().invert(), mallas: THREE.Mesh[] = []; cajon.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas.push(o as THREE.Mesh); });
  const L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), ux = (d.b[0] - d.a[0]) / L, uy = (d.b[1] - d.a[1]) / L; // (de arriba abajo; detrás = a la derecha de esa marcha)
  // Dentro = detrás de la recta, por debajo del techo y por encima de la punta de abajo de la recta
  const lados = [(p: THREE.Vector3) => (p.x - d.a[0]) * uy - (p.y - d.a[1]) * ux, (p: THREE.Vector3) => d.alto - p.y, (p: THREE.Vector3) => p.y - d.b[1]];
  const piv = new THREE.Group(); piv.name = "mov_martillo"; piv.position.set(d.eje[0], d.eje[1], 0); const caja = new THREE.Box3(), corte = new THREE.Box3(); let mat: THREE.Material | null = null, tono: THREE.BufferAttribute | null = null, vt = 0;
  for (const m of mallas) {
    const g = m.geometry, I = g.index, n = I ? I.count : g.attributes.position.count, M = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), nombres = Object.keys(g.attributes), A = nombres.map((k) => g.attributes[k] as THREE.BufferAttribute), ip = nombres.indexOf("position");
    type V = { d: number[][]; p: THREE.Vector3 }; const si: V[] = [], no: V[] = [], quedan: number[] = [];
    const lee = (i: number): V => ({ d: A.map((a) => Array.from({ length: a.itemSize }, (_, c) => a.getComponent(i, c))), p: new THREE.Vector3().fromBufferAttribute(A[ip], i).applyMatrix4(M) });
    const abanico = (P: V[], o: V[]) => { for (let k = 2; k < P.length; k++) o.push(P[0], P[k - 1], P[k]); };
    for (let k = 0; k < n; k += 3) {
      const ii = [0, 1, 2].map((c) => (I ? I.getX(k + c) : k + c)); let P = ii.map(lee); if (lados.some((f) => P.every((v) => f(v.p) <= 0))) { quedan.push(...ii); continue; }
      const fuera: V[][] = []; let j = 0;
      for (const f of lados) {
        const s = P.map((v) => f(v.p)); j++; if (s.every((x) => x > 0)) continue; const den: V[] = [], fue: V[] = [];
        for (let q = 0; q < P.length; q++) { const r = (q + 1) % P.length; (s[q] > 0 ? den : fue).push(P[q]); if (s[q] > 0 !== s[r] > 0) { const t = s[q] / (s[q] - s[r]), c: V = { d: P[q].d.map((x, e) => x.map((y, w) => y + (P[r].d[e][w] - y) * t)), p: P[q].p.clone().lerp(P[r].p, t) }; den.push(c); fue.push(c); if (j === 1 && lados.every((l, y) => !y || l(c.p) > 0) && Math.abs(c.p.z) < (d.ancho ?? 1)) corte.expandByPoint(c.p); } }
        if (fue.length > 2) fuera.push(fue); P = den; if (P.length < 3) break;
      }
      if (P.length < 3) { quedan.push(...ii); continue; }
      abanico(P, si); for (const q of fuera) abanico(q, no); for (const v of P) caja.expandByPoint(v.p);
    }
    if (!si.length) continue;
    const con = (L2: V[], base: boolean) => { const r = new THREE.BufferGeometry(), n0 = base ? A[ip].count : 0; A.forEach((a, e) => { const F = new Float32Array((n0 + L2.length) * a.itemSize); if (base) for (let i = 0; i < n0; i++) for (let c = 0; c < a.itemSize; c++) F[i * a.itemSize + c] = a.getComponent(i, c); L2.forEach((v, i) => F.set(v.d[e], (n0 + i) * a.itemSize)); r.setAttribute(nombres[e], new THREE.BufferAttribute(F, a.itemSize)); }); r.setIndex(base ? [...quedan, ...L2.map((_, i) => n0 + i)] : L2.map((_, i) => i)); return r; };
    const gs = con(si, false), h = new THREE.Mesh(gs, m.material); h.name = m.name; h.castShadow = m.castShadow; h.receiveShadow = m.receiveShadow; Object.assign(h.userData, m.userData); h.userData.noMerge = true;
    new THREE.Matrix4().makeTranslation(-d.eje[0], -d.eje[1], 0).multiply(M).decompose(h.position, h.quaternion, h.scale); piv.add(h); m.geometry = con(no, true);
    if (si.length > vt) { vt = si.length; mat = ([] as THREE.Material[]).concat(m.material)[0]; tono = (gs.attributes.color as THREE.BufferAttribute) ?? null; }
  }
  if (!mat || corte.isEmpty()) return null;
  // Tapas del corte: a lo largo de la recta, tan anchas como el martillo donde se corta
  const ang = Math.atan2(uy, ux), z = d.ancho ? 0 : (corte.min.z + corte.max.z) / 2, an = d.ancho ? d.ancho * 2 : Math.max(0.001, corte.max.z - corte.min.z) * 0.96, alto = Math.max(0.002, corte.max.y - corte.min.y), largo = d.ancho ? L * 0.94 : Math.abs(uy) > 0.2 ? alto / Math.abs(uy) : alto, cy = d.ancho ? (d.a[1] + d.b[1]) / 2 - L * 0.02 : (corte.min.y + corte.max.y) / 2, cx = d.ancho ? (d.a[0] + d.b[0]) / 2 : (corte.min.x + corte.max.x) / 2;
  const placa = (m: THREE.Material, dentro: number, o: THREE.Object3D, dx: number, dy: number) => { const g = new THREE.BoxGeometry(largo * 0.98, 0.0012, an); if (tono) { const N = g.attributes.position.count, C = new Float32Array(N * tono.itemSize); for (let i = 0; i < N; i++) for (let c = 0; c < tono.itemSize; c++) C[i * tono.itemSize + c] = tono.getComponent(0, c); g.setAttribute("color", new THREE.BufferAttribute(C, tono.itemSize)); } const q = new THREE.Mesh(g, m); q.rotation.z = ang; q.position.set(cx + uy * dentro - dx, cy - ux * dentro - dy, z); q.userData.noMerge = true; q.name = "tapa_martillo"; o.add(q); };
  placa(mat, 0.0007, piv, d.eje[0], d.eje[1]); placa(OSCURO, -0.0009, cajon, 0, 0); cajon.add(piv); return piv;
}
