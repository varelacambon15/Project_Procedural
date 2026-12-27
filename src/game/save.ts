// Partidas guardadas: formato con versión y migraciones, validación, resumen de ranura y gestor de ranuras sobre un
// almacenamiento abstracto (storage.ts). Las armas se guardan como datos (su descripción completa), nunca como mallas.
// Lo temporal (armas en el suelo, oleada en curso) no se guarda.
import { leeOcio } from "./ocio";
import { fixMisc } from "./misc";
import { fixWatch, fixWatchOwned } from "./watch";
import { parseChallenges } from "./challenges";
import { RARITIES, TYPE_INFO } from "../weapons/generator";
import { newAcc, setAccUid, type AccItem, type AccKind } from "../weapons/accbank";
import { cleanTune, tuneRow } from "../weapons/acctune";
import { LOADOUT_MAX, validateLoadout, type Loadout } from "../weapons/loadouts";
import { isLight } from "../weapons/lights";
import type { RarityId, WeaponSpec } from "../weapons/types";
import type { Purchase, ShopState } from "./shop";
import { BAK, BROKEN, storeFail, type SaveStorage, type WriteOpts } from "./storage";
import { newRev, revOf, seal, sound } from "./savecheck";
import { salvage } from "./salvage";
import { GRENADE_CARRY_MAX, GRENADE_KINDS, isGadgetGrenade, refreshGrenade, setGrenadeUid, type GrenadeKind, type GrenadeRarity, type GrenadeSpec } from "./grenades";
import { GADGET_KINDS, refreshGadget, type GadgetSpec } from "./gadgets";
import { ARMOR_PERKS, ARMOR_RARITY, ARMOR_SLOTS, ARMOR_VARIANTS, type ArmorSpec } from "./armor";
import { bloqueosCon, sanitizePlaced, type PlacedFurniture } from "./furnplace";
import { ensureUbglState, ubglOf } from "./ubgl";
import { MAX_SUPER_TOKENS, tokensAtLevel } from "./progress";
import { SUPER_IDS } from "./supers";

export const SAVE_VERSION = 5;
export const SLOTS = ["slot1", "slot2", "slot3"] as const;
export const AUTO = "auto";
export type SlotId = (typeof SLOTS)[number] | typeof AUTO;

export interface SavedWeapon { spec: WeaponSpec; ammo: number; area: "equip" | "pack" | "storage"; index: number }
export interface SaveData {
  version: number;
  savedAt: string;          // ISO
  name: string;             // nombre de la partida
  playSeconds: number;
  credits: number;
  weapons: SavedWeapon[];
  active: number;
  bank: AccItem[];
  /** Configuraciones con nombre del taller (opcional: las partidas antiguas cargan sin ellas). */
  loadouts?: Loadout[];
  shop: ShopState;
  settings: Record<string, unknown>;
  lang: string;
  pixelLevel: number;
  /** Contratos diarios y semanales (opcional: partidas antiguas no lo tienen). */
  contracts?: import("./contracts").ContractState;
  /** Datos de la ProcNet (DT, moneda de la forja, 03/12). */ data?: number;
  /** Registro de logros (se valida con parseAch; opcional). */ achievements?: unknown;
  /** Asalto y Raid: encargos, partidas fijas y récords (se valida con refrescaRetos). */ retos?: import("./retos").EstadoRetos;
  /** Reto diario y cadena semanal (03/12). */ challenges?: import("./challenges").ChallengeState;
  /** Granadas y la equipada (opcional). */
  grenades?: import("./grenades").GrenadeSpec[]; grenadeActive?: number; gadgets?: import("./gadgets").GadgetSpec[]; gadgetActive?: number; furniture?: string[]; placed?: PlacedFurniture[]; superId?: string;
  /** Nivel, experiencia y habilidades (opcional: las partidas antiguas empiezan al nivel de su mejor arma). */
  progress?: import("./progress").ProgressState;
  /** Súperes desbloqueados (fichas de súper, Spirit Nova secretas; se conservan los de módulos antiguos) y contador legado de incursiones (opcional). */ supersOwned?: string[]; raidsDone?: number;
  /** Tarea 5: progreso de retículas (bajas por familia de óptica y formas desbloqueadas; opcional). */ reticles?: unknown;
  /** Tarea 3: campaña Hack (niveles completados, desafíos, mejores tiempos; opcional: se valida con migrateCampaign). */ campaign?: unknown;
  /** Mostradores, modos y tipos de arma abiertos (progreso.ts; opcional: sin él se deduce del nivel, el avance y lo usado). */ progreso?: import("./progreso").Progreso;
  /** Récords y ajustes de los juegos del hall (ocio.ts, `leeOcio`; opcional: sin él, la partida es de antes de vender el armero y lo conserva). */ ocio?: import("./ocio").Ocio;
  /** Récords de oleadas alcanzadas en Supervivencia y Defensa del núcleo (opcional: partidas antiguas no lo tienen). */ records?: { survival?: number; defense?: number; shaft?: number; gallery?: number; torre?: number };
  /** Objetos «Misc» que se tienen y los puestos en las tres ranuras (opcional). */ misc?: (string | null)[]; miscOwned?: string[];
  /** Armaduras guardadas y las puestas por ranura (opcional). */ armors?: import("./armor").ArmorSpec[]; worn?: Partial<Record<import("./armor").ArmorSlot, number | null>>; /** Software del reloj (null: apagado). */ watch?: import("./watch").WatchSoft | null; /** Programas del reloj que se tienen. */ watchOwned?: import("./watch").WatchSoft[];
  /** Identificador de la partida (se crea al empezarla): distingue el autoguardado de una partida del de otra. */ game?: string;
  /** Lo que no se entendió al cargar (dañado o de otra versión), tal cual venía: no se borra y se vuelve a probar en cada carga. */ quarantine?: Quarantined[];
}
export interface Quarantined { kind: "weapon" | "grenade" | "gadget" | "armor" | "bank"; raw: unknown }
/** Tope de objetos apartados (para que una partida muy dañada no crezca sin fin). */
export const QUARANTINE_MAX = 200;

