// Jefes propios de las etapas 3, 4, 7 y 9 de la campaña «Into the ProcNet». Lógica PURA (sin three ni DOM) para poder
// probarla con Vitest (tests/stageboss.test.ts): cada jefe tiene 3 fases (66 % y 33 % de vida) y una mecánica que le da
// identidad. Todo ataque se avisa al menos `STAGE.warn` s antes (nada de daño sin aviso) y los avisos no llevan destellos.
//
// - carrion (e3, biolab): masa orgánica. Mientras le quede algún NÓDULO vivo es invulnerable y se regenera; hay que
//   quemar los 3. Suelta vomitorias lentas (charcos avisados en el suelo). Cada fase le vuelven a crecer los nódulos.
// - butcher (e4, labyrinth): verdugo que salta a las paredes (invulnerable). Hay que DERRIBARLO disparándole mientras
//   corre por la pared (acumula `stagger`); al caer queda tendido y recibe el doble. Ataques desde arriba y zarpazos.
// - overcharge (e7, reactor): engendro de energía. Sobrecarga franjas del suelo (avisadas) y solo se apaga (vulnerable)
//   cuando caen sus 3 CONDENSADORES.
// - polymorph (e9, nexus): duplica al jugador en un CLON hostil y cambia de forma (3 formas). Es invulnerable mientras
//   el clon viva; al caer el clon queda expuesto unos segundos antes de rehacerse en otra forma.
//
// Los ángulos van en radianes y en el plano XZ del mundo: `angle` = dirección (cos a, sin a). El que dibuja
// (bossfight.ts) lee el estado para mover mallas y comprobar si el jugador está en la franja o el charco; aquí no hay
// daño al jugador (solo se decide cuándo toca).

export const DEG = Math.PI / 180;

/** Constantes de diseño de los cuatro jefes (segundos, metros, vida). */
export const STAGE = {
  /** Aviso mínimo de cualquier ataque (s). */
  warn: 0.9,
  phase2At: 0.66,
  phase3At: 0.33,
  carrion: {
    hp: 9000, nodules: 3, noduleHp: 900,
    /** Regeneración de la masa por segundo mientras quede algún nódulo vivo (fracción de la vida máxima). */
    regen: 0.012,
    vomitCycle: 4.5, vomitCount: 3, vomitRadius: 2.2, vomitDamage: 14, vomitSpread: 5,
  },
  butcher: {
    hp: 8500, wallEvery: 9, wallClimb: 1, wallRun: 3.2, staggerMax: 900, down: 4,
    clawCycle: 3.6, clawReach: 4.2, clawDamage: 16, slamRadius: 3.4, slamDamage: 28,
  },
  overcharge: {
    hp: 10000, condensers: 3, condenserHp: 1000,
    stripeCycle: 4.2, stripeWidth: 2.2, stripeDamage: 22, stripeSpan: 26,
  },
  polymorph: {
    hp: 9500, cloneHp: 1300, exposed: 5, lungeCycle: 3, lungeReach: 3.2, lungeDamage: 18,
  },
} as const;

export type StageBossKind = "carrion" | "butcher" | "overcharge" | "polymorph";
export const STAGE_BOSS_KINDS: readonly StageBossKind[] = ["carrion", "butcher", "overcharge", "polymorph"];

export type BossPhase = 1 | 2 | 3;
export type BossMode = "idle" | "ground" | "climb" | "wall" | "down";
export type BossAttackKind = "vomit" | "claw" | "slam" | "stripe" | "lunge";

export interface BossSpot { x: number; z: number }

/** Nódulo (carrion) o condensador (overcharge). `angle` = su sitio alrededor del jefe. */
export interface BossPart { alive: boolean; hp: number; max: number; angle: number }

export interface BossAttack {
  kind: BossAttackKind;
  stage: "warn" | "fire";
  t: number;
  /** Dirección del ataque (zarpazo, lunge, vomitoria principal). */
  angle: number;
  /** Vomitorias: charcos donde va a caer. */
  spots: BossSpot[];
  /** Franjas del reactor: centro (m) de cada franja en X, respecto al centro de la arena. */
  lanes: number[];
  /** Radio de la onda del salto. */
  radius: number;
}

