// Bullpup = cargador detrás del gatillo. No es una categoría de arma, sino una disposición: hay subfusiles, fusiles,
// escopetas y armas de precisión bullpup (nota del usuario, 23/12). Por dentro conservan `type: "bullpup"` (piezas, postura
// y animaciones); para todo lo demás (estadísticas, calibre, sonido, accesorios, filtros) cuenta su clase.
import type { BullpupClase, WeaponSpec, WeaponType } from "./types";

type S = Pick<WeaponSpec, "type"> & { clase?: BullpupClase };
/** Categoría del arma tal y como la ve el jugador. */
export const claseDe = (s: S): WeaponType => (s.type === "bullpup" ? s.clase ?? "rifle" : s.type);
/** Tipo para manejo, retroceso y accesorios: el fusil bullpup conserva sus valores propios; las demás clases usan los suyos. */
export const tipoManejo = (s: S): WeaponType => (s.type === "bullpup" && s.clase && s.clase !== "rifle" ? s.clase : s.type);
/** Escopetas de cartucho suelto con la recarga detrás del gatillo: por mecánica son escopetas, por disposición bullpup. */
const CUERPOS_BULLPUP = new Set<string>(["x-t-topo", "x-t-erizo"]);
export const esBullpup = (s: { type: string; parts?: { from: string }[] }) => s.type === "bullpup" || CUERPOS_BULLPUP.has(s.parts?.[0]?.from ?? "");
/** Clase de cada bullpup generado por código (`pl-<arquetipo>-…`); las de modelo la traen en el manifiesto (`clase`). */
export const CLASE_ARQUETIPO: Record<string, BullpupClase> = { shell: "smg", compact: "smg", bhandle: "rifle", bcarbine: "rifle", bdmr: "sniper", slabpup: "shotgun" };
/** Cuántas armas de cada clase salen en disposición bullpup. */
export const PARTE_BULLPUP: Partial<Record<WeaponType, number>> = { rifle: 0.25, smg: 0.18, shotgun: 0.12, sniper: 0.12 };
