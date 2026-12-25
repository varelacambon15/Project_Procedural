// Mezclas de grabaciones (assets/sonidos/mezcla, hechas con tools/mezcla-sonidos.py): menús, botín, avisos, puertas, voces
// de los enemigos y sucesos de sala. El usuario no quiere sonidos «de píxel» ni «de IA»: aquí no se calcula ninguna onda.
// Si una toma no está cargada todavía, se pide y se calla; no hay pitido de repuesto.
import tabla from "../data/mezclas.json";

export type MezclaId = keyof typeof tabla;
export interface Ficha { /** Tomas. */ n: number; /** Duración de la más larga (s). */ seg: number; /** Parte de la energía que es nota pura (0..1). */ nota: number; /** Cuánto más fuerte acaba que empieza. */ sube: number }
export const MEZCLAS: Readonly<Record<MezclaId, Ficha>> = tabla;
export const esMezcla = (id: string): id is MezclaId => id in MEZCLAS;
export const archivosDe = (id: MezclaId) => Array.from({ length: MEZCLAS[id].n }, (_, k) => `mezcla/${id}_${k}.ogg`);
let lee: (f: string) => AudioBuffer | null = () => null;
/** De dónde salen los búferes (audio.ts pone su cargador de muestras). */
export function ponLector(f: typeof lee) { lee = f; }
/** Una toma al azar entre las cargadas (y pide las que falten), o null. */
export function mezcla(id: MezclaId, azar: () => number = Math.random): AudioBuffer | null {
  const hay: AudioBuffer[] = []; for (const f of archivosDe(id)) { const b = lee(f); if (b) hay.push(b); }
  return hay.length ? hay[Math.floor(azar() * hay.length)] : null;
}
/** Lo que tiene que sonar a la primera: menús, mecanismos, botín, impactos, puertas y avisos de ataque. */
export const DE_ENTRADA = (Object.keys(MEZCLAS) as MezclaId[]).filter((k) => !/^(voz|suceso|secreto)\./.test(k)).flatMap(archivosDe);
