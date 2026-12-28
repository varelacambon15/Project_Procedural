// Accesorios desmontables (solo accesorios, nunca piezas estructurales): mira, dispositivo de boca y accesorio bajo
// el raíl (láser, linterna, empuñadura). Lógica pura sobre la descripción del arma (WeaponSpec): desmontar, comprobar
// si encaja (con el motivo si no) y montar, sin salir nunca de la banda de poder de la rareza del arma.
// El aspecto (punto lógico de montaje, color y escala de la nueva base) lo resuelve el ensamblador al construir.
import { tipoManejo } from "./clase";
import { computeStats, powerScore, type WeaponGenerator } from "./generator";
import { accessory, isUbgl } from "./accessories";
import { fits, swap, type PartItem } from "./workshop";
import type { WeaponSpec } from "./types";
import { isLight } from "./lights";
import { isModule, moduleFit } from "./modules";
import { TUNE_MAX, TUNE_STEP, cleanTune, tuneRow } from "./acctune";

/** Zonas: 1 mira, 2 boca, 3 bajo el cañón (empuñaduras, bípodes…), 4 módulo (interno, linterna o láser). */
export type AccKind = "optic" | "muzzle" | "device" | "light";
export const ACC_KINDS: AccKind[] = ["optic", "muzzle", "device", "light"];
/** Accesorio del banco: su identificador de pieza (sin rareza: una sola versión por accesorio, 83c) y su ajuste
 *  fino propio (`tune`: −1 a 1 en pasos de 0,25; si falta, 0). El ajuste es de la copia, no del tipo de accesorio. */
export interface AccItem { uid: number; kind: AccKind; id: string; tune?: number }

let nextUid = 1;
export const newAcc = (kind: AccKind, id: string, tune?: number): AccItem => {
  const a: AccItem = { uid: nextUid++, kind, id }, t = cleanTune(tune);
  if (t && tuneRow(kind, id)) a.tune = t;   // (la ranura de módulo no admite ajuste)
  return a;
};
export const setAccUid = (n: number) => { nextUid = Math.max(nextUid, n); };

/** Margen de la banda de poder (el mismo ±5% que comprueban los tests del generador). */
export const BAND = 0.05;
const flatPower = (w: WeaponSpec) => powerScore(computeStats({ ...w, accTune: undefined, rarity: { ...w.rarity, budget: 0 } }), w.type, w.clase);
/** Fija la referencia de la banda (poder sin rareza del arma tal como es ahora) si aún no la tiene. */
export function ensureBandRef(_gen: WeaponGenerator, w: WeaponSpec) { if (w.bandRef == null) w.bandRef = flatPower(w); return w.bandRef; }
/** Relación de poder del arma respecto a su referencia (1 + presupuesto de su rareza, ±5%). */
export function bandRatio(gen: WeaponGenerator, w: WeaponSpec) { return powerScore(w.stats, w.type, w.clase) / ensureBandRef(gen, w); }
export function inBand(gen: WeaponGenerator, w: WeaponSpec) {
  const r = bandRatio(gen, w), target = 1 + w.rarity.budget;
  return r <= target + BAND + 1e-9 && r >= target - BAND - 1e-9;
}

/** Accesorio montado ahora en una zona (null si está vacía). Las miras integradas en el cuerpo no cuentan. */
export function mountedAcc(w: WeaponSpec, kind: AccKind): string | null {
  if (kind === "optic") return w.optic && w.optic !== w.parts[0].from ? w.optic : null;
  if (kind === "muzzle") return w.muzzle;
  if (kind === "light") return w.tweaks.light?.id || null;
  // Pieza propia (acc:) bajo el cañón: vive en tweaks.device aunque el arma sea del kit modular
  if (w.tweaks.device?.id?.startsWith("acc:")) return w.tweaks.device.id;
  if (w.layout === "kit") return w.parts.find((p) => p.role === "device")?.from ?? (w.tweaks.device?.id || null);
  return w.tweaks.device?.id || null;
}

