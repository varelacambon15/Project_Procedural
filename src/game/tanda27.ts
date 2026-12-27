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

// Tercera tanda:
//   cyberhammer  Rompemuros: si te cubres, revienta la cobertura a mazazos. Lento y con mucho aviso; estar en campo abierto no lo castiga más.
//   cybertech    Técnico: monta una torreta ligera. Darle retrasa la obra, y si cae él se apaga la torreta.
//   roofspider   Araña de techo: espera colgada; al pasar cerca (o darle) avisa y se deja caer. Apartarse del aro del suelo la deja vendida.
//   stalker      Acechador: sabueso que da vueltas a distancia mientras lo miras y salta en cuanto dejas de hacerlo.
export const MAZAZO = { /** A qué distancia de la cobertura ya puede darle (m). */ alcance: 2, radio: 3.2, fuerza: 2.6, /** Respiro entre mazazos a la cobertura (s). */ cada: 2.2 } as const;
export const OBRA = { primera: 2.2, /** Lo que tarda en montarla (s) y cuándo puede hacer otra. */ tarda: 2.6, cada: 9, /** Lo que retrasa cada tiro que recibe (s). */ retraso: 0.6, alcance: 26, /** Caído él, lo que tarda en apagarse (s). */ alCaer: 0.9 } as const;
/** Sitios donde montar la torreta, por orden (m, ejes: hacia el objetivo y a un lado). */
export const OBRA_SITIOS: readonly (readonly [number, number])[] = [[1.5, 0.9], [1.5, -0.9], [0, 1.6], [0, -1.6], [1.9, 0]];
export const TECHO = { /** Techo más bajo que lo esto no sirve; más alto, cuelga de su hilo a `max` (m). */ min: 2.9, max: 5.2, radio: 5, /** Aviso antes de soltarse (s) y lo más que espera colgada (s). */ aviso: 0.7, espera: 9, /** Golpe al caerte encima. */ dano: 12, toca: 1.5, /** Vendida tras caer sin dar (s). */ tonta: 0.8, cae: 13 } as const;
export const ACECHO = { /** Distancia a la que ronda (m) y cuánto avanza de lado (rad). */ ronda: 10.5, giro: 0.55, /** Coseno del ángulo desde el que cuenta como mirado. */ mira: 0.86, /** Lo que aguanta mirado antes de entrar igual (s) y lo que tarda en rehacerse (s). */ paciencia: 5, rehace: 7 } as const;
/** ¿Lo está mirando? `dir`: hacia dónde mira el jugador (unidad). */
export function mirado(yo: THREE.Vector3, dir: THREE.Vector3, d: THREE.Vector3): boolean {
  const x = d.x - yo.x, z = d.z - yo.z, l = Math.hypot(x, z), m = Math.hypot(dir.x, dir.z); return l > 1e-3 && m > 1e-3 && (x * dir.x + z * dir.z) / (l * m) > ACECHO.mira;
}
/** Punto de la ronda: a `ronda` m del jugador, un poco más allá por el lado `s`. */
export function rondaAcecho(yo: THREE.Vector3, d: THREE.Vector3, s: number, o: THREE.Vector3): THREE.Vector3 {
  const a = Math.atan2(d.x - yo.x, d.z - yo.z) + ACECHO.giro * s; return o.set(yo.x + Math.sin(a) * ACECHO.ronda, d.y, yo.z + Math.cos(a) * ACECHO.ronda);
}
Object.assign(OJO, { roofspider: 0xff7a30, stalker: 0x9dff6a, fieldturret: 0xffc24a });
Object.assign(CHAPA, { roofspider: 0xa8957e, stalker: 0x5a625c, fieldturret: 0xb09a72 });

// Cuarta tanda:
//   cyberplate   Placa: soldado con un peto balístico que cubre pecho, vientre y mentón. Las balas rebotan ahí: piernas, casco o la espalda.
//   cyberscout   Francotirador móvil: tras cada disparo corre a otro ángulo. Mientras corre no apunta: es el momento de darle.
//   mortarmech   Mech ligero de mortero: marca el suelo y caen tres granadas. De cerca no puede disparar y retrocede.
export const REUBICA = { /** Giro alrededor del objetivo (rad) y distancia que mantiene (m). */ giros: [0.95, 0.65, 1.3, 0.4], min: 10, max: 30, /** Lo más que corre y lo menos que tiene que moverse (s, m). */ tope: 3.6, paso: 4 } as const;
export const MORTERO = { /** Más cerca de esto no dispara (m). */ min: 6.5, radio: 2.3, /** Vuelo de la primera y retraso de cada una de las siguientes (s). */ vuelo: 1.7, entre: 0.32, abre: 2.4, alto: 12 } as const;
/** Sitios a los que puede correr el francotirador, por orden: alrededor del objetivo, primero por el lado `s`. */
export function sitiosReubica(yo: THREE.Vector3, d: THREE.Vector3, s: number): THREE.Vector3[] {
  const a = Math.atan2(d.x - yo.x, d.z - yo.z), l = Math.min(REUBICA.max, Math.max(REUBICA.min, Math.hypot(d.x - yo.x, d.z - yo.z)));
  return REUBICA.giros.flatMap((g) => [s, -s].map((q) => new THREE.Vector3(yo.x + Math.sin(a + g * q) * l, d.y, yo.z + Math.cos(a + g * q) * l)));
}
/** Dónde caen las tres: una a tus pies y dos a los lados de tu línea con él, así que se sale hacia delante o hacia atrás. */
export function sitiosMortero(de: THREE.Vector3, a: THREE.Vector3): THREE.Vector3[] {
  const x = a.x - de.x, z = a.z - de.z, l = Math.hypot(x, z) || 1; return [0, 1, -1].map((s) => new THREE.Vector3(a.x - (z / l) * s * MORTERO.abre, a.y, a.z + (x / l) * s * MORTERO.abre));
}
Object.assign(OJO, { mortarmech: 0xffa040 }); Object.assign(CHAPA, { mortarmech: 0xa89a78 });
