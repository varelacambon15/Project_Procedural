// Efectos de rareza como módulos de datos (src/data/effects.json) con lógica por eventos. Sin dibujo ni Three.js:
// el arma pregunta "¿qué cambia este disparo / impacto / baja?" y recibe multiplicadores y ACCIONES (explotar,
// encadenar, prender…), que ejecuta la capa de juego. Así no hay lógica de efectos suelta en gun.ts.
import { tipoManejo } from "./clase";
import data from "../data/effects.json";
import type { Effect, FireMode, RarityId, WeaponSpec } from "./types";
import { RECIPE_DEFS, TRADEOFF_MAX, type Recipe, type RStat } from "./recipes";
import { moduleAdsMult, moduleBurstRate, moduleEquipMult, moduleReloadMult, moduleShotMults } from "./modules";

export type Tier = "A" | "B" | "L";
export type El = "fuego" | "electrico" | "explosive";
export interface EffectDef {
  id: string; tier: Tier; family: string; tags: string[]; cost: number; events: string[];
  params?: Record<string, number>; element?: El; icon: string; color: string; name?: string; range?: [number, number]; overlap?: string; only?: string[];
  /** Rareza mínima del arma que puede llevarlo (además del nivel: B y L ya son de moradas y legendarias). */
  minRarity?: RarityId;
  /** Efecto escrito como receta (05-C): lo interpreta el ejecutor genérico. */
  recipe?: Recipe; names?: { es: string; en: string };
}
const EL_COLOR: Record<El, string> = { fuego: "#f07a2a", electrico: "#5cc8f0", explosive: "#ffb060" };
const TIER_COLOR: Record<Tier, string> = { A: "#d8d2c4", B: "#e8b25a", L: "#f08a24" };
export const EFFECT_DEFS: EffectDef[] = [
  ...(data.effects as unknown as EffectDef[]).map((e) => ({ ...e, color: e.color ?? TIER_COLOR[e.tier], tags: e.tags ?? [] })),
  // Recetas (05-C): se suman al catálogo con el mismo formato
  ...RECIPE_DEFS.map((r) => ({ id: r.id, tier: r.tier, family: r.family, tags: r.tags, cost: r.cost, events: r.events, element: r.element, icon: r.icon, color: r.element ? EL_COLOR[r.element] : TIER_COLOR[r.tier], name: r.name, names: r.names, recipe: r.recipe })),
];
/** Conversión elemental: orden en que rota el elemento al recargar. */
const EL_CYCLE: El[] = ["fuego", "electrico", "explosive"];
/** Penalización de daño directo por elemento: la misma que aplica computeStats a los elementos fijos. */
export const EL_DIRECT: Record<El, number> = { fuego: 1, electrico: 0.9, explosive: 0.85 };
export const effectDef = (id: string) => EFFECT_DEFS.find((e) => e.id === id);
export const EFFECTS_A = EFFECT_DEFS.filter((e) => e.tier === "A");
export const EFFECTS_B = EFFECT_DEFS.filter((e) => e.tier === "B");
export const EFFECTS_L = EFFECT_DEFS.filter((e) => e.tier === "L");
/**
 * Peso en el sorteo (28/12, «hay muchísimas armas explosivas»: lo era el 27,5 % de las moradas y legendarias). Todo lo que
 * estalla sale poco: explosivos, los de fuego que estallan, la conversión elemental y las firmas que son una explosión.
 */
const ESTALLAN = new Set(["widowmark", "verdict", "rc-l-resonance"]);
export const effectWeight = (d: Pick<EffectDef, "id" | "tier" | "element" | "recipe">): number => d.element === "explosive" ? 0.16 : d.id === "elemcycle" || d.recipe?.action === "explode" || ESTALLAN.has(d.id) ? 0.4 : 1;
/** Elige un efecto según su peso (gasta una sola tirada). */
export function pickEffect(r: () => number, pool: EffectDef[]): EffectDef {
  let x = r() * pool.reduce((a, d) => a + effectWeight(d), 0);
  for (const d of pool) if ((x -= effectWeight(d)) <= 0) return d;
  return pool[pool.length - 1];
}
const P = (id: string, k: string, d = 0) => effectDef(id)?.params?.[k] ?? d;
const RARITY_ORDER: RarityId[] = ["comun", "poco", "rara", "epica", "legendaria"];

/**
 * Núcleo de Plasma (legendaria pedida el 03/12; «Núcleo Solar» hasta el 22/12, de ahí el id `suncore`, que se conserva
 * porque está en las partidas guardadas): dispara esferas de plasma lentas que estallan al impactar, no gasta balas
 * y se sobrecalienta (bloqueo largo). `direct` y `splash` multiplican el daño base del arma; `minGap` limita la
 * cadencia (s entre esferas) para que sea un arma de golpes gordos y no una manguera.
 */
export const SUNCORE = { speed: 34, life: 2.5, direct: 2.4, splash: 1.0, radius: 2.6, heat: 0.15, overheat: 3.0, minGap: 0.3 } as const;
/** Impacto directo de la esfera por tipo: las automáticas pegan poco por bala y la cadencia de las esferas (`minGap`) las hundía. */
const PLASMA_DIRECT: Partial<Record<string, number>> = { rifle: 5.8, smg: 7.4, lmg: 8.8 };

/**
 * Perdigonada (E05): revólveres morados o legendarios que disparan como una escopeta. Número de perdigones, daño total
 * por disparo y cono en cadera (grados) van en effects.json. Al apuntar, el arma estrecha el cono como cualquier otra.
 */
export const PERDIGONADA_ID = "perdigonada";
/**
 * Dispersión en cadera (grados) de un arma de un solo proyectil, la misma fórmula que gun.ts `spread()` con aimT = 0.
 * shortcut: repite la fórmula de gun.ts porque el disparo no le pasa la dispersión real; si cambia allí, cambiar aquí.
 */
export const hipSpread = (precision: number) => (100 - precision) * 0.055 + 0.08;

/**
 * Reglas de combinación: familias distintas; como mucho un efecto de racha ("streak") y uno que multiplica daño
 * ("multiply"); como mucho un elemento; efectos limitados a ciertos tipos ("only") y a una rareza mínima (`rarity`).
 */
export function legalWith(current: Pick<Effect, "id">[], cand: EffectDef, type: string, rarity?: string): boolean {
  const defs = current.map((e) => effectDef(e.id)).filter(Boolean) as EffectDef[];
  if (defs.some((d) => d.family === cand.family)) return false;
  for (const tag of ["streak", "multiply", "element"]) if (cand.tags.includes(tag) && defs.some((d) => d.tags.includes(tag))) return false;
  if (cand.only && !cand.only.includes(type)) return false;
  if (cand.minRarity && rarity && RARITY_ORDER.indexOf(rarity as RarityId) < RARITY_ORDER.indexOf(cand.minRarity)) return false;
  // Contrapartidas: como mucho dos por arma, y la penalización de diseño del elemento (eléctrico, explosivo) cuenta
  if (tradeoffCount([...defs, cand]) > 2) return false;
  return true;
}
/** Distancia (m) a la que «Carga inestable» quita vida a quien dispara: solo a quemarropa (E36). */
export const SELF_BLAST_RANGE = 1.5;
/** Número de contrapartidas de un conjunto de efectos (las de las recetas más la del elemento eléctrico o explosivo). */
export function tradeoffCount(defs: EffectDef[]) {
  return defs.filter((d) => d.recipe?.tradeoff).length + (defs.some((d) => d.element === "electrico" || d.element === "explosive") ? 1 : 0);
}
/** Coste de poder total de los efectos de un arma (en %). */
export const effectsCost = (effects: Pick<Effect, "id">[]) => effects.reduce((a, e) => a + (effectDef(e.id)?.cost ?? 0), 0);

