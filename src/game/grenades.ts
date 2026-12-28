// Granadas equipables (estilo looter shooter): cada una es un objeto con tipo, rareza y estadísticas propias. Solo se
// lanzan si hay una equipada; tienen cargas que se recargan solas con el tiempo (según tipo y rareza).
// Datos y generación puros (sin DOM ni three): los usa gun.ts (lanzamiento), la tienda y el inventario.

export type GrenadeKind = "frag" | "incendiary" | "shock" | "cluster" | "singularity" | "sticky" | "time" | "orb" | "knife" | "mine" | "chain" | "harpoon" | "dirfrag" | "smoke" | "shockchain" | "siren" | "cryo" | "ink" | "snare" | "axe" | "ebeam" | "espread" | "epulse" | "estream" | "eblade" | "remote";
/** Los 5 tipos reclasificados desde equipamiento: se lanzan con G pero su efecto sigue en gadgetfx. */
export const GADGET_GRENADE_KINDS = ["orb", "knife", "mine", "chain", "harpoon"] as const;
export type GadgetGrenadeKind = (typeof GADGET_GRENADE_KINDS)[number];
/** Todas las que se lanzan con G y cuyo efecto vive en gadgetfx: las cinco reclasificadas y el hacha, que nació ya como arrojadiza. */
export const isGadgetGrenade = (k: string): k is GadgetGrenadeKind | "axe" => k === "axe" || (GADGET_GRENADE_KINDS as readonly string[]).includes(k);
/** Tope de granadas en la mochila: 16 = 8 que ya se podían llevar + hasta 8 equipos de los 5 tipos reclasificados. */
export const GRENADE_CARRY_MAX = 16;
export const canCarryGrenade = (count: number): boolean => count < GRENADE_CARRY_MAX;
export type GrenadeRarity = "comun" | "poco" | "rara" | "epica" | "legendaria";
export interface GrenadeSpec {
  uid: number; kind: GrenadeKind; rarity: GrenadeRarity; seed: number;
  /** Daño de la explosión (en el centro; cae con la distancia). */ damage: number;
  /** Radio en metros. */ radius: number;
  /** Cargas máximas y segundos por carga. */ charges: number; recharge: number;
  /** Mecha en segundos (las adhesivas explotan al pegarse). */ fuse: number;
  /** Cargas que le quedan a esta granada (opcional: partida vieja o granada recién creada entra llena). */
  loaded?: number;
}

