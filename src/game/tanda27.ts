// Enemigos del 27/12: variantes de lo que ya hay, con una idea nueva cada una. Datos y cuentas puras; el cuerpo lo ponen
// `dummies.ts` y `waves.ts`.
//   broodspider  Portadora: araña grande con tres arañitas a la espalda; al morir, saltan.
//   smokedrone   Dron de humo: no dispara; tapa a los suyos con una nube. Dentro, los tiradores fallan más. Derribarlo la disipa.
//   cybermarker  Marcador: un láser que tarda en fijarte; mientras te tiene fijado, los demás afinan. Cubrirse lo corta.
//   cybertwin    Doble cuchilla: rápido y frágil, corta en tijera (cqc.ts).
import * as THREE from "three";

export const PORTADORA = { crias: 3, /** Salto de las crías al soltarse (m). */ salto: 1.1 } as const;
/** Dónde van las crías sobre el lomo (m, ejes del modelo: +X al frente) y su giro. */
export const LOMO: readonly (readonly [number, number, number, number])[] = [[0.16, 0.74, 0, 0], [-0.2, 0.72, 0.19, 0.5], [-0.2, 0.72, -0.19, -0.5]];

export const HUMO = { cada: 9, primera: 2.5, dura: 6.5, radio: 2.9, /** Al derribar al dron, lo que le queda a su nube (s). */ alCaer: 0.6, /** Cuánto se abre el tiro que la cruza. */ dispersion: 2.6, /** Lo más lejos que la suelta (m). */ alcance: 9 } as const;
export const MARCA = { /** Lo que tarda en fijarte (s). */ fija: 1.25, /** Lo que tarda en soltarte sin verte (s). */ suelta: 0.5, alcance: 34, /** Dispersión de los demás contigo fijado. */ dispersion: 0.55 } as const;

export interface Nube { p: THREE.Vector3; t: number; r: number; de: number }
/** ¿Cruza el segmento a→b la nube? (o alguno de los dos está dentro) */
export function cruzaNube(n: Nube, a: THREE.Vector3, b: THREE.Vector3): boolean {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz;
  const k = l2 < 1e-6 ? 0 : Math.min(1, Math.max(0, ((n.p.x - a.x) * abx + (n.p.y - a.y) * aby + (n.p.z - a.z) * abz) / l2));
  return Math.hypot(a.x + abx * k - n.p.x, a.y + aby * k - n.p.y, a.z + abz * k - n.p.z) < n.r;
}
/** Sitio de la nube: entre el dron y su objetivo, más cerca del dron, a la altura del pecho del suelo que pisa el objetivo. */
export function sitioNube(dron: THREE.Vector3, blanco: THREE.Vector3): THREE.Vector3 {
  const d = new THREE.Vector3(blanco.x - dron.x, 0, blanco.z - dron.z), l = d.length(), s = Math.min(l * 0.45, HUMO.alcance);
  return d.multiplyScalar(l < 1e-3 ? 0 : s / l).add(dron).setY(blanco.y + 1.1);
}
/** Avance de la marca (s acumulados): sube viendo al objetivo y baja más deprisa al perderlo. */
export const pasoMarca = (t: number, ve: boolean, dt: number) => (ve ? Math.min(MARCA.fija, t + dt) : Math.max(0, t - dt * MARCA.fija / MARCA.suelta));
/** Color del ojo de los robots variantes: de lejos se tienen que distinguir del que copian. */
export const OJO: Record<string, number> = { broodspider: 0xffa81e, smokedrone: 0xf2f4ea, zapdrone: 0xffe45a, railturret: 0xb070ff, houndblind: 0xffa81e };
/** Tono de la chapa de esos robots (se multiplica por el de la pieza). */
export const CHAPA: Record<string, number> = { broodspider: 0xb89a72, smokedrone: 0x8e9088, zapdrone: 0xc9a860, railturret: 0x8f86a8, houndblind: 0x9a958a };