/**
 * Familia de armas lanzables: al recargar se lanza el arma y otra se construye en la mano (recarga «digistruct», E14).
 * `ThrowAux` lleva los números de los modos que disparan o persiguen.
 */
export type ThrowMode = "seek" | "cluster" | "legs" | "boomerang" | "orbit";
export interface ThrowAux { shot?: number; every?: number; seconds?: number; range: number; targets?: number; speed?: number }
const THROWN_GUNS = new Set(["throwaway", "bloodhound", "scatterbrain", "legs", "boomerang", "orbit"]);
export const isThrownGun = (sig: string | null | undefined) => !!sig && THROWN_GUNS.has(sig);

/** Alcance por defecto de cada salto de un rayo encadenado (m). Hasta E40 se usaba el número de objetivos como metros. */
export const CHAIN_RANGE = 5;
/** Enemigos a los que salta un rayo: cada salto va al más cercano al anterior, sin repetir y a menos de `range` m. */
export function chainHops<E>(from: E, all: E[], dist: (a: E, b: E) => number, jumps: number, range: number): E[] {
  const out: E[] = [];
  for (let src = from; out.length < jumps;) {
    let best: E | null = null, bd = range;
    for (const e of all) { if (e === from || out.includes(e)) continue; const d = dist(src, e); if (d < bd) { bd = d; best = e; } }
    if (best === null) break;
    out.push(best); src = best;
  }
  return out;
}

/** Acciones que pide un efecto; las ejecuta el juego (que sabe de posiciones, rayos y enemigos). */
export type FxAction<T, V> =
  | { type: "explode"; at: V; dmg: number; element: El | null; except?: T; color?: number }
  | { type: "chain"; from: T; dmg: number; n: number; /** Alcance de cada salto (m); sin él, CHAIN_RANGE. */ range?: number }
  | { type: "bounce"; from: T; at: V; dmg: number }
  | { type: "igniteNear"; at: V; radius: number; dmg: number; except?: T }
  | { type: "unstableNear"; at: V; radius: number; seconds: number; except?: T }
  | { type: "shards"; at: V; n: number; dmg: number }
  | { type: "strike"; target: T; radius: number; dmg: number }
  | { type: "shockwave"; at: V; radius: number; dmg: number }
  | { type: "later"; delay: number; action: FxAction<T, V> }
  | { type: "ammo"; n: number }
  | { type: "refill" }
  | { type: "echo"; delay: number }
  // Recetas (05-C): rayo en un punto, atracción (único estado de control aprobado, con tope) y explosión con autodaño
  | { type: "strikeAt"; at: V; radius: number; dmg: number }
  | { type: "pull"; at: V; radius: number; seconds: number; then: number }
  | { type: "selfBlast"; at: V; dmg: number; self: number }
  // Tanda 1 de efectos (03/12): curarse, empujar, arma lanzada que explota y balas por encima del cargador
  | { type: "heal"; n: number }
  | { type: "push"; target: T; at: V; k: number }
  | { type: "throwGun"; dmg: number; mode?: ThrowMode; aux?: ThrowAux }
  // Cañón fantasma (E40): réplica de la bala que atraviesa enemigos y paredes
  | { type: "ghost"; dmg: number; range: number }
  // Tanda 2 (04/12): botín extra y enemigos a la vista a través de las paredes
  | { type: "loot"; target: T }
  | { type: "reveal"; at: V; radius: number; seconds: number }
  | { type: "overfill"; n: number; cap: number }
  // Tanda 3 (04/12): carga de súper, mina que detona tras un instante y proyectiles buscadores
  | { type: "super"; n: number }
  | { type: "mine"; at: V; delay: number; dmg: number; radius: number }
  | { type: "mark"; target: T; seconds: number }
  // Tanda 7 (E40): recargar la otra arma y daño por tiempo (`dps` ya suma las pilas; renueva la duración)
  | { type: "nade"; /** Parte de una carga de granada que adelanta. */ k: number }
  | { type: "reloadOther" }
  | { type: "dot"; target: T; dps: number; seconds: number; color?: number }
  | { type: "floatGun"; shot: number; blast: number; seconds: number; every: number; range: number };

/**
 * Cambios de estadística de los efectos-receta (bonus pasivos y contrapartidas), para computeStats. Con suelos: el
 * cargador nunca baja de 1 bala (lo redondea computeStats), la cadencia y el alcance tienen tope de pérdida.
 */
export function recipeStatMods(effects: Pick<Effect, "id">[]) {
  // Multiplicadores (cargador, alcance, cadencia), puntos (precisión) y estadísticas recortadas por una contrapartida
  const m = { cargador: 1, alcance: 1, cadencia: 1, precision: 0, blocked: new Set<string>() };
  for (const e of effects) {
    const r = effectDef(e.id)?.recipe; if (!r) continue;
    if (r.action === "stat" && r.trigger === "passive") { if (r.stat === "mag") m.cargador *= 1 + r.value / 100; if (r.stat === "range") m.alcance *= 1 + r.value / 100; }
    const t = r.tradeoff; if (!t) continue;
    const v = Math.min(t.value, TRADEOFF_MAX[t.kind]) / 100;
    if (t.kind === "mag") { m.cargador *= 1 - v; m.blocked.add("cargador"); }
    if (t.kind === "rate") { m.cadencia *= 1 - v; m.blocked.add("cadencia"); }
    if (t.kind === "range") { m.alcance *= 1 - v; m.blocked.add("alcance"); }
    if (t.kind === "accuracy") { m.precision -= v * 100; m.blocked.add("precision"); }
  }
  m.cadencia = Math.max(0.6, m.cadencia); m.alcance = Math.max(0.55, m.alcance); m.precision = Math.max(-30, m.precision);
  return m;
}

/** Lo que cambia un disparo. */
export interface ShotMods { dmg: number; pellets: number; recoil: number; recoilV: number; pierce: number; critMult: number; forceCrit: boolean; spread: number; element: El | null }

/**
 * Estado y lógica de los efectos de UN arma. `T` es el tipo de enemigo y `V` el de posición (opacos para este módulo).
 */
/**
 * (19-12, petición del jugador) Explosivo en un arma automática: cada impacto suma una explosión del 40 % del daño, y a
 * 650-850 disparos/min eso la volvía la mejor opción con mucha diferencia. Se baja la cadencia un 30 %: contra un solo
 * blanco el daño queda casi igual (0,7 × 1,4 ≈ 0,98) y la ventaja pasa a ser el área. Solo los explosivos por impacto
 * («explosive», «timedpayload»); «unstable» estalla al matar y no escala con la cadencia.
 */
