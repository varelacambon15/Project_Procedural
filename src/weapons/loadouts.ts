// Configuraciones con nombre de un arma (tanda 5 de la auditoría del taller): guardan la base y el tipo del arma, el
// accesorio de cada zona con su ajuste fino, la retícula y el acabado. Se pueden listar, aplicar, sobrescribir y borrar.
// Módulo puro: validar, planificar (sin tocar nada) y aplicar en bloque (todo o nada). Nunca crea piezas ni créditos:
// solo se montan copias que el jugador YA tiene en el banco, lo que montaba el arma vuelve al banco y no se duplica nada.
import { ACC_KINDS, attach, canDetach, canMount, detach, maxTune, mountedAcc, mountedTune, setMountedTune, type AccItem, type AccKind } from "./accbank";
import { cleanTune, tuneRow } from "./acctune";
import type { WeaponGenerator } from "./generator";
import { paints, repaint } from "./workshop";
import type { WeaponSpec, WeaponType } from "./types";

/** Tope de configuraciones guardadas (todas las armas comparten lista, como el banco). */
export const LOADOUT_MAX = 12;
/** Longitud máxima del nombre (el texto se escapa al mostrarlo). */
export const LOADOUT_NAME_MAX = 24;

const TYPES: WeaponType[] = ["pistol", "revolver", "smg", "rifle", "bullpup", "shotgun", "sniper", "launcher", "flamethrower", "lmg", "accessory"];

/** Accesorio guardado en una configuración: su id y el ajuste fino de esa copia (0 / sin clave = neutro). */
export interface LoadoutAcc { id: string; tune?: number }
/** Configuración con nombre de un arma. `base` = pieza del cuerpo (parts[0].from); solo encaja en esa misma base. */
export interface Loadout {
  name: string;
  base: string;
  type: WeaponType;
  /** Accesorio guardado por zona (las zonas vacías no llevan clave). */
  acc: Partial<Record<AccKind, LoadoutAcc>>;
  /** Retícula y color elegidos (si los había). */
  reticle?: string;
  reticleColor?: string;
  /** Acabado: id del catálogo de pinturas (`spec.paint.id`). */
  paint?: string;
}

/** Plan de una zona: qué pide la configuración, qué hay ahora y qué habría que hacer. */
export type PlanAction = "none" | "tune" | "mount" | "detach" | "blocked";
export interface PlanZone {
  kind: AccKind;
  /** Id que pide la configuración (null = esa zona queda vacía). */
  want: string | null;
  /** Id montado cuando le toca el turno al plan (null = vacía). */
  have: string | null;
  /** Ajuste pedido (0 = neutro). */
  tune: number;
  /** Copia del banco que se llevaría, si hay que montar. */
  uid?: number;
  action: PlanAction;
  /** Motivo cuando no se puede (clave de textos). */
  reason?: string;
}
export interface ApplyPlan {
  loadout: Loadout;
  /** La base del arma coincide con la de la configuración. */
  baseOk: boolean;
  /** La clase del arma coincide con la de la configuración. */
  typeOk: boolean;
  zones: PlanZone[];
  /** Zonas que no se pueden aplicar (falta la pieza o no encaja), con su motivo. */
  problems: PlanZone[];
  /** Zonas con algo que hacer (montar, vaciar o cambiar el ajuste). */
  changes: PlanZone[];
  /** Base y clase compatibles y ninguna zona bloqueada. */
  ok: boolean;
}
export interface ApplyResult {
  ok: boolean;
  /** Spec resultante (la original, sin tocar, si `ok` es false o `changed` es false). */
  spec: WeaponSpec;
  /** Banco resultante (el original si no se aplicó nada). */
  bank: AccItem[];
  /** Zonas que se han aplicado. */
  applied: AccKind[];
  /** Zonas que se han quedado como estaban (pieza ausente o no encaja). */
  skipped: PlanZone[];
  /** true si la spec o el banco cambian. */
  changed: boolean;
  /** Fallo que impide aplicar (clave de textos). */
  error?: string;
}

/** Nombre limpio: sin controles ni saltos de línea, espacios juntos, recortado y 24 caracteres como mucho. */
export function cleanLoadoutName(v: unknown): string {
  const s = typeof v === "string" ? v : "";
  const flat = s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim();
  return [...flat].slice(0, LOADOUT_NAME_MAX).join("");
}

