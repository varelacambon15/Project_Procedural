// SHAFT//, el Descenso: prepara un mapa del generador de incursiones como planta de la torre (lógica pura, sin three).
// Una planta normal es un mapa de varias salas con la cabina de llegada en la primera y la de bajada en la última; en las
// plantas de jefe la última es la suya y la cabina no se abre hasta vencerlo.
import { JEFE_KIND, jefeDeTema } from "./shaftjefemodelo";
import { doorsOf, type DoorSide, type RaidMap, type RaidRoom } from "./raidgen";
import { stratumOf, type FloorInfo } from "./shaftpartida";
import type { FloorPlan } from "./floorplan";
import { conFaccion } from "./facciones";
import type { Contenido } from "./torrecosas";
import type { TiendaId } from "./torretiendas";
import type { SalaId } from "./torresalas";
import { obraCon, obras } from "./torreobra";
import { mulberry32 } from "../weapons/rng";

export const TORRE = {
  /** Fragmentos (FG): baja rasa, élite y guardián; sala limpia; cofre; jefe; bajar = 30 + 5 × planta; y +10 % por estrato. */
  fg: { baja: 2, elite: 6, guardian: 20, sala: 10, cofre: [25, 40] as [number, number], jefe: 150, planta: 30, porPlanta: 5, purgador: 40, estrato: 1.1 },
  /** Tienda de la planta 4 de cada estrato (en FG): vida, munición y arma por rareza; +15 % por estrato. */
  tienda: { planta: 4, heal: 45, ammo: 25, rara: 110, epica: 200, estrato: 1.15 },
  /** Enviar un arma del pozo al almacén (FG). */ envio: 80,
  /** Con la planta inestable vuelve a haber gente en salas ya limpias (s entre patrullas). */ patrulla: 40,
  /** Vida que se recupera al bajar de planta. */ respiro: 0.35,
  /** Salir paga 1,2 créditos por fragmento (0,6 desde 4.000), como recomendó la simulación de economía. */ salir: [1.2, 0.6] as [number, number],
  /** Media anchura de la cabina con el hueco que necesita delante (m). */ hueco: { lado: 2.6, fondo: 8 },
} as const;

/** Salas de una planta: 4 en la primera de cada estrato y una más por planta hasta 7; la del jefe, 3. */
export const salasDe = (f: FloorInfo) => (f.boss ? 3 : Math.min(7, 3 + (((f.floor - 1) % 5) + 1)));
/** Lo que se alarga una planta según lo hondo que estés: desde el estrato 2, hasta una sala más por estrato (tope: 7 más). La del jefe gana una antesala cada dos estratos. */
export function salasDeMas(seed: number, f: FloorInfo) { const n = f.stratum - 1; if (n <= 0) return 0; if (f.boss) return Math.min(3, Math.floor(n / 2)); const x = mulberry32((seed ^ Math.imul(f.floor, 0x45d9f3b)) >>> 0)(); return Math.min(7, Math.floor(n * (0.4 + 0.9 * x) + 0.5)); }
/** Dificultad del generador y nivel de los enemigos de la planta (se entra solo con una pistola). */
export const dificultad = (f: FloorInfo) => ({ nivel: Math.min(2, Math.max(0, f.stratum - 1)) as 0 | 1 | 2, indice: Math.round((f.floor - 1) * 0.9 + (f.corrupt ? 4 : 0)) });
/** Gente por sala en las primeras plantas (fracción del reparto normal). */
export const genteDe = (floor: number) => Math.min(1, 0.55 + (floor - 1) * 0.12);

const VEC: Record<DoorSide, [number, number]> = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };
const OP: Record<DoorSide, DoorSide> = { n: "s", s: "n", e: "w", w: "e" };

export interface SitioCabina { /** Centro de la cabina (coordenadas del mapa). */ x: number; z: number; /** Hacia dónde mira la puerta. */ dx: number; dz: number }
/** Pared sin puerta donde apoyar la cabina: mejor enfrente de la entrada. null si las cuatro tienen puerta. */
export function sitioCabina(map: RaidMap, room: RaidRoom): SitioCabina | null {
  const con = new Set(doorsOf(map, room)), libres = (["n", "s", "e", "w"] as DoorSide[]).filter((s) => !con.has(s)); if (!libres.length) return null;
  const s = libres.find((l) => con.has(OP[l])) ?? libres[0], [vx, vz] = VEC[s], half = (vx ? room.w : room.d) / 2;
  return { x: room.cx + vx * (half - 2.35), z: room.cz + vz * (half - 2.35), dx: -vx, dz: -vz };
}
/** Quita las coberturas que pisan la cabina o tapan su puerta. */
function despeja(room: RaidRoom, c: SitioCabina) {
  const { lado, fondo } = TORRE.hueco, mx = c.x + c.dx * (fondo / 2 - 2.3), mz = c.z + c.dz * (fondo / 2 - 2.3), hx = c.dx ? fondo / 2 : lado, hz = c.dx ? lado : fondo / 2;
  room.covers = room.covers.filter((b) => b.kind === "notch" || Math.abs(b.x - mx) > b.w / 2 + hx || Math.abs(b.z - mz) > b.d / 2 + hz);
}

