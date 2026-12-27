// Into the ProcNet — niveles HECHOS A MANO de las etapas 1–3 (30 niveles). Datos y lógica PUROS (sin three ni DOM).
// Cada nivel describe su mapa como un grafo de salas (llegada, combate, objetivo, cofre, secreta, salida o jefe) unidas
// por puertas, algunas cerradas con llave (la llave está en una sala) o abiertas al cumplir un objetivo. Lleva sus
// enemigos y botín por sala, sus cofres y la cadena de objetivos en orden. `solveHandLevel` lo «juega» (llaves,
// puertas y objetivos) para comprobar que se puede completar; `toCampaignLevel` lo convierte al `CampaignLevel` que ya
// usa el juego (validateLevels, planLevel, desafíos, finishLevel). Las etapas 4–10 quedan en «coming soon» (campaign.ts).
import {
  STAGES, LEVELS_PER_STAGE, levelId, levelKindAt, generateLevel,
  type AuthoredSecretChest, type CampaignLevel, type LevelEvent, type LevelKind, type LootPiece, type Objective,
} from "./campaign";
import type { WaveModifier } from "./wavemods";
import { rng, type RoomShape, type RoomStyle } from "./raidgen";
import { conFaccion } from "./facciones";
import type { RarityId } from "../weapons/types";

export type HandRole = "llegada" | "combate" | "objetivo" | "cofre" | "secreta" | "salida" | "jefe";
/** Salas que cuentan como «sala de combate» del CampaignLevel (3–6). */
export const COMBAT_ROLES: readonly HandRole[] = ["combate", "objetivo", "jefe"];
export interface HandLoot { kind: "creditos" | "municion" | "botiquin" | "arma" | "modulo" | "registro"; amount?: number; rarity?: RarityId }
export interface HandRoom {
  id: string; role: HandRole; style: RoomStyle; shape: RoomShape;
  /** Enemigos (ids de `KINDS` de dummies.ts) que hay al entrar. */ enemies: string[];
  /** Llave que se recoge en esta sala. */ key?: string;
  loot?: HandLoot[];
}
export interface HandDoor {
  a: string; b: string;
  /** Hace falta esta llave para cruzarla. */ key?: string;
  /** Se abre al cumplir el objetivo nº `afterObjective` (índice 0..). */ afterObjective?: number;
}
export interface HandChest { room: string; rarity: RarityId; /** Cofre cerrado: necesita esta llave. */ key?: string }
export type HandObjective = Objective & { room: string };
export interface HandLevel {
  id: string; e: number; n: number;
  /** Funcional, sacado de la posición («Nivel 1-1»): los nombres definitivos los pondrá el usuario. */ name: { es: string; en: string };
  /** Intención de diseño (qué enseña o qué pide al jugador). */ idea: string;
  kind: LevelKind; difficulty: 0 | 1 | 2; mod: WaveModifier | null;
  rooms: HandRoom[]; doors: HandDoor[]; chests: HandChest[];
  objectives: HandObjective[];
  events: { kind: LevelEvent["kind"]; room: string }[];
}

// ---------- utilidades de autoría ----------
const R = (id: string, role: HandRole, style: RoomStyle, shape: RoomShape, enemies: string[] = [], extra: Partial<HandRoom> = {}): HandRoom => ({ id, role, style, shape, enemies, ...extra });
const D = (a: string, b: string, extra: Partial<HandDoor> = {}): HandDoor => ({ a, b, ...extra });
const times = (k: string, n: number) => Array.from({ length: n }, () => k);
const mix = (...parts: [string, number][]) => parts.flatMap(([k, n]) => times(k, n));