// ---------- Migraciones: una función por versión, de N a N+1 ----------
type Raw = Record<string, unknown>;
const MIGRATIONS: Record<number, (d: Raw) => Raw> = {
  /**
   * v1 (primer borrador): inventario como dos listas de especificaciones, "chatarra" como moneda y caja de piezas
   * estructurales. v2: lista de armas con su sitio, créditos, banco de accesorios y estado de la máquina.
   * Las piezas estructurales sueltas ya no existen (solo se desmontan accesorios): se descartan.
   */
  1: (d) => {
    const inv = (d.inventory ?? {}) as { equip?: (WeaponSpec | null)[]; pack?: (WeaponSpec | null)[] };
    const weapons: SavedWeapon[] = [];
    const list = (x: unknown) => (Array.isArray(x) ? (x as (WeaponSpec | null)[]) : isObj(x) ? (Object.values(x) as WeaponSpec[]) : []);
    list(inv.equip).forEach((s, i) => { if (s) weapons.push({ spec: s, ammo: s.stats?.cargador ?? 0, area: "equip", index: i }); });
    list(inv.pack).forEach((s, i) => { if (s) weapons.push({ spec: s, ammo: s.stats?.cargador ?? 0, area: "pack", index: i }); });
    return {
      version: 2, savedAt: d.savedAt ?? new Date(0).toISOString(), name: d.name ?? "", playSeconds: 0,
      credits: typeof d.scrap === "number" ? d.scrap : 0, weapons, active: d.active ?? 0, bank: [],
      shop: { spent: 0, history: [] }, settings: d.settings ?? {}, lang: d.lang ?? "en", pixelLevel: d.pixelLevel ?? 64,
    };
  },
  /**
   * v2: orb, knife, mine, chain y harpoon eran equipamiento. Pasan a granadas: se mueven de `gadgets` a `grenades`
   * con uid nuevo (setGrenadeUid), conservando rareza, semilla, potencia, radio y cargas; se reasignan los activos.
   */
  2: (d) => {
    const gadgets = (Array.isArray(d.gadgets) ? d.gadgets : []) as GadgetSpec[];
    const moved = gadgets.filter((g) => isObj(g) && isGadgetGrenade(g.kind));
    if (!moved.length) return { ...d, version: 3 };
    const kept = gadgets.filter((g) => !(isObj(g) && isGadgetGrenade(g.kind)));
    const grenades = (Array.isArray(d.grenades) ? [...(d.grenades as GrenadeSpec[])] : []) as GrenadeSpec[];
    const activeBefore = typeof d.gadgetActive === "number" ? gadgets[d.gadgetActive] : null;
    let uid = Math.max(0, ...grenades.map((g) => Number(g?.uid) || 0), ...gadgets.map((g) => Number(g?.uid) || 0)) + 1;
    const movedTo = new Map<GadgetSpec, GrenadeSpec>();
    for (const g of moved) {
      const kind = g.kind as GrenadeKind;
      const ng: GrenadeSpec = {
        uid: uid++, kind, rarity: (g.rarity as GrenadeRarity) ?? "comun", seed: Number(g.seed) || 1,
        damage: Number(g.power) || 1, radius: Number(g.radius) || 1,
        charges: Number(g.charges) || 1, recharge: Number(g.recharge) || 1, fuse: GRENADE_KINDS[kind].fuse,
      };
      grenades.push(ng); movedTo.set(g, ng);
    }
    setGrenadeUid(uid);
    const movedActive = activeBefore ? movedTo.get(activeBefore) : undefined;
    const gadgetActive = activeBefore ? kept.indexOf(activeBefore) : -1;
    let grenadeActive = typeof d.grenadeActive === "number" ? d.grenadeActive : -1;
    if (movedActive && grenadeActive < 0) grenadeActive = grenades.indexOf(movedActive);
    return { ...d, version: 3, gadgets: kept, grenades, gadgetActive, grenadeActive };
  },
  /**
   * v3: las legendarias garantizadas de jefe de campaña se marcan en la spec (`bossGuaranteed`) para sobrevivir a
   * una muerte en zona de tensión (encargo 82). Las partidas anteriores no llevan la marca y no se pueden distinguir
   * de las del jefe: por conservadorismo se protegen TODAS sus legendarias (encargo 82b).
   */
  3: (d) => {
    const weapons = Array.isArray(d.weapons) ? d.weapons : [];
    for (const w of weapons) {
      if (!isObj(w) || !isObj(w.spec)) continue;
      const s = w.spec as Raw;
      if (isObj(s.rarity) && s.rarity.id === "legendaria") s.bossGuaranteed = true;
    }
    return { ...d, version: 4 };
  },
  /**
   * v4: las súperes se desbloqueaban con módulos e incursiones. v5: ficha de súper cada 5 niveles (máx. 20),
   * Spirit Nova secreta aparte. No se quita nada ya desbloqueado (`supersOwned` se conserva): las fichas
   * retroactivas son las ganadas por nivel menos las súperes de sorteo ya desbloqueadas (Spirit Nova no cuenta).
   */
  4: (d) => {
    const rawOwned = Array.isArray(d.supersOwned) ? d.supersOwned : (typeof d.superId === "string" ? [d.superId] : []);
    const rollable = new Set(rawOwned.filter((x): x is string => typeof x === "string").map((x) => (x === "chrono" ? "timestop" : x)).filter((x) => x !== "spirit" && (SUPER_IDS as string[]).includes(x)));
    if (!isObj(d.progress)) return { ...d, version: 5 };
    const prog = { ...(d.progress as Raw) };
    const level = typeof prog.level === "number" && Number.isFinite(prog.level) ? Math.max(1, Math.floor(prog.level)) : 1;
    const existing = typeof prog.superTokens === "number" && Number.isFinite(prog.superTokens) ? Math.floor(prog.superTokens) : null;
    prog.superTokens = Math.max(0, Math.min(MAX_SUPER_TOKENS, existing ?? Math.max(0, tokensAtLevel(level) - rollable.size)));
    return { ...d, version: 5, progress: prog };
  },
};

