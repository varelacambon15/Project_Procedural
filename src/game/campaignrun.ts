// Campaña «Into the ProcNet»: la cadena de objetivos de UNA partida a un nivel (puro, sin three). La incursión
// (raid.ts) le cuenta lo que pasa (sala despejada, terminal hackeado, generador destruido, núcleo recogido, dron
// escoltado, zona mantenida, cargas puestas, fragmentos, mensajero, interruptores, núcleos y rescate) y esto decide si
// el objetivo en curso avanza, lleva el tiempo, el daño recibido, la mecha del sabotaje, los fallos y el cofre, y da el
// texto del HUD. Lo que no es el objetivo en curso se ignora: el orden de la cadena manda.
import type { CampaignLevel, LevelEventKind, LevelKind, LevelPlan, Objective, ObjectiveType, RunResult } from "./campaign";

export interface ObjectiveHud { key: string; p: Record<string, string | number>; /** avance 0..1 (hack, destroy, survive…) */ frac: number | null }

export class CampaignRun {
  idx = 0; t = 0; damage = 0; chest = false;
  /** Progreso del objetivo en curso: segundos de hack, generadores destruidos, oleadas superadas. */ hackT = 0; destroyed = 0; waves = 0;
  /** Lleva el núcleo (retrieve superado): hay que sacarlo por la salida. */ carrying = false;
  failed = false;
  // ---------- Tipo de nivel y sucesos ----------
  /** Tipo de nivel (regla propia); `normal` = sin regla extra. */
  readonly kind: LevelKind;
  /** Contrarreloj global (solo tipo `timer`): segundos transcurridos y límite. */
  timer = 0; timeLimit = 0;
  /** Sigilo (solo tipo `stealth`): alarma 0..1 y si ya se disparó una vez. */
  alarm = 0; alarmOn = false;
  /** Sucesos ya disparados (para no repetirlos). */
  readonly firedEvents = new Set<LevelEventKind>();
  // ---------- Objetivos nuevos ----------
  /** Escolta: metros recorridos y vida del dron (-1 = sin inicializar). */ escortD = 0; escortHp = -1;
  /** Zona: segundos dentro de la zona actual, zonas ya completadas y segundos seguidos fuera (falla si se abandona). */ zoneT = 0; zoneMoved = 0; zoneOut = 0;
  /** Sabotaje: cargas colocadas y segundos que quedan de mecha (sigue corriendo hasta la salida). */ charges = 0; fuse = 0; fuseMax = 0;
  /** Recolectar: fragmentos recogidos. */ collected = 0;
  /** Perseguir: segundos consumidos (el mensajero huye). */ chaseT = 0;
  /** Energía: interruptor correcto siguiente (índice en `order`). */ powerStep = 0;
  /** Precisión: núcleos destruidos. */ precisionHits = 0;
  /** Rescate: segundos liberando. */ rescueT = 0;
  constructor(readonly level: CampaignLevel, readonly plan: LevelPlan) {
    this.kind = level.kind ?? "normal";
    // Contrarreloj con derrumbe: límite global holgado pero real (más salas y objetivos largos piden más tiempo).
    if (this.kind === "timer" && !level.objectives.some((o) => o.type === "boss")) {
      const long = level.objectives.length;
      this.timeLimit = 75 + level.rooms * 35 + long * 20;
    }
  }

  get current(): Objective | null { return this.level.objectives[this.idx] ?? null; }
  get done() { return this.idx >= this.level.objectives.length; }
  /** Objetivo que se juega en la sala de combate `n` (1..rooms), o null si es una sala de solo combate. */
  roomObjective(n: number): Objective | null { return this.plan.rooms.find((r) => r.room === n)?.objective ?? null; }

