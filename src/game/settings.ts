import { FPS_MAX, type FpsMax } from "./ritmo";
// Ajustes del jugador (se guardan). Sin dibujo: el resto del juego los lee y se suscribe a cambios.
import { ASSIST_LEVELS, type AssistLevel } from "./aimassist";
/**
 * Calidad gráfica: Bajo (sin postprocesado ni sombras, 3/4 de resolución), Medio (tono, bloom a media resolución,
 * viñeta y sombras simples), Alto (todo el postprocesado y sombras suaves) o Ultra (superresolución, MSAA y sombras
 * finas en cada fotograma). Resolución y sombras por nivel: `gfx.ts`; postprocesado: `postPlan`.
 */
export type Quality = "low" | "medium" | "high" | "ultra";
export const QUALITIES: Quality[] = ["low", "medium", "high", "ultra"];
/** Daltonismo: cambia los colores con significado (no la pantalla entera); ver `colorblind.ts`. */
export type ColorMode = "off" | "protan" | "deutan" | "tritan";
export const COLOR_MODES: ColorMode[] = ["off", "protan", "deutan", "tritan"];
/** Tamaño del texto de los menús y del HUD (1 = el de siempre). */
export type TextSize = 1 | 1.15 | 1.3;
export const TEXT_SIZES: TextSize[] = [1, 1.15, 1.3];
/** Tamaño del HUD de combate (vida, munición, radar, equipo y objetivo); 0,85 es el que viene puesto. */
export const HUD_SIZES = [0.7, 0.85, 1, 1.15] as const;
export type HudSize = (typeof HUD_SIZES)[number];
/** Dificultad de la partida, para todos los modos: 0 normal, 1 difícil, 2 pesadilla. */
export type Dificultad = 0 | 1 | 2; export const DIFICULTADES: readonly Dificultad[] = [0, 1, 2];
/** Por cuánto se multiplica el daño que hacen los enemigos en cada una. */ export const DANO_DIF = [1, 1.25, 1.55] as const;
export interface Settings {
  /** Se elige en Ajustes, no en cada modo. */ dificultad: Dificultad;
  /** Tope de fotogramas por segundo (0 = sin tope); en móvil, 60 de primeras: menos calor y ritmo parejo. */ fpsMax: FpsMax;
  /** Baja un poco la resolución si el equipo no llega (`ritmo.ts`). */ autoRes: boolean;
  sensitivity: number;   // multiplicador de la sensibilidad del ratón/mando
  fov: number;           // campo de visión (grados)
  damageNumbers: boolean;
  /** Sacudidas de la cámara: 0 = nada, 1 = las de siempre (hasta el 23/12 era un sí/no: `migrateSettings`). */ screenShake: number;
  /** Daño recibido (15/12): cuñas que señalan de dónde viene el golpe en el borde de la pantalla. */ hitArrows: boolean;
  /** Avisos cortos la primera vez que aparece cada mecánica (tips.ts). */ tips: boolean;
  /** 4d (04/12): vibración del mando al disparar, recibir daño, explosiones y aterrizajes fuertes. */ padRumble: boolean;
  impactFx: boolean;     // marcas y chispas de impacto
  volume: number;        // 0..1
  music: number;         // 0..1, sobre el volumen general
  night: boolean;        // campo de tiro de noche con neón (si no, de día)
  bloom: boolean;
  /** Escala de resolución del render (1 = nativa; menos = más rápido en equipos flojos). */ renderScale: number;
  /** Calidad gráfica (Bajo/Medio/Alto/Ultra), ver `Quality`. */ quality: Quality;
  /** Contador de fotogramas por segundo en pantalla. */ showFps: boolean;        // resplandor del neón y de los fogonazos (postproceso)
  /** Mapa 2D de la sala/zona actual arriba a la derecha (false = el minirradar de siempre). */ minimap: boolean; /** Marcador flotante del objetivo. Apagado de fábrica (24/12): se guía con el escenario. */ objMarker: boolean;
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
  /** Sensibilidad según los aumentos de la mira puesta, sobre `adsSens` (1 = la de siempre): sin aumentos, 2–4× y 5× o más. */
  zoomSens1: number; zoomSens2: number; zoomSens6: number;
  /** Zona muerta interior de cada stick del mando (0–0,5 del recorrido). */ padDeadL: number; padDeadR: number;
  /** Con mando, cursor libre en los menús (a lo Destiny; el usuario, 24/12: «no lo cambies, me gusta arrastrar las armas»). Apagado, el stick salta de botón en botón. */ padCursor: boolean;
  colorblind: ColorMode; textSize: TextSize; hudSize: HudSize;
  padSens: number;       // sensibilidad del mando (multiplicador, sobre la general)
  /** Sensibilidad del mando al apuntar (sobre `padSens`; la de cada mira se sigue aplicando). */ padAdsSens: number;
  /** Ayuda al apuntado con mando o táctil: freno, seguimiento y tirón al empezar a apuntar (aimassist.ts). */ aimAssist: AssistLevel;
  /** Nombre del jugador (el asistente del hall te saluda con él). */ playerName: string;
  /** Voz del asistente del hall (síntesis de voz del navegador). */ botVoice: boolean;
  binds: Record<string, string>; // teclas del teclado por acción (código de tecla)
  padBinds: Record<string, number>; // botones del mando por acción
}
const KEY = "pp.settings";
/** ¿Es la primera vez que se abre? (no hay ajustes guardados) */ export const sinAjustes = (() => { try { return !localStorage.getItem(KEY); } catch { return false; } })();
/** Defecto: Medio en PC, Bajo en táctil (body.touch; si aún no se ha tocado la pantalla, por puntero grueso). */
function defaultQuality(): Quality {
  try {
    const bodyTouch = typeof document !== "undefined" && !!document.body?.classList?.contains("touch");
    const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches && typeof navigator !== "undefined" && (navigator.maxTouchPoints ?? 0) > 0;
    return bodyTouch || coarse ? "low" : "medium";
  } catch { return "medium"; }
}
const DEFAULTS: Settings = { dificultad: 0, sensitivity: 1, fov: 75, damageNumbers: true, screenShake: 1, hitArrows: true, tips: true, padRumble: true, padCursor: true, objMarker: false, impactFx: true, volume: 0.8, music: 0.5, night: false, bloom: true, renderScale: 1, quality: defaultQuality(), fpsMax: defaultQuality() === "low" ? 60 : 0, autoRes: true, showFps: false, minimap: true, reduceFlash: true, goreReduced: false, mapV: 2, dev: false, sessionLog: false, sprintToggle: false, aimToggle: false, crouchToggle: false, invertY: false, adsSens: 1, zoomSens1: 1, zoomSens2: 1, zoomSens6: 1, padSens: 1, padAdsSens: 1, aimAssist: "normal", padDeadL: 0.16, padDeadR: 0.16, colorblind: "off", textSize: 1, hudSize: 0.85, playerName: "", botVoice: true, binds: {}, padBinds: {} };
/** Límites de cada número (los mismos que ofrece su deslizador). */
export const RANGES = {
  sensitivity: [0.3, 2.5], fov: [60, 100], volume: [0, 1], music: [0, 1], renderScale: [0.5, 1], screenShake: [0, 1],
  adsSens: [0.3, 2], zoomSens1: [0.3, 2], zoomSens2: [0.3, 2], zoomSens6: [0.3, 2], padSens: [0.3, 2], padAdsSens: [0.3, 2], padDeadL: [0, 0.5], padDeadR: [0, 0.5],
} as const satisfies Partial<Record<keyof Settings, readonly [number, number]>>;
const CHOICES: Partial<Record<keyof Settings, readonly unknown[]>> = { dificultad: DIFICULTADES, quality: QUALITIES, colorblind: COLOR_MODES, textSize: TEXT_SIZES, hudSize: HUD_SIZES, fpsMax: FPS_MAX, aimAssist: ASSIST_LEVELS };

