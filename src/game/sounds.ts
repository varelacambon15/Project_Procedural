// Pack de sonidos por tipo de arma (assets/sonidos, ver su LEEME.md y manifest.json). Aquí solo está la selección
// (qué muestra suena y cuándo): sin dependencias del navegador, para poder probarla. La reproducción está en audio.ts.

export interface RecargaPaso { evento: string; archivo: string; en: number }
export interface RecargaVariante { id: string; pasos: RecargaPaso[] }
export interface TipoSonidos {
  disparo: string[]; silenciado?: string[]; grave?: string[]; lejano?: string[]; seco?: string[];
  recarga?: RecargaVariante[]; accion?: Record<string, string[]>; volumen_sugerido?: number;
}
export interface SoundManifest { tipos: Record<string, TipoSonidos>; efectos: Record<string, string[]> }

/** Tipos del juego que usan el pack (launcher y flamethrower siguen con la síntesis). El bullpup suena como fusil. */
export function soundType(type: string): string | null {
  if (type === "launcher" || type === "flamethrower") return null;
  return type === "bullpup" ? "rifle" : type;
}

/** Hash entero estable de una cadena (para fijar la variante de recarga de cada arma). */
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const pickOf = <T>(l: T[] | undefined, rand: () => number): T | null => (l && l.length ? l[Math.floor(rand() * l.length) % l.length] : null);

/**
 * Muestras silenciadas que no suenan a disparo con silenciador (E15). Medidas de las 27 del manifest con
 * `puente/herramientas/e15-audio.mjs` (espectro y envolvente; el oído no entra). Se excluyen las que «chillan»
 * (centroide de energía ≥ 2× la mediana de las silenciadas, 6,5 kHz: el sonido está casi todo por encima de 10 kHz)
 * y las que no son un disparo (cresta 5 dB por debajo de la mediana o pico después de 100 ms: ruido sostenido, sin
 * ataque). Las tres de pistola y escopeta son además las más fuertes del grupo (+7 a +14 dB(A) sobre la mediana):
 * el arma silenciada que «grita». Los archivos siguen en el pack; no se eligen ni se cargan.
 */
export const SILENCIADAS_ATIPICAS: Record<string, string> = {
  // Chillan (centroide, energía por encima de 10 kHz)
  "disparo/pistol/silenciado_gh_p226.ogg": "chilla: 6,6 kHz (2,0× la mediana), +7,2 dB(A), 23 % > 10 kHz",
  "disparo/shotgun/silenciado_gh_fp6.ogg": "chilla: 6,9 kHz (2,1×), +14,4 dB(A), 23 % > 10 kHz; trae otros dos golpes dentro (0,5 s y 0,9 s)",
  "disparo/lmg/silenciado_lsat.ogg": "chilla: 7,5 kHz (2,3×), 44 % > 10 kHz",
  "disparo/sniper/silenciado_ballista.ogg": "chilla: 8,6 kHz (2,6×), 42 % > 10 kHz, 0,52 s",
  "disparo/rifle/silenciado_m27.ogg": "chilla: 8,7 kHz (2,7×), 40 % > 10 kHz",
  "disparo/shotgun/silenciado_s12.ogg": "chilla: 12,8 kHz (3,9×), 66 % > 10 kHz, 0,44 s",
  // No es un disparo
  "disparo/pistol/silenciado_gh_pdw.ogg": "sin ataque: 350 ms de ruido sostenido (cresta 12,8 dB frente a 20,9 de mediana), pico a 318 ms, +13,6 dB(A)",
};

/** Muestras silenciadas que sí valen para el disparo con silenciador de un tipo. */
export const silencedOf = (t: TipoSonidos): string[] => (t.silenciado ?? []).filter((f) => !SILENCIADAS_ATIPICAS[f]);

/**
 * Muestras de un disparo: la principal (silenciada si hay bocacha silenciadora y el tipo la tiene), la capa grave y
 * la ganancia del tipo. null si el tipo no está en el pack.
 */
export function pickShot(m: SoundManifest, type: string, quiet: boolean, rand: () => number = Math.random, seed?: number) {
  const k = soundType(type), t = k ? m.tipos[k] : undefined;
  if (!t) return null;
  const sil = silencedOf(t);
  // Con semilla: siempre la misma grabación para la misma arma (antes, una distinta en cada disparo)
  const list = quiet && sil.length ? sil : t.disparo;
  const main = seed !== undefined && list.length ? list[(seed >>> 0) % list.length] : pickOf(list, rand);
  if (!main) return null;
  return { main, grave: quiet ? null : pickOf(t.grave, rand), gain: t.volumen_sugerido ?? 0.7, quiet: quiet && sil.length > 0 };
}

