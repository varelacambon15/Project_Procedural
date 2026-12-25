// Ambiente sonoro por sitio (datos y reglas puras, sin Web Audio): qué capas suenan en cada tema, cómo cambian según el
// tamaño, el tipo de sala y si está en combate o despejada, qué sucesos sueltos salen, de dónde salen y qué
// absorbe el sonido en cada sitio. Las recetas están en ambsynth.ts, la acústica en acoustics.ts y quien lo hace sonar
// es ambience.ts. Niveles medidos con el navegador (ver docs/audio-ambiente-informe.md); nadie lo ha oído.
import { volumeOf, type Finish, type Space } from "./acoustics";
import { HALL as MEDIDAS } from "./sitios";
import type { EventId, TextureId } from "./ambsynth";

export type AmbId = "datacore" | "foundry" | "labyrinth" | "arena" | "biolab" | "archive" | "reactor" | "skyline" | "nexus" | "citadel"
  | "hall" | "command" | "range" | "night" | "city" | "survival" | "shaft";
/** Papel de cada capa: aire de la sala, maquinaria, lo que le da vida y la tensión del combate. */
export type Role = "aire" | "maquina" | "vida" | "tension";
/** Momento de la sala: explorando, con enemigos cerca, peleando o ya despejada. */
export type Mood = "calma" | "alerta" | "combate" | "limpia";
export type RoomType = "sala" | "pasillo" | "botin" | "jefe" | "cabina" | "exterior";

export interface BedLayer {
  role: Role; tex: TextureId; /** Nivel (dB) sobre la referencia de la textura. */ db: number; rate?: number;
  filter?: { type: "lowpass" | "highpass" | "bandpass"; f: number; q?: number };
  /** Vaivén lento: del filtro (en octavas) o del nivel (0..1). */ lfo?: { hz: number; depth: number; on: "filtro" | "nivel" };
}
/** Suceso suelto: peso, nivel (dB sobre la referencia) y desde dónde suena. */
export interface EventDef { id: EventId; w: number; db?: number; at?: "pared" | "techo" | "suelo" | "lejos" }
export interface Ambience {
  finish: Finish; open?: boolean;
  /** Ajuste del conjunto (dB) para que cada sitio quede en su nivel (−36 a −42 LUFS): sale de medir. */ trim: number;
  layers: BedLayer[]; events: EventDef[];
  /** Segundos entre sucesos, explorando. */ every: [number, number];
  /** Con qué responde la sala a una explosión, además de crujir. */ debris: EventId;
}
const L = (role: Role, tex: TextureId, db: number, o: Omit<BedLayer, "role" | "tex" | "db"> = {}): BedLayer => ({ role, tex, db, ...o });
const lp = (f: number, q = 0.7) => ({ type: "lowpass" as const, f, q }), bp = (f: number, q = 0.7) => ({ type: "bandpass" as const, f, q }), hp = (f: number, q = 0.7) => ({ type: "highpass" as const, f, q });
const ev = (id: EventId, w: number, at: EventDef["at"] = "pared", db = 0): EventDef => ({ id, w, at, db });
/** Tensión: la misma capa para todos, afinada (y así más grave o más nerviosa) según el sitio. */
const tense = (rate: number, db = -4) => L("tension", "tension", db, { rate, filter: lp(520) });

