// Copiar y mover vértices de corrido (24/12). Three lo hace vértice a vértice por `getX/setX`, y al montar un nivel o un enemigo
// eso era la mayor parte del tiempo de carga.
import * as THREE from "three";

/** Copia sin índices y en decimales de los atributos `keys` (los modelos comprimidos los traen en 8 y 16 bits): lee el array de golpe, que por `getX` era lo más lento de montar un enemigo. */
export function suelta(de: THREE.BufferGeometry, keys: string[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), ix = de.index?.array;
  for (const k of keys) {
    const a = de.attributes[k] as (THREE.BufferAttribute & { isInterleavedBufferAttribute?: boolean; data?: THREE.InterleavedBuffer; offset?: number }) | undefined; if (!a) continue;
    const src = a.isInterleavedBufferAttribute ? a.data!.array : a.array, paso = a.isInterleavedBufferAttribute ? a.data!.stride : a.itemSize, desde = a.isInterleavedBufferAttribute ? a.offset! : 0, z = a.itemSize;
    const div = !a.normalized ? 1 : src instanceof Int8Array ? 127 : src instanceof Uint8Array || src instanceof Uint8ClampedArray ? 255 : src instanceof Int16Array ? 32767 : src instanceof Uint16Array ? 65535 : 1, firmado = div === 127 || div === 32767;
    const n = ix ? ix.length : a.count, out = new Float32Array(n * z); for (let i = 0, o = 0; i < n; i++) { const b = (ix ? ix[i] : i) * paso + desde; for (let c = 0; c < z; c++) { const v = src[b + c] / div; out[o++] = firmado && v < -1 ? -1 : v; } }
    g.setAttribute(k, new THREE.BufferAttribute(out, z));
  }
  return g;
}
/** `applyMatrix4` de una geometría en decimales, de corrido. */
export function coloca(g: THREE.BufferGeometry, M: THREE.Matrix4) {
  const e = M.elements, p = g.attributes.position.array as Float32Array, q = g.attributes.normal.array as Float32Array, N = new THREE.Matrix3().getNormalMatrix(M).elements;
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; p[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  for (let i = 0; i < q.length; i += 3) { const x = q[i], y = q[i + 1], z = q[i + 2], a = N[0] * x + N[3] * y + N[6] * z, b = N[1] * x + N[4] * y + N[7] * z, c = N[2] * x + N[5] * y + N[8] * z, l = Math.sqrt(a * a + b * b + c * c) || 1; q[i] = a / l; q[i + 1] = b / l; q[i + 2] = c / l; }
}