/** Variante de recarga fija de un arma (por su semilla o id): siempre la misma para la misma arma. */
export function pickReload(m: SoundManifest, type: string, seed: number | string): RecargaVariante | null {
  const k = soundType(type), vs = k ? m.tipos[k]?.recarga : undefined;
  if (!vs?.length) return null;
  const h = typeof seed === "number" ? seed >>> 0 : hashStr(seed);
  return vs[h % vs.length];
}

/**
 * Sonidos del ciclo entre disparos según la acción del arma: cerrojo, bombeo, corredera o martillo. Se buscan en el
 * propio tipo y, si no los tiene (p. ej. una pistola de cerrojo), en cualquier tipo que sí los tenga.
 */
export function cycleKind(action: string | undefined, fireMode: string, type: string): string | null {
  if (action === "cerrojo" || fireMode === "bolt") return "cerrojo";
  if (action === "bombeo" || fireMode === "pump") return "bombeo";
  if (action === "revolver_simple") return "martillo";
  if (type === "revolver") return null; // (doble acción: el martillo va con el propio disparo)
  return null;
}
export function cycleSounds(m: SoundManifest, type: string, kind: string): string[] {
  const k = soundType(type), own = k ? m.tipos[k]?.accion?.[kind] : undefined;
  if (own?.length) return own;
  for (const t of Object.values(m.tipos)) if (t.accion?.[kind]?.length) return t.accion[kind];
  return [];
}

/**
 * Disparo ajeno (el clon en la cacería) según a cuántos metros del oído suena. Cerca, la misma muestra que oye el
 * jugador (seca, con transitorio); lejos, el eco de distancia `lejano` del pack, que hasta ahora solo sonaba en la
 * mini torreta. Entre `cerca` y `lejos` suenan las dos en mezcla de igual potencia (sin salto de volumen ni de timbre).
 * Si el tipo no tiene `lejano`, siempre suena la muestra seca. `rolloff` es la caída por distancia del posicional.
 *
 * Niveles medidos decodificando el pack (puente/herramientas/medir-sonidos.mjs, RMS de los 100 ms más fuertes): los
 * `lejano` traen 7-20 dB menos de nivel que los `disparo` de su tipo, por eso el eco lleva ganancia 3 y no ~0,5. Con
 * eso, el disparo lejano suena +1…+10 dB por encima de la seca atenuada de antes, un eco solo no pasa de −6 dBFS de pico
 * a 24 m y el volumen no sube al alejarse.
 */
export const REMOTE_SHOT = { cerca: 10, lejos: 24, gain: 0.55, ecoGain: 3, ecoRolloff: 0.5 } as const;
/** El eco de pistola y revólver (la misma grabación) viene 17-20 dB por debajo de su seca, frente a 7-14 dB en los demás tipos. */
const ECO_NIVEL: Record<string, number> = { pistol: 4, revolver: 4 };
export interface RemoteShot { main: string | null; mainGain: number; eco: string | null; ecoGain: number; rolloff: number; rate: number }
export function pickRemoteShot(m: SoundManifest, type: string, dist: number, rand: () => number = Math.random): RemoteShot | null {
  const k = soundType(type), t = k ? m.tipos[k] : undefined;
  if (!k || !t) return null;
  const fase = Math.min(1, Math.max(0, (dist - REMOTE_SHOT.cerca) / (REMOTE_SHOT.lejos - REMOTE_SHOT.cerca))) * Math.PI / 2; // 0 cerca → π/2 lejos
  const seco = pickOf(t.disparo, rand), eco = t.lejano?.length ? pickOf(t.lejano, rand) : null;
  // Sin eco en el pack la seca no se apaga al lejos
  const secoGain = REMOTE_SHOT.gain * (eco ? Math.cos(fase) : 1), main = seco && (!eco || fase < Math.PI / 2) ? seco : null;
  return {
    main, mainGain: main ? secoGain : 0,
    eco: eco && fase > 0 ? eco : null, ecoGain: eco && fase > 0 ? REMOTE_SHOT.ecoGain * Math.pow(10, (ECO_NIVEL[k] ?? 0) / 20) * Math.sin(fase) : 0,
    rolloff: REMOTE_SHOT.ecoRolloff, rate: 0.97 + rand() * 0.06, // (pack: variación de tono de ±3-4 % por disparo)
  };
}

/** Todos los archivos de un tipo (para cargarlos de una vez, al equipar un arma de ese tipo). */
export function filesOfType(m: SoundManifest, type: string): string[] {
  const k = soundType(type), t = k ? m.tipos[k] : undefined;
  if (!t) return [];
  const out = [...t.disparo, ...silencedOf(t), ...(t.grave ?? []), ...(t.lejano ?? []), ...(t.seco ?? []),
    ...(t.recarga ?? []).flatMap((v) => v.pasos.map((p) => p.archivo)), ...Object.values(t.accion ?? {}).flat()];
  return [...new Set(out)];
}
