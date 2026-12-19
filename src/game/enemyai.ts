// Lógica pura de los enemigos nuevos (tarea 2): sin three ni DOM, para probarla con Vitest (tests/enemyai.test.ts).
// Sabueso: rodea al jugador por un flanco y se abalanza con aviso. Dron reparador: elige al aliado más herido.
// Centinela: gira despacio (se le puede rodear para esquivar su escudo) y carga cada disparo con aviso.

export type P2 = { x: number; z: number };

/**
 * Punto al que corre un sabueso: lejos, no va en línea recta sino abierto hacia un flanco (`side` = ±1), tanto más
 * cuanto más lejos está; a menos de `close` m va casi directo (solo 0,8 m de lado).
 */
export function flankPoint(self: P2, target: P2, side: number, close = 5): P2 {
  const dx = target.x - self.x, dz = target.z - self.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: target.x, z: target.z };
  // perpendicular a la línea que les une, del lado elegido (cerca, solo un poco: dos sabuesos no acaban en el mismo
  // sitio, cada uno muerde por su lado)
  const px = -dz / d * side, pz = dx / d * side, off = d <= close ? Math.min(0.8, d * 0.2) : Math.min(4.5, 0.8 + (d - close) * 0.45);
  return { x: target.x + px * off, z: target.z + pz * off };
}

/** Candidato a curar: posición, vida perdida (0..1), si vive y si es el propio curador. */
export interface HealCand { x: number; z: number; hurt: number; alive: boolean; self?: boolean }
/** Índice del aliado que cura un reparador (o un médico): vivo, herido (> 2 %), a menos de `reach` m; el más herido. -1 si no hay. */
export function pickHealTarget(from: P2, cands: readonly HealCand[], reach = 11): number {
  let best = -1, worst = 0.02;
  cands.forEach((c, i) => {
    if (c.self || !c.alive || c.hurt <= worst) return;
    if (Math.hypot(c.x - from.x, c.z - from.z) >= reach) return;
    best = i; worst = c.hurt;
  });
  return best;
}

/** Ángulo `cur` girado hacia `want` como mucho `maxStep` rad (por el camino corto). */
export function turnToward(cur: number, want: number, maxStep: number): number {
  let d = want - cur;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return cur + Math.max(-maxStep, Math.min(maxStep, d));
}

/**
 * Carga del disparo del centinela, 0..1: sube en los `wind` s previos al disparo (la luz y el cañón avisan) y vale 0
 * el resto del tiempo. `cd` = segundos que faltan para disparar.
 */
export function chargeLevel(cd: number, wind: number): number {
  if (wind <= 0 || cd >= wind) return 0;
  return Math.max(0, Math.min(1, 1 - cd / wind));
}

/**
 * Salto del sabueso: fases según el tiempo desde que lo decide. Primero se agacha (`wind` s, aviso), luego salta
 * (`leap` s, 4× velocidad) y después nada. Devuelve la fase y su avance 0..1.
 */
export function pounceState(t: number, wind = 0.32, leap = 0.38): { phase: "crouch" | "leap" | "none"; k: number } {
  if (t < 0) return { phase: "none", k: 0 };
  if (t < wind) return { phase: "crouch", k: t / wind };
  if (t < wind + leap) return { phase: "leap", k: (t - wind) / leap };
  return { phase: "none", k: 0 };
}


/**
 * Empuje anti-amontonamiento: aleja `self` de los aliados que estén a menos de `radius` m, más cuanto más encima.
 * Devuelve el desplazamiento ya limitado a `maxPush` m. Con dos cuerpos exactamente en el mismo punto el empuje sale
 * en una dirección fija (según el índice) para que nunca se queden pegados ni se queden quietos.
 */
export function separation(self: P2, others: readonly P2[], radius = 1.2, maxPush = 0.6): P2 {
  let x = 0, z = 0;
  others.forEach((o, i) => {
    const dx = self.x - o.x, dz = self.z - o.z, d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) return;
    const d = Math.sqrt(d2);
    if (d < 1e-3) { const a = i * 2.4; x += Math.cos(a) * 0.05; z += Math.sin(a) * 0.05; return; }
    const k = (radius - d) / radius; // 0 en el borde, 1 encima del todo
    x += (dx / d) * k; z += (dz / d) * k;
  });
  const l = Math.hypot(x, z);
  if (l <= 1e-6) return { x: 0, z: 0 };
  const s = Math.min(1, maxPush / l);
  return { x: x * s, z: z * s };
}

/**
 * Cadencia del paso (rad/s de `walkT`) para que el pie recorra lo mismo que avanza el cuerpo: sin esto las piernas
 * batían a un ritmo fijo y el enemigo parecía deslizarse por el suelo (notas-enemigos, punto 1).
 * `amp` = amplitud del muslo (rad), `leg` = largo del muslo en metros (el pie barre 2·leg·sin(amp) por zancada).
 */
export function gaitRate(speed: number, amp: number, leg = 0.6): number {
  const step = 2 * leg * Math.sin(Math.max(0.05, Math.min(1.2, Math.abs(amp))));
  return Math.PI * Math.max(0, speed) / Math.max(0.05, step);
}