export const AMBIENCES: Record<AmbId, Ambience> = {
  // Centro de datos: ventiladores de armario, transformador y relés
  datacore: { finish: "servidores", trim: -5, every: [3, 7], debris: "chispas",
    layers: [L("aire", "ventiladores", 0, { lfo: { hz: 0.05, depth: 0.18, on: "nivel" } }), L("maquina", "zumbido", -4), L("vida", "electrico", 7, { filter: hp(900) }), tense(1.06)],
    events: [ev("rele", 4), ev("datos", 3, "pared", -8), ev("maquina", 2), ev("chispas", 1.5), ev("vapor", 1, "techo", -3), ev("golpe", 1, "lejos"), ev("crujido", 0.6, "techo")] },
  // Fundición: horno, cinta y yunques
  foundry: { finish: "chapa", trim: -2.5, every: [3, 6.5], debris: "cascotes",
    layers: [L("aire", "horno", 0, { lfo: { hz: 0.07, depth: 0.25, on: "nivel" } }), L("maquina", "cinta", -5), L("vida", "grave", -5, { filter: lp(130) }), tense(0.94)],
    events: [ev("martillo", 3, "lejos", 3), ev("colada", 2.5), ev("golpe", 2.5), ev("vapor", 2), ev("tuberia", 1.5, "techo"), ev("crujido", 1.5, "techo"), ev("maquina", 1.5), ev("lata", 0.8, "suelo")] },
  // Laberinto: piedra, silencio y ecos que no se sabe de dónde vienen
  labyrinth: { finish: "piedra", trim: -2.5, every: [4.5, 10], debris: "piedras",
    layers: [L("aire", "piedra", 0), L("vida", "viento", -8, { filter: bp(520, 0.8), lfo: { hz: 0.04, depth: 0.5, on: "nivel" } }), L("maquina", "grave", -10, { filter: lp(70) }), tense(0.84)],
    events: [ev("eco", 3, "lejos", 3), ev("goteo", 3, "techo"), ev("piedras", 2, "suelo"), ev("rafaga", 2, "lejos"), ev("crujido", 1.5, "techo"), ev("porton", 1, "lejos", 3)] },
  // Circuito de combate: público en las gradas, focos y viento de estadio
  arena: { finish: "hormigon", open: true, trim: -3.5, every: [3.5, 7], debris: "cascotes",
    layers: [L("vida", "publico", 0, { lfo: { hz: 0.09, depth: 0.3, on: "nivel" } }), L("aire", "viento", -9, { filter: lp(700) }), L("maquina", "zumbido", -9), tense(1.12)],
    events: [ev("clamor", 4, "lejos", 4), ev("bocina", 1, "lejos", 1), ev("neon", 1.5), ev("golpe", 1), ev("rafaga", 1.5, "lejos"), ev("lata", 1, "suelo"), ev("chispas", 1)] },
  // Laboratorio: tanques que burbujean, bombas y vidrio
  biolab: { finish: "alicatado", trim: -4, every: [3, 6.5], debris: "vidrio",
    layers: [L("vida", "fluido", 0), L("aire", "aire", -7, { filter: bp(900, 0.5) }), L("maquina", "zumbido", -8), tense(1)],
    events: [ev("goteo", 4, "techo"), ev("burbujas", 4, "suelo"), ev("vapor", 2), ev("maquina", 2), ev("vidrio", 1.5), ev("tuberia", 1.2, "techo"), ev("rele", 1)] },
  // Archivo: papel, relojes y climatización
  archive: { finish: "archivo", trim: -7.5, every: [3.5, 7.5], debris: "libro",
    layers: [L("aire", "papel", 0), L("vida", "relojes", -7), L("maquina", "grave", -4, { filter: lp(190) }), tense(0.9)],
    events: [ev("pagina", 4, "pared", -2), ev("libro", 2, "suelo"), ev("crujido", 2, "techo"), ev("rele", 1), ev("maquina", 1), ev("porton", 0.8, "lejos"), ev("rafaga", 1, "techo", -3)] },
  // Reactor: pulso del núcleo, plasma y avisos lejanos
  reactor: { finish: "hormigon", trim: 0, every: [3.5, 7], debris: "chispas",
    layers: [L("maquina", "nucleo", 0), L("aire", "aire", -5, { filter: bp(480, 0.6) }), L("vida", "electrico", -8), tense(0.8)],
    events: [ev("vapor", 3), ev("alarma", 1.4, "lejos", 1), ev("tuberia", 2, "techo"), ev("chispas", 2), ev("crujido", 1.6, "techo"), ev("onda", 1.2, "lejos"), ev("golpe", 1), ev("goteo", 1, "techo")] },
  // Azoteas: viento, cables y la ciudad abajo
  skyline: { finish: "calle", open: true, trim: -4, every: [3, 7], debris: "lata",
    layers: [L("aire", "viento", 0), L("vida", "ciudad", -3, { filter: lp(1400) }), L("maquina", "zumbido", -14), tense(1.06)],
    events: [ev("rafaga", 4, "lejos", 2), ev("coche", 2, "lejos"), ev("cable", 1.8, "techo"), ev("neon", 1.5), ev("lata", 1.4, "suelo"), ev("sirena", 0.8, "lejos"), ev("golpe", 0.8)] },
  // Nexo: tonos de cristal en el vacío y ondas que llegan de lejos
  nexus: { finish: "vidrio", open: true, trim: -4, every: [3.5, 7.5], debris: "vidrio",
    layers: [L("vida", "vacio", 0), L("aire", "grave", -5, { filter: lp(160) }), L("maquina", "electrico", 0, { filter: hp(400) }), tense(1.19)],
    events: [ev("onda", 4, "lejos", 2), ev("datos", 2, "pared", -8), ev("eco", 1.6, "lejos"), ev("vidrio", 1.6), ev("chispas", 1), ev("rele", 1)] },
  // Ciudadela: el motor gigantesco, planchas y sirenas
  citadel: { finish: "blindaje", trim: -2.5, every: [3, 6.5], debris: "cascotes",
    layers: [L("maquina", "motor", 0), L("aire", "aire", -6, { filter: bp(420, 0.6) }), L("vida", "electrico", -9), tense(0.75)],
    events: [ev("porton", 2, "lejos", 3), ev("crujido", 2.5, "techo"), ev("golpe", 2), ev("maquina", 2), ev("sirena", 1, "lejos"), ev("vapor", 1.8), ev("tuberia", 1.2, "techo")] },
  // Hall: climatización y poco más (manda la música y la radio)
  hall: { finish: "tratada", trim: -4, every: [7, 15], debris: "crujido",
    layers: [L("aire", "aire", 0, { filter: bp(420, 0.5) }), L("maquina", "zumbido", -6)],
    events: [ev("rele", 2, "pared", -3), ev("maquina", 1.5, "pared", -3), ev("golpe", 1, "lejos", -3), ev("vapor", 1, "techo", -6), ev("datos", 1, "pared", -11)] },
  command: { finish: "tratada", trim: -6.5, every: [5, 11], debris: "crujido",
    layers: [L("aire", "ventiladores", 0), L("maquina", "zumbido", -5), L("vida", "electrico", 4, { filter: hp(1200) })],
    events: [ev("datos", 4, "pared", -7), ev("rele", 3), ev("maquina", 1, "pared", -3)] },
  // Campo de tiro de día: aire libre
  range: { finish: "calle", open: true, trim: -5, every: [6, 13], debris: "piedras",
    layers: [L("aire", "viento", 0, { filter: lp(1100) }), L("maquina", "grave", -6, { filter: lp(150) })],
    events: [ev("rafaga", 4, "lejos"), ev("lata", 1.5, "suelo"), ev("cable", 1, "techo"), ev("crujido", 1), ev("golpe", 0.8, "lejos")] },
  // Campo de tiro de noche: callejón con neones y asfalto mojado
  night: { finish: "calle", open: true, trim: -4.5, every: [4, 9], debris: "lata",
    layers: [L("aire", "ciudad", 0), L("vida", "lluvia", -11), L("maquina", "electrico", -10, { filter: lp(900) })],
    events: [ev("coche", 3, "lejos"), ev("neon", 3), ev("goteo", 2.5, "techo"), ev("lata", 1.2, "suelo"), ev("sirena", 1, "lejos"), ev("vapor", 1, "suelo"), ev("rafaga", 1, "lejos")] },
  // Distrito de la cacería del clon: calles entre edificios
  city: { finish: "calle", open: true, trim: -3.5, every: [3.5, 8], debris: "cascotes",
    layers: [L("aire", "ciudad", 0), L("vida", "viento", -6), L("maquina", "zumbido", -10), tense(0.94)],
    events: [ev("coche", 3, "lejos"), ev("rafaga", 2, "lejos"), ev("neon", 2.5), ev("sirena", 1, "lejos"), ev("vapor", 1.4, "suelo"), ev("lata", 1.6, "suelo"), ev("goteo", 1.6, "techo"), ev("golpe", 1.2)] },
  // Supervivencia: pabellón cerrado con gradas
  survival: { finish: "hormigon", trim: -3, every: [4, 8], debris: "cascotes",
    layers: [L("aire", "aire", 0, { filter: bp(360, 0.5) }), L("vida", "publico", -5, { filter: lp(1300) }), L("maquina", "zumbido", -6), tense(1)],
    events: [ev("clamor", 2, "lejos", 2), ev("golpe", 2), ev("crujido", 2, "techo"), ev("neon", 1.5), ev("maquina", 1.5), ev("porton", 1, "lejos", 2), ev("chispas", 1)] },
  // Cabina del ascensor en marcha
  shaft: { finish: "cabina", trim: 0, every: [2, 4.5], debris: "crujido",
    layers: [L("maquina", "cabina", 0), L("aire", "viento", -9, { filter: bp(300, 0.8) }), tense(0.89, -7)],
    events: [ev("crujido", 3, "techo"), ev("cable", 3, "techo"), ev("golpe", 2, "techo"), ev("rele", 1.5), ev("chispas", 0.8, "techo")] },
};
export const AMB_IDS = Object.keys(AMBIENCES) as AmbId[];
/** Tema de incursión → ambiente (uno desconocido suena como el nexo). */
export const ambOfTheme = (theme: string): AmbId => (theme in AMBIENCES ? (theme as AmbId) : "nexus");