/** Guarda la configuración actual del arma (sin tocar nada del arma). */
export function makeLoadout(name: string, spec: WeaponSpec): Loadout {
  const acc: Partial<Record<AccKind, LoadoutAcc>> = {};
  for (const kind of ACC_KINDS) {
    const id = spec.parts.length ? mountedAcc(spec, kind) : null;
    if (!id) continue;
    const tune = mountedTune(spec, kind);
    acc[kind] = tune ? { id, tune } : { id };
  }
  const out: Loadout = { name: cleanLoadoutName(name), base: spec.parts[0]?.from ?? "", type: spec.type, acc };
  if (spec.reticle !== undefined) out.reticle = spec.reticle;
  if (spec.reticleColor !== undefined) out.reticleColor = spec.reticleColor;
  if (spec.paint?.id) out.paint = spec.paint.id;
  return out;
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

/** Valida una configuración leída de un guardado; lo que no sirve devuelve null (la partida sigue cargando sin ella). */
export function validateLoadout(raw: unknown): Loadout | null {
  if (!isObj(raw)) return null;
  const name = cleanLoadoutName(raw.name);
  const base = typeof raw.base === "string" ? raw.base.trim() : "";
  const type = typeof raw.type === "string" && TYPES.includes(raw.type as WeaponType) ? (raw.type as WeaponType) : null;
  if (!name || !base || !type) return null;
  const acc: Partial<Record<AccKind, LoadoutAcc>> = {};
  const src = isObj(raw.acc) ? raw.acc : {};
  for (const kind of ACC_KINDS) {
    const a = src[kind];
    if (!isObj(a) || typeof a.id !== "string" || !a.id.trim()) continue;
    const tune = tuneRow(kind, a.id) ? cleanTune(a.tune) : 0;
    acc[kind] = tune ? { id: a.id, tune } : { id: a.id };
  }
  const out: Loadout = { name, base, type, acc };
  if (typeof raw.reticle === "string") out.reticle = raw.reticle;
  if (typeof raw.reticleColor === "string") out.reticleColor = raw.reticleColor;
  if (typeof raw.paint === "string") out.paint = raw.paint;
  return out;
}

/** Añade una configuración a la lista si cabe (máximo 12). */
export function addLoadout(list: Loadout[], l: Loadout): boolean {
  if (list.length >= LOADOUT_MAX) return false;
  list.push(l);
  return true;
}

/** Ajuste que pide la configuración en una zona (0 si no lleva o esa zona no se ajusta). */
function wantedTune(l: Loadout, kind: AccKind): number {
  const a = l.acc[kind];
  return a && tuneRow(kind, a.id) ? cleanTune(a.tune) : 0;
}

interface Resolved {
  baseOk: boolean;
  typeOk: boolean;
  zones: PlanZone[];
  spec: WeaponSpec;
  bank: AccItem[];
  applied: AccKind[];
  changed: boolean;
  error?: string;
}

/**
 * Resuelve el plan sobre copias: nunca toca la spec ni el banco recibidos. Sin generador solo comprueba base, clase y
 * presencia de las piezas; con él simula el montaje de verdad (banda de poder, zona, calibre…) y devuelve el resultado.
 */
function resolve(loadout: Loadout, spec: WeaponSpec, bank: AccItem[], gen?: WeaponGenerator): Resolved {
  const baseOk = !!spec.parts.length && loadout.base === spec.parts[0].from;
  const typeOk = loadout.type === spec.type;
  const working = structuredClone(spec);
  const workBank = structuredClone(bank);
  const zones: PlanZone[] = [];
  const applied: AccKind[] = [];
  const blocked = !baseOk || !typeOk;
  for (const kind of ACC_KINDS) {
    const want = loadout.acc[kind]?.id ?? null;
    const tune = want ? wantedTune(loadout, kind) : 0;
    const have = !spec.parts.length ? null : mountedAcc(blocked ? spec : working, kind);
    const zone: PlanZone = { kind, want, have, tune, action: "none" };
    if (blocked) {
      zone.action = "blocked"; zone.reason = baseOk ? "loadout.type" : "loadout.base";
      zones.push(zone); continue;
    }
    if (want === zone.have) {
      if (want && mountedTune(working, kind) !== tune) zone.action = "tune";
      zones.push(zone); continue;
    }
    if (!want) {
      const f = gen ? canDetach(gen, working, kind) : null;
      if (f && !f.ok) { zone.action = "blocked"; zone.reason = f.reason; }
      else zone.action = "detach";
      zones.push(zone); continue;
    }
    // La pieza tiene que estar en el banco (preferimos la copia que ya lleva el ajuste pedido): nunca se inventa.
    const copies = workBank.filter((a) => a.kind === kind && a.id === want);
    const pick = copies.find((a) => cleanTune(a.tune) === tune) ?? copies[0];
    if (!pick) { zone.action = "blocked"; zone.reason = "loadout.missing"; zones.push(zone); continue; }
    zone.uid = pick.uid;
    if (gen) {
      const f = canMount(gen, working, { kind, id: want, tune });
      if (!f.ok) { zone.action = "blocked"; zone.reason = f.reason; zones.push(zone); continue; }
    }
    zone.action = "mount";
    zones.push(zone);
  }
  if (blocked || !gen) return { baseOk, typeOk, zones, spec, bank, applied, changed: false };
  // Simulación real sobre las copias: montar / vaciar / ajustar, con las mismas reglas que el taller.
  try {
    for (const z of zones) {
      if (z.action === "blocked" || z.action === "none") continue;
      if (z.action === "tune") {
        const m = maxTune(gen, working, z.kind), t = Math.max(-m, Math.min(m, z.tune));
        setMountedTune(gen, working, z.kind, t);
        applied.push(z.kind); z.tune = t; continue;
      }
      if (z.action === "detach") {
        const old = detach(gen, working, z.kind);
        if (!old) { z.action = "blocked"; z.reason = "acc.bandLow"; continue; }
        workBank.push(old); applied.push(z.kind); continue;
      }
      // Montar la copia exacta del banco: se saca de él y lo que llevaba el arma vuelve (sin duplicar piezas).
      const i = workBank.findIndex((a) => a.uid === z.uid);
      if (i < 0) { z.action = "blocked"; z.reason = "loadout.missing"; continue; }
      const [mine] = workBank.splice(i, 1);
      const copy: AccItem = { uid: mine.uid, kind: z.kind, id: mine.id };
      if (tuneRow(z.kind, mine.id) && z.tune) copy.tune = z.tune;
      const gone: AccItem[] = [];
      const old = attach(gen, working, copy, gone);
      if (old) workBank.push(old);
      workBank.push(...gone);
      applied.push(z.kind);
    }
  } catch {
    return { baseOk, typeOk, zones, spec, bank, applied: [], changed: false, error: "loadout.noApply" };
  }
  let changed = applied.length > 0;
  if (loadout.reticle !== undefined && working.reticle !== loadout.reticle) { working.reticle = loadout.reticle; changed = true; }
  if (loadout.reticleColor !== undefined && working.reticleColor !== loadout.reticleColor) { working.reticleColor = loadout.reticleColor; changed = true; }
  const pt = loadout.paint ? paints().find((p) => p.id === loadout.paint) : undefined;
  if (pt && pt.id !== working.paint?.id) { repaint(gen, working, pt); changed = true; }
  return { baseOk, typeOk, zones, spec: changed ? working : spec, bank: changed ? workBank : bank, applied, changed };
}

/**
 * Plan de aplicación SIN tocar nada: qué se montaría desde el banco, qué zonas se vaciarían y qué falta o no encaja,
 * con su motivo. Con `gen` se comprueba de verdad (banda de poder incluida).
 */
export function planApply(loadout: Loadout, spec: WeaponSpec, bank: AccItem[], gen?: WeaponGenerator): ApplyPlan {
  const r = resolve(loadout, spec, bank, gen);
  const problems = r.zones.filter((z) => z.action === "blocked");
  const changes = r.zones.filter((z) => z.action !== "none" && z.action !== "blocked");
  return { loadout, baseOk: r.baseOk, typeOk: r.typeOk, zones: r.zones, problems, changes, ok: r.baseOk && r.typeOk && !problems.length && !r.error };
}

/**
 * Aplica el plan de forma atómica (o todo o nada): devuelve la spec y el banco nuevos sin mutar los recibidos. Las
 * zonas con la pieza ausente o que no encaja se quedan como estaban (se listan en `skipped`). Si algo falla a medias,
 * devuelve las originales con `ok: false`.
 */
export function applyPlan(plan: ApplyPlan, spec: WeaponSpec, bank: AccItem[], gen: WeaponGenerator): ApplyResult {
  const r = resolve(plan.loadout, spec, bank, gen);
  const skipped = r.zones.filter((z) => z.action === "blocked");
  const error = r.error ?? (!r.baseOk ? "loadout.base" : !r.typeOk ? "loadout.type" : undefined);
  if (error) return { ok: false, spec, bank, applied: [], skipped, changed: false, error };
  return { ok: true, spec: r.spec, bank: r.bank, applied: r.applied, skipped, changed: r.changed };
}
