// SHAFT// — El Purgador (DISENO_SHAFT_TORRE.md §5). Lógica PURA: sin three, sin DOM, sin HUD.
// Es tu eco corrupto: llega cuando la corrupción de la planta llega a 100 %, no muere (se dispersa 25 s y vuelve con
// toda la vida) y aprende una habilidad nueva en cada aparición de la partida. Su movimiento y puntería son los del
// clon (cloneai.ts) SIN retirada: quien lo monte le pasa a `CloneBrain` la vida de `brainHp()` (siempre 1), de modo que
// nunca entra en «retreat». Aquí solo viven el estado, los números y las habilidades.
import { Corruption, type CorruptionEvent, type CorruptionOptions } from "./corruption";

export const PURGER = {
  /** Acecho al llegar (s), Furia a los N s en la planta y dispersión (s). */ stalk: 20, furyAt: 60, scatter: 25,
  /** Daño: multiplicador sobre tus armas (Furia: 1,0). */ dmg: 0.7, dmgFury: 1.0,
  /** Velocidad sobre la tuya. */ speedStalk: 0.9, speedHunt: 1.1, speedFury: 1.4,
  /** Vida: N s de tu daño por segundo, con mínimo. */ hpSeconds: 8, hpMin: 1500,
  /** Aturdimiento eléctrico (s) y espera entre aturdimientos (s). */ stun: 0.5, stunCooldown: 4,
  /** Desde la 6.ª aparición: +15 % de vida y daño por aparición (lineal: 6.ª ×1,15, 7.ª ×1,30…). */ growth: 0.15, growthFrom: 6,
  /** Absorción: cura por eco tocado (fracción de la vida máxima). */ absorbHeal: 0.1,
  /** Avisos (s): columna de píxeles del Paso de datos y aviso de la súper. */ dataStepWarn: 1, superWarn: 1.5,
  /** Paso de datos: espera entre saltos (s) (propuesta: el diseño no la fija). */ dataStepCooldown: 12,
  /** Desdoble: umbral de vida (fracción) en el que se divide. */ splitAt: 0.5,
} as const;

export type PurgerState = "ausente" | "acecho" | "caza" | "furia" | "dispersado";
export type PurgerAbility = "dataStep" | "absorb" | "super" | "split";
/** Habilidad nueva de cada aparición (1.ª ninguna; 6.ª y más solo crecen los números). */
export const PURGER_LEARNS: Record<number, PurgerAbility | null> = { 1: null, 2: "dataStep", 3: "absorb", 4: "super", 5: "split" };
export type DamageKind = "normal" | "electric" | "fire" | "explosive";

/** Habilidades que tiene en la aparición `n` (acumuladas). */
export function purgerAbilities(n: number): PurgerAbility[] {
  const out: PurgerAbility[] = [];
  for (let i = 1; i <= Math.min(n, 5); i++) { const a = PURGER_LEARNS[i]; if (a) out.push(a); }
  return out;
}
/** Multiplicador de vida y daño por aparición (1 hasta la 5.ª). */
export const purgerGrowth = (n: number) => (n >= PURGER.growthFrom ? 1 + PURGER.growth * (n - PURGER.growthFrom + 1) : 1);
/** Vida base: 8 s de tu daño por segundo, mínimo 1.500 y sin tope. */
export const purgerBaseHp = (playerDps: number) => Math.max(PURGER.hpMin, Math.round(playerDps * PURGER.hpSeconds));

export type PurgerEvent =
  | { kind: "arrive"; appearance: number; learned: PurgerAbility | null }
  | { kind: "state"; from: PurgerState; to: PurgerState }
  | { kind: "scattered"; fragment: true }
  | { kind: "reform" }
  | { kind: "stunned"; time: number }
  | { kind: "split" }
  | { kind: "absorbed"; heal: number }
  | { kind: "dataStepWarn"; room: string; time: number }
  | { kind: "superWarn"; time: number }
  | { kind: "leftBehind" };

/** Un cuerpo del Purgador (dos tras el Desdoble). */
export interface PurgerBody { hp: number; maxHp: number }