/** Ajuste con el que está montado el accesorio de una zona (0 si la zona está vacía o su copia es neutra). */
export function mountedTune(w: WeaponSpec, kind: AccKind): number {
  return mountedAcc(w, kind) ? cleanTune(w.accTune?.[kind]) : 0;
}
/** Pone el ajuste de la zona montada SIN recalcular (para el arrastre del deslizador): el llamador recalcula. */
export function setTuneValue(w: WeaponSpec, kind: AccKind, tune: number) {
  const map = { ...(w.accTune ?? {}) }, t = cleanTune(tune);
  if (t) map[kind] = t; else delete map[kind];
  w.accTune = Object.keys(map).length ? map : undefined;
}
/** Pone el ajuste de la zona montada y recalcula el arma (lo que hace el taller al soltar el deslizador). */
export function setMountedTune(gen: WeaponGenerator, w: WeaponSpec, kind: AccKind, tune: number) {
  setTuneValue(w, kind, tune); gen.refresh(w);
}
/**
 * Mayor |ajuste| (múltiplo de 0,25) con el que el accesorio montado en `kind` deja el arma dentro de su banda de
 * poder en LOS DOS sentidos (si solo cupiera un signo, se toma 0: el deslizador es simétrico). 0 si la zona no se
 * ajusta (luz), está vacía o ni el primer paso cabe. Puro: no cambia las estadísticas del arma recibida.
 */
export function maxTune(gen: WeaponGenerator, w: WeaponSpec, kind: AccKind): number {
  const id = mountedAcc(w, kind);
  if (!id || !tuneRow(kind, id)) return 0;
  ensureBandRef(gen, w);
  for (let k = Math.round(TUNE_MAX / TUNE_STEP); k >= 1; k--) {
    const t = k * TUNE_STEP;
    const fits = [t, -t].every((v) => {
      const c = structuredClone(w); setTuneValue(c, kind, v); c.stats = computeStats(c);
      return inBand(gen, c);
    });
    if (fits) return t;
  }
  return 0;
}

/** Zonas de accesorio que tiene el arma (aunque estén vacías). */
export function accZones(gen: WeaponGenerator, w: WeaponSpec): AccKind[] {
  const out: AccKind[] = [];
  const integrated = !!w.optic && w.optic === w.parts[0].from;
  if (!integrated && (gen.opticOptions(w).length || w.optic)) out.push("optic");
  if (gen.muzzleOptions(w).length || w.muzzle) out.push("muzzle");
  if (deviceHost(gen, w)) out.push("device");
  out.push("light"); // la ranura Módulo es universal; las piezas visibles además exigen su raíl en fitsZone
  return out;
}
export function deviceHost(gen: WeaponGenerator, w: WeaponSpec) {
  // (las armas cortas ya no tienen bajo el cañón: lo que llevaban ahí era su linterna o láser, ahora en la ranura 4)
  if (w.type === "pistol" || w.type === "revolver") return false;
  return kitSocket(gen, w) || !!(w.tweaks.device?.id || w.tweaks.deviceZone) || !!gen.underBarrel(w);
}
/** Arma del kit con anclaje propio bajo el cañón (las demás llevan la pieza en `tweaks.device`, colgada del guardamanos). */
const kitSocket = (gen: WeaponGenerator, w: WeaponSpec) => w.layout === "kit" && w.parts.some((p) => gen.kit.byId.get(p.from)?.sockets.Device);

export interface Fit { ok: boolean; reason?: string; params?: Record<string, string | number> }

