// Tiempos de manejo por clase (tarea 13, gunplay): apuntar, sacar y recargar. Solo lógica (sin Three.js).
//
// Referencias (valores base, sin mejoras): Apex Legends (wiki oficial, apexlegends.wiki.gg): P2020 recarga 1,25 s,
// apuntar 0,18 s, sacar 0,225 s; R-99 recarga 1,8 s táctica / 2,5 s en vacío, apuntar 0,22 s, sacar 0,35 s; fusiles
// R-301/Flatline 2,4 / 3,1–3,2 s; ametralladoras Devotion/Spitfire 2,9–3,4 / 3,7–4,2 s; francotiradores
// Longbow/Sentinel 2,5–2,7 / 3,6–3,7 s; y el rango de CoD (ADS de 0,15 s en pistolas a ~0,5 s en francotiradores).
// Antes todas las clases apuntaban en ~0,18 s y sacaban el arma igual de rápido (una ametralladora como una pistola),
// la recarga en vacío duraba lo mismo que la táctica y la de las ametralladoras ~5,5 s.

export interface ClassFeel {
  /** Tiempo de apuntar (s) con manejo 50: hasta el 90 % del gesto. */ ads: number;
  /** Tiempo de sacar el arma (s) con manejo 50. */ draw: number;
  /** Recarga táctica base (s; se escala con el manejo como antes). */ reload: number;
  /** Factor de la recarga en vacío (corredera o cerrojo que hay que soltar). */ emptyMult: number;
}

export const GUNFEEL: Record<string, ClassFeel> = {
  pistol: { ads: 0.16, draw: 0.3, reload: 1.4, emptyMult: 1.12 },
  revolver: { ads: 0.19, draw: 0.36, reload: 2.3, emptyMult: 1 },
  smg: { ads: 0.21, draw: 0.38, reload: 1.8, emptyMult: 1.3 },
  rifle: { ads: 0.26, draw: 0.48, reload: 2.2, emptyMult: 1.3 },
  bullpup: { ads: 0.27, draw: 0.5, reload: 2.4, emptyMult: 1.25 },
  shotgun: { ads: 0.27, draw: 0.52, reload: 2.6, emptyMult: 1.2 },
  sniper: { ads: 0.42, draw: 0.62, reload: 2.6, emptyMult: 1.3 }, // (04/12: 2,9 → 2,6; en vacío pasaba de 4 s)
  lmg: { ads: 0.45, draw: 0.72, reload: 3.0, emptyMult: 1.2 }, // (04/12: 3,4 → 3,0; en vacío llegaba a 5 s)
  launcher: { ads: 0.45, draw: 0.7, reload: 3.2, emptyMult: 1 },
  harpoon: { ads: 0.42, draw: 0.72, reload: 3.4, emptyMult: 1.15 },
  flamethrower: { ads: 0.32, draw: 0.6, reload: 2.8, emptyMult: 1 },
};
const feel = (type: string) => GUNFEEL[type] ?? GUNFEEL.rifle;
const handling = (manejo: number) => 1.25 - Math.min(100, Math.max(0, manejo)) / 200; // 1,25 (torpe) … 0,75 (ágil)

/** Tiempo de apuntar (s) de una clase con su manejo, acotado a 0,15–0,50 s (brief de la tarea 13). */
export function adsTime(type: string, manejo: number): number {
  return Math.min(0.5, Math.max(0.15, feel(type).ads * handling(manejo)));
}
/** Velocidad del suavizado exponencial del apuntado que llega al 90 % del gesto en `t` segundos. */
export const adsRate = (t: number) => Math.LN10 / Math.max(0.05, t);
/** Tiempo de sacar el arma (s). */
export function drawTime(type: string, manejo: number): number {
  return feel(type).draw * handling(manejo);
}
/** Recarga con cargador (s): la táctica, o la de vacío con su factor (cartucho a cartucho, basculantes y portilla
 *  calculan la suya aparte). Mismo escalado por manejo que antes (1,35 − manejo/200). */
export function reloadTime(type: string, manejo: number, empty: boolean): number {
  return feel(type).reload * (1.35 - manejo / 200) * (empty ? feel(type).emptyMult : 1);
}