export interface PlantaLista { llegada: SitioCabina | null; bajada: SitioCabina; /** Índice de la sala de la cabina de bajada. */ salida: number; /** Sitio de cada cofre de la bóveda (con hacia dónde mira). */ cofres: SitioCabina[]; /** Sala de la bóveda (−1: no hay). */ boveda: number; santuario: (SitioCabina & { sala: number }) | null; /** Puesto de venta y su sala. */ tienda: (SitioCabina & { sala: number }) | null; /** Sala especial: máquina o los tres cofres. */ especial: (SitioCabina & { sala: number }) | null }
/** Bóveda: la sala de botín del mapa si la hay (queda apartada del camino); si no, una de combate de en medio se vacía. */
function boveda(map: RaidMap, n: number): { i: number; sitios: SitioCabina[] } {
  const comb = map.rooms.filter((r) => r.kind === "fight"), r = map.rooms.find((x) => x.kind === "loot") ?? (comb.length > 2 ? comb[Math.floor(comb.length / 2)] : undefined); if (!r) return { i: -1, sitios: [] };
  r.kind = "loot"; r.sinCofre = true; r.goal = "purge"; r.limit = 0; r.enemies = []; r.covers = r.covers.filter((c) => c.kind === "notch"); r.shape = "box"; r.event = undefined; r.w = Math.min(r.w, 16); r.d = Math.min(r.d, 16); r.h = Math.min(r.h, 6); r.deco = undefined; r.props = undefined;
  // Los cofres, en fila en el centro y mirando a la puerta por la que se entra
  const e = VEC[doorsOf(map, r)[0] ?? "s"], paso = 2.6; return { i: r.i, sitios: Array.from({ length: n }, (_, k) => { const o = (k - (n - 1) / 2) * paso; return { x: r.cx + e[1] * o, z: r.cz + e[0] * o, dx: e[0], dz: e[1] }; }) };
}
/** Santuario o puesto: contra una pared sin puerta de una sala de combate, con el suelo de delante libre. */
function enPared(map: RaidMap, r: () => number, fuera: number[] = [], lado = 2.6): (SitioCabina & { sala: number }) | null {
  const l = map.rooms.filter((x) => !fuera.includes(x.i) && x.kind === "fight" && x.event !== "merchant" && x.shape === "box" && sitioCabina(map, x)); if (!l.length) return null; const room = l[Math.floor(r() * l.length)], c = sitioCabina(map, room); if (!c) return null;
  const s = { ...c, x: c.x - c.dx * 1.15, z: c.z - c.dz * 1.15, sala: room.i }; const mx = s.x + s.dx * 1.6, mz = s.z + s.dz * 1.6; room.covers = room.covers.filter((b) => b.kind === "notch" || Math.abs(b.x - mx) > b.w / 2 + (s.dx ? 2.6 : lado) || Math.abs(b.z - mz) > b.d / 2 + (s.dx ? lado : 2.6)); return s;
}
/** Convierte el mapa recién generado (antes de construirlo). */
export function preparaPlanta(map: RaidMap, f: FloorInfo, c: Pick<Contenido, "cofres" | "tratos"> & { tienda?: TiendaId | null; sala?: SalaId | null } = { cofres: [], tratos: [] }): PlantaLista {
  const fin = map.rooms.find((r) => r.kind === "boss")!, ini = map.rooms[0];
  // La última sala, con una sola entrada: la cabina siempre tiene una pared libre y no se llega a ella por un atajo
  let visto = false; map.corridors = map.corridors.filter((c) => { if (c.a !== fin.i && c.b !== fin.i) return true; const camino = Math.min(c.a, c.b) === fin.i - 1 || Math.max(c.a, c.b) === fin.i - 1; if (camino && !visto) { visto = true; return true; } return false; });
  if (!f.boss) { fin.kind = "start"; fin.goal = "purge"; fin.limit = 0; fin.enemies = []; fin.covers = []; fin.shape = "box"; fin.w = fin.d = 18; fin.h = 5; fin.deco = undefined; fin.accent = undefined; fin.event = undefined; }
  else { const j = jefeDeTema(f.theme); if (j) { fin.enemies = [JEFE_KIND[j].key]; fin.deco = undefined; fin.covers = fin.covers.filter((c) => c.kind === "notch" || Math.hypot(c.x - fin.cx, c.z - fin.cz) - Math.hypot(c.w, c.d) / 2 > 6.5); fin.goal = "purge"; fin.limit = 0; } } // (con jefe propio va solo: lo suyo lo hace él)
  const k = genteDe(f.floor); if (k < 1) for (const r of map.rooms) if (r.kind === "fight") r.enemies = r.enemies.slice(0, Math.max(3, Math.ceil(r.enemies.length * k)));
  const bov = c.cofres.length ? boveda(map, c.cofres.length) : { i: -1, sitios: [] };
  for (const r of map.rooms) if (r.kind === "fight") r.enemies = conFaccion(r.enemies, f.theme, mulberry32((map.seed ^ Math.imul(r.i + 1, 0x51ed270b)) >>> 0));
  if ((f.floor - 1) % 5 + 1 === TORRE.tienda.planta) { const s = map.rooms.filter((r) => r.kind === "fight" && r.goal === "purge"); const q = s[s.length - 1] ?? map.rooms.find((r) => r.kind === "fight"); if (q) { q.goal = "purge"; q.limit = 0; q.event = "merchant"; } }
  const bajada = sitioCabina(map, fin)!, llegada = sitioCabina(map, ini); despeja(fin, bajada); if (llegada) despeja(ini, llegada);
  const altar = c.tratos.length ? enPared(map, mulberry32((map.seed ^ 0x7f4a7c15) >>> 0)) : null, tienda = c.tienda ? enPared(map, mulberry32((map.seed ^ 0x2b992ddf) >>> 0), altar ? [altar.sala] : []) : null;
  const especial = c.sala ? enPared(map, mulberry32((map.seed ^ 0x5be0cd19) >>> 0), [altar, tienda].flatMap((s) => (s ? [s.sala] : [])), c.sala === "cebo" ? 4 : 2.6) : null;
  obras(map, f.floor, [altar, tienda, especial].flatMap((s) => (s ? [s.sala] : []))); // (salas compuestas: una idea y varias alturas)
  if (especial && (c.sala === "nido" || c.sala === "dianas" || c.sala === "pinata" || c.sala === "bomba" || c.sala === "ingravida")) obraCon(map, especial.sala, especial, f.floor); // (los retos, siempre en una sala con alturas)
  return { llegada, bajada, salida: fin.i, cofres: bov.sitios, boveda: bov.i, santuario: altar, tienda, especial };
}

