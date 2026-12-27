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

// Segunda tanda:
//   cybersuppress  Artillero de supresión: ráfaga larga que no se corta aunque te cubras y luego una recarga muy larga, expuesto.
//   cybersapper    Zapador: lanza minas a los pasos (tres como mucho). Se ven, pitan y se revientan de un tiro; si cae, se apagan.
//   webspider      Tejedora: tiende un cable eléctrico a la altura de la espinilla. Se salta o se corta disparando a un anclaje.
//   fieldmender    Reparador de campo: levanta a un robot caído si le dejas acabar.
export const SUPRESION = { /** Tiros por ráfaga y pausa (s). */ tiros: 20, pausa: 0.085, /** Recarga expuesta tras cada ráfaga (s). */ recarga: 2.7 } as const;
export const MINA = { cada: 6.5, primera: 1.6, max: 3, /** Lo más lejos que la lanza (m). */ alcance: 7, /** Vuelo y armado (s). */ vuelo: 0.7, arma: 1.3, dura: 26, radio: 2.8, /** Daño como múltiplo del suyo. */ dano: 2.6, /** Al caer el zapador, lo que tardan en apagarse (s). */ alCaer: 0.8 } as const;
/** Dónde cae la mina: hacia el objetivo, a mitad de camino como mucho. */
export function sitioMina(de: THREE.Vector3, blanco: THREE.Vector3, giro = 0): THREE.Vector3 {
  const a = Math.atan2(blanco.x - de.x, blanco.z - de.z) + giro, l = Math.min(MINA.alcance, Math.hypot(blanco.x - de.x, blanco.z - de.z) * 0.5);
  return new THREE.Vector3(de.x + Math.sin(a) * l, de.y, de.z + Math.cos(a) * l);
}
export const CABLE = { cada: 8, primera: 1.1, dura: 9, /** Aviso antes de dar corriente (s). */ carga: 0.9, /** Medio ancho máximo (m). */ medio: 2.6, alto: 0.32, /** Distancia a la que lo tiende, contada desde el objetivo (m). */ ante: 3.2, alcance: 17, dano: 14, /** Radio de contacto (m). */ toca: 0.36 } as const;
/** ¿Los pies (radio de contacto) pisan el cable a→b? Saltando por encima, no. */
export function pisaCable(a: THREE.Vector3, b: THREE.Vector3, p: THREE.Vector3): boolean {
  if (p.y > a.y + 0.12 || p.y < a.y - 1.9) return false; // (a.y: altura del cable)
  const x = b.x - a.x, z = b.z - a.z, k = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / Math.max(1e-6, x * x + z * z)));
  return Math.hypot(a.x + x * k - p.x, a.z + z * k - p.z) < CABLE.toca;
}
export const LEVANTA = { /** Lo que tarda en levantarlo (s). */ tarda: 2.8, alcance: 6, busca: 26, /** Vida con la que vuelve. */ vida: 0.5, /** Cuánto dura un resto aprovechable (s). */ restos: 14 } as const;
/** Robots que el reparador de campo puede levantar: ni kamikazes, ni jefes, ni otros reparadores, ni la portadora (ya soltó lo suyo). */
export const LEVANTABLE = /^(drone|zapdrone|smokedrone|spider|webspider|hound|houndblind|gunroller|sentinel|bomber)$/;
Object.assign(OJO, { webspider: 0x58d8ff, fieldmender: 0xffc24a });
Object.assign(CHAPA, { webspider: 0x7f94a4, fieldmender: 0xc08a4a });
