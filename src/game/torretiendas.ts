// SHAFT//, el Descenso: tiendas del pozo (diseño del 18/12, §6.3). Lógica pura: qué tienda toca, qué lleva en el
// escaparate, a cuánto y qué queda. El puesto lo pone torreescena.ts y la pantalla, main.ts.
import { mulberry32 } from "../weapons/rng";
import type { RarityId } from "../weapons/types";
import { isBossFloor, type FloorInfo } from "./shaftpartida";
import type { ModDef, Modulos } from "./torremods";

export type TiendaId = "proxy" | "armero" | "botica" | "cerrajero" | "negro";
export const TIENDAS: Record<TiendaId, { color: number; /** Estrato desde el que sale. */ desde: number; peso: number }> = {
  proxy: { color: 0x6fd6e8, desde: 1, peso: 3 }, armero: { color: 0xf2a541, desde: 1, peso: 2 }, botica: { color: 0x57c46a, desde: 1, peso: 2 }, cerrajero: { color: 0xf0c26a, desde: 1, peso: 1.5 }, negro: { color: 0xe0384a, desde: 2, peso: 1.2 },
};
export type ArticuloId = "modulo" | "arma" | "rareza" | "vida" | "vidamax" | "municion" | "llave" | "vendellave" | "calma" | "caja";
export interface Articulo { id: ArticuloId; /** Fragmentos, sin rebajas. En «vendellave», lo que te pagan. */ precio: number; quedan: number; mod?: ModDef; rareza?: RarityId }
/** Precios base en fragmentos (estrato 1) y cuánto suben por estrato. */
export const TIENDA = { comun: 70, raro: 160, legendario: 420, maldito: 80, rara: 120, epica: 280, legendaria: 650, rareza: 190, vida: 40, vidamax: 140, municion: 25, llave: 45, vendellave: 25, calma: 60, caja: 90, estrato: 1.15, otro: 15, /** Corrupción que quita el estabilizador. */ frena: 15, /** Vida máxima de más, hasta el próximo jefe. */ mas: 0.1 } as const;

/** Qué tienda hay en la planta: siempre antes del jefe, y en algo menos de la mitad de las demás. */
export function tiendaDe(seed: number, f: FloorInfo): TiendaId | null {
  if (f.floor < 2 || isBossFloor(f.floor)) return null; const r = mulberry32((seed ^ Math.imul(f.floor, 0x2f8b1d63)) >>> 0), fija = (f.floor - 1) % 5 + 1 === 4; if (!fija && r() > 0.45) return null;
  const l = (Object.keys(TIENDAS) as TiendaId[]).filter((t) => f.stratum >= TIENDAS[t].desde); let x = r() * l.reduce((a, t) => a + TIENDAS[t].peso, 0); for (const t of l) if ((x -= TIENDAS[t].peso) <= 0) return t; return l[0];
}

/** Una tienda abierta: el escaparate de esta planta y lo que ya se ha vendido. */
export class Tienda {
  articulos: Articulo[] = []; /** Veces que se ha cambiado el escaparate. */ cambios = 0;
  constructor(readonly id: TiendaId, private seed: number, private f: FloorInfo, private mods: Modulos) { this.surte(); }
  /** Subida de precios del estrato. */ private p(n: number) { return Math.round(n * TIENDA.estrato ** (this.f.stratum - 1)); }
  get precioCambio() { return this.id === "proxy" ? this.p(TIENDA.otro) * 2 ** this.cambios : null; }
  cambia() { this.cambios++; this.surte(); }
  private surte() {
    const s = (this.seed ^ Math.imul(this.f.floor, 0x3c6ef372) ^ Math.imul(this.cambios + 1, 0x51633e2d)) >>> 0, r = mulberry32(s), T = TIENDA, alto = this.f.stratum >= 3, a = (id: ArticuloId, n: number, quedan = 1, x: Partial<Articulo> = {}): Articulo => ({ id, precio: this.p(n), quedan, ...x });
    const mod = (q: "comun" | "raro" | "legendario" | "maldito", n: number) => this.mods.de(q, (s ^ (q.length * 0x9e37)) >>> 0, this.f.floor, n).map((m) => a("modulo", T[q], 1, { mod: m })), arma = (q: "rara" | "epica" | "legendaria") => a("arma", T[q], 1, { rareza: q as RarityId });
    this.articulos = this.id === "proxy" ? [...mod("comun", 1), ...mod("raro", 1), arma("rara"), a("vida", T.vida, 2)]
      : this.id === "armero" ? [arma("rara"), arma("epica"), ...(alto || r() < 0.15 ? [arma("legendaria")] : []), a("rareza", T.rareza), a("municion", T.municion, 3)]
      : this.id === "botica" ? [a("vida", T.vida, 3), a("vidamax", T.vidamax), a("calma", T.calma, 2), ...mod("comun", 1)]
      : this.id === "cerrajero" ? [a("llave", T.llave, 3), a("vendellave", T.vendellave, 9), a("calma", T.calma), a("municion", T.municion, 2)]
      : [...mod("maldito", 2), a("caja", T.caja, 3), ...mod("legendario", 1)];
  }
}

export type Premio = { t: "arma"; rareza: RarityId } | { t: "modulo"; r: "raro" | "maldito" | "legendario" } | { t: "llaves"; n: number } | { t: "fg"; n: number } | { t: "nada" };
/** Caja sin identificar del mercado negro: puede salir cualquier cosa. */
export function abreCaja(r: number, seg: number): Premio {
  if (r < 0.14) return { t: "nada" }; if (r < 0.34) return { t: "fg", n: Math.round(60 + seg * 160) }; if (r < 0.5) return { t: "llaves", n: seg < 0.3 ? 2 : 1 };
  if (r < 0.7) return { t: "arma", rareza: seg < 0.12 ? "legendaria" : seg < 0.55 ? "epica" : "rara" }; return { t: "modulo", r: seg < 0.12 ? "legendario" : seg < 0.55 ? "maldito" : "raro" };
}
