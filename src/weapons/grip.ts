// Perfil de agarre de cada arma (prompt 05-E), en datos: dónde va la mano de apoyo en la cadera y al apuntar, y la
// postura. Sale de la forma del arma y de sus accesorios (roles y sockets de las piezas), no se anima a mano por arma.
// Al generar el arma se elige una variante entre las compatibles y se guarda en el arma (y en la partida); si un
// cambio en el taller la deja sin soporte (p. ej. se quita la empuñadura vertical), se reasigna otra compatible.
// Solo lógica (sin Three.js): la posición de cada soporte la calcula el ensamblador (assembler.handles).
import type { WeaponSpec, WeaponType } from "./types";

/** Dónde va la mano de apoyo: ninguna (a una mano), en la propia empuñadura (dos manos), guardamanos, empuñadura
 * delantera, cargador, bajo el armazón, corredera de bombeo o cañón. */
export type Support = "none" | "grip" | "front" | "vgrip" | "mag" | "frame" | "pump" | "custom";
/** Postura: cadera (armas cortas), al hombro (culata) o pegada al pecho (bullpup). */
export type Stance = "hip" | "shoulder" | "chest";
export interface GripProfile { variant: string; hip: Support; ads: Support; stance: Stance; /** Agarre libre: posición de la mano de apoyo a lo largo del arma (0 = junto a la empuñadura, 1 = cerca de la boca). */ at?: number; /** Elegido por el jugador en el banco (se respeta aunque no sea el de serie). */ chosen?: boolean }

/** Segmento inferior del guardamanos y sus cinco secciones (coordenadas del arma, +X boca, +Y arriba, +Z derecha). */
export type SupportVec = [number, number, number];
export interface SupportSection {
  t: number; center: SupportVec; bottom: number; top: number; width: number; height: number;
}
export interface SupportSegment {
  start: SupportVec; end: SupportVec; boreY: number; samples: SupportSection[];
  /** Tabla densa opcional (las cinco `samples` se conservan para el contrato pǧblico); si estǭ, se interpola con ella. */
  fine?: SupportSection[];
}

/** Posición de apoyo sobre el segmento: una sola tabla por clase, válida también para modelos aún no creados. */
export function supportParameter(type: WeaponType | string | undefined, support: Support | undefined, customAt = 0.5): number | null {
  if (support === "custom") return Math.min(1, Math.max(0, customAt));
  if (support !== "front" && support !== "frame") return null;
  switch (type) {
    case "smg": return 0.1;
    case "bullpup": return 0.8;
    case "sniper": return 0.5;
    case "lmg": return 0.38;
    case "shotgun": return 0.45; // las de bombeo usan el centro real de su corredera (`pump`)
    case "rifle": return 0.45;
    default: return 0.6;
  }
}

/** Interpola posición y sección en cualquier `t`; no extrapola fuera del guardamanos. */
export function sampleSupportSegment(segment: SupportSegment, t: number): { at: SupportVec; section: SupportSection } {
  const u = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  const s = segment.fine && segment.fine.length >= 2 ? segment.fine : segment.samples;
  let i = 0; while (i + 1 < s.length - 1 && s[i + 1].t < u) i++;
  const a = s[i], b = s[Math.min(i + 1, s.length - 1)];
  const f = a === b ? 0 : Math.min(1, Math.max(0, (u - a.t) / (b.t - a.t || 1)));
  const lerp = (x: number, y: number) => x + (y - x) * f;
  const section: SupportSection = {
    t: u,
    center: [lerp(a.center[0], b.center[0]), lerp(a.center[1], b.center[1]), lerp(a.center[2], b.center[2])],
    bottom: lerp(a.bottom, b.bottom), top: lerp(a.top, b.top), width: lerp(a.width, b.width), height: lerp(a.height, b.height),
  };
  return { at: [section.center[0], section.bottom, section.center[2]], section };
}

/** Punto de apoyo sobre el segmento tal como lo coloca `gun.ts`: la mano entera cabe en el guardamanos (4 cm por
 *  detrás; 7,5 por delante) y no pasa de un brazo cómodo desde la empuñadura (24 cm; 30 en ametralladora; 45 en
 *  agarre libre). El medidor `gripcheck` y el anclaje `front` del ensamblador usan esta misma cuenta. */