export class Purger {
  state: PurgerState = "ausente";
  /** Apariciones en esta partida (se reinicia al volver al hall: `new Purger()`). */ appearance = 0;
  bodies: PurgerBody[] = [];
  /** Fragmentos purgados ganados en la partida (uno por dispersión). */ fragments = 0;
  /** Tiempo desde que llegó a esta planta (s); sigue contando mientras está disperso. */ floorT = 0;
  private stateT = 0; private stunT = 0; private stunCd = 0; private stepCd = 0;
  private superUsed = false; private didSplit = false; private baseHp: number = PURGER.hpMin;

  get present() { return this.state !== "ausente"; }
  get abilities(): PurgerAbility[] { return purgerAbilities(this.appearance); }
  has(a: PurgerAbility) { return this.abilities.includes(a); }
  get stunned() { return this.stunT > 0; }
  /** Vida total (suma de cuerpos). */ get hp() { return this.bodies.reduce((a, b) => a + b.hp, 0); }
  /** Multiplicador de daño de sus armas sobre el tuyo. */
  get damageMul() { return (this.state === "furia" ? PURGER.dmgFury : PURGER.dmg) * purgerGrowth(this.appearance); }
  /** Multiplicador de velocidad sobre la tuya (0 si está disperso, ausente o aturdido). */
  get speedMul() {
    if (this.stunned) return 0;
    return this.state === "acecho" ? PURGER.speedStalk : this.state === "caza" ? PURGER.speedHunt : this.state === "furia" ? PURGER.speedFury : 0;
  }
  /** Deja zonas corruptas por donde pasa (Furia). */ get leavesZones() { return this.state === "furia"; }
  /** Dispara poco en Acecho; sin parar en Furia. */ get fireRateMul() { return this.state === "acecho" ? 0.3 : this.state === "furia" ? 1.5 : this.state === "caza" ? 1 : 0; }
  /** Vida a pasar a CloneBrain: siempre llena, así nunca se retira. */ brainHp() { return 1; }

  /** Llega a la planta (la corrupción ha colapsado). `playerDps`: tu daño por segundo sostenido con lo que llevas. */
  arrive(playerDps: number): PurgerEvent[] {
    this.appearance++;
    this.baseHp = purgerBaseHp(playerDps);
    const max = Math.round(this.baseHp * purgerGrowth(this.appearance));
    this.bodies = [{ hp: max, maxHp: max }];
    this.floorT = 0; this.stunT = 0; this.stunCd = 0; this.stepCd = 0; this.superUsed = false; this.didSplit = false;
    const ev: PurgerEvent[] = [{ kind: "arrive", appearance: this.appearance, learned: PURGER_LEARNS[this.appearance] ?? null }];
    this.setState("acecho", ev);
    return ev;
  }

  /** Avanza el tiempo (s). */
  tick(dt: number): PurgerEvent[] {
    const ev: PurgerEvent[] = [];
    if (!this.present || dt <= 0) return ev;
    this.floorT += dt; this.stateT += dt;
    this.stunT = Math.max(0, this.stunT - dt); this.stunCd = Math.max(0, this.stunCd - dt); this.stepCd = Math.max(0, this.stepCd - dt);
    if (this.state === "dispersado") {
      if (this.stateT >= PURGER.scatter) {
        for (const b of this.bodies) b.hp = b.maxHp;
        if (this.bodies.length > 1) this.mergeBodies();
        ev.push({ kind: "reform" });
        this.setState(this.floorT >= PURGER.furyAt ? "furia" : "caza", ev);
      }
      return ev;
    }
    if (this.floorT >= PURGER.furyAt && this.state !== "furia") this.setState("furia", ev);
    else if (this.state === "acecho" && this.stateT >= PURGER.stalk) this.setState("caza", ev);
    return ev;
  }

  /** Recibe daño en el cuerpo `body`. Fuego: nada. Eléctrico: aturde 0,5 s (espera 4 s). */
  damage(amount: number, kind: DamageKind = "normal", body = 0): PurgerEvent[] {
    const ev: PurgerEvent[] = [];
    if (!this.present || this.state === "dispersado" || kind === "fire") return ev;
    if (kind === "electric" && this.stunCd <= 0) { this.stunT = PURGER.stun; this.stunCd = PURGER.stunCooldown; ev.push({ kind: "stunned", time: PURGER.stun }); }
    const b = this.bodies[Math.min(body, this.bodies.length - 1)];
    b.hp = Math.max(0, b.hp - Math.max(0, amount));
    // Desdoble: al bajar del 50 % se divide en dos copias con la mitad de la vida máxima cada una
    if (this.has("split") && !this.didSplit && this.bodies.length === 1 && b.hp > 0 && b.hp < b.maxHp * PURGER.splitAt) {
      this.didSplit = true;
      const half = Math.round(b.maxHp / 2);
      this.bodies = [{ hp: Math.min(b.hp, half), maxHp: half }, { hp: Math.min(b.hp, half), maxHp: half }];
      ev.push({ kind: "split" });
    }
    if (this.bodies.every((x) => x.hp <= 0)) {
      this.fragments++;
      ev.push({ kind: "scattered", fragment: true });
      this.setState("dispersado", ev);
    }
    return ev;
  }

