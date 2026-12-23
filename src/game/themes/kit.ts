// Kits de ambientación de Into the ProcNet (encargo «que las 10 etapas no se parezcan»): cada tema aporta su propio
// módulo de pared, su dibujo de suelo, su techo o cielo, tinte de luz, niebla, pieza emblema y dintel. `raid.ts` deja
// de pintar paredes/suelo/techo a mano y pide las piezas al kit; los temas sin kit usan el genérico (lo de antes).
import type { LumKind, LumOpt } from "../luminaires";
import type { PutOpt } from "../lummesh";
import type { SkyLook } from "../sky";
import * as THREE from "three";
import type { DoorSide, RaidBox, RaidRoom } from "../raidgen";

/** Peligros de firma (canal de metal fundido de la fundición, rachas de viento de las azoteas). Se pueden apagar. */
export const SIGNATURE_HAZARDS = true;

/** Paleta de la incursión (raid.ts, PALETTES): el kit genérico la usa tal cual. */
export interface ThemePalette { floor: string; wall: string; trim: number; accent: number }

/** Herramientas que raid.ts presta al kit para construir (mismas que usa el resto del mapa). */
export interface ThemeWorld {
  /** Origen del mapa (RAID_ORIGIN). */
  O: THREE.Vector3;
  /** Grupo del mapa. */
  g: THREE.Group;
  box(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, collide?: boolean): THREE.Mesh;
  plane(w: number, d: number, x: number, y: number, z: number, mat: THREE.Material, up?: boolean): THREE.Mesh;
  /**
   * Pieza sólida que se mueve (ascensor, puente que sube y baja): devuelve la malla y su colisionador para que el tick
   * los desplace juntos. La malla no se fusiona (userData.noMerge).
   */
  solid(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): { mesh: THREE.Mesh; box: THREE.Box3 };
  /** Luminaria con carcasa y halo del lote del mapa (lummesh.ts), en metros de mapa; devuelve su fuente. No existe en pruebas sueltas del kit. */
  lamp?(kind: LumKind, opt: LumOpt, x: number, y: number, z: number, yaw: number, o: PutOpt, tilt?: number): THREE.Vector3;
  /** Registra una animación de la etapa (t = segundos desde el inicio, dt = paso). */
  tick(fn: (t: number, dt: number) => void): void;
  /** Posición actual del jugador en el mundo. */
  player(): THREE.Vector3;
  /** Empuje al jugador (velocidad vertical y horizontal). */
  launch(vy: number, vx: number, vz: number): void;
  /** Aviso en pantalla. */
  toast(msg: string): void;
  /** Material emisivo compartido y cacheado por color. */
  glow(color: number, intensity?: number): THREE.MeshStandardMaterial;
}

/** Datos de un tramo de pared de sala o de pasillo. */
export interface WallSpan {
  /** Lado de la sala (o extremo del tramo de pasillo). */
  side: DoorSide | "corridor";
  /** Centro del tramo. */
  x: number; z: number;
  /** Longitud a lo largo (X si alongX, Z si no) y alto. */
  len: number; h: number;
  /** true si el muro corre en X. */
  alongX: boolean;
  /** Signo hacia el interior de la sala (+1 en n/e, -1 en s/w). */
  inward: number;
  /** Coordenada fija en el eje transversal (z si alongX, x si no). */
  fixed: number;
  /** Variante asignada (0..wallVariants-1). */
  variant: number;
}

/** Hueco de puerta de una sala. */
export interface DoorSpan {
  side: DoorSide; x: number; z: number; alongX: boolean; inward: number; width: number; h: number;
}

export interface ThemeKit {
  id: string;
  /** Altura de techo relativa (1 = la de raidgen). */
  heightScale: number;
  /** Separación del relieve de pared (m). */
  wallModule: number;
  wallVariants: number;
  floorVariants: number;
  /** Sin techo: se ve el cielo y las paredes son petos. */
  openSky?: boolean;
  /** Cielo propio de los temas al aire libre (sky.ts). */
  sky?: SkyLook;
  /** Altura del peto (m) cuando las paredes no llegan al techo. */
  parapet?: number;
  /** Alto de los pasillos (por defecto CH de raid.ts). */
  corridorH?: number;
  /** Tinte de los paneles de luz (emisivo). */
  tint: number;
  /** Fondo y niebla propios de la etapa. */
  background?: number;
  fog?: { color: number; density: number };
  /** true = conserva las decoraciones genéricas (tuberías, columnas holográficas, atrezo común). */
  plain?: boolean;
  /** true = conserva la decoración de las salas temáticas de roomsets (por defecto sí). */
  allowDeco?: boolean;
  floor(variant: number, w: number, d: number): THREE.Material;
  wall(variant: number, len: number, h: number): THREE.Material;
  ceiling(): THREE.Material;
  /** Relieve propio a lo largo de un tramo de pared (sin colisión). */
  wallRelief?(world: ThemeWorld, span: WallSpan): void;
  /** Marco y dintel de una puerta. */
  doorFrame?(world: ThemeWorld, door: DoorSpan): void;
  /** Geometría propia de la sala (cerchas, torres lejanas, gradas...). */
  shell?(world: ThemeWorld, room: RaidRoom, h: number, doors: readonly DoorSide[]): void;
  /** Cobertura propia del tema (sustituye el cubo común de raid.ts). */
  cover?(world: ThemeWorld, c: RaidBox, y0: number, room: RaidRoom): void;
  /** Pieza emblema de la sala (se ve desde la puerta). */
  emblem?(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], h: number): void;
  /** Peligro de firma de la etapa. */
  signature?(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], hazard: (x0: number, z0: number, x1: number, z1: number) => void): void;
}

export type ThemeFactory = (pal: ThemePalette) => ThemeKit;