export interface StageBossState {
  kind: StageBossKind;
  seed: number; rnd: number;
  /** Segundos de combate. */
  t: number;
  hp: number; maxHp: number;
  phase: BossPhase;
  dead: boolean;
  /** Partes (nódulos o condensadores). */
  parts: BossPart[];
  /** Butcher: dónde está (suelo, subiendo, en la pared o derribado). */
  mode: BossMode;
  /** Butcher: daño acumulado mientras corre por la pared (al llegar a `staggerMax`, cae). */
  stagger: number;
  /** Polymorph: clon vivo (null si no hay) y forma en curso (0..2). */
  clone: BossPart | null;
  form: number;
  attack: BossAttack | null;
  /** Temporizadores: a = ataque principal, b = mecánica propia (derribo/exposición), c = secundario. */
  timers: { a: number; b: number; c: number };
  /** Contador de ataques (para alternar patrones). */
  n: number;
}

export interface StageBossInput {
  /** Daño recibido por el cuerpo desde el paso anterior (ya filtrado por invulnerabilidad). */
  damageBody?: number;
  /** Daño recibido por cada parte (nódulos/condensadores). */
  partDamage?: readonly { index: number; amount: number }[];
  /** Daño recibido por el clon del polymorph. */
  cloneDamage?: number;
  /** Posición del jugador en el suelo (para orientar ataques y colocar charcos/franjas). */
  player?: BossSpot;
  /**
   * Posición del jefe en el mismo sistema de coordenadas que `player` (mundo). El zarpazo y la embestida apuntan
   * del jefe al jugador (`player − boss`); si falta, se toma el origen (0, 0), que solo vale con coordenadas relativas.
   * En producción bossfight.ts debe pasar `{ x: body.group.position.x, z: body.group.position.z }`.
   */
  boss?: BossSpot;
}

export type StageBossEvent =
  | { type: "phase"; n: 2 | 3 }
  | { type: "attack"; kind: BossAttackKind; stage: "warn" | "fire"; angle: number; spots: BossSpot[]; lanes: number[]; radius: number }
  | { type: "part"; i: number; broken: boolean }
  | { type: "partsRespawn"; count: number }
  | { type: "down" }
  | { type: "up" }
  | { type: "form"; n: number }
  | { type: "clone"; alive: boolean; hp: number }
  | { type: "dead" };

export type StageBossStepResult = { state: StageBossState; events: StageBossEvent[] };

export const wrapAngle = (a: number) => { const T = Math.PI * 2, r = a % T; return r < 0 ? r + T : r; };

/** Generador congruente lineal: el mismo estado de partida da la misma secuencia. */
function nextRnd(s: StageBossState): number {
  s.rnd = (Math.imul(s.rnd, 1664525) + 1013904223) >>> 0;
  return s.rnd / 4294967296;
}

function partsFor(kind: StageBossKind): BossPart[] {
  if (kind === "carrion") {
    return Array.from({ length: STAGE.carrion.nodules }, (_, i) => ({
      alive: true, hp: STAGE.carrion.noduleHp, max: STAGE.carrion.noduleHp,
      angle: wrapAngle((i / STAGE.carrion.nodules) * Math.PI * 2 + Math.PI / 6),
    }));
  }
  if (kind === "overcharge") {
    return Array.from({ length: STAGE.overcharge.condensers }, (_, i) => ({
      alive: true, hp: STAGE.overcharge.condenserHp, max: STAGE.overcharge.condenserHp,
      angle: wrapAngle((i / STAGE.overcharge.condensers) * Math.PI * 2),
    }));
  }
  return [];
}

/** Estado inicial: partes ya colocadas y el primer ataque programado. */
export function newStageBoss(kind: StageBossKind, seed = 1, maxHp?: number): StageBossState {
  const base = kind === "carrion" ? STAGE.carrion.hp
    : kind === "butcher" ? STAGE.butcher.hp
      : kind === "overcharge" ? STAGE.overcharge.hp : STAGE.polymorph.hp;
  const hp = Math.max(1, maxHp ?? base);
  const s: StageBossState = {
    kind, seed: seed >>> 0, rnd: (seed >>> 0) || 1,
    t: 0, hp, maxHp: hp, phase: 1, dead: false, parts: [],
    mode: kind === "butcher" ? "ground" : "idle", stagger: 0,
    clone: null, form: 0, attack: null,
    timers: { a: 0, b: 0, c: 0 }, n: 0,
  };
  s.parts = partsFor(kind);
  if (kind === "butcher") s.timers.a = STAGE.butcher.clawCycle - 1;
  if (kind === "overcharge") s.timers.a = STAGE.overcharge.stripeCycle - 1;
  if (kind === "carrion") s.timers.a = 1.2;
  if (kind === "polymorph") {
    s.clone = { alive: true, hp: STAGE.polymorph.cloneHp, max: STAGE.polymorph.cloneHp, angle: 0 };
    s.timers.a = STAGE.polymorph.lungeCycle - 0.8;
  }
  return s;
}