  /** Absorción: toca un eco y se cura un 10 % (desde la 3.ª aparición). */
  absorbEcho(): PurgerEvent[] {
    if (!this.has("absorb") || !this.present || this.state === "dispersado") return [];
    let heal = 0;
    for (const b of this.bodies) { const h = Math.min(b.maxHp - b.hp, Math.round(b.maxHp * PURGER.absorbHeal)); b.hp += h; heal += h; }
    return [{ kind: "absorbed", heal }];
  }
  /** Paso de datos: pide saltar a una sala por la que hayas pasado (aviso de 1 s). null si no puede. */
  dataStep(room: string): PurgerEvent | null {
    if (!this.has("dataStep") || !this.present || this.state === "dispersado" || this.state === "acecho" || this.stepCd > 0 || this.stunned) return null;
    this.stepCd = PURGER.dataStepCooldown;
    return { kind: "dataStepWarn", room, time: PURGER.dataStepWarn };
  }
  /** Tu súper, una vez por aparición, con aviso de 1,5 s. */
  useSuper(): PurgerEvent | null {
    if (!this.has("super") || this.superUsed || !this.present || this.state === "dispersado" || this.stunned) return null;
    this.superUsed = true;
    return { kind: "superWarn", time: PURGER.superWarn };
  }
  /** Has cerrado la cabina: se queda atrás (golpea la puerta) y la planta queda libre. */
  leftBehind(): PurgerEvent[] {
    if (!this.present) return [];
    const ev: PurgerEvent[] = [{ kind: "leftBehind" }];
    this.setState("ausente", ev);
    this.bodies = [];
    return ev;
  }

  private mergeBodies() { const max = this.bodies.reduce((a, b) => a + b.maxHp, 0); this.bodies = [{ hp: max, maxHp: max }]; this.didSplit = false; }
  private setState(s: PurgerState, ev: PurgerEvent[]) { if (s === this.state) return; ev.push({ kind: "state", from: this.state, to: s }); this.state = s; this.stateT = 0; }
}

/**
 * Amenaza de una planta: la corrupción y el Purgador juntos. Al colapsar la barra llega el Purgador (con tu daño por
 * segundo de ese momento); al bajar, la planta siguiente arrastra corrupción (25 % si el Purgador estaba presente).
 */
export class FloorThreat {
  corruption: Corruption;
  constructor(readonly purger: Purger, o: CorruptionOptions = {}, private playerDps: () => number = () => 0) { this.corruption = new Corruption(o); }

  tick(dt: number): (CorruptionEvent | PurgerEvent)[] {
    const out: (CorruptionEvent | PurgerEvent)[] = [...this.corruption.tick(dt)];
    if (out.some((e) => e.kind === "collapse") && !this.purger.present) out.push(...this.purger.arrive(this.playerDps()));
    out.push(...this.purger.tick(dt));
    return out;
  }
  /** Señal de corrupción directa (alarma, sala limpia…) que también puede colapsar. */
  signal(f: (c: Corruption) => CorruptionEvent[]): (CorruptionEvent | PurgerEvent)[] {
    const out: (CorruptionEvent | PurgerEvent)[] = [...f(this.corruption)];
    if (out.some((e) => e.kind === "collapse") && !this.purger.present) out.push(...this.purger.arrive(this.playerDps()));
    return out;
  }
  /** Bajas en la cabina: el Purgador se queda atrás y la planta siguiente empieza con el arrastre. */
  descend(nextStratum?: number): FloorThreat {
    const withPurger = this.purger.present;
    this.purger.leftBehind();
    const next = new FloorThreat(this.purger, {}, this.playerDps);
    next.corruption = this.corruption.descend(withPurger, nextStratum);
    return next;
  }
}
