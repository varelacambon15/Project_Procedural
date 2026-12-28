// Equipamiento (botón LB / X): objetos de apoyo con tipo, rareza y cargas que se recargan solas, como las granadas
// pero en su propia sección. Datos y generación puros (sin DOM ni three); el efecto en juego está en gadgetfx.ts.
import { isGadgetGrenade, isMetered, type GadgetGrenadeKind, type GrenadeSpec } from "./grenades";

export type GadgetKind = "turret" | "shield" | "dome" | "orb" | "hook" | "mine" | "gravity" | "slowfield" | "jump" | "beacon" | "knife" | "axe" | "chain" | "harpoon" | "decoy" | "glitch" | "ammo" | "inject" | "thrust" | "teleport" | "chrono" | "drone" | "healgen" | "dampener" | "hook2" | "barrier" | "suppress" | "rturret" | "recon" | "rccar" | "magshield";
export type GadgetRarity = "comun" | "poco" | "rara" | "epica" | "legendaria";
export interface GadgetSpec {
  uid: number; kind: GadgetKind; rarity: GadgetRarity; seed: number;
  /** Potencia: daño por segundo, daño del impacto, cura por segundo o vida del escudo (según el tipo). */ power: number;
  /** Duración en segundos (0 = instantáneo). */ duration: number;
  /** Alcance o radio en metros. */ radius: number;
  /** Cargas máximas y segundos por carga. */ charges: number; recharge: number;
  /** Cargas que le quedan a este equipo (opcional: partida vieja o equipo recién creado entra lleno). */
  loaded?: number;
  /** Tamaño a la vista de lo que se lanza (esfera cargada: hasta ×1,45). */ talla?: number;
}

