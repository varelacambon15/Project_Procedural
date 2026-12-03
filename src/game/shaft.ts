// Modo SHAFT// (encargo 81c, diseño aprobado en docs/DISENO_81_ASCENSOR.md): lógica pura del ascensor. Mazo de
// eventos con pesos y semilla, máquina de estados de cada planta, dificultad y recompensas. Sin DOM ni three: la
// escena (cabina, plantas, enemigos) la monta quien la use y solo le pasa señales (objetivo cumplido, jugador fuera…).

export type ShaftEventKind = "combat" | "loot" | "hazard" | "odd" | "choice" | "boss";
export type ShaftEventId =
  | "landingSquad" | "cabinBreach" | "longHall" | "swarm" | "sentryWake"
  | "lostArmory" | "burningCache" | "supplyPod"
  | "gasLeak" | "laserGrid" | "blackout"
  | "simEcho" | "mirrorHall"
  | "twoDoors" | "proxyDeal" | "flashContract"
  | "warden";

export interface ShaftEventDef {
  id: ShaftEventId; kind: ShaftEventKind;
  /** Peso en el mazo (0 = no entra: el jefe va por planta fija). */ weight: number;
  /** Planta desde la que puede salir. */ from: number;
  /** Duración máxima del evento antes del aviso de cierre (s). */ time: number;
}

/** Mazo aprobado (17 eventos: «caída libre» quedó fuera el 03/12). */
export const SHAFT_EVENTS: ShaftEventDef[] = [
  { id: "landingSquad", kind: "combat", weight: 10, from: 1, time: 60 },
  { id: "cabinBreach", kind: "combat", weight: 8, from: 2, time: 60 },
  { id: "longHall", kind: "combat", weight: 6, from: 3, time: 60 },
  { id: "swarm", kind: "combat", weight: 6, from: 4, time: 50 },
  { id: "sentryWake", kind: "combat", weight: 5, from: 5, time: 60 },
  { id: "lostArmory", kind: "loot", weight: 7, from: 1, time: 25 },
  { id: "burningCache", kind: "loot", weight: 5, from: 3, time: 30 },
  { id: "supplyPod", kind: "loot", weight: 6, from: 1, time: 20 },
  { id: "gasLeak", kind: "hazard", weight: 4, from: 4, time: 35 },
  { id: "laserGrid", kind: "hazard", weight: 4, from: 5, time: 40 },
  { id: "blackout", kind: "hazard", weight: 4, from: 6, time: 45 },
  { id: "simEcho", kind: "odd", weight: 3, from: 2, time: 30 },
  { id: "mirrorHall", kind: "odd", weight: 2, from: 7, time: 40 },
  { id: "twoDoors", kind: "choice", weight: 5, from: 3, time: 50 },
  { id: "proxyDeal", kind: "choice", weight: 3, from: 4, time: 25 },
  { id: "flashContract", kind: "choice", weight: 4, from: 5, time: 40 },
  { id: "warden", kind: "boss", weight: 0, from: 10, time: 180 },
];
export const shaftEvent = (id: ShaftEventId) => SHAFT_EVENTS.find((e) => e.id === id)!;

/** Ajustes en un solo sitio. */
export const SHAFT = {
  travel: [6, 10] as [number, number], // viaje entre plantas (s)
  closeWarn: 5, // aviso antes de cerrar (s)
  lockedOut: 20, // fuera de la cabina al cerrar en una de botín: oleada y la puerta se reabre a los 20 s
  noRepeat: 3, // un evento no se repite en 3 plantas seguidas
  exitEvery: 5, // botón de vuelta al hall
  bossEvery: 10,
  rewardGrowth: 1.08, baseCredits: 40, baseXp: 60,
  levelEvery: 4, waveEvery: 3, baseWave: 4, modifiersFrom: 15,
};

/** Generador con semilla (mulberry32): la misma semilla da las mismas plantas. */
export function shaftRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const isBossFloor = (floor: number) => floor > 0 && floor % SHAFT.bossEvery === 0;
export const canExit = (floor: number) => floor > 0 && floor % SHAFT.exitEvery === 0;

/** Evento de una planta: el jefe en las plantas 10, 20…; si no, sorteo por peso entre los permitidos y no recientes. */
export function drawShaftEvent(rng: () => number, floor: number, recent: ShaftEventId[]): ShaftEventId {
  if (isBossFloor(floor)) return "warden";
  const last = recent.slice(-SHAFT.noRepeat);
  let pool = SHAFT_EVENTS.filter((e) => e.weight > 0 && e.from <= floor && !last.includes(e.id));
  if (!pool.length) pool = SHAFT_EVENTS.filter((e) => e.weight > 0 && e.from <= floor);
  const total = pool.reduce((s, e) => s + e.weight, 0);
  let r = rng() * total;
  for (const e of pool) { r -= e.weight; if (r < 0) return e.id; }
  return pool[pool.length - 1].id;
}

