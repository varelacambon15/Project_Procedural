// Efectos de armadura en juego (22b): temporizadores y decisiones puras, sin three ni DOM.
// main.ts le pasa lo que ocurre (daño, bajas, deslizamiento, aterrizaje, recarga, súper llena, apuntar, agacharse) y
// aplica lo que devuelve; lo que se ve (marcas, pulso del radar, holograma) lo dibuja armorvis.ts.
import { ARMOR_FX, ARMOR_SET_FX, SHIELD, type ArmorTotals, type DamageElement } from "./armor";

/** Escudo unificado del jugador (espec 16-12): absorbe el daño bruto antes de la reducción de armadura,
 *  silencia `delay` s tras cada golpe recibido (escudo o vida) y recupera `rate`/s hasta el tope de las piezas.
 *  Lógica pura, sin three ni DOM; main.ts la alimenta y pinta el HUD. */
export class PlayerShield {
  /** Tope: suma de los `shieldMax` de las piezas puestas; 0 = sin escudo ni barra. */ cap = 0;
  /** Puntos actuales; solo el temporal de `lastStand` puede superar el tope, y mientras dure. */ value = 0;
  /** Capturas/revisión: si es true no regenera ni caduca el temporal (los golpes siguen absorbiéndose). */ freeze = false;
  private delay = SHIELD.delay; private rate = SHIELD.rate; private tempT = 0; private sinceHit = 99;
  /** Cambia el equipo puesto: con 0 se vacía; al estrenar escudo (estaba a 0) se llena; si baja el tope, se recorta. */
  configure(cap: number, delay: number, rate: number) {
    this.delay = delay; this.rate = rate;
    if (cap === this.cap) return;
    const estabaVacio = this.cap <= 0;
    this.cap = cap;
    if (cap <= 0) { this.value = 0; this.tempT = 0; return; }
    if (estabaVacio || this.value === 0) this.value = cap;
    else if (this.value > cap && this.tempT <= 0) this.value = cap;
  }
  /** Daño entrante (bruto): devuelve lo que pasa a vida tras absorber el escudo lo que pueda. */
  hurt(raw: number): number {
    if (raw <= 0 || this.cap <= 0) return raw;
    const a = Math.min(this.value, raw); this.value -= a; this.sinceHit = 0;
    return raw - a;
  }
  /** `lastStand` (16-12): suma temporal al escudo actual; puede superar el tope solo mientras dure. */
  lastStand(n: number, time: number) {
    if (n <= 0 || this.cap <= 0) return; // (sin piezas que den escudo no hay dónde sumar el temporal: evita los 40 fantasma)
    this.value += n; this.tempT = Math.max(this.tempT, time);
  }
  tick(dt: number) {
    if (this.cap <= 0 || this.freeze) return;
    this.sinceHit += dt;
    if (this.tempT > 0) { this.tempT -= dt; if (this.tempT <= 0 && this.value > this.cap) this.value = this.cap; }
    if (this.sinceHit >= this.delay && this.value < this.cap) this.value = Math.min(this.cap, this.value + this.rate * dt);
  }
  /** Vida reiniciada (muerte o combate nuevo): el escudo vuelve a su tope. */
  refill() { this.value = this.cap; this.tempT = 0; this.sinceHit = 99; }
}

export type HurtKind = "melee" | "orb" | "explosive";
export interface HurtResult {
  /** Daño que llega al jugador tras los efectos. */ dmg: number;
  /** Escudo de emergencia recién activado. */ lastStand?: boolean;
  /** `lastStand`: puntos que llegan al escudo unificado tras absorber el golpe (16-12). */ tempShield?: number;
  /** Espejo Negro: la bala vuelve al tirador con este daño. */ reflect?: number;
  /** Placa reactiva: empujón alrededor del jugador (radio en m). */ push?: number;
  /** Disipador: el fuego o la explosión recarga una granada. */ nadeCharge?: boolean;
}

export class ArmorFx {
  t: ArmorTotals | null = null;
  private has = (id: string) => !!this.t && ((this.t.epics as string[]).includes(id) || (this.t.legendaries as string[]).includes(id));
  /** Enfriamiento de Escudo de emergencia (los puntos viven en PlayerShield, 16-12). */ private lastStandCd = 0;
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
    this.burst = this.burst.filter((b) => this.now - b.at <= 1);
  }

  /** Daño recibido (ya con la reducción de la armadura). `hpFrac` = vida antes del golpe (0..1). `rnd` para el Espejo Negro. `element` = fuego/descarga si se conoce. */
  hurt(dmg: number, kind: HurtKind, hpFrac: number, hpMax: number, rnd: number, element?: DamageElement): HurtResult {
    const r: HurtResult = { dmg };
    if (dmg <= 0) return r;
    this.calm = 0;
    if (kind === "orb" && this.has("blackMirror") && rnd < ARMOR_FX.mirrorChance) { r.reflect = dmg; r.dmg = 0; this.fire("blackMirror", 0); return r; }
    if (this.guardT > 0) r.dmg *= 1 - ARMOR_SET_FX.heavy.three.burstGuard;
    if (kind === "explosive" && this.has("reactivePlate")) r.push = this.fire("reactivePlate", ARMOR_FX.reactiveRadius);
    if ((kind === "explosive" || element === "fire") && this.has("heatsink")) r.nadeCharge = this.fire("heatsink", true); // (texto: el fuego recarga la granada; la explosión se conserva como antes)
    const after = hpFrac - r.dmg / Math.max(1, hpMax);
    if (this.has("lastStand") && this.lastStandCd <= 0 && after < ARMOR_FX.lastStandAt) {
      this.lastStandCd = ARMOR_FX.lastStandCd; r.lastStand = this.fire("lastStand", true);
      // El escudo nace con el golpe que lo dispara: absorbe lo que hace falta para no bajar del umbral
      // y lo demás se suma al escudo unificado como temporal de 3 s (16-12).
      const over = Math.max(0, (ARMOR_FX.lastStandAt - after) * hpMax), a = Math.min(ARMOR_FX.lastStandShield, over);
      r.dmg -= a; r.tempShield = ARMOR_FX.lastStandShield - a;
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