  /** Completa el objetivo en curso si es de ese tipo. Devuelve si avanzó. */
  complete(type: ObjectiveType): boolean {
    if (this.failed || this.current?.type !== type) return false;
    if (type === "retrieve") this.carrying = true;
    if (type === "extract") this.carrying = false;
    this.idx++; this.resetProgress();
    return true;
  }
  private resetProgress() { this.hackT = 0; this.destroyed = 0; this.waves = 0; this.escortD = 0; this.escortHp = -1; this.zoneT = 0; this.zoneOut = 0; this.collected = 0; this.chaseT = 0; this.powerStep = 0; this.precisionHits = 0; this.rescueT = 0; }
  tick(dt: number) {
    if (this.failed) return;
    if (!this.done) this.t += dt;
    // Contrarreloj con derrumbe: al llegar al límite, el nivel se pierde.
    if (this.kind === "timer" && !this.done && this.timeLimit > 0) {
      this.timer += dt;
      if (this.timer >= this.timeLimit) { this.failed = true; return; }
    }
    // Mecha del sabotaje: sigue corriendo aunque el objetivo ya esté hecho (hay que salir antes de que explote).
    if (this.fuse > 0) { this.fuse = Math.max(0, this.fuse - dt); if (this.fuse === 0) this.failed = true; }
  }
  /** Sigilo: sube la alarma mientras algún enemigo te vea; baja si no. Devuelve true al llenarse por primera vez. */
  stealthTick(dt: number, seen: boolean): boolean {
    if (this.kind !== "stealth" || this.failed) return false;
    this.alarm = Math.max(0, Math.min(1, this.alarm + (seen ? dt / 7 : -dt / 14)));
    if (this.alarm >= 1 && !this.alarmOn) { this.alarmOn = true; return true; }
    return false;
  }
  /** Aviso propio del tipo de nivel para el HUD (contrarreloj y sigilo); null si no aplica. */
  kindHud(): { key: string; p: Record<string, string | number> } | null {
    if (this.kind === "timer" && this.timeLimit > 0 && !this.done) return { key: "cp.kindHud.timer", p: { s: Math.max(0, Math.ceil(this.timeLimit - this.timer)) } };
    if (this.kind === "stealth" && !this.alarmOn) return { key: "cp.kindHud.alarm", p: { n: Math.round(this.alarm * 100) } };
    return null;
  }
  hurt(dmg: number) { if (!this.done) this.damage += Math.max(0, dmg); }
  /** Falla la partida (dron destruido, mensajero escapado, rehén muerto, mecha agotada…). Devuelve si falló ahora. */
  fail(): boolean { if (this.failed || this.done) return false; this.failed = true; return true; }
  /** Hack: suma tiempo solo dentro de la zona del terminal (fuera se pierde despacio). Devuelve si acaba de terminar. */
  hackTick(dt: number, inside: boolean): boolean {
    const o = this.current; if (o?.type !== "hack") return false;
    this.hackT = inside ? this.hackT + dt : Math.max(0, this.hackT - dt * 0.25);
    return this.hackT >= (o.hold ?? 0) ? this.complete("hack") : false;
  }
  /** Destroy: un generador menos. Devuelve si era el último. */
  destroyedOne(): boolean {
    const o = this.current; if (o?.type !== "destroy") return false;
    this.destroyed++;
    return this.destroyed >= (o.count ?? 0) ? this.complete("destroy") : false;
  }
  /** Survive: una oleada superada. Devuelve si era la última. */
  waveDone(): boolean {
    const o = this.current; if (o?.type !== "survive") return false;
    this.waves++;
    return this.waves >= (o.waves ?? 0) ? this.complete("survive") : false;
  }
  /** Escolta: el dron avanza si el jugador está cerca (no se aleja solo). Devuelve si llegó. */
  escortTick(dt: number, near: boolean): boolean {
    const o = this.current; if (o?.type !== "escort") return false;
    if (this.escortHp < 0) this.escortHp = o.hp ?? 100; // (inicializa al empezar)
    if (near) this.escortD += dt * 2.2;
    return this.escortD >= (o.count ?? 30) ? this.complete("escort") : false;
  }
  /** Escolta: le han disparado al dron. Devuelve si lo han destruido (fallo). */
  escortHurt(dmg: number): boolean {
    const o = this.current; if (o?.type !== "escort") return false;
    this.escortHp -= Math.max(0, dmg);
    return this.escortHp <= 0 ? this.fail() : false;
  }
  /** Zona (rey de la colina): acumula dentro; al completar una zona pasa a la siguiente ("move") o termina ("done"). */
  zoneTick(dt: number, inside: boolean): "move" | "done" | false {
    const o = this.current; if (o?.type !== "zone") return false;
    if (inside) { this.zoneOut = 0; this.zoneT += dt; }
    else if ((this.zoneOut += dt) > 12) { this.fail(); return false; } // (abandonar la zona demasiado tiempo = fallo)
    if (this.zoneT < (o.hold ?? 20)) return false;
    if (this.zoneMoved + 1 < (o.count ?? 1)) { this.zoneMoved++; this.zoneT = 0; this.zoneOut = 0; return "move"; }
    this.complete("zone"); return "done";
  }
  /** Sabotaje: colocar una carga. Al poner la última arranca la mecha (`hold`) y el objetivo avanza. */
  placeCharge(): boolean {
    const o = this.current; if (o?.type !== "sabotage") return false;
    this.charges++;
    if (this.charges < (o.count ?? 2)) return false;
    this.fuse = this.fuseMax = o.hold ?? 30;
    this.complete("sabotage"); return true;
  }
  /** Recolectar: un fragmento menos. Devuelve si era el último. */
  collectOne(): boolean {
    const o = this.current; if (o?.type !== "collect") return false;
    this.collected++;
    return this.collected >= (o.count ?? 4) ? this.complete("collect") : false;
  }
  /** Perseguir: alcanzar al mensajero ("done") o quedarse sin tiempo ("fail"). */
  chaseTick(dt: number, near: boolean): "done" | "fail" | false {
    const o = this.current; if (o?.type !== "chase") return false;
    if (near) { this.complete("chase"); return "done"; }
    this.chaseT += dt;
    if (this.chaseT >= (o.hold ?? 40)) { this.fail(); return "fail"; }
    return false;
  }
  /** Energía: accionar el interruptor `i` (1..count). Si no toca, se reinicia el orden. */
  powerPull(i: number): "win" | "bad" | false {
    const o = this.current; if (o?.type !== "power") return false;
    const order = o.order ?? Array.from({ length: o.count ?? 3 }, (_, k) => k + 1);
    if (i !== order[this.powerStep]) { this.powerStep = 0; return "bad"; }
    this.powerStep++;
    if (this.powerStep >= order.length) { this.complete("power"); return "win"; }
    return false;
  }
  /** Precisión: núcleo destruido dentro de su ventana. Devuelve si era el último. */
  precisionHit(): boolean {
    const o = this.current; if (o?.type !== "precision") return false;
    this.precisionHits++;
    return this.precisionHits >= (o.count ?? 3) ? this.complete("precision") : false;
  }
  /** Rescate: liberar al aliado aguantando cerca. Devuelve si acaba de quedar libre. */
  rescueTick(dt: number, near: boolean): boolean {
    const o = this.current; if (o?.type !== "rescue") return false;
    if (near) this.rescueT += dt;
    return this.rescueT >= (o.hold ?? 10) ? this.complete("rescue") : false;
  }
  /** ¿Se puede salir ya? (la salida solo cuenta cuando es el objetivo en curso) */
  get canExtract() { return this.current?.type === "extract"; }