export const EXPLOSIVE_AUTO_RATE = 0.7;
export const explosiveAuto = (spec: Pick<WeaponSpec, "fireMode" | "effects">) => spec.fireMode === "auto" && spec.effects.some((e) => e.id === "explosive" || e.id === "timedpayload");
export class EffectRunner<T, V> {
  private has: (id: string) => boolean;
  private val: (id: string) => number;
  private killT = 0; private reloadAfterKill = false; private killclipT = 0;
  private rampage = 0; private rampageT = 0; private frenzyT = 0;
  private tally = 0; private tallyT = 0; private deadhand = false;
  private breath = 0; private relayT = 0; private sprintRun = 0; private kickT = 0; private volt = false; private voltT = 0;
  private spin = 0; private firingT = 0; private altFire = true;
  private marks = new Map<T, number>(); private tremor = new Map<T, number[]>();
  readonly sig: string | null;
  // Recetas: bonus temporales (con pilas), enfriamientos, contador de disparos, último contexto, furia y calor
  private recipes: { id: string; r: Recipe }[] = [];
  private buffs = new Map<string, { t: number; stacks: number }>(); private cds = new Map<string, number>();
  private shotN = 0; private killN = 0; private hitN = 0; private ctx = { aiming: false, moving: 0, near: 0, ammoFrac: 1 };
  private furyT = 0; private furyAfter = false;
  // Tanda 1 (03/12): marcas del rastreador (objetivo → hasta cuándo) y carga de la sobrecarga
  private tracked = new Map<T, number>(); private charge = 0;
  // Tanda 2: escáner (tiempo apuntando y enfriamiento) y racha del cañón al rojo
  private scanT = 0; private scanCd = 0; private hot = 0;
  // Tanda 3: reflejos (tras recibir daño), ruptura (pilas por objetivo), mina de bala y marca de presa
  private reflexT = 0; private rupture = new Map<T, { n: number; until: number }>(); private mineN = 0;
  private quarry: T | null = null; private quarryUntil = 0; private quarryT = 0;
  // Tanda 4 (17/12): pulso de salto, doblete, rebote de cargador y cargador creciente
  private jumpT = 0; private airShot = false; private wasAir = false; private doubleT = 0; private ammoLeft = 99; private grow = 0;
  // Tanda 5 (17/12): cierre rápido, gatillo templado, puntería creciente, mano derecha, carga por cabeza, aéreo y eco de recarga
  private quickClose = false; private aimStreak = 0; private aerialT = 0; private echoReload = false; private mainHand = false;
  // Tanda 6 (E40): aliento de combate, marca de calor, cadena de bajas y conversión elemental
  private combatT = 0; private combatIdle = 99; private heat = new Map<T, { until: number; shot: number; spent: number }>();
  private chainN = 0; private chainT = 0; private chainBolt = false; private cycleEl = 0;
  // Tanda 7 (E40): doble recarga, ventana de oportunidad, lluvia ácida, modo de ruptura y modo por apuntado
  private reloadOther = false; private slideBonusT = 0; private acid = new Map<T, { n: number; until: number }>();
  private breakHits = 0; private breakT = 0; private singleShot = false;
  private titheT = 0; private critBack = 0; private meleeT = 0; private gearT = 0; private bodyT = 0; private lastDist = 0; private splitN = 0; // Tanda 8 (28/12): diezmo de sangre, casquillo de vuelta, pendenciero, consagrada, buscacabezas y tridente
  private pelletN = 1; // (Cañón fantasma: la réplica lleva el daño de todos los perdigones del arma)

  constructor(readonly spec: WeaponSpec) {
    const ids = new Set(spec.effects.map((e) => e.id));
    this.has = (id) => ids.has(id);
    this.val = (id) => spec.effects.find((e) => e.id === id)?.value ?? 0;
    this.sig = spec.effects.find((e) => e.tier === "L")?.id ?? null;
    for (const e of spec.effects) { const r = effectDef(e.id)?.recipe; if (r) this.recipes.push({ id: e.id, r }); }
  }

  // ---------- Intérprete de recetas ----------
  private condOk(r: Recipe, big = false): boolean {
    const c = this.ctx;
    switch (r.cond) {
      case "always": return true;
      case "aiming": return c.aiming;
      case "hip": return !c.aiming;
      case "still": return c.moving < 0.1;
      case "moving": return c.moving > 0.3;
      case "near": return c.near >= 3;
      case "lowammo": return c.ammoFrac <= 0.3;
      case "big": return big;
      case "nth": return this.shotN % (r.n ?? 4) === 0;
      case "killnth": return this.killN > 0 && this.killN % (r.n ?? 5) === 0; // cada N bajas (el contador sube en kill())
      case "hitnth": return this.hitN > 0 && this.hitN % (r.n ?? 8) === 0;   // cada N impactos (el contador sube en afterHit())
      case "chance": return Math.random() * 100 < (r.chance ?? 30);
      case "afterkill": case "afterreload": return false; // son bonus temporales (buffs)
    }
  }
  private ready(id: string, r: Recipe) { if ((this.cds.get(id) ?? 0) > 0) return false; if (r.cooldown) this.cds.set(id, r.cooldown); return true; }
  private startBuff(id: string, r: Recipe) { const b = this.buffs.get(id); this.buffs.set(id, { t: r.duration ?? 4, stacks: Math.min(r.stacks ?? 1, (b?.stacks ?? 0) + 1) }); }
  /** Suma de bonus de una estadística (en %) por recetas activas ahora (condición cumplida o bonus temporal). */
  private statBonus(stat: RStat, big = false): number {
    let v = 0;
    for (const { id, r } of this.recipes) {
      if (r.stat !== stat) continue;
      if (r.action === "stat" && (r.trigger === "onShot" || r.trigger === "passive") && this.condOk(r, big)) v += r.value;
      const b = this.buffs.get(id); if (b && b.t > 0) v += r.value * b.stacks;
    }
    return v;
  }
  private tradeoff(kind: string) { let v = 0; for (const { r } of this.recipes) if (r.tradeoff?.kind === kind) v = Math.max(v, Math.min(r.tradeoff.value, TRADEOFF_MAX[r.tradeoff.kind])); return v; }
  /** Acciones de una receta disparada en un punto / sobre un objetivo. */
  private act(r: Recipe, at: V, target: T | null, baseDmg: number, except?: T): FxAction<T, V>[] {
    const el = this.element();
    switch (r.action) {
      case "explode": return r.tradeoff?.kind === "selfDamage" ? [{ type: "selfBlast", at, dmg: baseDmg * r.value, self: 6 }] : [{ type: "explode", at, dmg: baseDmg * r.value, element: el, except }];
      case "chain": return target ? [{ type: "chain", from: target, dmg: baseDmg * r.value, n: r.targets ?? 3 }] : [];
      case "ignite": return [{ type: "igniteNear", at, radius: r.radius ?? 4, dmg: baseDmg * r.value * 2, except }];
      case "shards": return [{ type: "shards", at, n: r.targets ?? 3, dmg: baseDmg * r.value }];
      case "strike": return [{ type: "strikeAt", at, radius: r.radius ?? 6, dmg: baseDmg * r.value }];
      case "pull": return [{ type: "pull", at, radius: r.radius ?? 8, seconds: Math.min(2, r.value), then: baseDmg * 1.5 }];
      default: return [];
    }
  }
  /** Balas que gasta cada disparo (racimo: varias; furia: ninguna). */
  ammoPerShot() { if (this.furyT > 0 || this.sig === "suncore") return 0; return Math.max(1, Math.round(this.tradeoff("ammoPerShot")) || 1); }
  /** Velocidad al apuntar (contrapartida de algunos cargadores grandes y el amortiguador de retroceso). */
  adsMult() { return (1 - this.tradeoff("ads") / 100) * moduleAdsMult(this.spec.tweaks?.light?.id); }
  /** Calor por disparo (0 si el arma no se sobrecalienta). */
  heatPerShot() { return this.sig === "suncore" ? SUNCORE.heat : this.tradeoff("heat") ? 0.045 : 0; }
  /** Segundos bloqueada al sobrecalentarse. */
  overheatTime() { return this.sig === "suncore" ? SUNCORE.overheat : 2.2; }
  /** Dispara esferas de energía en vez de balas (Núcleo de Plasma). */
  orbs() { return this.sig === "suncore"; }
  /** Multiplicador del impacto directo de la esfera, según el tipo de arma. */
  orbDirect() { return PLASMA_DIRECT[tipoManejo(this.spec)] ?? SUNCORE.direct; }
  /** Fuego automático forzado (modo furia). */
  autoFire() { return this.furyT > 0 || this.breakT > 0; }
  /** Modo de disparo efectivo. Modo por apuntado: ráfaga en cadera y tiro a tiro al apuntar; una ráfaga empezada no cambia. */
  fireMode(base: FireMode, inBurst = false): FireMode {
    if (this.autoFire()) { this.singleShot = false; return "auto"; }
    if (!this.has("aimmode")) return base;
    if (!inBurst) this.singleShot = this.ctx.aiming;
    return this.singleShot ? "semi" : "burst";
  }
  /** Disparos de la ráfaga que impone un efecto (null: los del arma). */
  burstSize() { return this.has("aimmode") ? P("aimmode", "burst", 3) : null; }
  /** Estado de furia (para la interfaz). */
  get fury() { return this.furyT; }