export type LoadError = "missing" | "corrupt" | "newer" | "invalid";
/** `recovered`: la partida estaba dañada y sale de la copia anterior («backup») o de lo que se pudo rescatar («partial»). */
export type LoadResult = { ok: true; data: SaveData; dropped: number; recovered?: "backup" | "partial"; rev?: string | null } | { ok: false; error: LoadError };

const isObj = (x: unknown): x is Raw => !!x && typeof x === "object" && !Array.isArray(x);
const RARITY_IDS = new Set(RARITIES.map((r) => r.id));
const num = (x: unknown, def: number) => (typeof x === "number" && Number.isFinite(x) ? x : def);
/** Un campo dañado vale lo que valdría si faltara: nunca tira el resto de la partida. */
const safe = <T>(f: () => T, def: T): T => { try { return f(); } catch { return def; } };

/**
 * Deja un arma guardada lista para usar o devuelve null si no se entiende. Lo que se puede deducir se repara (sitio,
 * munición, nombre, estadísticas: se recalculan desde las piezas); el tipo, las piezas y la rareza tienen que estar.
 */
function fixWeapon(w: unknown): SavedWeapon | null {
  if (!isObj(w) || !isObj(w.spec)) return null;
  const s = w.spec as Raw;
  if (typeof s.type !== "string" || !(s.type in TYPE_INFO) || !Array.isArray(s.parts) || !s.parts.length || !s.parts.every(isObj)
    || !isObj(s.rarity) || !RARITY_IDS.has((s.rarity as Raw).id as RarityId) || !isObj(s.paint)) return null;
  if (!isObj(s.stats)) s.stats = {};
  if (typeof s.name !== "string") s.name = "";
  if (s.name === "Sun Core") s.name = "Plasma Core"; // (la legendaria cambió de nombre en e40)
  if (s.customName != null && typeof s.customName !== "string") delete s.customName;
  if (s.level != null && !Number.isFinite(s.level)) s.level = 1;
  if (s.xp != null && !(Number.isFinite(s.xp) && (s.xp as number) >= 0)) delete s.xp;
  const okArea = w.area === "equip" || w.area === "pack" || w.area === "storage", okIndex = Number.isInteger(w.index) && (w.index as number) >= 0;
  w.area = okArea ? w.area : "storage"; w.index = okArea && okIndex ? w.index : -1; // (−1: al primer hueco libre)
  w.ammo = Math.max(0, num(w.ammo, num((s.stats as Raw).cargador, 0)));
  const out = w as unknown as SavedWeapon;
  sanitizeMountedTune(out.spec); sanitizeUbglAmmo(out.spec);
  return out;
}
/** Identificadores que falten o no sirvan: uno nuevo por encima de los demás (uno no numérico estropeaba los siguientes). */
function fixUids<T extends { uid: number }>(list: T[]): T[] {
  let top = list.reduce((m, x) => Math.max(m, Number.isInteger(x.uid) ? x.uid : 0), 0);
  for (const x of list) if (!Number.isInteger(x.uid)) x.uid = ++top;
  return list;
}
const rarityOr = (x: unknown) => (typeof x === "string" && Object.hasOwn(ARMOR_RARITY, x) ? x : "comun");
/** Granada o equipamiento: el tipo tiene que existir; un número dañado vuelve al del tipo. */
function fixThrowable(kinds: Record<string, object>, g: unknown): Raw | null {
  if (!isObj(g) || typeof g.kind !== "string" || !Object.hasOwn(kinds, g.kind)) return null;
  const def = kinds[g.kind] as Raw;
  for (const k of ["damage", "power", "duration", "radius", "charges", "recharge", "fuse"]) if (k in def && k in g && !Number.isFinite(g[k])) g[k] = def[k];
  if (g.rarity !== undefined) g.rarity = rarityOr(g.rarity);
  return g;
}
function fixArmor(a: unknown): ArmorSpec | null {
  if (!isObj(a) || !(ARMOR_SLOTS as string[]).includes(a.slot as string)) return null;
  if (!(ARMOR_VARIANTS as string[]).includes(a.variant as string)) a.variant = "standard";
  a.rarity = rarityOr(a.rarity); a.reduction = num(a.reduction, 0); a.slow = num(a.slow, 0);
  const known = Object.values(ARMOR_PERKS).flat() as string[];
  a.perks = Array.isArray(a.perks) ? a.perks.filter((p) => isObj(p) && known.includes(p.id as string) && Number.isFinite(p.value)) : [];
  return a as unknown as ArmorSpec;
}