const cloneState = (s: StageBossState): StageBossState => ({
  ...s, parts: s.parts.map((p) => ({ ...p })), clone: s.clone ? { ...s.clone } : null,
  attack: s.attack ? { ...s.attack, spots: s.attack.spots.map((p) => ({ ...p })), lanes: [...s.attack.lanes] } : null,
  timers: { ...s.timers },
});

/** ¿El cuerpo recibe daño ahora? (si no, las balas hacen chispas pero no bajan la vida). */
export function stageBossInvulnerable(s: StageBossState): boolean {
  if (s.dead) return true;
  switch (s.kind) {
    case "carrion": return s.parts.some((p) => p.alive);
    case "butcher": return s.mode === "climb" || s.mode === "wall";
    case "overcharge": return s.parts.some((p) => p.alive);
    case "polymorph": return !!s.clone?.alive;
    default: return false;
  }
}

/** Multiplicador de daño al cuerpo en este instante (el butcher tendido recibe el doble). */
export function stageBossDamageScale(s: StageBossState): number {
  if (stageBossInvulnerable(s)) return 0;
  return s.kind === "butcher" && s.mode === "down" ? 2 : 1;
}

/** Altura del cuerpo (m) sobre el suelo: el butcher sube a la pared y el carrion flota un poco. */
export function stageBossHeight(s: StageBossState): number {
  if (s.kind === "butcher") return s.mode === "wall" ? 3.2 : s.mode === "climb" ? 1.6 : 0;
  return 0;
}

/**
 * ¿El punto está dentro de la franja `lane` (centro en X respecto al centro de la arena)? La franja se dibuja a lo
 * largo de Z (bossfight.ts: `groundStripe(ancho, 2·radius)`, sin rotar), así que también se limita en Z: `pz` y `cz`
 * son la Z del jugador y la del centro de la sala, y `span` el largo total dibujado (el aviso usa 2·radius).
 */
export function inStripe(
  px: number, cx: number, lane: number,
  width = STAGE.overcharge.stripeWidth,
  pz = 0, cz = 0, span = STAGE.overcharge.stripeSpan,
): boolean {
  return Math.abs(px - (cx + lane)) <= width / 2 && Math.abs(pz - cz) <= span / 2;
}

/** Ángulo del jefe al jugador; sin `boss` se toma el origen (coordenadas relativas, comportamiento anterior). */
function aimAngle(s: StageBossState, input: StageBossInput): number {
  if (!input.player) return wrapAngle(nextRnd(s) * Math.PI * 2);
  const b = input.boss ?? { x: 0, z: 0 };
  return wrapAngle(Math.atan2(input.player.z - b.z, input.player.x - b.x));
}

/** Charcos de una vomitoria alrededor del jugador (deterministas con la semilla del estado). */
function vomitSpots(s: StageBossState, player: BossSpot | undefined, count: number): BossSpot[] {
  const p = player ?? { x: 0, z: 0 };
  const spots: BossSpot[] = [];
  for (let i = 0; i < count; i++) {
    const a = nextRnd(s) * Math.PI * 2, r = i === 0 ? 0 : nextRnd(s) * STAGE.carrion.vomitSpread;
    spots.push({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r });
  }
  return spots;
}

function startAttack(s: StageBossState, kind: BossAttackKind, ev: StageBossEvent[], extra: Partial<BossAttack> = {}) {
  const a: BossAttack = {
    kind, stage: "warn", t: 0, angle: wrapAngle(nextRnd(s) * Math.PI * 2),
    spots: [], lanes: [], radius: 0, ...extra,
  };
  s.attack = a; s.n++;
  ev.push({ type: "attack", kind, stage: "warn", angle: a.angle, spots: a.spots, lanes: a.lanes, radius: a.radius });
}

function fireAttack(s: StageBossState, ev: StageBossEvent[]) {
  const a = s.attack!;
  a.stage = "fire"; a.t = 0;
  ev.push({ type: "attack", kind: a.kind, stage: "fire", angle: a.angle, spots: a.spots, lanes: a.lanes, radius: a.radius });
}