interface KindDef { damage: number; radius: number; charges: number; recharge: number; fuse: number; element: "fuego" | "electrico" | "explosive" | null; color: number }
export const GRENADE_KINDS: Record<GrenadeKind, KindDef> = {
  // Fragmentación: el estándar
  frag: { damage: 220, radius: 6, charges: 2, recharge: 12, fuse: 1.6, element: "explosive", color: 0x6a7a50 },
  // Incendiaria: menos estallido, prende fuego y deja un charco que sigue quemando (fireZone)
  incendiary: { damage: 130, radius: 5.5, charges: 2, recharge: 13, fuse: 1.5, element: "fuego", color: 0xd8602a },
  // Descarga: aturde a todos los de la zona
  shock: { damage: 100, radius: 7, charges: 3, recharge: 11, fuse: 1.3, element: "electrico", color: 0x4ad8ff },
  // Racimo: suelta 4 bombetas alrededor al explotar
  cluster: { damage: 160, radius: 4.5, charges: 1, recharge: 15, fuse: 1.7, element: "explosive", color: 0xc8a040 },
  // Singularidad: atrae a los enemigos al centro un instante y luego estalla
  singularity: { damage: 200, radius: 8, charges: 1, recharge: 18, fuse: 1.4, element: null, color: 0x9a6aff },
  // Adhesiva: se pega al primer enemigo que toca y estalla enseguida
  sticky: { damage: 260, radius: 4, charges: 2, recharge: 14, fuse: 0.6, element: "explosive", color: 0x48c070 },
  // Tiempo (estasis): algo de daño al estallar; suspende en el aire a los cercanos y al soltarlos caen (el efecto vive en timegrenade.ts)
  time: { damage: 90, radius: 5, charges: 2, recharge: 14, fuse: 1.6, element: null, color: 0x46d8e8 },
  // Antes equipamiento: mismos números que en GADGET_KINDS (power -> damage); el efecto sigue en gadgetfx.
  orb: { damage: 260, radius: 4, charges: 2, recharge: 15, fuse: 1.5, element: "explosive", color: 0xb070ff },
  knife: { damage: 130, radius: 30, charges: 3, recharge: 7, fuse: 0.5, element: null, color: 0xd0d8e0 },
  mine: { damage: 340, radius: 3.5, charges: 2, recharge: 17, fuse: 1.5, element: "explosive", color: 0xff4040 },
  chain: { damage: 160, radius: 3.5, charges: 1, recharge: 18, fuse: 1.5, element: "explosive", color: 0xff9a40 },
  harpoon: { damage: 150, radius: 6, charges: 2, recharge: 14, fuse: 1.5, element: "electrico", color: 0x6ad8ff },
  // Nuevas (lista 19): fragmentación dirigida, humo, cadena eléctrica, señuelo sonoro, congelación y tinta.
  // Dirigida: se arma al caer y revienta en cuanto detecta movimiento cerca (proximityTriggered).
  dirfrag: { damage: 210, radius: 5.5, charges: 2, recharge: 13, fuse: 1.5, element: "explosive", color: 0x7f8f5a },
  // Humera: nube densa que corta la visión y empeora la puntería de los enemigos que están dentro.
  smoke: { damage: 20, radius: 6.5, charges: 2, recharge: 12, fuse: 1.2, element: null, color: 0x9aa4a8 },
  // Choque en cadena: estalla y el rayo salta a los 2 enemigos más cercanos (3 en total).
  shockchain: { damage: 130, radius: 5, charges: 2, recharge: 14, fuse: 1.3, element: "electrico", color: 0x55e0ff },
  // Señuelo sonoro: sin daño; atrae a los enemigos de la zona durante unos segundos.
  siren: { damage: 0, radius: 10, charges: 2, recharge: 14, fuse: 1.0, element: null, color: 0xff7a2a },
  // Congelación: poco daño, ralentiza a todos los de la zona.
  cryo: { damage: 60, radius: 5.5, charges: 2, recharge: 12, fuse: 1.3, element: null, color: 0x8ad8ff },
  // Tinta: marca a los enemigos de la zona para el jugador (los resalta a través del humo y las paredes).
  ink: { damage: 40, radius: 6, charges: 2, recharge: 11, fuse: 1.2, element: null, color: 0x6a4ad8 },
  // Cepo láser: al caer salta, flota y tiende doce haces; salta contra quien corta uno (snare.ts).
  snare: { damage: 320, radius: 5, charges: 2, recharge: 18, fuse: 1.1, element: "explosive", color: 0xff4a24 },
  // Hacha arrojadiza (27/12): el golpe directo que antes daba el cuchillo, pero pesada: vuela lenta, cae y da vueltas.
  axe: { damage: 260, radius: 26, charges: 2, recharge: 12, fuse: 0.5, element: null, color: 0xc8b090 },
  // Rayos de energía (28/12, energia.ts): salen de la palma tras una carga corta. El daño es el total de cada lanzamiento…
  ebeam: { damage: 430, radius: 3.5, charges: 1, recharge: 18, fuse: 0, element: "electrico", color: 0x2f8dff },
  espread: { damage: 384, radius: 4, charges: 2, recharge: 14, fuse: 0, element: "electrico", color: 0xffcf2a },
  epulse: { damage: 210, radius: 4.5, charges: 2, recharge: 11, fuse: 0, element: "electrico", color: 0x35e0d0 },
  // …salvo en la onda continua, que va con medidor: daño por segundo, y `fuse` son los segundos que dura lleno
  estream: { damage: 230, radius: 1, charges: 1, recharge: 14, fuse: 3.2, element: "electrico", color: 0x4a7dff },
  eblade: { damage: 290, radius: 3.4, charges: 2, recharge: 14, fuse: 0, element: null, color: 0x25f0a0 },
  // Explosivo remoto: se pega donde cae y espera; estallan todos al mantener el botón (o al pulsarlo sin cargas)
  remote: { damage: 340, radius: 5.5, charges: 2, recharge: 16, fuse: 0, element: "explosive", color: 0xff5a2a },
};
/** Las que no llevan cargas sino un medidor que se vacía mientras se mantiene el botón (`charges` = 1: lleno). Vale también para el equipamiento. */
export const METERED: readonly string[] = ["estream", "magshield"];
export const isMetered = (k: string | undefined) => !!k && METERED.includes(k);
/** Segundos de botón que separan «lanza otro» de «detónalos» (explosivo remoto). */ export const REMOTO_MANTENER = 0.32;
/** Medidor mínimo para arrancar y espera (s) antes de que vuelva a llenarse. */
export const METER = { min: 0.12, wait: 0.7 } as const;
/** Cargas guardadas de una pieza, o las suyas llenas si no hay dato válido (las de medidor guardan la fracción). */
export function chargesLeft(g: { kind: string; charges: number; loaded?: number }): number {
  const n = g.loaded; if (typeof n !== "number" || !Number.isFinite(n)) return g.charges; return Math.min(g.charges, Math.max(0, isMetered(g.kind) ? n : Math.floor(n)));
}
export const GRENADE_KIND_LIST = Object.keys(GRENADE_KINDS) as GrenadeKind[];