/** Niebla: solo se dibujan las salas pisadas y los pasillos que salen de ellas; la salida, al encontrarla. */
export function conNiebla(map: RaidMap, plan: FloorPlan, seen: (i: number) => boolean, salida: number): FloorPlan {
  const pasillos = map.corridors.filter((c) => !c.service || c.open), fin = map.rooms[salida];
  return { ...plan, rects: plan.rects.filter((r, i) => r.current || i >= map.rooms.length || seen(map.rooms[i].i)), paths: plan.paths.filter((_, i) => !pasillos[i] || seen(pasillos[i].a) || seen(pasillos[i].b)),
    exits: [...plan.exits.filter((e) => e.kind !== "goal"), ...(seen(salida) && plan.exits.every((e) => e.kind !== "extract") ? [{ x: fin.cx, z: fin.cz, kind: "extract" as const }] : [])] };
}

export const porEstrato = (n: number, floor: number, k: number) => Math.round(n * k ** (stratumOf(floor) - 1));
/** Precio en fragmentos de lo que vende el mercader de la planta. */
export function precioTorre(good: "heal" | "ammo" | "weapon", rarity: string, floor: number) { const T = TORRE.tienda; return porEstrato(good === "weapon" ? (rarity === "epica" ? T.epica : T.rara) : T[good], floor, T.estrato); }
/** Créditos al salir por la cabina. */
export const cobroSalida = (fg: number) => Math.floor(Math.min(fg, 4000) * TORRE.salir[0] + Math.max(0, fg - 4000) * TORRE.salir[1]);