/**
 * Ajustes completos a partir de un guardado cualquiera: pone lo que falte, pasa lo antiguo a su forma nueva y cambia
 * por el valor de siempre lo que esté dañado (tipo equivocado, `null`, opción inexistente). Lo válido no se toca.
 */
export function migrateSettings(raw: unknown): Settings {
  const s = (raw && typeof raw === "object" && !Array.isArray(raw) ? { ...raw } : {}) as Record<string, unknown>;
  // Las sacudidas eran un sí/no: el sí es el 100 % y el no, el 0 %
  if (typeof s.screenShake === "boolean") s.screenShake = s.screenShake ? 1 : 0;
  const out = { ...DEFAULTS, ...s, binds: {}, padBinds: {} } as unknown as Record<string, unknown>;
  for (const [k, def] of Object.entries(DEFAULTS) as [keyof Settings, unknown][]) {
    const v = s[k], range = (RANGES as Partial<Record<keyof Settings, readonly [number, number]>>)[k];
    if (k === "binds" || k === "padBinds") {
      const type = k === "binds" ? "string" : "number";
      out[k] = Object.fromEntries(Object.entries(v && typeof v === "object" && !Array.isArray(v) ? v : {}).filter(([, b]) => typeof b === type));
    } else if (typeof v !== typeof def || (typeof v === "number" && !Number.isFinite(v)) || (CHOICES[k] && !CHOICES[k].includes(v))) out[k] = def;
    else if (range) out[k] = Math.max(range[0], Math.min(range[1], v as number));
  }
  if ("physics" in s && typeof s.physics !== "boolean") delete out.physics;
  return out as unknown as Settings;
}

