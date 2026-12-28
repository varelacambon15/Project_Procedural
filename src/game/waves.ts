// Oleadas cortas de prueba (módulo de la sala de simulación). Datos en src/data/waves.json. Enemigos de solo vida
// que avanzan hacia el jugador, golpean al llegar y mueren (no reaparecen). Sin IA compleja.
import { toned } from "./colorblind";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { animeFx, sueloBajo } from "./animefx";
import data from "../data/waves.json";
import { Dummy, KINDS, PURGADOR, randomLook } from "./dummies";
import { JEFE_KIND, jefeDeClave } from "./shaftjefemodelo";
import { disposeLoose, share } from "./dispose";
import { MELEE_MAX_DY, blastDamage, bossEnterWarn, pickHealTarget, strikePattern, type P2 } from "./enemyai";
import { blockers, segmentBlocked, segmentHitsPlayer } from "./projblock";
import { MUTE, Squad, type SquadEnv } from "./squad";
import { killCallout } from "./squadai";
import { pickSpawnOnLine } from "./spawnpoint";
import type { WarnKind } from "./warnsfx";
import { gunmanOf, pelletAngles, type GunmanProfile, type GunmanWeapon } from "./gunmen";
import { pickTurretTarget, type TurretTarget } from "./turrets";
import type { Radio } from "./radio";
import { enemyDamageMult, enemyHealthMult, enemyLevel } from "./progress";
import type { DamageElement } from "./armor";
import {
  CORE, coreBossCentreY, coreBossInvulnerable, coreBossStep, coreInGap, coreLaserAngle, coreLaserDistance, newCoreBoss,
  type CoreAttack, type CoreBossState, type CoreEvent,
} from "./coreboss";

/** Golpe fuerte (daño de diseño): su aviso suena más grave y el aro es rojo. */ const HEAVY_HIT = 12;
/** Aviso de la ráfaga del guardián y de la andanada del mech (s). */ const VOLLEY_WARN = 0.55, SALVO_WARN = 0.8;
/** Rodante: abanico horizontal de su ráfaga al frenar a media distancia —desvíos laterales FIJOS EN METROS (±0,35 el par interior, ±1 el exterior) alrededor de donde estaba el blanco AL ABRIR, para que el interior entre en el cuerpo (0,55 m de medio ancho) a cualquier distancia del rango y correrse ~1 m esquive casi todo— y alcance máximo del abanico (m); más lejos, el tiro de hoy. */
const GUNROLLER_FAN = [-1, -0.35, 0.35, 1], GUNROLLER_FAN_DIST = 9;
export interface WaveEvents {
  /** Se ha completado una oleada (para el botín de fin de oleada). */
  onWaveEnd(index: number, last: Dummy | null, reward: number): void;
  /** Empieza una oleada (con su modificador, si lo lleva). */
  onWaveStart?(index: number, mod: WaveModifier | null): void;
  onAllDone(): void;
  /** Daño al jugador; `from` es el origen (posición del atacante o del proyectil) para los avisos por flancos (83d-B). `element` (opcional) es el elemento del daño si se conoce. */
  onPlayerHit(dmg: number, kind?: "melee" | "orb" | "explosive", from?: THREE.Vector3, element?: DamageElement): void;
  /** Un kamikaze ha llegado al jugador y explota (efecto y daño a los de alrededor). */
  onSelfDestruct?(d: Dummy): void;
  /** Explosión enemiga (bomba, misil) en `at` con radio `r`: solo el efecto; el daño al jugador ya lo pone `Waves`. */
  onBlast?(at: THREE.Vector3, r: number): void;
  /** Un disparo enemigo da en una pared o cobertura (las que se rompen lo acusan). */
  onWallHit?(at: THREE.Vector3): void;
  /** ¿Se puede romper lo que hay en ese punto? */ rompible?(at: THREE.Vector3): boolean;
  /** Mazazo del rompemuros contra una cobertura. */ onMazazo?(at: THREE.Vector3, r: number, k: number): void;
  /** Un soldado cibernético dispara desde `at` (el sonido del arma lo pone quien escucha). */
  onEnemyShot?(weapon: GunmanWeapon, at: THREE.Vector3): void;
  /** Un ataque enemigo empieza a prepararse en `at` y llega en `dur` s: suena su aviso (warnsfx.ts). `heavy`: pega fuerte. */
  onWarn?(kind: WarnKind, at: THREE.Vector3, dur: number, heavy: boolean): void;
  /** Soldado cuerpo a cuerpo (cqc.ts): «aire» cuando el arma baja y «toca» si alcanza a su objetivo. `aTi`: ese objetivo eres tú. */
  onCqc?(id: CqcId, que: "aire" | "toca", d: Dummy, aTi: boolean): void;
  /** Dispara un enemigo sin arma del pack (esferas, artillero, francotirador, mech): su sonido va por tipo (foedefs.ts). */
  onFoeShot?(d: Dummy): void;
}

import { WAVE_MODIFIERS, type WaveModifier } from "./wavemods";
import { CQC, isCqc, type CqcId } from "./cqc";
import { granadero, GRADOS, RepartoGrados, type Grado } from "./grados";
import { escala, Golpes, Reparto, Turnos } from "./tiroteo";
import { ACECHO, CABLE, HUMO, LEVANTA, LEVANTABLE, MARCA, MAZAZO, MINA, MORTERO, OBRA, OBRA_SITIOS, PORTADORA, REUBICA, TECHO, cruzaNube, mirado, pasoMarca, pisaCable, rondaAcecho, sitioMina, sitioNube, sitiosMortero, sitiosReubica, type Nube } from "./tanda27";
import { groundY } from "./ground";
import { TELL_GEO, tellMaterial } from "./tellfx";
import { GROUND_GEO, groundDisc, groundTick, type GroundMark } from "./groundfx";
const MOD_LIST = Object.keys(WAVE_MODIFIERS) as WaveModifier[];
export type { WaveModifier };

/** Oleada generada n (1, 2, 3…) tras las de diseño: más pequeños y normales, y grandes cada vez más a menudo. */
export function extraWave(n: number, wave: number): Record<string, number> {
  // Más variedad: lanzadores, resistentes y élites según avanza; cada `bossEvery` oleadas, el jefe con escolta corta
  if (wave % data.bossEvery === 0) return { warden: 1, cyberpistol: 2 + Math.floor(n / 2), caster: 1 + Math.floor(n / 3) };
  const w: Record<string, number> = { cyberpistol: 4 + Math.floor(n * 1.4), caster: 1 + Math.floor(n / 2), drone: 1 + Math.floor(n / 2), roller: Math.floor((n + 1) / 2) };
  if (n >= 2) w.spider = 1 + Math.floor(n / 3);
  // Torreta de riel: sustituye a una de cada tres torretas (una por cada bloque de 3), sin sumar torretas extra y
  // manteniendo los conteos por tipo no decrecientes entre oleadas generadas (olas-sanas.test.ts:41).
  if (n >= 3) { const t = Math.floor(n / 3), rt = Math.floor(t / 3); w.turret = t - rt; if (rt) w.railturret = rt; }
  // Dron de descarga: sustituye a uno de cada cuatro drones, sin sumar drones extra y con los conteos por tipo
  // no decrecientes entre oleadas generadas (olas-sanas.test.ts:41).
  { const zd = Math.floor(n / 4); if (zd) { w.drone -= zd; w.zapdrone = zd; } }
  // E12: ya no salen maniquis (small, basic, large, sturdy, elite) ni tirador: los ocupa la plantilla cibersoldado (raso, asalto, CQC, granadero, elite, capitan)
  if (n >= 2) w.sniper = Math.floor(n / 3) + 1;
  // Soldados cibernéticos (E06): pesos moderados, cada variante entra en su oleada generada
  w.cyberrifle = 1 + Math.floor(n / 2) + Math.max(1, Math.floor(n / 2));
  if (n >= 2) w.cybershotgun = 1 + Math.floor(n / 3) + Math.floor(n / 3);
  if (n >= 3) w.cybergrenadier = Math.floor(n / 3);
  if (n >= 2) w.cyberelite = Math.floor(n / 2) + Math.floor(n / 4);
  if (n >= 5) w.cybercaptain = 1 + Math.floor((n - 5) / 5);
  if (n >= 4) w.guardian = Math.floor(n / 4);
  if (n >= 2) w.medic = 1 + Math.floor(n / 4);
  if (n >= 3) w.glitch = Math.floor(n / 3);
  if (n >= 5) w.commander = 1;
  // Robots nuevos (tarea 2): sabuesos en jaurías de 2–3, un reparador que cura a los suyos y el centinela con escudo
  // Sabueso blindado: sustituye a uno de cada tres sabuesos (mismo total de sabuesos y conteos no decrecientes, olas-sanas.test.ts:41).
  { const h = 2 + Math.floor(n / 2), hb = Math.floor(h / 3); w.hound = h - hb; if (hb) w.houndblind = hb; }
  if (n >= 2) w.repairer = 1 + Math.floor(n / 5);
  if (n >= 4) w.sentinel = Math.floor((n - 1) / 3);
  w.gunroller = 1 + Math.floor(n / 3);
  if (n >= 2) w.swarmling = 6 + n; // (enjambre: muchas y frágiles)
  if (n >= 3) w.bomber = 1 + Math.floor(n / 5);
  // Tanda del 27/12 (tanda27.ts): entran de una en una y suben despacio
  if (n >= 3) w.cybertwin = Math.floor(n / 3);
  if (n >= 4) { w.smokedrone = Math.floor(n / 4); w.broodspider = Math.floor(n / 4); }
  if (n >= 5) w.cybermarker = 1 + Math.floor((n - 5) / 6);
  if (n >= 4) w.cybersapper = Math.floor(n / 4);
  if (n >= 5) { w.webspider = Math.floor(n / 5) + 1; w.fieldmender = Math.floor(n / 5); }
  if (n >= 4) w.stalker = Math.floor(n / 4);
  if (n >= 5) w.cybertech = Math.floor(n / 5);
  if (n >= 5) { w.cyberplate = Math.floor(n / 5); w.cyberscout = Math.floor(n / 5); }
  if (n >= 7) w.mortarmech = Math.floor(n / 7);
  if (n >= 6) { w.cyberhammer = Math.floor(n / 6); }
  if (n >= 6) w.cybersuppress = Math.floor(n / 6);
  if (n >= 4 && n % 2 === 0) w.mech = 1; // (mini-jefe cada dos oleadas a partir de la 4.ª generada)


  return w;
}

/** Esfera de energía lanzada por un enemigo: va en línea recta hacia donde estaba el jugador; se puede esquivar. */
interface Orb { mesh: THREE.Mesh; v: THREE.Vector3; t: number; dmg: number; core?: boolean; boom?: number; turret?: TurretTarget }
const boltGeo = new THREE.BoxGeometry(0.1, 0.1, 0.7), boltHalo = new THREE.BoxGeometry(0.24, 0.24, 0.9), orbGeo = new THREE.SphereGeometry(0.22, 12, 8), orbHalo = new THREE.SphereGeometry(0.38, 10, 6);
const shellGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.42, 8);
const bulletGeo = new THREE.BoxGeometry(0.04, 0.04, 0.5), laserGeo = new THREE.BoxGeometry(0.012, 0.012, 1);
/** Mina del zapador (cuerpo, testigo y banda), aro del suelo, cable y anclaje de la tejedora. */
const minaAro = new THREE.RingGeometry(1.5, 1.6, 40), minaCuerpo = geoMina(), cableGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 6).rotateX(Math.PI / 2), anclaGeo = geoAncla();
const MINA_A_LOS_SUYOS = 180;
/** Anclaje del cable: pica con tres garras, aislador de cerámica por discos y punta encendida (metal, cerámica, luz). Origen en el centro (0,42 m). */
function geoAncla() {
  const cil = (r0: number, r1: number, h: number, y: number, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n).translate(0, y, 0), une = (l: THREE.BufferGeometry[]) => { for (const g of l) g.clearGroups(); return mergeGeometries(l)!; };
  const metal = une([cil(0.018, 0.024, 0.3, -0.06), cil(0.05, 0.062, 0.035, -0.17), ...[0, 1, 2].map((i) => new THREE.BoxGeometry(0.15, 0.018, 0.032).rotateZ(-0.28).translate(0.085, -0.182, 0).rotateY(i * Math.PI * 2 / 3)), cil(0.026, 0.026, 0.03, 0.165)]);
  return mergeGeometries([metal, une([0.02, 0.055, 0.09].map((y) => cil(0.032, 0.046, 0.024, y, 14))), une([cil(0.021, 0.021, 0.028, 0.125), new THREE.SphereGeometry(0.02, 10, 6).translate(0, 0.19, 0)])], true)!;
}
/** Tres materiales: plato, testigo y banda. Tumbada como el aro (su +Z es arriba). */
function geoMina() {
  const cil = (r0: number, r1: number, h: number, y: number, n: number) => { const g = new THREE.CylinderGeometry(r0, r1, h, n); g.clearGroups(); return g.translate(0, y, 0); };
  const plato = mergeGeometries([cil(0.19, 0.25, 0.07, 0.035, 20), cil(0.11, 0.13, 0.03, 0.085, 16), ...[0, 1, 2, 3].map((i) => new THREE.BoxGeometry(0.09, 0.025, 0.05).translate(0.25, 0.015, 0).rotateY(i * Math.PI / 2 + 0.78))].map((g) => { g.clearGroups(); return g; }))!;
  return mergeGeometries([plato, cil(0.05, 0.055, 0.035, 0.115, 12), cil(0.226, 0.232, 0.018, 0.038, 20)], true)!.rotateX(Math.PI / 2);
}
/** Haz del núcleo: rayo fino (Ø 0,11 m el halo y 0,036 m el núcleo blanco) de largo 1 que se estira hasta el suelo. */
const beamHaloGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 8, 1, true);
const beamCoreGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 6, 1, true);
const sparkGeo = new THREE.SphereGeometry(0.3, 10, 6);
/** Chispazo pequeño del proyectil al dar en un obstáculo (sin daño). Geometría propia: se escala y se desvanece. */
const TAU2 = Math.PI * 2, _mz = new THREE.Vector3(), _md = new THREE.Vector3(), _mf = new THREE.Vector3(0, 0, 1);
const hitGeo = new THREE.SphereGeometry(0.3, 8, 6);
/** Geometrías compartidas: al retirar proyectiles y avisos se libera el material, nunca estas. */
/** Brillo del aviso de ataque (ver `tell`). */
/** Cuánto sobresale el aviso del centro del cuerpo (m) en los robots más anchos. */
const TELL_OUT: Record<string, number> = { sentinel: 0.95, turret: 0.6, hound: 0.75, mech: 1.1, spider: 0.6, bomber: 0.6 };
const SHARED_GEO = new Set<THREE.BufferGeometry>([orbGeo, orbHalo, shellGeo, bulletGeo, laserGeo, beamHaloGeo, beamCoreGeo, sparkGeo, hitGeo, TELL_GEO, GROUND_GEO, minaAro, minaCuerpo, cableGeo, anclaGeo]);
/** Geometrías de estela por perfil de soldado cibernético (una pareja núcleo/halo por tamaño, compartida). */
const TRACER_GEO = new Map<string, { core: THREE.BufferGeometry; halo: THREE.BufferGeometry }>();
function tracerGeo(gm: GunmanProfile) {
  const key = `${gm.tracer.len}/${gm.tracer.thick}`; let g = TRACER_GEO.get(key);
  if (!g) { g = { core: new THREE.BoxGeometry(gm.tracer.thick, gm.tracer.thick, gm.tracer.len), halo: new THREE.BoxGeometry(gm.tracer.thick * 3, gm.tracer.thick * 3, gm.tracer.len * 0.8) }; TRACER_GEO.set(key, g); SHARED_GEO.add(g.core); SHARED_GEO.add(g.halo); }
  return g;
}
/** Materiales de estela por color del perfil (lo único que varía entre trazadoras; núcleo opaco y halo a 0,28 son fijos).
 *  Compartidos con `share` como las geometrías de arriba y el fragMat de dummies.ts: `disposeLoose` no los libera al
 *  retirar la trazadora, así la caché vive toda la sesión (≤1 pareja por color de perfil). */