/**
 * Lee el texto de un guardado: migra versiones antiguas, valida y repara lo que se puede. Nunca lanza. Va pieza a
 * pieza: lo que no se entiende se aparta en `quarantine` y no arrastra a lo demás. `lenient`: último recurso, también
 * sin lista de armas (se carga lo que haya).
 */
export function parseSave(text: string | null, lenient = false): LoadResult {
  if (text == null) return { ok: false, error: "missing" };
  let d: unknown;
  try { d = JSON.parse(text); } catch { return { ok: false, error: "corrupt" }; }
  if (!isObj(d)) return { ok: false, error: "corrupt" };
  // Versión ilegible: por la forma se sabe si es la primera (inventario en dos listas) o una de las siguientes
  let v = typeof d.version === "number" || typeof d.version === "string" ? Math.floor(Number(d.version)) : NaN;
  if (v > SAVE_VERSION) return { ok: false, error: "newer" };
  if (!(v >= 1)) { if (Array.isArray(d.weapons)) v = SAVE_VERSION; else if (isObj(d.inventory)) v = 1; else return { ok: false, error: "corrupt" }; }
  let raw: Raw = { ...d, version: v };
  try {
    while ((raw.version as number) < SAVE_VERSION) {
      const m = MIGRATIONS[raw.version as number]; if (!m) return { ok: false, error: "invalid" };
      raw = m(raw);
    }
  } catch { return { ok: false, error: "invalid" }; }
  if (!Array.isArray(raw.weapons)) { if (!lenient) return { ok: false, error: "invalid" }; raw.weapons = []; }
  // Lo apartado en cargas anteriores se vuelve a probar detrás de lo demás (una versión nueva puede entenderlo)
  const quarantine: Quarantined[] = []; let dropped = 0;
  const before = (Array.isArray(raw.quarantine) ? raw.quarantine : []).filter((q): q is Raw => isObj(q) && typeof q.kind === "string" && q.raw !== undefined);
  const sift = <T>(kind: Quarantined["kind"], list: unknown, fix: (x: unknown) => T | null, max = Infinity): T[] => {
    const out: T[] = [], own = Array.isArray(list) ? (list as unknown[]) : [], old = before.filter((q) => q.kind === kind).map((q) => q.raw);
    [...own, ...old].forEach((x, i) => {
      const it = out.length < max ? safe(() => fix(structuredClone(x)), null) : null;
      if (it) { out.push(it); return; }
      if (i < own.length && out.length < max) dropped++; // (lo que solo no cabe no está dañado)
      if (x != null && quarantine.length < QUARANTINE_MAX) quarantine.push({ kind, raw: x });
    });
    return out;
  };
  const weapons = sift("weapon", raw.weapons, fixWeapon);
  // Banco: solo id y kind válidos. El `rarity` de las partidas antiguas se descarta aquí (los accesorios ya no tienen
  // rareza, 83c) sin perder ninguna pieza: los iguales se apilan por id en el taller. uid guardado si es válido;
  // si no viene o no sirve, uno nuevo.
  // (los uid nuevos empiezan detrás del mayor guardado: nunca chocan)
  if (Array.isArray(raw.bank)) setAccUid(1 + (raw.bank as unknown[]).reduce<number>((m, a) => { const u = isObj(a) ? Number(a.uid) : 0; return Number.isInteger(u) ? Math.max(m, u) : m; }, 0));
  // El ajuste fino es de cada copia: número recortado a [−1, 1] y redondeado a 0,25 (las partidas viejas, sin
  // `tune`, cargan neutras: se omite el campo, que vale 0 igual que si no estuviera).
  const bank = sift<AccItem>("bank", raw.bank, (a) => {
    if (!isObj(a) || typeof a.id !== "string" || !["optic", "muzzle", "device", "light"].includes(a.kind as string)) return null;
    const uid = Number(a.uid), kind = a.kind as AccKind, tune = tuneRow(kind, a.id) ? cleanTune(a.tune) : 0;
    const it = Number.isInteger(uid) && uid > 0 ? { uid, kind, id: a.id } : newAcc(kind, a.id); if (tune) it.tune = tune; return it;
  });
  // 77b: las linternas y láseres ya no se montan bajo el cañón; las armas guardadas que lleven una se reparan al cargar
  migrateDeviceLights(weapons, bank);
  const shop: ShopState = isObj(raw.shop) ? { spent: Number(raw.shop.spent) || 0, history: Array.isArray(raw.shop.history) ? (raw.shop.history as Purchase[]).filter(isObj as (x: unknown) => boolean).slice(0, 20) : [] } : { spent: 0, history: [] };
  // Escaparate (semilla, ronda, contador y vendidas) y garantía de la caja avanzada: solo si vienen y son válidos
  if (isObj(raw.shop) && isObj(raw.shop.showcase)) {
    const sc = raw.shop.showcase as Record<string, unknown>;
    if ([sc.seed, sc.round, sc.refreshAt].every((x) => Number.isFinite(Number(x))) && Array.isArray(sc.sold))
      shop.showcase = { seed: Number(sc.seed), round: Number(sc.round), refreshAt: Number(sc.refreshAt), sold: (sc.sold as unknown[]).map(Boolean) };
  }
  if (isObj(raw.shop) && Number.isFinite(Number(raw.shop.pity))) shop.pity = Math.max(0, Math.floor(Number(raw.shop.pity)));
  if (isObj(raw.shop) && Number.isFinite(Number(raw.shop.pityElite))) shop.pityElite = Math.max(0, Math.floor(Number(raw.shop.pityElite)));
  // (la primera cápsula gratis se perdía al recargar antes de usarla; ahora se cobra al abrirse la tienda, ya con partidas de por medio)
  if (isObj(raw.shop) && typeof raw.shop.freeUsed === "boolean") shop.freeUsed = raw.shop.freeUsed;
  const hasOld = (k: Quarantined["kind"]) => before.some((q) => q.kind === k);
  const data: SaveData = {
    version: SAVE_VERSION, savedAt: typeof raw.savedAt === "string" ? raw.savedAt : new Date(0).toISOString(), name: typeof raw.name === "string" ? raw.name.slice(0, 32) : "",
    playSeconds: num(raw.playSeconds, 0), credits: Math.max(0, Math.floor(num(raw.credits, 0))), weapons, active: raw.active === 1 ? 1 : 0, bank, shop,
    // Configuraciones con nombre: se validan una a una y las inválidas se descartan (tope de 12); sin el campo, ninguna.
    loadouts: Array.isArray(raw.loadouts) ? (raw.loadouts as unknown[]).map((l) => safe(() => validateLoadout(l), null)).filter((l): l is Loadout => !!l).slice(0, LOADOUT_MAX) : undefined,
    settings: isObj(raw.settings) ? raw.settings : {}, lang: typeof raw.lang === "string" ? raw.lang : "en", pixelLevel: num(raw.pixelLevel, 64),
    grenades: Array.isArray(raw.grenades) || hasOld("grenade") ? fixUids(sift("grenade", raw.grenades, (g) => { const x = fixThrowable(GRENADE_KINDS, g) as unknown as GrenadeSpec | null; return x && refreshGrenade(x); }, GRENADE_CARRY_MAX)) : undefined,
    grenadeActive: num(raw.grenadeActive, -1),
    gadgets: Array.isArray(raw.gadgets) || hasOld("gadget") ? fixUids(sift("gadget", raw.gadgets, (g) => { const x = fixThrowable(GADGET_KINDS, g) as unknown as GadgetSpec | null; return x && refreshGadget(x); }, 8)) : undefined, // (torreta de supresión guardada: daño de apoyo vigente)
    gadgetActive: num(raw.gadgetActive, -1),
    furniture: Array.isArray(raw.furniture) ? (raw.furniture as unknown[]).filter((x): x is string => typeof x === "string") : undefined,
    placed: Array.isArray(raw.placed) ? safe(() => sanitizePlaced(raw.placed, undefined, bloqueosCon(new Set(Array.isArray(raw.furniture) ? raw.furniture.filter((x): x is string => typeof x === "string") : []))), []) : undefined,
    superId: typeof raw.superId === "string" ? raw.superId : undefined,
    challenges: safe(() => parseChallenges(raw.challenges), undefined),
    ...(isObj(raw.retos) ? { retos: raw.retos as unknown as SaveData["retos"] } : {}),
    achievements: isObj(raw.achievements) ? raw.achievements : undefined,
    data: Math.max(0, Math.floor(num(raw.data, 0))),
    contracts: isObj(raw.contracts) && Array.isArray(raw.contracts.list) ? ({ ...raw.contracts, list: raw.contracts.list.filter((c) => isObj(c) && typeof c.kind === "string" && Number.isFinite(c.goal) && Number.isFinite(c.progress)) } as unknown as SaveData["contracts"]) : undefined,
    // (nivel, súperes, incursiones, retículas y armaduras: se añadieron al formato pero no se copiaban al cargar, así que
    //  al recargar una partida se perdían; quien los usa los valida al aplicarlos: migrateProgress, migrateReticles…)
    progress: isObj(raw.progress) ? (cleanProgress(raw.progress) as unknown as SaveData["progress"]) : undefined,
    supersOwned: Array.isArray(raw.supersOwned) ? (raw.supersOwned as unknown[]).filter((x): x is string => typeof x === "string") : undefined,
    raidsDone: typeof raw.raidsDone === "number" && Number.isFinite(raw.raidsDone) ? Math.max(0, Math.floor(raw.raidsDone)) : undefined,
    reticles: isObj(raw.reticles) ? { ...raw.reticles, unlocked: Array.isArray(raw.reticles.unlocked) ? raw.reticles.unlocked : [] } : undefined,
    armors: Array.isArray(raw.armors) || hasOld("armor") ? fixUids(sift("armor", raw.armors, fixArmor)) : undefined,
    worn: isObj(raw.worn) ? (Object.fromEntries(Object.entries(raw.worn).filter(([k, u]) => (ARMOR_SLOTS as string[]).includes(k) && (u === null || Number.isInteger(u)))) as SaveData["worn"]) : undefined,
    ...(raw.watch != null ? { watch: fixWatch(raw.watch) } : {}), ...(Array.isArray(raw.watchOwned) ? { watchOwned: fixWatchOwned(raw.watchOwned, fixWatch(raw.watch)) } : {}),
    ...(Array.isArray(raw.miscOwned) ? (() => { const o = [...new Set(raw.miscOwned.filter((x): x is string => typeof x === "string"))]; return { miscOwned: o, misc: fixMisc(raw.misc, o) }; })() : {}),
    campaign: isObj(raw.campaign) ? raw.campaign : undefined,
    ...(isObj(raw.ocio) ? { ocio: leeOcio(raw.ocio) } : {}),
    ...(isObj(raw.progreso) ? { progreso: raw.progreso as unknown as SaveData["progreso"] } : {}), // (se valida con migraProgreso)
    records: isObj(raw.records) ? { survival: Math.max(0, Math.floor(Number((raw.records as Raw).survival) || 0)), defense: Math.max(0, Math.floor(Number((raw.records as Raw).defense) || 0)), shaft: Math.max(0, Math.floor(Number((raw.records as Raw).shaft) || 0)), gallery: Math.max(0, Math.floor(Number((raw.records as Raw).gallery) || 0)), ...(Number((raw.records as Raw).torre) > 0 ? { torre: Math.floor(Number((raw.records as Raw).torre)) } : {}) } : undefined,
    game: typeof raw.game === "string" ? raw.game : undefined,
  };
  if (quarantine.length) data.quarantine = quarantine;
  return { ok: true, data, dropped };
}
/** Nivel y habilidades: un número dañado se quita (quien lo usa pone el suyo) sin perder el resto. */
function cleanProgress(p: Raw): Raw {
  const out = { ...p };
  for (const k of ["level", "xp", "superTokens"]) if (k in out && !Number.isFinite(out[k])) delete out[k];
  if ("skills" in out) out.skills = isObj(out.skills) ? Object.fromEntries(Object.entries(out.skills).filter(([, n]) => Number.isFinite(n))) : {};
  return out;
}

