// Registro de logros (tarea 20): metas permanentes con tres grados (bronce, plata, oro), contador y premio en créditos.
// Los contratos (contracts.ts) y los retos (challenges.ts) caducan; esto no. Lógica pura, sin DOM ni three.
//  - Los contadores (`Counter`) suman con lo que pasa en la partida; lo demás se lee de lo que la partida ya guarda
//    (`Snapshot`: récords, nivel, campaña…), así que las partidas antiguas conservan lo ya conseguido.
//  - Un grado alcanzado no se pierde aunque el dato baje (vender una legendaria, por ejemplo).
export type Counter = "kills" | "heads" | "far" | "fists" | "blast" | "bosses" | "cleanWaves" | "hunts" | "hackDepth" | "credits" | `w.${string}`;
export interface Snapshot { level: number; survival: number; defense: number; shaft: number; raids: number; campaign: number; legends: number; supers: number; furniture: number }
export type AchCat = "combat" | "modes" | "career";
export const CATS: readonly AchCat[] = ["combat", "modes", "career"];
export interface Ach { id: string; cat: AchCat; goals: readonly [number, number, number]; from: Counter | keyof Snapshot | "arsenal" }

/** Distancia (m) de una baja lejana y bajas con un tipo de arma para darlo por dominado. */
export const FAR = 50, MASTERY = 50;
export const WEAPONS = ["pistol", "revolver", "smg", "rifle", "shotgun", "sniper", "lmg"] as const;
export const ACHS: readonly Ach[] = [
  { id: "kills", cat: "combat", goals: [100, 1000, 5000], from: "kills" },
  { id: "heads", cat: "combat", goals: [50, 500, 2000], from: "heads" },
  { id: "far", cat: "combat", goals: [10, 75, 300], from: "far" },
  { id: "fists", cat: "combat", goals: [5, 50, 200], from: "fists" },
  { id: "blast", cat: "combat", goals: [25, 200, 800], from: "blast" },
  { id: "bosses", cat: "combat", goals: [1, 10, 40], from: "bosses" },
  { id: "arsenal", cat: "combat", goals: [2, 4, 7], from: "arsenal" },
  { id: "raids", cat: "modes", goals: [1, 10, 40], from: "raids" },
  { id: "survival", cat: "modes", goals: [5, 12, 20], from: "survival" },
  { id: "cleanWaves", cat: "modes", goals: [1, 10, 40], from: "cleanWaves" },
  { id: "defense", cat: "modes", goals: [4, 8, 15], from: "defense" },
  { id: "shaft", cat: "modes", goals: [5, 10, 20], from: "shaft" },
  { id: "hackDepth", cat: "modes", goals: [1, 3, 6], from: "hackDepth" },
  { id: "hunts", cat: "modes", goals: [1, 5, 20], from: "hunts" },
  { id: "campaign", cat: "career", goals: [3, 15, 30], from: "campaign" },
  { id: "level", cat: "career", goals: [10, 30, 60], from: "level" },
  { id: "legends", cat: "career", goals: [1, 3, 6], from: "legends" },
  { id: "supers", cat: "career", goals: [2, 6, 12], from: "supers" },
  { id: "furniture", cat: "career", goals: [3, 10, 20], from: "furniture" },
  { id: "credits", cat: "career", goals: [2000, 20000, 100000], from: "credits" },
];
export type Grade = 0 | 1 | 2 | 3;
/** Créditos por grado (bronce, plata, oro). */ export const PRIZE = [60, 180, 450] as const;
export const GRADES = ["bronze", "silver", "gold"] as const;
export const MEDALS = ACHS.length * 3;

export interface AchState { /** Contadores. */ n: Record<string, number>; /** Grado alcanzado. */ got: Record<string, Grade>; /** Grado cobrado. */ paid: Record<string, Grade> }
export const newAch = (): AchState => ({ n: {}, got: {}, paid: {} });

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const grade = (v: unknown): Grade => Math.max(0, Math.min(3, Math.floor(Number(v) || 0))) as Grade;
/** Valida lo guardado: descarta lo desconocido y nunca deja cobrado un grado que no se ha alcanzado. */
export function parseAch(raw: unknown): AchState {
  const s = newAch(); if (!isObj(raw)) return s;
  if (isObj(raw.n)) for (const [k, v] of Object.entries(raw.n)) if (typeof v === "number" && Number.isFinite(v) && v > 0 && /^[a-zA-Z.]{1,20}$/.test(k)) s.n[k] = Math.floor(v);
  for (const a of ACHS) {
    const g = grade(isObj(raw.got) ? raw.got[a.id] : 0), p = grade(isObj(raw.paid) ? raw.paid[a.id] : 0);
    if (g || p) { s.got[a.id] = Math.max(g, p) as Grade; if (p) s.paid[a.id] = p; }
  }
  return s;
}

export const add = (s: AchState, k: Counter, by = 1) => { if (by > 0) s.n[k] = (s.n[k] ?? 0) + by; };
export const best = (s: AchState, k: Counter, v: number) => { if (v > (s.n[k] ?? 0)) s.n[k] = v; };
/** Baja de un enemigo (los blancos de práctica no cuentan). `weapon` null = a puños; `blast` = granada, equipamiento o súper. */
export function addKill(s: AchState, k: { weapon: string | null; head: boolean; dist: number; boss: boolean; blast: boolean }) {
  add(s, "kills"); if (k.boss) add(s, "bosses");
  if (k.blast) { add(s, "blast"); return; }
  if (!k.weapon) { add(s, "fists"); return; }
  add(s, `w.${k.weapon}`); if (k.head) add(s, "heads"); if (k.dist >= FAR) add(s, "far");
}

export function value(s: AchState, a: Ach, snap: Snapshot): number {
  if (a.from === "arsenal") return WEAPONS.filter((w) => (s.n[`w.${w}`] ?? 0) >= MASTERY).length;
  return a.from in snap ? snap[a.from as keyof Snapshot] : s.n[a.from] ?? 0;
}
/** Sube los grados que toquen; devuelve los recién alcanzados (el mayor de cada logro). */
export function check(s: AchState, snap: Snapshot): { ach: Ach; grade: Grade }[] {
  const out: { ach: Ach; grade: Grade }[] = [];
  for (const a of ACHS) {
    const had = s.got[a.id] ?? 0; if (had >= 3) continue;
    const v = value(s, a, snap); let g: number = had; while (g < 3 && v >= a.goals[g as 0 | 1 | 2]) g++;
    if (g > had) { s.got[a.id] = g as Grade; out.push({ ach: a, grade: g as Grade }); }
  }
  return out;
}
const sum = (a: number, b: number) => a + b;
export const medals = (s: AchState) => Object.values(s.got).reduce<number>(sum, 0);
/** Créditos pendientes de cobrar y cuántas medallas son. */
export function pending(s: AchState): { n: number; credits: number } {
  let n = 0, credits = 0; for (const a of ACHS) for (let g: number = s.paid[a.id] ?? 0; g < (s.got[a.id] ?? 0); g++) { n++; credits += PRIZE[g as 0 | 1 | 2]; }
  return { n, credits };
}
export function claim(s: AchState): number { const { credits } = pending(s); for (const a of ACHS) if (s.got[a.id]) s.paid[a.id] = s.got[a.id]; return credits; }
/** Partida anterior a los logros: recupera las bajas que llevan contadas las armas que conservas. */
export function seedFromWeapons(s: AchState, list: { type: string; kills?: number }[]) { for (const w of list) { const k = Math.floor(w.kills ?? 0); add(s, "kills", k); add(s, `w.${w.type}` as Counter, k); } }