/** ¿Se puede montar este accesorio? Si no, el motivo (clave de i18n) para avisar con claridad. */
export function canMount(gen: WeaponGenerator, w: WeaponSpec, a: Pick<AccItem, "kind" | "id"> & { tune?: number }): Fit {
  if (!accZones(gen, w).includes(a.kind)) {
    if (a.kind === "optic" && w.optic === w.parts[0].from) return { ok: false, reason: "acc.noIntegrated" };
    return { ok: false, reason: `acc.noZone.${a.kind}` };
  }
  if (mountedAcc(w, a.kind) === a.id) return { ok: false, reason: "acc.same" };
  // Un lanzador bajo el cañón ocupa las dos ranuras: bajo el cañón queda bloqueada hasta quitarlo (93).
  if (a.kind === "device" && isUbgl(mountedAcc(w, "light"))) return { ok: false, reason: "acc.deviceBlocked" };
  // Los lanzadores exigen un hueco real bajo el cañón: un arma larga sin ese hueco (p. ej. de era clásica) no puede montarlos.
  if (a.kind === "light" && isUbgl(a.id)) {
    const def = accessory(a.id);
    if (def?.for && !def.for.includes(tipoManejo(w))) return { ok: false, reason: "acc.wrongType" };
    if (!deviceHost(gen, w)) return { ok: false, reason: "acc.noZone.device" };
  }
  // Módulos internos: cada uno exige un tipo de arma y un modo de disparo (los selectores, que el modo cambie).
  const modBad = moduleFit(w, a.id);
  if (modBad) return { ok: false, reason: modBad };
  if (!fitsZone(gen, w, a)) {
    const def = accessory(a.id);
    if ((a.kind === "optic" || a.kind === "light") && def?.for && !def.for.includes(tipoManejo(w))) return { ok: false, reason: "acc.wrongType" };
    if (a.kind === "muzzle" && (w.type === "pistol" || w.type === "revolver") && a.id.startsWith("k-att-")) return { ok: false, reason: "acc.wrongType" };
    if (a.id.startsWith("k-") && !a.id.startsWith("k-att-") && a.kind !== "device") return { ok: false, reason: "acc.caliber" };
    if (a.kind === "device" && /foregrip/.test(a.id)) return { ok: false, reason: "acc.noForegrip" };
    if (a.kind === "light" && isLight(a.id) && !w.tweaks.lightZone) return { ok: false, reason: "acc.noRail" };
    return { ok: false, reason: "acc.noFit" };
  }
  // Banda de poder: se prueba sobre una copia
  const trial = structuredClone(w); ensureBandRef(gen, trial); w.bandRef = trial.bandRef;
  mountRaw(gen, trial, a);
  // Los módulos internos llevan su propio equilibrio cerrado por diseño (83b): no pasan por la banda de accesorios.
  if (isModule(a.id)) return { ok: true };
  // El ajuste que traiga la copia (o el que ya hubiera en la zona) se recorta al que cabe en ESTA arma: montarlo
  // nunca la saca de su banda (si no cupiera ni el neutro, se rechaza como siempre).
  if (mountedTune(trial, a.kind)) {
    const m = maxTune(gen, trial, a.kind), t = Math.max(-m, Math.min(m, mountedTune(trial, a.kind)));
    if (t !== mountedTune(trial, a.kind)) { setTuneValue(trial, a.kind, t); trial.stats = computeStats(trial); }
  }
  if (!inBand(gen, trial)) return { ok: false, reason: "acc.band" };
  return { ok: true };
}

/**
 * Caché de `canMount` para el banco del taller: memoriza el resultado por firma de la spec del arma (la calcula el
 * llamador una vez por render) y por pieza (`kind|id|tune`). El banco no influye en el encaje; al cambiar la spec
 * la firma invalida sola la caché, y `clear()` la vacía en mutaciones (montar, deshacer, cargar configuración…).
 */
export class FitCache {
  private sig = "";
  private fits = new Map<string, Fit>();
  clear() { this.sig = ""; this.fits.clear(); }
  canMount(gen: WeaponGenerator, w: WeaponSpec, a: Pick<AccItem, "kind" | "id"> & { tune?: number }, sig = JSON.stringify(w)): Fit {
    if (sig !== this.sig) { this.sig = sig; this.fits.clear(); }
    const key = `${a.kind}|${a.id}|${a.tune ?? 0}`;
    const hit = this.fits.get(key); if (hit) return hit;
    const f = canMount(gen, w, a);
    this.fits.set(key, f);
    return f;
  }
}

