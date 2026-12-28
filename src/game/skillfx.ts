// Habilidades con efecto (28/12): temporizadores y decisiones puras, sin three ni DOM. main.ts le cuenta lo que pasa
// (bajas, impactos, recargas, deslizarse, lanzar…), aplica lo que devuelve y pinta lo que se ve. Los números están en progress.json.
import { skillNode } from "./progress";

const N = (id: string, k: string) => skillNode(id)?.v?.[k] ?? 0;
export interface KillInfo { head: boolean; melee: boolean; /** Con granada, rayo de energía o explosivo. */ nade: boolean; /** Con el arma en la mano. */ gun: boolean }
/** Lo que hay que hacer al matar. */
export interface KillDo { /** Parte de la vida máxima. */ heal: number; regen: boolean; /** Parte de la carga de la súper. */ superGain: number; /** Parte de una carga de granada. */ nade: number; burst: boolean; arcs: boolean; refill: boolean }
/** Estado por fotograma. */
export interface SkillNow { hp: number; /** Parte del cargador que queda. */ mag: number; sliding: boolean; sprinting: boolean; crouched: boolean; grounded: boolean }
export interface Buff { id: string; /** Parte del tiempo que queda (1 si no caduca). */ k: number; n?: number }

export class SkillFx {
  private fx: ReadonlySet<string> = new Set(); private t = new Map<string, number>();
  private ramp = 0; private heads = 0; private count = 0; private quiet = 0; private runT = 0; private now: SkillNow = { hp: 1, mag: 1, sliding: false, sprinting: false, crouched: false, grounded: true };
  set(fx: ReadonlySet<string>) { this.fx = fx; for (const id of [...this.t.keys()]) if (!fx.has(id.split(":")[0])) this.t.delete(id); }
  has(id: string) { return this.fx.has(id); }
  private on(id: string) { return this.fx.has(id) && (this.t.get(id) ?? 0) > 0; }
  private start(id: string, s: number) { if (this.fx.has(id)) this.t.set(id, s); }
  tick(dt: number, now: SkillNow) {
    this.now = now; for (const [id, v] of this.t) { if (v - dt <= 0) this.t.delete(id); else this.t.set(id, v - dt); }
    if (!this.on("g_rampage")) this.ramp = 0; this.quiet += dt; this.runT = now.sprinting ? this.runT + dt : 0; if (now.sliding) this.start("r_slidefire", N("r_slidefire", "s"));
  }
  // ----- Lo que pasa -----
  kill(k: KillInfo): KillDo {
    if (this.has("g_rampage") && k.gun) { this.ramp = Math.min(N("g_rampage", "n"), this.ramp + 1); this.start("g_rampage", N("g_rampage", "s")); }
    if (k.gun && this.has("g_killclip")) this.t.set("g_killclip:w", N("g_killclip", "w"));
    this.start("r_wind", N("r_wind", "s")); if (k.melee) this.start("b_fury", N("b_fury", "s"));
    let superGain = 0; if (this.has("t_scav") && ++this.count >= N("t_scav", "n")) { this.count = 0; superGain = N("t_scav", "c") / 100; }
    return {
      heal: (this.has("s_leech") ? N("s_leech", "h") / 100 : 0) + (k.melee && this.has("b_life") ? N("b_life", "h") / 100 : 0), regen: this.has("s_rush"), superGain,
      nade: k.nade && this.has("t_chain") ? N("t_chain", "c") / 100 : 0, burst: k.gun && k.head && this.has("g_firefly"), arcs: k.nade && this.has("t_arc"), refill: k.melee && this.has("b_reload"),
    };
  }
  /** Disparo que da. Devuelve las balas que vuelven al cargador. */
  hit(head: boolean): number { if (!this.has("g_triple")) return 0; this.heads = head ? this.heads + 1 : 0; if (this.heads < N("g_triple", "n")) return 0; this.heads = 0; return N("g_triple", "b"); }
  reloaded() { if ((this.t.get("g_killclip:w") ?? 0) > 0) { this.t.delete("g_killclip:w"); this.start("g_killclip", N("g_killclip", "s")); } }
  thrown() { this.start("t_prime", N("t_prime", "s")); }
  /** Golpe recibido: parte del daño que pasa, y si salta el campo de emergencia. `hp` = vida que quedaría (0–1). */
  hurt(ranged: boolean, hp: (mult: number) => number): { mult: number; burst: boolean } {
    let m = 1; if (this.on("b_fury")) m *= 1 - N("b_fury", "g") / 100; if (this.has("s_adren") && this.now.hp < N("s_adren", "f") / 100) m *= 1 - N("s_adren", "g") / 100;
    if (this.has("s_still") && this.now.crouched && !this.now.sliding) m *= 1 - N("s_still", "g") / 100; if (ranged && this.has("r_ghost") && this.runT >= N("r_ghost", "s")) m *= 1 - N("r_ghost", "g") / 100;
    if (this.has("s_skin") && this.quiet >= N("s_skin", "s")) m *= 1 - N("s_skin", "g") / 100; this.quiet = 0;
    const burst = this.has("s_burst") && !this.t.has("s_burst") && hp(m) < N("s_burst", "f") / 100; if (burst) this.t.set("s_burst", N("s_burst", "s")); return { mult: m, burst };
  }
  // ----- Lo que vale ahora -----
  get dmg() { return (1 + this.ramp * N("g_rampage", "d") / 100) * (this.on("g_killclip") ? 1 + N("g_killclip", "d") / 100 : 1) * (this.on("t_prime") ? 1 + N("t_prime", "d") / 100 : 1) * (this.has("g_last") && this.now.mag <= N("g_last", "f") / 100 ? 1 + N("g_last", "d") / 100 : 1); }
  get rate() { return this.on("r_slidefire") ? 1 + N("r_slidefire", "c") / 100 : 1; }
  get speed() { return (this.on("r_wind") ? 1 + N("r_wind", "v") / 100 : 1) * (this.has("s_adren") && this.now.hp < N("s_adren", "f") / 100 ? 1 + N("s_adren", "v") / 100 : 1); }
  get melee() { return this.on("b_fury") ? 1 + N("b_fury", "d") / 100 : 1; }
  /** Lo que está activo, para los avisos del HUD. */
  buffs(): Buff[] {
    const o: Buff[] = []; for (const id of ["g_rampage", "g_killclip", "t_prime", "b_fury", "r_wind", "r_slidefire"]) if (this.on(id)) o.push({ id, k: Math.min(1, this.t.get(id)! / Math.max(0.1, N(id, "s"))), ...(id === "g_rampage" ? { n: this.ramp } : {}) });
    if (this.has("s_adren") && this.now.hp < N("s_adren", "f") / 100) o.push({ id: "s_adren", k: 1 }); if (this.has("s_skin") && this.quiet >= N("s_skin", "s")) o.push({ id: "s_skin", k: 1 }); if (this.has("r_ghost") && this.runT >= N("r_ghost", "s")) o.push({ id: "r_ghost", k: 1 }); return o;
  }
}
export { N as skillNum };
