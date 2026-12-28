// Grados de los soldados (28/12). Petición: «cibersoldado (se mantiene su nombre), cibersoldado avanzado, cibersoldado de
// élite y cibersoldado campeón. Cada una de estas variantes será más fuerte que la anterior». Vale para todos los
// soldados con papel propio; fuera quedan el recluta y el androide (son los flojos a propósito) y los mandos
// (cibercomando y cibercapitán), que ya están por encima de la tropa.
//   · Se ven venir: casco y hombreras del color del grado, y armadura que crece (hombreras, gola, cresta).
//   · Se notan: más vida, pegan más, afinan más y tiran más seguido; de élite para arriba, además, lanzan granadas.
import * as THREE from "three";
import { t } from "../i18n";

export type Grado = 1 | 2 | 3 | 4;
export interface FichaGrado { vida: number; dano: number; /** Dispersión y espera entre andanadas (menos es mejor). */ dispersion: number; espera: number; velocidad: number; escala: number; /** Color de casco y hombreras (1 = el de su tipo). */ pintura: number | null }
export const GRADOS: Record<Grado, FichaGrado> = {
  1: { vida: 1, dano: 1, dispersion: 1, espera: 1, velocidad: 1, escala: 1, pintura: null },
  2: { vida: 1.35, dano: 1.12, dispersion: 0.85, espera: 0.93, velocidad: 1.03, escala: 1.02, pintura: 0x36536e },
  3: { vida: 1.8, dano: 1.25, dispersion: 0.7, espera: 0.86, velocidad: 1.06, escala: 1.04, pintura: 0x7d6126 },
  4: { vida: 2.5, dano: 1.4, dispersion: 0.55, espera: 0.78, velocidad: 1.1, escala: 1.08, pintura: 0x641a17 },
};
/** Soldados que tienen los cuatro grados. */
export const CON_GRADO = new Set(["cyberpistol", "cyberrifle", "cybershotgun", "cybergrenadier", "cyberblade", "cybershock", "cyberbreacher", "cyberaxe", "cybertwin", "cybermarker", "cybersuppress", "cybersapper", "cyberplate", "cyberscout", "cyberhammer", "cybertech"]);
export const conGrado = (kind: string) => CON_GRADO.has(kind);
/** De élite para arriba y con arma de fuego: también lanza granadas. */
export const granadero = (kind: string, g: Grado) => g >= 3 && /^cyber(pistol|rifle|shotgun|suppress|plate)$/.test(kind);
/** Nombre con su grado: «Cibersoldado», «Cibersoldado avanzado», «… de élite», «… campeón». */
export const nombreGrado = (nombre: string, g: Grado = 1) => (g === 1 ? nombre : t(`foe.grado${g}`, { n: nombre }));

/** Parte de la tropa de cada grado según la escalada del nivel (0 = primero, 1 = dificultad completa). Suma 1. */
export function parteGrados(k: number): [number, number, number, number] {
  const c = (a: number, b: number) => Math.min(1, Math.max(0, (k - a) / (b - a)));
  const p2 = 0.3 * c(0.12, 0.45), p3 = 0.18 * c(0.4, 0.8), p4 = 0.07 * c(0.7, 1);
  return [1 - p2 - p3 - p4, p2, p3, p4];
}
/** Reparte los grados por cupo (no a suertes): cada grado acumula su parte y sale cuando llega a uno; si coinciden, el mayor. */
export class RepartoGrados {
  private debe = [0, 0, 0, 0];
  toca(kind: string, k: number): Grado {
    if (!conGrado(kind)) return 1;
    const p = parteGrados(k); for (let i = 1; i < 4; i++) this.debe[i] += p[i];
    for (let i = 3; i > 0; i--) if (this.debe[i] >= 1 - 1e-9) { this.debe[i] -= 1; return (i + 1) as Grado; }
    return 1;
  }
}