interface KindDef { power: number; duration: number; radius: number; charges: number; recharge: number; color: number }
/** Inyector de salud: parte de la vida que cura al momento y cuánto más deprisa se regenera mientras dura. */ export const INJECT = { heal: 0.15, regen: 2.5 } as const;
export type RemoteKind = "rturret" | "recon" | "rccar";
/** Los que se sueltan delante (la mano los echa al suelo); los demás se activan en la muñeca. */
export const SE_DESPLIEGA: ReadonlySet<string> = new Set<GadgetKind>(["turret", "shield", "dome", "mine", "gravity", "slowfield", "jump", "beacon", "decoy", "ammo", "drone", "healgen", "dampener", "barrier", "suppress", "rturret", "recon", "rccar"]);
/** ¿Se maneja a distancia? (remote.ts) */
export const isRemote = (k: string): k is RemoteKind => k === "rturret" || k === "recon" || k === "rccar";
export const GADGET_KINDS: Record<GadgetKind, KindDef> = {
  turret: { power: 20, duration: 9, radius: 18, charges: 1, recharge: 26, color: 0xffd060 },    // mini torreta: dispara sola un rato
  shield: { power: 600, duration: 10, radius: 2.2, charges: 1, recharge: 18, color: 0x4a90e8 }, // escudo desplegable: muro que para disparos y enemigos
  dome: { power: 0.7, duration: 7, radius: 5, charges: 1, recharge: 26, color: 0x7ab8ff },      // cúpula: dentro recibes mucho menos daño
  orb: { power: 260, duration: 0, radius: 4, charges: 2, recharge: 15, color: 0xb070ff },       // bola de energía: proyectil que estalla
  hook: { power: 0, duration: 0, radius: 60, charges: 2, recharge: 7, color: 0x9fe8ff },        // gancho estilo Just Cause: cualquier superficie, sin gastar cargas (main.ts)
  mine: { power: 340, duration: 30, radius: 3.5, charges: 2, recharge: 17, color: 0xff4040 },   // mina de proximidad
  gravity: { power: 0, duration: 4, radius: 7, charges: 1, recharge: 20, color: 0xa070ff },     // pozo de gravedad: control (atrae y ralentiza, sin daño)
  slowfield: { power: 0.35, duration: 8, radius: 6, charges: 1, recharge: 18, color: 0x9fe8ff },// campo de ralentización
  jump: { power: 11, duration: 20, radius: 1.4, charges: 2, recharge: 10, color: 0xf2c040 },     // plataforma de salto
  beacon: { power: 0, duration: 8, radius: 30, charges: 1, recharge: 16, color: 0xff7a2a },     // baliza de pulso: marca enemigos a través de paredes
  knife: { power: 130, duration: 0, radius: 30, charges: 3, recharge: 7, color: 0xd0d8e0 },     // cuchillo arrojadizo: instantáneo, y deja sangrando
  axe: { power: 260, duration: 0, radius: 26, charges: 2, recharge: 12, color: 0xc8b090 },       // hacha arrojadiza: proyectil pesado
  chain: { power: 160, duration: 0, radius: 3.5, charges: 1, recharge: 18, color: 0xff9a40 },   // cargas en cadena: tres estallidos seguidos
  harpoon: { power: 150, duration: 3, radius: 6, charges: 2, recharge: 14, color: 0x6ad8ff },   // arpón eléctrico: ensarta y descarga a los cercanos
  decoy: { power: 0, duration: 7, radius: 12, charges: 1, recharge: 18, color: 0x50f0ff },      // señuelo holográfico: atrae a los enemigos
  glitch: { power: 0, duration: 6, radius: 6, charges: 1, recharge: 20, color: 0x3fd0ff },      // granada de fallo: los afectados se atacan entre ellos
  ammo: { power: 1, duration: 0, radius: 0, charges: 1, recharge: 30, color: 0xe8c060 },        // caja de munición: recarga el arma al momento
  inject: { power: 0.35, duration: 6, radius: 0, charges: 1, recharge: 22, color: 0x9aff5a },   // inyector: cura algo, arranca y acelera la regeneración (INJECT) y da velocidad y cadencia
  thrust: { power: 9, duration: 0, radius: 0, charges: 2, recharge: 6, color: 0x9fe8ff },       // propulsor: impulso hacia donde te mueves
  teleport: { power: 0, duration: 10, radius: 0, charges: 1, recharge: 14, color: 0xa070ff },   // teleportador: lanza la baliza y vuelve a pulsar para ir
  chrono: { power: 0.3, duration: 4, radius: 0, charges: 1, recharge: 34, color: 0x80c0ff },   // inyección temporal: todo menos tú a cámara lenta
  // Nuevas (lista 19).
  drone: { power: 17, duration: 12, radius: 18, charges: 1, recharge: 28, color: 0x7fe0a0 },     // dron centinela: vuela y dispara solo
  healgen: { power: 0.06, duration: 8, radius: 3, charges: 1, recharge: 26, color: 0x7aff6a },   // generador de vida: cura por segundo cerca
  dampener: { power: 0.5, duration: 6, radius: 2.5, charges: 1, recharge: 20, color: 0x88b8ff }, // amortiguador: reduce el daño recibido un rato
  hook2: { power: 0, duration: 0, radius: 60, charges: 2, recharge: 6, color: 0x9fe8ff },        // gancho doble: dos cargas de enganche
  barrier: { power: 800, duration: 12, radius: 2.5, charges: 1, recharge: 20, color: 0x5aa0f0 }, // escudo desplegable delante (más resistente)
  // Los que se manejan a distancia (24/12, remote.ts): la potencia del dron son los segundos que dura cada marca.
  rturret: { power: 24, duration: 12, radius: 40, charges: 1, recharge: 34, color: 0xffa040 },   // mini torreta remota: la apuntas y disparas tú; suelta, sigue sola
  recon: { power: 8, duration: 17, radius: 45, charges: 1, recharge: 26, color: 0x7fe0ff },      // dron de reconocimiento: vuela y marca lo que ve
  rccar: { power: 560, duration: 16, radius: 5, charges: 1, recharge: 30, color: 0xff6a3a },     // coche explosivo: lo conduces y lo haces estallar
  // Con medidor (28/12, magneto.ts): `duration` son los segundos que aguanta lleno y `power`, por cuánto devuelve el daño
  magshield: { power: 6, duration: 4, radius: 2.3, charges: 1, recharge: 13, color: 0xffa53a },    // escudo magnético: para los proyectiles y los devuelve
  suppress: { power: 10, duration: 8, radius: 20, charges: 1, recharge: 24, color: 0xffc040 },   // torreta de supresión: frena al objetivo; daño de apoyo fijo (≈6,4 s para dejar fuera a un enemigo estándar)
};
// Los 5 tipos reclasificados como granadas siguen en GADGET_KINDS porque gadgetfx/gadgetthumb consultan ahí su color
// y su duración al lanzarlos desde GADGET_KIND_LIST no intervienen: el equipamiento generable son los otros 15.
/** Fuera del juego por ahora (28/12, petición del usuario): ni sale ni se vende; el código y el modelo se conservan por si vuelve. */
export const APARCADOS: ReadonlySet<GadgetKind> = new Set<GadgetKind>(["drone"]);
export const GADGET_KIND_LIST = (Object.keys(GADGET_KINDS) as GadgetKind[]).filter((k) => !isGadgetGrenade(k) && !APARCADOS.has(k));

