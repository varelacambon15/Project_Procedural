// Jefe final de la campaña (tarea 3, fase d): «El Núcleo». Lógica PURA (sin three ni DOM) para poder probarla con
// Vitest (tests/coreboss.test.ts): una esfera blindada flotante con módulos que orbitan a su alrededor. Mientras quede
// un módulo el núcleo es invulnerable; al caer el último se abre (pétalos) y empieza a recibir daño. Todo ataque se
// avisa al menos `CORE.warn` s antes (nada de daño sin aviso): láser que barre 180°, onda de choque con un hueco que
// gira 90° cada vez, e invocaciones. En la fase 3 vuelven dos módulos y alterna láser doble y onda.
//
// Los ángulos van en radianes y en el plano XZ del mundo: `angle` = dirección (cos a, sin a). El que dibuja (waves.ts)
// lee el estado para mover mallas y comprobar si el jugador está en el haz o en el anillo; aquí no hay daño al jugador.

export const DEG = Math.PI / 180;

/** Constantes de diseño del jefe (segundos, metros, radianes). */
export const CORE = {
  maxHp: 12000,
  /**
   * Esfera: radio y altura del centro en cada fase (encargo 65c, medido con tools/capture/jefe.mjs y máscara de
   * píxeles). El GLB mide Ø 2,44 m (radio 1,22). Los pétalos abiertos (1,7 rad ≈ 97°) bajan 2,125 m bajo el centro:
   * con el balanceo (±0,18 m) hay que dejar el centro a ≥2,655 m para que la punta más baja quede a ≥0,35 m del suelo
   * (el estado abierto existe ya en la fase 1, antes de bajar la vida al 66 %). El techo de las salas es room.h de
   * raidgen.ts (9–11 m; los 4,2 m de CH son la altura de las puertas), así que la fase cerrada (pétalos a +1,2 m)
   * queda muy lejos de él. 2,72 → 2,67 conserva el descenso al entrar en la fase 2.
   */
  radius: 1.2, centreHigh: 2.72, centreLow: 2.67,
  /** Módulos: cuántos, vida, órbita, desfase de disparo y cadencia. */
  modules: 4, moduleHp: 700, moduleOrbit: 4, moduleHeight: 1.8,
  moduleSpin: 25 * DEG, moduleFireEvery: 2.5, moduleFirstFire: 0.9,
  /** Vida que abre la fase 2 y la fase 3 (fracción de la vida máxima). */
  openAt: 0.66, phase3At: 0.33,
  /** Aviso mínimo de cualquier ataque (s) y del láser. */
  warn: 1, laserWarn: 1, laserCycle: 9, laserSweep: Math.PI, laserRate: 45 * DEG,
  /** Onda de choque: aviso, ciclo, hueco, velocidad del frente y alcance máximo. */
  waveWarn: 1, waveCycle: 6, waveGap: 50 * DEG, waveSpeed: 9, waveMax: 26,
  /** Fase 2: invoca enemigos. */
  summonEvery: 15, summonCount: 3,
  /** Fase 3: vuelven los módulos (más flojos) y alterna los dos ataques cada `phase3Cycle`. */
  phase3Modules: 2, phase3ModuleHp: 350, phase3Cycle: 7,
} as const;

export type CorePhase = 1 | 2 | 3;
export type CoreAttackKind = "laser" | "wave";

export interface CoreModuleState { alive: boolean; hp: number; max: number; angle: number; fireT: number }

export interface CoreAttack {
  kind: CoreAttackKind; stage: "warn" | "fire"; t: number;
  /** Láser: ángulo de partida, barrido y sentido. Onda: dirección del hueco. */
  angle: number; sweep: number; dir: 1 | -1; beams: number;
  /** Onda: ancho del hueco, radio actual del frente y alcance máximo. */
  gap: number; radius: number; max: number;
}

export interface CoreBossState {
  seed: number; rnd: number;
  /** Segundos de combate. */
  t: number;
  hp: number; maxHp: number;
  phase: CorePhase;
  /** Pétalos abiertos y núcleo vulnerable (el último módulo ha caído). */
  open: boolean;
  modules: CoreModuleState[];
  attack: CoreAttack | null;
  /** Temporizadores de los ataques de la fase en curso. */
  laserT: number; waveT: number; summonT: number; altT: number;
  /** Fase 3: al siguiente ataque le toca láser (si no, onda). */
  altLaser: boolean;
  /** Dirección del hueco de la próxima onda (gira 90° cada vez) y número de ondas. */
  waveAngle: number; waveN: number;
  dead: boolean;
}

export interface CoreBossInput {
  /** Daño recibido por el núcleo desde el paso anterior (se ignora si es invulnerable). */
  damageCore?: number;
  /** Daño recibido por cada módulo (índice según `state.modules`). */
  moduleDamage?: readonly { index: number; amount: number }[];
}

