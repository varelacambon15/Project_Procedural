// Partidas guardadas: formato con versión y migraciones, validación, resumen de ranura y gestor de ranuras sobre un
// almacenamiento abstracto (storage.ts). Las armas se guardan como datos (su descripción completa), nunca como mallas.
// Lo temporal (armas en el suelo, oleada en curso) no se guarda.
import { parseChallenges } from "./challenges";
import { RARITIES } from "../weapons/generator";
import { newAcc, setAccUid, type AccItem, type AccKind } from "../weapons/accbank";
import { cleanTune, tuneRow } from "../weapons/acctune";
import { LOADOUT_MAX, validateLoadout, type Loadout } from "../weapons/loadouts";
import { isLight } from "../weapons/lights";
import type { RarityId, WeaponSpec } from "../weapons/types";
import type { Purchase, ShopState } from "./shop";
import type { SaveStorage } from "./storage";
import { GRENADE_CARRY_MAX, GRENADE_KINDS, isGadgetGrenade, setGrenadeUid, type GrenadeKind, type GrenadeRarity, type GrenadeSpec } from "./grenades";
import { refreshGadget, type GadgetSpec } from "./gadgets";
import { sanitizePlaced, type PlacedFurniture } from "./furnplace";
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
  /** (E30) Nivel de textura de armas elegido con el valor por defecto nuevo (256). `pixelLevel` guardaba siempre 64. */
  pixelLevel2?: number;
  /** Contratos diarios y semanales (opcional: partidas antiguas no lo tienen). */
  contracts?: import("./contracts").ContractState;
  /** Datos de la ProcNet (DT, moneda de la forja, 03/12). */ data?: number;
  /** Reto diario y cadena semanal (03/12). */ challenges?: import("./challenges").ChallengeState;
  /** Granadas y la equipada (opcional). */
  grenades?: import("./grenades").GrenadeSpec[]; grenadeActive?: number; gadgets?: import("./gadgets").GadgetSpec[]; gadgetActive?: number; furniture?: string[]; placed?: PlacedFurniture[]; superId?: string;
  /** Nivel, experiencia y habilidades (opcional: las partidas antiguas empiezan al nivel de su mejor arma). */
  progress?: import("./progress").ProgressState;
  /** Súperes desbloqueados (fichas de súper, Spirit Nova secretas; se conservan los de módulos antiguos) y contador legado de incursiones (opcional). */ supersOwned?: string[]; raidsDone?: number;
  /** Tarea 5: progreso de retículas (bajas por familia de óptica y formas desbloqueadas; opcional). */ reticles?: unknown;
  /** Tarea 3: campaña Hack (niveles completados, desafíos, mejores tiempos; opcional: se valida con migrateCampaign). */ campaign?: unknown;
  /** Récords de oleadas alcanzadas en Supervivencia y Defensa del núcleo (opcional: partidas antiguas no lo tienen). */ records?: { survival?: number; defense?: number; shaft?: number; gallery?: number };
  /** Armaduras guardadas y las puestas por ranura (opcional). */ armors?: import("./armor").ArmorSpec[]; worn?: Partial<Record<import("./armor").ArmorSlot, number | null>>;
}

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
    (inv.equip ?? []).forEach((s, i) => { if (s) weapons.push({ spec: s, ammo: s.stats?.cargador ?? 0, area: "equip", index: i }); });
    (inv.pack ?? []).forEach((s, i) => { if (s) weapons.push({ spec: s, ammo: s.stats?.cargador ?? 0, area: "pack", index: i }); });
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
export type LoadResult = { ok: true; data: SaveData; dropped: number } | { ok: false; error: LoadError };

const isObj = (x: unknown): x is Raw => !!x && typeof x === "object" && !Array.isArray(x);
const RARITY_IDS = new Set(RARITIES.map((r) => r.id));

/** ¿Es una descripción de arma utilizable? (las que no lo son se descartan al cargar, sin perder el resto) */
function validWeapon(w: unknown): w is SavedWeapon {
  if (!isObj(w) || !isObj(w.spec)) return false;
  const s = w.spec as Raw;
  return typeof s.type === "string" && Array.isArray(s.parts) && s.parts.length > 0 && isObj(s.rarity) && RARITY_IDS.has((s.rarity as Raw).id as RarityId)
    && isObj(s.stats) && isObj(s.paint) && typeof s.name === "string" && (w.area === "equip" || w.area === "pack" || w.area === "storage") && Number.isInteger(w.index);
}