const TRACER_MAT = new Map<number, { core: THREE.MeshBasicMaterial; halo: THREE.MeshBasicMaterial }>();
function tracerMat(gm: GunmanProfile) {
  let m = TRACER_MAT.get(gm.tracer.color);
  if (!m) TRACER_MAT.set(gm.tracer.color, m = { core: share(new THREE.MeshBasicMaterial({ color: gm.tracer.color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })), halo: share(new THREE.MeshBasicMaterial({ color: gm.tracer.color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })) });
  return m;
}
const UP = new THREE.Vector3(0, 1, 0), _vc = new THREE.Vector3(), _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vd = new THREE.Vector3(), _vp = new THREE.Vector3();
/** Altura del destino de la línea de visión de explosiones (strike y orbe), sobre los pies: los pies exactos rozan la
 * cara superior de la plataforma en que el jugador está de pie (player.ts pega pos.y al suelo) y bloquearían en t=1;
 * el centro (+1,4, como el láser del núcleo) sería demasiado alto y dejaría pasar coberturas bajas. */
const LOS_SHIN = 0.3;

/** Cada cuántas oleadas sale el jefe (y la arena cambia al vencerlo). */
export const BOSS_EVERY: number = data.bossEvery;

/** (notas 04/12: «¿por qué me ataca un dummy del campo de pruebas?») El soldado básico de las oleadas llevaba el mismo
 *  traje naranja que los blancos de la galería de tiro: en combate va en rojo óxido. El traje es el material `mat_traje`
 *  (clonado por enemigo al cargar su modelo), así que se tiñe en cuanto aparece; los blancos no cambian. */
const WAVE_SUIT = new THREE.Color(0x7a2f2a), RANGE_ORANGE = new THREE.Color(0xd2702e);
function wavePaint(root: THREE.Object3D): boolean {
  let done = false;
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    for (const mt of ([] as THREE.Material[]).concat(m.material)) if (mt.name === "mat_traje") { (mt as THREE.MeshStandardMaterial).color.copy(WAVE_SUIT); done = true; }
    // Piezas fundidas en una malla (`mat_fusion`): el traje va en el color de vértice; se cambia en una copia
    const col = m.geometry.attributes.color as THREE.BufferAttribute | undefined;
    if (!col || m.userData.wavePainted) return;
    const g = m.geometry.clone(), c = g.attributes.color as THREE.BufferAttribute; let n = 0;
    for (let k = 0; k < c.count; k++) {
      const r = c.getX(k), gg = c.getY(k), b = c.getZ(k);
      // (mismo tono que el naranja, con la luz horneada que tenga: se conserva el brillo relativo)
      const s = (r + gg + b) / (RANGE_ORANGE.r + RANGE_ORANGE.g + RANGE_ORANGE.b);
      if (s > 0.2 && Math.abs(r - RANGE_ORANGE.r * s) + Math.abs(gg - RANGE_ORANGE.g * s) + Math.abs(b - RANGE_ORANGE.b * s) < 0.03 * Math.max(1, s)) { c.setXYZ(k, WAVE_SUIT.r * s, WAVE_SUIT.g * s, WAVE_SUIT.b * s); n++; }
    }
    if (n) { m.geometry = g; done = true; } else g.dispose();
    m.userData.wavePainted = true;
  });
  return done;
}

export class Waves {
  active = false;
  index = -1;
  private queue: (keyof typeof KINDS)[] = [];
  private spawnT = 0; private pauseT = 0;
  private alive: Dummy[] = [];
  private lastDead: Dummy | null = null;
  private ended = false;
  private orbs: Orb[] = [];
  /** Escudo magnético: entrega los proyectiles que `toca` acepta (dejan de ser de la oleada). */
  redada(toca: (p: THREE.Vector3, v: THREE.Vector3) => boolean) { const d = this.orbs.filter((o) => toca(o.mesh.position, o.v)); if (d.length) this.orbs = this.orbs.filter((o) => !d.includes(o)); return d.map((o) => ({ mesh: o.mesh as THREE.Object3D, dmg: o.dmg, boom: o.boom })); }
  /** Modificador de la oleada en curso. */ mod: WaveModifier | null = null;
  private volleys: { d: Dummy; every: number; t: number; speed: number; dmg: number }[] = [];
  /** Ráfagas de los soldados (balas que quedan) y punterías del francotirador (láser antes de disparar). */
  private bursts: { d: Dummy; n: number; t: number; speed: number; dmg: number; gm?: GunmanProfile; fan?: THREE.Vector3[] }[] = [];
  private aims: { d: Dummy; t: number; line: THREE.Mesh; speed: number; dmg: number }[] = [];
  /** Fase 2: cúpulas de escudo del sanitario sobre su aliado y minas del francotirador. */
  private domes: { d: Dummy; m: THREE.Mesh; t: number }[] = [];
  private mines: { at: THREE.Vector3; r: number; dmg: number; arm: number; t: number; mesh: THREE.Mesh; /** Minas del zapador: quién la puso, vuelo (s) y punto de partida. */ de?: Dummy; vuelo?: number; desde?: THREE.Vector3; cuerpo?: THREE.Mesh }[] = [];
  /** Objetos contra los que dan las balas del jugador (los del mundo): aquí entran las minas y los anclajes del cable. */ dianas: THREE.Object3D[] | null = null;
  private cables: { a: THREE.Vector3; b: THREE.Vector3; t: number; carga: number; de: Dummy; g: THREE.Group; hilo: THREE.Mesh; anclas: THREE.Mesh[] }[] = [];
  private restos: { key: string; p: THREE.Vector3; t: number; de: Dummy }[] = [];
  /** Nivel del jugador (los enemigos se ajustan a él). Sin asignar, los de diseño (sin escalar). */
  playerLevel: (() => number) | null = null;
  /** Señuelo (súper): si hay uno, los enemigos van a por él en lugar de a por el jugador. */
  decoy: (() => THREE.Vector3 | null) | null = null;
  /** Defensa del núcleo: dónde está el núcleo, qué enemigos van a por él (el resto, a por ti) y el golpe que recibe. */
  core: { pos: THREE.Vector3; targets(kind: string): boolean; hit(dmg: number): void } | null = null;
  /** Torretas del jugador con vida. Cada enemigo conserva su elección para no cambiar de blanco por fotograma. */
  turrets: (() => TurretTarget[]) | null = null;
  private turretChoice = new WeakMap<Dummy, TurretTarget>();
  private turretCached = new WeakMap<Dummy, { at: number; target: TurretTarget | null }>();
  private turretOptions: { at: number; list: TurretTarget[] } | null = null;

  /** Escuadra (02/12): humanoides coordinados, granadas y avisos por radio. La radio y el oyente los pone main.ts. */
  private squad = new Squad(); private clock = 0; private turnos = new Turnos(); private golpes = new Golpes();
  radio: Radio | null = null;
  listener: (() => { pos: THREE.Vector3; quat: THREE.Quaternion }) | null = null;
  /** Coste medio del tic de escuadra (ms), para medir. */ squadMs = 0;

  constructor(private scene: THREE.Scene, private dummies: Dummy[], private overlay: HTMLElement, private player: () => THREE.Vector3,
    private onDamage: ConstructorParameters<typeof Dummy>[4], private ev: WaveEvents) {}

  get remaining() { return this.queue.length + this.alive.filter((d) => d.alive).length; }
  /** Oleadas infinitas: después de las de diseño se generan más, cada vez con más enemigos y algo más duros. */
  get total() { return Infinity; }
  /** Daño al jugador desde fuera (jefe núcleo): usa el mismo aviso, sonido y resistencia que el resto de golpes. */
  hitPlayer(dmg: number, kind: "melee" | "orb" | "explosive" = "orb", from?: THREE.Vector3, element?: DamageElement) { if (dmg > 0) this.ev.onPlayerHit(dmg, kind, from, element); }

  private turretTarget(d: Dummy): TurretTarget | null {
    if (!this.turrets) return null;
    const cached = this.turretCached.get(d);
    if (cached && this.clock - cached.at < 0.2 && (cached.target === null || cached.target.hp > 0)) return cached.target;
    const prev = this.turretChoice.get(d) ?? null, from = d.group.position;
    if (!this.turretOptions || this.turretOptions.at !== this.clock) this.turretOptions = { at: this.clock, list: this.turrets() };
    const visible = this.turretOptions.list.filter((t) => t.hp > 0 && !segmentBlocked(d.center, t.pos.clone().setY(t.pos.y + t.aimY)));
    const picked = pickTurretTarget(from, this.player(), visible, prev);
    if (picked) {
      this.turretChoice.set(d, picked);
      // Una orden anterior para flanquear al jugador no debe dejar al enemigo quieto o disparando a otro sitio.
      d.squadGoal = null; d.squadRun = false; d.squadHold = false; d.squadCover = false; d.suppressAt = null;
    } else this.turretChoice.delete(d);
    this.turretCached.set(d, { at: this.clock, target: picked });
    return picked;
  }
  private targetsCore(d: Dummy): boolean { return !!(d as unknown as { toCore?: boolean }).toCore && !!this.core; }
  /** Blanco de persecución y de los ataques especiales; `coreFirst` conserva la prioridad de los proyectiles de Defensa. */
  private targetInfo(d: Dummy, toCore = this.targetsCore(d), coreFirst = false): { pos: THREE.Vector3; y: number; turret?: TurretTarget } {
    const decoy = this.decoy?.(); if (decoy && (!coreFirst || !toCore || !this.core)) return { pos: decoy, y: 1.4 };
    if (toCore && this.core) return { pos: this.core.pos, y: 1.2 };
    if (decoy) return { pos: decoy, y: 1.4 };
    const turret = this.turretTarget(d); if (turret) return { pos: turret.pos, y: turret.aimY, turret };
    return { pos: this.player(), y: 1.4 };
  }

  /** Reto diario: modificador fijo en todas las oleadas desde la 2.ª (null: al azar, como siempre). */
  forceMod: WaveModifier | null = null;
  start() { if (this.active) return; this.active = true; this.index = -1; this.ended = false; this.next(); }
  stop() {
    this.active = false; this.queue = []; this.turretChoice = new WeakMap(); this.turretCached = new WeakMap(); this.turretOptions = null;
    for (const d of this.alive) this.remove(d);
    this.alive = []; this.unpainted.clear(); this.lastDead = null;
    for (const o of this.orbs) disposeLoose(o.mesh, SHARED_GEO);
    this.orbs = [];
    this.volleys = []; // (si no, el jefe ya retirado seguía lanzando ráfagas)
    this.bursts = []; for (const a of this.aims) disposeLoose(a.line, SHARED_GEO); this.aims = [];
    for (const b of this.beams) disposeLoose(b.m, SHARED_GEO); this.beams = [];
    for (const s of this.strikes) { disposeLoose(s.ring, SHARED_GEO); if (s.shell) disposeLoose(s.shell.m, SHARED_GEO); } this.strikes = []; this.salvos = [];
    for (const d of this.domes) { disposeLoose(d.m); if (d.d.alive) d.d.domeShield = 0; } this.domes = [];
    for (const m of [...this.mines]) this.quitaMina(m); for (const c of [...this.cables]) this.quitaCable(c); this.restos = []; for (const m of this.hilos.values()) disposeLoose(m, SHARED_GEO); this.hilos.clear();
    for (const f of this.puffs) disposeLoose(f.m, SHARED_GEO); this.puffs = []; this.nubes = []; for (const m of this.marcas.values()) disposeLoose(m, SHARED_GEO); this.marcas.clear(); this.fijado = false;
  }