/**
 * Ajuste fino de los accesorios montados en un arma guardada (tanda 4): solo números válidos, recortados a [−1, 1]
 * y redondeados a 0,25; lo que no sirva se descarta. Sin la clave no hay ajuste (neutro), como en las partidas viejas.
 */
export function sanitizeMountedTune(s: WeaponSpec) {
  const raw = (s as unknown as Raw).accTune, out: Partial<Record<AccKind, number>> = {};
  if (isObj(raw)) for (const k of ["optic", "muzzle", "device"] as AccKind[]) { const t = cleanTune(raw[k]); if (t) out[k] = t; }
  s.accTune = Object.keys(out).length ? out : undefined;
}

/**
 * 93: munición del lanzador bajo el cañón. Sin lanzador montado, el campo se descarta; con él, se recorta a cargo y
 * reserva válidos y, si falta o es de otro lanzador, queda lleno (la pieza nueva viene lista). Sin migración de versión:
 * las partidas antiguas sencillamente no traen el campo y cargan con el lanzador lleno.
 */
export function sanitizeUbglAmmo(s: WeaponSpec) {
  if (!ubglOf(s)) { delete s.ubglAmmo; return; }
  ensureUbglState(s);
}

/**
 * 77b: las linternas y láseres ya no se montan bajo el cañón (ranura 3). Al cargar, cada arma guardada que lleve una
 * la conserva movida a su ranura de accesorio (4) si está libre, o la pieza vuelve al banco (con uid nuevo, por encima
 * de los del banco guardado). Como la pieza movida puede cambiar las estadísticas (piezas del kit con mod propio), la
 * banda de poder se reancla (bandRef a null: se recalcula al primer montaje). Devuelve cuántas armas reparó.
 */