/** Lee el texto de un guardado: migra versiones antiguas, valida y repara lo que se puede. Nunca lanza. */
export function parseSave(text: string | null): LoadResult {
  if (text == null) return { ok: false, error: "missing" };
  let d: unknown;
  try { d = JSON.parse(text); } catch { return { ok: false, error: "corrupt" }; }
  if (!isObj(d) || typeof d.version !== "number") return { ok: false, error: "corrupt" };
  if (d.version > SAVE_VERSION) return { ok: false, error: "newer" };
  let raw: Raw = d;
  try {
    while ((raw.version as number) < SAVE_VERSION) {
      const m = MIGRATIONS[raw.version as number]; if (!m) return { ok: false, error: "invalid" };
      raw = m(raw);
    }
  } catch { return { ok: false, error: "invalid" }; }
  if (!Array.isArray(raw.weapons)) return { ok: false, error: "invalid" };
  const weapons = raw.weapons.filter(validWeapon);
  // Ajuste fino de los accesorios montados: se valida igual que el del banco (las partidas antiguas no lo traen)
  for (const w of weapons) { sanitizeMountedTune(w.spec); sanitizeUbglAmmo(w.spec); }
  // Banco: solo id y kind válidos. El `rarity` de las partidas antiguas se descarta aquí (los accesorios ya no tienen
  // rareza, 83c) sin perder ninguna pieza: los iguales se apilan por id en el taller. uid guardado si es válido;
  // si no viene o no sirve, uno nuevo.
  // (los uid nuevos empiezan detrás del mayor guardado: nunca chocan)
  if (Array.isArray(raw.bank)) setAccUid(1 + (raw.bank as unknown[]).reduce<number>((m, a) => { const u = isObj(a) ? Number(a.uid) : 0; return Number.isInteger(u) ? Math.max(m, u) : m; }, 0));
  const bank = Array.isArray(raw.bank)
    ? (raw.bank as unknown[]).filter((a): a is { uid?: unknown; kind: AccKind; id: string; tune?: unknown } => isObj(a) && typeof a.id === "string" && ["optic", "muzzle", "device", "light"].includes(a.kind as string))
      // El ajuste fino es de cada copia: número recortado a [−1, 1] y redondeado a 0,25 (las partidas viejas, sin
      // `tune`, cargan neutras: se omite el campo, que vale 0 igual que si no estuviera).
      .map((a) => { const uid = Number(a.uid), tune = tuneRow(a.kind as AccKind, a.id) ? cleanTune(a.tune) : 0; const it = Number.isInteger(uid) && uid > 0 ? { uid, kind: a.kind as AccKind, id: a.id } : newAcc(a.kind as AccKind, a.id); if (tune) it.tune = tune; return it; })
    : [];
  // 77b: las linternas y láseres ya no se montan bajo el cañón; las armas guardadas que lleven una se reparan al cargar
  migrateDeviceLights(weapons, bank);
  const shop: ShopState = isObj(raw.shop) ? { spent: Number(raw.shop.spent) || 0, history: Array.isArray(raw.shop.history) ? (raw.shop.history as Purchase[]).slice(0, 20) : [] } : { spent: 0, history: [] };
  // Escaparate (semilla, ronda, contador y vendidas) y garantía de la caja avanzada: solo si vienen y son válidos
  if (isObj(raw.shop) && isObj(raw.shop.showcase)) {
    const sc = raw.shop.showcase as Record<string, unknown>;
    if ([sc.seed, sc.round, sc.refreshAt].every((x) => Number.isFinite(Number(x))) && Array.isArray(sc.sold))
      shop.showcase = { seed: Number(sc.seed), round: Number(sc.round), refreshAt: Number(sc.refreshAt), sold: (sc.sold as unknown[]).map(Boolean) };
  }
  if (isObj(raw.shop) && Number.isFinite(Number(raw.shop.pity))) shop.pity = Math.max(0, Math.floor(Number(raw.shop.pity)));
  if (isObj(raw.shop) && Number.isFinite(Number(raw.shop.pityElite))) shop.pityElite = Math.max(0, Math.floor(Number(raw.shop.pityElite)));
  const num = (x: unknown, def: number) => (typeof x === "number" && Number.isFinite(x) ? x : def);
  const data: SaveData = {
    version: SAVE_VERSION, savedAt: typeof raw.savedAt === "string" ? raw.savedAt : new Date(0).toISOString(), name: typeof raw.name === "string" ? raw.name.slice(0, 32) : "",
    playSeconds: num(raw.playSeconds, 0), credits: Math.max(0, Math.floor(num(raw.credits, 0))), weapons, active: raw.active === 1 ? 1 : 0, bank, shop,
    // Configuraciones con nombre: se validan una a una y las inválidas se descartan (tope de 12); sin el campo, ninguna.
    loadouts: Array.isArray(raw.loadouts) ? (raw.loadouts as unknown[]).map(validateLoadout).filter((l): l is Loadout => !!l).slice(0, LOADOUT_MAX) : undefined,
    settings: isObj(raw.settings) ? raw.settings : {}, lang: typeof raw.lang === "string" ? raw.lang : "en", pixelLevel: num(raw.pixelLevel, 64), pixelLevel2: typeof raw.pixelLevel2 === "number" ? raw.pixelLevel2 : undefined,
    grenades: Array.isArray(raw.grenades) ? (raw.grenades as SaveData["grenades"])!.filter((g) => isObj(g) && typeof (g as Raw).kind === "string").slice(0, GRENADE_CARRY_MAX) : undefined,
    grenadeActive: typeof raw.grenadeActive === "number" ? raw.grenadeActive : -1,
    gadgets: Array.isArray(raw.gadgets) ? (raw.gadgets as SaveData["gadgets"])!.filter((g) => isObj(g) && typeof (g as Raw).kind === "string").map(refreshGadget).slice(0, 8) : undefined, // (torreta de supresión guardada: daño de apoyo vigente)
    gadgetActive: typeof raw.gadgetActive === "number" ? raw.gadgetActive : -1,
    furniture: Array.isArray(raw.furniture) ? (raw.furniture as unknown[]).filter((x): x is string => typeof x === "string") : undefined,
    placed: Array.isArray(raw.placed) ? sanitizePlaced(raw.placed) : undefined,
    superId: typeof raw.superId === "string" ? raw.superId : undefined,
    challenges: parseChallenges(raw.challenges),
    data: Math.max(0, Math.floor(num(raw.data, 0))),
    contracts: isObj(raw.contracts) && Array.isArray((raw.contracts as Raw).list) ? (raw.contracts as unknown as SaveData["contracts"]) : undefined,
    // (nivel, súperes, incursiones, retículas y armaduras: se añadieron al formato pero no se copiaban al cargar, así que
    //  al recargar una partida se perdían; quien los usa los valida al aplicarlos: migrateProgress, migrateReticles…)
    progress: isObj(raw.progress) ? (raw.progress as unknown as SaveData["progress"]) : undefined,
    supersOwned: Array.isArray(raw.supersOwned) ? (raw.supersOwned as unknown[]).filter((x): x is string => typeof x === "string") : undefined,
    raidsDone: typeof raw.raidsDone === "number" && Number.isFinite(raw.raidsDone) ? Math.max(0, Math.floor(raw.raidsDone)) : undefined,
    reticles: raw.reticles !== undefined ? raw.reticles : undefined,
    armors: Array.isArray(raw.armors) ? (raw.armors as unknown[]).filter((a) => isObj(a) && typeof (a as Raw).slot === "string") as SaveData["armors"] : undefined,
    worn: isObj(raw.worn) ? (raw.worn as SaveData["worn"]) : undefined,
    campaign: isObj(raw.campaign) ? raw.campaign : undefined,
    records: isObj(raw.records) ? { survival: Math.max(0, Math.floor(Number((raw.records as Raw).survival) || 0)), defense: Math.max(0, Math.floor(Number((raw.records as Raw).defense) || 0)), shaft: Math.max(0, Math.floor(Number((raw.records as Raw).shaft) || 0)), gallery: Math.max(0, Math.floor(Number((raw.records as Raw).gallery) || 0)) } : undefined,
  };
  return { ok: true, data, dropped: raw.weapons.length - weapons.length + ((raw.bank as unknown[] | undefined)?.length ?? 0) - bank.length };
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
  for (const w of weapons) {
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
  }
  return fixed;
}

