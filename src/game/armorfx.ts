// Efectos de armadura en juego (22b): temporizadores y decisiones puras, sin three ni DOM.
// main.ts le pasa lo que ocurre (daño, bajas, deslizamiento, aterrizaje, recarga, súper llena, apuntar, agacharse) y
// aplica lo que devuelve; lo que se ve (marcas, pulso del radar, holograma) lo dibuja armorvis.ts.
import { ARMOR_FX, ARMOR_SET_FX, type ArmorTotals } from "./armor";

export type HurtKind = "melee" | "orb" | "explosive";
export interface HurtResult {
  /** Daño que llega al jugador tras los efectos. */ dmg: number;
  /** Escudo de emergencia recién activado. */ lastStand?: boolean;
  /** Espejo Negro: la bala vuelve al tirador con este daño. */ reflect?: number;
  /** Placa reactiva: empujón alrededor del jugador (radio en m). */ push?: number;
  /** Disipador: la explosión recarga una granada. */ nadeCharge?: boolean;
}

export class ArmorFx {
  t: ArmorTotals | null = null;
  private has = (id: string) => !!this.t && ((this.t.epics as string[]).includes(id) || (this.t.legendaries as string[]).includes(id));
  /** Escudo de emergencia: puntos que quedan, tiempo y enfriamiento. */ shield = 0; private shieldT = 0; private lastStandCd = 0;
  /** Segundos desde el último daño (Calma). */ calm = 99;
  private kickoffT = 0; private slideShot = false; private rofT = 0;
  /** Daño de los últimos segundos (conjunto pesado). */ private burst: { at: number; dmg: number }[] = []; private guardT = 0; private now = 0;
  private superWasFull = false;
  private aimT = 0; private aimFired = false; private pingT = 0;

  /** Aviso cada vez que salta un efecto (main.ts enseña su nombre la primera vez en la partida). */
  onFire?: (id: string) => void;
  private fire<T>(id: string, v: T): T { this.onFire?.(id); return v; }
  set(t: ArmorTotals) { this.t = t; }
  private set3(line: "light" | "standard" | "heavy") { return this.t?.set?.line === line && this.t.set.count === 3; }

  tick(dt: number) {
    this.now += dt; this.calm += dt;
    this.kickoffT = Math.max(0, this.kickoffT - dt); this.rofT = Math.max(0, this.rofT - dt); this.guardT = Math.max(0, this.guardT - dt);
    this.lastStandCd = Math.max(0, this.lastStandCd - dt);
    if (this.shieldT > 0) { this.shieldT -= dt; if (this.shieldT <= 0) this.shield = 0; }
    this.burst = this.burst.filter((b) => this.now - b.at <= 1);
  }

  /** Daño recibido (ya con la reducción de la armadura). `hpFrac` = vida antes del golpe (0..1). `rnd` para el Espejo Negro. */
  hurt(dmg: number, kind: HurtKind, hpFrac: number, hpMax: number, rnd: number): HurtResult {
    const r: HurtResult = { dmg };
    if (dmg <= 0) return r;
    this.calm = 0;
    if (kind === "orb" && this.has("blackMirror") && rnd < ARMOR_FX.mirrorChance) { r.reflect = dmg; r.dmg = 0; this.fire("blackMirror", 0); return r; }
    if (this.guardT > 0) r.dmg *= 1 - ARMOR_SET_FX.heavy.three.burstGuard;
    if (kind === "explosive" && this.has("reactivePlate")) r.push = this.fire("reactivePlate", ARMOR_FX.reactiveRadius);
    if (kind === "explosive" && this.has("heatsink")) r.nadeCharge = this.fire("heatsink", true);
    if (this.shield > 0) { const a = Math.min(this.shield, r.dmg); this.shield -= a; r.dmg -= a; }
    const after = hpFrac - r.dmg / Math.max(1, hpMax);
    if (this.has("lastStand") && this.lastStandCd <= 0 && after < ARMOR_FX.lastStandAt) {
      this.shield = ARMOR_FX.lastStandShield; this.shieldT = ARMOR_FX.lastStandTime; this.lastStandCd = ARMOR_FX.lastStandCd; r.lastStand = this.fire("lastStand", true);
      // El escudo nace con el golpe que lo dispara: absorbe lo que hace falta para no bajar del umbral
      const over = Math.max(0, (ARMOR_FX.lastStandAt - after) * hpMax), a = Math.min(this.shield, over);
      this.shield -= a; r.dmg -= a;
    }
    if (this.set3("heavy")) {
      this.burst.push({ at: this.now, dmg: r.dmg });
      if (this.guardT <= 0 && this.burst.reduce((s, b) => s + b.dmg, 0) > ARMOR_SET_FX.heavy.three.threshold) this.guardT = ARMOR_SET_FX.heavy.three.time;
    }
    return r;
  }

