// SHAFT// — cuerpos de los jefes de estrato (28/12): el Fundidor y el Archivista. Los GLB salen de TRELLIS.2 y los trocea
// tools/trellis/jefe.py (un nodo por hueso, color, relieve y luz propia en tres texturas). Miran a +Z, en metros y con el
// origen en el suelo. Aquí se cargan una vez, se copian y se les pone la pose de cada fotograma.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { EnemyModel } from "./enemymodels";

export type JefeId = "fundidor" | "archivista";
export const JEFES: readonly JefeId[] = ["fundidor", "archivista"];
/** Ficha del enemigo (como la del Purgador: no entra en las oleadas ni en los sorteos). */
export const JEFE_KIND = {
  fundidor: { key: "jefe_fundidor", health: 13000, level: 25, boss: true, cy: 2.2, top: 4.35 },
  archivista: { key: "jefe_archivista", health: 10000, level: 25, boss: true, cy: 2.2, top: 4.25 },
} as const;
export const jefeDeClave = (key: string): JefeId | null => (key === "jefe_fundidor" ? "fundidor" : key === "jefe_archivista" ? "archivista" : null);
/** Quién espera en la última sala según el tema del estrato (los demás temas siguen con el Warden). */
export function jefeDeTema(tema: string): JefeId | null { return tema === "reactor" || tema === "foundry" || tema === "arena" ? "fundidor" : tema === "archive" || tema === "nexus" || tema === "biolab" ? "archivista" : null; }

const cargas = new Map<JefeId, Promise<THREE.Object3D | null>>();
const carga = (id: JefeId) => { let p = cargas.get(id); if (!p) cargas.set(id, p = new GLTFLoader().loadAsync(`./jefes/${id}.glb`).then((g) => g.scene as THREE.Object3D, () => { cargas.delete(id); return null; })); return p; };
export function preparaJefe(id: JefeId) { void carga(id); }
/** Ojos del Archivista (tres lentes) y sus juntas con luz: en la malla de origen se perdían. */
function ojos(cabeza: THREE.Object3D) {
  const m = new THREE.MeshStandardMaterial({ name: "jefe_luz", color: 0x05080c, emissive: 0x9fdcff, emissiveIntensity: 2.8 }), caja = new THREE.Box3().setFromObject(cabeza), c = caja.getCenter(new THREE.Vector3()), s = caja.getSize(new THREE.Vector3()), z = caja.max.z - s.z * 0.04;
  for (const [x, y, r] of [[-0.22, 0.12, 0.034], [0.22, 0.12, 0.034], [0, -0.1, 0.045]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 7), m); o.scale.z = 0.5; o.position.set(c.x + x * s.x, c.y + y * s.y, z - Math.abs(x) * s.z * 0.35).sub(cabeza.getWorldPosition(new THREE.Vector3())); cabeza.add(o); }
}
/** Sitio de reposo de cada hueso (aparte: el muñeco reescribe `userData`). */
const BASES = new WeakMap<THREE.Object3D, THREE.Vector3>();
/** Modelo listo para `Dummy.ponCuerpo` (null si el fichero no está). */
export async function jefeModel(id: JefeId): Promise<EnemyModel | null> { const o = await carga(id); return o && montaJefe(id, o.clone(true)); }
export function montaJefe(id: JefeId, escena: THREE.Object3D): EnemyModel {
  const root = new THREE.Group(), rig = new Map<string, THREE.Object3D>(); root.name = `modelo_jefe_${id}`; root.add(escena); escena.updateMatrixWorld(true); if (id === "archivista") { const c = escena.getObjectByName("cabeza"); if (c) ojos(c); }
  escena.traverse((o) => { const m = o as THREE.Mesh, h = m.name ? m : m.parent; const hueso = h?.name ?? ""; if (o.name && !rig.has(o.name)) { rig.set(o.name, o); BASES.set(o, o.position.clone()); } if (m.isMesh) { m.castShadow = true; m.userData = { ...m.userData, shared: true, zone: /cabeza/.test(hueso) ? "head" : /cadera|torso/.test(hueso) ? "body" : "limb" }; } });
  return { root, rig, fromGlb: false, humanoid: false };
}