/** Duración de la reacción de alerta (s): giro rápido + respingo corto de postura (auditoría 15-12, D3). */
export const ALERT_SECONDS = 0.3;
/**
 * Transición de reposo a avistamiento: devuelve los segundos de reacción (`ALERT_SECONDS`) JUSTO en el frame en
 * que el enemigo GANA visión del jugador (`seen` pasa de false a true) y 0 en cualquier otro caso —ni antes
 * (no veía), ni mientras sigue viendo, ni con `cool` > 0—. El chequeo de línea de visión va a saltos de 0,3 s y
 * en una esquina parpadea: sin enfriamiento el enemigo se estremecería cada vez que asoma. Para el sonido no se
 * crea nada: la escuadra ya avisa por radio en el mismo flanco de subida (squad.ts «spot», con su propia puerta).
 */
export function alertGain(prevSeen: boolean, seen: boolean, cool = 0): number {
  return seen && !prevSeen && cool <= 0 ? ALERT_SECONDS : 0;
}
/** Envolvente del respingo de alerta según el tiempo restante (0..`dur`): 0 al empezar y acabar, 1 en el pico. */
export function alertPose(remain: number, dur = ALERT_SECONDS): number {
  if (remain <= 0 || remain > dur) return 0;
  return Math.sin((1 - remain / dur) * Math.PI);
}

/**
 * Mezcla de carrera 0..1 con transición suave (smoothstep) entre `walk` y `run` m/s: 0 al paso, 1 al galope.
 * Continua por construcción: al acelerar o frenar no hay salto de pose (auditoría 15-12, D5: el sabueso/araña/
 * rodante solo adelantaban el reloj del paso, nunca estiraban la zancada).
 */
export function strideK(speed: number, walk = 2.4, run = 5.6): number {
  const x = Math.max(0, Math.min(1, (speed - walk) / Math.max(0.01, run - walk)));
  return x * x * (3 - 2 * x);
}
/** Amplitud de zancada (rad) entre `min` (andando) y `max` (corriendo), según la velocidad real. */
export function strideAmp(speed: number, min: number, max: number, walk = 2.4, run = 5.6): number {
  return min + (max - min) * strideK(speed, walk, run);
}
/**
 * Cadencia del reloj de animación (`walkT`) de los robots: antes era `1 + moving*4`, o sea la misma zancada a
 * 1 m/s que a 6. Para sabueso y araña se estira de forma continua con la velocidad real hasta ×2,6; con la
 * mezcla por debajo de `walk` queda igual que antes, y el resto de formas conservan la fórmula exacta de
 * siempre. El rodante NO entra: su «zancada» es la bola (ya gira según m/s en `animRobot`) y acelerar su reloj
 * multiplicaría el parpadeo de su luz (regla: sin parpadeos >3/s).
 */
export function runnerClock(shape: string | undefined, speed: number, moving: number): number {
  const base = 1 + Math.max(0, Math.min(1, moving)) * 4;
  if (shape !== "hound" && shape !== "spider") return base;
  return Math.min(13, base + 8 * strideK(speed) * Math.min(1, speed / 2.4));
}


/**
 * Aviso antes de disparar a distancia (segundos): el humanoide levanta el arma y se le enciende el visor (`windT`
 * reutiliza el mismo amago que el golpe cuerpo a cuerpo), así se ve venir y se puede esquivar o cortar pegándole.
 * 0 = dispara sin amago: cuerpo a cuerpo, robots (ya avisan con `charge` o con su láser) y francotirador (láser).
 */
export function shotWind(shape: string | undefined, gun: string | undefined, range: number): number {
  if (range <= 2.6) return 0;
  if (shape && shape !== "humanoid") return 0;
  if (gun === "sniper") return 0;
  return 0.38;
}

/**
 * Puntos de impacto de una andanada (misiles del mech, bombas): el primero en `center` y el resto repartidos en un
 * anillo de radio `spread` (con un giro al azar), para que quedarse quieto no sirva y moverse sí.
 */
export function strikePattern(center: P2, n: number, spread: number, rnd: () => number = Math.random): P2[] {
  const out: P2[] = [{ x: center.x, z: center.z }], a0 = rnd() * Math.PI * 2;
  for (let i = 1; i < n; i++) { const a = a0 + (i / (n - 1)) * Math.PI * 2, r = spread * (0.75 + 0.25 * rnd()); out.push({ x: center.x + Math.cos(a) * r, z: center.z + Math.sin(a) * r }); }
  return out;
}

/** Daño de una explosión a `d` m de su centro (radio `r`): entero en el tercio central y luego cae hasta el 30 % en el borde; 0 fuera. */
export function blastDamage(d: number, r: number, dmg: number): number {
  if (d >= r || r <= 0) return 0;
  const k = d / r;
  return k <= 1 / 3 ? dmg : dmg * (1 - 0.7 * (k - 1 / 3) / (2 / 3));
}

/**
 * Tolerancia vertical del alcance cuerpo a cuerpo (m): deja golpear en el mismo piso, en escalones de 0,4 y a un
 * salto normal (~0,85 m), pero no desde otra planta ni a través de una pasarela (su hueco es > 1,8 m).
 */
export const MELEE_MAX_DY = 1.2;

/**
 * Alcance cuerpo a cuerpo en 3D: `dist` es la distancia horizontal (XZ) y `dy` la diferencia de altura entre
 * atacante y objetivo (yObjetivo − yAtacante). Si |dy| supera `maxDy`, el golpe no llega aunque coincidan en XZ.
 */
export function meleeReach(dist: number, dy: number, range: number, maxDy = MELEE_MAX_DY): boolean {
  return Math.abs(dy) <= maxDy && dist <= range;
}