  private next() {
    this.index++;
    const w = (this.index < data.waves.length ? data.waves[this.index] : extraWave(this.index - data.waves.length + 1, this.index + 1)) as Record<string, number>;
    this.queue = [];
    for (const [k, n] of Object.entries(w)) for (let i = 0; i < n; i++) this.queue.push(k as keyof typeof KINDS);
    for (let i = this.queue.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]; }
    // Modificador: 40 % de las oleadas desde la 3.ª, nunca con jefe
    const boss = "warden" in w;
    this.mod = boss ? null : this.forceMod && this.index >= 1 ? this.forceMod // (reto diario: el modificador del día en todas)
      : this.index >= 2 && Math.random() < 0.4 ? MOD_LIST[Math.floor(Math.random() * MOD_LIST.length)] : null;
    if (this.mod) for (let i = 0; i < WAVE_MODIFIERS[this.mod].extraSmall; i++) this.queue.push("cyberpistol");
    this.spawnT = 0;
    this.ev.onWaveStart?.(this.index, this.mod);
  }

  private reparto = new Reparto(); private grados = new RepartoGrados();
  /** Tipo con el que sale de verdad uno de la cola según el nivel: parte de los rasos va cuerpo a cuerpo (tiroteo.ts). */
  tropa(kind: string): string { return this.reparto.tipo(kind, this.index); }
  private spawn(kind: keyof typeof KINDS) {
    // (antes: x al azar sin mirar al jugador —podía nacer pegado a él si estaba sobre la línea z=spawnZ—;
    //  ahora, el punto de la línea más lejano de 12 al azar y, si ninguno llega, el extremo más lejano)
    const p = this.player(), s = pickSpawnOnLine(-data.spawnWidth / 2, data.spawnWidth / 2, data.spawnZ, { x: p.x, z: p.z }, Math.random, 6);
    this.spawnAt(this.tropa(kind) as keyof typeof KINDS, new THREE.Vector3(s.x, 0, s.z));
    const e = bossEnterWarn(!!KINDS[kind].boss); if (e) this.ev.onWarn?.(e.kind, new THREE.Vector3(s.x, 2, s.z), e.dur, e.heavy);
  }
  /** Crea un enemigo de oleada en un punto (también lo usan las incursiones). */
  spawnAt(kind: keyof typeof KINDS, pos: THREE.Vector3, grado?: Grado): Dummy {
    const k: (typeof KINDS)[string] = (kind as string) === "purgador" ? PURGADOR : jefeDeClave(kind) ? JEFE_KIND[jefeDeClave(kind)!] : KINDS[kind], E = escala(this.index);
    const M = this.mod ? WAVE_MODIFIERS[this.mod] : null;
    const lv = this.playerLevel ? enemyLevel(this.playerLevel(), jefeDeClave(kind) ? "warden" : kind, this.index) : k.level;
    const lm = this.playerLevel ? enemyHealthMult(lv) : 1, dm = this.playerLevel ? enemyDamageMult(lv) : 1;
    const hp = k.health * lm * data.healthScale * (1 + Math.max(0, this.index - data.waves.length + 1) * 0.08) * (M && !k.boss ? M.hp : 1);
    const gr: Grado = this.index < 0 || k === PURGADOR || jefeDeClave(kind) ? 1 : grado ?? this.grados.toca(kind, E.k), G = GRADOS[gr]; // (cibersoldado, avanzado, de élite y campeón)
    const d = new Dummy({ ...k, health: hp * G.vida, level: lv, grado: gr, scale: (k.scale ?? 1) * G.escala }, `wave-${kind}-${Math.random()}`, pos, this.overlay, this.onDamage, randomLook());
    d.respawn = false;
    const smg = (kind === "cyberpistol" || kind === "cyberrecruit") && Math.random() < E.subfusil; if (smg) d.armWith("cyberpistol:smg"); // (cibersoldado raso: al principio, pistola; más adelante hasta la mitad sale con subfusil, y se le ve)
    const sp = ((data.speed as Record<string, number>)[kind] ?? 2.4) * (M && !k.boss ? M.speed : 1) * G.velocidad, dmg = ((data.damage as Record<string, number>)[kind] ?? 8) * (M && !k.boss ? M.dmg : 1) * dm * G.dano;
    const rg = (data.ranged as Record<string, { range: number; interval: number; orbSpeed: number; orbDamage: number; volleyEvery?: number }>)[kind];
    // (todos exigen línea de visión real para ver/atacar: también cuerpo a cuerpo, sabueso, araña, rodante y jefe;
    // médicos y reparadores curan con su propia comprobación de visión en healTarget)
    d.needsLos = true;
    // (lanzador: se para lejos y dispara esferas; jefe: golpea de cerca y además lanza ráfagas de esferas cada pocos s)
    const toCore = !!this.core && this.core.targets(kind);
    (d as unknown as { toCore: boolean }).toCore = toCore;
    const hitP = (x: number, k?: "melee" | "orb" | "explosive", el?: DamageElement) => { const target = this.targetInfo(d, toCore); if (target.turret) target.turret.hit(x); else if (toCore && this.core) this.core.hit(x); else this.ev.onPlayerHit(x, k, d.group.position, el); };
    const foe = () => this.targetInfo(d, toCore).pos;
    // (el reparador va a por el aliado más herido y se queda cerca; si no hay ninguno, flota a distancia del jugador)
    if (kind === "cybertech") d.obraT = -OBRA.primera; else if (kind === "stalker") d.obraT = ACECHO.paciencia;
    if (kind === "roofspider") this.colgar(d);
    if (kind === "webspider") d.obraT = CABLE.primera; else if (kind === "cybersapper") d.obraT = MINA.primera;
    const target = kind === "webspider" ? () => { // (primero tiende, a distancia; luego entra por detrás del cable)
      const q = foe(), l = Math.hypot(q.x - d.group.position.x, q.z - d.group.position.z), espera = !toCore && l > 4 && !this.cables.some((c) => c.de === d); d.chase!.range = espera ? 7.5 : data.attackRange; if (espera) d.chase!.cd = Math.max(d.chase!.cd, 0.3); return q;
    } : kind === "stalker" || kind === "cyberscout" || kind === "mortarmech" ? () => d.acecho ?? foe() : kind === "fieldmender" ? () => { const q = this.restoPara(d), a = q ? null : this.healTarget(d, 30); d.chase!.range = q ? 3.4 : a ? 5 : rg?.range ?? 13; return q ? q.p : a ? a.group.position : foe(); } : kind === "repairer" ? () => { const a = this.healTarget(d, 30); d.chase!.range = a ? 5 : rg?.range ?? 12; return a ? a.group.position : foe(); } : foe;
    d.chase = { target, aimY: () => this.targetInfo(d, toCore).turret?.aimY, speed: sp, range: rg?.range ?? (k.shape === "roller" ? 1.4 : k.shape === "hound" ? 2.1 : k.shape === "brote" ? 2.5 : data.attackRange), interval: (rg?.interval ?? data.attackInterval) * (k.gun ? E.espera : 1) * G.espera, damage: dmg, cd: 0.8,
      onAttack: (x) => {
        if (k.shape === "roller") { hitP(x, "explosive"); this.ev.onSelfDestruct?.(d); return; } // (el kamikaze explota al llegar)
        const od = (rg?.orbDamage ?? 0) * (M && !k.boss ? M.dmg : 1) * dm * G.dano;
        if (kind === "medic") { this.healBeam(d); return; }
        if (kind === "repairer") { this.healBeam(d, 0.05, 9); return; }
        if (kind === "sentinel" && rg) { for (const s of [-0.07, 0, 0.07]) this.orb(d, rg.orbSpeed, od, s); return; } // (tres esferas en abanico)
        if (kind === "cybergrenadier" && rg) { this.bolt(d, rg.orbSpeed, od, 3); return; }
        const g0 = gunmanOf(kind, smg), gm = g0 && { ...g0, jitter: g0.jitter * E.dispersion * G.dispersion };
        if (gm && rg) { this.bursts.push({ d, n: gm.shots, t: 0, speed: rg.orbSpeed, dmg: od, gm }); return; }
        if (k.gun === "rifle" && rg) { this.bursts.push({ d, n: 3, t: 0, speed: rg.orbSpeed, dmg: od }); return; }
        if (kind === "gunroller" && rg) {
          // (rodante: ráfaga de 4; al frenar a media distancia la abre en abanico horizontal: reparte los MISMOS
          //  orbes y daño de hoy en laterales fijos en metros (±0,35 y ±1) alrededor del blanco tal como estaba
          //  AL ABRIR —cada desvío equivale a girar atan2(desvío, distancia) la línea de apertura, y el cono no
          //  persigue al blanco mientras dura la ráfaga—. Así el par interior entra en el cuerpo a cualquier
          //  distancia del rango (nunca banda muerta) y el paso lateral esquiva casi todo. Con más de
          //  GUNROLLER_FAN_DIST el abanico sobraría y manda el tiro apuntado de hoy)
          const ti = this.targetInfo(d, toCore), dist = d.center.distanceTo(ti.pos);
          if (dist <= GUNROLLER_FAN_DIST) {
            const base = ti.pos.clone(); base.y += ti.y; // (el punto al que apuntaría hoy: pecho del blanco)
            const eje = base.clone().sub(d.center); eje.y = 0;
            const lado = eje.lengthSq() > 1e-6 ? new THREE.Vector3(eje.z, 0, -eje.x).normalize() : new THREE.Vector3(1, 0, 0);
            this.bursts.push({ d, n: 4, t: 0, speed: rg.orbSpeed, dmg: od, fan: GUNROLLER_FAN.map((o) => base.clone().addScaledVector(lado, o)) });
          } else this.bursts.push({ d, n: 4, t: 0, speed: rg.orbSpeed, dmg: od });
          return;
        }
        if (kind === "bomber") { this.bomb(d, x); return; }
        if (kind === "mortarmech") { this.mortero(d, od); return; }
        if (kind === "fieldmender") { if (!this.restoPara(d)) this.healBeam(d, 0.05, 9); return; }
        if (kind === "smokedrone") return; // (no dispara: `tanda` le lleva el humo)
        if (kind === "mech" && rg) { this.bursts.push({ d, n: 9, t: 0, speed: rg.orbSpeed, dmg: od }); d.fireT = 1.2; return; }
        if (k.gun === "sniper" && rg) { this.aimAt(d, rg.orbSpeed, od); return; }
        // Torreta de riel: mismo aviso láser de 1,2 s que el francotirador; al disparar, un proyectil rápido y fuerte.
        if (kind === "railturret" && rg) { this.aimAt(d, rg.orbSpeed, od); return; }
        // Dron de descarga: en vez de esfera, arranca el picado hacia donde está el blanco AHORA (punto capturado),
        // solo con línea de visión libre hasta él; el calambrazo lo da el propio picado al contacto (d.zapHit).
        if (kind === "zapdrone") {
          const ti = this.targetInfo(d, toCore), at = ti.pos.clone(); at.y += ti.y;
          if (!segmentBlocked(d.center, at)) d.zapDive = { at, t: 0, hit: false };
          return;
        }
        if (rg && !k.boss) this.orb(d, rg.orbSpeed, od); else hitP(x);
      } };
    // Dron de descarga: acecha a 9 m en vez de pegarse (el picado cruza esa distancia) y el enfriamiento del
    // picado es su intervalo; el calambrazo se enruta como golpe (jugador, torre del jugador o núcleo).
    if (kind === "zapdrone") { d.chase.range = 9; d.chase.interval = 3.2; d.zapHit = (x) => hitP(x, "melee", "shock"); } // (el calambrazo es descarga: shockGuard)
    if (kind === "commander") { const ring = new THREE.Mesh(new THREE.RingGeometry(9.6, 10, 48), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.userData.owned = true; d.group.add(ring); }
    if (kind === "smokedrone") d.humoT = HUMO.primera;
    if (kind === "mech") this.salvos.push({ d, t: 4, dmg: dmg * 0.6 });
    if (k.boss) { d.alwaysBar = true; if (rg?.volleyEvery) this.volleys.push({ d, every: rg.volleyEvery, t: 2, speed: rg.orbSpeed, dmg: rg.orbDamage * dm }); }
    d.onWind = (dur, melee) => this.ev.onWarn?.(melee ? "melee" : k.shape && k.shape !== "humanoid" ? "charge" : "shot", d.center, dur, dmg >= HEAVY_HIT || (rg?.orbDamage ?? 0) >= HEAVY_HIT);
    if (k.gun && k.gun !== "sniper" && !k.boss) { // (turnos de disparo y de movimiento: tiroteo.ts)
      d.reaccion = E.reaccion; d.mayFire = () => d.kind.key === "cybergrenadier" || this.turnos.pide(d.num, this.clock, E.turnos);
      d.mayMove = () => { let n = 0, mueve = 0; for (const o of this.alive) if (o.alive && o.tirador) { n++; if (!o.plantado) mueve++; } return n < 2 || mueve < Math.max(1, Math.floor(n / 3)); };
    }
    if (isCqc(kind as string)) { const id = kind as CqcId, P = CQC[id]; d.chase.range = P.reach; d.chase.interval = P.wind + P.recover + 0.15; d.chase.cd = 0.2; d.mayFire = () => this.golpes.pide(d.num, this.clock, E.golpes, E.entreGolpes, P.wind + 0.35); d.onSwing = (que) => this.ev.onCqc?.(id, que, d, !toCore && !this.decoy?.() && !this.turretTarget(d)); }
    // Sabueso blindado: el golpe de la embestida se oye y empuja por el mismo onCqc ya cableado en main.ts (perfil breacher: 5,5 m/s).
    if (kind === "houndblind") d.onSwing = (que) => { if (que === "toca") this.ev.onCqc?.("cyberbreacher", "toca", d, !toCore && !this.decoy?.() && !this.turretTarget(d)); };
    d.onBeep = (near) => this.ev.onWarn?.("beep", d.center, near, true);
    this.scene.add(d.group); this.dummies.push(d); this.alive.push(d);
    return d;
  }
  /** Enemigos vivos de este gestor. */
  /** Enemigos vivos (lista). */
  get list() { return this.alive.filter((d) => d.alive); }
  get living() { return this.alive.filter((d) => d.alive || d.cargada).length; }

  /** Boca del arma, si la lleva y no asoma al otro lado de una pared (entonces, como antes: desde el pecho). */
  private muzzle(d: Dummy, out: THREE.Vector3): boolean { return d.muzzlePos(out) && !segmentBlocked(d.center, out); }
  /** Lanza una esfera desde el pecho del enemigo hacia el jugador (con un poco de dispersión); `punto`: blanco fijo (abanico del rodante), sin reajustar al blanco vivo en cada orbe. */
  private orb(from: Dummy, speed: number, dmg: number, spread = 0, bullet = false, gm?: GunmanProfile, punto?: THREE.Vector3): THREE.Vector3 | null {
    if (!from.alive) return null;
    const core = (from as unknown as { toCore?: boolean }).toCore && this.core ? this.core.pos : null;
    const info = this.targetInfo(from, !!core, true), suppress = !core && !info.turret ? from.suppressAt : null;
    const armed = bullet && this.muzzle(from, _mz), at = armed ? _mz.clone() : from.center.clone();
    const target = punto ? punto.clone() : (core ?? suppress ?? info.pos).clone().add(new THREE.Vector3(0, core ? 1.2 : suppress ? 1.4 : info.y, 0));
    if (bullet && !armed) at.y += 0.05 * (from.kind.scale ?? 1); // (las balas salen del arma, a la altura del pecho)
    const dir = target.sub(at).normalize(); if (spread) dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), spread).normalize();
    // (sin luz: el número de luces de la escena es fijo; brillo con material básico y un halo aditivo)
    const m = gm ? this.tracerMesh(gm) : new THREE.Mesh(bullet ? bulletGeo : orbGeo, new THREE.MeshBasicMaterial({ color: bullet ? 0xffe2a0 : 0xc8f4ff }));
    if (bullet || gm) m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    else m.add(new THREE.Mesh(orbHalo, new THREE.MeshBasicMaterial({ color: 0x4ad8ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })));
    m.position.copy(at).addScaledVector(dir, armed ? 0.04 : 0.6 * (from.kind.scale ?? 1));
    if (armed && !gm) this.flash(at, 0xffd080, from.kind.gun === "sniper" ? 0.5 : 0.3, dir); // (artillero y francotirador también enseñan el fogonazo)
    if (armed) from.recoil(gm?.weapon === "shotgun" || from.kind.gun === "sniper" ? 1.2 : 0.55);
    this.scene.add(m); this.orbs.push({ mesh: m, v: dir.multiplyScalar(speed), t: 5, dmg, core: !!core, turret: core || suppress ? undefined : info.turret });
    if (!gm) this.ev.onFoeShot?.(from); return m.position.clone();
  }

  /** Cibergranadero: virote explosivo LENTO (se ve venir y se esquiva); estalla al chocar o al agotarse, en un radio `boom`. */
  private bolt(from: Dummy, speed: number, dmg: number, boom: number) {
    if (!from.alive) return;
    const info = this.targetInfo(from, this.targetsCore(from), true), armed = this.muzzle(from, _mz), at = armed ? _mz.clone() : from.center.clone(), target = info.pos.clone().add(new THREE.Vector3(0, info.y, 0));
    if (armed) from.recoil(0.9);
    const dir = target.sub(at).normalize(), m = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: 0xb6ff3a }));
    m.add(new THREE.Mesh(boltHalo, new THREE.MeshBasicMaterial({ color: 0x7aff3a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })));
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    m.position.copy(at).addScaledVector(dir, armed ? 0.06 : 0.7 * (from.kind.scale ?? 1));
    this.scene.add(m); this.orbs.push({ mesh: m, v: dir.multiplyScalar(speed), t: 7, dmg, boom, turret: info.turret, core: this.targetsCore(from) });
    this.flash(m.position.clone(), 0xb6ff3a, 0.3);
    this.ev.onEnemyShot?.("shotgun", m.position.clone());
  }

  /** Estela de bala cibernética: núcleo claro y halo tenue aditivos (largo y grosor del perfil), distinta de la línea del artillero. */
  private tracerMesh(gm: GunmanProfile): THREE.Mesh {
    const g = tracerGeo(gm), t = tracerMat(gm);
    const m = new THREE.Mesh(g.core, t.core);
    m.add(new THREE.Mesh(g.halo, t.halo));
    return m;
  }
  /** Disparo de un soldado cibernético: fogonazo en la boca del arma, sonido y los perdigones del patrón. */
  private gunShot(d: Dummy, speed: number, dmg: number, gm: GunmanProfile) {
    let first: THREE.Vector3 | null = null;
    for (const a of pelletAngles(gm)) { const p = this.orb(d, speed, dmg, a + (Math.random() - 0.5) * 2 * gm.jitter * this.punteria(d), true, gm); first ??= p; }
    if (!first) return;
    this.flash(first, gm.flash.color, gm.flash.size, d.barrelDir(_md) ? _md : undefined);
    this.ev.onEnemyShot?.(gm.weapon, first);
  }
  /** Estallido del virote: bola de fuego verde y daño al jugador si queda dentro del radio (menos cuanto más lejos). */
  private blast(at: THREE.Vector3, r: number, dmg: number, eye: THREE.Vector3, turret?: TurretTarget) {
    animeFx(this.scene).explosion(at.clone(), 0x9aff2a, r * 0.8, { rayos: true });
    // (la torreta tampoco recibe el estallido a través de una pared: misma línea que al jugador, del punto de estallido
    // a su punto de mira, con la misma retirada de 8 cm; el radio y el daño no cambian)
    if (turret) { _vb.set(turret.pos.x, turret.pos.y + turret.aimY, turret.pos.z); const d = _vb.distanceTo(at); if (d < r && !segmentBlocked(_va.copy(at).lerp(_vb, 0.08 / Math.max(d, 0.08)), _vb)) turret.hit(dmg * (1 - 0.5 * d / r)); }
    const d = eye.distanceTo(at);
    // (el daño tampoco cruza cobertura: línea de visión desde el punto de estallido —posición 3D real del orbe o de la
    // pared— hasta la espinilla del jugador (LOS_SHIN: los pies rozarían la plataforma en que está de pie), retirada
    // unos cm hacia él para no chocar con la propia pared o el suelo donde estalló; sin from: el punto de impacto no es
    // el tirador)
    const hurt = d < r ? dmg * (1 - 0.5 * d / r) : 0;
    if (hurt > 0) {
      const pl = this.player();
      _vb.set(pl.x, pl.y + LOS_SHIN, pl.z);
      if (!segmentBlocked(_va.copy(at).lerp(_vb, 0.08 / Math.max(d, 0.08)), _vb)) this.ev.onPlayerHit(hurt, "explosive");
    }
  }
  /** Fogonazo de boca: una esfera aditiva que crece y se apaga en 0,07 s (reutiliza los chispazos). */
  private flash(at: THREE.Vector3, color: number, size: number, dir?: THREE.Vector3) {
    const g = new THREE.Group(), m = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(m); g.position.copy(at); g.scale.setScalar(size); const parts = [{ m, base: 0.95 }];
    // Con dirección: llamarada alargada que sale de la boca y dos lenguas a los lados, con el centro casi blanco
    if (dir) {
      g.quaternion.setFromUnitVectors(_mf, dir); m.scale.set(0.5, 0.5, 1.5); m.position.z = 0.38;
      for (const [sx, sy, sz, z, c, o] of [[1.25, 0.2, 0.3, 0.12, color, 0.7], [0.2, 0.9, 0.3, 0.12, color, 0.6], [0.28, 0.28, 0.7, 0.18, 0xffffff, 0.95]] as const) { const e = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })); e.scale.set(sx, sy, sz); e.position.z = z; g.add(e); parts.push({ m: e, base: o }); }
    }
    this.scene.add(g); this.puffs.push({ m: g, t: 0.07, max: 0.07, parts, s0: size, grow: size * 0.6 });
  }

  /** Médico: cura al aliado más herido cerca (rayo verde visible). */
  /** Aliado vivo más herido a menos de `reach` m (médico y reparador). */
  private healTarget(d: Dummy, reach = 11): Dummy | null {
    const p = d.group.position, i = pickHealTarget({ x: p.x, z: p.z }, this.alive.map((x) => ({ x: x.group.position.x, z: x.group.position.z, hurt: x.hurt, alive: x.alive, self: x === d })), reach, (_c, j) => !segmentBlocked(d.center, this.alive[j].center));
    return i >= 0 ? this.alive[i] : null;
  }
  /** Médico y reparador: curan un `frac` de la vida máxima al aliado más herido cerca (rayo verde visible). */
  private healBeam(d: Dummy, frac = 0.06, reach = 11) {
    const t = this.healTarget(d, reach);
    if (!t) return;
    t.heal(t.layers[t.layers.length - 1].max * frac);
    const line = new THREE.Mesh(laserGeo, toned(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), "heal", 0x4aff9a));
    const a = d.center, b = t.center;
    d.beamT = 0.5; d.beamTo.copy(b); line.scale.set(4, 4, a.distanceTo(b)); line.position.copy(a).lerp(b, 0.5); line.lookAt(b); animeFx(this.scene).haz(a, b, 0x4aff9a, 0.07, 0.35, 0.8);
    this.scene.add(line); this.beams.push({ m: line, t: 0.3 });
  }
  private beams: { m: THREE.Mesh; t: number }[] = [];
  /** Chispazos de los proyectiles al dar en un obstáculo (se apagan en un par de décimas). */
  private puffs: { m: THREE.Object3D; t: number; max: number; parts: { m: THREE.Mesh; base: number }[]; s0?: number; grow?: number }[] = [];
  /** Chispazo en el punto de impacto: el proyectil muere ahí, sin daño (fogonazo con halo). */
  private spark(at: THREE.Vector3) {
    const fx = animeFx(this.scene); fx.impacto(at, 0x5ec8ff, 0.4, 0.12); fx.descarga(at, 0x5ec8ff, 0.3, 2);
  }
  private updatePuffs(dt: number) {
    for (const f of [...this.puffs]) {
      f.t -= dt; const k = 1 - Math.max(0, f.t) / f.max;
      f.m.scale.setScalar((f.s0 ?? 0.45) + k * (f.grow ?? 2.6));
      const fade = Math.max(0, 1 - k);
      for (const p of f.parts) (p.m.material as THREE.MeshBasicMaterial).opacity = p.base * fade;
      if (f.t <= 0) { disposeLoose(f.m, SHARED_GEO); this.puffs.splice(this.puffs.indexOf(f), 1); }
    }
  }
  /** Aviso en la boca del arma, en la punta del machete o en el pecho: crece mientras se prepara el ataque (tellfx.ts). */
  private tell(d: Dummy) {
    const k = d.warnK; let m = d.group.userData.tell as THREE.Mesh | undefined;
    if (k <= 0) { if (m) m.visible = false; return; }
    if (!m) {
      const heavy = (d.chase?.damage ?? 0) >= HEAVY_HIT;
      m = new THREE.Mesh(TELL_GEO, tellMaterial(d.kind.cqc ? CQC[d.kind.key as CqcId].color : heavy ? 0xff3a1e : 0xff8a2a, d.kind.cqc ? 0 : 1)); // (con un arma levantada ya se ve el tiempo del golpe: sin aro)
      m.userData.owned = true; m.userData.noHit = true; m.renderOrder = 5; d.group.add(m); d.group.userData.tell = m;
    }
    m.visible = true; const sc = d.kind.scale ?? 1, eye = this.player();
    // (sin arma, delante del cuerpo por el lado que ves: si no, el propio enemigo lo tapa)
    if (!(d.kind.cqc ? d.puntaPos(_vp) : d.muzzlePos(_vp))) { _vp.copy(d.center); _vd.set(eye.x - _vp.x, eye.y + 1.5 - _vp.y, eye.z - _vp.z).normalize(); _vp.addScaledVector(_vd, TELL_OUT[d.kind.shape ?? ""] ?? 0.5 * sc); }
    m.position.copy(d.group.worldToLocal(_vp)); m.lookAt(eye.x, eye.y + 1.5, eye.z); m.scale.setScalar(0.8 * sc);
    (m.material as THREE.ShaderMaterial).uniforms.k.value = k;
  }
  /** Impactos anunciados: un círculo rojo en el suelo que se llena; al acabar, explosión con daño de área al jugador. */
  private strikes: { at: THREE.Vector3; r: number; t: number; max: number; dmg: number; ring: GroundMark; shell?: { m: THREE.Mesh; from: THREE.Vector3 }; turret?: TurretTarget; core?: boolean }[] = [];
  /** Mech: cuenta atrás hasta su próxima andanada de misiles. */ private salvos: { d: Dummy; t: number; dmg: number }[] = [];
  private strike(at: THREE.Vector3, r: number, t: number, dmg: number, from?: THREE.Vector3, turret?: TurretTarget, core = false) {
    const y = sueloBajo(_vp.set(at.x, at.y + 0.3, at.z)); // (el piso en que está el objetivo: a altura 0, el aviso y el golpe quedaban debajo de la plataforma)
    const ring = groundDisc(r, 0xff3a1e); toned(ring.material, "danger", 0xff3a1e); ring.position.set(at.x, y + 0.04, at.z); this.scene.add(ring);
    let shell: { m: THREE.Mesh; from: THREE.Vector3 } | undefined;
    if (from) { const m = new THREE.Mesh(shellGeo, new THREE.MeshStandardMaterial({ color: 0x2a2620, emissive: 0xff6a1a, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.4 })); m.position.copy(from); this.scene.add(m); shell = { m, from: from.clone() }; }
    this.strikes.push({ at: at.clone().setY(y), r, t, max: t, dmg, ring, shell, turret, core }); this.ev.onWarn?.("fall", at.clone().setY(y + 0.5), t, true);
  }
  /** Bombardero: suelta una bomba sobre donde estás; el círculo avisa 1,2 s antes. */
  private bomb(d: Dummy, dmg: number) {
    const target = this.targetInfo(d, this.targetsCore(d), true), p = target.pos.clone();
    const salida = d.group.position.clone();
    salida.y -= 0.4;
    this.strike(p, 2.6, 1.2, dmg, salida, target.turret, this.targetsCore(d)); d.dropT = 2.4;
  }
  /** Francotirador: un láser rojo te sigue 1,2 s y luego dispara una bala muy rápida (moverse la esquiva). */
  private aimAt(d: Dummy, speed: number, dmg: number) {
    if (this.aims.some((a) => a.d === d)) return;
    // (sin línea de visión no enciende el láser: el aviso no debe verse a través de una columna ni de una pared)
    const target = this.targetInfo(d, this.targetsCore(d), true), to = target.pos.clone().add(new THREE.Vector3(0, target.y, 0));
    if (segmentBlocked(d.center.clone().add(new THREE.Vector3(0, 0.05, 0)), to)) return;
    const line = new THREE.Mesh(laserGeo, new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(line); this.aims.push({ d, t: 1.2, line, speed, dmg }); this.ev.onWarn?.("beam", d.center, 1.2, true);
  }
  /** Granadas del jugador en juego (las pone el juego): la escuadra se aparta de ellas. */
  threats?: () => { id: number; at: THREE.Vector3; r: number; age: number }[];
  private squadEnv(): SquadEnv {
    const pl = this.decoy?.() ?? this.player(), at = (p: P2, y: number, o: THREE.Vector3) => o.set(p.x, pl.y + y, p.z);
    return {
      threats: this.threats?.().map((g) => ({ id: g.id, at: { x: g.at.x, z: g.at.z }, r: g.r, age: g.age })),
      los: (a, b) => !segmentBlocked(at(a, 1.3, _va), at(b, 1.4, _vb)),
      open: (a, b) => !segmentBlocked(at(a, 0.7, _va), at(b, 0.7, _vb)),
    };
  }
  /** Coberturas para la escuadra: cajas de colisión de altura de pecho y huella de caja o columna (sin suelos ni muros largos). */
  private covers() {
    const out: { min: { x: number; z: number }; max: { x: number; z: number } }[] = [];
    for (const b of blockers()) {
      const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
      if (b.max.y - b.min.y >= 0.9 && b.min.y < 0.5 && Math.min(w, d) >= 0.4 && Math.max(w, d) <= 6) out.push({ min: { x: b.min.x, z: b.min.z }, max: { x: b.max.x, z: b.max.z } });
    }
    return out;
  }
  /** Escuadra: roles y destinos, granadas telegrafiadas (élite, capitán y comandante), mini-torretas del capitán y avisos por radio. */
  private squadTick(dt: number) {
    this.clock += dt;
    const hum = this.alive.filter((d) => (!d.kind.shape || d.kind.shape === "humanoid") && !d.kind.boss && !(d as unknown as { toCore?: boolean }).toCore && !d.gone && d.chase && !this.turretTarget(d));
    if (!hum.length) { this.squad.resetCombat(); return; }
    const t0 = performance.now();
    const pl = this.decoy?.() ?? this.player();
    const ranged = (data.ranged as Record<string, { range: number }>);
      const out = this.squad.tick(dt, this.clock, hum.map((d) => ({ num: d.num, key: d.kind.key, granadas: granadero(d.kind.key, d.kind.grado ?? 1), pos: { x: d.group.position.x, z: d.group.position.z }, y: d.group.position.y, alive: d.alive, sees: d.seesPlayer, reach: ranged[d.kind.key] ? d.chase!.range + 6 : 0, hurt: 1 - Math.max(0, Math.min(1, d.health / Math.max(1, d.maxHp))), shots: d.shotsFired })), { x: pl.x, z: pl.z }, () => this.covers(), this.squadEnv());
    for (const d of hum) {
      const g = d.alive ? out.goals.get(d.num) : null;
      d.squadGoal = g ? (d.squadGoal ?? new THREE.Vector3()).set(g.x, 0, g.z) : null; if (d.squadGoal && d.chase?.clamp) d.chase.clamp(d.squadGoal);
      d.squadRun = out.running.has(d.num); d.squadCover = !!g && out.covered.has(d.num);
      d.squadHold = !!g && out.holding.has(d.num);
      // (a ciegas solo si la línea sale limpia: nunca contra la pared que tiene delante)
      const sup = d.alive ? out.suppress.get(d.num) : undefined; d.suppressAt = null;
      if (sup) { const p = new THREE.Vector3(sup.x, pl.y, sup.z), e = p.clone().setY(p.y + 1.4); if (!segmentBlocked(d.center, _va.copy(d.center).lerp(e, 0.55))) d.suppressAt = p; }
    }
    for (const g of out.grenades) {
      const d = hum.find((x) => x.num === g.num); if (!d) continue;
      // (granada de mano: aviso rojo en el suelo 1,4 s, radio 3,5 m; la lanza desde la mano, por encima del hombro)
      this.strike(new THREE.Vector3(g.at.x, pl.y, g.at.z), 3.5, 1.4, d.chase!.damage * 1.6, d.center.clone().add(new THREE.Vector3(0, 0.7, 0)));
    }
    for (const t of out.turrets) {
      // (fase 2: torreta del comandante, algo más pequeña y con su anillo de despliegue en el suelo; E12: las
      //  mini-torretas del cibercapitán salen igual, por la misma cola)
      const d = this.spawnAt("turret", new THREE.Vector3(t.at.x, 0, t.at.z));
      d.group.scale.multiplyScalar(0.8);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.2, 28), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.userData.owned = true; d.group.add(ring);
    }
    for (const dm of out.domes) {
      const d = hum.find((x) => x.num === dm.target && x.alive); if (!d) continue;
      const prev = this.domes.find((x) => x.d === d);
      if (prev) { disposeLoose(prev.m); this.domes.splice(this.domes.indexOf(prev), 1); } // (se renueva la cúpula)
      const r = 1.4 * (d.kind.scale ?? 1);
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshBasicMaterial({ color: 0x5ec8ff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      m.position.set(d.group.position.x, d.group.position.y + 0.12, d.group.position.z);
      this.scene.add(m); this.domes.push({ d, m, t: dm.seconds });
      d.domeShield = Math.max(d.domeShield, d.maxHp * dm.frac);
    }
    for (const mn of out.mines) {
      const d = hum.find((x) => x.num === mn.num); if (!d) continue;
      if (this.mines.some((x) => Math.hypot(x.at.x - mn.at.x, x.at.z - mn.at.z) < 1.2)) continue;
      // (fase 3: mina del francotirador; marca ámbar en el suelo, arma a los 0,6 s y estalla si te acercas)
      const mesh = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.5, 24), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
      const my = mn.at.y ?? 0;
      mesh.rotation.x = -Math.PI / 2; mesh.position.set(mn.at.x, my + 0.05, mn.at.z); this.scene.add(mesh); this.ev.onWarn?.("beep", new THREE.Vector3(mn.at.x, my + 0.3, mn.at.z), 0.5, false);
      this.mines.push({ at: new THREE.Vector3(mn.at.x, my, mn.at.z), r: 2.6, dmg: d.chase!.damage * 1.4, arm: 0.6, t: 18, mesh });
    }
    const L = this.radio && out.callouts.length ? this.listener?.() : null;
    if (L) for (const c of out.callouts) { const d = hum.find((x) => x.num === c.num); if (d) this.radio!.say(c.situacion, d.num, d.center, L.pos, L.quat, this.clock); }
    if (Math.random() < 0.02) this.squad.prune(new Set(hum.map((d) => d.num)));
    this.squadMs += (performance.now() - t0 - this.squadMs) * 0.05;
  }
  /** Cúpulas y minas: siguen a su portador/parpadean y se limpian solas (al caducar, romperse, morir o estallar). */
  private updateDomesMines(dt: number) {
    const pl = this.decoy?.() ?? this.player();
    for (const dm of [...this.domes]) {
      dm.t -= dt;
      const d = dm.d;
      const k = Math.max(0, dm.t) / 6;
      dm.m.position.set(d.group.position.x, d.group.position.y + 0.12, d.group.position.z);
      (dm.m.material as THREE.MeshBasicMaterial).opacity = 0.1 + 0.1 * k + 0.03 * Math.sin(this.clock * 12);
      if (dm.t <= 0 || !d.alive || d.domeShield <= 0) {
        disposeLoose(dm.m); this.domes.splice(this.domes.indexOf(dm), 1);
        if (d.alive && dm.t <= 0) d.domeShield = 0;
      }
    }
    for (const mn of [...this.mines]) {
      if (mn.vuelo !== undefined && mn.desde && mn.vuelo < MINA.vuelo) { // (la mina va por el aire hasta su sitio)
        if (mn.de && !mn.de.alive) mn.t = Math.min(mn.t, MINA.alCaer) - dt; // (sin zapador se apaga también en el aire)
        mn.vuelo += dt; const k = Math.min(1, mn.vuelo / MINA.vuelo); mn.mesh.position.lerpVectors(mn.desde, mn.at, k).y += 0.05 + Math.sin(k * Math.PI) * 1.1; mn.mesh.rotation.z += dt * 9 * (1 - k); continue;
      }
      if (mn.de && !mn.de.alive) mn.t = Math.min(mn.t, MINA.alCaer);
      if (mn.cuerpo) { const l = (mn.cuerpo.material as THREE.MeshStandardMaterial[])[1], on = mn.arm > 0 ? 0.4 : Math.sin(this.clock * 9) > 0 ? 2.6 : 0.5; l.emissiveIntensity = on; l.emissive.setHex(mn.arm > 0 ? 0xffa030 : 0xff2a12); }
      mn.t -= dt; mn.arm = Math.max(0, mn.arm - dt);
      const mat = mn.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = mn.arm > 0 ? 0.35 : 0.55 + 0.3 * Math.abs(Math.sin(this.clock * 6));
      // (altura: mismo margen |dy| que el cuerpo a cuerpo, MELEE_MAX_DY; y línea de visión como la onda del núcleo y el
      // strike: origen a ras de la superficie de la mina (at.y + 0,06) hasta la espinilla del jugador (LOS_SHIN: los pies
      // exactos rozarían la plataforma en que está de pie y bloquearían en t=1); no detona ni daña a través de pasarela,
      // pared o cobertura)
      let seen = false;
      if (mn.t > 0 && mn.arm <= 0 && Math.abs(pl.y - mn.at.y) <= MELEE_MAX_DY && Math.hypot(pl.x - mn.at.x, pl.z - mn.at.z) <= 1.6)
        seen = !segmentBlocked(_va.set(mn.at.x, mn.at.y + 0.06, mn.at.z), _vb.set(pl.x, pl.y + LOS_SHIN, pl.z));
      if (mn.t > 0 && !seen) continue;
      const trigger = mn.t > 0; // (si caduca sin que nadie pise, se desactiva sin explosionar)
      this.quitaMina(mn);
      if (!trigger) continue;
      this.ev.onBlast?.(mn.at.clone().setY(mn.at.y + 0.3), mn.r);
      const hurt = seen ? blastDamage(Math.hypot(pl.x - mn.at.x, pl.z - mn.at.z), mn.r, mn.dmg) : 0;
      if (hurt > 0) this.ev.onPlayerHit(hurt, "explosive"); // (sin from: el punto de la mina no es un atacante)
    }
  }
  /** Separa a los enemigos que van a pie para que no se amontonen en el mismo punto (empuje suave, ≤2,2 m/s). Nunca consigo
   *  mismo: contarse a sí mismo (a 0 m) empujaba a todos sin parar, a 2,2 m/s y siempre hacia el mismo lado. */
  private keepApart(dt: number) {
    const ground = this.alive.filter((d) => d.alive && d.chase && !d.flyY && !d.kind.boss && !d.stasisB);
    if (ground.length < 2) return;
    const pts = ground.map((d) => ({ x: d.group.position.x, z: d.group.position.z }));
    const maxPush = Math.min(0.12, 2.2 * dt);
    for (let i = 0; i < ground.length; i++) {
      // (mismas matemáticas que `separation` en enemyai.ts, recorridas en línea para no materializar un array
      // filtrado por enemigo y frame; el índice del desempate a 0 m es el de «los demás», que al saltarse al
      // propio queda renumerado: j antes de i, j−1 después — así el empuje sale idéntico al de antes)
      const d = ground[i], self = pts[i], radius = 1.2 * (d.kind.scale ?? 1), r2 = radius * radius;
      let sx = 0, sz = 0;
      for (let j = 0; j < pts.length; j++) {
        if (j === i) continue;
        const o = pts[j], dx = self.x - o.x, dz = self.z - o.z, d2 = dx * dx + dz * dz;
        if (d2 >= r2) continue;
        const dist = Math.sqrt(d2);
        if (dist < 1e-3) { const a = (j < i ? j : j - 1) * 2.4; sx += Math.cos(a) * 0.05; sz += Math.sin(a) * 0.05; continue; }
        const k = (radius - dist) / radius;
        sx += (dx / dist) * k; sz += (dz / dist) * k;
      }
      const l = Math.hypot(sx, sz);
      if (l <= 1e-6) continue;
      const s = Math.min(1, maxPush / l), px = sx * s, pz = sz * s;
      if (!px && !pz) continue;
      d.group.position.set(d.group.position.x + px, d.group.position.y, d.group.position.z + pz);
      pts[i] = { x: d.group.position.x, z: d.group.position.z };
    }
  }
  /** El jugador ha caído: lo celebra por radio el humanoide vivo más cercano (aviso «kill»). */
  playerDown() {
    const L = this.radio ? this.listener?.() : null; if (!L) return;
    const pl = this.player(), hum = this.alive.filter((d) => d.alive && (!d.kind.shape || d.kind.shape === "humanoid") && !d.kind.boss);
    const c = killCallout(hum.map((d) => ({ id: d.num, pos: { x: d.group.position.x, z: d.group.position.z }, alive: true, kind: d.kind.key })), { x: pl.x, z: pl.z }, (k) => !MUTE.has(k)), best = c ? hum.find((d) => d.num === c.num) : null;
    if (best) this.radio!.say("kill", best.num, best.center, L.pos, L.quat, this.clock + 100); // (+100: fuera de la puerta de separación)
  }
  // ---------- Tanda del 27/12 (tanda27.ts) ----------
  /** Nubes de humo vivas. */ nubes: Nube[] = [];
  /** Láser de cada marcador y si alguno te tiene fijado. */ private marcas = new Map<Dummy, THREE.Mesh>(); fijado = false;
  /** Cuánto se abre (>1) o se cierra (<1) el tiro de un soldado: el humo estorba; el marcador ayuda. */
  punteria(d: Dummy): number {
    const p = this.targetInfo(d, this.targetsCore(d), true); _va.copy(p.pos); _va.y += p.y; const c = d.center;
    if (this.nubes.some((n) => cruzaNube(n, c, _va))) return HUMO.dispersion;
    return this.fijado && d.kind.key !== "cybermarker" && !p.turret && !this.targetsCore(d) ? MARCA.dispersion : 1;
  }
  private tanda(dt: number) {
    let fijado = false;
    for (const r of [...this.restos]) if ((r.t -= dt) <= 0) this.restos.splice(this.restos.indexOf(r), 1);
    for (const d of [...this.alive]) {
      const k = d.kind.key;
      if (!d.alive && !d.resto) { d.resto = true; if (!d.levantado && LEVANTABLE.test(k)) this.restos.push({ key: k, p: d.group.position.clone(), t: LEVANTA.restos, de: d }); }
      if (k === "broodspider" && !d.alive && d.cargada) this.crias(d);
      else if (k === "smokedrone" && d.alive && d.chase && d.humoT !== null && (d.humoT -= dt) <= 0) {
        const t = this.targetInfo(d, this.targetsCore(d), true).pos; if (!d.seesPlayer) { d.humoT = 0.5; continue; }
        const p = sitioNube(d.center, t), pared = segmentBlocked(d.center, p); if (pared) p.copy(pared).lerp(d.center, 0.15);
        d.humoT = HUMO.cada; this.nubes.push({ p, t: HUMO.dura, r: HUMO.radio, de: d.num }); this.ev.onWarn?.("charge", d.center, 0.4, false);
        const fx = animeFx(this.scene), c = d.center; for (let i = 0; i < 6; i++) fx.humo(_va.copy(c).lerp(p, i / 6).clone(), 0.5, 2, 0xa8aca6, 0.8, 0.42); // (chorro del dron a la nube)
      } else if (k === "cybersapper" && d.alive && d.chase && !d.knockedDown && (d.obraT -= dt) <= 0) {
        if (!d.seesPlayer || this.mines.filter((m) => m.de === d).length >= MINA.max) { d.obraT = 0.6; continue; }
        const t = this.targetInfo(d, this.targetsCore(d), true).pos, p = sitioMina(d.group.position, t, (Math.random() - 0.5) * 0.9);
        const pared = segmentBlocked(_va.copy(d.group.position).setY(d.group.position.y + 0.35), _vb.copy(p).setY(p.y + 0.35)); if (pared || Math.hypot(p.x - t.x, p.z - t.z) < 3.2 || this.mines.some((m) => m.at.distanceTo(p) < 2)) { d.obraT = 0.6; continue; }
        d.obraT = MINA.cada; this.ponMina(d, p);
      } else if (k === "webspider" && d.alive && d.chase && !d.knockedDown && (d.obraT -= dt) <= 0) d.obraT = this.tiendeCable(d) ? CABLE.cada : 0.7;
      else if (k === "fieldmender" && d.alive) this.levanta(d, dt);
      else if (k === "cybertech" && d.alive) this.monta(d, dt);
      else if (k === "fieldturret" && d.alive && d.madre && !d.madre.alive) { if ((d.obraT += dt) > OBRA.alCaer) d.damage(1e6, null, false, d.center); }
      else if (k === "roofspider") this.descuelga(d, dt);
      else if (k === "stalker" && d.alive) this.acecha(d, dt);
      else if (k === "cyberhammer" && d.alive) this.mazazo(d, dt);
      else if (k === "cyberscout" && d.alive) this.reubica(d, dt);
      else if (k === "mortarmech" && d.alive) this.retrocede(d);
      else if (k === "cybermarker") {
        const ti = this.targetInfo(d, this.targetsCore(d), true), to = _vb.copy(ti.pos); to.y += ti.y - 0.15;
        const from = this.muzzle(d, _mz) ? _mz : _mz.copy(d.center), ve = d.alive && !d.knockedDown && !ti.turret && !this.targetsCore(d) && from.distanceTo(to) < MARCA.alcance && !segmentBlocked(from, to) && !this.nubes.some((n) => cruzaNube(n, from, to));
        const antes = d.marcaT; d.marcaT = d.alive ? pasoMarca(antes, ve, dt) : 0; if (antes === 0 && d.marcaT > 0) this.ev.onWarn?.("beam", d.center, MARCA.fija, false);
        let m = this.marcas.get(d); const q = d.marcaT / MARCA.fija; if (q >= 1) fijado = true;
        if (!ve) { if (m) m.visible = false; if (!d.alive && m) { disposeLoose(m, SHARED_GEO); this.marcas.delete(d); } continue; }
        if (!m) { m = new THREE.Mesh(laserGeo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.marcas.set(d, m); this.scene.add(m); }
        // (buscando: ámbar, fino y parpadeando cada vez más deprisa; fijado: rojo, más grueso y firme)
        const mt = m.material as THREE.MeshBasicMaterial, w = q >= 1 ? 2.1 : 1.1; m.visible = true; mt.color.setHex(q >= 1 ? 0xff1c10 : 0xffa020); mt.opacity = q >= 1 ? 0.8 : 0.22 + 0.4 * q * (Math.sin(this.clock * (14 + 34 * q)) > 0 ? 1 : 0.35);
        m.scale.set(w, w, from.distanceTo(to)); m.position.copy(from).lerp(to, 0.5); m.lookAt(to);
      }
    }
    this.fijado = fijado;
    for (const n of [...this.nubes]) {
      n.t -= dt; const due = this.alive.find((d) => d.num === n.de); if (!due?.alive) n.t = Math.min(n.t, HUMO.alCaer);
      if (n.t <= 0) { this.nubes.splice(this.nubes.indexOf(n), 1); continue; }
      const fx = animeFx(this.scene); if (n.t > 0.9 && Math.random() < dt * 15) { const a = Math.random() * TAU2, r = Math.sqrt(Math.random()) * n.r * 0.72; fx.humo(new THREE.Vector3(n.p.x + Math.cos(a) * r, n.p.y + (Math.random() - 0.35) * 1.7, n.p.z + Math.sin(a) * r), 1.5, 1, 0x9a9e98, 1.9, 0.36); }
    }
  }
  private quitaDiana(o: THREE.Object3D) { const i = this.dianas?.indexOf(o) ?? -1; if (i >= 0) this.dianas!.splice(i, 1); }
  private quitaMina(m: (typeof this.mines)[number]) { if (m.cuerpo) this.quitaDiana(m.cuerpo); disposeLoose(m.mesh, SHARED_GEO); this.mines.splice(this.mines.indexOf(m), 1); }
  /** Mina del zapador: disco metálico con testigo. Vuela en arco, se arma y se revienta de un tiro. */
  private ponMina(d: Dummy, at: THREE.Vector3) {
    const mesh = new THREE.Mesh(minaAro, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
    const cuerpo = new THREE.Mesh(minaCuerpo, [new THREE.MeshStandardMaterial({ color: 0x34332c, roughness: 0.55, metalness: 0.65 }), new THREE.MeshStandardMaterial({ color: 0x120a06, emissive: 0xffa030, emissiveIntensity: 0.4 }), new THREE.MeshStandardMaterial({ color: 0x7c6a34, roughness: 0.6, metalness: 0.4 })]);
    cuerpo.castShadow = true; mesh.rotation.x = -Math.PI / 2; mesh.position.copy(d.center); mesh.add(cuerpo); this.scene.add(mesh);
    const mn: (typeof this.mines)[number] = { at, r: MINA.radio, dmg: d.chase!.damage * MINA.dano, arm: MINA.arma, t: MINA.dura, mesh, de: d, vuelo: 0, desde: d.center.clone(), cuerpo };
    cuerpo.userData = { surface: "metal", sinFisica: true, onShot: () => this.revienta(mn) };
    this.dianas?.push(cuerpo); this.mines.push(mn); this.ev.onWarn?.("beep", at.clone().setY(at.y + 0.3), 0.5, false);
  }
  /** Le has dado a una mina: estalla donde está y alcanza también a los suyos. */
  revienta(mn: { at: THREE.Vector3; r: number; dmg: number; mesh: THREE.Mesh }) {
    const m = this.mines.find((x) => x === mn); if (!m) return; const p = m.mesh.position.clone(); p.y += 0.25; this.quitaMina(m); this.ev.onBlast?.(p, m.r);
    const y = this.player(), h = segmentBlocked(p, _vb.set(y.x, y.y + LOS_SHIN, y.z)) ? 0 : blastDamage(Math.hypot(y.x - p.x, y.z - p.z), m.r, m.dmg); if (h > 0) this.ev.onPlayerHit(h, "explosive");
    for (const d of [...this.dummies]) { if (!d.alive || d.intangible) continue; const l = d.center.distanceTo(p); if (l < m.r + 0.4 && !segmentBlocked(p, d.center)) d.damage(MINA_A_LOS_SUYOS * (1 - 0.5 * l / (m.r + 0.4)), "explosive", false, d.center); }
  }
  private quitaCable(c: (typeof this.cables)[number]) { for (const a of c.anclas) this.quitaDiana(a); disposeLoose(c.g, SHARED_GEO); this.cables.splice(this.cables.indexOf(c), 1); }
  /** La tejedora tiende un cable delante del objetivo, de lado a lado de su camino. false: no hay sitio o no te ve. */
  private tiendeCable(d: Dummy): boolean {
    if (!d.seesPlayer || this.targetsCore(d) || this.cables.some((c) => c.de === d)) return false;
    const t = this.targetInfo(d).pos, de = d.group.position, l = Math.hypot(t.x - de.x, t.z - de.z); if (l > CABLE.alcance || l < CABLE.ante + 1.2 || Math.abs(t.y - de.y) > 0.8) return false;
    const fx = (de.x - t.x) / l, fz = (de.z - t.z) / l, y = de.y + CABLE.alto, c = new THREE.Vector3(t.x + fx * CABLE.ante, y, t.z + fz * CABLE.ante), lado = (s: number) => { const p = new THREE.Vector3(c.x - fz * s * CABLE.medio, y, c.z + fx * s * CABLE.medio), w = segmentBlocked(c, p); return w ? w.clone().lerp(c, 0.04).setY(y) : p; };
    if (segmentBlocked(_va.set(t.x, y, t.z), c)) return false;
    const a = lado(1), b = lado(-1); if (a.distanceTo(b) < 1.6 || this.cables.some((q) => q.a.distanceTo(a) < 1.5)) return false;
    const g = new THREE.Group(), hilo = new THREE.Mesh(cableGeo, new THREE.MeshStandardMaterial({ color: 0x2a1c12, emissive: 0x58d8ff, emissiveIntensity: 0.15, roughness: 0.5 })); hilo.position.copy(a).lerp(b, 0.5); hilo.scale.set(1, 1, a.distanceTo(b)); hilo.lookAt(b); g.add(hilo);
    const it: (typeof this.cables)[number] = { a, b, t: CABLE.dura, carga: CABLE.carga, de: d, g, hilo, anclas: [] };
    for (const p of [a, b]) { const m = new THREE.Mesh(anclaGeo, [new THREE.MeshStandardMaterial({ color: 0x3c4148, roughness: 0.45, metalness: 0.75 }), new THREE.MeshStandardMaterial({ color: 0x7a4a34, roughness: 0.35, metalness: 0.05 }), new THREE.MeshStandardMaterial({ color: 0x0a1418, emissive: 0x58d8ff, emissiveIntensity: 0.3 })]); m.position.copy(p).setY(p.y - CABLE.alto + 0.2); m.castShadow = true; m.userData = { surface: "metal", sinFisica: true, onShot: () => this.corta(it) }; it.anclas.push(m); g.add(m); this.dianas?.push(m); }
    this.scene.add(g); this.cables.push(it); this.ev.onWarn?.("beep", c, CABLE.carga, false); const f = animeFx(this.scene); for (const p of [a, b]) f.haz(d.center, p, 0x58d8ff, 0.02, 0.25, 0.4); return true;
  }
  /** Cortado: un chispazo en cada punta y se acabó. */
  corta(c: { a: THREE.Vector3; b: THREE.Vector3 }) { const q = this.cables.find((x) => x === c); if (!q) return; const f = animeFx(this.scene); for (const p of [q.a, q.b]) f.descarga(p, 0x58d8ff, 0.45, 4); this.quitaCable(q); }
  private updateCables(dt: number) {
    for (const c of [...this.cables]) {
      c.t -= dt; c.carga -= dt; if (c.t <= 0 || !c.de.alive) { if (!c.de.alive) this.corta(c); else this.quitaCable(c); continue; }
      const viva = c.carga <= 0, i = viva ? 1.7 + 0.7 * Math.sin(this.clock * 31) : 0.15; (c.hilo.material as THREE.MeshStandardMaterial).emissiveIntensity = i; for (const a of c.anclas) (a.material as unknown as THREE.MeshStandardMaterial[])[2].emissiveIntensity = i;
      if (!viva) continue;
      if (Math.random() < dt * 5) animeFx(this.scene).descarga(_va.copy(c.a).lerp(c.b, Math.random()).clone(), 0x58d8ff, 0.16, 1);
      if (pisaCable(c.a, c.b, this.player())) { this.corta(c); this.ev.onPlayerHit(CABLE.dano, "melee", undefined, "shock"); }
    }
  }
  private restoPara(d: Dummy) { let m: (typeof this.restos)[number] | null = null, l = LEVANTA.busca as number; for (const r of this.restos) { const q = r.p.distanceTo(d.group.position); if (q < l) { l = q; m = r; } } return m; }
  /** Reparador de campo: se pone encima del robot caído y, si le dejas, lo levanta con media vida. Darle le quita avance. */
  private levanta(d: Dummy, dt: number) {
    const r = this.restoPara(d), hp = d.health; if (d.vidaAntes > hp) d.obraT = Math.max(0, d.obraT - 0.5); d.vidaAntes = hp;
    if (!r || Math.hypot(r.p.x - d.group.position.x, r.p.z - d.group.position.z) > LEVANTA.alcance || segmentBlocked(d.center, _va.copy(r.p).setY(r.p.y + 0.4))) { d.obraT = Math.max(0, d.obraT - dt); return; }
    if (d.obraT === 0) this.ev.onWarn?.("charge", r.p, LEVANTA.tarda, false);
    const antes = Math.floor(d.obraT * 9); d.obraT += dt; const f = animeFx(this.scene), k = d.obraT / LEVANTA.tarda;
    if (Math.floor(d.obraT * 9) !== antes) { const p = new THREE.Vector3(r.p.x + (Math.random() - 0.5) * 0.7, r.p.y + 0.2 + Math.random() * 0.5, r.p.z + (Math.random() - 0.5) * 0.7); d.beamT = 0.3; d.beamTo.copy(p); f.haz(d.center, p, 0xffc24a, 0.035 + 0.03 * k, 0.16, 0.8); f.descarga(p, 0xffc24a, 0.2 + 0.25 * k, 2); }
    r.t = Math.max(r.t, 1); if (d.obraT < LEVANTA.tarda) return;
    d.obraT = 0; this.restos.splice(this.restos.indexOf(r), 1); f.anillo(r.p.clone().setY(r.p.y + 0.06), 0xffc24a, 1.6);
    const n = this.spawnAt(r.key as keyof typeof KINDS, r.p.clone()), l = n.layers[n.layers.length - 1]; n.levantado = true; n.madre = r.de; l.value = l.max * LEVANTA.vida; r.de.group.visible = false; if (n.chase) { n.chase.cd = 1.2; if (d.chase?.clamp) n.chase.clamp = d.chase.clamp; }
  }
  /** Altura del techo en un punto (null: no hay). La pone quien sabe de salas. */ techo: ((p: THREE.Vector3) => number | null) | null = null;
  private hilos = new Map<Dummy, THREE.Mesh>();
  private colgar(d: Dummy) {
    const h = this.techo?.(d.group.position) ?? null, y = d.group.position.y; if (h === null || h - y < TECHO.min) return;
    const c = Math.min(h - 0.08, y + TECHO.max); if (segmentBlocked(_va.copy(d.group.position).setY(y + 0.4), _vb.copy(d.group.position).setY(c - 0.2))) return; // (algo debajo o encima: por el suelo)
    d.cuelga = c; d.muro = d.group.position.clone(); d.obraT = TECHO.espera; d.vidaAntes = d.health; d.group.position.y = c;
    if (h - c > 0.3) { const m = new THREE.Mesh(cableGeo, new THREE.MeshStandardMaterial({ color: 0x8a8d90, roughness: 0.4, metalness: 0.6 })); m.position.set(d.group.position.x, (h + c) / 2, d.group.position.z); m.rotation.x = Math.PI / 2; m.scale.set(0.7, 0.7, h - c); this.scene.add(m); this.hilos.set(d, m); }
  }
  /** Araña de techo: cuelga quieta; al acercarte, darle o cansarse, avisa (aro en el suelo) y cae. */
  private descuelga(d: Dummy, dt: number) {
    if (d.cuelga === null) return; const p = d.group.position, t = this.targetInfo(d, this.targetsCore(d), true).pos, suelta = () => { const m = this.hilos.get(d); if (m) { disposeLoose(m, SHARED_GEO); this.hilos.delete(d); } };
    if (!d.alive) { d.cuelga = null; suelta(); return; }
    d.obraT -= dt; const cerca = Math.hypot(t.x - p.x, t.z - p.z) < TECHO.radio && Math.abs(t.y - p.y) < TECHO.max + 3, herida = d.health < d.vidaAntes, suelo = d.muro!.y;
    if (d.marcaT <= 0) { if (!cerca && !herida && d.obraT > 0) return; d.marcaT = 1e-4; this.ev.onWarn?.("charge", d.center, TECHO.aviso, false); const f = animeFx(this.scene); f.anillo(new THREE.Vector3(p.x, suelo + 0.06, p.z), 0xff7a30, TECHO.toca); f.descarga(_va.copy(p).setY(p.y - 0.4).clone(), 0xff7a30, 0.3, 3); return; }
    d.marcaT += dt; if (d.marcaT < TECHO.aviso) return;
    // (se da la vuelta y cae: `caeT` la lleva hasta el suelo)
    suelta(); d.cuelga = Math.max(suelo, d.cuelga - TECHO.cae * dt * Math.min(1, 0.35 + (d.marcaT - TECHO.aviso) * 5));
    const giro = Math.min(1, (d.marcaT - TECHO.aviso) / 0.22); p.y = d.cuelga; d.vuelta = 1 - giro; if (d.cuelga > suelo + 0.02) return;
    d.cuelga = null; d.vuelta = 1; d.marcaT = 0; p.y = suelo; d.group.rotation.z = 0; animeFx(this.scene).anillo(p.clone().setY(suelo + 0.05), 0xffb080, TECHO.toca * 1.2);
    d.muro = null; const h = Math.hypot(t.x - p.x, t.z - p.z); if (h < TECHO.toca && Math.abs(t.y - suelo) < 1.2 && !this.targetsCore(d)) { const ti = this.targetInfo(d, false); if (ti.turret) ti.turret.hit(TECHO.dano); else this.ev.onPlayerHit(TECHO.dano, "melee", p); } else d.aturde(TECHO.tonta);
  }
  /** Acechador: mientras lo miras ronda a distancia; si dejas de mirarlo (o se cansa), entra. */
  private acecha(d: Dummy, dt: number) {
    const L = this.listener?.(), ti = this.targetInfo(d, this.targetsCore(d), true), p = d.group.position, l = Math.hypot(p.x - ti.pos.x, p.z - ti.pos.z);
    const me = !!L && !ti.turret && !this.targetsCore(d) && l < 26 && mirado(ti.pos, _va.set(0, 0, -1).applyQuaternion(L.quat), p) && !segmentBlocked(d.center, _vb.copy(ti.pos).setY(ti.pos.y + ti.y));
    if (d.acecho) { d.obraT -= me ? dt : 0; if (!me || d.obraT <= 0) { if (d.obraT <= 0) d.obraT = -ACECHO.rehace; d.acecho = null; } }
    else if (d.obraT < 0) { d.obraT += dt; if (d.obraT >= 0) d.obraT = ACECHO.paciencia; } // (se ha cansado: entra y tarda en volver a rondar)
    else if (me && l > 4.2 && !d.amagando && !d.enSalto) d.acecho = new THREE.Vector3();
    if (!d.acecho) return;
    rondaAcecho(ti.pos, p, d.lado, d.acecho); d.chase?.clamp?.(d.acecho);
    if (segmentBlocked(d.center, _vb.copy(d.acecho).setY(d.center.y))) d.lado = -d.lado;
    d.sinSalto(0.35); if (d.chase) d.chase.cd = Math.max(d.chase.cd, 0.3);
  }
  /** Rompemuros: si entre él y tú hay algo que se rompe y lo tiene delante, mazazo. */
  private mazazo(d: Dummy, dt: number) {
    if (d.muro) { if (d.amagando) return; const at = d.muro; d.muro = null; if (d.obraT > 0) { d.obraT = MAZAZO.cada; this.ev.onMazazo?.(at, MAZAZO.radio, MAZAZO.fuerza); const f = animeFx(this.scene); for (let i = 0; i < 4; i++) f.humo(at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, Math.random() * 0.4, (Math.random() - 0.5) * 0.8)), 0.8, 1, 0x9a9690, 0.9, 0.4); } return; }
    if ((d.obraT -= dt) > 0 || d.amagando || d.knockedDown || !d.chase) return;
    const ti = this.targetInfo(d, this.targetsCore(d), true), p = d.group.position, a = _va.copy(p).setY(p.y + 0.6), l = Math.hypot(ti.pos.x - p.x, ti.pos.z - p.z); if (l > 14) { d.obraT = 0.3; return; }
    const b = _vb.copy(ti.pos).sub(p).setY(0).normalize().multiplyScalar(Math.min(l, MAZAZO.alcance)).add(a), h = segmentBlocked(a, b); if (!h) { d.obraT = 0.12; return; }
    const at = h.clone().add(_vc.copy(b).sub(a).setY(0).normalize().multiplyScalar(0.25)).setY(p.y + 0.7);
    if (!this.ev.rompible?.(at) || !d.amaga(CQC.cyberhammer.wind, d.chase.damage)) { d.obraT = 0.4; return; }
    d.muro = at; d.obraT = 1;
  }
  /** Francotirador móvil: en cuanto dispara, corre a otro ángulo; hasta llegar no vuelve a apuntar. */
  private reubica(d: Dummy, dt: number) {
    const c = d.chase; if (!c) return;
    if (d.acecho) { d.obraT -= dt; c.range = 0.6; c.cd = Math.max(c.cd, 0.45); if (d.obraT <= 0 || Math.hypot(d.acecho.x - d.group.position.x, d.acecho.z - d.group.position.z) < 0.8) { d.acecho = null; c.range = data.ranged.cyberscout.range; } return; }
    if (d.shotsFired <= d.vidaAntes || d.knockedDown || this.targetsCore(d)) return; d.vidaAntes = d.shotsFired; d.lado = -d.lado;
    const t = this.targetInfo(d, false, true).pos, p = d.group.position;
    for (const q of sitiosReubica(t, p, d.lado)) { c.clamp?.(q); if (Math.hypot(q.x - p.x, q.z - p.z) < REUBICA.paso || Math.abs(groundY(q.x, q.z, p.y + 0.4) - p.y) > 0.3 || segmentBlocked(_va.copy(p).setY(p.y + 0.5), _vb.copy(q).setY(p.y + 0.5))) continue; d.acecho = q; d.obraT = REUBICA.tope; return; }
  }
  /** Mech de mortero: tres granadas que caen de lo alto; cada sitio se marca antes. */
  private mortero(d: Dummy, dmg: number) {
    const ti = this.targetInfo(d, this.targetsCore(d), true), de = d.group.position; if (Math.hypot(ti.pos.x - de.x, ti.pos.z - de.z) < MORTERO.min) { d.chase!.cd = 0.4; return; }
    const f = animeFx(this.scene), boca = d.center.add(new THREE.Vector3(0, 0.8, 0)); f.impacto(boca, 0xffa040, 0.9, 0.16); for (let i = 0; i < 4; i++) f.humo(boca.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, i * 0.35, (Math.random() - 0.5) * 0.4)), 0.6, 1, 0x9a9690, 0.9, 0.4); d.fireT = 0.3;
    sitiosMortero(de, ti.pos).forEach((q, i) => { d.chase?.clamp?.(q); const h = this.techo?.(q) ?? null; this.strike(q, MORTERO.radio, MORTERO.vuelo + i * MORTERO.entre, dmg, q.clone().setY(q.y + Math.min(MORTERO.alto, h === null ? MORTERO.alto : h - 0.4)), ti.turret, this.targetsCore(d)); });
  }
  /** De cerca el mech de mortero no tiene ángulo: da marcha atrás. */
  private retrocede(d: Dummy) {
    const c = d.chase; if (!c) return; const t = this.targetInfo(d, this.targetsCore(d), true).pos, p = d.group.position, x = p.x - t.x, z = p.z - t.z, l = Math.hypot(x, z) || 1;
    if (l > MORTERO.min + (d.acecho ? 1.5 : 0) || this.targetsCore(d)) { d.acecho = null; c.range = data.ranged.mortarmech.range; return; }
    d.acecho ??= new THREE.Vector3(); d.acecho.set(p.x + (x / l) * 3, p.y, p.z + (z / l) * 3); c.clamp?.(d.acecho); c.range = 0.5; c.cd = Math.max(c.cd, 0.5);
  }
  /** Técnico: monta una torreta ligera delante. Darle le quita avance; una cada vez. */
  private monta(d: Dummy, dt: number) {
    const hp = d.health, tocado = d.vidaAntes > hp; d.vidaAntes = hp; if (d.obraT < 0) { d.obraT = Math.min(0, d.obraT + dt); return; }
    const mia = this.alive.some((q) => q.alive && q.madre === d); if (mia) { d.obraT = -OBRA.cada; d.muro = null; return; }
    if (!d.muro) { // (elige sitio)
      const t = this.targetInfo(d, this.targetsCore(d), true).pos, p = d.group.position, l = Math.hypot(t.x - p.x, t.z - p.z) || 1; if (!d.seesPlayer || d.knockedDown || l > OBRA.alcance || l < 5) { d.obraT = -0.5; return; }
      const fx = (t.x - p.x) / l, fz = (t.z - p.z) / l;
      for (const [a, s] of OBRA_SITIOS) { const q = new THREE.Vector3(p.x + fx * a - fz * s, p.y, p.z + fz * a + fx * s), c = q.clone(); d.chase?.clamp?.(c); if (c.distanceTo(q) > 0.05 || segmentBlocked(d.center, _vb.copy(q).setY(p.y + 0.3)) || Math.abs(groundY(q.x, q.z, p.y + 0.4) - p.y) > 0.15) continue; d.muro = q; break; }
      if (!d.muro) { d.obraT = -0.8; return; } this.ev.onWarn?.("charge", d.muro, OBRA.tarda, false);
    }
    const q = d.muro, antes = Math.floor(d.obraT * 8); if (d.knockedDown || q.distanceTo(d.group.position) > 3.4) { d.muro = null; d.obraT = -1; return; }
    d.obraT = tocado ? Math.max(0, d.obraT - OBRA.retraso) : d.obraT + dt; d.obrando = 0.2; if (d.chase) d.chase.cd = Math.max(d.chase.cd, 0.4);
    const f = animeFx(this.scene), k = d.obraT / OBRA.tarda; if (Math.floor(d.obraT * 8) !== antes) { const c = new THREE.Vector3(q.x + (Math.random() - 0.5) * 0.4, q.y + 0.1 + Math.random() * 0.9 * k, q.z + (Math.random() - 0.5) * 0.4); f.haz(d.center, c, 0xffc24a, 0.02, 0.14, 0.7); f.descarga(c, 0xffc24a, 0.14 + 0.16 * k, 2); }
    if (d.obraT < OBRA.tarda) return;
    d.obraT = -OBRA.cada; d.muro = null; f.anillo(q.clone().setY(q.y + 0.05), 0xffc24a, 0.9);
    const n = this.spawnAt("fieldturret", q.clone()); n.madre = d; n.levantado = true; if (n.chase) { n.chase.cd = 1.1; if (d.chase?.clamp) n.chase.clamp = d.chase.clamp; }
  }
  /** La portadora ha caído: sus crías saltan del lomo, cada una hacia un lado. */
  private crias(d: Dummy) {
    const n = d.suelta(), p = d.group.position, clamp = d.chase?.clamp, a0 = d.group.rotation.y;
    for (let i = 0; i < Math.min(n, PORTADORA.crias); i++) {
      const a = a0 + (i / n) * TAU2, q = new THREE.Vector3(p.x + Math.sin(a) * PORTADORA.salto, p.y, p.z + Math.cos(a) * PORTADORA.salto), pared = segmentBlocked(_va.copy(p).setY(p.y + 0.4), _vb.copy(q).setY(p.y + 0.4)); if (pared) q.copy(p); if (clamp) clamp(q);
      const c = this.spawnAt("swarmling", q); c.group.position.y = p.y + 0.55; c.madre = d; if (c.chase) { c.chase.cd = 0.9; if (clamp) c.chase.clamp = clamp; } // (nace en alto: cae y arranca; el primer mordisco, a los 0,9 s)
    }
    animeFx(this.scene).impacto(d.center, 0xffb040, 0.7, 0.16);
  }
  /** Quita los cuerpos que ya han desaparecido (con las oleadas paradas, p. ej. en una incursión). */
  private tidy() { for (const d of [...this.alive]) if (d.gone) { this.remove(d); this.alive.splice(this.alive.indexOf(d), 1); } }
  private remove(d: Dummy) { this.turnos.quita(d.num); this.golpes.quita(d.num);
    // (las piezas propias del enemigo —el anillo del comandante— se liberan; su modelo es compartido y no se toca)
    for (const c of [...d.group.children]) if (c.userData.owned) disposeLoose(c, SHARED_GEO);
    this.scene.remove(d.group); d.bar.remove(); d.dispose();
    const i = this.dummies.indexOf(d); if (i >= 0) this.dummies.splice(i, 1);
  }

  /** Soldados básicos aún sin teñir (su modelo se monta un poco después de aparecer). */
  private unpainted = new Set<Dummy>();
  update(dt: number) {
    for (const d of this.unpainted) if (!d.alive || wavePaint(d.group)) this.unpainted.delete(d);
    // Esferas en vuelo (siguen aunque se pare la oleada un instante)
    const eye = this.player().clone().add(new THREE.Vector3(0, 1.3, 0));
    for (const o of [...this.orbs]) {
      o.t -= dt;
      _vp.copy(o.mesh.position); // (de dónde a dónde en este paso: si cruza un obstáculo, muere ahí)
      o.mesh.position.addScaledVector(o.v, dt); o.mesh.rotation.y += dt * 6;
      const p = o.mesh.position;
      const wall = segmentBlocked(_vp, p);
      // Impacto contra el jugador por el tramo recorrido en el fotograma (una bala rápida no se cuela entre pasos); si en
      // el mismo tramo hay una pared antes que el jugador, gana la pared.
      const turret = o.turret && o.turret.hp > 0 ? o.turret : undefined;
      const targetEye = turret ? turret.pos.clone().setY(turret.pos.y + turret.aimY) : eye, hitT = segmentHitsPlayer(_vp, p, targetEye);
      const len = _vp.distanceTo(p) || 1;
      if (wall && (hitT === null || _vp.distanceTo(wall) / len <= hitT)) { if (o.boom) this.blast(wall, o.boom, o.dmg, eye, turret); else { this.spark(wall); this.ev.onWallHit?.(wall); } disposeLoose(o.mesh, SHARED_GEO); this.orbs.splice(this.orbs.indexOf(o), 1); continue; }
      const hit = hitT !== null;
      const coreHit = o.core && this.core && p.distanceTo(this.core.pos.clone().setY(1.2)) < 1.4;
      if (coreHit) this.core!.hit(o.dmg);
      else if (hit && o.boom) this.blast(p, o.boom, o.dmg, eye, turret);
      else if (hit && turret) turret.hit(o.dmg);
      else if (hit) this.ev.onPlayerHit(o.dmg, "orb"); // (sin from sintético p−v: no es la posición del tirador; la cúpula anula lo desconocido y el cebo no depende de from)
      if (!hit && o.boom && (o.t <= 0 || p.y < 0)) this.blast(p, o.boom, o.dmg, eye, turret);
      if (hit || coreHit || o.t <= 0 || p.y < 0) { disposeLoose(o.mesh, SHARED_GEO); this.orbs.splice(this.orbs.indexOf(o), 1); }
    }
    this.updatePuffs(dt);
    for (const b of [...this.beams]) { b.t -= dt; (b.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, b.t / 0.3) * 0.8; if (b.t <= 0) { disposeLoose(b.m, SHARED_GEO); this.beams.splice(this.beams.indexOf(b), 1); } }
    // Comandante: los suyos a menos de 10 m van más rápido y pegan más fuerte (anillo bajo él)
    for (const c of this.alive) if (c.alive && c.kind.key === "commander") { for (const o of this.alive) if (o !== c && o.alive && o.group.position.distanceTo(c.group.position) < 10) o.buffT = 0.3; }
    this.squadTick(dt);
    this.tanda(dt);
    this.updateDomesMines(dt); this.updateCables(dt);
    for (const d of this.alive) this.tell(d);
    this.keepApart(dt);
    for (const b of [...this.bursts]) {
      b.t -= dt; if (b.t > 0) continue;
      if (!b.d.alive || b.n <= 0) { this.bursts.splice(this.bursts.indexOf(b), 1); continue; }
      if (b.gm) { b.n--; b.t = b.gm.gap; this.gunShot(b.d, b.speed, b.dmg, b.gm); continue; }
      b.n--; b.t = 0.13;
      const punto = b.fan?.shift();
      this.orb(b.d, b.speed, b.dmg, punto ? 0 : (Math.random() - 0.5) * 0.06, true, undefined, punto);
    }
    for (const a of [...this.aims]) {
      a.t -= dt; const from = this.muzzle(a.d, _mz) ? _mz.clone() : a.d.center.add(new THREE.Vector3(0, 0.05, 0)), target = this.targetInfo(a.d, this.targetsCore(a.d), true), to = target.pos.clone().add(new THREE.Vector3(0, target.y, 0));
      const wall = segmentBlocked(from, to), end = wall ?? to, len = from.distanceTo(end); // (el láser se corta en la pared)
      a.line.scale.set(1, 1, len); a.line.position.copy(from).lerp(end, 0.5); a.line.lookAt(end);
      (a.line.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.5 * (1 - a.t / 1.2) * (Math.sin(a.t * 40) > -0.3 ? 1 : 0.4);
      // (si al disparar hay una pared en medio, no dispara: el aviso nunca atraviesa la geometría)
      if (a.t <= 0 || !a.d.alive) { disposeLoose(a.line, SHARED_GEO); this.aims.splice(this.aims.indexOf(a), 1); if (a.d.alive && !segmentBlocked(from, to)) { this.orb(a.d, a.speed, a.dmg, 0, true); a.d.shotsFired++; } }
    }
    for (const s of [...this.strikes]) {
      s.t -= dt; const k = 1 - Math.max(0, s.t) / s.max;
      groundTick(s.ring, k, s.max - s.t);
      if (s.shell) {
        _vp.copy(s.shell.m.position);
        s.shell.m.position.lerpVectors(s.shell.from, s.at, k * k); // (cae acelerando)
        // (bomba o misil que da en un obstáculo: revienta ahí; el aviso del suelo pasa al punto de impacto y estalla ya)
        const wall = segmentBlocked(_vp, s.shell.m.position);
        if (wall) {
          this.scene.remove(s.shell.m); s.shell = undefined;
          s.at.set(wall.x, sueloBajo(wall), wall.z); s.t = Math.min(s.t, 0.02);
          s.ring.position.set(wall.x, s.at.y + 0.04, wall.z);
        }
      }
      if (s.t > 0) continue;
      disposeLoose(s.ring, SHARED_GEO); if (s.shell) this.scene.remove(s.shell.m);
      this.strikes.splice(this.strikes.indexOf(s), 1);
      this.ev.onBlast?.(s.at.clone().setY(s.at.y + 0.3), s.r);
      // (la torreta y el núcleo tampoco reciben el strike a través de cobertura: misma línea que al jugador, del
      // punto de impacto a ras de suelo al punto de mira de la torreta (pos.y + aimY) o a la posición del núcleo;
      // el radio en XZ y el daño no cambian)
      if (s.turret) { const hurtTurret = blastDamage(Math.hypot(s.turret.pos.x - s.at.x, s.turret.pos.z - s.at.z), s.r, s.dmg); if (hurtTurret > 0 && !segmentBlocked(_va.set(s.at.x, s.at.y + 0.06, s.at.z), _vb.set(s.turret.pos.x, s.turret.pos.y + s.turret.aimY, s.turret.pos.z))) s.turret.hit(hurtTurret); }
      if (s.core && this.core) { const hurtCore = blastDamage(Math.hypot(this.core.pos.x - s.at.x, this.core.pos.z - s.at.z), s.r, s.dmg); if (hurtCore > 0 && !segmentBlocked(_va.set(s.at.x, s.at.y + 0.06, s.at.z), _vb.copy(this.core.pos))) this.core.hit(hurtCore); }
      const pl = this.decoy?.() ?? this.player();
      // (el daño no cruza cobertura ni muros: línea de visión desde el punto de impacto a ras de suelo hasta la espinilla
      // del jugador (LOS_SHIN: los pies rozarían la plataforma en que está de pie); misma pareja que la onda del núcleo;
      // el radio y la redirección del proyectil en caída no cambian)
      const hurt = blastDamage(Math.hypot(pl.x - s.at.x, pl.z - s.at.z), s.r, s.dmg);
      if (hurt > 0 && !segmentBlocked(_va.set(s.at.x, s.at.y + 0.06, s.at.z), _vb.set(pl.x, pl.y + LOS_SHIN, pl.z))) this.ev.onPlayerHit(hurt, "explosive"); // (sin from: el punto de impacto del proyectil no es el atacante)
    }
    for (const m of [...this.salvos]) {
      if (!m.d.alive || !this.alive.includes(m.d)) { this.salvos.splice(this.salvos.indexOf(m), 1); continue; }
      if (m.t > SALVO_WARN && m.t - dt <= SALVO_WARN) this.ev.onWarn?.("charge", m.d.center, SALVO_WARN, true);
      m.t -= dt; m.d.salvoK = Math.max(0, 1 - m.t / SALVO_WARN); // (el lanzamisiles se levanta y brilla antes)
      if (m.t > 0) continue;
      m.t = 7.5; m.d.salvoK = 0;
      const target = this.targetInfo(m.d, this.targetsCore(m.d), true), p = target.pos, from = m.d.center.add(new THREE.Vector3(0, 0.9, 0));
      strikePattern({ x: p.x, z: p.z }, 4, 3.2).forEach((q, i) => this.strike(new THREE.Vector3(q.x, p.y, q.z), 2.1, 1.4 + i * 0.15, m.dmg, from, target.turret, this.targetsCore(m.d)));
    }
    for (const v of [...this.volleys]) {
      if (!v.d.alive || !this.alive.includes(v.d)) { this.volleys.splice(this.volleys.indexOf(v), 1); continue; }
      // (aviso de la ráfaga: carga medio segundo; antes salía de golpe)
      if (v.t > VOLLEY_WARN && v.t - dt <= VOLLEY_WARN) this.ev.onWarn?.("charge", v.d.center, VOLLEY_WARN, true);
      v.t -= dt; v.d.volleyK = v.t < VOLLEY_WARN ? Math.max(0, Math.min(1, 1 - v.t / VOLLEY_WARN)) : 0; if (v.t <= 0) {
        // (el jefe tampoco lanza su ráfaga a través de una columna: espera a tener ángulo)
        const toCore = (v.d as unknown as { toCore?: boolean }).toCore && this.core;
        const target = this.targetInfo(v.d, !!toCore, true), aim = toCore ? this.core!.pos.clone().setY(1.2) : target.pos.clone().add(new THREE.Vector3(0, target.y, 0));
        if (segmentBlocked(v.d.center, aim)) { v.t = 0.6; v.d.volleyK = 0; continue; }
        v.t = v.every; for (const a of [-0.22, -0.11, 0, 0.11, 0.22]) this.orb(v.d, v.speed, v.dmg, a);
      }
    }
    if (!this.active) { this.tidy(); return; }
    if (this.queue.length) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = data.spawnInterval; this.spawn(this.queue.shift()!); } }
    for (const d of [...this.alive]) {
      if (!d.alive) this.lastDead = d;
      if (d.gone) { this.remove(d); this.alive.splice(this.alive.indexOf(d), 1); }
    }
    if (!this.queue.length && !this.alive.some((d) => d.alive)) {
      if (!this.ended) { this.ended = true; this.ev.onWaveEnd(this.index, this.lastDead, this.mod ? WAVE_MODIFIERS[this.mod].reward : 1); this.pauseT = data.pauseBetween; this.lastDead = null; }
      this.pauseT -= dt;
      if (this.pauseT <= 0 && this.active) { this.ended = false; this.next(); }
    }
  }
}