/** ¿La fase ha cambiado? Aplica el cambio de fase y sus consecuencias (partes nuevas, forma nueva…). */
function phaseCheck(s: StageBossState, ev: StageBossEvent[]) {
  const f = s.hp / s.maxHp;
  const want: BossPhase = f <= STAGE.phase3At ? 3 : f <= STAGE.phase2At ? 2 : 1;
  if (s.phase >= want) return;
  // Un golpe que cruza el 66 % y el 33 % avisa de las dos fases (2 y luego 3) en orden, pero las consecuencias
  // (partes, forma, clon) se aplican UNA sola vez con la fase final alcanzada: si se respawnearan en cada vuelta,
  // bossfight recibiría dos `partsRespawn` y el primer lote quedaría vivo sin dueño en la sala y bloquearía el clear.
  for (let n = s.phase + 1; n <= want; n++) ev.push({ type: "phase", n: n as 2 | 3 });
  const n = want;
  s.phase = n;
  s.attack = null;
  if (s.kind === "carrion" || s.kind === "overcharge") {
    // Vuelven a crecer los nódulos / se reinstalan condensadores (con menos vida cada vez)
    const scale = n === 2 ? 0.7 : 0.5;
    s.parts = partsFor(s.kind).map((p) => ({ ...p, hp: p.max = Math.round(p.max * scale), alive: true }));
    ev.push({ type: "partsRespawn", count: s.parts.length });
  } else if (s.kind === "polymorph") {
    s.form = n === 2 ? 1 : 2;
    ev.push({ type: "form", n: s.form });
    if (!s.clone?.alive) {
      s.clone = { alive: true, hp: Math.round(STAGE.polymorph.cloneHp * (n === 2 ? 1.15 : 1.3)), max: 0, angle: 0 };
      s.clone.max = s.clone.hp;
      ev.push({ type: "clone", alive: true, hp: s.clone.hp });
    }
  } else if (s.kind === "butcher") {
    // Más rápido y sube a la pared más a menudo (el `wallEvery` se aplica en el temporizador)
    s.timers.c = 0;
  }
}

/**
 * Un paso de la máquina de estados. Devuelve un estado nuevo (no muta el de entrada) y los eventos de este paso.
 */