/** Dificultad de una planta. */
export function shaftDifficulty(floor: number, playerLevel: number) {
  return {
    enemyLevel: playerLevel + Math.floor(floor / SHAFT.levelEvery),
    wave: SHAFT.baseWave + Math.floor(floor / SHAFT.waveEvery),
    modifiers: floor >= SHAFT.modifiersFrom,
  };
}

/** Recompensa por superar una planta (crece ×1,08 por planta). */
export function floorReward(floor: number) {
  const k = Math.pow(SHAFT.rewardGrowth, Math.max(0, floor - 1));
  return { credits: Math.round(SHAFT.baseCredits * k), xp: Math.round(SHAFT.baseXp * k) };
}

/** Rareza mínima del cofre de salida (plantas 5, 10, 15…). */
export function exitChestRarity(floor: number): "rara" | "epica" | "legendaria" {
  return floor >= 20 ? "legendaria" : floor >= 10 ? "epica" : "rara";
}

export type ShaftPhase = "travel" | "open" | "closing" | "lockedOut";
export interface ShaftState {
  seed: number; floor: number; phase: ShaftPhase; t: number;
  event: ShaftEventId | null; recent: ShaftEventId[];
  /** Créditos y XP ganados en la partida (se pierden al morir: Zona de tensión). */ credits: number; xp: number;
  /** Planta más honda alcanzada en esta partida. */ best: number;
  rngState: number;
}

export function newShaft(seed: number): ShaftState {
  return { seed, floor: 0, phase: "travel", t: travelTime(seed, 1), event: null, recent: [], credits: 0, xp: 0, best: 0, rngState: seed >>> 0 };
}
function travelTime(seed: number, floor: number) {
  const r = shaftRng(seed * 31 + floor)();
  return SHAFT.travel[0] + (SHAFT.travel[1] - SHAFT.travel[0]) * r;
}

/** Señales que da la escena cada fotograma. */
export interface ShaftSignals { done?: boolean; playerInside: boolean }
/** Lo que la escena tiene que hacer tras el paso (abrir o cerrar puertas, montar el evento, pagar…). */
export type ShaftCue = { kind: "arrive"; floor: number; event: ShaftEventId } | { kind: "warnClose" } | { kind: "close"; reward: { credits: number; xp: number } } | { kind: "lockedOut" } | { kind: "reopen" };

/** Avanza la máquina: viaje → puertas abiertas (evento) → aviso de cierre → cierre (y viaje). Devuelve los avisos. */
export function stepShaft(s: ShaftState, dt: number, sig: ShaftSignals): ShaftCue[] {
  const cues: ShaftCue[] = [];
  s.t -= dt;
  if (s.phase === "travel") {
    if (s.t > 0) return cues;
    s.floor++;
    const rng = shaftRng(s.seed * 7919 + s.floor * 104729);
    const ev = drawShaftEvent(rng, s.floor, s.recent);
    s.event = ev; s.recent = [...s.recent, ev].slice(-SHAFT.noRepeat);
    s.phase = "open"; s.t = shaftEvent(ev).time; s.best = Math.max(s.best, s.floor);
    cues.push({ kind: "arrive", floor: s.floor, event: ev });
  } else if (s.phase === "open") {
    if (sig.done || s.t <= 0) { s.phase = "closing"; s.t = SHAFT.closeWarn; cues.push({ kind: "warnClose" }); }
  } else if (s.phase === "closing") {
    if (s.t > 0) return cues;
    const ev = s.event ? shaftEvent(s.event) : null;
    if (!sig.playerInside && ev?.kind === "loot") { s.phase = "lockedOut"; s.t = SHAFT.lockedOut; cues.push({ kind: "lockedOut" }); return cues; }
    const reward = floorReward(s.floor); s.credits += reward.credits; s.xp += reward.xp;
    s.phase = "travel"; s.t = travelTime(s.seed, s.floor + 1); s.event = null;
    cues.push({ kind: "close", reward });
  } else if (s.phase === "lockedOut") {
    if (s.t <= 0) { s.phase = "open"; s.t = SHAFT.closeWarn * 2; cues.push({ kind: "reopen" }); }
  }
  return cues;
}

/** Salir por el botón (solo en plantas de salida y con la cabina parada): lo ganado más el cofre. */
export function exitShaft(s: ShaftState): { credits: number; xp: number; chest: ReturnType<typeof exitChestRarity> } | null {
  if (!canExit(s.floor) || s.phase === "travel") return null;
  return { credits: s.credits, xp: s.xp, chest: exitChestRarity(s.floor) };
}

/** Morir: Zona de tensión, se pierde lo ganado en la partida (el récord se queda). */
export function dieInShaft(s: ShaftState): { lostCredits: number; best: number } {
  const lost = s.credits; s.credits = 0; s.xp = 0;
  return { lostCredits: lost, best: s.best };
}