export interface GestoJefe { /** Fase del paso (rad) y cuánto anda (0-1). */ paso: number; anda: number; t: number; /** Ataque en marcha y por dónde va (0-1; `golpe`: instante en que cae). */ que: "" | "golpe" | "lanza" | "planta" | "alza" | "zarpa"; k: number; cae: number; /** Rendido: rodilla en tierra (0-1). */ rendido: number; furia: number; mano: 1 | -1 }
export const gestoNuevo = (): GestoJefe => ({ paso: 0, anda: 0, t: 0, que: "", k: 0, cae: 0.5, rendido: 0, furia: 0, mano: 1 });
const suave = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Pose de cada fotograma, sobre la de reposo del modelo. */
export function posaJefe(id: JefeId, rig: Map<string, THREE.Object3D>, g: GestoJefe) {
  const R = (h: string) => rig.get(h), gira = (h: string, x: number, y = 0, z = 0) => R(h)?.rotation.set(x, y, z), F = id === "fundidor", s = Math.sin(g.paso), a = g.anda, resp = Math.sin(g.t * (F ? 1.1 : 0.8)), q = g.que;
  // `pre`: preparación hasta el golpe; `gol`: el golpe y lo que tarda en recogerse
  const pre = q ? suave(0, g.cae * 0.8, g.k) * (1 - suave(g.cae * 0.92, g.cae + 0.04, g.k)) : 0, gol = q ? suave(g.cae * 0.92, g.cae + 0.04, g.k) * (1 - suave(0.78, 1, g.k)) : 0;
  const golpe = q === "golpe" ? 1 : 0, zarpa = q === "zarpa" ? 1 : 0, lanza = q === "lanza" ? 1 : 0, planta = q === "planta" ? 1 : 0, alza = q === "alza" ? 1 : 0, manos = Math.max(pre, gol), r = g.rendido;
  const c = R("cadera"); if (c) { const b = BASES.get(c)!; c.position.set(b.x + s * 0.05 * a, b.y + Math.abs(Math.cos(g.paso)) * 0.06 * a - 0.04 * a + resp * 0.012 - (golpe * gol + planta * manos) * 0.42 - r * 0.8 + alza * manos * 0.06, b.z + (golpe * gol + zarpa * gol) * 0.35); c.rotation.set(0.04 * a + (golpe * gol + planta * manos) * 0.22, -s * 0.1 * a, -s * 0.045 * a); }
  gira("torso", (F ? 0.05 : 0.16) + resp * 0.018 + 0.06 * a + golpe * (-0.42 * pre + 0.62 * gol) + zarpa * (-0.2 * pre + 0.4 * gol) + lanza * (-0.38 * pre + 0.24 * gol) + planta * 0.72 * manos - alza * 0.24 * manos + r * 0.5, s * 0.13 * a + (zarpa * (-0.6 * pre + 0.8 * gol) + golpe * (-0.2 * pre + 0.2 * gol)) * -g.mano, s * 0.04 * a);
  gira("cabeza", (F ? 0 : -0.12) - golpe * 0.15 * pre - planta * 0.5 * manos - alza * 0.25 * manos + r * 0.45 + 0.04 * resp, Math.sin(g.t * 0.43) * 0.16 * (1 - manos) - s * 0.08 * a, F ? 0 : 0.2 * Math.sin(g.t * 0.29));
  for (const [L, m] of [["izq", 1], ["der", -1]] as const) {
    const ot = Math.sin(g.paso - 0.5) * m, mio = golpe ? 1 : g.mano === m ? 1 : 0.15;
    // Brazos: martillazo a dos manos (Fundidor), zarpazo de una, puños al suelo o brazos en cruz mirando al techo
    gira(`brazo_${L}`, -0.06 + ot * 0.32 * a + resp * 0.02 - golpe * (2.75 * pre + 0.95 * gol) - zarpa * mio * (1.9 * pre + 1.35 * gol) - lanza * (0.2 * pre + 1.25 * gol) - planta * 0.55 * manos - alza * 1.5 * manos - r * 0.15, m * (zarpa * mio * -0.5 * gol), m * (0.02 + 0.02 * resp + lanza * 0.5 * pre + alza * 0.95 * manos - golpe * 0.28 * manos + zarpa * mio * 0.4 * pre));
    gira(`antebrazo_${L}`, -0.22 - Math.max(0, ot) * 0.3 * a - golpe * (0.75 * pre + 0.15 * gol) - zarpa * mio * (0.9 * pre) - lanza * (0.95 * pre + 0.1 * gol) - planta * 0.1 * manos - alza * 0.45 * manos, 0, m * -0.03);
    gira(`mano_${L}`, 0.05 * Math.sin(g.t * 1.7 + m) - zarpa * mio * (0.5 * pre - 0.35 * gol) - alza * 0.5 * manos, 0, 0);
    const f = g.paso + (m > 0 ? 0 : Math.PI), av = Math.sin(f), al = Math.max(0, Math.cos(f)), dob = golpe * gol * 0.45 + planta * manos * 0.5 + (m > 0 ? r * 1.05 : r * 0.5);
    gira(`muslo_${L}`, -av * (F ? 0.34 : 0.42) * a - al * 0.24 * a - dob * 1.1, 0, m * dob * 0.08); gira(`espinilla_${L}`, al * 0.62 * a + dob * 1.7, 0, 0); gira(`pie_${L}`, av * 0.24 * a - al * 0.16 * a - dob * 0.6, 0, 0);
  }
}
