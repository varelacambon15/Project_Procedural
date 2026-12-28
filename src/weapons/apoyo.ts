/**
 * Apoyo de accesorios: nada queda en el aire. Las piezas colgadas (bípode, empuñadura delantera, linterna…) y las
 * carrilleras se colocaban a una altura calculada sobre la silueta de la pieza, y si la malla real no llegaba ahí
 * (guardamanos fino, cañón a la vista) flotaban varios centímetros. Aquí se mide contra la malla.
 */
import * as THREE from "three";

/** Altura de la cara más alta (`top`) o más baja de unas mallas en cada columna (x, z); NaN donde no hay nada. */
function heights(objs: THREE.Object3D[], xs: number[], zs: number[], top: boolean, ceil?: number[], lateral = false): Float64Array {
  const nz = zs.length, out = new Float64Array(xs.length * nz).fill(NaN), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  if (!xs.length) return out;
  const x0 = xs[0], x1 = xs[xs.length - 1], z0 = zs[0], z1 = zs[nz - 1], dx = xs.length > 1 ? (x1 - x0) / (xs.length - 1) : 1;
  for (const o of objs) o.traverse((q) => {
    const m = q as THREE.Mesh, p = m.isMesh ? m.geometry.attributes.position : null; if (!p || !m.visible) return;
    const ix = m.geometry.index, n = ix ? ix.count : p.count, M = m.matrixWorld;
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(p as THREE.BufferAttribute, ix ? ix.getX(i) : i).applyMatrix4(M); b.fromBufferAttribute(p as THREE.BufferAttribute, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(M); c.fromBufferAttribute(p as THREE.BufferAttribute, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(M);
      if (lateral) { a.set(a.x,a.z,a.y); b.set(b.x,b.z,b.y); c.set(c.x,c.z,c.y); }
      const lo = Math.min(a.x, b.x, c.x), hi = Math.max(a.x, b.x, c.x); if (hi < x0 || lo > x1 || Math.max(a.z, b.z, c.z) < z0 || Math.min(a.z, b.z, c.z) > z1) continue;
      const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(d) < 1e-12) continue;
      for (let k = Math.max(0, Math.ceil((lo - x0) / dx)); k < xs.length && xs[k] <= hi; k++) for (let j = 0; j < nz; j++) {
        const u = ((b.z - c.z) * (xs[k] - c.x) + (c.x - b.x) * (zs[j] - c.z)) / d, v = ((c.z - a.z) * (xs[k] - c.x) + (a.x - c.x) * (zs[j] - c.z)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const y = u * a.y + v * b.y + (1 - u - v) * c.y, at = k * nz + j; if (ceil && !(y <= ceil[at])) continue;
        if (Number.isNaN(out[at]) || (top ? y > out[at] : y < out[at])) out[at] = y;
      }
    }
  });
  return out;
}
const grid = (lo: number, hi: number, step: number) => { const n = Math.max(1, Math.round((hi - lo) / step)); return Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n); };
const ZS = [-0.008, -0.004, 0, 0.004, 0.008];

/**
 * Hueco vertical (m) entre una pieza y lo que la sujeta: `hang` = colgada por debajo; si no, puesta encima. 0 = se tocan;
 * null = no hay arma en su vertical.
 */
export function gapOf(part: THREE.Object3D, solids: THREE.Object3D[], hang: boolean): number | null {
  const b = new THREE.Box3().setFromObject(part); if (b.isEmpty()) return null;
  const cz = (b.min.z + b.max.z) / 2, xs = grid(b.min.x + 1e-4, b.max.x - 1e-4, 0.003), zs = ZS.map((z) => cz + z);
  const own = heights([part], xs, zs, hang), sol = heights(solids, xs, zs, !hang); let gap = Infinity;
  for (let i = 0; i < own.length; i++) { const g = hang ? sol[i] - own[i] : own[i] - sol[i]; if (g < gap) gap = g; }
  return gap === Infinity ? null : Math.max(0, gap);
}

