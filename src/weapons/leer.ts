// Lectura rápida de vértices (25/12). Montar un arma recorre decenas de miles de vértices varias veces, y pedirlos de uno en
// uno con `getX` (que comprueba cada vez si vienen comprimidos o entrelazados) se llevaba buena parte del tiempo. Aquí se
// copian de una pasada a números sueltos; los valores son exactamente los mismos.
import type * as THREE from "three";

type Atr = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
/** Los tres primeros componentes de cada vértice, seguidos. */
export function leeXYZ(a: Atr): Float64Array {
  const n = a.count, out = new Float64Array(n * 3), e = a as THREE.InterleavedBufferAttribute, ent = e.isInterleavedBufferAttribute, arr = (ent ? e.data.array : (a as THREE.BufferAttribute).array) as ArrayLike<number>;
  const paso = ent ? e.data.stride : a.itemSize, ini = ent ? e.offset : 0;
  if (a.normalized || a.itemSize < 3) { for (let i = 0; i < n; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); } return out; }
  for (let i = 0, k = ini, j = 0; i < n; i++, k += paso, j += 3) { out[j] = arr[k]; out[j + 1] = arr[k + 1]; out[j + 2] = arr[k + 2]; }
  return out;
}
/** Índices de vértice de cada triángulo (sin índice: 0, 1, 2…). */
export function leeTri(ind: THREE.BufferAttribute | null, n: number): Uint32Array {
  const c = ind ? ind.count : n, out = new Uint32Array(c); if (ind) out.set(ind.array as unknown as ArrayLike<number>); else for (let i = 0; i < c; i++) out[i] = i; return out;
}
/** Clave numérica de una posición redondeada (hasta ±3 m a 0,05 mm): sirve para soldar vértices sin crear textos. */
export const clavePos = (x: number, y: number, z: number, k: number) => ((Math.round(x * k) + 65536) * 131072 + Math.round(y * k) + 65536) * 131072 + Math.round(z * k) + 65536;
