// Ajustes del jugador (se guardan). Sin dibujo: el resto del juego los lee y se suscribe a cambios.
/**
 * Calidad gráfica: Bajo (sin postprocesado ni sombras, 3/4 de resolución), Medio (tono, bloom a media resolución,
 * viñeta y sombras simples), Alto (todo el postprocesado y sombras suaves) o Ultra (superresolución, MSAA y sombras
 * finas en cada fotograma). Resolución y sombras por nivel: `gfx.ts`; postprocesado: `postPlan`.
 */
export type Quality = "low" | "medium" | "high" | "ultra";
export const QUALITIES: Quality[] = ["low", "medium", "high", "ultra"];
export interface Settings {
  sensitivity: number;   // multiplicador de la sensibilidad del ratón/mando
  fov: number;           // campo de visión (grados)
  damageNumbers: boolean;
  screenShake: boolean;
  /** Daño recibido (15/12): cuñas que señalan de dónde viene el golpe en el borde de la pantalla. */ hitArrows: boolean;
  /** Avisos cortos la primera vez que aparece cada mecánica (tips.ts). */ tips: boolean;
  /** 4d (04/12): vibración del mando al disparar, recibir daño, explosiones y aterrizajes fuertes. */ padRumble: boolean;
  impactFx: boolean;     // marcas y chispas de impacto
  volume: number;        // 0..1
  music: number;         // 0..1, sobre el volumen general
  arms: boolean;         // brazos low-poly en primera persona
  night: boolean;        // campo de tiro de noche con neón (si no, de día)
  bloom: boolean;
  /** Escala de resolución del render (1 = nativa; menos = más rápido en equipos flojos). */ renderScale: number;
  /** Calidad gráfica (Bajo/Medio/Alto/Ultra), ver `Quality`. */ quality: Quality;
  /** Contador de fotogramas por segundo en pantalla. */ showFps: boolean;        // resplandor del neón y de los fogonazos (postproceso)
  /** Mapa 2D de la sala/zona actual arriba a la derecha (false = el minirradar de siempre). */ minimap: boolean;
  /** Destellos (12/12): atenúa fogonazos, brillos de impacto, velo de daño, estrobos, parpadeos y grano. Activado por defecto. */
  reduceFlash: boolean;
  /** Violencia gráfica (15/12): `false` = normal; `true` = reducida (los despedazamientos se sustituyen por desvanecer). */
  goreReduced: boolean;
  mapV: number;          // versión del mapa (migración de ajustes)
  /** Registro de sesión (solo con el modo desarrollador): capturas y notas para revisar después. */ sessionLog: boolean;
  dev: boolean;          // modo desarrollador: todos los súperes y su carga, y atajos para probar
  /** Tarea 1: físicas con Rapier (ragdolls, explosiones y objetos sueltos). Sin fijar, encendidas. */ physics?: boolean;
  sprintToggle: boolean; // correr: pulsar para activar/desactivar (si no, mantener)
  aimToggle: boolean;    // apuntar: pulsar para activar/desactivar
  crouchToggle: boolean; // agacharse: pulsar para activar/desactivar
  invertY: boolean;      // invertir el eje vertical de la cámara
  adsSens: number;       // sensibilidad al apuntar (multiplicador)
  padSens: number;       // sensibilidad del mando (multiplicador, sobre la general)
  /** Nombre del jugador (el asistente del hall te saluda con él). */ playerName: string;
  /** Voz del asistente del hall (síntesis de voz del navegador). */ botVoice: boolean;
  binds: Record<string, string>; // teclas del teclado por acción (código de tecla)
  padBinds: Record<string, number>; // botones del mando por acción
}
const KEY = "pp.settings";
/** Defecto: Medio en PC, Bajo en táctil (body.touch; si aún no se ha tocado la pantalla, por puntero grueso). */
function defaultQuality(): Quality {
  try {
    const bodyTouch = typeof document !== "undefined" && !!document.body?.classList?.contains("touch");
    const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches && typeof navigator !== "undefined" && (navigator.maxTouchPoints ?? 0) > 0;
    return bodyTouch || coarse ? "low" : "medium";
  } catch { return "medium"; }
}
const DEFAULTS: Settings = { sensitivity: 1, fov: 75, damageNumbers: true, screenShake: true, hitArrows: true, tips: true, padRumble: true, impactFx: true, volume: 0.8, music: 0.5, arms: true, night: false, bloom: true, renderScale: 1, quality: defaultQuality(), showFps: false, minimap: true, reduceFlash: true, goreReduced: false, mapV: 2, dev: false, sessionLog: false, sprintToggle: false, aimToggle: false, crouchToggle: false, invertY: false, adsSens: 1, padSens: 1, playerName: "", botVoice: true, binds: {}, padBinds: {} };
const listeners = new Set<(s: Settings) => void>();

/** Ajustes guardados con algo dañado: cada valor que no sea del tipo que toca vuelve al suyo por defecto (un `fov` ilegible dejaba la cámara en NaN). */
export function cleanSettings(raw: unknown): Partial<Settings> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, unknown> = { ...raw }, def = DEFAULTS as unknown as Record<string, unknown>;
  for (const [k, d] of Object.entries(def)) {
    if (!(k in out)) continue;
    const v = out[k], ok = typeof d === "object" ? !!v && typeof v === "object" && !Array.isArray(v) : typeof v === typeof d && (typeof v !== "number" || Number.isFinite(v));
    if (!ok || (k === "quality" && !QUALITIES.includes(v as Quality))) delete out[k];
  }
  return out as Partial<Settings>;
}

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = cleanSettings(JSON.parse(raw));
      // Mapa 2 (claro): la noche deja de ser lo predeterminado; quien la tenía guardada pasa una vez al día
      if (s.mapV !== 2) { s.night = false; s.mapV = 2; try { localStorage.setItem(KEY, JSON.stringify({ ...DEFAULTS, ...s })); } catch { /* */ } }
      return { ...DEFAULTS, ...s };
    }
  } catch { /* sin almacenamiento */ }
  return { ...DEFAULTS };
}
export const settings: Settings = load();
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  settings[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* sin almacenamiento */ }
  for (const f of listeners) f(settings);
}
/** Sustituye todos los ajustes (al cargar una partida). */
export function replaceSettings(s: Partial<Settings>) { Object.assign(settings, DEFAULTS, cleanSettings(s)); try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* */ } for (const f of listeners) f(settings); }
export const onSettings = (f: (s: Settings) => void) => listeners.add(f);