  /** Elemento actual (el "alternador" cambia entre fuego y eléctrico en cada cargador). */
  element(): El | null {
    if (this.sig === "alternator") return this.altFire ? "fuego" : "electrico";
    if (this.has("elemcycle")) return EL_CYCLE[this.cycleEl];
    return (this.spec.effects.find((e) => e.element)?.element as El | undefined) ?? null;
  }

  /** Paso de tiempo: temporizadores y efectos que dependen de apuntar, disparar o esprintar. */
  tick(dt: number, c: { aiming: boolean; firing: boolean; sprinting: boolean; grounded?: boolean; sliding?: boolean }) {
    const dec = (x: number) => Math.max(0, x - dt);
    this.killT = dec(this.killT); this.killclipT = dec(this.killclipT); this.frenzyT = dec(this.frenzyT);
    this.rampageT = dec(this.rampageT); if (this.rampageT <= 0) this.rampage = 0;
    this.tallyT = dec(this.tallyT); if (this.tallyT <= 0) this.tally = 0;
    this.reflexT = dec(this.reflexT); this.quarryT = dec(this.quarryT); this.doubleT = dec(this.doubleT); this.jumpT = dec(this.jumpT);
    this.aerialT = dec(this.aerialT);
    // Aliento de combate: cuenta mientras haya impactos recientes; se pierde al recibir daño o al salir del combate
    this.combatIdle += dt; this.combatT = this.combatIdle <= P("battlebreath", "gap", 4) ? this.combatT + dt : 0;
    this.slideBonusT = c.sliding && this.has("opportunity") ? P("opportunity", "seconds", 3) : dec(this.slideBonusT); // (cuenta desde que acaba el deslizamiento)
    this.breakT = dec(this.breakT); this.titheT = dec(this.titheT); this.meleeT = dec(this.meleeT); this.gearT = dec(this.gearT); this.bodyT = dec(this.bodyT);
    this.chainT = dec(this.chainT); if (this.chainT <= 0) this.chainN = 0;
    if (!c.firing) this.aimStreak = Math.max(0, this.aimStreak - P("growingaim", "decay", 60) * dt); // puntería creciente: se enfría al soltar
    this.relayT = dec(this.relayT); this.kickT = dec(this.kickT); this.voltT = dec(this.voltT); if (this.voltT <= 0) this.volt = false;
    for (const [k, b] of this.buffs) { b.t -= dt; if (b.t <= 0) this.buffs.delete(k); }
    for (const [k, t] of this.cds) this.cds.set(k, Math.max(0, t - dt));
    if (this.furyT > 0) { this.furyT = dec(this.furyT); if (this.furyT <= 0) this.furyAfter = true; }
    this.ctx.aiming = c.aiming;
    // Pulso de salto: si se disparó en el aire, al aterrizar da precisión durante un segundo
    if (c.grounded === false) this.wasAir = true;
    else if (c.grounded === true && this.wasAir) { this.wasAir = false; if (this.airShot) { this.jumpT = P("jumpulse", "seconds", 1); this.airShot = false; } }
    // Pulso firme: apuntar sin disparar acumula
    this.breath = c.aiming && !c.firing ? this.breath + dt : 0;
    // Sprint y fuego: tras esprintar un rato, bonus breve al dejar de esprintar
    if (c.sprinting) this.sprintRun += dt; else { if (this.sprintRun >= P("kickstart", "sprint", 1) && this.has("kickstart")) this.kickT = P("kickstart", "seconds", 2); this.sprintRun = 0; }
    // Cadencia creciente: sube mientras se dispara y baja al soltar
    this.firingT = c.firing ? this.firingT + dt : 0;
    if (this.sig === "overcharge") this.charge = c.firing ? this.charge : Math.min(P("overcharge", "charge", 2.5), this.charge + dt);
    this.spin = c.firing ? Math.min(P("spinup", "max", 80), this.spin + P("spinup", "perSecond", 40) * dt) : Math.max(0, this.spin - 120 * dt);
  }

  /** Al sacar el arma: relevo (bonus si la otra arma acaba de hacer daño); la racha se pierde al guardarla. */
  equip(otherDealtRecently: boolean, mainHand = false) {
    if (this.has("relay") && otherDealtRecently) this.relayT = P("relay", "seconds", 4);
    this.mainHand = mainHand;
    this.tally = 0;
  }

  /** Baja cuerpo a cuerpo con el arma en la mano (pendenciero). */ meleeKill() { if (this.has("brawler")) this.meleeT = P("brawler", "seconds", 6); }
  /** Granada lanzada o equipo usado (consagrada). */ gearUsed() { if (this.has("anointed")) this.gearT = P("anointed", "seconds", 6); }
  /** ¿Vuelve cargada tras `away` s guardada? */ holsterLoads(away: number) { return this.has("holsterload") && away >= P("holsterload", "seconds", 3); }

  /** Multiplicador de cadencia (frenesí, ritmo, cadencia creciente). */
  rateMult(): number {
    let m = 1;
    if (this.frenzyT > 0) m *= 1 + P("frenzy", "rate", 50) / 100;
    if (this.reflexT > 0) m *= 1 + P("reflexes", "rate", 15) / 100;
    if (this.has("battlebreath") && this.combatT >= P("battlebreath", "need", 10)) m *= 1 + P("battlebreath", "rate", 6) / 100;
    if (this.quickClose) m *= 1 + P("quickclose", "faster", 20) / 100;
    if (this.sig === "spinup") m *= 1 + this.spin / 100;
    const rb = this.statBonus("rate"); if (rb) m *= 1 + rb / 100;
    if (explosiveAuto(this.spec) || (this.spec.fireMode === "auto" && this.has("elemcycle") && this.element() === "explosive")) m *= EXPLOSIVE_AUTO_RATE;
    return m;
  }

  /** El jugador recibe daño (reflejos: más cadencia un momento). */
  hurt() { this.combatT = 0; if (this.has("reflexes")) this.reflexT = P("reflexes", "seconds", 2); }
  /** Bonus de la presa abatida en curso (s), para la interfaz y las pruebas. */
  /** ¿Lleva encima la marca del Rastreador o de la Viuda? (mapa) */ isTracked(t: T, now: number) { return (this.tracked.get(t) ?? 0) > now; }
  get quarryBonus() { return this.quarryT; }

