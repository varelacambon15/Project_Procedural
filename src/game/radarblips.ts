// Minirradar: qué enemigos se pintan y en qué punto del disco (puro, sin three ni DOM, para que el juego y las
// pruebas usen el mismo criterio). Solo salen los enemigos cercanos y a la altura del jugador: los de otra planta
// no se ven a través del techo.
// (24/12) Los enemigos NO salen por estar cerca: solo si algo los marca o los detecta (`contactShown`).
export const RADAR_RANGE = 30; // metros que abarca el disco
export const RADAR_FLOOR = 3; // diferencia máxima de altura (en metros) entre el jugador y un enemigo pintado
export const RADAR_MAX_BLIPS = 24;
export const RADAR_EDGE = 44; // radio del disco en %

export interface RadarContact { x: number; y: number; z: number; boss?: boolean; /** De nuestro lado (dron de escolta). */ ally?: boolean; /** Intensidad del punto (0–1): el sensor de latidos se apaga entre pulsos. */ fade?: number }
/** Lo que puede poner a un enemigo en el mapa. */
export interface ContactMarks { ally?: boolean; /** Marca de habilidad, súper, granada o equipamiento. */ marked?: boolean; /** Latido del sensor del arma. */ pulse?: boolean }
/** ¿Sale en el mapa? Los nuestros, siempre; un enemigo, solo marcado o detectado por el sensor. */
export const contactShown = (m: ContactMarks) => !!(m.ally || m.marked || m.pulse);
/** Apagado del punto del sensor según la fase del latido (0 recién detectado, 1 a punto de repetir). */
export const pulseFade = (phase: number) => 1 - 0.75 * Math.max(0, Math.min(1, phase)) ** 1.5;
/** Punto en porcentaje del disco (50/50 = jugador). */
export interface RadarBlip { left: number; top: number; boss: boolean; ally: boolean; alpha: number }

export const wrapPi = (a: number) => { let x = (a + Math.PI) % (Math.PI * 2); if (x < 0) x += Math.PI * 2; return x - Math.PI; };

/**
 * Enemigos que van al radar, en el orden recibido (máximo `max`): los cercanos (≤ `RADAR_RANGE`) y a la altura del
 * jugador. Sin proyectar; la planta de sala (E08) los pinta encima con su propia transformación.
 */
export function nearContacts(self: { x: number; y: number; z: number }, contacts: readonly RadarContact[], max = RADAR_MAX_BLIPS): RadarContact[] {
  const out: RadarContact[] = [], r2 = RADAR_RANGE * RADAR_RANGE;
  for (const c of contacts) {
    if (out.length >= max) break;
    const dx = c.x - self.x, dz = c.z - self.z;
    if (dx * dx + dz * dz > r2 || Math.abs(c.y - self.y) > RADAR_FLOOR) continue;
    out.push(c);
  }
  return out;
}

/**
 * Enemigos que van al radar, en el orden recibido (máximo `max`). `face` es la demarcación que queda arriba del disco
 * (el frente de cámara); la altura de cada contacto es la de sus pies sobre el suelo, sin la elevación de vuelo.
 */
export function radarBlips(self: { x: number; y: number; z: number }, face: number, contacts: readonly RadarContact[], max = RADAR_MAX_BLIPS): RadarBlip[] {
  const out: RadarBlip[] = [];
  for (const c of nearContacts(self, contacts, max)) {
    const dx = c.x - self.x, dz = c.z - self.z;
    const ang = wrapPi(Math.atan2(dx, -dz) - face), rho = Math.min(1, Math.hypot(dx, dz) / RADAR_RANGE) * RADAR_EDGE;
    out.push({ left: 50 + Math.sin(ang) * rho, top: 50 - Math.cos(ang) * rho, boss: !!c.boss, ally: !!c.ally, alpha: (0.55 + 0.45 * (1 - rho / RADAR_EDGE)) * (c.fade ?? 1) });
  }
  return out;
}