/** El hueco calculado queda fuera del alcance de la mano de apoyo: vale para bípodes y lanzadores, no para empuñaduras. */
function lejos(gen: WeaponGenerator, w: WeaponSpec) {
  const u = gen.underBarrel(w), at = w.tweaks.device?.at ?? w.tweaks.deviceZone ?? u;
  return !!u && !!at && Math.abs(at[0] - u[0]) < 0.004 && !gen.underBarrel(w, true);
}
function fitsZone(gen: WeaponGenerator, w: WeaponSpec, a: Pick<AccItem, "kind" | "id">) {
  // Mira y boca: las mismas listas que usa el generador (accesorios propios, del kit y reales del pack de accesorios)
  if (a.kind === "optic") return gen.opticOptions(w).includes(a.id) || fits(gen, w, "scope", { uid: 0, role: "scope", from: a.id });
  if (a.kind === "muzzle") return gen.muzzleOptions(w).includes(a.id);
  if (a.kind === "light") return isUbgl(a.id) ? !!accessory(a.id)?.for?.includes(tipoManejo(w)) && deviceHost(gen, w) : isModule(a.id) || (!!w.tweaks.lightZone && isLight(a.id) && gen.lightPool().some((x) => x.id === a.id));
  if (isLight(a.id)) return false;
  // Piezas propias bajo el cañón (bípode 77b): su clase lo decide (nunca en armas cortas, que no tienen zona)
  if (a.id.startsWith("acc:")) {
    const def = accessory(a.id);
    return !!def && def.kind === "device" && (!def.for || def.for.includes(tipoManejo(w)));
  }
  const part = gen.kit.byId.get(a.id); if (!part || part.slot !== "Device") return false;
  if (kitSocket(gen, w)) return fits(gen, w, "device", { uid: 0, role: "device", from: a.id });
  const long = w.type !== "pistol" && w.type !== "revolver"; // la misma regla que el generador
  if (/foregrip/.test(a.id) && lejos(gen, w)) return false;
  return gen.kit.options("Device", "any").some((d) => d.id === a.id) && ((long && (w.type !== "shotgun" || w.fireMode !== "pump")) || !/foregrip/.test(a.id));
}

function mountRaw(gen: WeaponGenerator, w: WeaponSpec, a: (Pick<AccItem, "kind" | "id"> & { tune?: number }) | null, kind: AccKind = a!.kind) {
  // El ajuste es de la copia montada: se escribe (o se borra, al desmontar) antes de recalcular las estadísticas.
  // Las zonas sin ajuste (luz/módulo) nunca lo guardan.
  setTuneValue(w, kind, a && tuneRow(kind, a.id) ? a.tune ?? 0 : 0);
  if (kind === "light") {
    const old = w.tweaks.light;
    const z = w.tweaks.lightZone ?? (old && !isModule(old.id) ? { at: old.at, side: old.side } : null);
    // Un módulo interno no fabrica un raíl al desmontarse: su posición [0, 0] es solo un marcador de datos.
    const pos = z ?? { at: [0, 0] as [number, number], side: true };
    w.tweaks = { ...w.tweaks, light: a ? { id: a.id, ...pos } : null, lightZone: z };
    gen.refresh(w); return;
  }
  if (kind === "device") {
    // Pieza propia (acc:, p. ej. el bípode): en tweaks.device en cualquier layout; en el kit modular expulsa antes la pieza del kit que ocupara la zona
    if (a?.id.startsWith("acc:")) {
      if (w.layout === "kit") {
        const i = w.parts.findIndex((p) => p.role === "device");
        if (i >= 0) { w.parts.splice(i, 1); gen.refresh(w); }
      }
      const at = w.tweaks.device?.at ?? w.tweaks.deviceZone ?? gen.underBarrel(w) ?? ([0, 0] as [number, number]); // (en el kit el ensamblador coloca la pieza en el socket libre: el `at` no se usa)
      w.tweaks = { ...w.tweaks, device: { id: a.id, at }, deviceZone: at };
      gen.refresh(w); return;
    }
    if (!kitSocket(gen, w)) {
      const at = w.tweaks.device?.at ?? w.tweaks.deviceZone ?? gen.underBarrel(w) ?? ([0, 0] as [number, number]);
      w.tweaks = { ...w.tweaks, device: a ? { id: a.id, at } : null, deviceZone: at };
      gen.refresh(w); return;
    }
    if (w.tweaks.device) w.tweaks = { ...w.tweaks, device: null }; // nunca dos piezas bajo el cañón
    const part: PartItem | null = a ? { uid: 0, role: "device", from: a.id } : null;
    swap(gen, w, "device", part);
    return;
  }
  if (kind === "optic") { w.optic = a?.id ?? null; gen.refresh(w); return; }
  if (kind === "muzzle") { w.muzzle = a?.id ?? null; gen.refresh(w); return; }
  // Accesorio bajo el raíl del kit: es una pieza del kit en su socket
  const part: PartItem | null = a ? { uid: 0, role: "device", from: a.id } : null;
  swap(gen, w, "device", part);
}

