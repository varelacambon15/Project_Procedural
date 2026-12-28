// Cara de un corte (28/12): lo que se ve al arrancar un miembro. Un disco de cubitos de radio 1 mirando a +Z: en los soldados, el
// borde del traje, la carne y el hueso; en los robots, la chapa, los cables y el eje. Sigue el estilo de píxel del desmembramiento.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { share } from "./dispose";

export const PALETA = { carne: [0x6c1216, 0x4e0b0f, 0x7e1a1a, 0x3a090b], hueso: 0xd2c6ac, mancha: 0x5a0c10 } as const;
export const PALETA_ROBOT = [0x4a4f56, 0x7d848c, 0x24282d, 0x5f666e] as const;

const hechas = new Map<string, THREE.BufferGeometry>(); let aro: THREE.BufferGeometry | null = null;
const N = 9, L = 2 / N;
function cubo(x: number, y: number, alto: number, c: THREE.Color, lado = L * 0.98) {
  const g = new THREE.BoxGeometry(lado, lado, alto + 0.5).translate(x, y, (alto - 0.5) / 2), n = g.attributes.position.count, a = new Float32Array(n * 3), z = g.attributes.position; // (medio radio hundido: tapa el hueco)
  for (let i = 0; i < n; i++) { const k = z.getZ(i) > 0 ? 1 : 0.35; a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g;
}
/** Geometría compartida; `color` es el del traje o la chapa de fuera. */
export function munonGeo(mech: boolean, color: number, variante: number): THREE.BufferGeometry {
  const clave = `${mech}|${color}|${variante}`, ya = hechas.get(clave); if (ya) return ya;
  let s = 7 + variante * 13; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 4; i++) azar();
  const p: THREE.BufferGeometry[] = [], C = new THREE.Color(), fuera = new THREE.Color(color).multiplyScalar(0.55);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (i + 0.5) * L - 1, y = (j + 0.5) * L - 1, r = Math.hypot(x, y); if (r > 1.02) continue;
    if (r > 0.8) { if (azar() < 0.88) p.push(cubo(x, y, 0.12 + azar() * 0.4, mech ? C.setHex(PALETA_ROBOT[Math.floor(azar() * 4)]) : C.copy(fuera).multiplyScalar(0.7 + azar() * 0.6))); }
    else if (mech) { const cable = azar() < 0.3; p.push(cubo(x, y, cable ? 0.4 + azar() * 1.1 : 0.02 + azar() * 0.1, C.setHex(r < 0.25 ? 0x9aa1a8 : cable ? [0xb0561e, 0x23607c, 0xa08a2a][Math.floor(azar() * 3)] : 0x15181c), cable ? L * 0.5 : L)); }
    else if (r < 0.24) p.push(cubo(x, y, 0.5 + azar() * 0.35, C.setHex(PALETA.hueso).multiplyScalar(0.8 + azar() * 0.2)));
    else p.push(cubo(x, y, 0.05 + azar() * 0.34, C.setHex(PALETA.carne[Math.floor(azar() * 4)])));
  }
  const g = share(mergeGeometries(p)!); for (const q of p) q.dispose(); if (hechas.size > 60) hechas.clear(); hechas.set(clave, g); return g;
}
/** Aro de cubitos que brilla justo después del corte. */
export function aroGeo(): THREE.BufferGeometry {
  if (aro) return aro; const p: THREE.BufferGeometry[] = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; p.push(new THREE.BoxGeometry(0.17, 0.17, 0.3 + ((i * 7) % 5) * 0.13).translate(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.16)); }
  aro = share(mergeGeometries(p)!); for (const q of p) q.dispose(); return aro;
}
/** Trozo suelto (casco, placa o cráneo): una lasca curva de cubitos, de fuera del color de la pieza y por dentro carne o cables. Lado ~1. */
export function trozoGeo(mech: boolean, color: number, variante: number): THREE.BufferGeometry {
  const clave = `t|${mech}|${color}|${variante}`, ya = hechas.get(clave); if (ya) return ya;
  let s = 31 + variante * 17; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 4; i++) azar();
  const p: THREE.BufferGeometry[] = [], C = new THREE.Color(), K = 6, l = 1 / K;
  for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) {
    const x = (i + 0.5) * l - 0.5, y = (j + 0.5) * l - 0.5, r = Math.hypot(x, y * 1.25); if (r > 0.36 + azar() * 0.16) continue; const z = -r * r * 0.9;
    for (const [dz, c, k] of [[0, color, 0.65 + azar() * 0.4], [-l * 0.8, mech ? PALETA_ROBOT[Math.floor(azar() * 4)] : azar() < 0.25 ? PALETA.hueso : PALETA.carne[Math.floor(azar() * 4)], 0.9]] as const) {
      if (dz && azar() < 0.25) continue; const g = new THREE.BoxGeometry(l, l, l * 0.8).translate(x, y, z + dz), n = g.attributes.position.count, a = new Float32Array(n * 3); C.setHex(c).multiplyScalar(k); for (let q = 0; q < n; q++) C.toArray(a, q * 3);
      g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); p.push(g);
    }
  }
  const g = share(mergeGeometries(p)!); for (const q of p) q.dispose(); hechas.set(clave, g); return g;
}