/** Ajuste por papel (dB) según el momento. En combate calla lo pequeño y entra la tensión; despejada, la máquina se apaga. */
export const MOOD_DB: Record<Mood, Record<Role, number>> = {
  calma: { aire: 0, maquina: 0, vida: 0, tension: -60 },
  alerta: { aire: 0, maquina: 0, vida: -3, tension: -9 },
  combate: { aire: -3, maquina: 1, vida: -7, tension: 0 },
  limpia: { aire: 0, maquina: -7, vida: 0, tension: -60 },
};
/** Cuánto se espacian los sucesos en cada momento (peleando apenas salen: no deben confundirse con un aviso). */
export const MOOD_PACE: Record<Mood, number> = { calma: 1, alerta: 1.5, combate: 3, limpia: 1.15 };
const TYPE_DB: Record<RoomType, Record<Role, number>> = {
  sala: { aire: 0, maquina: 0, vida: 0, tension: 0 },
  pasillo: { aire: 1, maquina: -5, vida: -5, tension: -2 },   // se oye la corriente; la sala queda detrás
  botin: { aire: -1, maquina: -4, vida: -1, tension: -60 },   // sala tranquila
  jefe: { aire: -2, maquina: 2, vida: -4, tension: 1.5 },
  cabina: { aire: 0, maquina: 0, vida: 0, tension: 0 },
  exterior: { aire: 0, maquina: 0, vida: 0, tension: 0 },
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/**
 * Tamaño de la sala en −1 (cuarto) … +1 (nave), por volumen. En una sala pequeña la maquinaria está encima; en una
 * grande gana el aire y todo lo demás queda más lejos (y con menos agudos).
 */
export const sizeOf = (s: Space) => clamp(Math.log10(volumeOf(s) / 3000) / 0.75, -1, 1);
export interface BedMix { db: Record<Role, number>; /** Corte de agudos del conjunto (Hz). */ cutoff: number }
export function bedMix(type: RoomType, mood: Mood, space: Space): BedMix {
  const k = sizeOf(space), m = MOOD_DB[mood], t = TYPE_DB[type];
  const size: Record<Role, number> = { aire: 1.5 * k, maquina: -2 * k, vida: -1 * k, tension: 0 };
  const db = {} as Record<Role, number>;
  for (const r of ["aire", "maquina", "vida", "tension"] as Role[]) db[r] = m[r] + t[r] + size[r];
  return { db, cutoff: Math.round((type === "pasillo" ? 3400 : 7000) * Math.pow(2, -0.5 * k)) };
}
export const gainOf = (db: number) => (db <= -59 ? 0 : Math.pow(10, db / 20));

/** Sucesos que añade el estilo de la sala (o su atrezo temático) a los del tema. */
export const STYLE_EVENTS: Record<string, EventDef[]> = {
  pit: [ev("burbujas", 2, "suelo"), ev("vapor", 2, "suelo")], foso: [ev("vapor", 2, "suelo")], racks: [ev("rele", 3), ev("datos", 2, "pared", -8)], datahall: [ev("rele", 3), ev("datos", 2, "pared", -8)],
  pipes: [ev("vapor", 4), ev("goteo", 3, "techo"), ev("tuberia", 3, "techo")], reactorcore: [ev("onda", 3), ev("chispas", 2)], freight: [ev("maquina", 3), ev("golpe", 2), ev("porton", 1.5, "lejos")],
  greenhouse: [ev("goteo", 4, "techo"), ev("rafaga", 1.5, "techo", -3)], medbay: [ev("vidrio", 2), ev("maquina", 1.5, "pared", -3)], mess: [ev("lata", 3, "suelo"), ev("neon", 1.5)], glitch: [ev("datos", 3, "pared", -7), ev("onda", 2)], trial: [ev("maquina", 2)], depot: [ev("golpe", 2), ev("lata", 1.5, "suelo")],
};
/** Qué suceso puede salir de cada pieza del atrezo: si hay una cerca, el sonido viene de ella. */
export const PROP_EVENTS: Partial<Record<EventId, readonly string[]>> = {
  rele: ["server", "terminal", "console", "generator", "elevator"], datos: ["server", "terminal", "console", "screen", "desk"], chispas: ["cable", "generator", "neon", "floodlight", "turret_broken", "halfrender"],
  neon: ["neon", "floodlight", "vending"], maquina: ["generator", "elevator", "server", "vending", "cart"], goteo: ["pipe", "barrel", "plant"], vapor: ["pipe", "generator", "barrel", "extinguisher"], burbujas: ["barrel", "plant"],
  tuberia: ["pipe"], golpe: ["container", "locker", "minecart", "barrel"], lata: ["bin", "barrel", "rubble", "stall"], piedras: ["rubble"], pagina: ["shelf", "desk", "poster"], libro: ["shelf", "desk"], vidrio: ["shelf", "vending", "screen"], crujido: ["shelf", "container", "bunk"],
};
export interface PropAt { id: string; x: number; z: number }
export interface P3 { x: number; y: number; z: number }
/** Lista de sucesos de un sitio con los del estilo de la sala sumados. */
export function eventPool(id: AmbId, styles: readonly string[] = []): EventDef[] {
  return [...AMBIENCES[id].events, ...styles.flatMap((s) => STYLE_EVENTS[s] ?? [])];
}
/** Sorteo por peso que no repite el último suceso. */
export function pickEvent(pool: readonly EventDef[], r: () => number, last?: EventId): EventDef | null {
  const l = pool.filter((e) => e.id !== last), t = l.reduce((a, e) => a + e.w, 0); if (!l.length) return pool[0] ?? null;
  let x = r() * t; for (const e of l) if ((x -= e.w) < 0) return e; return l[l.length - 1];
}
/**
 * De dónde sale un suceso: de una pieza del atrezo que lo explique y esté a 3-20 m; si no hay, de una pared, el techo o
 * el suelo de la sala (o de lejos, a 24-38 m, que suena apagado). Nunca encima del jugador.
 */
export function placeEvent(e: EventDef, me: P3, center: P3, s: Space, r: () => number, props: readonly PropAt[] = []): P3 & { far: boolean } {
  const kinds = PROP_EVENTS[e.id];
  if (kinds && e.at !== "lejos") {
    const near = props.filter((p) => { if (!kinds.includes(p.id)) return false; const d = Math.hypot(p.x - me.x, p.z - me.z); return d > 3 && d < 20; });
    if (near.length) { const p = near[Math.floor(r() * near.length) % near.length]; return { x: p.x, y: 0.9, z: p.z, far: false }; }
  }
  const a = r() * Math.PI * 2;
  if (e.at === "lejos") { const d = 24 + r() * 14; return { x: me.x + Math.cos(a) * d, y: me.y + 2 + r() * 4, z: me.z + Math.sin(a) * d, far: true }; }
  const hw = s.w / 2, hd = s.d / 2;
  let x = center.x + Math.cos(a) * hw, z = center.z + Math.sin(a) * hd;
  if (e.at !== "pared") { x = center.x + (r() * 2 - 1) * hw * 0.9; z = center.z + (r() * 2 - 1) * hd * 0.9; }
  // (a menos de 3 m saldría en la oreja: se aleja en la misma dirección; a más de 20 no se distinguiría)
  const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz) || 1, k = clamp(d, 3, 20) / d;
  return { x: me.x + dx * k, z: me.z + dz * k, y: me.y + (e.at === "techo" ? Math.min(s.h, 9) - 1.6 : e.at === "suelo" ? -1.4 : (r() - 0.3) * 2), far: false };
}

