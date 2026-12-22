/**
 * Pegado de piezas por su malla (E35): culata y guardamanos se colocan por el punto de unión del manifiesto, que sale de la
 * CAJA de la pieza. Si lo que llega hasta la caja es un detalle suelto (una patilla, un muelle, el pestillo), el cuerpo de
 * la pieza quedaba a uno o varios centímetros del cajón: «armas partidas». Aquí se mide el hueco de verdad, a lo largo
 * del cañón, entre las dos mallas, y se cierra.
 */
import * as THREE from "three";

/** Cara más adelantada (`front`) o más atrasada de unas mallas en cada celda (y, z); NaN donde no hay nada. */
function face(objs: THREE.Object3D[], ys: number[], zs: number[], front: boolean): Float64Array {
  const nz = zs.length, out = new Float64Array(ys.length * nz).fill(NaN), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), y0 = ys[0], y1 = ys[ys.length - 1], dy = (y1 - y0) / Math.max(1, ys.length - 1), dz = (zs[nz - 1] - zs[0]) / Math.max(1, nz - 1);
  for (const o of objs) o.traverse((q) => {
    const m = q as THREE.Mesh, p = (m.isMesh ? m.geometry.attributes.position : null) as THREE.BufferAttribute | null; if (!p) return;
    const ix = m.geometry.index, n = ix ? ix.count : p.count, at = (i: number) => (ix ? ix.getX(i) : i);
    // (las paredes paralelas al cañón de una pieza abierta no se ven de frente: cuentan sus aristas)
    const edge = (p0: THREE.Vector3, p1: THREE.Vector3) => {
      const k = Math.min(200, Math.max(1, Math.ceil(Math.max(Math.abs(p1.y - p0.y) / dy, Math.abs(p1.z - p0.z) / dz))));
      for (let e = 0; e <= k; e++) {
        const t = e / k, i = Math.round((p0.y + (p1.y - p0.y) * t - y0) / dy), j = Math.round((p0.z + (p1.z - p0.z) * t - zs[0]) / dz); if (i < 0 || i >= ys.length || j < 0 || j >= nz) continue;
        const h = i * nz + j, x = k === 1 ? (front ? Math.max(p0.x, p1.x) : Math.min(p0.x, p1.x)) : p0.x + (p1.x - p0.x) * t; if (Number.isNaN(out[h]) || (front ? x > out[h] : x < out[h])) out[h] = x;
      }
    };
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(p, at(i)).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(p, at(i + 1)).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(p, at(i + 2)).applyMatrix4(m.matrixWorld);
      const lo = Math.min(a.y, b.y, c.y), hi = Math.max(a.y, b.y, c.y); if (hi < y0 - dy / 2 || lo > y1 + dy / 2) continue;
      edge(a, b); edge(b, c); edge(c, a);
      const d = (b.z - c.z) * (a.y - c.y) + (c.y - b.y) * (a.z - c.z); if (Math.abs(d) < 1e-12) continue;
      for (let k = Math.max(0, Math.ceil((lo - y0) / dy)); k < ys.length && ys[k] <= hi; k++) for (let j = 0; j < nz; j++) {
        const u = ((b.z - c.z) * (ys[k] - c.y) + (c.y - b.y) * (zs[j] - c.z)) / d, v = ((c.z - a.z) * (ys[k] - c.y) + (a.y - c.y) * (zs[j] - c.z)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const x = u * a.x + v * b.x + (1 - u - v) * c.x, h = k * nz + j; if (Number.isNaN(out[h]) || (front ? x > out[h] : x < out[h])) out[h] = x;
      }
    }
  });
  return out;
}

/** Hueco (m) a lo largo del cañón entre la pieza de atrás y la de delante; 0 si se tocan, null si no están enfrentadas. */
export function gapX(rear: THREE.Object3D[], front: THREE.Object3D[], medio = false): number | null {
  const R = new THREE.Box3(), F = new THREE.Box3(); for (const o of rear) R.expandByObject(o); for (const o of front) F.expandByObject(o);
  const y0 = Math.max(R.min.y, F.min.y) + 1e-4, y1 = Math.min(R.max.y, F.max.y) - 1e-4; const z0 = Math.max(R.min.z, F.min.z) + 1e-4, z1 = Math.min(R.max.z, F.max.z) - 1e-4; if (y1 - y0 < 0.004 || z1 - z0 < 0.002) return null;
  const n = Math.max(2, Math.round((y1 - y0) / 0.0025)), ys = Array.from({ length: n + 1 }, (_, i) => y0 + ((y1 - y0) * i) / n), m = Math.max(4, Math.round((z1 - z0) / 0.003)), zs = Array.from({ length: m + 1 }, (_, i) => z0 + ((z1 - z0) * i) / m); // (todo el ancho común: hay culatas que solo tocan por los costados)
  const r = face(rear, ys, zs, true), f = face(front, ys, zs, false), g: number[] = [];
  // Hueco de cada franja de altura, visto de perfil (una pieza que abraza a la otra por fuera ya la toca)
  const nz = zs.length;
  for (let k = 0; k <= n; k++) { let a = -Infinity, b = Infinity; for (let j = 0; j < nz; j++) { const h = k * nz + j; if (r[h] > a) a = r[h]; if (f[h] < b) b = f[h]; } if (a > -Infinity && b < Infinity) g.push(b - a); }
  if (g.length < 2) return null;
  // Contacto = al menos 6 mm de altura (o el 30 % de la común): una esquirla o una patilla suelta que roza no cuenta
  g.sort((a, b) => a - b); const c = Math.max(0, g[Math.min(Math.round(0.006 / Math.max(1e-4, (y1 - y0) / n)), Math.floor(g.length * 0.3))]);
  // (E37) …y con 6 mm de apoyo aún se veía una rendija en el resto de la junta: `medio` pide que cierre la mitad de la altura
  // (el resto de la pieza entra en la otra; como mucho 1,2 cm más de lo que pide el contacto)
  return medio ? Math.min(c + 0.012, Math.max(c, g[Math.floor(g.length * 0.5)])) : c;
}

/** Acerca `move` a `fixed` hasta que se toquen (1 mm de encaje). `dir` = 1: va hacia la boca (culata); -1: hacia atrás. */
export function glueX(move: THREE.Object3D, fixed: THREE.Object3D, dir: 1 | -1, max = 0.07): number {
  move.updateMatrixWorld(true); fixed.updateMatrixWorld(true);
  const g = dir === 1 ? gapX([move], [fixed], true) : gapX([fixed], [move], true); if (g === null || g < 0.002 || g > max) return 0;
  move.position.x += dir * (g + 0.001); move.updateMatrixWorld(true); return g;
}
