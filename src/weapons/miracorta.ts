// Miras bajas. Las ópticas del kit traen cuello de fusil (el eje del tubo a 4-5 cm de su pie): en una pistola quedaban en lo
// alto de un poste. Aquí se les acorta el cuello, y se calcula el asiento más bajo que aún deja limpia la línea de mira.
import * as THREE from "three";

/** Lo que queda de cuello, del pie al tubo (m), y grosor del pie que no se toca. */
export const CUELLO = 0.008, PIE = 0.004;
/** Lo más alto del arma puede llegar hasta aquí por debajo del eje de la mira (m) sin asomar por el cristal. */
export const LIMPIO = { corta: 0.012, larga: 0.022 } as const;

const V = new THREE.Vector3();
function recorre(o: THREE.Object3D, f: (x: number, y: number) => void) {
  o.updateMatrixWorld(true); const inv = o.matrixWorld.clone().invert();
  o.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; const M = inv.clone().multiply(m.matrixWorld), P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(M); f(V.x, V.y); } });
}
/** Pie y vientre de una óptica, en su marco: `suelo` = lo más bajo; `vientre` = lo más bajo del cuerpo en sus dos puntas (si el pie llega de punta a punta, coincide con el suelo). */
export function perfilMira(o: THREE.Object3D): { suelo: number; vientre: number; x0: number; x1: number } {
  let x0 = 9, x1 = -9, suelo = 9; recorre(o, (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); suelo = Math.min(suelo, y); });
  const e = Math.max(0.003, (x1 - x0) * 0.08); let a = 9, b = 9; recorre(o, (x, y) => { if (x < x0 + e) a = Math.min(a, y); if (x > x1 - e) b = Math.min(b, y); });
  return { suelo, vientre: Math.max(suelo, Math.min(a, b)), x0, x1 };
}

const HECHAS = new WeakMap<THREE.BufferGeometry, { d: number; g: THREE.BufferGeometry }>();
/** Acorta el cuello de una óptica para un arma corta (`panza` = dónde empieza el tubo, si el pie es tan largo como él). Devuelve lo que ha bajado su eje (m); las geometrías originales no se tocan. */
export function acortaCuello(o: THREE.Object3D, panza?: number): number {
  const { suelo, vientre: v } = perfilMira(o), vientre = panza ?? v, d = vientre - suelo - CUELLO; if (d < 0.003) return 0;
  const y0 = suelo + PIE, baja = (y: number) => d * THREE.MathUtils.clamp((y - y0) / (vientre - y0), 0, 1), inv = o.matrixWorld.clone().invert();
  o.traverse((q) => {
    const m = q as THREE.Mesh; if (!m.isMesh) return; const src = m.geometry, ya = HECHAS.get(src); if (ya && Math.abs(ya.d - d) < 1e-6) { m.geometry = ya.g; return; }
    const M = inv.clone().multiply(m.matrixWorld), W = M.clone().invert(), P = src.attributes.position, A = new Float32Array(P.count * 3), g = src.clone();
    for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(M); V.y -= baja(V.y); V.applyMatrix4(W).toArray(A, i * 3); }
    g.setAttribute("position", new THREE.BufferAttribute(A, 3)); g.boundingBox = null; g.boundingSphere = null; HECHAS.set(src, { d, g }); m.geometry = g;
  });
  return d;
}

/**
 * Cuánto se mueve la mira (m) desde su ancla: el pie se apoya en lo que tiene debajo, el cuerpo no se clava en nada y lo más
 * alto del arma (`techo`) se queda por debajo del cristal. Antes toda la mira tenía que pasar por encima de `techo`.
 */
export function asientoMira(o: { ancla: number; suelo: number; vientre: number; eje: number; bajoPie: number; bajoCuerpo: number; techo: number; corta: boolean }): number {
  const junta = o.corta ? 0.0005 : 0.002, y = Math.max(o.bajoPie + junta, o.bajoCuerpo + 0.001 - (o.vientre - o.suelo), o.techo + (o.corta ? LIMPIO.corta : LIMPIO.larga) - (o.eje - o.suelo)), d = y - (o.ancla + o.suelo);
  return d < 0 ? (d < -0.0015 ? Math.max(d, -0.03) : 0) : d;
}