/** Reacciones de la sala a lo que pasa cerca: sucesos con su retraso (s) y nivel (dB). */
export type Reaction = "explosion" | "cierre" | "apertura" | "despejada" | "compuerta" | "llegada";
export function reactionOf(kind: Reaction, id: AmbId, dist = 0): { id: EventId; at: number; db: number }[] {
  // (la sala contesta después del estallido, no encima: el sonido tarda en ir a la estructura y volver)
  const late = 0.18 + Math.min(0.25, dist / 100), far = -clamp((dist - 6) * 0.5, 0, 14);
  switch (kind) {
    case "explosion": return AMBIENCES[id].open ? [{ id: AMBIENCES[id].debris, at: late + 0.1, db: 3 + far }] : [{ id: "sacudida", at: late, db: 7 + far }, { id: AMBIENCES[id].debris, at: late + 0.3, db: 1 + far }];
    case "cierre": return [{ id: "cierre", at: 0, db: 6 }];
    case "apertura": return [{ id: "apertura", at: 0.1, db: 5 }];
    case "despejada": return [{ id: "apagado", at: 0.5, db: 4 }];
    case "compuerta": return [{ id: "compuerta", at: 0, db: 6 }];
    case "llegada": return [{ id: "frenada", at: 0, db: 6 }];
  }
}