// ---------- Armadura ----------
/** Lama curva: tira de chapa doblada en arco alrededor del eje Z (de delante a atrás del hombro), con grosor y cantos. */
function lama(r: number, a0: number, a1: number, ancho: number, gr: number, bombeo = 0.012): THREE.BufferGeometry {
  const N = 7, M = 3, P: number[] = [], I: number[] = [], w = M + 1;
  // (dos caras: la de fuera, bombeada a lo ancho, y la de dentro; el canto las cierra)
  for (const cara of [1, 0]) for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const a = a0 + ((a1 - a0) * i) / N, v = (j / M) * 2 - 1, q = r + cara * gr + bombeo * (1 - v * v) - (cara && Math.abs(v) === 1 ? gr * 0.45 : 0);
    P.push(Math.cos(a) * q, Math.sin(a) * q, (v * ancho) / 2);
  }
  const id = (c: number, i: number, j: number) => c * (N + 1) * w + i * w + j;
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { I.push(id(0, i, j), id(0, i + 1, j), id(0, i, j + 1), id(0, i, j + 1), id(0, i + 1, j), id(0, i + 1, j + 1)); I.push(id(1, i, j), id(1, i, j + 1), id(1, i + 1, j), id(1, i, j + 1), id(1, i + 1, j + 1), id(1, i + 1, j)); }
  for (let i = 0; i < N; i++) { I.push(id(0, i, 0), id(1, i, 0), id(0, i + 1, 0), id(1, i, 0), id(1, i + 1, 0), id(0, i + 1, 0)); I.push(id(0, i, M), id(0, i + 1, M), id(1, i, M), id(1, i, M), id(0, i + 1, M), id(1, i + 1, M)); }
  for (let j = 0; j < M; j++) { I.push(id(0, 0, j), id(0, 0, j + 1), id(1, 0, j), id(1, 0, j), id(0, 0, j + 1), id(1, 0, j + 1)); I.push(id(0, N, j), id(1, N, j), id(0, N, j + 1), id(1, N, j), id(1, N, j + 1), id(0, N, j + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const s = g.toNonIndexed(); s.computeVertexNormals(); return s;
}
export interface PiezaGrado { hueso: string; geo: THREE.BufferGeometry; ranura: "chaleco" | "oscuro" | "acento" }
/** Caja de un hueso en su marco local, solo con lo suyo (no con lo que cuelga de otros `mov_*`). `alto`: solo su parte de arriba (m). */
function caja(h: THREE.Object3D, alto = 0): THREE.Box3 {
  h.updateWorldMatrix(true, true); const inv = h.matrixWorld.clone().invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), P: THREE.Vector3[] = [], b = new THREE.Box3();
  const baja = (o: THREE.Object3D) => { if (o !== h && /^mov_|^pelvis/.test(o.name) && !/_\d+$/.test(o.name)) return; const e = o as THREE.Mesh; if (e.isMesh) { const p = e.geometry.attributes.position; m.multiplyMatrices(inv, e.matrixWorld); for (let i = 0; i < p.count; i++) P.push(v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(m).clone()); } o.children.forEach(baja); };
  baja(h); for (const p of P) b.expandByPoint(p); if (alto && !b.isEmpty()) { const y = b.max.y - alto; b.makeEmpty(); for (const p of P) if (p.y > y) b.expandByPoint(p); }
  return b;
}
/** Piezas de armadura que añade cada grado, medidas sobre los huesos del modelo. */
export function armaduraGrado(hueso: (n: string) => THREE.Object3D | undefined, g: Grado): PiezaGrado[] {
  const out: PiezaGrado[] = []; if (g < 2) return out;
  for (const [lado, s] of [["der", 1], ["izq", -1]] as const) {
    const n = `mov_brazo_${lado}`, h = hueso(n); if (!h) continue; const b = caja(h, 0.13); if (b.isEmpty()) continue;
    // (el brazo cuelga en −Y; hacia fuera es el lado del eje Z en el que queda respecto al torso)
    const fuera = Math.sign(h.position.z || s), cx = (b.min.x + b.max.x) / 2, prof = b.max.x - b.min.x, zo = fuera > 0 ? b.max.z : -b.min.z, zi = fuera > 0 ? b.min.z : -b.max.z, r = Math.min(0.085, Math.max(0.05, (zo - zi) * 0.46)), cz = zo - r;
    const lames = g === 2 ? 1 : g === 3 ? 2 : 3;
    for (let i = 0; i < lames; i++) {
      const geo = lama(r + 0.007 - i * 0.003, i ? -0.75 : -0.15, i ? 0.5 : 1.7, Math.min(0.17, prof * 0.98) * (1 - i * 0.1), 0.007, 0.007);
      geo.rotateY(-Math.PI / 2); if (fuera < 0) geo.scale(1, 1, -1);
      if (fuera < 0) { const P = geo.attributes.position; for (let k = 0; k < P.count; k += 3) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k); P.setXYZ(k, P.getX(k + 1), P.getY(k + 1), P.getZ(k + 1)); P.setXYZ(k + 1, x, y, z); } geo.computeVertexNormals(); }
      geo.translate(cx, b.max.y - r - 0.002 - i * r * 0.5, fuera * cz); out.push({ hueso: n, geo, ranura: i === 0 ? "chaleco" : "oscuro" });
    }
  }
  const cab = hueso("mov_cabeza"); if (cab && g >= 4) {
    // Cresta del campeón: nervio fino de delante atrás sobre el casco
    const b = caja(cab); if (!b.isEmpty()) { const L = (b.max.x - b.min.x) * 0.44, c = (b.min.x + b.max.x) / 2, y = b.max.y - L * 1.0, geo = lama(L * 1.0 - 0.006, 0.75, 2.75, 0.022, 0.03, 0.004); geo.translate(c, y, (b.min.z + b.max.z) / 2); out.push({ hueso: "mov_cabeza", geo, ranura: "chaleco" }); }
  }
  return out;
}