export function migrateDeviceLights(weapons: SavedWeapon[], bank: AccItem[]): number {
  let uid = Math.max(0, ...bank.map((a) => a.uid)) + 1;
  let fixed = 0;
  for (const w of weapons) try {
    const s = w.spec, t = s.tweaks;
    if (!t) continue;
    // Pieza de dispositivo del kit en `parts` (armas modulares antiguas)
    const i = s.parts.findIndex((p) => p.role === "device" && isLight(p.from));
    const dev = i >= 0 ? s.parts[i].from : t.device?.id && isLight(t.device.id) ? t.device.id : null;
    if (!dev) continue;
    if (!t.light?.id) {
      const at = i >= 0 ? ([0, 0] as [number, number]) : t.device!.at;
      // La misma convención que refresh(): armas cortas en el costado del armazón, largas bajo el guardamanos
      const side = s.type === "pistol" || s.type === "revolver";
      s.tweaks = { ...t, device: i >= 0 ? t.device : null, light: { id: dev, at, side }, lightZone: { at, side } };
    } else {
      bank.push({ uid: uid++, kind: "light", id: dev });
      s.tweaks = { ...t, device: null };
    }
    if (i >= 0) s.parts.splice(i, 1);
    s.bandRef = undefined;
    fixed++;
  } catch { /* (un arma con los ajustes dañados no impide cargar las demás) */ }
  return fixed;
}