/** Mejora por rareza: daño, radio, carga extra y recarga más rápida. */
export const GRENADE_RARITY: Record<GrenadeRarity, { mult: number; radius: number; charges: number; recharge: number; color: string; price: number }> = {
  comun: { mult: 1, radius: 1, charges: 0, recharge: 1, color: "#c9c9c9", price: 90 },
  poco: { mult: 1.1, radius: 1.05, charges: 0, recharge: 0.95, color: "#5fc26a", price: 160 },
  rara: { mult: 1.2, radius: 1.1, charges: 1, recharge: 0.9, color: "#4a90e8", price: 260 },
  epica: { mult: 1.35, radius: 1.18, charges: 1, recharge: 0.84, color: "#a35cf0", price: 420 },
  legendaria: { mult: 1.5, radius: 1.3, charges: 2, recharge: 0.78, color: "#f2a541", price: 700 },
};
export const GRENADE_RARITIES = Object.keys(GRENADE_RARITY) as GrenadeRarity[];

function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

let uid = 1;
export const setGrenadeUid = (n: number) => { uid = Math.max(uid, n); };

/** Granada nueva de un tipo y rareza, con una pequeña variación de estadísticas por semilla. */
export function makeGrenade(seed: number, kind?: GrenadeKind, rarity?: GrenadeRarity): GrenadeSpec {
  const r = rng(seed);
  const k = kind ?? GRENADE_KIND_LIST[Math.floor(r() * GRENADE_KIND_LIST.length)];
  const ra = rarity ?? (["comun", "comun", "comun", "poco", "poco", "rara", "epica", "legendaria"] as GrenadeRarity[])[Math.floor(r() * 8)];
  const d = GRENADE_KINDS[k], q = GRENADE_RARITY[ra], v = () => 0.92 + r() * 0.16;
  return {
    uid: uid++, kind: k, rarity: ra, seed,
    damage: Math.round(d.damage * q.mult * v()), radius: +(d.radius * q.radius * v()).toFixed(1),
    charges: isMetered(k) ? 1 : d.charges + q.charges, recharge: +(d.recharge * q.recharge * v()).toFixed(1), fuse: isMetered(k) ? +(d.fuse * (1 + 0.18 * q.charges)).toFixed(1) : d.fuse,
  };
}

/** Granada guardada con los números vigentes: lo que pegue de más o se recargue demasiado deprisa baja al límite de hoy para su tipo y rareza (27/12). */
export function refreshGrenade(g: GrenadeSpec): GrenadeSpec {
  const d = GRENADE_KINDS[g.kind], q = GRENADE_RARITY[g.rarity]; if (!d || !q) return g;
  return { ...g, damage: Math.min(g.damage, Math.round(d.damage * q.mult * 1.08)), recharge: Math.max(g.recharge, +(d.recharge * q.recharge * 0.92).toFixed(1)) };
}
/** Corte del cuchillo: además del golpe, sangra `seconds` s; en total, `share` del daño del golpe. Otro cuchillo renueva el corte, no lo suma. */
export const KNIFE_BLEED = { seconds: 4, share: 0.6 } as const;

/**
 * Efectos de las granadas nuevas (lógica pura, con test): así el lanzamiento no guarda números mágicos.
 * - `proximityTriggered`: la dirigida revienta si un enemigo se acerca a `triggerRange` o si se mueve deprisa.
 * - `chainCount`: el choque en cadena alcanza a 3 enemigos (el del impacto y dos saltos).
 * - `smokeBlind`: segundos de puntería/visión mermada por la humera y el factor de ralentización.
 * - `cryoSlow`: segundos y factor de ralentización de la congelación.
 * - `inkMark`: segundos que un enemigo queda marcado por la tinta.
 * - `sirenDraw`: segundos que el señuelo sonoro atrae a los enemigos.
 * - `fireZone`: el charco de fuego que deja la incendiaria al estallar (radio, duración y daño por segundo).
 */