/** ¿Se puede desmontar? (no si no hay nada o si el arma quedaría por debajo de su banda de poder). */
export function canDetach(gen: WeaponGenerator, w: WeaponSpec, kind: AccKind): Fit {
  const id = mountedAcc(w, kind);
  if (!id) return { ok: false, reason: "acc.empty" };
  // Un módulo interno siempre se puede quitar: el arma recupera su modo y su equilibrio originales.
  if (isModule(id)) return { ok: true };
  const trial = structuredClone(w); ensureBandRef(gen, trial); w.bandRef = trial.bandRef;
  mountRaw(gen, trial, null, kind);
  return inBand(gen, trial) ? { ok: true } : { ok: false, reason: "acc.bandLow" };
}

/** Desmonta el accesorio de una zona y lo devuelve para el banco con SU ajuste (null si no se puede: ver canDetach). */
export function detach(gen: WeaponGenerator, w: WeaponSpec, kind: AccKind): AccItem | null {
  const id = mountedAcc(w, kind); if (!id || !canDetach(gen, w, kind).ok) return null;
  const tune = mountedTune(w, kind);
  mountRaw(gen, w, null, kind);
  return newAcc(kind, id, tune);
}

/**
 * Monta un accesorio del banco (con el ajuste de esa copia, recortado a lo que cabe en el arma). Un accesorio por
 * zona: si ya había uno, se desmonta y se devuelve con su ajuste (va al banco). Un lanzador bajo el cañón (93)
 * desaloja además la pieza de `device` (empuñadura, bípode…), que se devuelve en `displaced` si se pasa la lista.
 * Lanza un error si no encaja (usa canMount antes para mostrar el motivo).
 */
export function attach(gen: WeaponGenerator, w: WeaponSpec, a: AccItem, displaced?: AccItem[]): AccItem | null {
  const f = canMount(gen, w, a); if (!f.ok) throw new Error(f.reason);
  // El lanzador ocupa la ranura de bajo el cañón: lo que hubiera montado ahí vuelve al banco.
  if (isUbgl(a.id)) {
    const devId = mountedAcc(w, "device"), devTune = mountedTune(w, "device");
    if (devId) { mountRaw(gen, w, null, "device"); displaced?.push(newAcc("device", devId, devTune)); }
  }
  const old = mountedAcc(w, a.kind), oldTune = mountedTune(w, a.kind);
  mountRaw(gen, w, a);
  // Mismo recorte que canMount: el ajuste de la copia nunca saca el arma de su banda.
  if (mountedTune(w, a.kind)) {
    const m = maxTune(gen, w, a.kind), t = Math.max(-m, Math.min(m, mountedTune(w, a.kind)));
    if (t !== mountedTune(w, a.kind)) setMountedTune(gen, w, a.kind, t);
  }
  return old ? newAcc(a.kind, old, oldTune) : null;
}

/** Al desguazar un arma, sus accesorios (con su ajuste) pasan al banco. */
export function accessoriesOf(w: WeaponSpec): AccItem[] {
  return ACC_KINDS.flatMap((k) => { const id = mountedAcc(w, k); return id ? [newAcc(k, id, mountedTune(w, k))] : []; });
}

/** Créditos fijos por accesorio al desguazar duplicados (pocos, pero algo): 8 por pieza, sin rareza (83c). */
export const ACC_SCRAP = 8;

/** Desguaza los duplicados del banco: de cada pieza (mismo id y mismo ajuste) se conserva una (la más antigua) y el
 *  resto se paga a 8 créditos. Dos copias con distinto ajuste son piezas distintas y no se pierden. */
export function scrapDuplicates(bank: AccItem[]): { bank: AccItem[]; removed: number; credits: number } {
  const key = (a: AccItem) => `${a.id}|${a.tune ?? 0}`;
  const seen = new Set<string>(); const keep: AccItem[] = []; let credits = 0, removed = 0;
  for (const a of [...bank].sort((x, y) => x.uid - y.uid)) {
    if (seen.has(key(a))) { credits += ACC_SCRAP; removed++; } else { seen.add(key(a)); keep.push(a); }
  }
  // (se respeta el orden original del banco)
  const kept = new Set(keep.map((a) => a.uid));
  return { bank: bank.filter((a) => kept.has(a.uid)), removed, credits };
}
