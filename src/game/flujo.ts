// Encadenar acciones: qué corta la carrera y cuándo se reanuda, salida de la carrera según el peso del arma, pulsaciones
// tempranas y en qué momento de la recarga la munición ya está dentro. Solo lógica (tests/flujo.test.ts).
import type { Key, MagKey } from "./vmpose";

/** Una pulsación hecha hasta estos segundos antes de poder actuar no se pierde: se hace en cuanto se puede. */
export const BUFFER = 0.18;
/** Margen (s) para saltar después de dejar el borde. */
export const COYOTE = 0.1;

/** De la carrera al primer disparo (s): lo que tarda el arma en volver al frente, por peso y con el manejo del arma. */
const OUT: Readonly<Record<string, number>> = { pistol: 0.1, smg: 0.115, revolver: 0.12, bullpup: 0.145, rifle: 0.15, shotgun: 0.155, sniper: 0.175, launcher: 0.18, flamethrower: 0.17, lmg: 0.185 };
export function sprintOutTime(type: string, manejo: number): number {
  return (OUT[type] ?? OUT.rifle) * (1.15 - Math.min(100, Math.max(0, manejo)) * 0.003); // (torpe +15 %, ágil −15 %)
}

/**
 * Fracción de la recarga en la que la munición ya está en el arma: a partir de ahí cortarla no la pierde. `null` si se
 * carga de una en una (eso lo cuenta `roundsIn`).
 */
export function seatedAt(phases: readonly [string, number][], mag?: readonly Key<MagKey>[] | null): number | null {
  if (mag?.length) { for (let i = mag.length - 1; i > 0; i--) if (mag[i].v.mode === "seat" && mag[i - 1].v.mode !== "seat") return mag[i].t; }
  if (phases.some(([id]) => id === "shell" || id === "round")) return null;
  let acc = 0, at: number | null = null;
  for (const [id, w] of phases) { acc += w; if (id === "in" || id === "load") at = acc; }
  return at;
}
/** Cartuchos o balas ya metidos en una recarga de uno en uno, en esa fracción de la recarga. */
export function roundsIn(phases: readonly [string, number][], p: number): number {
  let acc = 0, n = 0;
  for (const [id, w] of phases) { acc += w; if ((id === "shell" || id === "round") && p >= acc - w * 0.15) n++; }
  return n;
}

/** Tras disparar o apuntar, la carrera espera un instante: entre dos tiros sueltos no se echa a correr. */
export const RESUME = { fire: 0.28, aim: 0.1 };
export interface FlowIn {
  dt: number;
  /** Se quiere correr (botón mantenido o carrera fijada) y si se acaba de pulsar. */ sprint: boolean; tap: boolean; forward: boolean;
  fire: boolean; aim: boolean; melee: boolean; gesture: boolean; reloading: boolean;
  /** Munición ya dentro del arma: "mag" (el cargador entero), "some" (algún cartucho) o "" (nada). */ loaded: "mag" | "some" | "";
  /** La armadura permite recargar corriendo. */ runReload: boolean;
}
/**
 * Disparar, apuntar, golpear, lanzar o recargar cortan la carrera al instante; al soltar, si se sigue queriendo correr, se
 * reanuda sola. Con el cargador ya dentro, correr termina la recarga; antes, volver a pulsar correr deja correr recargando.
 */
export class SprintFlow {
  private wait = 0; private prev = false; private runOn = false;
  /** Segundos que lleva cortada por apuntar o disparar. */ held = 0;
  step(i: FlowIn): { sprint: boolean; finish: boolean } {
    const tap = i.tap || (i.sprint && !this.prev); this.prev = i.sprint;
    this.wait = Math.max(0, this.wait - i.dt);
    if (i.fire) this.wait = Math.max(this.wait, RESUME.fire); if (i.aim) this.wait = Math.max(this.wait, RESUME.aim);
    this.held = i.fire || i.aim ? this.held + i.dt : 0;
    if (!i.reloading) this.runOn = false; else if (tap) this.runOn = true;
    const free = !i.fire && !i.aim && !i.melee && !i.gesture && this.wait <= 0;
    const finish = i.reloading && free && i.sprint && i.forward && (i.loaded === "mag" || (i.loaded === "some" && tap));
    return { sprint: i.sprint && free && (!i.reloading || finish || this.runOn || i.runReload), finish };
  }
}

/** Puente con el juego: ajusta `f.sprint` de este fotograma. Devuelve si el jugador quería correr (para la carrera fijada). */
export interface FlowGun { item: unknown; striking: boolean; gesturing: boolean; reloading: boolean; loaded: "mag" | "some" | ""; finishReload(): void }
export function applyFlow(flow: SprintFlow, dt: number, f: { sprint: boolean; sprintTap?: boolean; moveZ: number; fire: boolean; aim: boolean }, gun: FlowGun, busy: boolean, runReload: boolean, dropRun: () => void) {
  const r = flow.step({ dt, sprint: f.sprint, tap: !!f.sprintTap, forward: f.moveZ > 0.3, fire: f.fire && !busy && !!gun.item, /* (con puños se pega corriendo) */ aim: f.aim && !busy, melee: gun.striking, gesture: gun.gesturing, reloading: gun.reloading, loaded: gun.loaded, runReload });
  if (r.finish) gun.finishReload();
  if (flow.held > 1) dropRun(); // (tras un rato apuntando o disparando, la carrera fijada se olvida: hay que volver a pulsar)
  f.sprint = r.sprint;
}