  /** Baja del jugador: vida devuelta y súper ganada. */
  kill(head: boolean): { heal: number; superGain: number } {
    const heal = this.has("leech") ? this.fire("leech", ARMOR_FX.leechHeal) : 0;
    return { heal, superGain: head && this.has("neuralSurge") ? this.fire("neuralSurge", ARMOR_FX.neuralSurge) : 0 };
  }

  /** Empieza un deslizamiento. */
  slide() { if (this.has("kickoff")) this.kickoffT = this.fire("kickoff", ARMOR_FX.kickoffTime); if (this.set3("light")) this.slideShot = true; }
  /** Disparo: daño extra del primer disparo tras deslizarse (se gasta). */
  shotDmg(): number { if (!this.slideShot) return 1; this.slideShot = false; return 1 + ARMOR_SET_FX.light.three.slideFirstShot; }
  /** Empieza una recarga (`empty` = cargador vacío). */
  reload(empty: boolean) { if (empty && this.set3("standard")) this.rofT = ARMOR_SET_FX.standard.three.time; }
  /** Aterrizaje tras caer `fall` m: ¿golpe sísmico? */
  land(fall: number): boolean { return this.has("hardLanding") && fall > ARMOR_FX.hardLandingFall && this.fire("hardLanding", true); }
  /** Súper llena ahora (Corazón de Reactor): true solo en el fotograma en que se llena. */
  superFull(full: boolean): boolean { const edge = full && !this.superWasFull; this.superWasFull = full; return edge && this.has("reactorHeart") && this.fire("reactorHeart", true); }

  /** Ojo de halcón: true en el fotograma en que se cumple 1 s apuntando (una vez por cada vez que apuntas). */
  hawkeye(aiming: boolean, dt: number): boolean {
    if (!aiming || !this.has("hawkeye")) { this.aimT = 0; this.aimFired = false; return false; }
    this.aimT += dt; if (this.aimFired || this.aimT < ARMOR_FX.hawkeyeAim) return false;
    this.aimFired = true; return this.fire("hawkeye", true);
  }
  /** Radar pasivo: true cada `pingEvery` s. */
  ping(dt: number): boolean {
    if (!this.has("ping")) { this.pingT = 0; return false; }
    this.pingT += dt; if (this.pingT < ARMOR_FX.pingEvery) return false;
    this.pingT = 0; return this.fire("ping", true);
  }
  /** Corona del Arquitecto: ¿deja un holograma esta baja? */
  crown(headKill: boolean) { return headKill && this.has("architectCrown") && this.fire("architectCrown", true); }
  /** Paso fantasma: segundos que un enemigo tiene que verte antes de disparar (0 = al momento, como siempre). */
  spotDelay(crouched: boolean) { return crouched && this.has("ghostStep") ? ARMOR_FX.ghostStepDetect : 0; }
  /** Ojo del Pozo: barras de vida de todos los enemigos cercanos a la vista. */
  get shaftEye() { return this.has("shaftEye"); }

  /** Multiplicadores que se aplican cada fotograma. */
  speedMult() { return 1 + (this.kickoffT > 0 ? ARMOR_FX.kickoffSpeed : 0); }
  rateMult() { return 1 + (this.rofT > 0 ? ARMOR_SET_FX.standard.three.emptyReloadRof : 0); }
  recoilMult(aiming: boolean) { return aiming && this.has("steady") && this.calm >= ARMOR_FX.steadyCalm ? 1 - ARMOR_FX.steadyRecoil : 1; }
  /** Recarga en carrera: la recarga avanza más deprisa al esprintar (no hay penalización de base que quitar). */
  reloadMult(sprinting: boolean) { return sprinting && this.has("runGun") ? 0.75 : 1; }
  /** Pistones Titán: embestida al esprintar. */
  get ram() { return this.has("titanPistons"); }
  get canAirJump() { return this.has("zeroStride"); }
}