/** (notas de juego 04/12: «¿cómo pueden ser tan esponjas con escopetas, francotiradores y revólveres, que son más lentos
 *  por ser dañinos?») Contundencia por disparo de las clases lentas: el francotirador tumba a un soldado de un tiro al
 *  cuerpo y el revólver de dos o tres (su DPS queda a la altura de los fusiles, no por encima). */
export const PUNCH: Readonly<Record<string, number>> = { sniper: 1.5, revolver: 1.3, shotgun: 1.15, harpoon: 1.3 };
/** (notas 04/12: «las armas necesitan más retroceso, para hacer valer los accesorios y habilidades que lo controlan»)
 *  Escala general del retroceso de cámara (los accesorios y el manejo siguen multiplicando sobre esto). */
export const RECOIL_SCALE = 1.35;

/**
 * (notas 19/12: «al apuntar se levanta la mira de hierro pero el arma sigue en el mismo sitio»; «no hay apenas retroceso
 * real») Retroceso de CÁMARA al apuntar, estilo Call of Duty: la vista sube de verdad (desplaza el disparo) y el arma la
 * acompaña con su mira alineada. Antes, en ADS la cámara recibía el 65 % del de cadera (≈ 0,3–0,5° por disparo en pistola/fusil/
 * subfusil, ~2° en escopeta/francotirador, devuelto en ~0,1–0,2 s) y el arma cabeceaba 1,5–35°: todo el retroceso era visual.
 * - `pitch`: subida por disparo (rad) con control 1 (manejo 40, sin accesorios); se multiplica por el control del arma.
 * - `carry`: parte de cada subida que NO vuelve sola (queda en la mirada del jugador: hay que compensar bajando).
 * - `recover`: factor de la velocidad de vuelta del resto al apuntar (< 1: la ráfaga trepa antes de volver).
 */
export interface AdsCamKick { pitch: number; carry: number; recover: number }
const DEG = Math.PI / 180;
export const ADS_CAM_KICK: Readonly<Record<string, AdsCamKick>> = {
  pistol: { pitch: 1.8 * DEG, carry: 0.3, recover: 0.75 },
  revolver: { pitch: 2.6 * DEG, carry: 0.25, recover: 0.75 },
  smg: { pitch: 0.8 * DEG, carry: 0.35, recover: 0.6 },
  rifle: { pitch: 1.0 * DEG, carry: 0.35, recover: 0.6 },
  bullpup: { pitch: 0.95 * DEG, carry: 0.35, recover: 0.6 },
  lmg: { pitch: 0.85 * DEG, carry: 0.4, recover: 0.55 },
  shotgun: { pitch: 2.8 * DEG, carry: 0.2, recover: 0.8 },
  sniper: { pitch: 3.0 * DEG, carry: 0.2, recover: 0.8 },
  launcher: { pitch: 2.4 * DEG, carry: 0.2, recover: 0.8 },
  harpoon: { pitch: 2.0 * DEG, carry: 0.2, recover: 0.8 },
  flamethrower: { pitch: 0.05 * DEG, carry: 0, recover: 1 },
};
export function adsCamKick(type: string): AdsCamKick { return ADS_CAM_KICK[type] ?? ADS_CAM_KICK.rifle; }

/**
 * Subida de cámara de un disparo. `hip` = la de cadera de siempre (rad, ya con todos sus multiplicadores); `ctrl` =
 * control del arma (manejo, accesorios, calibre, armadura, contundencia de clase, patrón). Con `aim` 0 devuelve
 * exactamente la de cadera (no cambia); al apuntar mezcla hacia la de ADS. `carry` va a la mirada del jugador.
 */
export function camKickShot(type: string, aim: number, hip: number, ctrl: number): { spring: number; carry: number } {
  const a = Math.min(1, Math.max(0, aim)), k = adsCamKick(type);
  const total = hip * (1 - a) + k.pitch * ctrl * a;
  const carry = total * k.carry * a;
  return { spring: total - carry, carry };
}
/** Factor de la velocidad de vuelta del retroceso de cámara según el apuntado (1 en cadera). */
export function camRecoverFactor(type: string, aim: number): number {
  const a = Math.min(1, Math.max(0, aim));
  return 1 + (adsCamKick(type).recover - 1) * a;
}