/** Geometrías compartidas del jefe (se crean una vez y se reutilizan). */
/** Aviso del disparo de los módulos del núcleo (s). */ const MODULE_WARN = 0.45;
const coreBitGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
SHARED_GEO.add(coreBitGeo);

/** Lo que el jefe núcleo necesita del resto del juego; se lo pasa la incursión (raid.ts). */
export interface CoreFightWorld {
  player(): THREE.Vector3;
  /** Daño al jugador (láser y onda). */
  hit(dmg: number, kind: "orb" | "explosive"): void;
  /** Módulo nuevo (su muñeco, ya colocado por el jefe); nulo si no se puede. */
  spawnModule(hp: number): Dummy | null;
  /** Invoca enemigos (fase 2). */
  summon(n: number): void;
  /** Se acabó: quita a los enemigos que quedaran (la explosión final los revienta). */
  wipeAdds?(): void;
  /** Aviso de fase (clave de i18n). */
  announce(key: string): void;
  /** Golpe de efecto al entrar en fase (sacudida y sonido, en main). */
  phaseBlow?(n: number): void;
  /** Radio útil de la sala (m): alcance del láser y de la onda. */
  radius: number;
}

/**
 * Jefe final de la campaña «El Núcleo»: lleva la máquina de estados (coreboss.ts) y pone encima lo que se ve y lo que
 * duele: pétalos, módulos en órbita, haces y líneas de aviso en el suelo, el anillo de la onda con su hueco y los
 * proyectiles lentos de los módulos. Sin luces reales: mallas aditivas con `MeshBasicMaterial`.
 */