  hud(): ObjectiveHud {
    const o = this.current;
    // La mecha del sabotaje manda en el HUD aunque ya se haya pasado al siguiente objetivo.
    if (this.fuse > 0) return { key: "cp.obj.sabotageFuse", p: { s: Math.ceil(this.fuse) }, frac: this.fuse / Math.max(1, this.fuseMax) };
    if (!o) return { key: "cp.obj.done", p: {}, frac: null };
    switch (o.type) {
      case "hack": return { key: "cp.obj.hack", p: { s: Math.max(0, Math.ceil((o.hold ?? 0) - this.hackT)) }, frac: this.hackT / (o.hold ?? 1) };
      case "destroy": return { key: "cp.obj.destroy", p: { n: this.destroyed, of: o.count ?? 0 }, frac: this.destroyed / (o.count ?? 1) };
      case "survive": return { key: "cp.obj.survive", p: { n: this.waves, of: o.waves ?? 0 }, frac: this.waves / (o.waves ?? 1) };
      case "eliminate": return { key: "cp.obj.eliminate", p: { k: o.target ?? "" }, frac: null };
      case "boss": return { key: "cp.obj.boss", p: { k: o.boss ?? "" }, frac: null };
      case "extract": return { key: this.carrying ? "cp.obj.extractCore" : "cp.obj.extract", p: {}, frac: null };
      case "escort": return { key: "cp.obj.escort", p: { n: Math.min(o.count ?? 0, Math.round(this.escortD)), of: o.count ?? 0 }, frac: this.escortD / (o.count ?? 1) };
      case "zone": return { key: "cp.obj.zone", p: { n: Math.min(o.count ?? 0, this.zoneMoved + 1), of: o.count ?? 0 }, frac: this.zoneT / (o.hold ?? 1) };
      case "sabotage": return { key: "cp.obj.sabotage", p: { n: this.charges, of: o.count ?? 0 }, frac: this.charges / (o.count ?? 1) };
      case "collect": return { key: "cp.obj.collect", p: { n: this.collected, of: o.count ?? 0 }, frac: this.collected / (o.count ?? 1) };
      case "chase": return { key: "cp.obj.chase", p: { s: Math.max(0, Math.ceil((o.hold ?? 0) - this.chaseT)) }, frac: this.chaseT / (o.hold ?? 1) };
      case "power": { const n = o.order?.length ?? o.count ?? 0; return { key: "cp.obj.power", p: { n: this.powerStep, of: n }, frac: this.powerStep / Math.max(1, n) }; }
      case "precision": return { key: "cp.obj.precision", p: { n: this.precisionHits, of: o.count ?? 0 }, frac: this.precisionHits / (o.count ?? 1) };
      case "rescue": return { key: "cp.obj.rescue", p: { s: Math.max(0, Math.ceil((o.hold ?? 0) - this.rescueT)) }, frac: this.rescueT / (o.hold ?? 1) };
      default: return { key: `cp.obj.${o.type}`, p: {}, frac: null };
    }
  }
  result(): RunResult { return { completed: this.done && !this.failed, seconds: this.t, damageTaken: this.damage, chest: this.chest }; }
}