  /** Lo que cambia el siguiente disparo. `ammoFrac` = balas que quedan / cargador y `sinceShot` = segundos sin disparar (antes de disparar). */
  shot(c: { fullMag: boolean; ammoFrac: number; aiming: boolean; nearCount: number; pellets: number; moving?: number; sinceShot?: number; crouched?: boolean; airborne?: boolean; ammoLeft?: number; /** Vida del jugador (0–1). */ hp?: number }): ShotMods {
    this.shotN++; this.ctx = { aiming: c.aiming, moving: c.moving ?? 0, near: c.nearCount, ammoFrac: c.ammoFrac };
    this.pelletN = c.pellets; this.ammoLeft = c.ammoLeft ?? 99; if (c.airborne && this.has("jumpulse")) this.airShot = true;
    const jumpBonus = this.jumpT > 0 ? Math.max(0, 1 - P("jumpulse", "bonus", 10) / 100) : 1;
    const m: ShotMods = { dmg: 1, pellets: c.pellets, recoil: 1 - this.val("steady") / 100, recoilV: 1, pierce: 1, critMult: 2 * (1 + this.val("headhunter") / 100), forceCrit: false, spread: 1, element: this.element() };
    // Módulos internos de la ranura Módulo (selectores y piezas de control).
    const sm = moduleShotMults(this.spec.tweaks?.light?.id, c.sinceShot);
    m.dmg *= sm.dmg; m.recoil *= sm.recoil; m.recoilV = sm.recoilV; m.spread *= sm.spread;
    if (this.has("doble")) { m.pellets *= 2; m.recoil *= 1.4; }
    // Perdigonada: el disparo sale como el de una escopeta (n perdigones en cono, daño total ×total repartido entre todos)
    if (this.has("perdigonada")) {
      const n = P("perdigonada", "pellets", 6);
      m.pellets = n; m.dmg *= P("perdigonada", "total", 1.1) / n; m.spread *= P("perdigonada", "cone", 6) / hipSpread(this.spec.stats.precision);
    }
    if (c.fullMag && this.has("opening")) m.dmg *= 1 + this.val("opening") / 100;
    if (this.killclipT > 0) m.dmg *= 1 + P("killclip", "bonus", 35) / 100;
    if (this.rampage > 0) m.dmg *= 1 + (P("rampage", "perKill", 10) / 100) * this.rampage;
    if (this.tally > 0) m.dmg *= 1 + Math.min(P("tally", "max", 10), this.tally * P("tally", "perKill", 2.5)) / 100;
    if (this.has("breath") && this.breath >= P("breath", "hold", 1.5)) { m.dmg *= 1 + P("breath", "bonus", 15) / 100; this.breath = 0; }
    if (this.has("lastbullets") && c.ammoFrac <= P("lastbullets", "fraction", 0.2)) m.dmg *= 1 + P("lastbullets", "bonus", 15) / 100;
    if (this.relayT > 0) m.dmg *= 1 + P("relay", "bonus", 15) / 100;
    if (this.has("surrounded") && c.nearCount >= P("surrounded", "count", 3)) m.dmg *= 1 + P("surrounded", "bonus", 12) / 100;
    if (this.kickT > 0) m.dmg *= 1 + P("kickstart", "bonus", 15) / 100;
    if (this.has("choke") && c.aiming) { m.spread *= 1 - P("choke", "spread", 50) / 100; m.dmg *= 1 + P("choke", "bonus", 10) / 100; }
    if (this.sig === "lastrounds" && c.ammoFrac <= 0.25) m.dmg *= 2;
    if (this.sig === "deadhand" && this.deadhand) { m.dmg *= 3; m.forceCrit = true; this.deadhand = false; }
    if (this.has("hotbarrel")) { this.hot = (c.sinceShot ?? 9) < P("hotbarrel", "window", 1) ? this.hot + 1 : 0; m.dmg *= 1 + Math.min(P("hotbarrel", "max", 25), this.hot * P("hotbarrel", "perShot", 2.5)) / 100; }
    if (this.has("doubletap")) m.dmg *= P("doubletap", "dmg", 60) / 100;
    if (this.quarryT > 0) m.dmg *= 1 + P("quarry", "bonus", 30) / 100;
    if (this.has("bulwark") && c.crouched) { m.dmg *= 1 + P("bulwark", "bonus", 10) / 100; m.recoil *= 1 - P("bulwark", "recoil", 20) / 100; }
    if (this.has("highcal")) { m.dmg *= 1 + P("highcal", "bonus", 12) / 100; m.recoil *= 1 + P("highcal", "recoil", 15) / 100; }
    if (this.has("tempered")) m.recoil *= Math.max(0.15, 1 - P("tempered", "recoil", 10) / 100);
    if (this.has("growingaim")) {
      this.aimStreak = (c.sinceShot ?? 9) < P("growingaim", "window", 0.35) ? Math.min(P("growingaim", "max", 40), this.aimStreak + P("growingaim", "perShot", 8)) : 0;
      m.spread *= Math.max(0.15, 1 - this.aimStreak / 100);
    }
    if (this.has("righthand") && this.mainHand) m.dmg *= 1 + P("righthand", "bonus", 12) / 100;
    if (this.aerialT > 0) m.dmg *= 1 + P("aerial", "dmg", 10) / 100;
    if (this.has("elemcycle") && this.sig !== "alternator") m.dmg *= EL_DIRECT[EL_CYCLE[this.cycleEl]];
    if (this.slideBonusT > 0) m.dmg *= 1 + P("opportunity", "bonus", 25) / 100;
    if (this.breakT > 0) m.recoil *= 1 - P("breakmode", "recoil", 35) / 100;
    if (this.has("finalround") && c.ammoLeft === 1 && (this.spec.stats?.cargador ?? 0) >= P("finalround", "minMag", 4)) m.dmg *= 1 + P("finalround", "bonus", 120) / 100;
    if (this.has("cornered") && c.hp != null) m.dmg *= 1 + P("cornered", "max", 45) / 100 * Math.min(1, Math.max(0, (0.9 - c.hp) / 0.7)); // (tope al 20 % de vida)
    if (this.has("prime") && c.hp != null && c.hp >= P("prime", "above", 0.95)) m.dmg *= 1 + P("prime", "bonus", 22) / 100;
    if (this.meleeT > 0) m.dmg *= 1 + P("brawler", "bonus", 35) / 100;
    if (this.gearT > 0) m.dmg *= 1 + P("anointed", "bonus", 25) / 100;
    if (this.has("metronome") && this.shotN % P("metronome", "every", 5) === 0) m.forceCrit = true;
    if (this.has("faceoff") && c.nearCount === 1) m.dmg *= 1 + P("faceoff", "bonus", 28) / 100;
    if (this.has("runngun") && (c.moving ?? 0) > 0.3) { m.spread *= 1 - P("runngun", "spread", 40) / 100; m.recoil *= 1 - P("runngun", "recoil", 25) / 100; }
    if (this.singleShot) m.dmg *= 1 + P("aimmode", "bonus", 45) / 100;
    let overPierce = 1;
    if (this.sig === "overcharge" && this.overcharged) { m.dmg *= P("overcharge", "mult", 3); overPierce = 3; m.element = "electrico"; this.charge = 0; }
    m.pierce = Math.max(overPierce, this.has("piercing") ? 3 : this.has("pierce") ? 2 : 1);
    // Recetas: daño, crítico, dispersión y retroceso (con su condición o bonus temporal), proyectiles y contrapartidas
    if (this.recipes.length) {
      const d = this.statBonus("dmg"); if (d) m.dmg *= 1 + d / 100;
      const cr = this.statBonus("crit"); if (cr) m.critMult *= 1 + cr / 100;
      const sp = this.statBonus("spread"); if (sp) m.spread *= Math.max(0.15, 1 - sp / 100);
      const rc = this.statBonus("recoil"); if (rc) m.recoil *= Math.max(0.15, 1 - rc / 100);
      const rk = this.tradeoff("recoil"); if (rk) m.recoil *= 1 + rk / 100;
      for (const { r } of this.recipes) if (r.action === "pellets") m.pellets = Math.min(24, m.pellets * r.value);
    }
    m.spread *= jumpBonus;
    this.quickClose = false; // (cierre rápido: solo el primer disparo tras recargar)
    return m;
  }
  /** Dispersión al apuntar (concentración). */
  spreadFocus(aimT: number) { return 1 - (this.val("adsfocus") / 100) * aimT; }