export class CoreBossFight {
  state: CoreBossState;
  private readonly g = new THREE.Group();
  private mods: (Dummy | null)[] = [];
  private lastHp: number[] = [];
  private lastCore: number;
  private readonly beams: THREE.Mesh[] = [];
  private readonly hot: THREE.Mesh[] = [];
  private readonly floor: THREE.Mesh[] = [];
  private readonly sparks: THREE.Mesh[] = [];
  private readonly ring: THREE.Mesh;
  private readonly gapMark: THREE.Mesh;
  private orbs: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];
  /** Lo mismo que en `Waves`: los proyectiles lentos de los módulos también se atrapan. */
  redada(toca: (p: THREE.Vector3, v: THREE.Vector3) => boolean) { const d = this.orbs.filter((o) => toca(o.m.position, o.v)); if (d.length) this.orbs = this.orbs.filter((o) => !d.includes(o)); return d.map((o) => ({ mesh: o.m as THREE.Object3D, dmg: 18 })); }
  private bits: { m: THREE.Mesh; v: THREE.Vector3; t: number }[] = [];
  private fx: { o: THREE.Mesh; t: number; max: number; grow: number }[] = [];
  private laserTick = 0;
  private waveHit = false;

  constructor(private scene: THREE.Scene, private core: Dummy, private w: CoreFightWorld, seed: number) {
    this.state = newCoreBoss(seed, Math.max(1, core.layers[0].max));
    this.lastCore = core.health;
    this.scene.add(this.g);
    const L = this.len;
    // Dos haces (el doble los pone opuestos): rayo FINO desde el núcleo hasta el punto de contacto en el suelo, con su
    // raya roja de 0,3 m marcando el barrido y un fogonazo en el impacto. Nada de cajas altas: al pasar por delante de
    // la cámara tapaban media pantalla.
    for (let i = 0; i < 2; i++) {
      // (toneMapped: false: el rojo del aviso no se apaga con el mapeado de tonos de la escena)
      const beam = new THREE.Mesh(beamHaloGeo, new THREE.MeshBasicMaterial({ color: 0xff4a1a, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      beam.name = `haz_${i + 1}`;
      beam.visible = false; this.g.add(beam); this.beams.push(beam);
      // (núcleo blanco del haz: se lee como láser y no como una niebla naranja)
      const hot = new THREE.Mesh(beamCoreGeo, new THREE.MeshBasicMaterial({ color: 0xfff4e2, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      hot.name = `haz_hot_${i + 1}`;
      hot.visible = false; this.g.add(hot); this.hot.push(hot);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, L), new THREE.MeshBasicMaterial({ color: 0xff3a18, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      line.name = `linea_${i + 1}`;
      line.position.y = 0.05; line.visible = false; this.g.add(line); this.floor.push(line);
      const spark = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      spark.name = `fogonazo_${i + 1}`;
      spark.visible = false; this.g.add(spark); this.sparks.push(spark);
    }
    // Onda: anillo con el hueco recortado (rojo/naranja) y el sector verde donde no hace daño
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64, 1, 0, Math.PI * 2), toned(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), "danger", 0xff7a3a));
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.06; this.ring.visible = false; this.g.add(this.ring);
    this.gapMark = new THREE.Mesh(new THREE.RingGeometry(0.12, 1, 32, 1, 0, Math.PI * 2), toned(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), "safe", 0x5cff8a));
    this.gapMark.rotation.x = -Math.PI / 2; this.gapMark.position.y = 0.05; this.gapMark.scale.setScalar(9); this.gapMark.visible = false; this.g.add(this.gapMark);
    this.spawnModules();
  }

  /** El jefe ha muerto (la campaña cierra el nivel por el aviso normal de la sala). */
  get dead() { return this.state.dead; }
  /** Largo del haz y alcance de la onda: el radio útil de la sala. */
  private get len() { return Math.max(6, this.w.radius); }
  private get at(): CoreAttack | null { return this.state.attack; }
  private coreAt() { return this.core.group.position; }

  /** Crea los muñecos de los módulos (el estado manda cuántos y con cuánta vida). */
  private spawnModules() {
    this.mods = []; this.lastHp = [];
    for (const m of this.state.modules) {
      const d = this.w.spawnModule(m.hp);
      this.mods.push(d); this.lastHp.push(d ? d.health : 0);
    }
  }

  update(dt: number) {
    const c = this.coreAt();
    // 1. Lo que han recibido los muñecos (balas del jugador) entra en la máquina de estados
    const coreDmg = Math.max(0, this.lastCore - this.core.health); this.lastCore = this.core.health;
    const md: { index: number; amount: number }[] = [];
    this.mods.forEach((d, i) => {
      if (!d) return;
      const v = d.health, delta = Math.max(0, this.lastHp[i] - v); this.lastHp[i] = v;
      if (delta > 0) md.push({ index: i, amount: delta });
    });
    const r = coreBossStep(this.state, dt, { damageCore: coreDmg, moduleDamage: md });
    this.state = r.state;
    for (const ev of r.events) this.onEvent(ev);
    this.updateFx(dt);
    if (this.state.dead) return;

    // 2. Núcleo: invulnerable mientras hay módulos (la zona «escudo» hace chispas al rebotar), pétalos y altura
    const inv = coreBossInvulnerable(this.state);
    this.core.invulnerable = inv;
    for (const h of this.core.hitboxes) h.userData.zone = inv ? "shield" : "body";
    this.core.openK += ((this.state.open ? 1 : 0) - this.core.openK) * Math.min(1, dt * 1.4);
    this.core.flyY = coreBossCentreY(this.state) - CORE.radius;
    const warn = this.at?.stage === "warn";
    this.core.charge = warn ? 1 - Math.min(1, this.at!.t / CORE.warn) : 0;

    // 3. Módulos en órbita (giran solos; el muñeco solo cambia de sitio) y aviso de su disparo
    this.state.modules.forEach((m, i) => {
      const d = this.mods[i];
      if (!d) return;
      d.group.position.x = c.x + Math.cos(m.angle) * CORE.moduleOrbit;
      d.group.position.z = c.z + Math.sin(m.angle) * CORE.moduleOrbit;
      d.charge = m.alive ? (m.fireT < MODULE_WARN ? 1 - Math.max(0, m.fireT) / MODULE_WARN : 0) : 0;
    });

    // 4. Haces y líneas del láser (aviso rojo fino; luego haz que barre de dentro afuera)
    const laser = this.at?.kind === "laser" ? this.at : null;
    const beamsOn = laser?.stage === "fire", warnOn = laser?.stage === "warn";
    for (let i = 0; i < 2; i++) {
      const on = !!laser && i < laser.beams;
      this.beams[i].visible = on && beamsOn;
      this.hot[i].visible = on && beamsOn;
      this.sparks[i].visible = on && beamsOn;
      this.floor[i].visible = on && (beamsOn || warnOn);
      if (!on) continue;
      const a = coreLaserAngle(laser!) + (i ? Math.PI : 0);
      this.place(this.floor[i], c.x, c.z, a);
      (this.floor[i].material as THREE.MeshBasicMaterial).color.setHex(beamsOn ? 0xff6a2c : 0xff2a1a);
      if (!beamsOn) continue;
      // Del anillo del núcleo al punto de contacto en el suelo (el borde útil de la sala): el rayo baja en diagonal y
      // barre con el ángulo del ataque.
      const from = _va.set(c.x, c.y - 0.1, c.z), to = _vb.set(c.x + Math.cos(a) * this.len, 0.1, c.z + Math.sin(a) * this.len);
      this.aim(this.beams[i], from, to);
      this.aim(this.hot[i], from, to);
      // Pegado a la cámara el haz se apaga: aunque pase por delante no ocupa más de un suspiro de pantalla
      const p = this.w.player();
      const near = this.segDist(p.x, p.y + 1.6, p.z, from, to);
      const k = THREE.MathUtils.clamp((near - 0.25) / 1.1, 0, 1);
      (this.beams[i].material as THREE.MeshBasicMaterial).opacity = (0.26 + 0.08 * Math.sin(this.state.t * 24)) * k;
      (this.hot[i].material as THREE.MeshBasicMaterial).opacity = 0.8 * k;
      const sp = this.sparks[i];
      sp.position.set(to.x, 0.14, to.z); sp.scale.setScalar(1 + 0.35 * Math.sin(this.state.t * 18));
      (sp.material as THREE.MeshBasicMaterial).opacity = 0.55 * k;
    }
    this.laserTick = beamsOn ? this.laserTick + dt : 0;
    if (beamsOn && this.laserTick >= 0.25) {
      // (por tick, no de golpe: si te pilla el barrido tienes un instante para salir)
      this.laserTick = 0;
      const p = this.w.player();
      for (let i = 0; i < laser!.beams; i++) {
        const a = coreLaserAngle(laser!) + (i ? Math.PI : 0);
        // (el haz no atraviesa pilares ni muros: línea de visión real de la boca del haz al pecho del jugador, el mismo
        // criterio de los orbes de los módulos y del «los» de los escuadrones; el daño y el radio quedan como estaban)
        if (coreLaserDistance(p.x, p.z, c.x, c.z, a, this.len) < 0.6 && !segmentBlocked(_va.set(c.x, c.y - 0.1, c.z), _vb.set(p.x, p.y + 1.4, p.z))) { this.w.hit(16, "orb"); break; }
      }
    }

    // 5. Onda de choque: anillo que crece por el suelo y hueco verde (fuera del hueco hace daño; saltando se libra)
    const wave = this.at?.kind === "wave" ? this.at : null;
    this.ring.visible = !!wave && wave.stage === "fire";
    this.gapMark.visible = !!wave && wave.stage === "warn";
    for (const m of [this.ring, this.gapMark]) { m.position.x = c.x; m.position.z = c.z; }
    if (wave) {
      if (wave.stage === "fire") this.ring.scale.setScalar(Math.max(0.2, wave.radius));
      (this.gapMark.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.18 * Math.abs(Math.sin(this.state.t * 9));
    }
    if (wave?.stage === "fire" && !this.waveHit) {
      const p = this.w.player(), d = Math.hypot(p.x - c.x, p.z - c.z);
      if (Math.abs(d - wave.radius) < 0.7) {
        if (p.y > 0.55) this.waveHit = true; // (en el aire, el anillo pasa por debajo)
        // (la onda tampoco cruza muros ni pilares: se mira desde el centro de la sala a ras de suelo, donde va el anillo)
        else if (!coreInGap(p.x, p.z, c.x, c.z, wave.angle, wave.gap) && !segmentBlocked(_va.set(c.x, 0.06, c.z), _vb.set(p.x, p.y, p.z))) { this.w.hit(42, "explosive"); this.waveHit = true; }
      }
    }
    if (!(wave?.stage === "fire") || wave.radius >= wave.max) this.waveHit = false;
  }

  /** Sitúa una barra (haz o línea) desde el núcleo hacia `a` (los modelos tienen el largo en Z). */
  private place(m: THREE.Mesh, x: number, z: number, a: number) {
    m.rotation.y = Math.PI / 2 - a;
    m.position.x = x + Math.cos(a) * this.len / 2;
    m.position.z = z + Math.sin(a) * this.len / 2;
  }

  /** Orienta y estira un rayo cilíndrico de largo 1 (eje +Y) para que vaya de `a` a `b`. */
  private aim(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.max(0.001, Math.hypot(dx, dy, dz));
    m.position.set(a.x + dx / 2, a.y + dy / 2, a.z + dz / 2);
    m.quaternion.setFromUnitVectors(UP, _vd.set(dx / len, dy / len, dz / len));
    m.scale.set(1, len, 1);
  }

  /** Distancia (m) de un punto al segmento a–b (para apagar el haz si pasa pegado a la cámara). */
  private segDist(px: number, py: number, pz: number, a: THREE.Vector3, b: THREE.Vector3) {
    const ax = b.x - a.x, ay = b.y - a.y, az = b.z - a.z;
    const t = THREE.MathUtils.clamp(((px - a.x) * ax + (py - a.y) * ay + (pz - a.z) * az) / Math.max(1e-6, ax * ax + ay * ay + az * az), 0, 1);
    return Math.hypot(px - (a.x + ax * t), py - (a.y + ay * t), pz - (a.z + az * t));
  }

  private onEvent(ev: CoreEvent) {
    switch (ev.type) {
      case "modulesSpawn": this.spawnModules(); this.w.announce("core.modules"); break;
      case "open": this.w.announce("core.open"); break;
      case "phase": this.w.announce(ev.n === 2 ? "core.phase2" : "core.phase3"); this.w.phaseBlow?.(ev.n); break;
      case "waveWarn": this.setGap(ev.angle, ev.gap); break;
      case "waveFire": this.setGap(ev.angle, ev.gap); break;
      case "summon": this.w.summon(ev.n); break;
      case "moduleFire": this.shoot(ev.i); break;
      case "dead": this.killAll(); break;
      default: break;
    }
  }

  /** Geometría del anillo con el hueco recortado, centrado en `angle` (la malla va tumbada: local +Y → −Z). */
  private setGap(angle: number, gap: number) {
    for (const [m, r0] of [[this.ring, 0.94], [this.gapMark, 0.12]] as const) {
      m.geometry.dispose();
      m.geometry = new THREE.RingGeometry(r0, 1, 64, 1, gap / 2 - angle, Math.PI * 2 - gap);
    }
  }

  /** Proyectil lento de un módulo hacia el jugador (se ve venir y se esquiva). */
  private shoot(i: number) {
    const d = this.mods[i];
    if (!d || !d.alive) return;
    const from = d.center.clone(), to = this.w.player().clone().add(new THREE.Vector3(0, 1.2, 0));
    const dir = to.sub(from).normalize();
    const m = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0xffd0a0 }));
    m.add(new THREE.Mesh(orbHalo, new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })));
    m.position.copy(from).addScaledVector(dir, 0.6);
    this.g.add(m);
    this.orbs.push({ m, v: dir.multiplyScalar(8), t: 6 });
  }

  /** Chispazo pequeño en el punto de impacto del proyectil (sin daño). */
  private spark(at: THREE.Vector3) {
    const m = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ color: 0xffd0a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(at); this.g.add(m); this.fx.push({ o: m, t: 0.2, max: 0.2, grow: 1.8 });
  }

  /** Muerte: explosión grande, módulos que revientan y fuera lo que quedara invocado. */
  private killAll() {
    // (se apagan los avisos y haces del ataque en curso)
    for (const m of [...this.beams, ...this.hot, ...this.floor, ...this.sparks, this.ring, this.gapMark]) m.visible = false;
    for (const d of this.mods) if (d?.alive) d.damage(1e9, null, false, d.center);
    this.w.wipeAdds?.();
    const c = this.coreAt();
    const fx = animeFx(this.scene), at = new THREE.Vector3(c.x, c.y, c.z); // (muerte del Núcleo: tres estallidos encadenados, columna de energía y ondas)
    fx.explosion(at, 0xff9a30, 7, { rayos: true, suelo: 0 }); fx.haz(at.clone().setY(0), at.clone().setY(26), 0xffb040, 1.8, 1.3); fx.onda(at.clone().setY(0.02), 0xff9a30, 14, "fuego");
    for (let k = 1; k < 4; k++) fx.luego(k * 0.22, () => { fx.explosion(at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 3 - 1, (Math.random() - 0.5) * 5)), 0xff9a30, 3.5, { rayos: true, suelo: 0 }); fx.anillo(at.clone().setY(0.06 + k * 0.02), 0xffd080, 10 + k * 3, 0.8); });
    for (let i = 0; i < 28; i++) {
      const bit = new THREE.Mesh(coreBitGeo, new THREE.MeshBasicMaterial({ color: i % 3 ? 0xffb060 : 0xff6a2a, transparent: true }));
      bit.position.set(c.x, c.y, c.z); bit.scale.setScalar(1 + Math.random() * 2.5);
      this.g.add(bit);
      this.bits.push({ m: bit, v: new THREE.Vector3((Math.random() - 0.5) * 16, Math.random() * 11, (Math.random() - 0.5) * 16), t: 1.6 + Math.random() });
    }
  }

  private updateFx(dt: number) {
    const p = this.w.player();
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i]; o.t -= dt;
      _vp.copy(o.m.position);
      o.m.position.addScaledVector(o.v, dt);
      const q = o.m.position;
      // (proyectil del módulo que cruza una columna o una pared: chispa y fuera, sin daño)
      const wall = segmentBlocked(_vp, q);
      if (wall) { this.spark(wall); disposeLoose(o.m, SHARED_GEO); this.orbs.splice(i, 1); continue; }
      const hit = Math.abs(q.x - p.x) < 0.6 && Math.abs(q.z - p.z) < 0.6 && q.y > p.y + 0.3 && q.y < p.y + 2;
      if (hit) this.w.hit(18, "orb");
      if (hit || o.t <= 0 || q.y < 0.15) { disposeLoose(o.m, SHARED_GEO); this.orbs.splice(i, 1); }
    }
    for (const f of this.fx) {
      f.t -= dt; const k = 1 - Math.max(0, f.t) / f.max;
      f.o.scale.setScalar(0.4 + k * f.grow);
      (f.o.material as THREE.MeshBasicMaterial).opacity = 0.85 * Math.max(0, 1 - k);
    }
    this.fx = this.fx.filter((f) => { if (f.t > 0) return true; disposeLoose(f.o, SHARED_GEO); return false; });
    for (const b of this.bits) {
      b.t -= dt; b.v.y -= 14 * dt; b.m.position.addScaledVector(b.v, dt);
      (b.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.min(1, b.t));
    }
    this.bits = this.bits.filter((b) => { if (b.t > 0) return true; disposeLoose(b.m, SHARED_GEO); return false; });
  }

  /** Quita las mallas del jefe (al salir de la incursión). */
  dispose() {
    this.scene.remove(this.g);
    this.g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.geometry !== orbGeo && m.geometry !== orbHalo && m.geometry !== coreBitGeo && m.geometry !== beamHaloGeo && m.geometry !== beamCoreGeo && m.geometry !== sparkGeo && m.geometry !== hitGeo) m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    this.orbs = []; this.bits = []; this.fx = []; this.mods = [];
  }
}