export function stageBossStep(state: StageBossState, dt: number, input: StageBossInput = {}): StageBossStepResult {
  const s = cloneState(state), ev: StageBossEvent[] = [];
  if (s.dead || !(dt > 0)) return { state: s, events: ev };
  s.t += dt;

  // ---- Daño a las partes (nódulos/condensadores)
  for (const hit of input.partDamage ?? []) {
    const p = s.parts[hit.index];
    if (!p?.alive || !(hit.amount > 0)) continue;
    p.hp = Math.max(0, p.hp - hit.amount);
    if (p.hp <= 0) { p.alive = false; ev.push({ type: "part", i: hit.index, broken: true }); }
  }

  // ---- Daño al clon (polymorph): al caer, el jefe queda expuesto
  if (s.kind === "polymorph" && s.clone?.alive && input.cloneDamage && input.cloneDamage > 0) {
    s.clone.hp = Math.max(0, s.clone.hp - input.cloneDamage);
    if (s.clone.hp <= 0) {
      s.clone.alive = false; s.timers.b = STAGE.polymorph.exposed; s.attack = null;
      ev.push({ type: "clone", alive: false, hp: 0 });
    }
  }

  // ---- Mecánicas propias que corren antes del daño al cuerpo
  if (s.kind === "carrion") {
    // Se regenera mientras quede algún nódulo vivo (quemarlos todos lo deja indefenso)
    if (s.parts.some((p) => p.alive) && s.hp < s.maxHp) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * STAGE.carrion.regen * dt);
  } else if (s.kind === "butcher") {
    // En la pared acumula derribo con el daño recibido; al llegar al umbral cae
    if (s.mode === "wall" && input.damageBody && input.damageBody > 0) {
      s.stagger += input.damageBody;
      if (s.stagger >= STAGE.butcher.staggerMax) {
        s.stagger = 0; s.mode = "down"; s.timers.b = STAGE.butcher.down; s.attack = null;
        ev.push({ type: "down" });
      }
    }
  }

  // ---- Daño al cuerpo (ya filtrado por invulnerabilidad; el llamado puede pasar el daño bruto)
  if (input.damageBody && input.damageBody > 0) {
    const scale = s.kind === "butcher" && (s.mode === "climb" || s.mode === "wall" || state.mode === "wall") ? 0 : stageBossDamageScale(s);
    if (scale > 0) s.hp = Math.max(0, s.hp - input.damageBody * scale);
  }
  phaseCheck(s, ev); // (antes de declarar la muerte: a vida 0 la fase final también se alcanza y se avisa)

  if (s.hp <= 0) {
    s.hp = 0; s.dead = true; s.attack = null;
    ev.push({ type: "dead" });
    return { state: s, events: ev };
  }

  // ---- Ataque en curso
  if (s.attack) {
    const a = s.attack;
    a.t += dt;
    if (a.stage === "warn" && a.t >= STAGE.warn) fireAttack(s, ev);
    else if (a.stage === "fire") {
      const dur = a.kind === "vomit" ? 0.35 : a.kind === "stripe" ? 0.5 : a.kind === "slam" ? 0.25 : 0.3;
      if (a.t >= dur) s.attack = null;
    }
  }

  // ---- Ritmo de cada jefe (un ataque a la vez)
  s.timers.a += dt;
  if (s.kind === "carrion") {
    const cycle = STAGE.carrion.vomitCycle - (s.phase - 1) * 0.8;
    if (!s.attack && s.timers.a >= cycle) {
      s.timers.a = 0;
      const count = STAGE.carrion.vomitCount + (s.phase - 1);
      startAttack(s, "vomit", ev, { spots: vomitSpots(s, input.player, count), radius: STAGE.carrion.vomitRadius });
    }
  } else if (s.kind === "butcher") {
    if (s.mode === "ground") {
      const cycle = STAGE.butcher.clawCycle - (s.phase - 1) * 0.4;
      if (!s.attack && s.timers.a >= cycle) {
        s.timers.a = 0;
        startAttack(s, "claw", ev, { angle: aimAngle(s, input), radius: STAGE.butcher.clawReach });
      }
      // Sube a la pared cada `wallEvery` (menos en fases altas)
      s.timers.c += dt;
      const every = STAGE.butcher.wallEvery - (s.phase - 1) * 1.4;
      if (!s.attack && s.timers.c >= every) { s.timers.c = 0; s.mode = "climb"; s.timers.b = STAGE.butcher.wallClimb; }
    } else if (s.mode === "climb") {
      s.timers.b -= dt;
      if (s.timers.b <= 0) { s.mode = "wall"; s.stagger = 0; s.timers.b = STAGE.butcher.wallRun + (s.phase - 1) * 0.5; }
    } else if (s.mode === "wall") {
      s.timers.b -= dt;
      if (s.timers.b <= 0) {
        // Salta desde arriba: aviso en el suelo y golpe en área
        s.mode = "ground";
        if (!s.attack) startAttack(s, "slam", ev, { radius: STAGE.butcher.slamRadius });
        ev.push({ type: "up" });
      }
    } else if (s.mode === "down") {
      s.timers.b -= dt;
      if (s.timers.b <= 0) { s.mode = "ground"; s.timers.a = 0; }
    }
  } else if (s.kind === "overcharge") {
    const cycle = STAGE.overcharge.stripeCycle - (s.phase - 1) * 0.5;
    if (!s.attack && s.timers.a >= cycle) {
      s.timers.a = 0;
      const lanes = [0];
      if (s.phase >= 2) lanes.push(1);
      if (s.phase >= 3) lanes.push(-1);
      startAttack(s, "stripe", ev, { lanes });
    }
  } else if (s.kind === "polymorph") {
    if (s.timers.b > 0) {
      s.timers.b = Math.max(0, s.timers.b - dt);
      if (s.timers.b === 0) {
        s.clone = { alive: true, hp: Math.round(STAGE.polymorph.cloneHp * (1 + 0.15 * s.form)), max: 0, angle: 0 };
        s.clone.max = s.clone.hp;
        s.form = (s.form + 1) % 3;
        ev.push({ type: "clone", alive: true, hp: s.clone.hp });
        ev.push({ type: "form", n: s.form });
      }
    } else if (s.clone?.alive) {
      const cycle = STAGE.polymorph.lungeCycle - (s.phase - 1) * 0.3;
      if (!s.attack && s.timers.a >= cycle) {
        s.timers.a = 0;
        startAttack(s, "lunge", ev, { angle: aimAngle(s, input), radius: STAGE.polymorph.lungeReach });
      }
    }
  }
  return { state: s, events: ev };
}

/** Nombre del texto i18n del jefe. */
export const stageBossNameKey = (kind: StageBossKind) => `dummy.${kind}`;