/** Mejora por rareza: potencia, duración, radio, cargas extra y recarga más rápida. */
export const GADGET_RARITY: Record<GadgetRarity, { mult: number; dur: number; radius: number; charges: number; recharge: number; color: string; price: number }> = {
  comun: { mult: 1, dur: 1, radius: 1, charges: 0, recharge: 1, color: "#c9c9c9", price: 110 },
  poco: { mult: 1.12, dur: 1.1, radius: 1.04, charges: 0, recharge: 0.92, color: "#5fc26a", price: 190 },
  rara: { mult: 1.25, dur: 1.2, radius: 1.08, charges: 0, recharge: 0.85, color: "#4a90e8", price: 300 },
  epica: { mult: 1.45, dur: 1.35, radius: 1.14, charges: 1, recharge: 0.76, color: "#a35cf0", price: 480 },
  legendaria: { mult: 1.7, dur: 1.5, radius: 1.22, charges: 1, recharge: 0.66, color: "#f2a541", price: 780 },
};
/**
 * Aparatos (torretas, drones, coche y generador): la rareza no les da más cargas sino más duración (24/12, petición del
 * usuario). Ninguno pasa de `DEVICE_MAX` segundos (25/12). De común a legendaria, una mini torreta aguanta de 9 a unos
 * 21 s y los que se manejan a distancia, de 12 a unos 20. Solo hay un aparato de cada tipo en marcha: desplegar otro del
 * mismo tipo recoge el anterior (el anterior de otro tipo sigue: torreta, dron, supresión y generador conviven).
 */
export const DEVICES: readonly GadgetKind[] = ["turret", "drone", "suppress", "rturret", "recon", "rccar", "healgen"];
export const isDevice = (k: string) => (DEVICES as readonly string[]).includes(k);
export const DEVICE_DUR: Record<GadgetRarity, number> = { comun: 1, poco: 1.25, rara: 1.5, epica: 1.85, legendaria: 2.3 };
/** Los de mando a distancia parten de más tiempo y suben menos. */ export const REMOTE_DUR: Record<GadgetRarity, number> = { comun: 1, poco: 1.15, rara: 1.3, epica: 1.48, legendaria: 1.66 };
/** Tope en segundos de cualquier aparato. */ export const DEVICE_MAX = 30;
const durN = (k: GadgetKind, ra: GadgetRarity) => (isRemote(k) ? REMOTE_DUR[ra] : isDevice(k) ? DEVICE_DUR[ra] : GADGET_RARITY[ra].dur);
const tope = (k: GadgetKind, s: number) => +(isDevice(k) ? Math.min(DEVICE_MAX, s) : s).toFixed(1);
export const GADGET_RARITIES = Object.keys(GADGET_RARITY) as GadgetRarity[];