export function supportTargetAt(segment: SupportSegment, gripX: number, type: WeaponType | string | undefined, t: number, custom = false): SupportVec {
  const x0 = segment.start[0], x1 = segment.end[0], len = x1 - x0 || 1;
  const lo = Math.min(x0 + 0.04, (x0 + x1) / 2);
  const hi = Math.max(lo, Math.min(x1 - 0.075, gripX + (custom ? 0.45 : type === "lmg" ? 0.3 : 0.24)));
  const x = Math.min(hi, Math.max(lo, x0 + len * t));
  return sampleSupportSegment(segment, (x - x0) / len).at;
}

/** Agarre a dos manos de armas cortas: la izquierda envuelve a la derecha, nunca por encima de la corredera. */
export const HANDGUN_SUPPORT_OFFSET: SupportVec = [0.016, -0.02, -0.05];
export function handgunSupportAnchor(right: SupportVec, slideTop: number): SupportVec {
  // 6,6 cm bajo el lomo: con la orientación de `gun.ts`, también la esquina superior de los dedos queda bajo la corredera.
  return [right[0] + HANDGUN_SUPPORT_OFFSET[0], Math.min(right[1] + HANDGUN_SUPPORT_OFFSET[1], slideTop - 0.066), right[2] + HANDGUN_SUPPORT_OFFSET[2]];
}

const P = (variant: string, hip: Support, ads: Support, stance: Stance): GripProfile => ({ variant, hip, ads, stance });
const handgun = (s: Pick<WeaponSpec, "type">) => s.type === "pistol" || s.type === "revolver";

/** Rasgos del arma que deciden el agarre. */
/** Armas del kit del usuario que traen agarre vertical en su guardamanos (el agarre va con esa pieza). */
const KIT39_VGRIP = new Set(["x-fusil-2", "x-mp9", "x-subfusil-2", "x-subfusil-3", "x-subfusil-6"]);
export function gripTraits(spec: Pick<WeaponSpec, "type" | "layout" | "tweaks" | "fireMode"> & { parts?: WeaponSpec["parts"] }) {
  const tw = spec.tweaks;
  const d = tw?.pistol ?? null;
  // Agarre vertical: del diseño de pistola (solo si es lo bastante larga para sujetarlo), del accesorio bajo el raíl,
  // de una pieza del kit, del arma por código o del guardamanos del kit del usuario
  const pistolLen = d ? d.slide.len + (d.barrel.ext ?? 0) : 0;
  const parts = spec.parts ?? [];
  const vgrip = (!!(d?.frame.vgrip && d.frame.vgrip !== "none") && pistolLen >= 0.17) || !!tw?.device?.id?.includes("foregrip")
    || parts.some((p) => p.role === "device" && /foregrip/.test(p.from)) || parts.some((p) => (p.role === "front" || p.role === "body") && KIT39_VGRIP.has(p.from));
  const stock = !!tw?.pstock && !tw.nostock;
  const front = !!tw?.pfront || !!d?.barrel.guard;
  const frontMag = d?.mag.kind === "front";
  const heavyCal = d?.cyl?.cal === "heavy" || d?.cyl?.cal === "magnum";
  const lightCal = d?.cyl?.cal === "light";
  // Armas largas por código: el interruptor de extras puede quedar encendido cuando un ajuste cambia el guardamanos a
  // bomba, funda o ninguno (ahí no se dibuja la empuñadura vertical). Sin malla no hay agarre: no se ofrece ese perfil.
  const long = tw?.long;
  const longVgrip = !!long?.extras.vgrip && long.fore.kind !== "none" && long.fore.kind !== "pump" && long.fore.kind !== "jacket" && Math.min(long.fore.len, long.barrel.len) > 0.09;
  return { vgrip: vgrip || longVgrip, stock, front, frontMag, heavyCal, lightCal, pump: spec.fireMode === "pump" };
}