/** Multiplicador de la mira al apuntar según sus aumentos: 1× (hasta 1,8), 2–4× (hasta 4,75) y 5× o más. */
export type ZoomSensKey = "zoomSens1" | "zoomSens2" | "zoomSens6";
export const zoomSensKey = (zoom: number): ZoomSensKey => (zoom < 1.8 ? "zoomSens1" : zoom < 4.75 ? "zoomSens2" : "zoomSens6");
/**
 * Por cuánto se multiplica el giro mientras se apunta (`aimT` 0 → 1). El juego ya frena el giro en proporción a los
 * aumentos; encima van la sensibilidad al apuntar y la de esa mira. Con todo a 1 el resultado es el de siempre, exacto.
 */
export function lookScale(s: Pick<Settings, "adsSens" | ZoomSensKey>, zoom: number, aimT: number): number {
  return (1 - aimT * (1 - 1 / Math.max(1.5, zoom))) * (1 + (s.adsSens * s[zoomSensKey(zoom)] - 1) * aimT);
}

/** Grados que se ven de lado a lado con ese campo de visión (que es el de arriba abajo) en la pantalla actual. */
export const sideFov = (fov: number, aspect: number) => Math.round((2 * Math.atan(Math.tan((fov * Math.PI) / 360) * aspect) * 180) / Math.PI);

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
      const s = JSON.parse(raw) ?? {};
      // Mapa 2 (claro): la noche deja de ser lo predeterminado; quien la tenía guardada pasa una vez al día
      if (s.mapV !== 2) { s.night = false; s.mapV = 2; try { localStorage.setItem(KEY, JSON.stringify({ ...DEFAULTS, ...s })); } catch { /* */ } }
      return migrateSettings(s);
    }
  } catch { /* sin almacenamiento o guardado ilegible */ }
  return { ...DEFAULTS };
}
export const settings: Settings = load();
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  settings[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* sin almacenamiento */ }
  for (const f of listeners) f(settings);
}
/** Lo que depende de la persona y de su mando o pantalla, no de la partida: cargar una partida guardada no lo cambia. */
const PERSONAL = ["sensitivity", "adsSens", "zoomSens1", "zoomSens2", "zoomSens6", "padSens", "padAdsSens", "aimAssist", "padDeadL", "padDeadR", "fov", "screenShake", "reduceFlash", "colorblind", "textSize", "hudSize"] as const satisfies (keyof Settings)[];
/** Sustituye los ajustes (al cargar una partida). En un equipo sin ajustes propios valen todos los de la partida. */
export function replaceSettings(s: Partial<Settings>) {
  let own = false; try { own = !!localStorage.getItem(KEY); } catch { /* */ }
  const mine = own ? Object.fromEntries(PERSONAL.map((k) => [k, settings[k]])) : {};
  Object.assign(settings, migrateSettings(s), mine);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* */ }
  for (const f of listeners) f(settings);
}
export const onSettings = (f: (s: Settings) => void) => listeners.add(f);