  /** Multiplicador del cuerpo a cuerpo con esta arma (culatazo rápido). */
  meleeMult() { return this.has("quickmelee") ? 1 + P("quickmelee", "bonus", 60) / 100 : 1; }
  /** Escáner: tras apuntar `hold` s seguidos, revela (una vez cada `cooldown` s). Devuelve el alcance y la duración o null. */
  scan(dt: number, aiming: boolean): { range: number; seconds: number } | null {
    if (!this.has("scanner")) return null;
    this.scanCd = Math.max(0, this.scanCd - dt); this.scanT = aiming ? this.scanT + dt : 0;
    if (this.scanT < P("scanner", "hold", 0.5) || this.scanCd > 0) return null;
    this.scanCd = P("scanner", "cooldown", 3) + P("scanner", "seconds", 3);
    return { range: P("scanner", "range", 30), seconds: P("scanner", "seconds", 3) };
  }
  /** Sobrecarga lista: el siguiente disparo va cargado (para la interfaz y el disparo). */
  get overcharged() { return this.sig === "overcharge" && this.charge >= P("overcharge", "charge", 2.5); }

  /**
   * Multiplicador del impacto sobre un objetivo concreto (primer golpe, cazatanques, ejecutor, disruptor, rastreador).
   * `low` = vida por debajo del umbral del ejecutor (fracción de la vida que le queda), `mech` = robot (no humanoide).
   */
  hitMult(t: { full: boolean; big: boolean; crit?: boolean; frac?: number; mech?: boolean; armored?: boolean; target?: T; now?: number; dist?: number }): number {
    let m = 1; this.lastDist = t.dist ?? 0;
    if (this.has("headseeker") && t.crit && this.bodyT > 0) m *= 1 + P("headseeker", "bonus", 25) / 100;
    if (this.has("longhaul") && t.dist != null) m *= 1 + Math.min(P("longhaul", "max", 30), Math.max(0, t.dist - P("longhaul", "from", 10)) * P("longhaul", "perMeter", 1.5)) / 100;
    if (this.has("executioner") && t.frac != null && t.frac < P("executioner", "below", 0.3)) m *= 1 + P("executioner", "bonus", 30) / 100;
    if (this.has("disruptor") && t.mech) m *= 1 + P("disruptor", "bonus", 25) / 100;
    if (this.has("elitehunter") && t.armored) m *= 1 + P("elitehunter", "bonus", 15) / 100;
    if (this.has("heavyhit")) m *= 1 + P("heavyhit", "bonus", 8) / 100;
    if (t.target != null && t.now != null && (this.tracked.get(t.target) ?? 0) > t.now) m *= 1 + P("tracker", "bonus", 15) / 100;
    if (t.target != null && t.now != null) { const r = this.rupture.get(t.target); if (r && r.until > t.now) m *= 1 + (r.n * P("rupture", "perStack", 6)) / 100; }
    if (t.target != null && t.now != null && this.heatReady(t.target, t.now)) m *= 1 + P("thermal", "bonus", 35) / 100;
    if (this.has("instigator") && t.full) m *= 1 + P("instigator", "bonus", 20) / 100;
    if (this.has("giantslayer") && t.big) m *= 1 + P("giantslayer", "bonus", 25) / 100;
    // Recetas "contra objetivos grandes" (daño; el crítico se aplica si el impacto es crítico)
    if (t.big) for (const { r } of this.recipes) if (r.cond === "big" && r.action === "stat") { if (r.stat === "dmg") m *= 1 + r.value / 100; if (r.stat === "crit" && t.crit) m *= 1 + r.value / 200; }
    return m;
  }

  /** Marca de calor que aprovecha este disparo: la dejó uno anterior o la está gastando este mismo (todos sus perdigones cuentan). */
  private heatReady(target: T, now: number) {
    const h = this.heat.get(target);
    return !!h && (h.spent === this.shotN || (h.spent < 0 && h.shot < this.shotN && h.until > now));
  }

  /** Acciones tras un impacto a un enemigo. */
  afterHit(h: { target: T; point: V; dmg: number; crit: boolean; baseDmg: number; now: number }): FxAction<T, V>[] {
    const out: FxAction<T, V>[] = [];
    this.hitN++;
    const el = this.element();
    if (el === "explosive" && !this.has("timedpayload") && !this.has("unstable")) out.push({ type: "explode", at: h.point, dmg: h.dmg * 0.4, element: "explosive", except: h.target });
    if (this.has("timedpayload")) out.push({ type: "later", delay: P("timedpayload", "delay", 0.6), action: { type: "explode", at: h.point, dmg: h.dmg * 0.55, element: "explosive" } });
    if (el === "electrico") out.push({ type: "chain", from: h.target, dmg: h.dmg * 0.4, n: 2 });
    this.combatIdle = 0;
    if (this.has("headseeker")) this.bodyT = h.crit ? 0 : P("headseeker", "seconds", 1.5);
    if (this.sig === "trident" && this.lastDist >= P("trident", "from", 12) && this.splitN !== this.shotN) { this.splitN = this.shotN; out.push({ type: "shards", at: h.point, n: P("trident", "n", 2), dmg: h.baseDmg * this.pelletN * P("trident", "mult", 0.35) }); }
    if (h.crit) {
      if (this.has("hemorrhage")) out.push({ type: "dot", target: h.target, dps: h.baseDmg * P("hemorrhage", "percent", 25) / 100, seconds: P("hemorrhage", "seconds", 4), color: 0xc21f1f });
      if (this.has("bloodtithe") && this.titheT <= 0) { this.titheT = P("bloodtithe", "cooldown", 0.6); out.push({ type: "heal", n: P("bloodtithe", "heal", 4) }); }
      if (this.has("critammo") && this.critBack !== this.shotN) { this.critBack = this.shotN; out.push({ type: "ammo", n: P("critammo", "ammo", 1) }); } // (una por disparo, no por perdigón)
    }
    // Térmica: un disparo marca y el siguiente gasta la marca (no la renueva), así que el bonus llega en disparos alternos
    if (this.has("thermal")) {
      if (this.heatReady(h.target, h.now)) this.heat.get(h.target)!.spent = this.shotN;
      else if (this.heat.get(h.target)?.shot !== this.shotN) this.heat.set(h.target, { until: h.now + P("thermal", "seconds", 2), shot: this.shotN, spent: -1 });
    }
    if (this.has("breakmode") && this.breakT <= 0 && ++this.breakHits >= P("breakmode", "hits", 10)) { this.breakHits = 0; this.breakT = P("breakmode", "seconds", 6); }
    if (this.has("acidrain")) {
      const a = this.acid.get(h.target), s = P("acidrain", "seconds", 4), n = Math.min(P("acidrain", "stacks", 3), (a && a.until > h.now ? a.n : 0) + 1);
      this.acid.set(h.target, { n, until: h.now + s });
      out.push({ type: "dot", target: h.target, dps: n * (P("acidrain", "flat", 4) + h.baseDmg * P("acidrain", "percent", 5) / 100), seconds: s });
    }
    if (this.chainBolt) { this.chainBolt = false; out.push({ type: "chain", from: h.target, dmg: h.baseDmg * P("killchain", "mult", 1.2), n: P("killchain", "targets", 3), range: P("killchain", "range", 12) }); }
    if (this.volt) { out.push({ type: "chain", from: h.target, dmg: h.baseDmg * 0.8, n: P("voltshot", "targets", 3) }); this.volt = false; }
    if (this.has("rebote")) out.push({ type: "bounce", from: h.target, at: h.point, dmg: h.dmg * 0.5 });
    if (this.has("magbounce") && this.ammoLeft > 0 && this.ammoLeft <= P("magbounce", "shots", 5)) out.push({ type: "bounce", from: h.target, at: h.point, dmg: h.dmg * 0.5 });
    if (this.has("tremors")) {
      const list = (this.tremor.get(h.target) ?? []).filter((x) => h.now - x < P("tremors", "window", 1)); list.push(h.now);
      if (list.length >= P("tremors", "hits", 3)) { out.push({ type: "shockwave", at: h.point, radius: P("tremors", "radius", 3), dmg: P("tremors", "damage", 60) + h.baseDmg * 0.5 }); list.length = 0; }
      this.tremor.set(h.target, list);
    }
    if (this.sig === "widowmark") {
      const n = (this.marks.get(h.target) ?? 0) + 1;
      if (n >= 5) { this.marks.delete(h.target); out.push({ type: "explode", at: h.point, dmg: h.baseDmg * 1.5, element: null, color: 0xc040ff }); } else this.marks.set(h.target, n);
    }
    if (this.has("tracker")) this.tracked.set(h.target, h.now + P("tracker", "seconds", 4));
    if (this.has("rupture")) { // (la pila sube tras el impacto: cuenta para los siguientes)
      const r = this.rupture.get(h.target), n = r && r.until > h.now ? r.n : 0;
      this.rupture.set(h.target, { n: Math.min(P("rupture", "stacks", 3), n + 1), until: h.now + P("rupture", "seconds", 4) });
    }
    if (this.has("bulletmine") && ++this.mineN % P("bulletmine", "every", 8) === 0)
      out.push({ type: "mine", at: h.point, delay: P("bulletmine", "delay", 1.5), dmg: h.baseDmg * P("bulletmine", "mult", 2) + P("bulletmine", "flat", 40), radius: P("bulletmine", "radius", 3) });
    if (this.sig === "quarry" && (this.quarry == null || h.now > this.quarryUntil)) { // (el primer enemigo que dañas es la presa)
      this.quarry = h.target; this.quarryUntil = h.now + P("quarry", "mark", 30);
      out.push({ type: "mark", target: h.target, seconds: P("quarry", "mark", 30) });
    }
    if (this.has("heavyhit")) out.push({ type: "push", target: h.target, at: h.point, k: P("heavyhit", "push", 0.5) });
    if (this.has("fragment") && h.crit) out.push({ type: "shards", at: h.point, n: P("fragment", "n", 3), dmg: h.baseDmg * P("fragment", "damage", 30) / 100 });
    if (this.sig === "verdict" && h.crit) out.push({ type: "explode", at: h.point, dmg: h.dmg * 0.8, element: null, except: h.target, color: 0xffd060 });
    for (const { id, r } of this.recipes) {
      if (!(r.trigger === "onHit" || (r.trigger === "onCrit" && h.crit))) continue;
      if (r.action === "stat" || r.action === "buff") continue;
      if (!this.condOk(r) || !this.ready(id, r)) continue;
      out.push(...this.act(r, h.point, h.target, h.baseDmg, r.action === "explode" ? h.target : undefined));
    }
    return out;
  }