/** Variantes de agarre compatibles con las piezas y accesorios del arma (la primera es la preferida). */
/** Todas las variantes que puede elegir el jugador en el banco (las de serie y, en armas largas, una mano o agarre libre). */
export function gripChoices(spec: Pick<WeaponSpec, "type" | "layout" | "tweaks" | "fireMode"> & { parts?: WeaponSpec["parts"] }): GripProfile[] {
  const base = gripOptions(spec);
  if (handgun(spec)) {
    // Con culata de hombro, solo agarres a dos manos: a una mano (o alternando) no se sostiene un arma con culata
    if (gripTraits(spec).stock) return dedupe([...base, P("two", "grip", "grip", "shoulder")]);
    return dedupe([...base, P("two", "grip", "grip", "hip"), P("one", "none", "none", "hip")]);
  }
  const stance = base[0]?.stance ?? "shoulder";
  return dedupe([...base, P("front", "front", "front", stance), P("one", "none", "none", stance), P("custom", "custom", "custom", stance)]);
}
export function gripOptions(spec: Pick<WeaponSpec, "type" | "layout" | "tweaks" | "fireMode"> & { parts?: WeaponSpec["parts"] }): GripProfile[] {
  const t = gripTraits(spec);
  if (handgun(spec)) {
    // Con culata: al hombro y con dos manos (en la empuñadura delantera, el guardamanos, el cargador o bajo el armazón)
    if (t.stock) return [P("stock", t.vgrip ? "vgrip" : t.front ? "front" : t.frontMag ? "mag" : "frame", t.vgrip ? "vgrip" : t.front ? "front" : t.frontMag ? "mag" : "frame", "shoulder")];
    if (t.vgrip) return [P("vgrip", "vgrip", "vgrip", "hip")];
    const out: GripProfile[] = [];
    // (sin culata, la mano de apoyo de una pistola va siempre a la empuñadura: delante, en el guardamanos, quedaba vertical sobre el arma)
    if (t.frontMag) out.push(P("mag", "mag", "mag", "hip"));
    // Los calibres pesados favorecen las dos manos; los ligeros, una
    out.push(P("two", "grip", "grip", "hip"), P("switch", "none", "grip", "hip"));
    if (!t.heavyCal && !t.front) out.push(P("one", "none", "none", "hip"));
    if (t.lightCal) out.unshift(P("one", "none", "none", "hip"));
    return dedupe(out);
  }
  const stance: Stance = spec.type === "bullpup" ? "chest" : "shoulder";
  if (t.pump) return [P("pump", "pump", "pump", stance)];
  // Con agarre vertical, la mano de apoyo va siempre en él
  if (t.vgrip) return [P("vgrip", "vgrip", "vgrip", stance)];
  const out: GripProfile[] = [];
  // Con guardamanos (o compacta con cargador delante), la mano de apoyo va delante; nunca al cargador.
  out.push(P("front", "front", "front", stance));
  return dedupe(out);
}
const dedupe = (l: GripProfile[]) => l.filter((g, i) => l.findIndex((h) => h.variant === g.variant) === i);

const same = (a: GripProfile, b: GripProfile) => a.variant === b.variant && a.hip === b.hip && a.ads === b.ads && a.stance === b.stance;
/** ¿Es la variante guardada compatible con el arma tal como está ahora? */
export const gripValid = (spec: Pick<WeaponSpec, "type" | "layout" | "tweaks" | "fireMode"> & { parts?: WeaponSpec["parts"] }, g: GripProfile | null | undefined) => !!g && (gripOptions(spec).some((o) => same(o, g)) || (!!g.chosen && gripChoices(spec).some((o) => same(o, g))));

/** Elige (de forma estable por arma) una variante compatible. */
export function chooseGrip(spec: Pick<WeaponSpec, "type" | "layout" | "tweaks" | "fireMode" | "statSeed"> & { parts?: WeaponSpec["parts"] }): GripProfile {
  const opts = gripOptions(spec);
  // La preferida pesa el doble; el resto, por igual
  const w = opts.map((_, i) => (i === 0 ? 2 : 1)), tot = w.reduce((a, b) => a + b, 0);
  let x = (((spec.statSeed ?? 0) * 2654435761) >>> 0) % 1000 / 1000 * tot;
  for (let i = 0; i < opts.length; i++) { x -= w[i]; if (x < 0) return { ...opts[i] }; }
  return { ...opts[0] };
}

/** Mantiene la variante del arma si sigue siendo compatible; si no (o no tiene), le asigna una. */
export function ensureGrip(spec: WeaponSpec): GripProfile {
  if (!gripValid(spec, spec.hold)) spec.hold = chooseGrip(spec);
  return spec.hold!;
}
