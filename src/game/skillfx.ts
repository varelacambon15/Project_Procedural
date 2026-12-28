// Habilidades con efecto (28/12): temporizadores y decisiones puras, sin three ni DOM. main.ts le cuenta lo que pasa
// (bajas, impactos, recargas, deslizarse, lanzar…), aplica lo que devuelve y pinta lo que se ve. Los números están en progress.json.
import { skillNode } from "./progress";

const N = (id: string, k: string) => skillNode(id)?.v?.[k] ?? 0;
export interface KillInfo { head: boolean; melee: boolean; /** Con granada, rayo de energía o explosivo. */ nade: boolean; /** Con el arma en la mano. */ gun: boolean }
/** Lo que hay que hacer al matar. */
export interface KillDo { /** Parte de la vida máxima. */ heal: number; regen: boolean; /** Parte de la carga de la súper. */ superGain: number; /** Parte de una carga de granada. */ nade: number; arcs: boolean; refill: boolean }
/** Estado por fotograma. */
export interface SkillNow { hp: number; /** Parte del cargador que queda. */ mag: number; sliding: boolean; sprinting: boolean; crouched: boolean; grounded: boolean }
export interface Buff { id: string; /** Parte del tiempo que queda (1 si no caduca). */ k: number; n?: number }

export class SkillFx {
  private fx: ReadonlySet<string> = new Set(); private t = new Map<string, number>();
  private racha = 0; private count = 0; private quiet = 0; private runT = 0; private now: SkillNow = { hp: 1, mag: 1, sliding: false, sprinting: false, crouched: false, grounded: true };
  set(fx: ReadonlySet<string>) { this.fx = fx; for (const id of [...this.t.keys()]) if (!fx.has(id.split(":")[0])) this.t.delete(id); }
  has(id: string) { return this.fx.has(id); }
  private on(id: string) { return this.fx.has(id) && (this.t.get(id) ?? 0) > 0; }
  private start(id: string, s: number) { if (this.fx.has(id)) this.t.set(id, s); }
  tick(dt: number, now: SkillNow) {
    this.now = now; for (const [id, v] of this.t) { if (v - dt <= 0) this.t.delete(id); else this.t.set(id, v - dt); }
    this.quiet += dt; this.runT = now.sprinting ? this.runT + dt : 0; if (now.sliding) this.start("r_slidefire", N("r_slidefire", "s"));
  }
  // ----- Lo que pasa -----
  kill(k: KillInfo): KillDo {
    this.start("g_focus", N("g_focus", "s")); this.racha++;
    this.start("r_wind", N("r_wind", "s")); if (k.melee) this.start("b_fury", N("b_fury", "s"));
    let superGain = 0; if (this.has("t_scav") && ++this.count >= N("t_scav", "n")) { this.count = 0; superGain = N("t_scav", "c") / 100; }
    return {
      heal: (this.has("s_leech") ? N("s_leech", "h") / 100 : 0) + (k.melee && this.has("b_life") ? N("b_life", "h") / 100 : 0), regen: this.has("s_rush"), superGain,
      nade: k.nade && this.has("t_chain") ? N("t_chain", "c") / 100 : 0, arcs: k.nade && this.has("t_arc"), refill: k.melee && this.has("b_reload"),
    };
  }
  /** Golpe cuerpo a cuerpo que da. */
  struck() { this.start("g_combo", N("g_combo", "s")); }
  /** Daño de más del arma según a quién se da: `baja` = metros que está por debajo; `indefenso` = aturdido o derribado. */
  against(o: { baja: number; indefenso: boolean }) { return (this.has("g_oport") && o.indefenso ? 1 + N("g_oport", "d") / 100 : 1) * (this.has("g_high") && o.baja >= N("g_high", "m") ? 1 + N("g_high", "d") / 100 : 1); }
  /** Racha sin que te toquen. */ get zona() { return this.has("g_zone") && this.racha >= N("g_zone", "n"); }
  get recoil() { return this.on("g_focus") ? 1 - N("g_focus", "r") / 100 : 1; }
  thrown() { this.start("t_prime", N("t_prime", "s")); }
  /** Golpe recibido: parte del daño que pasa, y si salta el campo de emergencia. `hp` = vida que quedaría (0–1). */
  hurt(ranged: boolean, hp: (mult: number) => number): { mult: number; burst: boolean } {
    let m = 1; if (this.on("b_fury")) m *= 1 - N("b_fury", "g") / 100; if (this.has("s_adren") && this.now.hp < N("s_adren", "f") / 100) m *= 1 - N("s_adren", "g") / 100;
    if (this.has("s_still") && this.now.crouched && !this.now.sliding) m *= 1 - N("s_still", "g") / 100; if (ranged && this.has("r_ghost") && this.runT >= N("r_ghost", "s")) m *= 1 - N("r_ghost", "g") / 100;
    if (this.has("s_skin") && this.quiet >= N("s_skin", "s")) m *= 1 - N("s_skin", "g") / 100; this.quiet = 0; this.racha = 0;
    const burst = this.has("s_burst") && !this.t.has("s_burst") && hp(m) < N("s_burst", "f") / 100; if (burst) this.t.set("s_burst", N("s_burst", "s")); return { mult: m, burst };
  }
  // ----- Lo que vale ahora -----
  get dmg() { return (this.zona ? 1 + N("g_zone", "d") / 100 : 1) * (this.on("g_combo") ? 1 + N("g_combo", "d") / 100 : 1) * (this.on("t_prime") ? 1 + N("t_prime", "d") / 100 : 1); }
  get rate() { return this.on("r_slidefire") ? 1 + N("r_slidefire", "c") / 100 : 1; }
  get speed() { return (this.zona ? 1 + N("g_zone", "v") / 100 : 1) * (this.on("r_wind") ? 1 + N("r_wind", "v") / 100 : 1) * (this.has("s_adren") && this.now.hp < N("s_adren", "f") / 100 ? 1 + N("s_adren", "v") / 100 : 1); }
  get melee() { return this.on("b_fury") ? 1 + N("b_fury", "d") / 100 : 1; }
  /** Lo que está activo, para los avisos del HUD. */
  buffs(): Buff[] {
    const o: Buff[] = []; if (this.has("g_zone") && this.racha) o.push({ id: "g_zone", k: Math.min(1, this.racha / N("g_zone", "n")), n: this.zona ? undefined : this.racha }); for (const id of ["g_focus", "g_combo", "t_prime", "b_fury", "r_wind", "r_slidefire"]) if (this.on(id)) o.push({ id, k: Math.min(1, this.t.get(id)! / Math.max(0.1, N(id, "s"))) });
    if (this.has("s_adren") && this.now.hp < N("s_adren", "f") / 100) o.push({ id: "s_adren", k: 1 }); if (this.has("s_skin") && this.quiet >= N("s_skin", "s")) o.push({ id: "s_skin", k: 1 }); if (this.has("r_ghost") && this.runT >= N("r_ghost", "s")) o.push({ id: "r_ghost", k: 1 }); return o;
  }
}
export { N as skillNum };
