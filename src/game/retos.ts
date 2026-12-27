// Lo que da motivos para volver a Asalto y a Raid: tres desafíos por partida, la partida del día, la de la semana (el mismo sitio para
// todos, con una regla) y los encargos diarios y semanales. Lógica pura, sin DOM; el estado se guarda con la partida.
import type { RarityId } from "../weapons/types";
import { CHALLENGE_BASE_REWARD, type Challenge, type ChallengeType } from "./campaign";
import { periodKeys } from "./contracts";
import type { WaveModifier } from "./wavemods";

export type Modo = "asalto" | "raid"; export type Plazo = "dia" | "semana";
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
function dado(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- Desafíos de una partida ----------
/** Uno de cada grupo, para que no salgan tres que pidan lo mismo: puntería, forma de matar y aguante. */
const GRUPOS: readonly (readonly ChallengeType[])[] = [["headshots", "accuracy", "time", "onearm"], ["melee", "close", "elites", "fullreload"], ["noheal", "nogear", "nodamage", "chest"]];
/** `gente`: enemigos que tiene el sitio; `par`: segundos en los que se termina con soltura. */
export function sorteaRetos(seed: number, dif: 0 | 1 | 2, gente: number, par: number): Challenge[] {
  const r = dado(seed ^ 0x51ab3c), meta = (t: ChallengeType): number => { switch (t) { case "headshots": return Math.max(4, Math.round(gente * (0.25 + dif * 0.05))); case "accuracy": return 50 + dif * 5; case "time": return Math.round((par * (1 - dif * 0.05)) / 10) * 10; case "melee": return 3 + dif; case "close": return Math.max(3, Math.round(gente * 0.18)); case "elites": return 1; case "fullreload": return 60 + dif * 5; case "nodamage": return 220 - dif * 30; default: return 0; } };
  return GRUPOS.map((g) => { const l = g.filter((t) => t !== "elites" || dif > 0), type = l[Math.floor(r() * l.length)]; return { type, goal: meta(type), reward: Math.round((CHALLENGE_BASE_REWARD[type] * (0.7 + dif * 0.25)) / 5) * 5 }; });
}

// ---------- La partida del día y la de la semana ----------
export interface Fija { modo: Modo; plazo: Plazo; clave: string; seed: number; mod: WaveModifier; premio: { credits: number; rarity: RarityId } }
const REGLAS: Record<Plazo, readonly WaveModifier[]> = { dia: ["fast", "tough", "noregen"], semana: ["lethal", "tough", "noregen", "fast"] };
export function fija(modo: Modo, plazo: Plazo, ahora: Date): Fija { const { day, week } = periodKeys(ahora), clave = plazo === "dia" ? day : week, h = hash(`${modo}:${plazo}:${clave}`), l = REGLAS[plazo]; return { modo, plazo, clave, seed: h & 0x7fffffff, mod: l[(h >>> 5) % l.length], premio: plazo === "dia" ? { credits: 250, rarity: "rara" } : { credits: 900, rarity: "epica" } }; }

// ---------- Encargos ----------
export type Pide = "bajas" | "cabeza" | "ganar" | "asalto" | "raid" | "retos" | "cerca" | "golpes" | "cofres";
export interface Encargo { id: string; plazo: Plazo; pide: Pide; meta: number; credits: number }
const TABLA: Record<Pide, { dia: [number, number]; semana: [number, number]; credits: [number, number] }> = {
  bajas: { dia: [40, 70], semana: [220, 340], credits: [90, 420] }, cabeza: { dia: [10, 18], semana: [60, 90], credits: [100, 440] }, ganar: { dia: [1, 2], semana: [5, 7], credits: [130, 560] }, asalto: { dia: [1, 1], semana: [3, 4], credits: [120, 480] }, raid: { dia: [1, 1], semana: [3, 4], credits: [120, 480] },
  retos: { dia: [2, 3], semana: [8, 12], credits: [120, 520] }, cerca: { dia: [8, 14], semana: [45, 70], credits: [100, 420] }, golpes: { dia: [3, 6], semana: [18, 28], credits: [100, 420] }, cofres: { dia: [1, 2], semana: [6, 9], credits: [90, 400] },
};
function saca(clave: string, plazo: Plazo, n: number, fuera: ReadonlySet<Pide>): Encargo[] {
  const r = dado(hash(`encargos:${plazo}:${clave}`)), l = (Object.keys(TABLA) as Pide[]).filter((p) => !fuera.has(p)), out: Encargo[] = [];
  while (out.length < n && l.length) { const pide = l.splice(Math.floor(r() * l.length), 1)[0]; if (["ganar", "asalto", "raid"].includes(pide) && out.some((e) => ["ganar", "asalto", "raid"].includes(e.pide))) continue; const [lo, hi] = TABLA[pide][plazo], u = r(), c = TABLA[pide].credits[plazo === "dia" ? 0 : 1]; out.push({ id: `${plazo}:${clave}:${pide}`, plazo, pide, meta: lo + Math.floor(u * (hi - lo + 1)), credits: Math.round((c * (0.9 + 0.3 * u)) / 5) * 5 }); } return out;
}
/** Dos de la semana y tres del día, sin pedir lo mismo a la vez. */
export function encargos(ahora: Date): Encargo[] { const { day, week } = periodKeys(ahora), s = saca(week, "semana", 2, new Set()); return [...saca(day, "dia", 3, new Set(s.map((e) => e.pide))), ...s]; }

// ---------- Estado ----------
export interface EstadoRetos { day: string; week: string; /** Lo que llevas de cada encargo. */ prog: Record<string, number>; /** Encargos y partidas fijas ya pagados. */ hechos: string[]; /** Mejor tiempo (s) por clave: la fija en curso y cada tipo de partida. */ tiempos: Record<string, number>; /** Desafíos superados en total. */ total: number }
export const claveFija = (f: Pick<Fija, "modo" | "plazo" | "clave">) => `${f.modo}:${f.plazo}:${f.clave}`;
/** Al día: lo caducado se borra y los récords se quedan. Vale para lo que venga de un guardado. */
export function refrescaRetos(s: unknown, ahora: Date): EstadoRetos {
  const { day, week } = periodKeys(ahora), o = (s && typeof s === "object" ? s : {}) as Partial<EstadoRetos>, vale = (id: string) => (!/:(dia|semana):|^(dia|semana):/.test(id) ? true : id.includes(`dia:${day}`) || id.includes(`semana:${week}`)), nums = (v: unknown) => Object.fromEntries(Object.entries(v && typeof v === "object" ? v : {}).filter(([k, n]) => typeof n === "number" && Number.isFinite(n) && n >= 0 && vale(k)).slice(0, 60)) as Record<string, number>;
  return { day, week, prog: nums(o.prog), hechos: Array.isArray(o.hechos) ? o.hechos.filter((h): h is string => typeof h === "string" && vale(h)).slice(0, 40) : [], tiempos: nums(o.tiempos), total: Math.max(0, Math.floor(Number(o.total) || 0)) };
}
/** Lo que ha pasado en una partida de Asalto o de Raid. */
export interface Parte { modo: Modo; gana: boolean; s: number; bajas: number; cabeza: number; cerca: number; golpes: number; cofres: number; retos: number }
const suma = (p: Parte, q: Pide): number => (q === "ganar" ? (p.gana ? 1 : 0) : q === "asalto" || q === "raid" ? (p.gana && p.modo === q ? 1 : 0) : q === "retos" ? (p.gana ? p.retos : 0) : p[q]);
/** Apunta una partida y devuelve los encargos que se acaban de cumplir (cada uno paga una vez). */
export function apunta(s: EstadoRetos, p: Parte, ahora: Date): Encargo[] {
  const hechos: Encargo[] = []; for (const e of encargos(ahora)) { if (s.hechos.includes(e.id)) continue; s.prog[e.id] = Math.min(e.meta, (s.prog[e.id] ?? 0) + Math.max(0, suma(p, e.pide))); if (s.prog[e.id] >= e.meta) { s.hechos.push(e.id); hechos.push(e); } }
  if (p.gana) s.total += p.retos; return hechos;
}
/** Mejor tiempo de una clase de partida: devuelve si es récord (el primero también lo es). */
export function tiempo(s: EstadoRetos, clave: string, seg: number): boolean { const a = s.tiempos[clave]; if (a !== undefined && a <= seg) return false; s.tiempos[clave] = Math.round(seg); return true; }
/** Cierra una partida fija ganada: el premio solo se cobra la primera vez. */
export function acabaFija(s: EstadoRetos, f: Fija, seg: number): { record: boolean; premio: Fija["premio"] | null } { const k = claveFija(f), nueva = !s.hechos.includes(k); if (nueva) s.hechos.push(k); return { record: tiempo(s, k, seg), premio: nueva ? f.premio : null }; }
/** Cuánto queda del plazo, en horas (redondeado hacia arriba). */
export function quedan(plazo: Plazo, ahora: Date): number { const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()); d.setDate(d.getDate() + (plazo === "dia" ? 1 : 7 - ((d.getDay() + 6) % 7))); return Math.max(1, Math.ceil((d.getTime() - ahora.getTime()) / 3600000)); }
export const minutos = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// ---------- Edificios de Raid: se abren de uno en uno ----------
/** El orden en que se abren: ganar en uno abre el siguiente. */
export const ORDEN_EDIFICIOS = ["oficinas", "nave", "clinica", "garaje", "comisaria", "laboratorio", "datos", "torre"] as const;
export type EdificioRaid = (typeof ORDEN_EDIFICIOS)[number];
/** Abiertos según lo ganado (los récords guardan una marca por edificio). Uno ganado en la partida del día también cuenta. */
export function edificiosAbiertos(tiempos: Readonly<Record<string, number>>): EdificioRaid[] {
  const gano = (i: number) => i >= 0 && tiempos[`raid:${ORDEN_EDIFICIOS[i]}`] !== undefined; return ORDEN_EDIFICIOS.filter((_, i) => i === 0 || gano(i) || gano(i - 1));
}

// ---------- Escenarios de Asalto: también de uno en uno; los últimos son más largos ----------
export const ORDEN_ASALTO = ["puerto", "depuradora", "hospital", "datos", "cuartel", "laboratorio", "central", "sede"] as const;
export type EscenarioAsalto = (typeof ORDEN_ASALTO)[number];
/** Abiertos según lo ganado, como los edificios de Raid. */
export function asaltosAbiertos(tiempos: Readonly<Record<string, number>>): EscenarioAsalto[] {
  const gano = (i: number) => i >= 0 && tiempos[`asalto:${ORDEN_ASALTO[i]}`] !== undefined; return ORDEN_ASALTO.filter((_, i) => i === 0 || gano(i) || gano(i - 1));
}
/** La longitud no se elige: la marca el escenario (dos cortos, tres medios y tres largos). */
export function largoAsalto(s: EscenarioAsalto): "corto" | "medio" | "largo" { const i = ORDEN_ASALTO.indexOf(s); return i < 2 ? "corto" : i < 5 ? "medio" : "largo"; }
