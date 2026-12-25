// SHAFT//, el Descenso: lo que hay en cada planta además de la pelea (diseño del 18/12, §3.4, §6.2, §6.4 y §9.2): sala de
// cofres con llaves, santuario de tratos, condición de planta y afijos de los élites. Lógica pura: qué toca y cuánto
// cuesta; dónde se pone lo dice torreplanta.ts y la escena, torreescena.ts.
import { mulberry32 } from "../weapons/rng";
import type { RarityId } from "../weapons/types";
import { isBossFloor, stratumOf, type FloorInfo } from "./shaftpartida";
import type { ModRareza } from "./torremods";
import { salaDe, type SalaId } from "./torresalas";
import { tiendaDe, type TiendaId } from "./torretiendas";

export type CofreId = "gris" | "verde" | "azul" | "morado" | "naranja" | "maldito" | /** Un robot disfrazado de cofre verde (sala «cebo»). */ "cebo";
export interface CofreDef { /** Llaves que gasta. */ llaves: number; color: number; arma: RarityId | null; modulo: ModRareza | null; /** Fragmentos (base del estrato 1). */ fg: number; /** Probabilidad de llevar una llave dentro. */ llave: number }
export const COFRES: Record<CofreId, CofreDef> = {
  gris: { llaves: 0, color: 0xb9c0c6, arma: null, modulo: null, fg: 40, llave: 0.35 },
  verde: { llaves: 0, color: 0x57c46a, arma: "rara", modulo: null, fg: 15, llave: 0 },
  azul: { llaves: 1, color: 0x4a90e8, arma: null, modulo: "raro", fg: 30, llave: 0 },
  morado: { llaves: 1, color: 0xa864e0, arma: "epica", modulo: "raro", fg: 0, llave: 0 },
  naranja: { llaves: 2, color: 0xf2a541, arma: null, modulo: "legendario", fg: 60, llave: 0 },
  maldito: { llaves: 0, color: 0xe0384a, arma: "epica", modulo: "maldito", fg: 0, llave: 0 }, cebo: { llaves: 0, color: 0x57c46a, arma: null, modulo: null, fg: 0, llave: 0 },
};

export type TratoId = "sangre" | "peso" | "tiempo" | "eco" | "riesgo" | "ofrenda";
/** Tratos del santuario: lo que se paga y lo que se recibe. */
export const TRATOS: Record<TratoId, { r: ModRareza; desde: number }> = {
  sangre: { r: "raro", desde: 2 }, peso: { r: "raro", desde: 2 }, tiempo: { r: "raro", desde: 2 },
  eco: { r: "legendario", desde: 3 }, riesgo: { r: "raro", desde: 3 }, ofrenda: { r: "raro", desde: 2 },
};
export const TRATO = { sangre: 0.25, peso: 2, tiempo: 30, eco: 85, riesgo: 0.2, codicia: 0.4, ofrenda: 60 } as const;

export type CondicionId = "rapida" | "sinrespiro" | "inestable" | "apagon" | "letal" | "ecos";
/** Condición de planta: `fg`, por cuánto se multiplican los fragmentos; `cartas`, módulos a elegir al bajar. */
export const CONDICIONES: Record<CondicionId, { fg: number; cartas: number }> = {
  rapida: { fg: 1.3, cartas: 3 }, sinrespiro: { fg: 1, cartas: 4 }, inestable: { fg: 1, cartas: 3 }, apagon: { fg: 1.35, cartas: 3 }, letal: { fg: 1.5, cartas: 3 }, ecos: { fg: 1, cartas: 3 },
};
/** Planta inestable: la corrupción sube así de más y la Codicia crece así. */ export const INESTABLE = { ritmo: 0.5, codicia: 1.5 };

export type AfijoId = "volatil" | "dividido" | "inestable" | "acelerado" | "invocador" | "pesado";
export const AFIJOS: Record<AfijoId, { color: number }> = { volatil: { color: 0xff6a2a }, dividido: { color: 0x7affc8 }, inestable: { color: 0x3fd0ff }, acelerado: { color: 0xf2e24a }, invocador: { color: 0xa864e0 }, pesado: { color: 0xb9c0c6 } };
export const AFIJO = { volatil: { espera: 1, radio: 4.2, dano: 28 }, dividido: { n: 2, vida: 0.25, talla: 0.76 }, inestable: { vida: 0.25, salto: 5 }, acelerado: 1.4, invocador: { cada: 10, n: 2, tope: 4 }, pesado: { vida: 2, talla: 1.12 }, eco: { espera: 1.6, vida: 0.35, fg: 4 }, desde: 3 } as const;
/** Afijos de un élite: ninguno hasta la planta 3, uno después y dos desde el estrato 3. */
export function afijosDe(floor: number, r: () => number): AfijoId[] {
  const n = floor < AFIJO.desde ? 0 : stratumOf(floor) >= 3 ? 2 : 1, l = Object.keys(AFIJOS) as AfijoId[], out: AfijoId[] = [];
  while (out.length < n) { const a = l.splice(Math.floor(r() * l.length), 1)[0]; if (!a) break; out.push(a); } return out;
}

export interface Contenido { /** Cofres de la bóveda, de izquierda a derecha (vacío: no hay bóveda). */ cofres: CofreId[]; /** Tratos que ofrece el santuario (vacío: no hay). */ tratos: TratoId[]; condicion: CondicionId | null; /** El enemigo que hace este número en la planta lleva una llave. */ llaveros: number[]; /** Puesto de venta. */ tienda: TiendaId | null; /** Sala especial (null: no hay). */ sala: SalaId | null; }
/** Qué hay en la planta. La misma semilla da siempre lo mismo. */
export function contenido(seed: number, f: FloorInfo): Contenido {
  const r = mulberry32((seed ^ Math.imul(f.floor, 0x6c8e9cf5)) >>> 0), pos = (f.floor - 1) % 5 + 1, nada: Contenido = { cofres: [], tratos: [], condicion: null, llaveros: [], tienda: null, sala: null };
  if (isBossFloor(f.floor)) return nada; const tienda = pos === 4, k = Math.min(1, (f.stratum - 1) / 3), out = { ...nada, tienda: tiendaDe(seed, f), sala: salaDe(seed, f) };
  if (f.floor > 1 && !tienda) {
    const libre: CofreId = r() < 0.16 + 0.1 * k ? "maldito" : r() < 0.5 ? "gris" : "verde", uno: CofreId = r() < 0.35 + 0.3 * k ? "morado" : "azul";
    out.cofres = [libre, uno]; if (f.stratum >= 2 ? r() < 0.55 + 0.3 * k : pos === 3) out.cofres.push("naranja");
    out.llaveros = [2 + Math.floor(r() * 5)]; if (f.stratum >= 2 && r() < 0.6) out.llaveros.push(9 + Math.floor(r() * 5));
  }
  if (f.floor > 1 && r() < 0.5) { const l = (Object.keys(TRATOS) as TratoId[]).filter((t) => f.floor >= TRATOS[t].desde), a = l.splice(Math.floor(r() * l.length), 1)[0]; out.tratos = [a, l[Math.floor(r() * l.length)]]; }
  if (f.floor >= 6 && r() < 1 / 3) { const l = Object.keys(CONDICIONES) as CondicionId[]; out.condicion = l[Math.floor(r() * l.length)]; }
  return out;
}