  /** Acciones al matar. */
  kill(k: { target: T; point: V; baseDmg: number; mag: number; head?: boolean; airborne?: boolean }): FxAction<T, V>[] {
    const out: FxAction<T, V>[] = [];
    this.killN++;
    this.killT = 3;
    if (this.has("doublekill")) {
      if (this.doubleT > 0) { out.push({ type: "super", n: P("doublekill", "charge", 6) / 100 }); this.doubleT = 0; }
      else this.doubleT = P("doublekill", "window", 2);
    }
    if (this.has("killchain")) {
      this.chainN++; this.chainT = P("killchain", "window", 3);
      if (this.chainN >= P("killchain", "kills", 3)) { this.chainN = 0; this.chainBolt = true; }
    }
    if (this.has("demolition")) out.push({ type: "nade", k: P("demolition", "charge", 20) / 100 });
    if (this.has("subsistence")) out.push({ type: "ammo", n: Math.ceil(k.mag * P("subsistence", "refill", 20) / 100) });
    if (this.sig === "bloodoath") { out.push({ type: "heal", n: P("bloodoath", "heal", 15) }); if (k.head) out.push({ type: "refill" }); }
    if (this.has("heirbullet")) out.push({ type: "bounce", from: k.target, at: k.point, dmg: k.baseDmg * P("heirbullet", "mult", 1.1) });
    if (this.has("scavenger")) out.push({ type: "ammo", n: 1 });
    if (this.has("frenzy")) this.frenzyT = P("frenzy", "seconds", 5);
    if (this.has("rampage")) { this.rampage = Math.min(P("rampage", "max", 3), this.rampage + 1); this.rampageT = P("rampage", "seconds", 4); }
    if (this.has("tally")) { this.tally++; this.tallyT = P("tally", "seconds", 6); }
    if (this.has("spreadfire")) out.push({ type: "igniteNear", at: k.point, radius: P("spreadfire", "radius", 5), dmg: k.baseDmg, except: k.target });
    if (this.has("unstable")) out.push({ type: "unstableNear", at: k.point, radius: P("unstable", "radius", 6), seconds: P("unstable", "seconds", 4), except: k.target });
    if (this.sig === "olddog") out.push({ type: "refill" });
    if (this.has("bonusloot") && Math.random() * 100 < P("bonusloot", "chance", 15)) out.push({ type: "loot", target: k.target });
    if (this.has("recon")) out.push({ type: "reveal", at: k.point, radius: P("recon", "radius", 20), seconds: P("recon", "seconds", 5) });
    if (this.has("recovery")) out.push({ type: "heal", n: P("recovery", "heal", 6) });
    if (this.sig === "hoarder") out.push({ type: "overfill", n: 1, cap: 1 + P("hoarder", "cap", 50) / 100 });
    if (this.has("residue")) out.push({ type: "super", n: P("residue", k.head ? "head" : "kill", 1.5) / 100 });
    if (this.has("headcharge") && k.head) out.push({ type: "super", n: P("headcharge", "charge", 4) / 100 });
    if (this.has("aerial") && k.airborne) { out.push({ type: "super", n: P("aerial", "charge", 4) / 100 }); this.aerialT = P("aerial", "seconds", 2); }
    if (this.has("reloadecho")) this.echoReload = true;
    if (this.has("coldhead") && k.head) out.push({ type: "ammo", n: Math.ceil(k.mag * P("coldhead", "refill", 50) / 100) });
    if (this.sig === "quarry" && this.quarry === k.target) { this.quarry = null; this.quarryT = P("quarry", "seconds", 8); out.push({ type: "refill" }); }
    this.tracked.delete(k.target); this.rupture.delete(k.target); this.heat.delete(k.target); this.acid.delete(k.target);
    if (this.sig === "deadhand") this.deadhand = true;
    if (this.sig === "stormcaller") out.push({ type: "strike", target: k.target, radius: 8, dmg: k.baseDmg * 1.2 });
    for (const { id, r } of this.recipes) {
      if (r.cond === "afterkill") { this.startBuff(id, r); continue; }
      if (r.trigger !== "onKill") continue;
      if (r.action === "buff") { this.startBuff(id, r); continue; }
      if (r.action === "fury") { if (this.ready(id, r)) this.furyT = r.value; continue; }
      if (!this.condOk(r) || !this.ready(id, r)) continue;
      out.push(...this.act(r, k.point, k.target, k.baseDmg, k.target));
    }
    return out;
  }