export const GRENADE_EFFECTS = {
  dirfrag: { triggerRange: 3.2, triggerSpeed: 6 },
  smoke: { blind: 4, slow: 0.55 },
  shockchain: { chainCount: 3, chainRadius: 7 },
  siren: { draw: 5 },
  cryo: { slow: 4.5, factor: 0.35 },
  ink: { mark: 8 },
  incendiary: { radius: 2.5, seconds: 4, dps: 25, tick: 0.5 },
} as const;
export function proximityTriggered(kind: string, dist: number, speed = 0): boolean {
  if (kind !== "dirfrag") return false;
  return dist <= GRENADE_EFFECTS.dirfrag.triggerRange || speed >= GRENADE_EFFECTS.dirfrag.triggerSpeed;
}
export const chainCount = (kind: string) => (kind === "shockchain" ? GRENADE_EFFECTS.shockchain.chainCount : 1);
export const smokeBlind = (kind: string) => (kind === "smoke" ? GRENADE_EFFECTS.smoke : null);
export const cryoSlow = (kind: string) => (kind === "cryo" ? GRENADE_EFFECTS.cryo : null);
export const inkMark = (kind: string) => (kind === "ink" ? GRENADE_EFFECTS.ink.mark : 0);
export const sirenDraw = (kind: string) => (kind === "siren" ? GRENADE_EFFECTS.siren.draw : 0);
/**
 * Charco de fuego que deja al estallar la granada `g` (solo la incendiaria; null en las demás). El daño por segundo es
 * el de un ejemplar común y crece con la rareza en la misma proporción que su estallido; se aplica cada `tick` s.
 */
export function fireZone(g: Pick<GrenadeSpec, "kind" | "damage">) {
  if (g.kind !== "incendiary") return null;
  const f = GRENADE_EFFECTS.incendiary;
  return { radius: f.radius, seconds: f.seconds, dps: f.dps * g.damage / GRENADE_KINDS.incendiary.damage, tick: f.tick };
}

/** Daño a una distancia del centro: entero en el núcleo (30 % del radio) y cae hasta el 25 % en el borde. */
export function falloff(g: Pick<GrenadeSpec, "damage" | "radius">, dist: number): number {
  if (dist > g.radius) return 0;
  const t = Math.max(0, (dist / g.radius - 0.3) / 0.7);
  return Math.round(g.damage * (1 - 0.75 * t));
}

/** Cargas y recarga: el contador avanza mientras falten cargas. */
export class GrenadePouch {
  charges = 0; private t = 0;
  constructor(public g: GrenadeSpec | null = null) { this.charges = g?.charges ?? 0; }
  equip(g: GrenadeSpec | null) { this.g = g; this.charges = g ? Math.min(this.charges, g.charges) : 0; this.t = 0; }
  /** Espera antes de rellenar el medidor. */ private wait = 0;
  get metered() { return isMetered(this.g?.kind); }
  /** ¿Se puede usar? Con medidor hace falta un mínimo, para que no salga un chispazo. */
  get ready() { return this.metered ? this.charges >= METER.min : this.charges > 0; }
  /** Adelanta la recarga una parte de carga (habilidades). */
  advance(k: number) { if (!this.g || this.metered || this.charges >= this.g.charges) return; this.t += k * this.g.recharge; }
  /** Gasta una parte del medidor (0–1). */
  drain(n: number) { this.charges = Math.max(0, this.charges - n); this.wait = METER.wait; }
  update(dt: number) {
    if (this.g && this.metered) { if ((this.wait -= dt) <= 0) this.charges = Math.min(1, this.charges + dt / this.g.recharge); this.t = 0; return; }
    if (!this.g || this.charges >= this.g.charges) { this.t = 0; return; }
    this.t += dt; if (this.t >= this.g.recharge) { this.t = 0; this.charges++; }
  }
  /** Gasta una carga; false si no hay granada o no quedan cargas. */
  use(): boolean { const ok = this.metered ? this.ready : !!this.g && this.charges > 0; if (ok) { if (!this.metered) this.charges--; this.onUse?.(); } return ok; }
  /** Aviso al gastar. */ onUse?: () => void;
  /** Fracción de recarga de la siguiente carga (0..1). */
  get progress() { return this.metered ? this.charges : this.g && this.charges < this.g.charges ? this.t / this.g.recharge : 1; }
}
