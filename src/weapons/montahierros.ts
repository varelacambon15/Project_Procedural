// Dónde se apoyan las miras de hierro propias (hierros.ts) y cómo se extraen las que traía el modelo fundidas en la malla.
// Las largas ya tenían su sitio en el ensamblador (raíles, asa, lomo); aquí van las pistolas y los revólveres, y el rebaje
// del bulto de una mira fundida: los vértices que sobresalen del lomo bajan hasta él, sin abrir huecos.
import * as THREE from "three";

export interface Perfil { x: number; y: number }
/** Perfil de lo más alto del arma a lo largo del eje (rayos hacia abajo, en el centro y a los lados). */
export function perfilAlto(objs: THREE.Object3D[], x0: number, x1: number, paso = 0.002, zs = [0, 0.0022, -0.0022]): Perfil[] {
  const rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3(), out: Perfil[] = [], n = Math.min(400, Math.ceil((x1 - x0) / paso));
  for (let i = 0; i <= n; i++) { const x = x0 + (i * (x1 - x0)) / n; let y = -Infinity; for (const z of zs) { rc.set(o.set(x, 1, z), dn); const h = rc.intersectObjects(objs, true).find((q) => (q.object as THREE.Mesh).isMesh && q.object.visible); if (h && h.point.y > y) y = h.point.y; } out.push({ x, y }); }
  return out;
}
const mediana = (v: number[]) => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };

/** Baja a `y` los vértices de más arriba entre xa y xb (coordenadas del arma). La geometría se copia: la del modelo no se toca. */
export function rebaja(objs: THREE.Object3D[], xa: number, xb: number, y: number, tope = Infinity) {
  const v = new THREE.Vector3(), inv = new THREE.Matrix4(); let n = 0;
  for (const o of objs) o.traverse((q) => {
    const m = q as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position; let g: THREE.BufferGeometry | null = null; inv.copy(m.matrixWorld).invert();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld); if (v.x < xa || v.x > xb || v.y <= y || v.y > tope) continue; if (!g) { g = m.geometry.clone(); const P = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) { P[k * 3] = p.getX(k); P[k * 3 + 1] = p.getY(k); P[k * 3 + 2] = p.getZ(k); } g.setAttribute("position", new THREE.BufferAttribute(P, 3)); } v.y = y; v.applyMatrix4(inv); g.attributes.position.setXYZ(i, v.x, v.y, v.z); n++; }
    if (g) { g.computeBoundingBox(); g.computeBoundingSphere(); m.geometry = g; }
  });
  return n;
}
/** Bulto de una mira en un tramo del perfil: seguido, corto y por encima del lomo que tiene al lado. */
export function bultoMira(P: Perfil[], x0: number, x1: number, lomo: number, largo = 0.036, min = 0.0012, max = 0.02): { a: number; b: number; alto: number } | null {
  let mejor: { a: number; b: number; alto: number } | null = null, a = NaN, alto = 0;
  const cierra = (b: number) => { if (Number.isFinite(a) && b - a <= largo && alto > min && alto < max && (!mejor || alto > mejor.alto)) mejor = { a, b, alto }; a = NaN; alto = 0; };
  for (const q of P) { if (q.x < x0 || q.x > x1) continue; if (q.y > lomo + 0.0009) { if (!Number.isFinite(a)) a = q.x; alto = Math.max(alto, q.y - lomo); } else cierra(q.x); }
  cierra(x1); return mejor;
}

export interface Apoyos { xr: number; yr: number; xf: number; yf: number; /** Lo más alto entre las dos. */ alto: number; quitadas: string[] }
/**
 * Pistola o revólver: extrae el alza y el punto fundidos y devuelve dónde se apoyan los nuestros. `atras`: hasta dónde
 * llega por detrás lo que se mueve con la mira (corredera o puente).
 */