/** Vida del jugador en la sala (solo para las oleadas): regenera tras unos segundos sin recibir daño. */
export class PlayerHealth {
  static readonly BASE = data.player.health;
  max = data.player.health; value = data.player.health; private since = 99;
  /** Sin regeneración (modificador de oleada). */ noRegen = false;
  /** Nivel y habilidades: regeneración más rápida y espera más corta. */ regenMult = 1; delayMult = 1;
  /** Cambia la vida máxima (nivel, habilidades) manteniendo la proporción de vida actual. */
  setMax(m: number) { m = Math.round(m); if (m === this.max) return; this.value = (this.value / this.max) * m; this.max = m; }
  hit(dmg: number) { this.value = Math.max(0, this.value - dmg); this.since = 0; return this.value <= 0; }
  /** Arranca ya la regeneración, sin esperar al retardo (inyector). Un golpe posterior la vuelve a parar, como siempre. */
  regenNow() { this.since = 99; }
  update(dt: number) { this.since += dt; if (!this.noRegen && this.since > data.player.regenDelay * this.delayMult) this.value = Math.min(this.max, this.value + data.player.regenPerSecond * this.regenMult * (this.max / data.player.health) * dt); }
  /** Aviso del escudo unificado (16-12): al reiniciar la vida (muerte, combate nuevo) el escudo vuelve a su tope. */ onShieldReset?: () => void;
  reset() { this.value = this.max; this.since = 99; this.onShieldReset?.(); }
}
