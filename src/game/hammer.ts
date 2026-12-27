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