export function apoyosCorta(objs: THREE.Object3D[], bocaX: number, revolver: boolean): Apoyos | null {
  const bb = new THREE.Box3(); for (const o of objs) bb.expandByObject(o); if (bb.isEmpty()) return null;
  const L = bb.max.x - bb.min.x, fin = Math.min(bb.max.x, bocaX); let P = perfilAlto(objs, bb.min.x, fin, 0.0015); const quitadas: string[] = [];
  // Lomo de atrás (corredera o puente sobre el tambor) y de delante (corredera o cañón)
  const medio = mediana(P.filter((q) => q.x > bb.min.x + L * 0.3 && q.x < bb.min.x + L * 0.6).map((q) => q.y)); if (!Number.isFinite(medio)) return null;
  // (el lomo empieza donde el perfil llega a su altura y ya no baja: detrás quedan el martillo y la cola del armazón)
  let xa = bb.min.x + L * 0.35; for (let i = P.findIndex((q) => q.x >= xa); i >= 0 && P[i].y > medio - 0.0045; i--) xa = P[i].x;
  if (!revolver) { const lomo = mediana(P.filter((q) => q.x > xa + 0.024 && q.x < xa + 0.055).map((q) => q.y)), b = bultoMira(P, xa, xa + 0.034, lomo, 0.032); if (b) { rebaja(objs, b.a - 0.002, b.b + 0.002, lomo - 0.0002, lomo + 0.02); quitadas.push(`alza ${(b.alto * 1000).toFixed(1)}`); } }
  else {
    // (revólver: el martillo queda justo detrás; solo se toca lo que sobresale del puente, no lo que hay antes de que empiece)
    const lomo = mediana(P.filter((q) => q.x > xa + 0.016 && q.x < xa + 0.045).map((q) => q.y)), b = bultoMira(P, xa + 0.0015, xa + 0.03, lomo, 0.028, 0.001, 0.009); if (b) { rebaja(objs, b.a, b.b + 0.002, lomo - 0.0002, lomo + 0.01); quitadas.push(`alza ${(b.alto * 1000).toFixed(1)}`); }
  }
  { const lomo = mediana(P.filter((q) => q.x > fin - 0.075 && q.x < fin - 0.03).map((q) => q.y)), b = bultoMira(P, fin - 0.05, fin + 0.001, lomo, 0.046); if (b) { rebaja(objs, b.a - 0.002, b.b + 0.002, lomo - 0.0002, lomo + 0.025); quitadas.push(`punto ${(b.alto * 1000).toFixed(1)}`); } }
  if (quitadas.length) P = perfilAlto(objs, bb.min.x, fin, 0.0015);
  const en = (x: number, d = 0.004) => { const T = P.filter((q) => Math.abs(q.x - x) <= d).map((q) => q.y); return T.length && T.every(Number.isFinite) ? { y: Math.max(...T), r: Math.max(...T) - Math.min(...T) } : null; };
  const llano = (desde: number, hasta: number, paso: number, minY: number, d = 0.004) => { for (let x = desde; paso > 0 ? x <= hasta : x >= hasta; x += paso) { const q = en(x, d); if (q && q.r < 0.0014 && q.y > minY) return { x, y: q.y }; } return null; };
  const at = llano(xa + 0.0085, xa + 0.04, 0.0015, medio - 0.006) ?? llano(xa + 0.0085, xa + 0.06, 0.0015, -Infinity) ?? (() => { const q = en(xa + 0.01); return q && { x: xa + 0.01, y: q.y }; })();
  if (!at) return null;
  // (el punto, lo más adelante que se pueda sin quedarse en un poste: a menos de 12 mm por debajo del alza)
  const de = llano(fin - 0.0085, at.x + 0.05, -0.0015, at.y - 0.012) ?? llano(fin - 0.0085, at.x + 0.05, -0.0015, -Infinity) ?? (() => { const q = en(fin - 0.01); return q && { x: fin - 0.01, y: q.y }; })();
  if (!de || de.x - at.x < 0.03) return null;
  return { xr: at.x, yr: at.y, xf: de.x, yf: de.y, alto: Math.max(...P.filter((q) => q.x > at.x && q.x < de.x).map((q) => q.y)), quitadas };
}
/** Extrae el alza fundida al fondo del cajón de un arma larga (orejas en U de un subfusil). Devuelve los milímetros que sobresalía. */
export function extraeAlzaLarga(cajon: THREE.Object3D): number {
  const bb = new THREE.Box3().setFromObject(cajon); if (bb.isEmpty()) return 0; const L = bb.max.x - bb.min.x, P = perfilAlto([cajon], bb.min.x, bb.max.x, 0.002, [0, 0.005, -0.005, 0.009, -0.009]);
  const lomo = mediana(P.filter((q) => q.x > bb.min.x + L * 0.25 && q.x < bb.min.x + L * 0.75).map((q) => q.y)); if (!Number.isFinite(lomo)) return 0;
  const b = bultoMira(P, bb.min.x, bb.min.x + L * 0.4, lomo, 0.045, 0.002, 0.03); if (!b) return 0; rebaja([cajon], b.a - 0.002, b.b + 0.002, lomo - 0.0002, lomo + 0.035); return b.alto * 1000;
}