// ---------------------------------------------------------------- qué ambiente toca
/** Sala o pasillo de la incursión donde está el jugador (raid.ts → `acousticAt`). */
export interface RaidPlace { theme: string; type: RoomType; w: number; d: number; h: number; open: boolean; center: P3; styles: string[]; props: PropAt[]; started: boolean; cleared: boolean }
export interface AmbCtx {
  /** Fuera del mundo: portada, carga y pausa callan; en los demás menús queda de fondo. */ screen: "juego" | "menu" | "pausa" | "portada";
  pos: P3; night: boolean;
  /** 2 = se está peleando; 1 = quedan enemigos de la oleada (en la incursión lo dice la propia sala). */ fighting: 0 | 1 | 2;
  raid?: RaidPlace | null; hunt?: boolean; waves?: { x0: number; x1: number; z0: number; z1: number } | null;
  /** SHAFT//: dentro de la cabina con las puertas cerradas. */ cabin?: boolean;
}
export interface AmbScene { id: AmbId; type: RoomType; mood: Mood; space: Space; center: P3; styles: string[]; props: PropAt[]; /** 0..1 */ level: number }
/** Zonas fijas del complejo (mismas medidas que world.ts). */
const HALL = { x0: -MEDIDAS.W / 2, x1: MEDIDAS.W / 2, z0: 0, z1: MEDIDAS.BACK }, ROOM = { x0: 25, x1: 57, z0: 4, z1: 32 };
const inside = (p: P3, b: { x0: number; x1: number; z0: number; z1: number }) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1;
const mid = (b: { x0: number; x1: number; z0: number; z1: number }): P3 => ({ x: (b.x0 + b.x1) / 2, y: 0, z: (b.z0 + b.z1) / 2 });
export function ambScene(c: AmbCtx): AmbScene | null {
  if (c.screen === "portada") return null;
  const level = c.screen === "pausa" ? 0 : c.screen === "menu" ? 0.35 : 1, mood: Mood = c.fighting === 2 ? "combate" : c.fighting === 1 ? "alerta" : "calma";
  const mk = (id: AmbId, type: RoomType, w: number, d: number, h: number, center: P3, m: Mood = mood, styles: string[] = [], props: PropAt[] = [], open = AMBIENCES[id].open): AmbScene =>
    ({ id, type, mood: m, center, styles, props, level, space: { w, d, h, finish: AMBIENCES[id].finish, ...(open ? { open: true } : {}) } });
  if (c.cabin) return mk("shaft", "cabina", 4, 4, 3.3, c.pos);
  // (sala despejada: calla en cuanto cae el último, sin esperar a que se enfríe el combate)
  if (c.raid) { const r = c.raid; return mk(ambOfTheme(r.theme), r.type, r.w, r.d, r.h, r.center, r.started && r.cleared ? "limpia" : mood === "calma" && r.started ? "alerta" : mood, r.styles, r.props, r.open); }
  if (c.hunt) return mk("city", "exterior", 60, 14, 14, c.pos);
  if (c.waves) return mk("survival", "sala", c.waves.x1 - c.waves.x0, c.waves.z1 - c.waves.z0, 9, mid(c.waves));
  if (inside(c.pos, HALL)) return mk("hall", "sala", MEDIDAS.W, MEDIDAS.BACK, MEDIDAS.H, mid(HALL), "calma");
  if (inside(c.pos, ROOM)) return mk("command", "sala", 32, 28, 6.5, mid(ROOM), "calma");
  return mk(c.night ? "night" : "range", "exterior", 80, 48, 9, { x: 0, y: 0, z: c.pos.z }, "calma");
}