function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
let uid = 1;
export const setGadgetUid = (n: number) => { uid = Math.max(uid, n); };

/** Equipamiento nuevo de un tipo y rareza, con una pequeña variación por semilla. */
export function makeGadget(seed: number, kind?: GadgetKind, rarity?: GadgetRarity): GadgetSpec {
  const r = rng(seed);
  const k = kind ?? GADGET_KIND_LIST[Math.floor(r() * GADGET_KIND_LIST.length)];
  const ra = rarity ?? (["comun", "comun", "comun", "poco", "poco", "rara", "epica", "legendaria"] as GadgetRarity[])[Math.floor(r() * 8)];
  const d = GADGET_KINDS[k], q = GADGET_RARITY[ra], v = () => 0.94 + r() * 0.12;
  return {
    uid: uid++, kind: k, rarity: ra, seed,
    // (suppress conserva el daño de apoyo fijo en todas las rarezas: la rareza le mejora duración, radio, cargas y recarga)
    power: k === "dome" || k === "slowfield" || k === "gravity" || k === "suppress" || k === "inject" || k === "ammo" || k === "chrono" || k === "healgen" || k === "dampener" || k === "recon" ? d.power : Math.round(d.power * q.mult * v()),
    duration: tope(k, d.duration * durN(k, ra) * v()), radius: +(d.radius * q.radius).toFixed(1),
    charges: isMetered(k) ? 1 : d.charges + (isDevice(k) ? 0 : q.charges), recharge: +(d.recharge * q.recharge * v()).toFixed(1),
  };
}

/**
 * Equipamiento de una partida guardada con los datos vigentes. La torreta de supresión pasó el 19/12 a un daño de
 * apoyo fijo (10 por disparo; antes 18 o más según rareza): las partidas guardadas antes conservaban ese daño y al
 * cargar pasan al valor actual. Los aparatos guardados antes del 24/12 cambian la carga extra por la duración nueva de
 * su rareza (conservan su variación por semilla). El resto de equipos no se toca.
 */
export function refreshGadget(g: GadgetSpec): GadgetSpec {
  if (APARCADOS.has(g.kind) && g.rarity in GADGET_RARITY) g = { ...makeGadget(g.seed, "turret", g.rarity), uid: g.uid }; // (el que ya tuvieras pasa a mini torreta de su rareza)
  // (27/12: torretas, dron y coche pegan menos y tardan más; lo guardado baja al límite de hoy)
  if (/^(turret|drone|rturret|rccar)$/.test(g.kind) && g.rarity in GADGET_RARITY) { const d = GADGET_KINDS[g.kind], q = GADGET_RARITY[g.rarity]; const power = Math.min(g.power, Math.round(d.power * q.mult * 1.06)), recharge = Math.max(g.recharge, +(d.recharge * q.recharge * 0.94).toFixed(1)); if (power !== g.power || recharge !== g.recharge) g = { ...g, power, recharge }; }
  const x = g.kind === "suppress" && g.power !== GADGET_KINDS.suppress.power ? { ...g, power: GADGET_KINDS.suppress.power } : g;
  if (!isDevice(g.kind) || !(g.rarity in DEVICE_DUR)) return x; const d = GADGET_KINDS[g.kind], q = durN(g.kind, g.rarity), old = g.charges > d.charges || (!isRemote(g.kind) && g.duration < d.duration * q * 0.935); // (la duración vieja queda siempre por debajo del mínimo de la nueva; los de mando a distancia son posteriores)
  const s = old ? (g.duration * q) / GADGET_RARITY[g.rarity].dur : g.duration, dur = tope(g.kind, Math.min(s, d.duration * q * 1.06)); // (25/12: lo guardado que durase más baja al máximo de hoy)
  return old || dur !== g.duration ? { ...x, charges: Math.min(g.charges, d.charges), duration: dur } : x;
}