// ======================= ETAPA 1 — datacore (jefe: warden) =======================
const E1: Omit<HandLevel, "id" | "name" | "e" | "kind" | "difficulty">[] = [
  { n: 1, idea: "Tutorial lineal: limpiar, recoger el cofre lateral y mantener un terminal.",
    mod: null,
    rooms: [R("in", "llegada", "racks", "box"), R("c1", "combate", "racks", "box", mix(["cyberpistol", 4], ["cyberpistol", 2])),
      R("cf", "cofre", "depot", "box", [], { loot: [{ kind: "municion" }, { kind: "botiquin" }] }),
      R("c2", "combate", "depot", "L", mix(["cyberpistol", 3], ["cyberpistol", 3], ["drone", 1])),
      R("c3", "objetivo", "ring", "box", mix(["cyberpistol", 3], ["drone", 2])), R("out", "salida", "racks", "box")],
    doors: [D("in", "c1"), D("c1", "cf"), D("c1", "c2"), D("c2", "c3"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "cf", rarity: "poco" }],
    objectives: [{ type: "clear", room: "c1" }, { type: "hack", hold: 12, room: "c3" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 2, idea: "Sigilo: primera llave en una sala lateral vigilada por torretas; el objetivo prioritario está tras la puerta azul.",
    mod: null,
    rooms: [R("in", "llegada", "racks", "box"), R("c1", "combate", "halls", "L", mix(["turret", 2], ["drone", 2])),
      R("c2", "combate", "racks", "box", mix(["turret", 2], ["cyberpistol", 3]), { key: "azul" }),
      R("c3", "objetivo", "atrium", "T", mix(["sniper", 1], ["cyberpistol", 3], ["drone", 2])), R("out", "salida", "depot", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c1", "c3", { key: "azul" }), D("c3", "out", { afterObjective: 0 })],
    chests: [{ room: "c2", rarity: "poco" }],
    objectives: [{ type: "eliminate", target: "sniper", room: "c3" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 3, idea: "Mapa en anillo: se puede ir por los dos lados; los generadores abren la salida.",
    mod: null,
    rooms: [R("in", "llegada", "racks", "box"), R("c1", "objetivo", "ring", "ring", mix(["cyberpistol", 4], ["drone", 2])),
      R("c2", "combate", "racks", "U", mix(["cyberpistol", 4], ["glitch", 1])), R("c3", "objetivo", "depot", "box", mix(["cyberpistol", 3], ["turret", 1], ["drone", 2])),
      R("c4", "combate", "racks", "L", mix(["cyberpistol", 3], ["glitch", 2])), R("out", "salida", "racks", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c2", "c3"), D("c3", "c4"), D("c4", "c1"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "c4", rarity: "poco" }],
    objectives: [{ type: "collect", count: 5, room: "c1" }, { type: "destroy", count: 2, hp: 300, room: "c3" }, { type: "extract", room: "out" }],
    events: [{ kind: "ambush", room: "c2" }] },
  { n: 4, idea: "Horda: sala central con tres brazos; aguantar en el centro y luego vaciar el brazo cerrado.",
    mod: "swarm",
    rooms: [R("in", "llegada", "depot", "box"), R("hub", "objetivo", "arena", "cross", mix(["cyberpistol", 6], ["swarmling", 4], ["cyberpistol", 2])),
      R("b1", "combate", "racks", "box", mix(["cyberpistol", 4], ["drone", 2]), { key: "verde" }),
      R("b2", "objetivo", "racks", "box", mix(["cyberpistol", 4], ["spider", 2])),
      R("b3", "cofre", "depot", "box", [], { loot: [{ kind: "modulo", rarity: "rara" }] }), R("out", "salida", "racks", "box")],
    doors: [D("in", "hub"), D("hub", "b1"), D("hub", "b2", { key: "verde" }), D("hub", "b3", { afterObjective: 0 }), D("b2", "out", { afterObjective: 1 })],
    chests: [{ room: "b3", rarity: "rara" }],
    objectives: [{ type: "survive", waves: 3, room: "hub" }, { type: "clear", room: "b2" }, { type: "extract", room: "out" }],
    events: [{ kind: "reinforcements", room: "hub" }] },
  { n: 5, idea: "Dos llaves encadenadas: la verde abre la sala de la roja; luego restablecer la energía en orden.",
    mod: null,
    rooms: [R("in", "llegada", "racks", "box"), R("c1", "combate", "racks", "L", mix(["cyberpistol", 4], ["drone", 2]), { key: "verde" }),
      R("c2", "combate", "halls", "T", mix(["cybergrenadier", 2], ["cyberpistol", 4]), { key: "roja" }),
      R("c3", "objetivo", "atrium", "box", mix(["cyberpistol", 3], ["caster", 1], ["drone", 2])),
      R("sec", "secreta", "depot", "box", [], { loot: [{ kind: "registro" }, { kind: "creditos", amount: 60 }] }), R("out", "salida", "racks", "box")],
    doors: [D("in", "c1"), D("c1", "c2", { key: "verde" }), D("c2", "c3", { key: "roja" }), D("c2", "sec"), D("c3", "out", { afterObjective: 0 })],
    chests: [{ room: "sec", rarity: "poco" }],
    objectives: [{ type: "power", count: 3, order: [2, 1, 3], room: "c3" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 6, idea: "Cámara acorazada: el terminal abre la bóveda con dos cofres; una antena que defender a la vuelta.",
    mod: null, // (era «tough»: ya no se recupera vida en el frío, y las dos cosas juntas castigaban de más)
    rooms: [R("in", "llegada", "racks", "box"), R("c1", "objetivo", "racks", "box", mix(["cyberpistol", 4], ["turret", 2])),
      R("v", "cofre", "depot", "oct", mix(["cybershotgun", 1]), { loot: [{ kind: "arma", rarity: "rara" }, { kind: "creditos", amount: 120 }] }),
      R("c2", "combate", "halls", "L", mix(["cyberpistol", 5], ["glitch", 2])), R("c3", "objetivo", "ring", "ring", mix(["cyberpistol", 4], ["drone", 3])),
      R("out", "salida", "racks", "box")],
    doors: [D("in", "c1"), D("c1", "v", { afterObjective: 0 }), D("c1", "c2"), D("c2", "c3"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "v", rarity: "rara" }, { room: "v", rarity: "poco" }],
    objectives: [{ type: "hack", hold: 15, room: "c1" }, { type: "defend", hold: 30, hp: 320, room: "c3" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 7, idea: "Persecución por un pasillo largo y disparo de precisión a núcleos al final.",
    mod: "fast",
    rooms: [R("in", "llegada", "racks", "box"), R("c1", "objetivo", "halls", "pasarela", mix(["drone", 3], ["cyberpistol", 3])),
      R("c2", "combate", "racks", "nave", mix(["cyberpistol", 4], ["glitch", 2])), R("c3", "objetivo", "atrium", "balcony", mix(["sniper", 2], ["cyberpistol", 3])),
      R("out", "salida", "depot", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c2", "c3"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "c2", rarity: "poco" }],
    objectives: [{ type: "chase", hold: 40, room: "c1" }, { type: "precision", count: 3, hold: 6, room: "c3" }, { type: "extract", room: "out" }],
    events: [{ kind: "blackout", room: "c2" }] },
  { n: 8, idea: "Duelo: un élite en su sala; antes, liberar a un rehén con un rodeo por la sala de la llave.",
    mod: null,
    rooms: [R("in", "llegada", "racks", "box"), R("c1", "combate", "racks", "L", mix(["cyberpistol", 4], ["medic", 1]), { key: "ambar" }),
      R("c2", "objetivo", "halls", "U", mix(["cybergrenadier", 2], ["cyberpistol", 3])), R("c3", "objetivo", "arena", "oct", mix(["cyberelite", 1])),
      R("out", "salida", "racks", "box")],
    doors: [D("in", "c1"), D("in", "c2", { key: "ambar" }), D("c2", "c3", { afterObjective: 0 }), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "c1", rarity: "rara", key: "ambar" }],
    objectives: [{ type: "rescue", hold: 20, room: "c2" }, { type: "eliminate", target: "cyberelite", room: "c3" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 9, idea: "Sabotaje en tres salas en abanico y escolta de vuelta; sala secreta con atajo.",
    mod: "lethal",
    rooms: [R("in", "llegada", "racks", "box"), R("c1", "objetivo", "depot", "T", mix(["cyberpistol", 4], ["turret", 2])),
      R("c2", "combate", "racks", "box", mix(["cyberrifle", 2], ["glitch", 2])), R("c3", "combate", "halls", "L", mix(["cyberpistol", 5], ["caster", 1])),
      R("c4", "objetivo", "ring", "nave", mix(["cybershotgun", 1], ["cyberpistol", 4])),
      R("sec", "secreta", "depot", "box", [], { key: "violeta", loot: [{ kind: "registro" }] }), R("out", "salida", "racks", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c1", "c3"), D("c2", "sec"), D("sec", "c4", { key: "violeta" }), D("c3", "c4"), D("c4", "out", { afterObjective: 1 })],
    chests: [{ room: "sec", rarity: "rara" }],
    objectives: [{ type: "sabotage", count: 3, hold: 30, room: "c1" }, { type: "escort", count: 60, hp: 400, room: "c4" }, { type: "extract", room: "out" }],
    events: [{ kind: "merchant", room: "c3" }] },
  { n: 10, idea: "Jefe: terminal de acceso y el jefe en su sala circular.",
    mod: null,
    rooms: [R("in", "llegada", "racks", "box"), R("c1", "combate", "racks", "L", mix(["cyberpistol", 4], ["drone", 2])),
      R("c2", "objetivo", "atrium", "box", mix(["cybergrenadier", 2], ["cyberpistol", 4])), R("boss", "jefe", "arena", "ring", ["warden"])],
    doors: [D("in", "c1"), D("c1", "c2"), D("c2", "boss", { afterObjective: 0 })],
    chests: [{ room: "c1", rarity: "rara" }],
    objectives: [{ type: "hack", hold: 15, room: "c2" }, { type: "boss", boss: "warden", room: "boss" }],
    events: [] },
];

// ======================= ETAPA 2 — foundry (jefe: mech) =======================
const E2: Omit<HandLevel, "id" | "name" | "e" | "kind" | "difficulty">[] = [
  { n: 1, idea: "Mapa en Y: dos caminos al horno (generadores por la izquierda o pasillo largo) que se juntan antes de salir.",
    mod: null,
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "combate", "pillars", "box", mix(["cyberpistol", 2], ["roller", 3], ["cyberpistol", 3])),
      R("c2", "objetivo", "crates", "L", mix(["cyberpistol", 2], ["spider", 3], ["cyberpistol", 3], ["cybercaptain", 1])), R("c3", "combate", "depot", "nave", mix(["cyberpistol", 2], ["cybergrenadier", 2], ["roller", 2])),
      R("c4", "objetivo", "pit", "foso", mix(["cyberpistol", 2], ["cybershotgun", 1], ["cyberpistol", 4])), R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c1", "c3"), D("c2", "c4"), D("c3", "c4"), D("c4", "out", { afterObjective: 1 })],
    chests: [{ room: "c3", rarity: "poco" }],
    objectives: [{ type: "destroy", count: 2, hp: 400, room: "c2" }, { type: "clear", room: "c4" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 2, idea: "Recuperar un núcleo del fondo y volver con él; la llave del almacén está en el camino de ida.",
    mod: null,
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "combate", "crates", "box", mix(["cyberpistol", 2], ["cyberpistol", 4], ["hound", 2]), { key: "naranja" }),
      R("st", "cofre", "depot", "box", [], { loot: [{ kind: "municion" }, { kind: "arma", rarity: "poco" }] }),
      R("c2", "combate", "pillars", "T", mix(["cyberpistol", 2], ["roller", 3], ["cybergrenadier", 2])), R("c3", "objetivo", "pit", "foso", mix(["cyberpistol", 2], ["cybershotgun", 1], ["spider", 3])),
      R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "st", { key: "naranja" }), D("c1", "c2"), D("c2", "c3"), D("in", "out", { afterObjective: 0 })],
    chests: [{ room: "st", rarity: "rara" }],
    objectives: [{ type: "retrieve", room: "c3" }, { type: "extract", room: "out" }],
    events: [{ kind: "ambush", room: "c2" }] },
  { n: 3, idea: "Plataformas: fragmentos repartidos por pasarelas sobre el foso; luego dos zonas en lo alto.",
    mod: null,
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "objetivo", "pit", "pasarela", mix(["cyberpistol", 2], ["drone", 3], ["bomber", 2])),
      R("c2", "combate", "plaza", "balcony", mix(["cyberpistol", 2], ["cyberpistol", 3], ["roller", 3])), R("c3", "objetivo", "plaza", "foso", mix(["cyberpistol", 2], ["sniper", 2], ["cyberpistol", 3])),
      R("out", "salida", "depot", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c2", "c3"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "c2", rarity: "poco" }],
    objectives: [{ type: "collect", count: 6, room: "c1" }, { type: "zone", count: 2, hold: 12, room: "c3" }, { type: "extract", room: "out" }],
    events: [{ kind: "lowgrav", room: "c1" }] },
  { n: 4, idea: "Apagón: piratear el control y abatir al capataz (comandante) que dirige el turno.",
    mod: "tough",
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "objetivo", "depot", "L", mix(["cyberpistol", 2], ["cyberpistol", 4], ["repairer", 1], ["turret", 1])),
      R("c2", "combate", "pillars", "box", mix(["cyberpistol", 2], ["roller", 2], ["hound", 3])), R("c3", "objetivo", "crates", "U", mix(["cyberpistol", 2], ["commander", 1], ["cybergrenadier", 3])),
      R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2", { afterObjective: 0 }), D("c2", "c3"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "c2", rarity: "rara" }],
    objectives: [{ type: "hack", hold: 20, room: "c1" }, { type: "eliminate", target: "commander", room: "c3" }, { type: "extract", room: "out" }],
    events: [{ kind: "blackout", room: "c2" }] },
  { n: 5, idea: "Contrarreloj: cinco salas en fila sin vuelta atrás; dos limpiezas, sabotaje y salir.",
    mod: "fast",
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "objetivo", "crates", "box", mix(["cyberpistol", 2], ["cyberpistol", 5], ["roller", 2])),
      R("c2", "combate", "pillars", "nave", mix(["cyberpistol", 2], ["cyberpistol", 4], ["hound", 2])), R("c3", "objetivo", "depot", "T", mix(["cyberpistol", 2], ["cybershotgun", 3], ["spider", 2])),
      R("c4", "combate", "crates", "L", mix(["cyberpistol", 2], ["bomber", 2], ["cyberpistol", 4])), R("c5", "objetivo", "pit", "foso", mix(["cyberpistol", 2], ["cybershotgun", 2], ["cyberpistol", 3])),
      R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2", { afterObjective: 0 }), D("c2", "c3"), D("c3", "c4", { afterObjective: 1 }), D("c4", "c5"), D("c5", "out", { afterObjective: 2 })],
    chests: [{ room: "c4", rarity: "poco" }],
    objectives: [{ type: "clear", room: "c1" }, { type: "clear", room: "c3" }, { type: "sabotage", count: 2, hold: 25, room: "c5" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 6, idea: "Bucle con atajo: la llave del fondo, junto al horno que hay que apagar, abre un atajo de vuelta a la entrada.",
    mod: null,
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "objetivo", "arena", "oct", mix(["cyberpistol", 2], ["cyberpistol", 4], ["roller", 3])),
      R("c2", "combate", "pillars", "L", mix(["cyberpistol", 2], ["cybergrenadier", 2], ["medic", 1], ["cyberpistol", 3])), R("c3", "objetivo", "pit", "foso", mix(["cyberpistol", 2], ["cybershotgun", 1], ["spider", 3]), { key: "gris" }),
      R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2", { afterObjective: 0 }), D("c2", "c3"), D("c3", "in", { key: "gris" }), D("in", "out", { afterObjective: 1 })],
    chests: [{ room: "c3", rarity: "rara" }],
    objectives: [{ type: "survive", waves: 3, room: "c1" }, { type: "reactor", room: "c3" }, { type: "extract", room: "out" }],
    events: [{ kind: "reinforcements", room: "c1" }] },
  { n: 7, idea: "Torre: se sube sala a sala; energía en orden en el piso medio y rescate en lo alto.",
    mod: null,
    rooms: [R("in", "llegada", "crates", "box"), R("p1", "combate", "atrium", "balcony", mix(["cyberpistol", 2], ["roller", 3], ["drone", 2])),
      R("p2", "objetivo", "pit", "pasarela", mix(["cyberpistol", 2], ["cybergrenadier", 2], ["bomber", 2]), { key: "blanca" }), R("p3", "objetivo", "plaza", "balcony", mix(["cyberpistol", 2], ["sniper", 2], ["cybershotgun", 1])),
      R("cf", "cofre", "depot", "box", [], { loot: [{ kind: "modulo", rarity: "rara" }] }), R("out", "salida", "crates", "box")],
    doors: [D("in", "p1"), D("p1", "p2"), D("p2", "p3", { afterObjective: 0 }), D("p2", "cf", { key: "blanca" }), D("p3", "out", { afterObjective: 1 })],
    chests: [{ room: "cf", rarity: "rara" }],
    objectives: [{ type: "power", count: 4, order: [3, 1, 4, 2], room: "p2" }, { type: "rescue", hold: 25, room: "p3" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 8, idea: "Radial con dos llaves: cada brazo da la llave del siguiente; escolta por el patio central.",
    mod: "swarm",
    rooms: [R("in", "llegada", "crates", "box"), R("hub", "objetivo", "plaza", "cross", mix(["cyberpistol", 2], ["cyberpistol", 4], ["roller", 2], ["swarmling", 3])),
      R("a1", "combate", "crates", "box", mix(["cyberpistol", 2], ["hound", 3], ["cyberpistol", 3]), { key: "cobre" }),
      R("a2", "combate", "pillars", "box", mix(["cyberpistol", 2], ["cybergrenadier", 3], ["repairer", 1]), { key: "acero" }),
      R("a3", "combate", "depot", "box", mix(["cyberpistol", 2], ["cybershotgun", 1], ["spider", 3])), R("out", "salida", "crates", "box")],
    doors: [D("in", "hub"), D("hub", "a1"), D("hub", "a2", { key: "cobre" }), D("hub", "a3", { key: "acero" }), D("a3", "out", { afterObjective: 0 })],
    chests: [{ room: "a3", rarity: "rara" }],
    objectives: [{ type: "escort", count: 80, hp: 450, room: "hub" }, { type: "extract", room: "out" }],
    events: [{ kind: "stash", room: "a1" }] },
  { n: 9, idea: "Convoy: escoltar la carga por la nave larga; dos rutas paralelas (emboscada o tiradores) hasta perseguir al saboteador.",
    mod: "lethal",
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "objetivo", "depot", "nave", mix(["cyberpistol", 2], ["roller", 3], ["cybergrenadier", 2])),
      R("c2", "combate", "crates", "L", mix(["cyberpistol", 2], ["bomber", 2], ["hound", 2])), R("c2b", "combate", "depot", "U", mix(["cyberpistol", 2], ["roller", 2], ["cybergrenadier", 2])),
      R("c3", "objetivo", "pillars", "pasarela", mix(["cyberpistol", 2], ["cyberpistol", 4], ["sniper", 1])),
      R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2", { afterObjective: 0 }), D("c1", "c2b", { afterObjective: 0 }), D("c2", "c3"), D("c2b", "c3"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "c2", rarity: "rara" }],
    objectives: [{ type: "escort", count: 120, hp: 500, room: "c1" }, { type: "chase", hold: 45, room: "c3" }, { type: "extract", room: "out" }],
    events: [{ kind: "ambush", room: "c2" }] },
  { n: 10, idea: "Jefe: volar dos generadores que lo alimentan y enfrentarse al mech en el foso.",
    mod: null,
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "combate", "pillars", "box", mix(["cyberpistol", 2], ["roller", 3], ["cybergrenadier", 2])),
      R("c2", "objetivo", "depot", "T", mix(["cyberpistol", 2], ["cybershotgun", 1], ["repairer", 2], ["cyberpistol", 3])), R("boss", "jefe", "pit", "foso", ["mech"])],
    doors: [D("in", "c1"), D("c1", "c2"), D("c2", "boss", { afterObjective: 0 })],
    chests: [{ room: "c1", rarity: "rara" }],
    objectives: [{ type: "destroy", count: 2, hp: 650, room: "c2" }, { type: "boss", boss: "mech", room: "boss" }],
    events: [] },
];

// ======================= ETAPA 5 — biolab (jefe: carrion) =======================
const E3: Omit<HandLevel, "id" | "name" | "e" | "kind" | "difficulty">[] = [
  { n: 1, idea: "Entrada al laboratorio: limpiar el pasillo de muestras y mantener el terminal de análisis.",
    mod: null,
    rooms: [R("in", "llegada", "pillars", "box"), R("c1", "combate", "crates", "L", mix(["cyberpistol", 4], ["drone", 3], ["cyberpistol", 5])),
      R("cf", "cofre", "depot", "box", [], { loot: [{ kind: "municion" }, { kind: "botiquin" }] }),
      R("c2", "combate", "ring", "T", mix(["cyberpistol", 5], ["cyberpistol", 4], ["spider", 2])),
      R("c3", "objetivo", "pillars", "U", mix(["cyberpistol", 5], ["turret", 2], ["drone", 2])), R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "cf"), D("c1", "c2"), D("c2", "c3"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "cf", rarity: "poco" }],
    objectives: [{ type: "clear", room: "c1" }, { type: "hack", hold: 12, room: "c3" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 2, idea: "Cultivos infectados: la llave azul abre la sala del tirador; después vaciar el cultivo antes de salir.",
    mod: null,
    rooms: [R("in", "llegada", "pillars", "box"), R("c1", "combate", "crates", "L", mix(["cyberpistol", 5], ["cyberpistol", 4], ["drone", 2])),
      R("c2", "combate", "depot", "T", mix(["cyberpistol", 4], ["cybergrenadier", 1], ["spider", 2]), { key: "azul" }),
      R("c3", "objetivo", "ring", "oct", mix(["sniper", 2], ["cyberpistol", 4], ["drone", 2])),
      R("sec", "secreta", "pit", "box", [], { loot: [{ kind: "registro" }, { kind: "creditos", amount: 80 }] }), R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c1", "c3", { key: "azul" }), D("c1", "sec"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "sec", rarity: "poco" }],
    objectives: [{ type: "eliminate", target: "sniper", room: "c3" }, { type: "clear", room: "c2" }, { type: "extract", room: "out" }],
    events: [{ kind: "secret", room: "c3" }] },
  { n: 3, idea: "Invernadero en cruz: recoger muestras en el ala oeste y sostener dos zonas de cultivo al fondo.",
    mod: null,
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "objetivo", "pillars", "cross", mix(["cyberpistol", 4], ["drone", 3], ["swarmling", 4])),
      R("c2", "combate", "ring", "L", mix(["cyberpistol", 5], ["cyberpistol", 4], ["hound", 2])),
      R("c3", "objetivo", "pit", "foso", mix(["cyberpistol", 4], ["turret", 2], ["spider", 2])),
      R("c4", "combate", "depot", "nave", mix(["cyberpistol", 4], ["cybergrenadier", 1], ["bomber", 2])), R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c2", "c3"), D("c1", "c4"), D("c4", "c3"), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "c4", rarity: "poco" }],
    objectives: [{ type: "collect", count: 5, room: "c1" }, { type: "zone", count: 2, hold: 10, room: "c3" }, { type: "extract", room: "out" }],
    events: [{ kind: "ambush", room: "c2" }] },
  { n: 4, idea: "Fuga tóxica (sin regeneración): defender la antena de la purga en el hub y luego vaciar el ala sellada.",
    mod: "noregen",
    rooms: [R("in", "llegada", "pillars", "box"), R("hub", "objetivo", "ring", "ring", mix(["swarmling", 8], ["cyberpistol", 6], ["cyberpistol", 4])),
      R("b1", "combate", "crates", "L", mix(["cyberpistol", 5], ["drone", 3], ["hound", 2])),
      R("b2", "objetivo", "pit", "oct", mix(["cyberpistol", 5], ["spider", 3], ["turret", 1])),
      R("b3", "cofre", "depot", "box", [], { loot: [{ kind: "arma", rarity: "rara" }] }), R("out", "salida", "crates", "box")],
    doors: [D("in", "hub"), D("hub", "b1"), D("hub", "b2"), D("hub", "b3", { afterObjective: 0 }), D("b2", "out", { afterObjective: 1 })],
    chests: [{ room: "b3", rarity: "rara" }],
    objectives: [{ type: "defend", hold: 40, hp: 420, room: "hub" }, { type: "clear", room: "b2" }, { type: "extract", room: "out" }],
    events: [{ kind: "reinforcements", room: "hub" }] },
  { n: 5, idea: "Esterilización: apagar el reactor del autoclave y vaciar la sala de control; el mercader está de paso.",
    mod: null,
    rooms: [R("in", "llegada", "depot", "box"), R("c1", "combate", "crates", "T", mix(["cyberpistol", 5], ["drone", 3], ["roller", 2])),
      R("c2", "combate", "pillars", "box", mix(["cyberpistol", 4], ["cybergrenadier", 2], ["spider", 2])),
      R("c3", "objetivo", "ring", "ring", mix(["cybershotgun", 1], ["turret", 2], ["cyberpistol", 4])),
      R("c4", "objetivo", "pit", "foso", mix(["cyberpistol", 5], ["hound", 3], ["cybergrenadier", 1])), R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c1", "c3"), D("c2", "c4"), D("c3", "c4"), D("c4", "out", { afterObjective: 1 })],
    chests: [{ room: "c2", rarity: "poco" }],
    objectives: [{ type: "reactor", room: "c3" }, { type: "clear", room: "c4" }, { type: "extract", room: "out" }],
    events: [{ kind: "merchant", room: "c2" }] },
  { n: 6, idea: "Cadena de frío (rápido): recuperar el cultivo del fondo tras la llave gris; la cámara fría tiene botín.",
    mod: "fast",
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "combate", "pillars", "L", mix(["cyberpistol", 6], ["hound", 3], ["drone", 3])),
      R("st", "cofre", "depot", "box", [], { loot: [{ kind: "arma", rarity: "rara" }, { kind: "municion" }] }),
      R("c2", "combate", "ring", "T", mix(["cyberpistol", 5], ["turret", 2], ["caster", 2]), { key: "gris" }),
      R("c3", "objetivo", "pit", "foso", mix(["cybershotgun", 1], ["cybersapper", 1], ["cyberrifle", 2], ["spider", 2], ["webspider", 1])), R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c2", "st"), D("c2", "c3", { key: "gris" }), D("c3", "out", { afterObjective: 0 })],
    chests: [{ room: "st", rarity: "rara" }],
    objectives: [{ type: "retrieve", room: "c3" }, { type: "extract", room: "out" }],
    events: [] },
  { n: 7, idea: "Torre de cultivo (resistente): la llave blanca abre el armario del piso bajo; energía en orden y rescate arriba.",
    mod: "tough",
    rooms: [R("in", "llegada", "crates", "box"), R("p1", "combate", "pillars", "balcony", mix(["cyberpistol", 6], ["drone", 3], ["spider", 3]), { key: "blanca" }),
      R("p2", "objetivo", "ring", "pasarela", mix(["cyberpistol", 5], ["cybergrenadier", 2], ["bomber", 2])),
      R("p3", "objetivo", "pit", "oct", mix(["cyberpistol", 5], ["sniper", 2], ["cybershotgun", 1])),
      R("cf", "cofre", "depot", "box", [], { loot: [{ kind: "modulo", rarity: "rara" }] }), R("out", "salida", "crates", "box")],
    doors: [D("in", "p1"), D("p1", "p2"), D("p1", "cf", { key: "blanca" }), D("p2", "p3", { afterObjective: 0 }), D("p3", "out", { afterObjective: 1 })],
    chests: [{ room: "cf", rarity: "rara" }],
    objectives: [{ type: "power", count: 4, order: [3, 1, 4, 2], room: "p2" }, { type: "rescue", hold: 25, room: "p3" }, { type: "extract", room: "out" }],
    events: [{ kind: "stash", room: "p1" }] },
  { n: 8, idea: "Zona de cuarentena (enjambre): escoltar la muestra por el hub; la llave cobre abre el ala de limpieza.",
    mod: "swarm",
    rooms: [R("in", "llegada", "crates", "box"), R("hub", "objetivo", "ring", "cross", mix(["swarmling", 8], ["cyberpistol", 6], ["cyberpistol", 4])),
      R("a1", "combate", "crates", "box", mix(["cyberpistol", 6], ["drone", 3], ["cybergrenadier", 2]), { key: "cobre" }),
      R("a2", "objetivo", "pit", "L", mix(["cyberpistol", 5], ["hound", 3], ["turret", 2])),
      R("a3", "combate", "depot", "T", mix(["cyberpistol", 5], ["spider", 3], ["caster", 1])), R("out", "salida", "pillars", "box")],
    doors: [D("in", "hub"), D("hub", "a1"), D("hub", "a2", { key: "cobre" }), D("hub", "a3"), D("a2", "out", { afterObjective: 1 })],
    chests: [{ room: "a1", rarity: "rara" }],
    objectives: [{ type: "escort", count: 80, hp: 450, room: "hub" }, { type: "clear", room: "a2" }, { type: "extract", room: "out" }],
    events: [{ kind: "ambush", room: "hub" }] },
  { n: 9, idea: "Pabellón de pruebas (letal): perseguir al sujeto de prueba y tres disparos de precisión; la llave violeta abre la sala secreta.",
    mod: "lethal",
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "objetivo", "pillars", "nave", mix(["cybergrenadier", 2], ["cyberpistol", 6], ["drone", 3])),
      R("c2", "combate", "crates", "L", mix(["cyberpistol", 5], ["hound", 4], ["caster", 1]), { key: "violeta" }),
      R("c3", "objetivo", "ring", "U", mix(["sniper", 2], ["cyberpistol", 5], ["turret", 1], ["cybersuppress", 1])),
      R("sec", "secreta", "depot", "box", [], { loot: [{ kind: "registro" }, { kind: "arma", rarity: "rara" }] }), R("out", "salida", "crates", "box")],
    doors: [D("in", "c1"), D("c1", "c2"), D("c2", "c3"), D("c2", "sec", { key: "violeta" }), D("c3", "out", { afterObjective: 1 })],
    chests: [{ room: "sec", rarity: "rara" }],
    objectives: [{ type: "chase", hold: 40, room: "c1" }, { type: "precision", count: 3, hold: 6, room: "c3" }, { type: "extract", room: "out" }],
    events: [{ kind: "blackout", room: "c2" }] },
  { n: 10, idea: "Jefe: volar tres nódulos de la masa y enfrentarse al carrion en su cámara.",
    mod: null,
    rooms: [R("in", "llegada", "crates", "box"), R("c1", "combate", "pillars", "L", mix(["cyberpistol", 5], ["spider", 3], ["bomber", 2])),
      R("c2", "objetivo", "crates", "T", mix(["cybershotgun", 2], ["repairer", 2], ["cybergrenadier", 2], ["cyberelite", 1])), R("boss", "jefe", "pit", "ring", ["carrion"])],
    doors: [D("in", "c1"), D("c1", "c2"), D("c2", "boss", { afterObjective: 0 })],
    chests: [{ room: "c1", rarity: "rara" }],
    objectives: [{ type: "destroy", count: 3, hp: 900, room: "c2" }, { type: "boss", boss: "carrion", room: "boss" }],
    events: [] },
];

const build = (e: number, list: typeof E1): HandLevel[] => list.map((l) => ({
  ...l, id: levelId(e, l.n), e, name: { es: `Nivel ${e}-${l.n}`, en: `Level ${e}-${l.n}` }, kind: levelKindAt(e, l.n), difficulty: STAGES[e - 1].difficulty,
  // La gente del lugar (facciones.ts): parte de los soldados rasos se cambia, siempre igual en cada nivel. El primero, tal cual.
  rooms: e === 1 && l.n === 1 ? l.rooms : l.rooms.map((r, k) => (r.enemies.length && r.role !== "jefe" ? { ...r, enemies: conFaccion(r.enemies, STAGES[e - 1].theme, rng(STAGES[e - 1].origen * 1009 + l.n * 97 + k * 13)) } : r)),
}));

/** Los 30 niveles pensados uno a uno (centro de datos, fundición y laboratorio), en orden. */
export const HAND_LEVELS: readonly HandLevel[] = [...build(1, E1), ...build(2, E2), ...build(5, E3)];
/** Nivel a mano de (etapa, nivel), o null si esa posición se sigue generando por semilla. */
export const handLevel = (e: number, n: number): HandLevel | null => HAND_LEVELS.find((l) => l.e === e && l.n === n) ?? null;

/** Créditos del nivel (mismo criterio que generateLevel: base de la etapa + paso por nivel; el jefe, su recompensa). */
function rewardOf(e: number, n: number): CampaignLevel["reward"] {
  const st = STAGES[e - 1];
  if (n === LEVELS_PER_STAGE) return { credits: st.bossReward.credits, rarity: st.bossReward.rarity, firstBonus: st.reward.firstBonus };
  return { credits: st.reward.credits + st.reward.creditsStep * (n - 1), rarity: st.reward.rarity, firstBonus: st.reward.firstBonus };
}

/** Salas de combate en orden de recorrido (las que cuenta CampaignLevel.rooms, numeradas 1..N). */
export function combatRooms(h: HandLevel): string[] {
  const order: string[] = [];
  for (const o of h.objectives) if (o.type !== "extract" && !order.includes(o.room)) order.push(o.room);
  for (const r of h.rooms) if (COMBAT_ROLES.includes(r.role) && !order.includes(r.id)) order.push(r.id);
  return order;
}

/** Copia explícita de una pieza de HandLoot al formato del CampaignLevel (solo kind, amount y rarity). */
const lootPiece = (l: HandLoot): LootPiece => ({ kind: l.kind, ...(l.amount !== undefined ? { amount: l.amount } : {}), ...(l.rarity !== undefined ? { rarity: l.rarity } : {}) });

/** El nivel a mano como `CampaignLevel` del juego (pasa validateLevels; la semilla del intento no lo cambia). */
export function toCampaignLevel(h: HandLevel): CampaignLevel {
  const rooms = combatRooms(h);
  // Cofres autorados: solo los que caen en una sala de combate (las demás salas del HandLevel —cf/st/sec/b3— no
  // existen en el mapa generado de campaña). Se lleva sala y rareza; `key` NO se transporta (no hay sistema de llaves
  // en el runtime y el cofre se coloca desbloqueado: con llave quedaría cerrado para siempre).
  const chests = h.chests.flatMap((c) => { const i = rooms.indexOf(c.room); return i >= 0 ? [{ room: i + 1, rarity: c.rarity }] : []; });
  const chestAt = chests[0]?.room ?? 0;
  // Botín escrito: solo el de las salas de combate, en el orden de la sala (1..rooms). (Hoy las 13 salas con loot son
  // cf/st/v/b3/sec, que no existen como sala de combate: 0 piezas viajan por aquí; las `sec` van al cofre secreto.)
  const loot = rooms.flatMap((id, i) => (h.rooms.find((r) => r.id === id)?.loot ?? []).map((l) => ({ room: i + 1, ...lootPiece(l) })));
  // Sala secreta (`sec`): su cofre y su botín autorados viajan al cofre de la secreta (misma rareza y mismas piezas;
  // la llave no viaja). Si no hay sala secreta o no escribió nada, no hay campo y el cofre sigue siendo el genérico.
  const sec = h.rooms.find((r) => r.role === "secreta"), secChest = sec ? h.chests.find((c) => c.room === sec.id) : undefined;
  const secretChest: AuthoredSecretChest | undefined = sec && (secChest || sec.loot?.length)
    ? { ...(secChest ? { rarity: secChest.rarity } : {}), ...(sec.loot?.length ? { loot: sec.loot.map(lootPiece) } : {}) }
    : undefined;
  return {
    id: h.id, theme: STAGES[h.e - 1].theme, rooms: rooms.length, difficulty: h.difficulty, mod: h.mod,
    objectives: h.objectives.map(({ room: _room, ...o }) => o as Objective),
    reward: rewardOf(h.e, h.n), kind: h.kind,
    objectiveRooms: h.objectives.filter((o) => o.type !== "extract").map((o) => rooms.indexOf(o.room) + 1),
    ...(chestAt ? { chestRoom: chestAt } : {}),
    ...(chests.length ? { chests } : {}),
    ...(loot.length ? { loot } : {}),
    ...(secretChest ? { secretChest } : {}),
    enemies: rooms.map((id) => { const r = h.rooms.find((x) => x.id === id)!; return r.role === "jefe" ? null : r.enemies; }),
    events: h.events.map((ev) => ({ kind: ev.kind, room: rooms.indexOf(ev.room) + 1 })),
    record: STAGES[h.e - 1].id, ...(h.rooms.some((r) => r.role === "secreta") ? { secret: true } : {}),
  };
}

/**
 * Nivel de campaña para jugar: el hecho a mano si existe (etapas 1, 2 y 5), si no el generado por semilla. Punto único
 * para quien monta la partida.
 */
export const campaignLevel = (e: number, n: number, seed: number): CampaignLevel => {
  const h = handLevel(e, n);
  return h ? toCampaignLevel(h) : generateLevel(e, n, seed);
};

// ---------- comprobación de completabilidad ----------
export interface HandSolve {
  completable: boolean;
  /** Objetivos cumplidos (en orden). */ done: number;
  /** Salas a las que nunca se llega. */ unreachable: string[];
  /** Orden en que se recogen las llaves. */ keys: string[];
  /** Cofres que se pueden abrir. */ chests: number;
  errors: string[];
}

/**
 * Juega el nivel en abstracto: desde la llegada, cruza las puertas abiertas (sin llave, con llave ya recogida o tras
 * su objetivo), recoge las llaves de las salas alcanzadas y cumple los objetivos EN ORDEN cuando se llega a su sala.
 */
export function solveHandLevel(h: HandLevel): HandSolve {
  const errors: string[] = [];
  const ids = new Set(h.rooms.map((r) => r.id));
  if (ids.size !== h.rooms.length) errors.push("ids de sala repetidos");
  const start = h.rooms.filter((r) => r.role === "llegada");
  if (start.length !== 1) errors.push("debe haber exactamente una llegada");
  for (const d of h.doors) if (!ids.has(d.a) || !ids.has(d.b)) errors.push(`puerta ${d.a}-${d.b} a una sala inexistente`);
  for (const o of h.objectives) if (!ids.has(o.room)) errors.push(`objetivo ${o.type} en sala inexistente ${o.room}`);
  // Llaves: cada una en una sola sala y usada por alguna puerta o cofre
  const keyRooms = new Map<string, string[]>();
  for (const r of h.rooms) if (r.key) keyRooms.set(r.key, [...(keyRooms.get(r.key) ?? []), r.id]);
  for (const [k, rs] of keyRooms) {
    if (rs.length > 1) errors.push(`llave ${k} en varias salas`);
    if (!h.doors.some((d) => d.key === k) && !h.chests.some((c) => c.key === k)) errors.push(`llave ${k} que no abre nada`);
  }
  for (const d of h.doors) if (d.key && !keyRooms.has(d.key)) errors.push(`puerta ${d.a}-${d.b} pide la llave ${d.key}, que no existe`);
  for (const c of h.chests) if (c.key && !keyRooms.has(c.key)) errors.push(`cofre en ${c.room} pide la llave ${c.key}, que no existe`);
  for (const d of h.doors) if (d.afterObjective !== undefined && !(d.afterObjective >= 0 && d.afterObjective < h.objectives.length)) errors.push(`puerta ${d.a}-${d.b} tras un objetivo inexistente`);
  if (errors.length) return { completable: false, done: 0, unreachable: [], keys: [], chests: 0, errors };

  const keys: string[] = []; let done = 0;
  const reach = () => {
    const seen = new Set([start[0].id]), q = [start[0].id];
    while (q.length) {
      const cur = q.shift()!;
      for (const d of h.doors) {
        const other = d.a === cur ? d.b : d.b === cur ? d.a : null;
        if (!other || seen.has(other)) continue;
        if (d.key && !keys.includes(d.key)) continue;
        if (d.afterObjective !== undefined && d.afterObjective >= done) continue;
        seen.add(other); q.push(other);
      }
    }
    return seen;
  };
  for (let guard = 0; guard < 200; guard++) {
    const seen = reach(); let moved = false;
    for (const r of h.rooms) if (r.key && seen.has(r.id) && !keys.includes(r.key)) { keys.push(r.key); moved = true; }
    if (done < h.objectives.length && seen.has(h.objectives[done].room)) { done++; moved = true; }
    if (!moved) break;
  }
  const seen = reach();
  const unreachable = h.rooms.filter((r) => !seen.has(r.id)).map((r) => r.id);
  const chests = h.chests.filter((c) => seen.has(c.room) && (!c.key || keys.includes(c.key))).length;
  return { completable: done === h.objectives.length, done, unreachable, keys, chests, errors };
}

/** Firma del trazado (forma del grafo, papeles, cerraduras), para comprobar que no se repite dentro de una etapa. */
export function layoutSignature(h: HandLevel): string {
  const start = h.rooms.find((r) => r.role === "llegada")!.id;
  const order = [start], q = [start];
  while (q.length) {
    const cur = q.shift()!;
    const next = h.doors.filter((d) => d.a === cur || d.b === cur).map((d) => (d.a === cur ? d.b : d.a)).filter((x) => !order.includes(x)).sort();
    for (const n of next) { order.push(n); q.push(n); }
  }
  const idx = (id: string) => order.indexOf(id);
  const role = (id: string) => h.rooms.find((r) => r.id === id)!.role;
  const edges = h.doors.map((d) => { const [x, y] = [idx(d.a), idx(d.b)].sort((a, b) => a - b); return `${x}${role(order[x])[0]}-${y}${role(order[y])[0]}${d.key ? "k" : ""}${d.afterObjective !== undefined ? "o" : ""}`; }).sort();
  return `${h.rooms.length}|${edges.join(",")}`;
}