const ORDER = RARITIES.map((r) => r.id);export interface SlotSummary { slot: SlotId; empty: boolean; error?: LoadError; name?: string; savedAt?: string; credits?: number; weapons?: number; best?: RarityId; playSeconds?: number }
export function summarize(slot: SlotId, d: SaveData): SlotSummary {
  const best = d.weapons.reduce<RarityId | undefined>((b, w) => (!b || ORDER.indexOf(w.spec.rarity.id) > ORDER.indexOf(b) ? w.spec.rarity.id : b), undefined);
  return { slot, empty: false, name: d.name, savedAt: d.savedAt, credits: d.credits, weapons: d.weapons.length, best, playSeconds: d.playSeconds };
}

/** Gestor de ranuras: 3 manuales + autoguardado, sobre cualquier almacenamiento. Un fallo en una ranura no afecta al resto. */
export class SaveManager {
  constructor(private store: SaveStorage) {}
  async save(slot: SlotId, data: SaveData) {
    const d = { ...data, version: SAVE_VERSION, savedAt: new Date().toISOString() };
    await this.store.write(slot, JSON.stringify(d));
    return d;
  }
  async load(slot: SlotId): Promise<LoadResult> {
    try { return parseSave(await this.store.read(slot)); } catch { return { ok: false, error: "corrupt" }; }
  }
  async list(): Promise<SlotSummary[]> {
    const out: SlotSummary[] = [];
    for (const slot of [AUTO, ...SLOTS] as SlotId[]) {
      const r = await this.load(slot);
      out.push(r.ok ? summarize(slot, r.data) : r.error === "missing" ? { slot, empty: true } : { slot, empty: false, error: r.error });
    }
    return out;
  }
  remove(slot: SlotId) { return this.store.delete(slot); }
  /** Exporta una ranura como texto JSON (para copiarlo a otro equipo). */
  async exportSlot(slot: SlotId): Promise<string | null> { const r = await this.load(slot); return r.ok ? JSON.stringify(r.data, null, 1) : null; }
  /** Importa un JSON a una ranura (se valida antes de escribir; si no es válido no se toca la ranura). */
  async importSlot(slot: SlotId, text: string): Promise<LoadResult> {
    const r = parseSave(text); if (!r.ok) return r;
    await this.store.write(slot, JSON.stringify(r.data));
    return r;
  }
}