/** Spec con la que se lanza una granada reclasificada desde equipamiento: mismo tipo y efecto en gadgetfx. */
/** Esfera de energía mantenida: segundos hasta la carga máxima y lo que gana con ella en daño, radio y tamaño. */ export const ESFERA = { carga: 1.1, dano: 0.3, radio: 0.2, talla: 0.45 } as const;
export const esferaCargada = (g: GadgetSpec, k: number): GadgetSpec => (k <= 0 ? g : { ...g, power: Math.round(g.power * (1 + ESFERA.dano * k)), radius: g.radius * (1 + ESFERA.radio * k), talla: 1 + ESFERA.talla * k });
export function gadgetSpecForGrenade(g: GrenadeSpec): GadgetSpec {
  const kind = g.kind as GadgetGrenadeKind | "axe"; // (solo se llama para las de `isGadgetGrenade`)
  return { uid: g.uid, kind, rarity: g.rarity, seed: g.seed, power: g.damage, radius: g.radius, duration: GADGET_KINDS[kind].duration, charges: g.charges, recharge: g.recharge };
}

/**
 * Pozo de gravedad: control puro, sin daño (la que atrae y estalla es la granada singularity). Mientras dura arrastra a
 * los enemigos del radio hacia el centro a `pull` m/s y los deja a `slow` de su velocidad (0,5 = la mitad).
 */
export const GRAVITY_WELL = { pull: 4, slow: 0.5 } as const;
/** Segundos entre disparos de las torretas automáticas (mini torreta, dron y torreta de supresión). */
export const TURRET_INTERVAL = 0.22;
/** Segundos que tarda una torreta en matar a un enemigo de `hp` de vida disparando cada `TURRET_INTERVAL` (el primer disparo sale al instante). */
export function turretKillTime(hp: number, power: number): number {
  return power > 0 ? (Math.ceil(hp / power) - 1) * TURRET_INTERVAL : Infinity;
}

/**
 * Efecto de cada equipamiento nuevo (lógica pura, con test). Todo se resuelve con las mismas piezas que ya existen
 * en gadgetfx: torreta que dispara sola, curación por proximidad, reducción de daño, gancho y muro desplegable.
 * - `turretLike`: dispara sola al enemigo más cercano (dron y torreta de supresión).
 * - `suppress`: además ralentiza al objetivo (torreta de supresión).
 * - `heal`: cura por segundo al jugador que esté dentro del radio.
 * - `guard`: reduce el daño recibido mientras dura (amortiguador).
 * - `hook`: enganche como el gancho normal, con sus cargas.
 * - `barrier`: muro desplegable delante (igual que el escudo, con más vida).
 * - `gravity`: control sin daño: atrae y ralentiza (pozo de gravedad).
 */
export type GadgetEffect =
  | { type: "turret"; suppress: boolean }
  | { type: "heal"; perSec: number }
  | { type: "guard"; reduction: number }
  | { type: "hook" }
  | { type: "barrier" }
  | { type: "gravity"; slow: number };
export function gadgetEffect(kind: GadgetKind): GadgetEffect | null {
  switch (kind) {
    case "drone": return { type: "turret", suppress: false };
    case "suppress": return { type: "turret", suppress: true };
    case "gravity": return { type: "gravity", slow: GRAVITY_WELL.slow };
    case "healgen": return { type: "heal", perSec: GADGET_KINDS.healgen.power };
    case "dampener": return { type: "guard", reduction: GADGET_KINDS.dampener.power };
    case "hook2": return { type: "hook" };
    case "barrier": return { type: "barrier" };
    default: return null;
  }
}
