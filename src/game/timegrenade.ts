// Granada de tiempo (estasis): lógica pura del efecto (el daño de la explosión, en grenadefx.ts): los enemigos con línea de visión y a menos de
// `radius` metros quedan suspendidos en el aire (suben suave, giran despacio, sin moverse, disparar ni lanzar),
// reciben daño normal y al acabar caen con gravedad (daño de caída y aturdimiento breve). Los jefes no se levantan:
// solo se ralentizan; torretas y generadores, fijos, se quedan sin actuar. La física vive en una maquinita pura
// (`StasisBody` + `stasisTick`) que `Dummy.update` integra cada fotograma; aquí también la selección de objetivos
// (radio horizontal con línea de visión, como la gravedad cero y el vórtice).
import * as THREE from "three";
import { segmentBlocked } from "./projblock";

/** Números del efecto (encargo 94): todos en un sitio para afinarlos juntos. */
export const STASIS = {
  /** Segundos congelados sin actuar (04/12, el usuario: pocos, para que no se confunda con la súper que suspende). */ dur: 2.5,
  /** Metros que suben: 0 desde el 04/12 (el usuario: congela en el sitio, como la de Garry's Mod; la que suspende es la súper). */ rise: 0,
  /** Suavizado del ascenso exponencial (con 8 se llega en ~0,35 s). */ riseK: 8,
  /** Gravedad de la caída (la misma que el vuelo de las granadas). */ gravity: 18,
  /** Tope de velocidad de caída, para no cruzar el suelo de un paso. */ maxFall: 12,
  /** Daño de caída: tanto por uno de la vida máxima (0: sin subir no hay caída)… */ fallFrac: 0,
  /** …pero los jefes jamás más de esto (aunque no deberían flotar). */ bossFallCap: 1,
  /** Aturdimiento al soltarse, en s (0: al acabar se vuelven a mover sin más). */ stun: 0,
  /** Jefes: velocidad al 40 % durante `bossSlowSec` segundos. */ bossSlow: 0.4, bossSlowSec: 2,
};

/** Lo que la estasis necesita de un enemigo: `Dummy` lo cumple tal cual (y las pruebas, con un falso). */
export interface StasisDummy {
  alive: boolean;
  /** Punto al que apuntar (centro del cuerpo). */ readonly center: THREE.Vector3;
  group: THREE.Group;
  kind: { boss?: boolean; shape?: string; fly?: number; scale?: number };
  /** Estasis: sube, flota sin actuar y cae con gravedad. */ suspend(sec: number, h: number): void;
  /** Congelado sin actuar (torretas y generadores: reciben daño normal). */ freeze(sec: number, vuln?: number): void;
  /** Ralentizado (jefes). */ slow(sec: number, f: number): void;
}

/** Qué le pasa a cada enemigo: subir, quedarse sin actuar o ralentizarse. */
export type StasisMode = "lift" | "hold" | "slow";
export function stasisMode(kind: { boss?: boolean; shape?: string }): StasisMode {
  if (kind.boss) return "slow"; // los jefes no se levantan: ralentizados al 40 % durante 2 s
  if (kind.shape === "turret" || kind.shape === "pylon") return "hold"; // fijos: solo quedan sin actuar
  return "lift";
}

/** ¿Le llega el campo? Radio horizontal (con margen del cuerpo, como la gravedad cero) y línea de visión al centro. */
export function stasisReach(center: THREE.Vector3, at: THREE.Vector3, radius: number, scale = 1): boolean {
  const dist = Math.hypot(center.x - at.x, center.z - at.z) - 0.3 * scale;
  if (dist > radius) return false;
  return !segmentBlocked(at, center);
}

/** Aplica la estasis a un enemigo según su tipo. Sin daño: solo estados. null si no le llega. */
export function applyStasis(d: StasisDummy, at: THREE.Vector3, radius: number, dur = STASIS.dur): StasisMode | null {
  if (!stasisReach(d.center, at, radius, d.kind.scale ?? 1)) return null;
  const mode = stasisMode(d.kind);
  if (mode === "slow") d.slow(STASIS.bossSlowSec, STASIS.bossSlow);
  else if (mode === "hold") d.freeze(dur, 1); // (vuln 1: daño normal)
  else d.suspend(dur, d.kind.fly ? 0 : STASIS.rise); // los que vuelan ya están en el aire: no suben más
  return mode;
}

/** Daño de la caída: ≈15 % de la vida máxima, y jamás más de 1 en los jefes. */
export function fallDamage(maxHealth: number, boss: boolean): number {
  return Math.min(maxHealth * STASIS.fallFrac, boss ? STASIS.bossFallCap : Infinity);
}

/** Física de un suspendido: altura, objetivo, segundos de flotación que quedan y velocidad de caída. */
export interface StasisBody { y: number; target: number; t: number; fallV: number; falling: boolean }

/**
 * Un paso de la física: mientras `t > 0` sube suave hacia `target` (el giro y el balanceo los pone quien dibuja);
 * al expirar cae con gravedad hasta `ground`. Devuelve `true` en el fotograma en el que aterriza (una sola vez).
 */
export function stasisTick(b: StasisBody, dt: number, ground = 0, g = STASIS.gravity): boolean {
  if (b.t > 0) {
    b.t -= dt;
    b.y += (b.target - b.y) * Math.min(1, dt * STASIS.riseK);
    if (b.t <= 0) b.falling = true;
    return false;
  }
  if (!b.falling) return false;
  b.fallV = Math.min(b.fallV + g * dt, STASIS.maxFall);
  b.y -= b.fallV * dt;
  if (b.y <= ground) { b.y = ground; b.fallV = 0; b.falling = false; return true; }
  return false;
}