export type CoreEvent =
  | { type: "modulesSpawn"; count: number; hp: number }
  | { type: "open" }
  | { type: "phase"; n: 2 | 3 }
  | { type: "laserWarn"; angle: number; sweep: number; dir: 1 | -1; beams: number }
  | { type: "laserFire"; angle: number; sweep: number; dir: 1 | -1; beams: number }
  | { type: "waveWarn"; angle: number; gap: number }
  | { type: "waveFire"; angle: number; gap: number; speed: number; radius: number }
  | { type: "summon"; n: number }
  | { type: "moduleFire"; i: number; angle: number }
  | { type: "dead" };

export type CoreStepResult = { state: CoreBossState; events: CoreEvent[] };

/** Ángulo normalizado a [0, 2π). */
export const wrapAngle = (a: number) => { const T = Math.PI * 2, r = a % T; return r < 0 ? r + T : r; };

/** Generador congruente lineal: el mismo estado de partida da la misma secuencia (repeticiones iguales). */
function nextRnd(s: CoreBossState): number {
  s.rnd = (Math.imul(s.rnd, 1664525) + 1013904223) >>> 0;
  return s.rnd / 4294967296;
}

/** Estado inicial: los 4 módulos ya en órbita y el láser programado. */
export function newCoreBoss(seed = 1, maxHp: number = CORE.maxHp): CoreBossState {
  const s: CoreBossState = {
    seed: seed >>> 0, rnd: (seed >>> 0) || 1,
    t: 0, hp: Math.max(1, maxHp), maxHp: Math.max(1, maxHp),
    phase: 1, open: false, modules: [], attack: null,
    laserT: CORE.laserCycle - 3, waveT: 0, summonT: 0, altT: 0, altLaser: true,
    waveAngle: 0, waveN: 0, dead: false,
  };
  const off = nextRnd(s) * Math.PI * 2;
  s.modules = Array.from({ length: CORE.modules }, (_, i) => ({
    alive: true, hp: CORE.moduleHp, max: CORE.moduleHp,
    angle: wrapAngle(off + (i / CORE.modules) * Math.PI * 2),
    fireT: CORE.moduleFirstFire + (i * CORE.moduleFireEvery) / CORE.modules,
  }));
  return s;
}

const cloneState = (s: CoreBossState): CoreBossState => ({ ...s, modules: s.modules.map((m) => ({ ...m })), attack: s.attack ? { ...s.attack } : null });

/** ¿El núcleo es invulnerable? Sí mientras esté cerrado y quede algún módulo vivo (fase 1). */
export const coreBossInvulnerable = (s: CoreBossState) => !s.open && s.phase === 1 && s.modules.some((m) => m.alive);

/** Altura del centro del núcleo (baja al entrar en la fase 2). */
export const coreBossCentreY = (s: CoreBossState) => (s.phase === 1 ? CORE.centreHigh : CORE.centreLow);

/** Ángulo hacia el que apunta un haz del láser en este instante (barre `sweep` rad a `laserRate`). */
export const coreLaserAngle = (a: CoreAttack) => wrapAngle(a.angle + a.dir * Math.min(a.sweep, a.t * CORE.laserRate));

/** Radio del frente de la onda. */
export const coreWaveRadius = (a: CoreAttack) => a.radius;

/** Distancia (m) de un punto del suelo a la semirrecta del haz que sale del centro hacia `angle`. */
export function coreLaserDistance(px: number, pz: number, cx: number, cz: number, angle: number, length: number): number {
  const dx = px - cx, dz = pz - cz, c = Math.cos(angle), s = Math.sin(angle);
  const along = dx * c + dz * s;
  if (along < 0.4 || along > length) return Infinity;
  return Math.abs(-dx * s + dz * c);
}

/** ¿Un punto del suelo está en el hueco de la onda (y por tanto a salvo)? */
export function coreInGap(px: number, pz: number, cx: number, cz: number, angle: number, gap: number): boolean {
  const dx = px - cx, dz = pz - cz;
  if (Math.hypot(dx, dz) < 1e-3) return true;
  const da = Math.abs(Math.atan2(Math.sin(Math.atan2(dz, dx) - angle), Math.cos(Math.atan2(dz, dx) - angle)));
  return da <= gap / 2;
}

function startLaser(s: CoreBossState, beams: number, ev: CoreEvent[]) {
  const dir: 1 | -1 = nextRnd(s) < 0.5 ? 1 : -1;
  const angle = wrapAngle(nextRnd(s) * Math.PI * 2);
  s.attack = { kind: "laser", stage: "warn", t: 0, angle, sweep: CORE.laserSweep, dir, beams, gap: 0, radius: 0, max: 0 };
  ev.push({ type: "laserWarn", angle, sweep: CORE.laserSweep, dir, beams });
}

function startWave(s: CoreBossState, ev: CoreEvent[]) {
  // (el hueco gira 90° en el mismo sentido cada vez: el patrón se aprende y se puede anticipar)
  s.waveAngle = wrapAngle(s.waveAngle + Math.PI / 2); s.waveN++;
  s.attack = { kind: "wave", stage: "warn", t: 0, angle: s.waveAngle, sweep: 0, dir: 1, beams: 0, gap: CORE.waveGap, radius: 0, max: CORE.waveMax };
  ev.push({ type: "waveWarn", angle: s.waveAngle, gap: CORE.waveGap });
}