const ORDER = RARITIES.map((r) => r.id);
export interface SlotSummary { slot: SlotId | CopyId; empty: boolean; error?: LoadError; recovered?: "backup" | "partial"; name?: string; savedAt?: string; credits?: number; weapons?: number; best?: RarityId; playSeconds?: number }
export function summarize(slot: SlotId | CopyId, d: SaveData): SlotSummary {
  const best = d.weapons.reduce<RarityId | undefined>((b, w) => (!b || ORDER.indexOf(w.spec.rarity.id) > ORDER.indexOf(b) ? w.spec.rarity.id : b), undefined);
  return { slot, empty: false, name: d.name, savedAt: d.savedAt, credits: d.credits, weapons: d.weapons.length, best, playSeconds: d.playSeconds };
}

// ---------- Copias de seguridad ----------
/** Autoguardados de otras partidas (al empezar o cargar otra, el que había no se pisa: pasa aquí). */
export const PAST = ["past1", "past2", "past3", "past4"] as const;
/** Lo último de esta ventana cuando otra ventana se ha quedado con el autoguardado. */
export const ALT = "alt";
/** Partida de una versión posterior del juego que estaba en la ranura al guardar con esta. */
const FUTURE = ".future";
export type CopyId = (typeof PAST)[number] | typeof ALT | `${SlotId}${typeof BAK | typeof BROKEN | typeof FUTURE}`;
/** ¿Hay algo que conservar? (una partida recién empezada no merece una copia) */
const worth = (d: SaveData) => d.weapons.length + d.bank.length + (d.armors?.length ?? 0) + (d.grenades?.length ?? 0) + (d.gadgets?.length ?? 0) > 0 || (d.progress?.level ?? 1) > 1 || d.credits > 500;
/** Qué copia sale cuando no caben más: una de la misma partida con menos horas que otra; si no hay, la de menos horas. */
export function pickEvict(l: { game?: string; playSeconds: number }[]): number {
  const less = (a: number, b: number) => l[a].playSeconds < l[b].playSeconds, idx = l.map((_, i) => i);
  const dup = idx.filter((i) => l[i].game && idx.some((j) => j !== i && l[j].game === l[i].game && (less(i, j) || (l[i].playSeconds === l[j].playSeconds && i < j))));
  return (dup.length ? dup : idx).reduce((m, i) => (less(i, m) ? i : m));
}

/**
 * Gestor de ranuras: 3 manuales + autoguardado, sobre cualquier almacenamiento. Un fallo en una ranura no afecta al resto.
 * Reglas para no perder nada: (1) cada ranura conserva su partida anterior (storage.ts) y se lee de ella si la principal
 * está dañada; (2) el autoguardado de otra partida se archiva antes de pisarlo (`begin`); (3) una partida de versión
 * futura se aparta entera; (4) si otra ventana ha guardado en el autoguardado, esta no lo pisa: `save` falla con
 * «conflict» y deja lo suyo en `alt`.
 */
export class SaveManager {
  /** Escrituras del autoguardado que son de esta sesión (o la que cargó). */
  private own: (string | null)[] = [];
  private ready = false;
  private session: { from: string | null; loaded?: LoadResult } = { from: null };
  private starting: Promise<void> | null = null;
  constructor(private store: SaveStorage) {}
  usable() { return this.store.usable?.() ?? true; }

  /**
   * Esta ventana empieza a jugar: partida nueva (`from` null) o cargada de una ranura o copia (con su resultado). Desde
   * aquí el autoguardado es suyo; el que hubiera, si es de otra partida, se archiva. Si no hay sitio para archivarlo se
   * lanza «full» y el autoguardado no se toca (se reintenta solo en el siguiente).
   */
  begin(from: string | null, loaded?: LoadResult): Promise<void> { this.session = { from, loaded }; this.ready = false; this.starting = null; return this.prepare(); }
  private prepare(): Promise<void> {
    if (this.starting) return this.starting;
    const p: Promise<void> = this.start().then((own) => { if (this.starting === p) { this.own = own; this.ready = true; } }).finally(() => { if (this.starting === p) this.starting = null; });
    return (this.starting = p);
  }
  private async start() {
    const { from, loaded } = this.session;
    const cur = await this.store.read(AUTO), own = [from === AUTO && loaded?.ok ? loaded.rev ?? null : revOf(cur)];
    const text = sound(cur) ? cur : await this.store.read(AUTO + BAK), r = parseSave(sound(text) ? text : null);
    if (!r.ok && r.error === "newer") await this.put(AUTO + FUTURE, text!);
    else if (r.ok && from !== AUTO && worth(r.data)) await this.archive(text!, r.data);
    return own;
  }
  private put(key: string, text: string, opts: WriteOpts = { plain: true }) { return this.store.write(key, text, opts).catch((e) => { throw storeFail(e); }); }
  private async archive(text: string, d: SaveData) {
    const have: { key: string; text: string; game?: string; playSeconds: number }[] = []; let free: string | null = null;
    for (const key of PAST) {
      const t = await this.store.read(key), r = parseSave(sound(t) ? t : null);
      if (!r.ok) free ??= key; else if (t === text) return; else have.push({ key, text: t!, game: r.data.game, playSeconds: r.data.playSeconds });
    }
    if (free) return this.put(free, text);
    const all = [...have, { key: "", text, game: d.game, playSeconds: d.playSeconds }], out = all[pickEvict(all)];
    if (out.key) await this.put(out.key, text);
  }