/** Mueve la pieza en vertical hasta que toque (con 1 mm de encaje). Devuelve lo que se ha movido. */
export function seat(part: THREE.Object3D, solids: THREE.Object3D[], hang: boolean, max = 0.09): number {
  const g = gapOf(part, solids, hang); if (g === null || g < 0.0015 || g > max) return 0;
  const dy = (hang ? 1 : -1) * (g + 0.001); part.position.y += dy; part.updateMatrixWorld(true); return dy;
}

/**
 * Postes para las miras que quedan en el aire (la línea de mira no se toca: se baja un pie desde la mira hasta el arma).
 * `under` = otras miras y sus alzadores, que solo cuentan como apoyo si están debajo.
 */
export function posts(part: THREE.Object3D, solids: THREE.Object3D[], under: THREE.Object3D[], max = 0.09): THREE.Mesh[] {
  const b = new THREE.Box3().setFromObject(part), out: THREE.Mesh[] = []; if (b.isEmpty()) return out;
  let mat: THREE.Material | undefined; // (el mismo acabado que la mira, nunca su cristal ni su punto)
  part.traverse((o) => { const q = o as THREE.Mesh; if (mat || !q.isMesh) return; const t = ([] as THREE.Material[]).concat(q.material)[0]; if (!t.transparent && !/glass|lens|cristal|dot|reticle|inserto/i.test(t.name + q.name)) mat = t; });
  if (!mat) return out;
  const xs = grid(b.min.x + 1e-4, b.max.x - 1e-4, 0.002), nz = ZS.length, own = heights([part], xs, ZS, false), sol = heights(solids, xs, ZS, true);
  const oth = under.length ? heights(under, xs, ZS, true, Array.from(own, (y) => y + 0.002)) : null;
  const has = (k: number) => { for (let j = 0; j < nz; j++) if (!Number.isNaN(own[k * nz + j])) return true; return false; };
  for (let i = 0; i < xs.length; i++) {
    if (!has(i)) continue;
    let e = i, gap = Infinity, best = -1; while (e + 1 < xs.length && has(e + 1)) e++;
    for (let k = i; k <= e; k++) for (let j = 0; j < nz; j++) { const at = k * nz + j, s = Math.max(Number.isNaN(sol[at]) ? -Infinity : sol[at], !oth || Number.isNaN(oth[at]) ? -Infinity : oth[at]), g = own[at] - s; if (g < gap) { gap = g; best = at; } }
    if (best >= 0 && gap > 0.0015 && gap < max) {
      const w = Math.min(0.014, Math.max(0.004, xs[e] - xs[i])), x = THREE.MathUtils.clamp(xs[Math.floor(best / nz)], xs[i] + w / 2, Math.max(xs[i] + w / 2, xs[e] - w / 2));
      const geo = new THREE.BoxGeometry(w, gap + 0.004, 0.009); geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
      const m = new THREE.Mesh(geo, mat); m.name = "poste"; m.castShadow = true; m.userData.gap = gap;
      m.position.set(x, own[best] - gap / 2, 0); out.push(m);
    }
    i = e;
  }
  return out;
}

/** Distancia por el costado izquierdo. Reutiliza el muestreo vertical
 * intercambiando Y/Z solo en las coordenadas temporales de los triángulos. */
export function apoyoLateral(part: THREE.Object3D, solids: THREE.Object3D[]) {
  const b = new THREE.Box3().setFromObject(part);
  if (b.isEmpty() || b.max.z >= 0) return 0;
  const xs = grid(b.min.x+.0002,b.max.x-.0002,.003);
  const ys = grid(b.min.y+.0002,b.max.y-.0002,.002);
  const own = heights([part],xs,ys,true,undefined,true);
  const wall = heights(solids,xs,ys,false,undefined,true);
  let gap = Infinity;
  for (let i=0;i<own.length;i++) if (wall[i]-own[i]<gap) gap=wall[i]-own[i];
  if (gap<.0008 || gap>.018) return 0;
  part.position.z+=gap+.0006;
  part.updateMatrixWorld(true);
  return gap+.0006;
}