/**
 * Un paso de la máquina de estados. Devuelve un estado nuevo (no muta el de entrada) y los eventos de este paso:
 * `laserWarn`/`laserFire`, `waveWarn`/`waveFire`, `summon`, `moduleFire`, `modulesSpawn`, `open`, `phase` y `dead`.
 */
export function coreBossStep(state: CoreBossState, dt: number, input: CoreBossInput = {}): CoreStepResult {
  const s = cloneState(state), ev: CoreEvent[] = [];
  if (s.dead || !(dt > 0)) return { state: s, events: ev };
  s.t += dt;

  // ---- Daño a los módulos (mientras el núcleo está cerrado se les puede disparar)
  for (const hit of input.moduleDamage ?? []) {
    const m = s.modules[hit.index];
    if (!m?.alive || !(hit.amount > 0)) continue;
    m.hp = Math.max(0, m.hp - hit.amount);
    if (m.hp <= 0) m.alive = false;
  }
  if (s.phase === 1 && !s.open && s.modules.length > 0 && !s.modules.some((m) => m.alive)) {
    s.open = true; s.attack = null;
    ev.push({ type: "open" });
  }

  // ---- Daño al núcleo: solo si está abierto
  if (!coreBossInvulnerable(s) && input.damageCore && input.damageCore > 0) s.hp = Math.max(0, s.hp - input.damageCore);

  // ---- Fase según la vida que le queda (secuencial y antes de la muerte: a vida 0 la fase final también se alcanza)
  const f = s.hp / s.maxHp, want: CorePhase = f <= CORE.phase3At ? 3 : f <= CORE.openAt ? 2 : 1;
  while (s.phase < want) {
    const n = (s.phase + 1) as 2 | 3;
    s.phase = n; s.open = true; s.attack = null;
    ev.push({ type: "phase", n });
    if (n === 2) { s.waveT = CORE.waveCycle - 1.5; s.summonT = 0; }
    else {
      s.altT = CORE.phase3Cycle - 2; s.altLaser = true;
      s.modules = Array.from({ length: CORE.phase3Modules }, (_, i) => ({
        alive: true, hp: CORE.phase3ModuleHp, max: CORE.phase3ModuleHp,
        angle: wrapAngle(s.waveAngle + Math.PI * i), fireT: CORE.moduleFirstFire + i * 0.7,
      }));
      ev.push({ type: "modulesSpawn", count: CORE.phase3Modules, hp: CORE.phase3ModuleHp });
    }
  }
  if (s.hp <= 0) { s.hp = 0; s.dead = true; s.attack = null; ev.push({ type: "dead" }); return { state: s, events: ev }; }

  // ---- Los módulos vivos giran en órbita (25°/s) y disparan uno detrás de otro
  s.modules.forEach((m, i) => {
    if (!m.alive) return;
    m.angle = wrapAngle(m.angle + CORE.moduleSpin * dt);
    m.fireT -= dt;
    if (m.fireT <= 0) { m.fireT += CORE.moduleFireEvery; ev.push({ type: "moduleFire", i, angle: m.angle }); }
  });

  // ---- Ataque en curso: aviso y luego ejecución
  if (s.attack) {
    const a = s.attack;
    a.t += dt;
    if (a.stage === "warn") {
      if (a.t >= CORE.warn) {
        a.stage = "fire"; a.t = 0;
        ev.push(a.kind === "laser"
          ? { type: "laserFire", angle: a.angle, sweep: a.sweep, dir: a.dir, beams: a.beams }
          : { type: "waveFire", angle: a.angle, gap: a.gap, speed: CORE.waveSpeed, radius: 0 });
      }
    } else if (a.kind === "laser") {
      if (a.t * CORE.laserRate >= a.sweep) s.attack = null;
    } else {
      a.radius = Math.min(a.max, a.t * CORE.waveSpeed);
      if (a.radius >= a.max) s.attack = null;
    }
  }

  // ---- Ritmo de cada fase (un ataque a la vez)
  if (s.phase === 1) {
    s.laserT += dt;
    if (!s.attack && s.laserT >= CORE.laserCycle) { s.laserT = 0; startLaser(s, 1, ev); }
  } else if (s.phase === 2) {
    s.waveT += dt; s.summonT += dt;
    if (!s.attack && s.waveT >= CORE.waveCycle) { s.waveT = 0; startWave(s, ev); }
    if (s.summonT >= CORE.summonEvery) { s.summonT -= CORE.summonEvery; ev.push({ type: "summon", n: CORE.summonCount }); }
  } else {
    s.altT += dt;
    if (!s.attack && s.altT >= CORE.phase3Cycle) {
      s.altT = 0;
      if (s.altLaser) startLaser(s, 2, ev); else startWave(s, ev);
      s.altLaser = !s.altLaser;
    }
  }
  return { state: s, events: ev };
}