  /** Acciones tras un disparo completo (todas las balas). */
  afterShot(c: { shotCount: number; firstHit: V | null; echo: boolean; baseDmg: number; hitAny: boolean; firstTarget?: T | null }): FxAction<T, V>[] {
    const out: FxAction<T, V>[] = [];
    // Recetas "cada N disparos" con acción (explosión, cadena, rayo) en el primer impacto
    if (!c.echo && c.firstHit != null) for (const { id, r } of this.recipes) {
      if (r.trigger !== "onShot" || r.cond !== "nth" || r.action === "stat" || r.action === "pellets") continue;
      if (this.shotN % (r.n ?? 4) !== 0 || !this.ready(id, r)) continue;
      out.push(...this.act(r, c.firstHit, c.firstTarget ?? null, c.baseDmg));
    }
    if (this.sig === "requiem" && c.shotCount % 6 === 0 && c.firstHit) out.push({ type: "shards", at: c.firstHit, n: 6, dmg: c.baseDmg * 0.4 });
    if (!c.echo && this.sig === "ghostcannon" && c.shotCount % P("ghostcannon", "every", 7) === 0)
      out.push({ type: "ghost", dmg: c.baseDmg * this.pelletN * P("ghostcannon", "mult", 2.5), range: P("ghostcannon", "range", 120) });
    if (!c.echo && this.has("spectral") && c.shotCount % P("spectral", "every", 9) === 0) out.push({ type: "ghost", dmg: c.baseDmg * this.pelletN * P("spectral", "mult", 1.2), range: P("spectral", "range", 70) });
    if (!c.echo && this.has("doubletap")) out.push({ type: "echo", delay: P("doubletap", "delay", 0.07) });
    if (!c.echo && this.has("eco") && c.shotCount % 5 === 0) out.push({ type: "echo", delay: 0.5 });
    if (!c.echo && this.sig === "echochamber" && c.shotCount % 4 === 0) out.push({ type: "echo", delay: 0.25 }, { type: "echo", delay: 0.5 });
    if (!c.echo && !c.hitAny && this.has("refund") && Math.random() * 100 < P("refund", "chance", 15)) out.push({ type: "ammo", n: 1 });
    // Cargador creciente: cada disparo seguido suma +1 al cargador (hasta +100 %); se reinicia al recargar
    if (!c.echo && this.has("growingmag")) {
      const base = this.spec.stats?.cargador ?? 0;
      if (this.grow < Math.floor(base * P("growingmag", "cap", 100) / 100)) { this.grow++; out.push({ type: "ammo", n: P("growingmag", "perShot", 1) }); }
    }
    return out;
  }
  /** Tamaño efectivo del cargador (cargador creciente: +1 por disparo hasta +100 %; se reinicia al recargar). */
  magSize(base: number): number {
    if (!this.has("growingmag")) return base;
    return base + Math.min(this.grow, Math.floor(base * P("growingmag", "cap", 100) / 100));
  }

  /** Multiplicador del tiempo de recarga (`ammoFrac` = lo que queda en el cargador al empezar). */
  reloadMult(ammoFrac = 0): number {
    let m = moduleReloadMult(this.spec.tweaks?.light?.id);
    if (this.has("tactical") && ammoFrac > 0) m *= 1 - P("tactical", "faster", 25) / 100;
    if (this.has("emptyreload") && ammoFrac <= 0) m *= 1 - P("emptyreload", "faster", 20) / 100;
    if (isThrownGun(this.sig) || this.sig === "partingshot") m *= 0.6; // (no se recarga: aparece un arma nueva en la mano)
    if (this.killT > 0 && this.has("killreload")) m *= 1 - this.val("killreload") / 100;
    if (this.has("rapid")) m *= 1 - P("rapid", "reload", 10) / 100;
    // Recetas: recarga más rápida (con su condición o tras una baja), contrapartida de recarga lenta y resaca de la furia
    const rb = this.statBonus("reload"); if (rb) m *= Math.max(0.2, 1 - rb / 100);
    const rt = this.tradeoff("reload"); if (rt && !this.recipes.some((x) => x.r.action === "fury")) m *= 1 + rt / 100;
    if (this.furyAfter) { m *= 1 + (rt || 100) / 100; this.furyAfter = false; }
    this.reloadAfterKill = this.killT > 0;
    this.tally = 0; // la racha se pierde al recargar
    return m;
  }
  /** Al empezar a recargar: el arma de usar y tirar sale volando y explota (más fuerte cuantas más balas le queden). */
  reloadStart(ammoLeft: number, baseDmg: number): FxAction<T, V>[] {
    const dmg = baseDmg * (2 + 0.5 * ammoLeft);
    this.reloadOther = ammoLeft <= 0 && this.has("doublereload");
    if (this.sig === "throwaway") return [{ type: "throwGun", dmg }];
    if (this.sig === "bloodhound") return [{ type: "throwGun", dmg, mode: "seek" }];      // (rueda hasta el enemigo más cercano)
    if (this.sig === "scatterbrain") return [{ type: "throwGun", dmg: dmg * 0.4, mode: "cluster" }]; // (4 cargas de racimo)
    if (this.sig === "legs" || this.sig === "boomerang" || this.sig === "orbit") {
      const v = (k: string) => effectDef(this.sig!)?.params?.[k], shot = v("shot");
      return [{ type: "throwGun", dmg: dmg * v("blast")! / 100, mode: this.sig, aux: { shot: shot == null ? undefined : baseDmg * shot / 100, every: v("every"), seconds: v("seconds"), range: v("range")!, targets: v("targets"), speed: v("speed") } }];
    }
    if (this.sig === "partingshot") return [{ type: "floatGun", shot: baseDmg * P("partingshot", "shot", 60) / 100, blast: baseDmg * P("partingshot", "blast", 3), seconds: P("partingshot", "seconds", 5), every: P("partingshot", "every", 0.2), range: P("partingshot", "range", 30) }];
    return [];
  }
  /** Fin de la recarga. Devuelve las acciones que pide (eco de recarga). */
  reloadEnd(): FxAction<T, V>[] {
    const out: FxAction<T, V>[] = [];
    this.grow = 0;
    if (this.reloadOther) { this.reloadOther = false; out.push({ type: "reloadOther" }); }
    this.quickClose = this.has("quickclose");
    if (this.has("reloadecho") && this.echoReload) { out.push({ type: "ammo", n: P("reloadecho", "ammo", 1) }); this.echoReload = false; }
    if (this.reloadAfterKill && this.has("killclip")) this.killclipT = P("killclip", "seconds", 4);
    if (this.reloadAfterKill && this.has("voltshot")) { this.volt = true; this.voltT = P("voltshot", "seconds", 5); }
    if (this.sig === "alternator") this.altFire = !this.altFire;
    this.cycleEl = (this.cycleEl + 1) % EL_CYCLE.length;
    for (const { id, r } of this.recipes) if (r.cond === "afterreload" || (r.trigger === "onReloadEnd" && r.action === "buff")) this.startBuff(id, r);
    return out;
  }
  /** Sacar el arma más rápido (quickdraw). */
  equipFast() { return this.has("quickdraw"); }
  /** Multiplicador del tiempo de sacar/guardar el arma (asa de desenfunde). */
  equipMult() { return moduleEquipMult(this.spec.tweaks?.light?.id); }
  /** Cadencia dentro de la ráfaga (selector de ráfaga). */
  burstRate() { return moduleBurstRate(this.spec.tweaks?.light?.id); }
}