  /** Guarda. Lanza StoreError («full», «blocked», «conflict» o «error»); lo que hubiera en la ranura sigue entero. */
  async save(slot: SlotId, data: SaveData) {
    const rev = newRev(), d = { ...data, version: SAVE_VERSION, savedAt: new Date().toISOString() }, text = seal(d, rev);
    if (slot !== AUTO) {
      const cur = await this.store.read(slot); if (sound(cur) && parseSave(cur).ok === false) await this.put(slot + FUTURE, cur);
      await this.put(slot, text, {}); return d;
    }
    // (con la sesión ya empezada no hay ninguna espera antes de escribir: sirve al cerrar la pestaña)
    if (!this.ready) await this.prepare();
    this.own.push(rev);
    try { await this.store.write(AUTO, text, { expect: this.own }); } catch (e) {
      const err = storeFail(e); this.own = this.own.filter((x) => x !== rev);
      if (err.kind === "conflict") await this.put(ALT, text).catch(() => undefined);
      throw err;
    }
    this.own = this.own.slice(Math.max(0, this.own.indexOf(rev)));
    return d;
  }
  /** ¿Ese texto del autoguardado es de otra ventana? (para avisar en cuanto ocurre, sin esperar a guardar) */
  foreign(text: string | null) { return this.ready && sound(text) && !this.own.includes(revOf(text)); }
  /** Esta ventana se queda con el autoguardado: lo que guardó la otra se archiva y lo propio deja de estar aparte. */
  async takeOver(data: SaveData) { await this.begin(null); await this.save(AUTO, data); await this.store.delete(ALT); }

  async load(slot: SlotId | CopyId): Promise<LoadResult> {
    try {
      const text = await this.store.read(slot);
      const r: LoadResult = text === null ? { ok: false, error: "missing" } : sound(text) ? parseSave(text) : { ok: false, error: "corrupt" };
      if (r.ok) return { ...r, rev: revOf(text) };
      if (r.error === "newer") return r;
      // Dañada o a medias: la copia anterior y, si no hay, lo que se pueda rescatar de lo que queda
      const bak = await this.store.read(slot + BAK), b = parseSave(sound(bak) ? bak : null);
      if (b.ok) return { ...b, recovered: "backup", rev: revOf(bak) };
      const p = text ? rescue(text) : null;
      return p ?? r;
    } catch { return { ok: false, error: "corrupt" }; }
  }
  private async summary(slot: SlotId | CopyId): Promise<SlotSummary> {
    const r = await this.load(slot);
    return r.ok ? { ...summarize(slot, r.data), recovered: r.recovered } : r.error === "missing" ? { slot, empty: true } : { slot, empty: false, error: r.error };
  }
  async list(): Promise<SlotSummary[]> {
    const out: SlotSummary[] = [];
    for (const slot of [AUTO, ...SLOTS] as SlotId[]) out.push(await this.summary(slot));
    return out;
  }
  /** Copias que se pueden recuperar. La copia de una ranura solo sale si tiene algo que la ranura no: más armas u otra partida. */
  async copies(): Promise<SlotSummary[]> {
    const out: SlotSummary[] = [];
    for (const key of [ALT, ...PAST] as CopyId[]) { const s = await this.summary(key); if (!s.empty) out.push(s); }
    for (const slot of [AUTO, ...SLOTS] as SlotId[]) {
      const bak = await this.load(`${slot}${BAK}`), main = bak.ok ? await this.load(slot) : null;
      if (bak.ok && main && !(main.ok && main.recovered === "backup") && (!main.ok || bak.data.weapons.length > main.data.weapons.length || (bak.data.game !== main.data.game && worth(bak.data)))) out.push(summarize(`${slot}${BAK}`, bak.data));
      for (const ext of [FUTURE, BROKEN] as const) { const s = await this.summary(`${slot}${ext}`); if (!s.empty) out.push(s); }
    }
    return out;
  }
  remove(slot: SlotId | CopyId) { return this.store.delete(slot); }
  /** Exporta una ranura como texto JSON (para copiarlo a otro equipo). Si no se puede cargar, sale tal cual está. */
  async exportSlot(slot: SlotId | CopyId): Promise<string | null> { const r = await this.load(slot); return r.ok ? JSON.stringify(r.data, null, 1) : this.store.read(slot).catch(() => null); }
  /** Importa un JSON a una ranura (se valida antes de escribir; si no es válido no se toca la ranura). */
  async importSlot(slot: SlotId, text: string): Promise<LoadResult> {
    const r = parseSave(text); if (!r.ok) return r;
    await this.put(slot, seal(r.data, newRev()), {});
    return r;
  }
}

/** Último recurso con una partida dañada y sin copia: lo que se entienda, si hay algo. */
function rescue(text: string): LoadResult | null {
  let r = parseSave(text, true);
  if (!r.ok) { const s = safe(() => salvage(text), null); if (s) r = parseSave(JSON.stringify(s), true); }
  return r.ok && worth(r.data) ? { ...r, recovered: "partial", rev: null } : null;
}
