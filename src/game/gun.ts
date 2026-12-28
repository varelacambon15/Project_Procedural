// Arma en mano: modos de disparo, habilidades, apuntado con mira y animaciones procedurales
// (inercia, balanceo, sprint táctico, salto, retroceso, recarga con cargador, corredera/cerrojo, inspección).
import { tapaCulata } from "./tapaculata";
import { Asiento } from "./asiento";
import { materia } from "./materia";
import { claseDe, tipoManejo } from "../weapons/clase";
import { PUNCH as BREAK_PUNCH } from "./breakables";
import { punchPhase, tuneFist } from "./fistTuner";
import { FistCombo, fistDamage, fistPush, type FistStep } from "./fistcombo";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mideHueco, ReticulaMira, type Hueco } from "./reticlemesh";
import { ojoVisor, radioOcular, Visor } from "./visor";
import { handgunSupportAnchor, sampleSupportSegment, supportParameter, supportTargetAt, type Support, type SupportVec } from "../weapons/grip";
import { CAL_EFFECT } from "../weapons/pistolgen";
import { cierre, muelleMag } from "./inerciaCarga";
import { liberaArma } from "./dispose";
import { gatillos } from "./gatillo";
import { ventana, abrirVentana } from "./ventana";
import type { WeaponAssembler, AssembledWeapon, AssembledPart } from "../weapons/assembler";
import { JumpOffset } from "./vmjump";
import type { PartRole, WeaponType } from "../weapons/types";
import { PELLETS } from "../weapons/generator";
import { effectiveBurst, effectiveFireMode, XP_MODULE } from "../weapons/modules";
import { isLight, lightKind } from "../weapons/lights";
import { ponLinterna, quitaLinterna } from "./luzmano";
import { isInfoModule, type AmmoLevel, type HeartBlip, type InfoModuleId } from "../weapons/infomodules";
import { paintAmmoScreen, paintHeartScreen, paintMarkChip, paintXpScreen, paintXpUp, XP_SUBE } from "./modulepaint";
import { barraXp } from "./armaxp";
const FIT_ENABLED = false;
import { BOOMERANG, boomerangAt, legsHeading, orbitVelocity } from "./thrownguns";
import { animeFx, esEnergia, sueloBajo } from "./animefx";
import { segmentBlocked, rebota } from "./projblock";
import { CHAIN_RANGE, EffectRunner, SUNCORE, chainHops, effectDef, isThrownGun, SELF_BLAST_RANGE, type FxAction, type ThrowAux, type ThrowMode } from "../weapons/effects";
import { apagaLlama, accessory, isIron } from "../weapons/accessories";
import { UBGL_GRENADE, UBGL_PELLETS, UBGL_PLASMA, fireUbgl as ubglFire, regenUbglReserve, shotgunPelletDamage, startUbglReload as ubglReloadStart, tickUbglReload, ubglEmpty, ubglOf, ubglReloadAnim, ubglState, type UbglReloadState } from "./ubgl";
import type { Item } from "./inventory";
import type { Dummy, Element, Zone } from "./dummies";
import { agrupaEnReposo, agrupaFijas, mergeStatic } from "./merge";
import { GripSolid, objectTris, type Tri } from "./gripclear";
import { MARTILLO_ATRAS, MARTILLO_DOBLE, martilloEn, separarMartillo, separarPieza } from "./hammer";
import { VIAJE_PALANCA, canonFijo, correderaDe, palancaDe, cerrojoDe, ejeTambor, martilloDoble, tamborCajon, type Cerrojo } from "./corredera";
import { Arms, HandV2, type GripResolved, handBasis, ARMS_V2, aimConePenetration, buildGripFrame, buildSupportFrame, seatGripHand, guardHeight, guardBottom, triggerFront, seatMiddle, limitGripRake, seatUnderGuard, measureGripSection, sectionDistAt, supportGripCurl, supportHandPoints, PALM_HALF, GRIP_MAX_ANG, type Curl, type GripFit, type GripSection, type HandPose } from "./arms";
import { audio, fadeOut, loadSamples, out, out as masterOut, playSample, sample, soundManifest } from "./audio";
import { cycleKind, cycleSounds, filesOfType, pickReload, pickShot, type RecargaVariante } from "./sounds";
import { settings } from "./settings";
import { NoRepeat, impactKey, pitchVar, surfaceOf } from "./surfaces";
import { CombatFx } from "./combatfx";
import { DETONADOR, Detonador, poseDetonador } from "./detonador";
import { GRENADE_KINDS } from "./grenades";
import { piernaPatada } from "./piernas";
import { poseEnergia, type EstiloEnergia } from "./manoenergia";
import { PALMA, CYCLE_TIME, GadgetGesture, ViewAnimator, VM_FOV, animParams, boltCurve, ease, golpeCurve, kickCurve, phaseAt, recoilPunch, recoilRecover, recoilShake, throwClearance, tri, type AnimInput, type GestureCurve, type GestureKind, type MovingPart, type Phase, type Pose } from "./anim";
import { BUFFER, roundsIn, seatedAt, sprintOutTime } from "./flujo";
import { STRIKE, STRIKE_CD, strikeOf, strikePose, type Strike } from "./golpe";
import { APAGADO, Fogonazo } from "./fogonazo";
import { TRACER_EVERY, flashProfile, impactMaterial, tracerColor as pickTracerColor, tracerDue, type ImpactMaterial } from "./fxpool";
import { bootModelNow, loadBootModel, preloadBootModel } from "./bootmodel";
import { gripAt, hasSequence as hasSequenceRaw, sequenceOrientAt as sequenceOrientAtRaw, sequencePathAt as sequencePathAtRaw, type HandSequence, type V4 } from "./handpath";
// Interruptor del 24/11/2026: los recorridos reales de las tandas A, B y C del encargo 49 se ven antinaturales.
// true = se usa la animación procedural de antes en todas las clases menos el fusil; false = se reactivan los recorridos reales.
const REAL_PATHS_OFF = true;
const realOff = (c: string) => REAL_PATHS_OFF && c !== 'rifle';
const hasSequence = (c: string, s: HandSequence) => !realOff(c) && hasSequenceRaw(c, s);
const sequenceOrientAt: typeof sequenceOrientAtRaw = (c, ...r) => (realOff(c) ? null : sequenceOrientAtRaw(c, ...r));
const sequencePathAt: typeof sequencePathAtRaw = (c, ...r) => (realOff(c) ? null : sequencePathAtRaw(c, ...r));
import { solveHipFit, type HipSolution } from "./hipframe";
import { sampleLeft, sampleMag, sampleNum, sampleCurva, sampleVec, type Gun6, type HandShape, type LeftKey, type MagMode, type Track } from "./vmpose";
import { cockThumb } from "./vmhammer";
import { chargePoint, chargeSide, reloadStroke } from "./vmcharge";
import { CARTUCHO_MAT, CASQUILLOS, LATON_MAT } from "./casquillos";
import { inspectionFor, precisionRight, precisionTac, gateInspect, breakAction, conPalanca, gateRounds, shotgunShells, topMag, topMagEmpty, trackFor, type VmAction } from "./vmtracks";
import { PUNCH, RECOIL_SCALE, adsRate, adsTime, camKickShot, camRecoverFactor, drawTime, reloadTime } from "./gunfeel";
import { breakReloadAmmo, breakReloadCancelsOnFire, breakReloadPlan } from "./breakreload";
import { digiPlan, digiPush, digiState, type DigiPlan, type DigiState } from "./digistruct";
import { VM_BACK, HIP_H_MAX, HIP_H_TALL, HIP_W_MAX, HIP_W_MIN, VM_SCALE_MIN, VM_SCALE_FLOOR, HIP_APPARENT_MIN_W, HIP_APPARENT_MIN_H, HIP_ENLARGE_MAX, aimScale, apparentEnlarge, hipScale, projectPoint, projectedSize } from "./vmfit";

/** Clases cuyo cargador se cambia y que tienen `reload_empty` con recorrido propio en poses.json. */
const EMPTY_RELOAD: WeaponType[] = ["pistol", "revolver", "smg", "sniper", "lmg", "bullpup"];

// (notas 19/12, «esta linterna está muy intensa»: 0,42 → 0,23, el 55 %, y el haz de 5,2 m a 4,2 m: deslumbraba en primera persona)
const LAMP_CONE_OPACITY = 0.11; // (28/12: la luz la pone luzmano.ts sobre lo que alcanza; el cono es solo el polvo del aire)
//  // haz de la linterna (antes 0.14, luego 0.42)
const LAMP_CONE_LEN = 4.2;
/** (E33) Radio (fracción del alto de pantalla) del centro que una pieza entre el ojo y el alza debe tapar para que el
 *  plano cercano la corte al apuntar con miras de hierro (~14 px a 720p: el blanco). */
export const NEAR_CUT_CENTER = 0.02;
/** (E33) ¿Alguna malla visible de `root` cruza el centro de la vista de la cámara del arma (`VM_BACK` tras `cam`) antes
 *  de `far` (distancia desde esa cámara)? Rayos al centro y a `NEAR_CUT_CENTER` del alto arriba, abajo y a los lados. */
export function centerCoveredBefore(root: THREE.Object3D, cam: THREE.Object3D, far: number): boolean {
  cam.updateMatrixWorld(); root.updateMatrixWorld(true);
  const o = cam.localToWorld(new THREE.Vector3(0, 0, VM_BACK)), k = 2 * NEAR_CUT_CENTER * Math.tan(THREE.MathUtils.degToRad(VM_FOV / 2));
  const rc = new THREE.Raycaster(); rc.near = 0.02; rc.far = far; rc.layers.enableAll();
  const shown = (x: THREE.Object3D | null) => { for (; x; x = x.parent) { if (!x.visible) return false; if (x === root) return true; } return true; };
  return ([[0, 0], [k, 0], [-k, 0], [0, k], [0, -k]] as const).some(([x, y]) => {
    rc.set(o, new THREE.Vector3(x, y, -1).normalize().transformDirection(cam.matrixWorld));
    return rc.intersectObject(root, true).some((h) => shown(h.object));
  });
}
/** (E33) Holgura de la mano para su clave (`uid:R<apuntado><gatillo>` o `uid:L…`). Si falta: en la de disparo, la del mismo
 *  apuntado con el otro estado del gatillo (`viaTrig`: su índice no vale); si no, la del otro apuntado, como siempre. */
export function pickClear<T>(clear: ReadonlyMap<string, T>, key: string, adsKey: number, right: boolean): { c: T | undefined; viaTrig: boolean } {
  const exact = clear.get(key);
  if (exact) return { c: exact, viaTrig: false };
  const swap = right ? clear.get(key.replace(/.$/, (b) => String(1 - Number(b)))) : undefined;
  if (swap) return { c: swap, viaTrig: true };
  return { c: clear.get(key.replace(/^(.*:.)(.)/, (_s, a) => a + (1 - adsKey))), viaTrig: false };
}
/** Datos del objetivo para los efectos que dependen de él (vida que le queda, robot o humano, marcas del rastreador). */
const hitCtx = (d: Dummy, big: boolean, crit: boolean) => ({ full: d.health >= d.layers[0].max, big, crit, frac: d.health / d.layers[0].max, mech: (d.kind.shape ?? "humanoid") !== "humanoid", armored: !!(d.armored || d.kind.shield), target: d, now: performance.now() / 1000 });
const REVEAL_GEO = new THREE.OctahedronGeometry(0.13, 0).scale(1, 1.6, 1); // (rombo de enemigo revelado)
/**
 * ¿Deja pasar la bala? (04/12, «mis disparos daban en una pared invisible»): el adorno fino sin colisión (noBlock) y lo
 * que está oculto (el rayo de three.js no mira la visibilidad). OJO: las piezas fusionadas siguen en la lista de blancos
 * fuera de la escena a propósito (son el molde del impacto, con su superficie), y las cajas con material invisible son
 * colisiones a propósito (vigas del hangar): esas sí paran la bala.
 */
export function ghostHit(o: THREE.Object3D): boolean {
  if (o.userData.noBlock) return true;
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return true;
  return false;
}
/** Primer impacto que de verdad para la bala. */
const solidFirst = (hits: THREE.Intersection[]) => hits.find((h) => h.object.userData.dummy || !ghostHit(h.object));
const ORB_CORE_GEO = new THREE.SphereGeometry(0.075, 12, 8), ORB_HALO_GEO = new THREE.SphereGeometry(0.17, 14, 10); // (Núcleo de Plasma)
const LEG_LEN = 0.24, LEG_GEO = new THREE.BoxGeometry(0.022, LEG_LEN, 0.03).translate(0, -LEG_LEN / 2, 0), LEG_MAT = new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.6, roughness: 0.5 }); // (arma con patas, E40)
const MINE_GEO = new THREE.OctahedronGeometry(0.13, 0).scale(1.3, 0.55, 1.3); // (mina de bala: rombo achatado)

export interface ShotHooks {
  onHit(d: Dummy, zone: Zone, point: THREE.Vector3, dmg: number, element: Element, crit: boolean, melee?: boolean): number;
  onKill?(d: Dummy): void;
  /** La baja la hizo un golpe cuerpo a cuerpo (puños, patada o golpe con el arma), no un disparo. */
  onMelee?(d: Dummy): void;
  /** Daño de más según a quién se da (habilidades). */ hitDmg?(d: Dummy): number;
  /** Empieza un golpe con el arma o una patada (habilidad «Embestida»). */ onSwing?(): void;
  /** Cada disparo (para las estadísticas de la sala: precisión). `melee` = puños o patada, no cuenta como disparo. */
  onShot?(melee?: boolean, /** Con silenciador. */ quiet?: boolean): void;
  /** Multiplicador de daño de este disparo (armadura: primer disparo tras deslizarse). */ shotDmg?(): number;
  /** Empieza una recarga del arma (`empty` = cargador vacío). */ onReloadStart?(empty: boolean): void;
  dummies(): Dummy[];
  /** Altura del suelo que pisa el jugador (los casquillos botan ahí; sin gancho, a la altura 0). */
  floorY?(): number;
  /** Daño al jugador (contrapartida de autodaño de algunos efectos). */
  hurt?(dmg: number): void;
  /** Vida del jugador (0–1). */ hpFrac?(): number;
  /** Adelanta la recarga de la granada una parte de carga. */ nadeGain?(k: number): void;
  /** Cura al jugador (efecto «Recuperación»). */ heal?(n: number): void;
  /** Tirada de botín extra por la baja de `d` (efecto «Botín extra»). */ extraLoot?(d: Dummy): void;
  /** Suma carga a la súper (fracción 0–1; efecto «Residuo»). */ superGain?(n: number): void;
  /** Embestida corta hacia el objetivo del cuerpo a cuerpo. */
  lunge?(dir: THREE.Vector3, dist: number): void;
  /** En combate (golpes recientes): la reserva del lanzador no se regenera mientras dure. */
  inCombat?(): boolean;
  /** Sacudida de cámara (retroceso de clases pesadas: revólveres, escopetas y francotiradores). */
  shake?(n: number): void;
}
/** Patada voladora: duración, contacto (s), alcance (m) e impulso (m). */ export const DROP = { dur: 0.78, hit: 0.2, hasta: 0.5, reach: 2.1, salto: 4.2 } as const;
export interface Control { fire: boolean; aim: boolean; moving: number; sprinting: boolean; lookX: number; lookY: number; vy: number; grounded: boolean; inspect: boolean; /** Agachado (efecto «Parapeto»). */ crouched?: boolean; /** Deslizándose (efecto «Ventana de oportunidad»). */ sliding?: boolean; /** Patada (R3 / Z): cuerpo a cuerpo con o sin arma. */ kick?: boolean }

/**
 * Recarga como máquina de fases con nombre. Duraciones en fracción del tiempo total de recarga, que ya se escala con
 * el manejo y los efectos. Retocar una recarga es cambiar estos datos, no el código.
 */
export const RELOAD_PHASES: [string, number][] = animParams("rifle").reload.phases;
export { phaseAt };

/** Patrón de retroceso (vertical, horizontal) por disparo de una ráfaga, determinista por arma. */
const patterns = new Map<number, [number, number][]>();
export function recoilPattern(seed: number): [number, number][] {
  if (!patterns.has(seed)) {
    let x = seed >>> 0; const r = () => ((x = (Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296);
    const bias = (r() - 0.5) * 1.4, wobble = 0.4 + r() * 0.8, freq = 0.25 + r() * 0.35;
    const p: [number, number][] = [];
    for (let i = 0; i < 40; i++) p.push([1 + (i < 6 ? 0.25 : 0) + (r() - 0.5) * 0.2, bias * Math.min(1, i / 8) + Math.sin(i * freq) * wobble]);
    patterns.set(seed, p);
  }
  return patterns.get(seed)!;
}

const PINZA = new THREE.Vector3(), SHELL_FWD = new THREE.Vector3(), EJE_Y = new THREE.Vector3(0, 1, 0), EJE_X = new THREE.Vector3(1, 0, 0);
const casingGeo = CASQUILLOS, brassMat = LATON_MAT, shellMat = CARTUCHO_MAT;

/** E14: materiales de todas las mallas de un objeto, sin repetir (para darles el plano de recorte de la reconstrucción). */
const DIGI_DOWN = new THREE.Vector3(0, -1, 0);
const DIGI_V = new THREE.Vector3();
const digiMaterials = (root: THREE.Object3D) => { const out: THREE.Material[] = []; root.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) for (const mt of Array.isArray(x.material) ? x.material : [x.material]) if (!out.includes(mt)) out.push(mt); }); return out; };
/** E14: caja de un objeto en su propio marco (como Box3.setFromObject, pero sin pasar por el mundo: el arma se mueve cada fotograma). */
function digiLocalBox(root: THREE.Object3D) {
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), box = new THREE.Box3(), tmp = new THREE.Box3(), m = new THREE.Matrix4();
  root.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh || !x.visible || !x.geometry) return; x.geometry.computeBoundingBox(); const bb = x.geometry.boundingBox; if (!bb) return; tmp.copy(bb).applyMatrix4(m.multiplyMatrices(inv, x.matrixWorld)); box.union(tmp); });
  return box;
}

/** Momento del gesto (0..1) en que la mano suelta lo que lanza o despliega. */
const SUELTA: Record<GestureKind, number> = { nade: 0.34, throw: 0.5, soft: 0.55, activate: 0.4, inject: 0.5, palm: 0.46, slash: 0.52, detonate: DETONADOR.pulsa };

/** Antebrazo izquierdo (codo→muñeca) en las recargas e inspecciones: entra desde abajo a la izquierda; con el IK libre, a mitad del gesto se ponía de frente a la cámara. */
const FORE_PISTA = new THREE.Vector3(0.52, 0.72, -0.46).normalize();
export class Gun {
  private readonly frameRotation = new THREE.Quaternion();
  private readonly frameOffset = new THREE.Vector3();
  private hojas: THREE.Object3D[] = [];
  private puerto: THREE.Object3D | null = null;
  readonly viewmodel = new THREE.Group();
  private sway = new THREE.Group();   // inercia y balanceo
  private holder = new THREE.Group(); // pose (cadera/mira/sprint) y animaciones
  /** Escala de la silueta anclada en la empuñadura: el arma se encoge sin que la mano se mueva de sitio. */
  private anchor = new THREE.Group();
  /** Empuñadura en coordenadas del holder (sin la transformación de la pose), pivote del encogido. */
  private gripOffset = new THREE.Vector3();
  /** Boca en coordenadas del holder (para que el fogonazo siga al encogido anclado en la empuñadura). */
  private muzzleOffset = new THREE.Vector3();
  /** Punto de mira (alza u óptica) en coordenadas del holder: pivote del agrandado al apuntar. */
  private sightOffset = new THREE.Vector3();
  private model: AssembledWeapon | null = null;
  /** Encuadre en cadera de esta arma (referencias: abajo a la derecha, 24–40 % del ancho, mira bajo la mitad). */
  private fit: [number, number, number, number] | null = null; private fitAspect = 0; private fitTune = 0;
  /** Linterna y láser del accesorio (se encienden con T / cruceta arriba). Sin luces nuevas: cono y haz emisivos. */
  deviceOn = false; private strobe = false; private strobeT = 0;
  private devFx: { kind: "light" | "laser" | "both"; root: THREE.Group; cone: THREE.Mesh | null; lens: THREE.Mesh; beam: THREE.Mesh | null; dot: THREE.Mesh | null; laserCol: number; lampCol: number; spread: number } | null = null;
  // ---------- Lanzador bajo el cañón (93) ----------
  /** Activo: dispara el lanzador en vez del arma. Se alterna con la acción de módulo (T) y vuelve solo al agotarse. */
  ubglOn = false;
  /** Recarga propia del lanzador (no toca la del arma). */
  private ubglReload: UbglReloadState | null = null;
  /** Acumulador (s) de la regeneración lenta de la reserva del lanzador. */
  private ubglRegenT = 0;
  /** Pivotes del lanzador para animar su recarga (`mov_tubo`, `mov_corredera`, `mov_nucleo`). */
  private ubglPivots: { o: THREE.Object3D; rot: THREE.Euler; pos: THREE.Vector3 }[] = [];
  /** Proyectiles del lanzador (granada en parábola y bola de plasma que rebota); el masterkey es instantáneo. */
  private ubglShots: { mesh: THREE.Mesh; vel: THREE.Vector3; t: number; bounces: number; kind: "grenade" | "plasma" }[] = [];
  private mag: AssembledPart | null = null;
  private cache = new Map<number, Promise<AssembledWeapon>>();
  item: Item | null = null;
  env: THREE.Texture | null = null;
  private cooldown = 0;
  /** Calor (0..1) y sobrecalentamiento (s): armas cuyo efecto se sobrecalienta. */
  heat = 0; overheatT = 0;
  /** Esferas del Núcleo de Plasma en vuelo (siguen aunque cambies de arma; guardan su daño y sus efectos al salir). */
  private orbShots: { core: THREE.Mesh; halo: THREE.Mesh; vel: THREE.Vector3; t: number; dmg: number; critMult: number; fx: EffectRunner<Dummy, THREE.Vector3> }[] = [];
  /** Calor del arma para el HUD (null si no se sobrecalienta). */
  get heatGauge() { const fx = this.fx; return fx && fx.heatPerShot() ? { heat: this.heat, over: this.overheatT > 0, orbs: fx.orbs() } : null; }
  /** Atracciones activas (Event Horizon y Ancla de gravedad). */
  private pulls: { at: THREE.Vector3; radius: number; t: number }[] = [];
  reloadT = 0; private reloadDur = 1;
  private triggerHeld = false;
  private equipT = 0; private equipDur = 0.45;
  recoil = 0; recoilYaw = 0;
  /** Subida de cámara al apuntar que no vuelve sola (la consume la mirada del jugador: `takeRecoilCarry`). */
  recoilCarry = 0;
  takeRecoilCarry(): number { const c = this.recoilCarry; this.recoilCarry = 0; return c; }
  /** Capa de animación procedural (lógica pura, parámetros por clase en data/anim.json). */
  readonly anim = new ViewAnimator();
  /** Encargo 46: vértices muestreados del modelo (sin el FX de linterna/láser) para medir su silueta en pantalla. */
  private vmLocal: [number, number, number][] = [];
  private vmPts: [number, number, number][] = [];
  private vmScaled: [number, number, number][] = [];
  private vmScale = 1;
  private vmMat = new THREE.Matrix4();
  private vmMat2 = new THREE.Matrix4();
  private vmUnit = new THREE.Vector3(1, 1, 1);
  private vmOrigin = new THREE.Vector3();
  private vmVec = new THREE.Vector3();
  /** Encargo 54: encuadre de las atípicas (alejamiento + convergencia antes de encoger) y su medida provisional. */
  private fitAtypical = false; private fitAimed = false;
  private vmMatA = new THREE.Matrix4(); private vmMatB = new THREE.Matrix4(); private vmMatC = new THREE.Matrix4();
  private vmProbe: [number, number, number][] = [];
  private vmPosePos = new THREE.Vector3(); private vmPoseQ = new THREE.Quaternion(); private vmPoseE = new THREE.Euler();
  /** Última silueta medida (fracción de pantalla; `raw` sin el encogido) y escala aplicada; para capturas y pruebas. */
  readonly vmFit = { w: 0, h: 0, rawW: 0, rawH: 0, scale: 1 };
  /** Tarea 13: pose de cadera de esta arma resuelta por objetivos en pantalla (hipframe.ts) y el aspecto con que se
   *  resolvió (se rehace al cambiar el tamaño de la ventana). Sin objetivos en la clase, la cadera de siempre. */
  hipSol: HipSolution | null = null; private hipAspect = 0;
  /** Tarea 13: acción animada ahora por una pista de poses clave (vmtracks.ts), su progreso y la pista. */
  keyed: { action: VmAction; t: number; track: Track } | null = null;
  /** Estado del cargador en la pista del fotograma anterior (para soltar el viejo al pasar del brocal a «oculto»). */
  /** Pista de la recarga cartucho a cartucho de esta vez (depende de cuántos cartuchos faltan). */ private shellTrack: Track | null = null;
  /** Giro actual de los cañones de la basculante (rad): la mano de apoyo los acompaña. */ private breakAng = 0;
  private keyMagPrev: MagMode = "seat"; private keyMagOut = 0; private keyMagHand = false; private keyEjected = false;
  private moving: Partial<Record<MovingPart, AssembledPart>> = {};
  private holsterT = 0; private pending: { item: Item | null; rebuild: boolean } | null = null;
  /** E14: recarga «digistruct» en curso (legendaria Throwaway): plan, tiempo, estado y acciones pendientes (ver digistruct.ts). */
  private digi: { plan: DigiPlan; t: number; st: DigiState; thrown: boolean; throwFx: FxAction<Dummy, THREE.Vector3>[]; scan: THREE.LineLoop | null; box: THREE.Box3 } | null = null;
  /** E14: plano de recorte de la reconstrucción; va en los materiales del arma desde que se equipa (lejos: no recorta nada). */
  private digiPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
  private digiMats: [THREE.Material, THREE.Plane[] | null][] = [];
  /** Para capturas: coloca el arma en su pose al instante, sin suavizado. */
  snap = false;
  /** Oculta el arma y los brazos (menús). */
  hidden = false;
  /** Súper: pose de invocación (manda sobre las manos y baja el arma) y mejoras temporales de la sobrecarga. */
  superPose: { right: HandPose; left: HandPose; lower: number } | null = null;
  /** Gesto del casco (abrir el inventario): la izquierda sube al lateral del casco y pulsa un botón. -1 = inactivo. */
  private helmetT = -1;
  static readonly HELMET_DUR = 0.6;
  /** Momento del gesto en que el dedo pulsa el botón (ahí se abre el inventario). */
  static readonly HELMET_PRESS = 0.3;
  helmetTap() { if (this.helmetT < 0) this.helmetT = 0; }
  /** Al cerrar el inventario: la mano ya está en el casco y vuelve a su sitio. */
  helmetRelease() { this.helmetT = 0.4; }
  /** Empujón del dedo sobre el casco (0..1), para que la cámara lo note. */
  get helmetNudge() { return this.helmetT < 0 ? 0 : Math.sin(THREE.MathUtils.clamp((this.helmetT - 0.22) / 0.16, 0, 1) * Math.PI); }
  get helmetBusy() { return this.helmetT >= 0; }
  /** Valor de inspección (s): recorrido largo con giros a ambos lados. */
  static readonly INSPECT_DUR = 4.4;
  /** Si el arma lleva una pantalla montada, al acabar la inspección se gira para verla de frente (s). */
  static readonly PANTALLA_DUR = 2.4;
  /** Lo que lleva de la vuelta a la pantalla (0..1), o -1 si no toca. */ private pantallaIn = -1;
  private inspectDur = Gun.INSPECT_DUR;
  /** Pantalla montada en el arma (contador de bajas o módulo de información). */
  get pantalla(): THREE.Object3D | null { const m = this.model?.group; return (this.counter && (m?.userData.contador as THREE.Mesh[] | undefined)?.[1]) || (this.modScreen && (m?.userData.infoMesh as THREE.Mesh | undefined)) || null; }
  /** Progreso de la inspección de siempre (0..1) o null; la vuelta a la pantalla va detrás, en `pantallaIn`. */
  private inspeccion(): number | null { const e = this.inspectDur - this.inspectT; return this.inspectT > 0 && e < Gun.INSPECT_DUR ? e / Gun.INSPECT_DUR : null; }
  /** Lleva el arma a enseñar su pantalla: gira sobre la muñeca hasta dejarla casi de frente, centrada y con un leve vaivén. */
  private miraPantalla(pose: Pose) {
    const sc = this.pantalla, u = this.pantallaIn; if (!sc || u < 0) return;
    const k = ease(Math.min(1, u / 0.26)) * (1 - ease(Math.max(0, (u - 0.76) / 0.24))); if (k <= 0) return;
    sc.updateWorldMatrix(true, false); const L = this.holder.matrixWorld.clone().invert().multiply(sc.matrixWorld), p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(); L.decompose(p, q, e);
    const vaiven = Math.sin(u * 9) * 0.035, R = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, 0.2 + vaiven, -0.05)).multiply(q.invert());
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(...pose.rot)).slerp(R, k), at = new THREE.Vector3(0.012, -0.022, /pistol|revolver/.test(this.spec?.type ?? "") ? -0.165 : -0.21).sub(p.applyQuaternion(R)), E = new THREE.Euler().setFromQuaternion(q0);
    pose.pos[0] += (at.x - pose.pos[0]) * k; pose.pos[1] += (at.y - pose.pos[1]) * k; pose.pos[2] += (at.z - pose.pos[2]) * k; pose.rot[0] = E.x; pose.rot[1] = E.y; pose.rot[2] = E.z;
  }
  /** Ponerse el casco (nota «a lo Doom 2016»): las dos manos lo suben, baja sobre la visera y desaparece. */
  private helmetEqT = -1;
  static readonly HELMET_EQ_DUR = 1.3;
  helmetEquip() { if (this.helmetEqT < 0) this.helmetEqT = 0; }
  get helmetEquipBusy() { return this.helmetEqT >= 0; }
  /** Props de los gestos largos (jeringuilla, granada en la mano y casco), colgados de la cámara. */
  private injectProp: { root: THREE.Group; plunger: THREE.Object3D; liquid: THREE.Object3D; cap: THREE.Object3D; fluid: THREE.MeshBasicMaterial; led: THREE.MeshBasicMaterial } | null = null;
  /** E13: anclas del lanzador bajo el cano en espacio del arma (traba, boca del tubo, agarre) y su proyectil en mano. */
  private ubglAnchors: { latch: THREE.Vector3; mouth: THREE.Vector3; hold: THREE.Vector3 } | null = null;
  private ubglAmmoProp: THREE.Group | null = null;
  private helmetProp: THREE.Group | null = null;
  private oneHand = false;
  /** Gesto de manos al usar equipamiento (activar) o lanzar una granada (lanzar/lanzar suave): lógica pura en anim.ts. */
  readonly gesture = new GadgetGesture();
  /** Para capturas: fija el gesto (tipo y progreso 0..1) sin avanzarlo solo. */
  gestureHold: { kind: GestureKind; t: number } | null = null;
  /**
   * Arranca el gesto de la mano libre: la izquierda de apoyo; si se está recargando, la derecha (la recarga no se
   * cancela y la mano que actúa es la que queda libre).
   */
  /** Granada lanzada o equipo usado (efecto «Consagrada»). */ gearUsed() { this.fx?.gearUsed(); }
  gadgetGesture(kind: GestureKind, alSoltar: (() => void) | null = null, ritmo = 1, energia: EstiloEnergia = "escudo") { this.gestoRitmo = ritmo; this.gestoEnergia = energia; this.suelta(true); this.gesture.start(kind, this.reloadT > 0 ? 1 : -1); this.alSoltar = alSoltar; }
  get gestureSide() { return this.gesture.side; }
  /** La palma se queda delante mientras sea verdad (rayo saliendo, onda continua, escudo magnético). */ palmHold = false; /** La palma espera sin soltar (esfera que crece con el botón pulsado). */ palmWait = false;
  /** Centro de la palma en el espacio de la cámara, para que la energía nazca en ella. */ readonly palmAt = new THREE.Vector3(-0.1, -0.08, -0.55);
  /** Filo de energía que prolonga la mano: del canto de la palma a la punta (espacio de la cámara). */ readonly filoAt = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** Color del líquido del inyector que se va a usar. */ injectColor = 0x8dff5a;
  /** Lo que sale de la mano (granada, equipo) aparece cuando el brazo llega delante, no al pulsar. */
  /** Gesto de la mano al invocar energía (manoenergia.ts). */ private gestoEnergia: EstiloEnergia = "escudo";
  /** Velocidad del gesto en marcha (el hacha se lanza más despacio: pesa). */ private gestoRitmo = 1;
  private alSoltar: (() => void) | null = null;
  private suelta(ya = false) { const f = this.alSoltar; if (!f || (!ya && this.gesture.active && this.gesture.progress < SUELTA[this.gesture.kind!])) return; this.alSoltar = null; f(); }
  /** (ARMS_V2) El esqueleto real no usa `fore`, `girth`, `flare` ni `straight`: se limpian antes de mandar la pose. */
  private v2Clean(p: HandPose | null): HandPose | null {
    if (!ARMS_V2 || !p) return p;
    const { fore: _fore, girth: _girth, flare: _flare, straight: _straight, ...rest } = p;
    return { ...rest, orient: p.orient.clone(), pos: p.pos.clone(), curl: { ...p.curl, fingers: [...p.curl.fingers] as Curl["fingers"] } };
  }
  /** Mezcla la mano izquierda con el gesto del casco (si está en curso). */
  private helmetLeft(base: HandPose | null): HandPose | null {
    const t = this.helmetT; if (t < 0) return base;
    const ss = (a: number, b: number, x: number) => { const k = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const w = ss(0, 0.26, t) * (1 - ss(0.44, Gun.HELMET_DUR, t));
    const pressK = THREE.MathUtils.clamp((t - 0.22) / 0.16, 0, 1);
    const press = Math.sin(pressK * Math.PI); // empuje corto hacia el casco
    // (24/12: solo asoma la mano, pegada al borde izquierdo del visor y con el codo abierto; antes el antebrazo cruzaba
    //  media pantalla. Índice y corazón juntos, estirados hacia la sien, que es donde está el botón)
    const hover = new THREE.Vector3(-0.262, -0.035, -0.3), touch = new THREE.Vector3(-0.236, 0.012, -0.245);
    const pos = hover.lerp(touch, press);
    const orient = handBasis(new THREE.Vector3(0.1, 0.9, 0.42), new THREE.Vector3(0.62, 0.3, -0.72));
    const from = base ?? { pos: new THREE.Vector3(-0.3, -0.75, 0.2), orient, curl: { fingers: [0.4, 0.45, 0.5, 0.55], thumb: 0.2 } };
    const arc = Math.sin(w * Math.PI);
    const idx = 0.12 + 0.45 * press; // (el índice se dobla al apretar, no es un palo recto)
    const curl: Curl = { fingers: [idx, idx + 0.08, 1.25, 1.35], thumb: 0.8 };
    const bob = 0.008 * Math.sin(pressK * Math.PI * 2) * press;
    return {
      // (sube por fuera, en arco hacia la izquierda: no cruza el centro de la pantalla)
      pos: from.pos.clone().lerp(pos, w).add(new THREE.Vector3(-0.13 * arc, -0.035 * arc + bob, 0.045 * arc)),
      orient: from.orient.clone().slerp(orient, w).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12 * press, -0.1 * press, -0.16 * press))),
      curl: { fingers: from.curl.fingers.map((f, i) => f + (curl.fingers[i] - f) * w) as Curl["fingers"], thumb: from.curl.thumb + (curl.thumb - from.curl.thumb) * w },
    };
  }
  /**
   * Autoinyector (rehecho el 28/12): cuerpo mecanizado con ventana, ampolla que se vacía, capuchón, aro de disparo y
   * testigo. Se crea una vez y cuelga de la cámara; la aguja mira a +Y y el pulsador (donde apoya el pulgar) a −Y.
   */
  private ensureInjectProp() {
    if (this.injectProp) return this.injectProp;
    const root = new THREE.Group(), M = (color: number, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
    const shell = M(0x2c3135, 0.55, 0.42), dark = M(0x121416, 0.5, 0.6), steel = M(0xaab3ba, 0.92, 0.24), paint = M(0xc2601e, 0.2, 0.55), glass = new THREE.MeshStandardMaterial({ color: 0xd8efe9, transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0.1, depthWrite: false });
    const fluid = new THREE.MeshBasicMaterial({ color: this.injectColor }), led = new THREE.MeshBasicMaterial({ color: this.injectColor });
    const cil = (r0: number, r1: number, h: number, y: number, m: THREE.Material, p: THREE.Object3D = root, n = 24) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, n), m); o.position.y = y; p.add(o); return o; };
    const caja = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.25), m); o.position.set(x, y, z); root.add(o); return o; };
    // Empuñadura (la rodea el puño), ventana con la ampolla y cono de la aguja
    cil(0.0135, 0.0135, 0.062, -0.03, shell); for (let i = 0; i < 5; i++) cil(0.0142, 0.0142, 0.003, -0.05 + i * 0.01, dark);
    cil(0.0155, 0.0155, 0.007, 0.004, steel); cil(0.0155, 0.0155, 0.007, 0.06, steel); cil(0.0128, 0.0128, 0.05, 0.032, glass);
    const liquid = cil(0.0098, 0.0098, 0.046, 0, fluid); liquid.geometry.translate(0, 0.023, 0); liquid.position.y = 0.0095;
    for (const a of [0, 1, 2]) { const t = a * Math.PI * 2 / 3 + 0.5, o = caja(0.004, 0.056, 0.006, Math.cos(t) * 0.0145, 0.032, Math.sin(t) * 0.0145, shell); o.rotation.y = -t; }
    cil(0.0145, 0.008, 0.02, 0.0735, shell); cil(0.0152, 0.0152, 0.004, 0.067, paint); cil(0.0062, 0.005, 0.008, 0.087, steel); cil(0.0012, 0.0005, 0.034, 0.108, steel, root, 8);
    const plunger = new THREE.Group(); cil(0.0058, 0.0058, 0.024, 0.006, steel, plunger); cil(0.0122, 0.0112, 0.007, -0.008, paint, plunger); cil(0.0095, 0.0095, 0.002, -0.0122, dark, plunger); plunger.position.y = -0.07; root.add(plunger);
    const cap = cil(0.0125, 0.0105, 0.05, 0.106, paint); cap.name = "tapa"; caja(0.006, 0.02, 0.007, 0, -0.012, 0.015, dark); const p = caja(0.0035, 0.0035, 0.003, 0, -0.006, 0.0188, led); p.name = "testigo";
    root.traverse((o) => { o.renderOrder = 12; }); root.visible = false; this.camera.add(root);
    this.injectProp = { root, plunger, liquid, cap, fluid, led }; return this.injectProp;
  }
  /** Casco del gesto de ponérselo (Doom 2016): cúpula, aro, visor encendido y placas laterales. */
  private ensureHelmetProp() {
    if (this.helmetProp) return this.helmetProp;
    const root = new THREE.Group();
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x2b323c, metalness: 0.65, roughness: 0.38 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.64), shellMat);
    dome.position.y = -0.02; root.add(dome);
    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.135, 0.1, 20, 1, true), shellMat);
    jaw.position.y = -0.03; jaw.material.side = THREE.DoubleSide; root.add(jaw);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.016, 8, 24), new THREE.MeshStandardMaterial({ color: 0x171c22, metalness: 0.6, roughness: 0.5 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = -0.075; root.add(rim);
    const visorMat = new THREE.MeshBasicMaterial({ color: 0x59e0ff, transparent: true, opacity: 0.92, toneMapped: false });
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, 0.035), visorMat);
    visor.position.set(0, 0.015, 0.135); root.add(visor);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.045), new THREE.MeshStandardMaterial({ color: 0x1a2028, metalness: 0.7, roughness: 0.4 }));
    brow.position.set(0, 0.06, 0.13); root.add(brow);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.07, 0.09), new THREE.MeshStandardMaterial({ color: 0x3a434f, metalness: 0.6, roughness: 0.45 }));
      ear.position.set(s * 0.155, -0.005, 0.01); root.add(ear);
    }
    root.visible = false; this.camera.add(root); this.helmetProp = root; return root;
  }
  /** Interpolación suave por tramos: claves [q, x, y, z]. */
  private kf3(q: number, keys: [number, number, number, number][]): THREE.Vector3 {
    let i = 1; while (i < keys.length - 1 && q > keys[i][0]) i++;
    const a = keys[i - 1], b = keys[i], k = THREE.MathUtils.smoothstep(q, a[0], b[0]);
    return new THREE.Vector3(a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k);
  }
  /**
   * Mano con el autoinyector (q = progreso 0..1), agarrado como un puñal, con el pulgar en el pulsador: sube a la vista,
   * salta el capuchón, coge impulso, se clava bajo el cuello, aguanta mientras se vacía, sale y se tira.
   */
  private injectHandPose(q: number, side: 1 | -1): { pos: THREE.Vector3; orient: THREE.Quaternion; dir: THREE.Vector3; curl: number; thumb: number } {
    const s = side, ss = THREE.MathUtils.smoothstep;
    const pos = this.kf3(q, [[0, s * 0.3, -0.42, -0.34], [0.2, s * 0.125, -0.085, -0.37], [0.33, s * 0.12, -0.078, -0.365], [0.42, s * 0.165, -0.012, -0.4], [0.5, s * 0.1, -0.115, -0.27], [0.74, s * 0.1, -0.118, -0.268], [0.83, s * 0.17, -0.06, -0.36], [1, s * 0.32, -0.42, -0.34]]);
    if (q > 0.5 && q < 0.74) { const d = Math.exp(-(q - 0.5) * 26) * Math.sin((q - 0.5) * 120) * 0.006, t = 0.0007 * Math.sin(q * 260); pos.z += d + t; pos.y += t; } // (rebote del golpe y tensión del brazo)
    const base = (dir: THREE.Vector3, dedos: THREE.Vector3) => { dir.normalize(); const x = dir.clone().multiplyScalar(s), z = dedos.addScaledVector(dir, -dedos.dot(dir)).normalize().negate(), y = new THREE.Vector3().crossVectors(z, x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
    const ver = base(new THREE.Vector3(s * 0.5, 0.42, -0.62), new THREE.Vector3(-s * 0.75, 0.1, -0.55)), clava = base(new THREE.Vector3(-s * 0.3, -0.5, 0.8), new THREE.Vector3(-s * 0.85, 0.05, -0.4));
    const orient = ver.slerp(clava, ss(q, 0.3, 0.47) * (1 - 0.6 * ss(q, 0.76, 0.9))), dir = new THREE.Vector3(s, 0, 0).applyQuaternion(orient);
    return { pos, orient, dir, curl: ss(q, 0, 0.12) * (1 - ss(q, 0.8, 0.86)), thumb: ss(q, 0.5, 0.56) * (1 - ss(q, 0.76, 0.82)) };
  }
  /**
   * Lanzamiento de un latigazo (27/12, estilo Halo Reach / Destiny): el brazo se recoge junto al borde de la vista, cruza
   * por delante con la palma abierta y sigue hacia abajo. La mano va vacía: la granada sale de ella en `SUELTA.nade`.
   */
  private nadeHandPose(q: number, side: 1 | -1, rest: THREE.Vector3): { pos: THREE.Vector3; wind: number; release: number; w: number } {
    const s = side, ss = THREE.MathUtils.smoothstep;
    const pos = this.kf3(q, [[0, s * 0.27, -0.17, -0.27], [0.2, s * 0.275, 0.0, -0.24], [0.36, s * 0.07, 0.035, -0.5], [0.46, s * 0.0, -0.05, -0.5], [0.66, s * 0.05, -0.26, -0.42], [1, s * 0.2, -0.34, -0.36]]);
    const w = ss(q, 0, 0.13) * (1 - ss(q, 0.66, 1)); // (sale de donde estaba la mano y vuelve a ella, sin salto)
    return { pos: rest.clone().lerp(pos, w), wind: ss(q, 0.02, 0.18) * (1 - ss(q, 0.22, 0.36)), release: ss(q, 0.22, 0.36) * (1 - ss(q, 0.62, 0.95)), w };
  }
  private detonador: Detonador | null = null;
  /** Coloca y enseña/oculta la jeringuilla, la granada y el casco según el gesto en curso. */
  private updatePackProps(_dt: number) {
    // Jeringuilla
    const ip = this.ensureInjectProp();
    const inj = this.gesture.kind === "inject" && !this.superPose;
    ip.root.visible = inj && !this.hidden;
    if (inj) {
      const q = this.gesture.progress, side = this.gesture.side, ss = THREE.MathUtils.smoothstep, fuera = Math.max(0, q - 0.81) * this.gesture.dur, { pos, orient, dir } = this.injectHandPose(Math.min(q, 0.81), side);
      ip.fluid.color.setHex(this.injectColor); ip.led.color.setHex(q < 0.24 ? 0x2a1208 : q < 0.72 || Math.floor(q * 60) % 2 ? this.injectColor : 0x2a1208);
      ip.root.position.copy(pos).add(new THREE.Vector3(0, -0.032, -0.062).applyQuaternion(orient)).addScaledVector(dir, 0.012); ip.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      // Vacío: se suelta de lado, girando, y cae fuera de la vista
      if (fuera > 0) { ip.root.position.add(new THREE.Vector3(side * 0.9 * fuera, 0.25 * fuera - 4.5 * fuera * fuera, -0.25 * fuera)); ip.root.rotateZ(-side * fuera * 16); ip.root.rotateX(fuera * 7); }
      const salta = Math.max(0, q - 0.25) * this.gesture.dur; ip.cap.visible = salta < 0.22; ip.cap.position.set(-side * salta * 0.5, 0.106 + salta * 0.75, salta * 0.1); ip.cap.rotation.z = salta * side * 22; // (el pulgar hace saltar el capuchón)
      ip.plunger.position.y = -0.07 + 0.014 * ss(q, 0.5, 0.55); ip.liquid.scale.y = Math.max(0.02, 1 - 0.98 * ss(q, 0.52, 0.73));
    }
    // Detonador del explosivo remoto
    const det = this.gesture.kind === "detonate" && !this.superPose && !this.hidden; if (det && !this.detonador) { this.detonador = new Detonador(GRENADE_KINDS.remote.color); this.camera.add(this.detonador.root); }
    if (this.detonador) this.detonador.root.visible = det;
    if (det) {
      const q = this.gesture.progress, r = poseDetonador(q, this.gesture.side), D = this.detonador!;
      D.root.position.copy(r.centro); D.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(r.up, r.z), r.up, r.z)); D.root.scale.x = -this.gesture.side; D.pon(q, this.gesture.dur, GRENADE_KINDS.remote.color); // (en la derecha, en espejo: la palanca siempre bajo los dedos)
    }
    // Casco: baja desde arriba de la vista hasta tapar la cara y desaparece (ya puesto)
    const hp = this.ensureHelmetProp();
    const eq = this.helmetEqT >= 0;
    const k = eq ? this.helmetEqT / Gun.HELMET_EQ_DUR : 1;
    hp.visible = eq && k < 0.8 && !this.hidden;
    if (hp.visible) {
      const down = THREE.MathUtils.smoothstep(k, 0.12, 0.68);
      const shake = k > 0.68 ? 0.004 * Math.sin(k * 95) : 0;
      hp.position.set(shake + 0.015 * Math.sin(k * 5), 0.42 - 0.4 * down, -0.36 + 0.22 * down);
      hp.rotation.set(-0.32 * (1 - down), 0.18 * (1 - down), 0.1 * (1 - down) + shake * 2);
      const sc = 1 + 0.22 * down; hp.scale.setScalar(sc);
    }
  }
  /** Manos del gesto de ponerse el casco: suben a los lados, lo empujan y bajan. */
  private helmetEqHand(base: HandPose | null, side: 1 | -1): HandPose | null {
    const t = this.helmetEqT; if (t < 0) return base;
    const k = THREE.MathUtils.clamp(t / Gun.HELMET_EQ_DUR, 0, 1);
    const up = THREE.MathUtils.smoothstep(k, 0, 0.26), down = THREE.MathUtils.smoothstep(k, 0.72, 0.96);
    const w = up * (1 - down); if (w <= 0.001) return base;
    const push = THREE.MathUtils.smoothstep(k, 0.24, 0.68);
    const pos = new THREE.Vector3(side * 0.165, 0.09 - 0.16 * push, -0.3 + 0.02 * push);
    const orient = handBasis(new THREE.Vector3(-side * 0.35, -0.75, 0.55), new THREE.Vector3(side * 0.85, 0.25, -0.35));
    const from = base ?? { pos: new THREE.Vector3(side * 0.24, -0.55, -0.25), orient, curl: { fingers: [0.5, 0.5, 0.5, 0.55], thumb: 0.3 } };
    const curl: Curl = { fingers: [0.55, 0.7, 0.8, 0.85], thumb: 0.55 };
    return {
      pos: from.pos.clone().lerp(pos, w).add(new THREE.Vector3(side * 0.06 * Math.sin(w * Math.PI), -0.02 * Math.sin(w * Math.PI), 0.03 * Math.sin(w * Math.PI))),
      orient: from.orient.clone().slerp(orient, w),
      curl: { fingers: from.curl.fingers.map((f, i) => f + (curl.fingers[i] - f) * w) as Curl["fingers"], thumb: from.curl.thumb + (curl.thumb - from.curl.thumb) * w },
    };
  }
  buff = { dmg: 1, rate: 1, freeAmmo: false, crit: false, critMult: 1 };
  /** Árbol de habilidades y nivel: daño, cadencia, daño crítico y probabilidad de no gastar bala. */
  perks = { /** Golpe cuerpo a cuerpo: daño, empuje y espera. */ melee: 1, meleePush: 1, meleeCd: 1, dmg: 1, rate: 1, critMult: 1, ammoSave: 0, reload: 0, /** Armadura (22b), por fotograma: */ armorRate: 1, armorRecoil: 1, reloadSpeed: 1, /** Módulos del pozo (torremods.ts): cargador y enemigos que atraviesa la bala. */ mag: 1, pierce: 0 };
  /** Para capturas y pruebas: fuerza campos de la entrada de animación (p. ej. { reload: 0.4, dt: 0 }). */
  poseOverride: Partial<AnimInput> | null = null;
  aimT = 0;
  private shotCount = 0;
  private burstLeft = 0; private burstTimer = 0;
  /** Martillo de los de doble acción: cae con el tiro. */ private martilloDA: THREE.Object3D | null = null;
  /** Tambor que va dentro del cajón (modelos sin pieza de tambor). */ private tamborDentro: THREE.Object3D | null = null;
  /** Eje del tambor del revólver (null: no es redondo y no se puede girar solo). */ private tambor: { y: number; z: number } | null = null;
  /** Manilla del cerrojo manual: gira y retrocede con la mano (corredera.ts). */ private cerrojo: Cerrojo | null = null;
  /** Dónde manda la pista de recarga que esté la palanca (0 cerrada … 1 atrás). */ private palancaK: number | null = null;
  /** Palanca de montar añadida (corredera.ts). */ private palanca: { o: THREE.Object3D; x: number } | null = null;
  /** Lo que viaja con la corredera de una pistola (corredera.ts) y su sitio en reposo. */ private corredera: { o: THREE.Object3D; x: number }[] = []; private correderaMax = Infinity;
  /** Recorrido máximo de la bomba separada de un modelo importado (m). */ private pumpMax = Infinity;
  private cycleT = 0; private cycleDur = 0.45;
  /** Escopeta basculante: piezas que giran con los cañones y punto de la bisagra (coordenadas del arma). */
  private breakParts: { p: AssembledPart; rz: number }[] = []; private hinge = new THREE.Vector3(); private breakEjected = false; private breakEjectN = 2;
  /** Cartuchos que acredita la recarga en curso (0 = llenar el cargador, como el resto de armas). */
  private reloadAmmo = 0;
  /** Revólver de acción simple: amartillar tras cada disparo (gesto del pulgar). */ private cockT = 0;
  /** Martillo móvil de ese revólver (pivote `mov_martillo`; ver hammer.ts). */ martillo: THREE.Group | null = null;
  /** Acción real del modelo del arma (campo accion de los packs), para el sonido del ciclo. Lo fija main.ts. */
  actionOf: ((spec: NonNullable<Gun["spec"]>) => string | undefined) | null = null;
  /** Sonido del último disparo (se corta con un fundido si llega otro en cadencia alta) y pasos de recarga sonados. */
  private lastShot: ReturnType<typeof playSample> = null; private lastShotT = 0;
  private reloadSnd: RecargaVariante | null = null; private reloadDone = 0;
  /** Peso del arma al recargar (asiento.ts): lo empuja el mismo paso que suena. */ private asiento = new Asiento();
  /** (encargo 68) Anclajes de mano con su sección medida y cierres ajustados: una vez por arma, no por fotograma. */
  /** Agarres resueltos contra el volumen del arma (91e), por arma (`uid`), mano y estado (cadera/apuntando, índice
   *  dentro/fuera); (92b) se conservan al cambiar de arma para no repetir la búsqueda al volver a ella. */
  private gripClear = new Map<string, { hand: unknown; res: GripResolved }>(); private gripTris: Tri[] | null = null; private clearWait = 0; private clearRest = 0; private clearFresh = 0; private clearJob: Generator<void, void> | null = null; private clearApplied: { R: GripResolved | null; L: GripResolved | null } = { R: null, L: null };
  private gripGeo: GeoAnchor[] | null = null; private gripFits = new Map<string, { hand: unknown; fit: GripFit }>(); private gripWait = new Map<string, number>();
  /** (encargo 68) Secciones medidas a demanda en el punto real de la mano de apoyo (caché por posición, 1 cm). */
  private geoDyn = new Map<string, GripSection | null>();
  /** Recarga táctica (quedaban balas en el cargador): sin montar el arma. */ private tacReload = false;
  private inspectT = 0;
  private alternateInspect = false;
  private nextAlternate = new WeakSet<object>();
  /** Progresos efectivos de esta capa (incluyen poseOverride, para capturas): recarga, sacar e inspeccionar. */
  private reloadProg = 1; private drawIn = 0; private inspectIn: number | null = null;
  /** Efectos de rareza del arma en mano (módulos de datos por eventos; ver weapons/effects.ts). */
  private fx: EffectRunner<Dummy, THREE.Vector3> | null = null;
  /** Último daño hecho por cada arma (para el efecto "relevo") y enemigos inestables (explotan al morir). */
  private lastDealt = new Map<number, number>();
  private crouched = false;
  private grounded = true;
  private readonly jumpOffset = new JumpOffset();
  private fixedLanding = 0;
  private airborne = false;
  /** El jugador recibe daño (efecto «Reflejos»). */
  playerHurt() { this.fx?.hurt(); }
  private unstable = new Map<Dummy, number>();
  private sightY = 0.03;
  /** Retícula de la mira (la dibuja `main` cada fotograma) y hueco del cristal. */ readonly reticula = new ReticulaMira(); /** Visor de francotirador (visor.ts): el aumento, dentro del ocular. */ readonly visor = new Visor(); /** Ojo → ocular (m). */ private ojoV = 0; hueco: Hueco | null = null;
  /** Con la línea de mira al menos a esta distancia del lomo de la culata (m), esta no estorba al apuntar y se deja a la vista: si se quita, se ve el hueco del cajón. */
  static STOCK_GAP = 0.018;
  private tapa: THREE.Mesh | null = null; private tapaDe: unknown = null;
  private gapOf: AssembledWeapon | null = null; private gap = 9;
  private stockGap(): number {
    const m = this.model; if (!m || m === this.gapOf) return this.gap; let top = -9; const b = new THREE.Box3(), inv = new THREE.Matrix4(); m.group.updateMatrixWorld(true); inv.copy(m.group.matrixWorld).invert();
    for (const p of m.parts) if (p.role === "stock") p.object.traverse((o) => { const q = o as THREE.Mesh; if (!q.isMesh) return; if (!q.geometry.boundingBox) q.geometry.computeBoundingBox(); b.copy(q.geometry.boundingBox!).applyMatrix4(q.matrixWorld.clone().premultiply(inv)); top = Math.max(top, b.max.y); });
    this.gapOf = m; this.gap = this.sightY - top; return this.gap;
  }
  zoom = 1;
  /** Tipo de mira para apuntar: alzas, punto rojo, holográfica o visor de aumento (vista a pantalla completa). */
  /** iron = sin mira (estilo Black); irons = miras de hierro desmontables (se apunta por su centro, zoom ×1,1). */
  sight: "iron" | "irons" | "dot" | "holo" | "scope" = "iron";
  private flashLight = new THREE.PointLight(0xffc27a, 0, 6, 2);
  /** Punta del cañón. */ private flash: THREE.Object3D;
  /** Fogonazo que se ve (cuelga de `flash`, que marca la boca). */ private readonly fogonazo = new Fogonazo();
  private tracers: { line: THREE.Line; t: number; max: number }[] = [];
  private bursts: { mesh: THREE.Mesh; t: number; own?: boolean }[] = [];
  private ray = new THREE.Raycaster();
  private audio: AudioContext | null = null;
  hitmarker = 0; critmarker = 0; killmarker = 0;
  private arms: Arms;
  /** Dedo del gatillo: 1 justo al disparar, vuelve solo. */
  private trigT = 0;
  /** Esprint suavizado (0..1): las manos se aflojan y el índice sale del gatillo. */
  private sprintT = 0;
  /** Deslizamiento: entrada y salida del arma y del apoyo. */ private slideA = 0; private balanceHand = 0;
  /** Dedo dentro del gatillo un rato tras disparar (si no, va estirado sobre el armazón). */
  private onTrigT = 0;
  private holdAvg: THREE.Vector3 | null = null;
  private leftLocal: THREE.Vector3 | null = null;
  // ---------- Puños (sin arma equipada) ----------
  /** Progreso del golpe en curso (0 = ninguno), mano que golpea, golpe fuerte (al esprintar), golpe ya resuelto. */
  /** ¿Lleva el arma linterna o láser? */
  get hasDevice() { return !!this.devFx; }
  /** Lanzador bajo el cañón montado (o null). */
  get ubglMounted() { return ubglOf(this.item?.spec); }
  /**
   * Acción de módulo (T): con lanzador montado alterna entre el arma y el lanzador; si no, enciende o apaga la
   * linterna/láser. Devuelve el estado nuevo (null si no hay ninguno de los dos).
   */
  toggleDevice(): boolean | null {
    if (this.ubglMounted) {
      if (!this.ubglOn) {
        // Sin carga ni reserva no se activa (el HUD sigue mostrando el lanzador vacío)
        const st = ubglState(this.item!.spec);
        if (st && st.loaded <= 0 && st.reserve <= 0) return false;
      }
      this.ubglOn = !this.ubglOn; this.cancelUbglReload();
      this.deviceOn = false; this.applyDevice();
      return this.ubglOn;
    }
    if (!this.devFx) return null;
    this.deviceOn = !this.deviceOn; this.applyDevice(); return this.deviceOn;
  }
  private applyDevice() {
    const d = this.devFx; if (!d) return;
    const on = this.deviceOn;
    if (d.cone) d.cone.visible = on;
    if (d.beam) d.beam.visible = on;
    if (d.dot) d.dot.visible = false;
    (d.lens.material as THREE.MeshBasicMaterial).color.set(on ? (d.kind === "laser" ? d.laserCol : d.lampCol) : 0x1a1a1a);
  }
  private buildDeviceFx(m: AssembledWeapon) {
    if (this.devFx?.dot) this.scene.remove(this.devFx.dot);
    this.devFx = null; this.counter = null;
    const part = m.parts.find((p) => (p.role === "accessory" || p.role === "device") && isLight(p.from.id));
    if (!part) return;
    if (part.from.id === "pa-killcounter") { this.buildCounter(m, part); return; }
    const id = part.from.id ?? "", lk = lightKind(id), kind: "light" | "laser" | "both" = lk === "strobe" ? "light" : lk;
    this.strobe = lk === "strobe";
    m.group.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(part.object).applyMatrix4(m.group.matrixWorld.clone().invert());
    // El foco va en la cara de delante del aparato (el centro de la caja entera, con la montura, caía por encima de la bombilla)
    const cara = new THREE.Box3(), inv0 = m.group.matrixWorld.clone().invert(), pv = new THREE.Vector3();
    part.object.traverse((o) => { const me = o as THREE.Mesh, p = me.isMesh ? me.geometry.getAttribute("position") : null; if (p) for (let i = 0; i < p.count; i++) if (pv.fromBufferAttribute(p, i).applyMatrix4(me.matrixWorld).applyMatrix4(inv0).x > b.max.x - 0.0025) cara.expandByPoint(pv); });
    const ok = !cara.isEmpty() && cara.max.y - cara.min.y > 0.004, f = ok ? cara : b, c = f.getCenter(new THREE.Vector3()), r = Math.max(0.004, Math.min(f.max.y - f.min.y, f.max.z - f.min.z) * (ok ? 0.4 : 0.32));
    const root = new THREE.Group(); root.position.set(b.max.x + 0.001, c.y, c.z); m.group.add(root);
    // Variedad por arma (semilla): color del láser y tono/apertura de la linterna
    let sd = ((this.item?.spec.seed ?? 1) * 2654435761) >>> 0; const rnd = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296);
    const LASER = [0xff2a2a, 0x2aff4a, 0x2a8cff, 0xb44aff, 0xff9a1a, 0x1affe4], laserCol = LASER[Math.floor(rnd() * LASER.length)];
    const LAMP = [0xfff0c8, 0xe8f2ff, 0xfff6e6, 0xd8ecff], lampCol = LAMP[Math.floor(rnd() * LAMP.length)], spread = 0.65 + rnd() * 0.5;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(r, 14), new THREE.MeshBasicMaterial({ color: 0x1a1a1a, toneMapped: false }));
    lens.rotation.y = Math.PI / 2; root.add(lens);
    let cone: THREE.Mesh | null = null, beam: THREE.Mesh | null = null, dot: THREE.Mesh | null = null;
    if (kind !== "laser") {
      // Haz de la linterna: cono abierto, aditivo, que se desvanece hacia la punta
      const L = LAMP_CONE_LEN, g = new THREE.ConeGeometry(spread, L, 20, 1, true); g.translate(0, -L / 2, 0); g.rotateZ(Math.PI / 2);
      const cols: number[] = []; const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const k = 1 - Math.min(1, pos.getX(i) / L); cols.push(k, k, k); }
      g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
      cone = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: lampCol, vertexColors: true, transparent: true, opacity: LAMP_CONE_OPACITY, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      cone.position.x = 0.002; root.add(cone);
    }
    if (kind !== "light") {
      // Láser: haz fino rojo hasta lo primero que toca y un punto en el impacto
      const g = new THREE.CylinderGeometry(0.0013, 0.0013, 1, 6, 1, true); g.translate(0, 0.5, 0); g.rotateZ(-Math.PI / 2);
      beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: laserCol, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      beam.position.y = kind === "both" ? -r * 0.9 : 0; root.add(beam);
      dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: laserCol, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      dot.visible = false; this.scene.add(dot);
    }
    for (const o of [lens, cone, beam]) if (o) o.renderOrder = 11;
    this.devFx = { kind, root, cone, lens, beam, dot, laserCol, lampCol, spread };
    this.applyDevice();
  }
  /** Contador de bajas (estilo pantalla de 7 segmentos): una pantallita en el lado visible del accesorio. */
  private counter: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } | null = null;
  /** Pantallita física del módulo de información montado (83d-C): sensor de latidos, contador de munición o chip. */
  private modScreen: { kind: InfoModuleId | "mod-xp"; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; cv: HTMLCanvasElement; key: string; led: THREE.MeshBasicMaterial | null } | null = null;
  private buildCounter(m: AssembledWeapon, part: AssembledWeapon["parts"][number]) {
    m.group.updateMatrixWorld(true); part.object.visible = false;
    // (como en los shooters: la pantallita va en el costado del cajón, delante de la mano, donde se ve siempre)
    const corta = /pistol|revolver/.test(this.spec?.type ?? ""), e = corta ? 0.62 : 1; // (en un arma corta la pantalla de fusil tapaba media corredera)
    const inv = m.group.matrixWorld.clone().invert(), hx = m.handles.grip.x + (corta ? 0.085 : 0.11), v = new THREE.Vector3(); let zMin = 0, yTop = -1, yBot = 1;
    for (const p of m.parts) { if (["magazine", "scope", "accessory", "device", "muzzle", "stock"].includes(p.role)) continue; p.object.traverse((o) => { const me = o as THREE.Mesh; if (!me.isMesh) return; const pos = me.geometry.attributes.position; for (let i = 0; i < pos.count; i += 2) { v.fromBufferAttribute(pos, i).applyMatrix4(me.matrixWorld).applyMatrix4(inv); if (Math.abs(v.x - hx) < 0.02) { zMin = Math.min(zMin, v.z); yTop = Math.max(yTop, v.y); yBot = Math.min(yBot, v.y); } } }); }
    const b = new THREE.Box3(new THREE.Vector3(hx - 0.025, yBot + (yTop - yBot) * 0.72 - 0.01, zMin), new THREE.Vector3(hx + 0.025, yBot + (yTop - yBot) * 0.72 + 0.01, zMin)), c = b.getCenter(new THREE.Vector3());
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.058 * e, 0.026 * e, 0.006 * e), new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.6, metalness: 0.4 })); bezel.position.set(c.x, c.y, zMin - 0.002 * e); m.group.add(bezel);
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 48; const ctx = cv.getContext("2d")!, tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.05 * e, 0.019 * e), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    // (el accesorio va en el costado izquierdo, que es el que se ve: la pantalla mira hacia ese lado)
    sc.position.set(c.x, c.y, zMin - 0.0055 * e); sc.rotation.y = Math.PI; sc.renderOrder = 11; sc.userData.pantalla = true; m.group.add(sc);
    for (const o of (m.group.userData.contador as THREE.Mesh[] | undefined) ?? []) { o.removeFromParent(); o.geometry.dispose(); const mt = o.material as THREE.MeshBasicMaterial; mt.map?.dispose(); mt.dispose(); } m.group.userData.contador = [bezel, sc]; // (el modelo se guarda: sin esto se montaba otra encima cada vez que se sacaba)
    this.counter = { ctx, tex }; this.refreshCounter();
  }
  /** Redibuja la cifra del contador (al cambiar de arma o al hacer una baja). */
  refreshCounter() {
    const c = this.counter; if (!c) return; const g = c.ctx, n = Math.min(999999, this.item?.spec.kills ?? 0);
    g.fillStyle = "#120802"; g.fillRect(0, 0, 128, 48);
    g.font = "bold 30px monospace"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "rgba(255,120,20,0.15)"; g.fillText("888888", 64, 26);
    g.fillStyle = "#ff8a1a"; g.fillText(String(n).padStart(6, "0"), 64, 26);
    c.tex.needsUpdate = true;
  }
  private xpUpT = 0; private xpUpK = -1;
  /** El arma ha subido de nivel: aviso breve en la pantalla del acumulador. */
  subeXp() { if (this.modScreen?.kind === XP_MODULE) { this.xpUpT = XP_SUBE; this.xpUpK = -1; } }
  private animaXp(dt: number) {
    if (this.xpUpT <= 0) return; const s = this.modScreen, w = this.item?.spec; if (!s || s.kind !== XP_MODULE || !w) { this.xpUpT = 0; return; }
    this.xpUpT -= dt; if (this.xpUpT <= 0) { this.refreshXp(); return; } const k = 1 - this.xpUpT / XP_SUBE, q = Math.floor(k * 45); if (q === this.xpUpK) return; // (30 dibujos por segundo como mucho)
    this.xpUpK = q; paintXpUp(s.ctx, s.cv.width, s.cv.height, k, barraXp(w), w.level, settings.reduceFlash); s.tex.needsUpdate = true;
  }
  /** Redibuja la barra del acumulador de experiencia (al sacar el arma, con cada baja y al subir de nivel). */
  refreshXp() {
    const s = this.modScreen, w = this.item?.spec; if (!s || s.kind !== XP_MODULE || !w) return; if (this.xpUpT > 0) return; // (el aviso acaba con la barra que toca)
    paintXpScreen(s.ctx, s.cv.width, s.cv.height, barraXp(w), w.level); s.tex.needsUpdate = true;
  }
  // ---------- Accesorios visibles de los módulos de información (83d-C) ----------
  /** Punto del costado izquierdo del cajón (el que mira a la cámara) para pantallitas y chips. */
  private sideMount(m: AssembledWeapon, xOff: number, yFrac: number): { x: number; y: number; z: number } {
    m.group.updateMatrixWorld(true);
    const inv = m.group.matrixWorld.clone().invert(), hx = m.handles.grip.x + xOff, v = new THREE.Vector3();
    let zMin = 0, yTop = -1, yBot = 1, found = false;
    for (const p of m.parts) {
      if (["magazine", "scope", "accessory", "device", "muzzle", "stock"].includes(p.role)) continue;
      p.object.traverse((o) => {
        const me = o as THREE.Mesh; if (!me.isMesh) return;
        const pos = me.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += 2) {
          v.fromBufferAttribute(pos, i).applyMatrix4(me.matrixWorld).applyMatrix4(inv);
          if (Math.abs(v.x - hx) < 0.02) { found = true; zMin = Math.min(zMin, v.z); yTop = Math.max(yTop, v.y); yBot = Math.min(yBot, v.y); }
        }
      });
    }
    // (arma corta o cajón sin puntos en esa columna: se usa la caja del cajón, nunca una pantalla flotando)
    if (!found) {
      const core = m.parts.find((p) => ["receiver", "body", "frame"].includes(p.role)) ?? m.parts[0];
      const b = new THREE.Box3().setFromObject(core.object).applyMatrix4(inv);
      if (!b.isEmpty()) { zMin = b.min.z; yTop = b.max.y; yBot = b.min.y; }
    }
    return { x: hx, y: yBot + (yTop - yBot) * yFrac, z: zMin };
  }
  /** Monta un bisel con una pantalla de canvas en el costado izquierdo del cajón (mira hacia la cámara). */
  private mountScreen(m: AssembledWeapon, kind: InfoModuleId | typeof XP_MODULE, at: { x: number; y: number; z: number },
    cw: number, ch: number, sw: number, sh: number, bw: number, bh: number,
    paint: (g: CanvasRenderingContext2D) => void, ledAt: [number, number] | null = null, cara = false) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.5, metalness: 0.55 }));
    frame.position.set(at.x, at.y, at.z - 0.003); m.group.add(frame);
    const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
    const ctx = cv.getContext("2d")!;
    paint(ctx);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    sc.position.set(at.x, at.y, at.z - 0.0075); sc.rotation.y = Math.PI; sc.renderOrder = 11; sc.userData.pantalla = true; m.group.add(sc); m.group.userData.infoMesh = sc;
    if (cara) {
      // De cara a quien dispara: panel girado sobre su canto, con marco grueso, visera y un brazo hasta el cajón
      const pv = new THREE.Group(), gris = frame.material as THREE.Material, pieza = (x: number, y: number, z: number, px: number, py: number, pz: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), gris); b.position.set(px, py, pz); pv.add(b); };
      pv.position.set(at.x, at.y, at.z - bw / 2 - 0.006); pv.rotation.set(0, 1.36, 0); pv.rotateX(-0.1); m.group.add(pv);
      frame.position.set(0, 0, 0.004); frame.scale.z = 1.7; sc.position.set(0, 0, -0.0034); pv.add(frame, sc);
      pieza(bw, 0.003, 0.014, 0, bh / 2, -0.004); pieza(0.003, bh, 0.009, bw / 2, 0, -0.003); pieza(0.003, bh, 0.009, -bw / 2, 0, -0.003); pieza(bw * 0.5, 0.012, 0.008, 0, -bh * 0.12, 0.014);
      const brazo = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.014, bw * 0.5 + 0.012), gris); brazo.position.set(at.x + 0.012, at.y - bh * 0.12, at.z - bw * 0.25); m.group.add(brazo);
    }
    let led: THREE.MeshBasicMaterial | null = null;
    if (ledAt) {
      led = new THREE.MeshBasicMaterial({ color: 0x1d6b62, toneMapped: false });
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), led);
      dot.position.set(at.x + ledAt[0], at.y + ledAt[1], at.z - 0.0085); dot.renderOrder = 12; dot.userData.pantalla = true; m.group.add(dot);
    }
    this.modScreen = { kind, ctx, tex, cv, key: "", led };
  }
  /** Accesorios visibles: el módulo montado en la ranura deja ver su aparato en el arma. */
  private buildInfoModule(m: AssembledWeapon) {
    this.modScreen = null;
    const id = this.item?.spec.tweaks?.light?.id;
    if (id !== XP_MODULE && (!isInfoModule(id) || id === "mod-flankalert")) return;
    // (el modelo se cachea por arma: no volver a montar la pantalla si ya estaba)
    const prev = m.group.userData.infoScreen as Gun["modScreen"] | undefined;
    if (prev && prev.kind === id) { this.modScreen = prev; if (id === XP_MODULE) this.refreshXp(); return; }
    if (id === XP_MODULE) {
      // Acumulador de experiencia: misma caja y mismo sitio que el contador de bajas, con una barra en vez de la cifra
      const corta = /pistol|revolver/.test(this.spec?.type ?? ""), e = corta ? 0.62 : 1;
      this.mountScreen(m, id, this.sideMount(m, corta ? 0.085 : 0.11, 0.72), 192, 72, 0.05 * e, 0.019 * e, 0.058 * e, 0.026 * e, () => {});
      this.refreshXp();
    } else if (id === "mod-heartbeat") {
      // Sensor de latidos: pantallita al costado izquierdo, vuelta hacia quien dispara (nota del usuario, 28/12)
      this.mountScreen(m, id, this.sideMount(m, 0.11, 0.66), 96, 96, 0.046, 0.046, 0.052, 0.052,
        (g) => paintHeartScreen(g, 96, 96, [], 0), undefined, true);
    } else if (id === "mod-ammogauge") {
      // Contador digital: pantalla fina y alargada proyectada sobre el cajón, en verde fósforo
      this.mountScreen(m, id, this.sideMount(m, 0.07, 0.84), 192, 64, 0.052, 0.0173, 0.056, 0.021,
        (g) => paintAmmoScreen(g, 192, 64, 0, 0, "ok"));
    } else {
      // Marcador de objetivo: chip diminuto con micro-pantalla y LED de estado
      this.mountScreen(m, id, this.sideMount(m, 0.135, 0.52), 40, 24, 0.016, 0.0096, 0.024, 0.017,
        (g) => paintMarkChip(g, 40, 24, 0, false), [0.0075, 0.004]);
    }
    if (this.modScreen) m.group.userData.infoScreen = this.modScreen;
  }
  /** Sensor de latidos: pinta en la pantallita del arma los blips y la fase del pulso. */
  drawInfoHeart(blips: HeartBlip[], phase: number) {
    const s = this.modScreen; if (!s || s.kind !== "mod-heartbeat") return;
    const key = `${blips.length}:${Math.round(phase * 14)}:${blips.map((b) => `${b.id}${Math.round(b.angle)}${Math.round(b.dist)}`).join(",")}`;
    if (key === s.key) return; s.key = key;
    paintHeartScreen(s.ctx, s.cv.width, s.cv.height, blips, phase);
    s.tex.needsUpdate = true;
  }
  /** Contador digital de munición: cifra y cargador en la pantalla del arma. */
  drawInfoAmmo(ammo: number, mag: number, level: AmmoLevel) {
    const s = this.modScreen; if (!s || s.kind !== "mod-ammogauge") return;
    const key = `${ammo}/${mag}/${level}`; if (key === s.key) return; s.key = key;
    paintAmmoScreen(s.ctx, s.cv.width, s.cv.height, ammo, mag, level);
    s.tex.needsUpdate = true;
  }
  /** Chip marcador: LED ámbar mientras adquiere y verde cuando la marca está activa. */
  drawInfoMark(progress: number, locked: boolean) {
    const s = this.modScreen; if (!s || s.kind !== "mod-targetmark") return;
    const key = `${locked ? 1 : 0}:${Math.round(progress * 20)}`; if (key === s.key) return; s.key = key;
    paintMarkChip(s.ctx, s.cv.width, s.cv.height, progress, locked);
    s.tex.needsUpdate = true;
    s.led?.color.set(locked ? 0x5cff9a : progress > 0 ? 0xffb43a : 0x1d6b62);
  }
  // ---------- Módulos de información (83d-B) ----------
  private anchorV = new THREE.Vector3();
  /** Punto del arma para el HUD del contador digital de munición: el costado del cajón, junto a la mano (en mundo).
   *  Null si no hay arma visible, así el HUD se esconde al guardarla (el módulo va en la ranura del arma). */
  get hudAnchor(): THREE.Vector3 | null {
    const m = this.model;
    if (!m || this.hidden || !this.viewmodel.visible) return null;
    this.viewmodel.updateWorldMatrix(true, true);
    return this.anchorV.set(m.handles.grip.x + 0.09, m.handles.grip.y + 0.02, m.handles.grip.z - 0.02).applyMatrix4(m.group.matrixWorld);
  }
  /** Largo del láser hasta el primer obstáculo (raycast cada fotograma) y punto de impacto. */
  private updateDevice(dt = 0) {
    const d0 = this.devFx;
    // La linterna alumbra desde su bombilla hacia donde apunta el arma (de cadera, un poco hacia el centro de la pantalla)
    if (d0?.cone && this.deviceOn && !this.hidden && this.viewmodel.visible) {
      const cam = this.camera, en = d0.root.getWorldPosition(new THREE.Vector3()), a = new THREE.Vector3(1, 0, 0).transformDirection(d0.root.matrixWorld), b = cam.getWorldDirection(new THREE.Vector3()), k = this.strobe ? (settings.reduceFlash ? 0.6 : 0.55 + 0.45 * Math.sign(Math.sin((this.strobeT + dt) * Math.PI * 6))) : 1;
      ponLinterna(cam, en, a.dot(b) > 0.2 ? a.lerp(b, 0.7).normalize() : a, d0.lampCol, k, 0.968 - d0.spread * 0.022);
    } else quitaLinterna();
    if (d0 && this.strobe && this.deviceOn && d0.cone) {
      // Estrobo: parpadeo suave de 3 Hz (antes 11 Hz duros); con «Reducir destellos» se apaga
      this.strobeT += dt;
      if (settings.reduceFlash) d0.cone.visible = false;
      else {
        d0.cone.visible = true;
        const half = LAMP_CONE_OPACITY * 0.5;
        (d0.cone.material as THREE.MeshBasicMaterial).opacity = half + half * (0.5 + 0.5 * Math.sin(this.strobeT * Math.PI * 6));
      }
    }
    const d = this.devFx; if (!d || !d.beam || !this.deviceOn) return;
    d.beam.visible = this.viewmodel.visible;
    // El láser converge en el punto de mira (centro de la pantalla, por donde salen los disparos): paralelo al cañón
    // quedaba a un lado y por debajo de donde se apunta (nota del usuario, W748-KPP: «la mira láser está desalineada»)
    d.beam.quaternion.identity(); d.beam.updateWorldMatrix(true, false);
    const o = d.beam.getWorldPosition(new THREE.Vector3());
    const cam = this.camera.getWorldPosition(new THREE.Vector3()), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion())).normalize();
    this.ray.set(cam, fwd); this.ray.far = 60;
    const aimHit = solidFirst(this.ray.intersectObjects(this.world, true));
    const target = cam.addScaledVector(fwd, aimHit ? aimHit.distance : 60);
    const dir = target.sub(o).normalize();
    const pq = d.beam.parent!.getWorldQuaternion(new THREE.Quaternion());
    d.beam.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.clone().applyQuaternion(pq.clone().invert()));
    this.ray.set(o, dir); this.ray.far = 60;
    const hit = solidFirst(this.ray.intersectObjects(this.world, true));
    const dist = hit ? hit.distance : 60, sc = d.beam.getWorldScale(new THREE.Vector3()).x || 1;
    d.beam.scale.x = dist / sc;
    if (d.dot) { d.dot.visible = !!hit; if (hit) d.dot.position.copy(hit.point).addScaledVector(dir, -0.01); }
  }
  /** Encuadre de cadera a partir de la geometría del arma: ancho en pantalla por tipo, mira en el cuadrante derecho
   *  bajo la mitad, boca girada unos grados hacia el centro sin cruzarlo, y una pequeña variación por arma. */
  private computeFit() {
    const m = this.model!, spec = this.item?.spec; this.fitAspect = this.camera.aspect;
    m.group.updateMatrix();
    const pts: THREE.Vector3[] = [];
    const lb = new THREE.Box3().setFromObject(m.group, true); lb.applyMatrix4(new THREE.Matrix4().copy(m.group.matrixWorld).invert());
    for (let c = 0; c < 8; c++) pts.push(new THREE.Vector3(c & 1 ? lb.max.x : lb.min.x, c & 2 ? lb.max.y : lb.min.y, c & 4 ? lb.max.z : lb.min.z).applyMatrix4(m.group.matrix));
    const sight = new THREE.Vector3(m.sightX ?? (m.handles.grip.x + 0.06), this.sightY, m.sightZ ?? 0).applyMatrix4(m.group.matrix);
    const muzzle = new THREE.Vector3(m.muzzle.x, m.muzzle.y, 0).applyMatrix4(m.group.matrix);
    const base = this.anim.hipBase({ length: m.length, gripX: m.handles.grip.x, gripY: m.handles.grip.y, bulk: m.height });
    const t0 = spec?.type ?? "rifle", t = t0 === "revolver" ? "pistol" : t0, h = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2), w = h * this.camera.aspect;
    // Variación por arma (semilla): ±6 % de posición y ±2° de giro
    let sd = (spec?.seed ?? 7) >>> 0; const rnd = () => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1;
    const vx = rnd() * 0.012, vy = rnd() * 0.01, yaw = (t === "pistol" ? 0.035 : 0.07) + rnd() * 0.035;
    const proj = (p: THREE.Vector3, o: number[]) => {
      const c = Math.cos(yaw), s2 = Math.sin(yaw), x = p.x * c + p.z * s2, z = -p.x * s2 + p.z * c;
      const X = x + base[0] + o[0], Y = p.y + base[1] + o[1], Z = Math.min(-0.04, z + base[2] + o[2]);
      return [X / (-Z) / w, Y / (-Z) / h]; // NDC
    };
    // Más cerca de la cámara que antes (en las referencias el arma es grande): 6–9 cm según el largo
    // (subfusiles: algo más lejos; la mano de la empuñadura salía enorme delante de la cámara)
    const o = [0, 0, (t0 === "smg" ? 0.0 : t0 === "bullpup" ? -0.07 : THREE.MathUtils.clamp(0.06 + (m.length - 0.4) * 0.05, 0.05, 0.09)) + (t0 === "revolver" ? 0.025 : 0)];
    // La mira cae en el cuadrante derecho (x ≈ 62–68 %, y ≈ 53–56 %) y la mano de la empuñadura no sale por abajo
    const grip = new THREE.Vector3(m.handles.grip.x, m.handles.grip.y, 0).applyMatrix4(m.group.matrix);
    const tx = (t === "pistol" ? 0.22 : 0.3) + vx * 3, ty = (t === "pistol" ? -0.12 : -0.08) + vy * 3;
    for (let it = 0; it < 8; it++) {
      if (proj(grip, o)[1] < -0.72 && o[2] > -0.04) o[2] -= 0.012;
      const zz = -(base[2] + o[2]), [sx, sy] = proj(sight, o);
      o[0] = THREE.MathUtils.clamp(o[0] + (tx - sx) * w * zz * 0.8, -0.06, 0.09);
      o[1] = THREE.MathUtils.clamp(o[1] + (ty - sy) * h * zz * 0.8, -0.05, 0.07);
    }
    // La empuñadura siempre dentro de la pantalla (si no, el brazo no llega y la mano se queda flotando): en armas altas
    // (cargador largo, modelo grande) se sube el arma lo que haga falta, aunque la mira quede algo más alta
    for (let it = 0; it < 4; it++) { const gy = proj(grip, o)[1]; if (gy >= -0.78) break; o[1] += (-0.76 - gy) * h * -(base[2] + o[2] + grip.z) * 0.9; }
    o[1] = Math.min(o[1], 0.2);
    // La boca nunca cruza el centro
    const [mxn] = proj(muzzle, o); if (mxn < 0.06) o[0] += (0.06 - mxn) * w * -(base[2] + o[2] + muzzle.z);
    this.fit = [o[0], o[1], o[2], yaw];
  }
  /** Patada: pierna en primera persona que entra desde abajo; golpe fuerte con empuje (vale con puños o con arma). */
  /** Golpe con el arma (golpe.ts): segundos desde que empezó (0 = no), su recorrido y si ya ha dado. */
  strikeT = 0; strikeDone = false; private strike: Strike = strikeOf("rifle"); private kickBuf = 0;
  /** Salida de la carrera (s que faltan para poder disparar) y pulsaciones tempranas de disparar y recargar. */
  private sprintOutT = 0; private fireBuf = 0; private reloadBuf = 0;
  get striking() { return this.strikeT > 0; }
  /** La mano está lanzando o activando equipamiento (corta la carrera hasta que vuelve). */ get gesturing() { return !!this.gesture.kind && this.gesture.progress < 0.7; }
  private kickT = 0; private kickCd = 0; private kickDone = false; private leg: THREE.Group | null = null;
  /** Pivote del tobillo del GLB (flexiona la bota); null con la pierna procedural de respaldo. */
  private bootAnkle: THREE.Object3D | null = null;
  /** El GLB se pide una sola vez cuando hace falta. */
  private bootRequested = false;
  private punchT = 0; private punchDur = 0.34; private punchSide: 1 | -1 = -1; private punchHeavy = false; private punchDone = false;
  private strikeIndex = 0;
  private fistCombo = new FistCombo(); private punchStep: FistStep = 1;
  private fistCd = 0; private fistTime = 0; private fistStride = 0; private fistRun = 0; private walkT = 0;
  private reloadPhase: Phase | null = null;
  private sprayIndex = 0; private sprayT = 0;
  private casings: { mesh: THREE.Object3D; vel: THREE.Vector3; spin: THREE.Vector3; t: number; piso?: number }[] = [];
  /** Lo que la mano izquierda lleva durante la recarga: cargador rápido (revólver) y cartucho (escopeta). */
  private inHand: { loader: THREE.Group; shell: THREE.Mesh } | null = null;
  private cylBox = new WeakMap<THREE.Object3D, THREE.Box3>();
  private lastPhaseId = "";

  constructor(private camera: THREE.PerspectiveCamera, private scene: THREE.Scene, private asm: WeaponAssembler, private world: THREE.Object3D[], readonly hooks: ShotHooks) {
    camera.add(this.viewmodel);
    this.viewmodel.add(this.sway); this.sway.add(this.holder); this.holder.add(this.anchor);
    this.flash = new THREE.Object3D();
    this.flash.add(this.fogonazo.group); this.holder.add(this.flash, this.flashLight);
    this.arms = new Arms(camera);
    preloadBootModel();
  }

  get spec() { return this.item?.spec ?? null; }
  /** Cargador efectivo: el cargador creciente suma +1 por disparo seguido (hasta +100 %); se reinicia al recargar. */
  get magCap() { const s = this.spec; if (!s) return 0; const base = this.perks.mag === 1 ? s.stats.cargador : Math.round(s.stats.cargador * this.perks.mag); return this.fx ? this.fx.magSize(base) : base; }
  get reloading() { return this.reloadT > 0; }
  /** Recargando el lanzador bajo el cañón (93). */
  get ubglReloading() { return !!this.ubglReload; }
  /** (02/12) Plano cercano de la cámara del arma: al apuntar con miras de hierro sube a 12 cm y deja de dibujarse el
   *  alza, que queda a ~9,5 cm de la cámara y tapaba el blanco (anillos y alzas gruesas: en 1 de cada 5 armas, más del 60 %
   *  del centro). El punto de mira, más lejos, sigue visible; como el desenfoque del alza en un tirador real. */
  private rearIron: THREE.Object3D | null = null;
  get vmNear(): number {
    if (this.sight !== "irons" || !this.model) return 0.02;
    // (notas 04/12: «atravieso el arma al apuntar», en pistolas: el corte se comía la corredera delante del ojo. Su alza es
    //  una muesca abierta que no tapa el blanco: sin corte.)
    if (this.spec?.type === "pistol" || this.spec?.type === "revolver") return 0.02;
    // (JWM, 15/12) Armas sin alza en el modelo (se apunta por el lomo, `bodyLine`): el ojo queda ~1 cm sobre el lomo del
    // cajón, así que adelantar el plano cercano hasta casi el alza recortaba el propio cajón bajo el ojo y se veía hueco
    // por detrás/arriba (interior vacío). Aquí no hay ninguna pieza entre el ojo y el blanco que quitar: el plano no avanza.
    if (this.model.bodyLine) return 0.02;
    // (auditoría 4c, 04/12) Solo hasta justo delante del alza, no 12 cm fijos: en el bullpup el alza va a ~20 cm y el
    // plano cortaba el cajón bajo el ojo (se veía hueco, con la mano dentro).
    const m = this.model, p = this.camera.worldToLocal(new THREE.Vector3(m.sightX ?? m.handles.grip.x + 0.06, this.sightY, m.sightZ ?? 0).applyMatrix4(m.group.matrixWorld));
    const d = -p.z, far = this.spec?.type === "bullpup" ? (d < 0.12 ? THREE.MathUtils.clamp(d + 0.01, 0.02, 0.12) : 0.02) : Math.max(0.02, d - 0.05); // (13/12) siempre hasta el alza: lo que queda entre el ojo y ella tapaba el blanco
    // (E33, nota WWT62 «al apuntar la cámara queda dentro del arma») Desde el 13/12 el ojo va 16 cm tras el alza y el
    // plano queda ~8 cm antes de ella: ya no quita el alza, solo corta culata y cajón bajo el ojo, que se veían huecos
    // por dentro (x-subfusil-8, x-k-krone-7; barrido de 200 largas: 71 de las 107 que cortaban partían malla). Solo se
    // corta si algo de esa franja tapa de verdad el centro; si no, el plano no avanza (como en las de lomo). El bullpup,
    // como estaba.
    if (this.spec?.type !== "bullpup" && !this.cutCovers(m, far)) return 0.02;
    return THREE.MathUtils.lerp(0.02, far, THREE.MathUtils.smoothstep(this.aimT, 0.55, 0.95));
  }
  /** (E33) Por modelo, medido una vez al apuntar del todo: ¿alguna pieza más cerca que el corte (`far`, desde la cámara
   *  del arma) cruza el centro de la vista (rayos al centro y a `NEAR_CUT_CENTER` del alto alrededor)? Hasta medirlo,
   *  no. */
  private nearCover: { m: AssembledWeapon; covers: boolean } | null = null;
  private cutCovers(m: AssembledWeapon, far: number): boolean {
    if (this.nearCover?.m === m) return this.nearCover.covers;
    if (this.aimT < 0.95) return false;
    const covers = centerCoveredBefore(m.group, this.camera, far);
    this.nearCover = { m, covers };
    return covers;
  }
  /** Apertura visual de la retícula al disparar (0 en reposo; se suma en ráfaga). */
  crossKick = 0;
  /** Dispersión actual en grados (la usa también la retícula). */
  /** Colgado del gancho (03/12): multiplica la dispersión (lo pone main.ts). */
  hangSpread = 1;
  spread(moving: number) {
    const s = this.spec; if (!s) return 1;
    const focus = (this.fx?.spreadFocus(this.aimT) ?? 1) * this.hangSpread * (1 + ((accessory(s.muzzle)?.cadera ?? 0) / 100) * (1 - this.aimT)); // (cañones: solo cuentan sin apuntar)
    if (claseDe(s) === "shotgun") return 3.4 * (1 - this.aimT * 0.25) * focus;
    return ((100 - s.stats.precision) * 0.055 + 0.08) * (1 - this.aimT * 0.75) * (1 + moving * 0.6) * focus;
  }

  /** Compila los shaders de un objeto en segundo plano (lo pone main.ts con renderer.compileAsync). */
  prewarm: ((o: THREE.Object3D) => Promise<unknown>) | null = null;
  /** La otra arma equipada (la pone main.ts): se monta por adelantado para que el cambio sea inmediato. */
  spare: (() => Item | null) | null = null;
  /** Efecto «Mano derecha»: el arma en mano va en el hueco principal y hay otra equipada (lo pone main.ts). */
  primaryHand: (() => boolean) | null = null;
  /** Monta la otra arma en segundo plano (con un respiro, para no competir con la que se está sacando). */
  warmSpare() {
    const sp = this.spare?.(); if (!sp || sp === this.item || this.cache.has(sp.uid)) return;
    setTimeout(() => { if (this.spare?.() === sp && sp !== this.item && !this.cache.has(sp.uid)) void this.modelFor(sp).catch(() => undefined); }, 400);
  }
  forget(uid: number) {
    const anterior = this.cache.get(uid);
    this.cache.delete(uid);
    const pre = `${uid}:`;
    for (const key of this.gripClear.keys()) if (key.startsWith(pre)) this.gripClear.delete(key);
    void anterior?.then(m => {
      const liberar = () => {
        m.group.removeEventListener("removed", liberar);
        liberaArma(m.group);
        // La oclusión puede terminar después de retirar el arma.
        void m.ao?.then(() => liberaArma(m.group)).catch(() => undefined);
      };
      if (m.group.parent) m.group.addEventListener("removed", liberar);
      else liberar();
    }).catch(() => undefined);
  }
  modelFor(item: Item, rebuild = false): Promise<AssembledWeapon> {
    if (rebuild) this.forget(item.uid);
    if (!this.cache.has(item.uid)) this.cache.set(item.uid, this.asm.assemble(item.spec));
    return this.cache.get(item.uid)!;
  }

  /** Cambia de arma: primero guarda la actual (gesto inverso a sacarla) y luego saca la nueva. */
  async equip(item: Item | null, rebuild = false) {
    // 93: cambiar de arma cancela ya la recarga del lanzador (no debe completarse durante el gesto de guardar ni en la nueva)
    this.ubglOn = false; this.cancelUbglReload(); this.ubglRegenT = 0;
    if (this.model && item !== this.item && !rebuild) {
      this.bankReload(); // (con el cargador ya dentro, cambiar de arma no pierde la recarga)
      this.pending = { item, rebuild };
      if (this.holsterT <= 0) this.holsterT = this.anim.p.holster * (this.fx?.equipFast() ? 0.5 : 1) * (this.fx?.equipMult() ?? 1) + (this.strikeT > 0 ? Math.max(0, this.strike.free - this.strikeT) : 0); // (en pleno golpe, se guarda al acabarlo)
      this.reloadT = 0; this.burstLeft = 0; this.inspectT = 0; this.cockT = 0;
      this.reloadAmmo = 0; this.breakEjected = false; this.shellTrack = null; this.anim.reloadOverride = null;
      this.digiEnd(false); // (E14: el arma lanzada no vuelve a la mano para guardarse)
      return;
    }
    this.pending = null; this.holsterT = 0;
    return this.doEquip(item, rebuild);
  }
  /** Número de la última carga de modelo: solo la más reciente puede poner su modelo en la mano. */
  private equipSeq = 0; /** Cuándo se guardó cada arma (s). */ private stowed = new Map<number, number>();
  private async doEquip(item: Item | null, rebuild: boolean) {
    const seq = ++this.equipSeq;
    // Sacar los puños (se cambia de un arma a la guardia): el guante sube con su propio sonido
    if (!item && this.item) { const l = soundManifest?.efectos.punos_preparar; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.45, 0.95 + Math.random() * 0.1); }
    this.digiEnd(true); // (E14: el arma que se monte a continuación debe verse)
    const ya = performance.now() / 1000; if (this.item && this.item !== item) this.stowed.set(this.item.uid, ya);
    this.item = item; this.reloadT = 0; this.burstLeft = 0; this.inspectT = 0; this.cockT = 0;
    this.strikeT = 0; this.fistCombo.reset(); this.punchT = 0; this.punchDone = false; // el combo no sobrevive a un cambio de arma
    this.reloadAmmo = 0; this.breakEjected = false; this.shellTrack = null; this.anim.reloadOverride = null;
    this.oneHand = !!item && /\bRhino\b/i.test(item.spec.name ?? ""); // (nota t≈1140: el Rhino se sostiene con una sola mano)
    this.fx = item ? new EffectRunner<Dummy, THREE.Vector3>(item.spec) : null;
    if (item && this.fx) { const now = performance.now() / 1000; this.fx.equip([...this.lastDealt].some(([uid, t]) => uid !== item.uid && now - t < 4), this.primaryHand?.() ?? false); }
    if (item && !rebuild && this.fx?.holsterLoads(ya - (this.stowed.get(item.uid) ?? ya)) && item.ammo < item.spec.stats.cargador) { item.ammo = item.spec.stats.cargador; this.sfx("cycle"); } // (funda cargadora)
    this.equipDur = (item && this.fx?.equipFast() ? 0.22 : item ? drawTime(tipoManejo(item.spec), item.spec.stats.manejo) : 0.4) * (this.fx?.equipMult() ?? 1);
    this.equipT = this.equipDur;
    if (item) this.drawSound(claseDe(item.spec), seq);
    // Vaciar la mano del todo (no solo el modelo conocido): si dos cargas se cruzaban, quedaban dos armas apiladas
    for (const c of [...this.holder.children]) if (c !== this.flash && c !== this.flashLight && c !== this.anchor) this.holder.remove(c);
    this.model = null; this.mag = null; this.moving = {};
    for (const c of [...this.anchor.children]) this.anchor.remove(c);
    this.vmLocal = []; this.vmPts = []; this.vmScaled = []; this.vmScale = 1; this.rearIron = null;
    if (!item) return;
    this.anim.setClass(item.spec.type, item.spec.hold?.stance);
    // Tipo de mira y aumentos (solo dependen del arma: se fijan ya, antes de cargar el modelo)
    const opt = accessory(item.spec.optic);
    const libZ = item.spec.optic ? this.asm.kitZoom(item.spec.optic) : undefined;
    // Pantalla de visor (con desenfoque alrededor) solo en miras de francotirador; ACOG, prismas y térmica se apuntan a
    // través del modelo con su aumento
    const sniperScope = !!item.spec.optic && (/^k-att-scope-|ltermica$/.test(item.spec.optic) || opt?.id === "acc:scope6");
    if (isIron(item.spec.optic)) { this.sight = "irons"; this.zoom = opt?.zoom ?? 1.1; }
    else if (libZ !== undefined) { this.sight = sniperScope ? "scope" : libZ <= 1.2 ? "dot" : "holo"; this.zoom = libZ <= 1.2 ? 1.3 : libZ; }
    else if (opt) { this.sight = sniperScope ? "scope" : opt.id === "acc:reddot" || opt.id === "acc:reflex" ? "dot" : "holo"; this.zoom = opt.zoom ?? 1; }
    else if (item.spec.optic) { this.sight = "scope"; this.zoom = 3; }                 // mira de modelo (cosmo)
    else { this.sight = "iron"; this.zoom = 1; } // (francotirador: visor solo si el modelo lo trae, ver abajo)
    const m = await this.modelFor(item, rebuild);
    // Una carga anterior puede terminar tarde. Descartarla antes de aplicar cualquier dato del modelo.
    if (this.item !== item || seq !== this.equipSeq) return;
    // Sin mira montada: la de serie del modelo (alza → miras de hierro; punto rojo, holográfica, prisma, visor)
    if (!item.spec.optic && m.ownSight) {
      const k = m.ownSight.kind, z = m.ownSight.zoom;
      if (k === "alza") { this.sight = "irons"; this.zoom = 1.1; }
      else if (/^visor/.test(k)) { this.sight = "scope"; this.zoom = Math.max(2, z); }
      else { this.sight = k === "punto_rojo" ? "dot" : "holo"; this.zoom = k === "punto_rojo" || k === "holografica" ? 1.3 : Math.max(1.3, z); }
    }
    // (miras de hierro de serie montadas por el ensamblador: se apunta a través de ellas)
    // (también pistolas, revólveres y armas sin alza: el ensamblador les da una línea de mira por el lomo)
    if (!item.spec.optic && this.sight === "iron" && m.sightX !== undefined) { this.sight = "irons"; this.zoom = 1.1; }
    m.group.traverse((o) => { if (o.userData.ironRear === "mirilla") this.rearIron = o; });
    m.group.traverse((o) => {
      const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
      mesh.castShadow = false; if (mesh.userData.pantalla) return; // (una pantallita ya montada: con el reflejo del entorno del metal se quedaba negra al volver a sacar el arma)
      mesh.renderOrder = 10;
      for (const mat of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]) if (this.env && "envMap" in mat) { mat.envMap = this.env; mat.needsUpdate = true; }
    });
    m.group.rotation.y = Math.PI / 2; // +X (boca) hacia -Z de la cámara
    m.group.updateMatrix();
    // Pivote del encogido de silueta: la empuñadura (la mano no se mueve al reducir el arma)
    // Tarea 13: armas sin pieza de empuñadura (culata recta, como muchas escopetas): el punto de agarre del ensamblador
    // quedaba bajo el arma, en el aire, y la mano derecha flotaba; se sube a la cara inferior real del arma en esa
    // columna (la garganta de la culata), un poco por dentro.
    if (!m.parts.some((p) => p.role === "grip") && !m.group.userData.gripFixed) {
      m.group.updateMatrixWorld(true);
      const inv = m.group.matrixWorld.clone().invert(), v = new THREE.Vector3(); let low = Infinity;
      for (const p of m.parts) { if (["magazine", "scope", "accessory", "device", "muzzle"].includes(p.role)) continue; p.object.traverse((o) => { const me = o as THREE.Mesh; if (!me.isMesh) return; const pos = me.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(me.matrixWorld).applyMatrix4(inv); if (Math.abs(v.x - m.handles.grip.x) < 0.025) low = Math.min(low, v.y); } }); }
      if (Number.isFinite(low) && low > m.handles.grip.y + 0.01) m.handles.grip.y = low + 0.012;
      m.group.userData.gripFixed = true;
    }
    this.gripOffset.set(m.handles.grip.x, m.handles.grip.y, m.handles.grip.z).applyMatrix4(m.group.matrix);
    this.muzzleOffset.set(m.muzzle.x, m.muzzle.y, m.muzzle.z).applyMatrix4(m.group.matrix);
    this.sightOffset.set(m.sightX ?? m.opticX ?? m.handles.grip.x, m.sightY ?? m.handles.grip.y, m.sightZ ?? 0).applyMatrix4(m.group.matrix);
    this.sightY = m.sightY ?? new THREE.Box3().setFromObject(m.group).max.y;
    // Retícula dentro del cristal (reticlemesh.ts): hueco medido una vez por arma con rayos paralelos al cañón
    this.reticula.quita(); this.visor.quita(); this.ojoV = 0;
    if (this.sight === "dot" || this.sight === "holo") {
      m.group.updateWorldMatrix(true, true); const op = m.parts.filter((p) => p.role === "scope" && p.object.visible).map((p) => p.object), h = mideHueco(m.group, op.length ? op : m.parts.map((p) => p.object), this.sightY, m.sightZ ?? 0);
      this.reticula.monta(m.group, m.opticX ?? m.sightX ?? m.handles.grip.x, this.sightY, m.sightZ ?? 0, h); this.hueco = h;
    }
    // Visor integrado en el modelo (sin óptica añadida): solo si de verdad hay una pieza de mira con aumentos
    // (solo francotiradores: en otras armas esa pieza suele ser un asa con alza, que apunta como mira de hierro)
    if (!item.spec.optic && item.spec.type === "sniper" && m.parts.some((p) => p.role === "scope" && p.from.id !== "rail" && p.from.id !== "riser" && p.from.pack !== "kit39") && m.zoom > 1.5) {
      this.sight = "scope"; this.zoom = 4.5;
    }
    if (this.sight === "scope") { // el aumento va dentro del ocular (visor.ts): cara trasera de la óptica, su radio y el ojo a la distancia justa
      m.group.updateWorldMatrix(true, true); const op = m.parts.filter((p) => p.role === "scope" && p.object.visible && !["rail", "riser"].includes(p.from.id)).map((p) => p.object), ps = op.length ? op : m.parts.map((p) => p.object);
      let x = m.opticX ?? m.sightX; if (x === undefined) { const b = new THREE.Box3(); for (const o of ps) b.expandByObject(o); x = b.min.applyMatrix4(m.group.matrixWorld.clone().invert()).x; }
      const r = radioOcular(m.group, ps, x, this.sightY, m.sightZ ?? 0); this.visor.monta(m.group, x, this.sightY, m.sightZ ?? 0, r); this.ojoV = ojoVisor(r * 0.9);
    }
    this.mag = m.parts.find((p) => p.role === "magazine") ?? null;
    { const k = item.spec.tweaks?.long?.feed.kind; this.magArriba = !!this.mag && (k === "topbox" || k === "pan"); if (this.magArriba && k === "pan") m.handles.magwell.z = -item.spec.tweaks!.long!.feed.len * 0.72; } // (el plato se coge por el canto izquierdo, no por debajo)
    // Revólver de acción simple: el martillo se separa del cajón para poder amartillarlo
    { const c = item.spec.type === "revolver" ? m.parts.find((p) => p.role === "receiver") : null; this.martillo = c ? separarMartillo(c.object, c.from.id) : null; }
    this.moving = {}; this.pumpMax = Infinity;
    for (const role of ["slide", "pump", "charging"] as MovingPart[]) {
      // Algunas marcas del cajón se etiquetan como charging. No desplazarlas al disparar.
      const part = m.parts.find(p => p.role === role && (role !== "charging" || p.from.pack !== "proc"));
      if (part) this.moving[role] = part;
    }
    // Pistolas: la corredera entera se mueve al disparar y al montar (con su alza y su punto), sobre un cañón que se queda
    this.corredera = []; this.correderaMax = Infinity;
    if (item.spec.type === "pistol" && item.spec.fireMode !== "bolt") {
      const r = correderaDe(m, !item.spec.optic); if (this.moving.slide) r.objetos.push(this.moving.slide.object);
      this.corredera = r.objetos.map((o) => ({ o, x: (o.userData.x0 ??= o.position.x) as number })); this.correderaMax = r.viaje;
      if (r.objetos.length && !this.moving.slide && !m.group.getObjectByName("canon_fijo")) canonFijo(m, m.muzzle.x - 0.09, Math.min(m.muzzle.x, new THREE.Box3().setFromObject(r.objetos[0]).applyMatrix4(m.group.matrixWorld.clone().invert()).max.x) - 0.004, m.muzzle.y);
    }
    // Escopetas de corredera importadas: la bomba viene dentro del guardamanos; se separa para que viaje con la mano
    if (!this.moving.pump && item.spec.fireMode === "pump") {
      const f = m.parts.find((p) => p.role === "front" && p.from.bomba), b = f?.from.bomba, piv = f && b ? separarPieza(f.object, { ...b, eje: [0, 0] }, "mov_bomba") : null;
      if (f && b && piv) {
        this.moving.pump = { ...f, object: piv, role: "pump", base: piv.position.clone() };
        const rec = m.parts.find((p) => p.role === "receiver")?.from.partBounds?.receiver?.max[0] ?? b.lo[0] - 0.05; // (la que nace pegada al cajón no se mete entera en él)
        this.pumpMax = THREE.MathUtils.clamp(b.lo[0] - rec + 0.015, 0.045, 0.09);
        const s = m.handles.supportSegment; // (la mano sujeta la bomba, no el tubo de detrás)
        if (s) { const g = m.group.matrixWorld.clone().invert(), c = new THREE.Box3().setFromObject(piv).applyMatrix4(g), a = Math.max(s.start[0], c.min.x + 0.035), z = Math.min(s.end[0], c.max.x - 0.035); if (z > a) { s.start[0] = a; s.end[0] = z; if (m.handles.support) m.handles.support.x = THREE.MathUtils.clamp(m.handles.support.x, a, z); } }
      }
    }
    // 93: estado del lanzador bajo el cañón al cambiar de arma (y sus pivotes para animar la recarga)
    this.ubglOn = false; this.ubglReload = null; this.ubglRegenT = 0; this.ubglPivots = []; this.ubglAnchors = null;
    for (const p of this.ubglShots) this.scene.remove(p.mesh);
    this.ubglShots = [];
    for (const n of ["mov_tubo", "mov_corredera", "mov_nucleo"]) {
      const o = m.group.getObjectByName(n);
      if (o) this.ubglPivots.push({ o, rot: o.rotation.clone(), pos: o.position.clone() });
    }
    // Escopeta de dos cañones: los cañones (y su guardamanos, banda y boca) giran sobre la bisagra del cajón
    this.breakParts = [];
    if (item.spec.archetype === "double" && !m.parts.some((p) => p.role === "magazine")) {
      const rp = m.parts.find((p) => p.role === "receiver" || p.role === "body");
      const fixed = ["receiver", "body", "stock", "grip", "trigger", "magazine", "charging", "pump"];
      if (rp) {
        const rb = new THREE.Box3().setFromObject(rp.object), inv = m.group.matrixWorld.clone().invert(); rb.applyMatrix4(inv);
        this.hinge.set(rb.max.x - 0.005, rb.min.y + (rb.max.y - rb.min.y) * 0.25, 0);
        const centre = new THREE.Vector3();
          // Lo que cuelga de una pieza delantera pero queda detras de la bisagra (alza) se queda en el cajon: si no, al bascular sube flotando
          for (const p of m.parts) if (!fixed.includes(p.role)) for (const c of [...p.object.children]) if (new THREE.Box3().setFromObject(c).applyMatrix4(inv).getCenter(centre).x < this.hinge.x) m.group.attach(c);
          this.breakParts = m.parts.filter((p) => ["barrel", "front", "top", "muzzle"].includes(p.role) || (!fixed.includes(p.role) && new THREE.Box3().setFromObject(p.object).applyMatrix4(inv).getCenter(centre).x > this.hinge.x)).map((p) => ({ p, rz: p.object.rotation.z }));
      }
    }
    // (auditoría 4c, 04/12) Mallas a dos caras: al apuntar con miras de hierro el plano cercano sube a 12 cm (`vmNear`) y
    // corta el cajón que pasa bajo el ojo; a una cara el corte se veía hueco (bullpup: ni cajón, solo las manos y el suelo).
    m.group.traverse((o) => {
      const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
      for (const mt of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (mt && mt.side !== THREE.DoubleSide) { mt.side = THREE.DoubleSide; mt.needsUpdate = true; }
    });
    // Shaders del arma compilados en segundo plano mientras se saca (sin tirón al aparecer)
    if (this.prewarm) { await this.prewarm(m.group).catch(() => undefined); if (this.item !== item || seq !== this.equipSeq) return; }
    this.model = m; this.gripGeo = null; this.gripFits.clear(); this.gripTris = null; this.clearWait = 0; this.clearJob = null; this.gripWait.clear(); this.geoDyn.clear(); this.fit = null; this.fitTune = 0; this.fitAimed = false; this.fitAtypical = false; this.hipSol = null;
    this.hojas = gatillos(m);
    const corto = ["pistol", "smg"].includes(item.spec.type);
    this.puerto = corto || ["rifle", "bullpup", "sniper", "lmg"].includes(item.spec.type) ? ventana(m, corto) : null;
    this.buildDeviceFx(m);
    this.buildInfoModule(m);
    // Armas largas sin pieza móvil: palanca de montar propia (retrocede con cada tiro y es la que agarra la mano al montar)
    this.palanca = null; this.cerrojo = null; this.tambor = null;
    if (item.spec.type === "revolver" && this.mag) this.tambor = ejeTambor(this.mag.object);
    this.tamborDentro = item.spec.type === "revolver" && !this.mag ? tamborCajon(m) : null;
    this.martilloDA = item.spec.type === "revolver" && !this.martillo ? martilloDoble(m) : null;
    if (item.spec.fireMode === "bolt" && !this.moving.charging) this.cerrojo = cerrojoDe(m, chargePoint(item.spec.parts[0].from, m.handles.charge.clone().sub(m.parts.find((p) => p.role === "receiver")?.object.position ?? new THREE.Vector3()), "right"));
    if (!["pistol", "revolver"].includes(item.spec.type) && item.spec.fireMode !== "bolt" && !this.moving.pump && !this.moving.charging && !(item.spec.archetype === "double" && !m.parts.some((p) => p.role === "magazine"))) {
      const q = palancaDe(m, m.handles.charge.x); if (q) { this.palanca = { o: q.objeto, x: (q.objeto.userData.x0 ??= q.objeto.position.x) as number }; m.handles.charge.copy(q.mano); }
    }
    if (soundManifest) void loadSamples([...filesOfType(soundManifest, claseDe(item.spec)), ...(soundManifest.efectos.casquillo ?? [])]);
    // (4d, 04/12) La otra arma equipada se monta ya en segundo plano: el primer cambio no espera al montaje
    this.warmSpare();
    // Rendimiento: dentro de cada pieza (que se anima entera) se fusionan sus mallas por material
    if (!m.group.userData.merged) {
      for (const p of m.parts) mergeStatic(p.object);
      if (!this.breakParts.length && !this.corredera.length && !this.ubglPivots.length &&
          ["smg", "rifle", "bullpup", "sniper", "lmg", "shotgun"].includes(item.spec.type)) {
        const fijas = m.parts.filter(p => ["body", "receiver", "front", "barrel", "muzzle", "grip", "stock", "magazine"].includes(p.role));
        agrupaFijas(m.group, fijas.map(p => p.object), this.asm.asyncAO ? m.ao : undefined);
      }
      m.group.userData.merged = true;
    }
    for (const c of [...this.holder.children]) if (c !== this.flash && c !== this.flashLight && c !== this.anchor) this.holder.remove(c);
    this.anchor.add(m.group);
    this.digiArm(); // (E14: la Throwaway lleva su plano de recorte desde el equipo)
    this.cacheVmPoints(m);
    this.flash.position.copy(this.muzzleOffset);
    this.flashLight.position.copy(this.flash.position);
  }

  /** Sonido de impacto según dónde y en qué: golpe seco en el cuerpo, chasquido agudo en la cabeza, tañido metálico en blindaje, crujido al matar. */
  private hitSound(kind: "body" | "head" | "metal" | "kill") {
    try {
      this.audio ??= audio();
      const a = this.audio, E = soundManifest?.efectos, graba = (k: string, vol: number, rate: number) => { const l = E?.[k]; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), vol, rate * (0.94 + Math.random() * 0.12)); };
      // (grabaciones de bala contra carne y metal; encima, un golpe corto y seco que confirma el acierto sin sonar a pitido)
      if (kind === "body") { graba("bala_carne", 0.2, 0.95); materia(a, out(), "cuerpo", 0.26); }
      else if (kind === "head") { graba("bala_carne", 0.2, 1.25); materia(a, out(), "casco", 0.34); }
      else if (kind === "metal") { graba("bala_metal", 0.2, 0.9); materia(a, out(), "chapa", 0.22); }
      else { graba("bala_carne", 0.24, 0.7); materia(a, out(), "baja", 0.42); }
    } catch { /* sin audio */ }
  }
  private sfx(kind: "shot" | "reload" | "hit" | "crit" | "kill" | "empty" | "cycle" | "boom" | "sig", type?: WeaponType, quiet = false) {
    try {
      this.audio ??= audio();
      const a = this.audio, t = a.currentTime;
      // (el nodo de ganancia se crea solo en la rama que lo usa: en las rutas con muestra no quedaba nodo suelto colgando de la salida)
      if (kind === "shot" && type) { if (!this.sampleShot(type, quiet)) this.layeredShot(a, type, quiet); return; }
      if (kind === "empty" && soundManifest && type) { const f = soundManifest.tipos[type === "bullpup" ? "rifle" : type]?.seco?.[0]; if (f && playSample(sample(f), 0.5)) return; }
      if (kind === "boom" && soundManifest) { const l = soundManifest.efectos.explosion ?? [], f = l[Math.floor(Math.random() * l.length)]; if (playSample(sample(f), 0.44)) return; }
      if (kind === "shot" || kind === "boom") {
        const g = a.createGain(); g.connect(out());
        const len = kind === "boom" ? 0.6 : type === "sniper" || type === "shotgun" || type === "revolver" ? 0.38 : 0.16;
        const buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, kind === "boom" ? 1.5 : type === "sniper" ? 2 : 3.5);
        const src = a.createBufferSource(); src.buffer = buf;
        const f = a.createBiquadFilter(); f.type = "lowpass";
        f.frequency.value = kind === "boom" ? 500 : quiet ? 900 : ({ pistol: 2600, revolver: 1700, smg: 3000, sniper: 1400, shotgun: 1300, lmg: 2100, launcher: 600, flamethrower: 500 } as Record<string, number>)[type ?? "rifle"] ?? 2400;
        src.connect(f); f.connect(g); g.gain.value = kind === "boom" ? 0.4 : quiet ? 0.1 : 0.3; src.start(t);
        src.onended = () => g.disconnect(); // (fxsound.ts: la ganancia del golpe se suelta al acabar el ruido)
      } else {
        materia(a, out(), ({ reload: "carga", hit: "cuerpo", crit: "casco", kill: "baja", empty: "vacio", cycle: "cierre", sig: "nucleo" } as const)[kind], 0.3);
      }
    } catch { /* sin audio */ }
  }

  /** Ruido blanco con envolvente, filtrado. */
  /** Barrido de aire de un puño o una patada que no da en nada: ruido grave filtrado, sin el silbido metálico. */
  /** Tarea 7: efectos del pack sin repetir la misma muestra seguida y con un poco de variación de tono. */
  private fxPick = new NoRepeat();
  /** (4d, 04/12) Tela y metal al sacar el arma y al subir/bajar la mira: muestras del pack que no se usaban. Las cortas
   *  usan las de pistola; las de hombro (francotirador, ametralladora, lanzador) la de hombro. Volúmenes bajos: es
   *  información, no un efecto. Se cargan la primera vez y, si aún no están, suenan en cuanto llegan (o se omiten). */
  private static readonly SHORT = new Set<WeaponType>(["pistol", "revolver"]);
  private static readonly SHOULDER = new Set<WeaponType>(["sniper", "lmg", "launcher"]);
  private drawSound(type: WeaponType, seq: number) {
    const l = soundManifest?.efectos.sacar_arma; if (!l?.length) return;
    const f = l[Gun.SHOULDER.has(type) ? Math.min(1, l.length - 1) : 0], short = Gun.SHORT.has(type), t0 = performance.now();
    const play = () => playSample(sample(f), short ? 0.22 : 0.32, (short ? 1.25 : 1) * pitchVar());
    if (sample(f)) play(); else void loadSamples([f]).then(() => { if (seq === this.equipSeq && performance.now() - t0 < 150) play(); });
  }
  private aimWant = false;
  private aimSound(up: boolean, type: WeaponType) {
    const l = soundManifest?.efectos.apuntar; if (!l?.length) return;
    const f = l[Gun.SHORT.has(type) ? Math.min(1, l.length - 1) : 0];
    if (!sample(f)) { void loadSamples([f, ...(soundManifest?.efectos.zoom_mira ?? [])]); return; }
    playSample(sample(f), up ? 0.26 : 0.14, (up ? 1 : 1.12) * pitchVar());
    if (up && this.sight === "scope") { const z = soundManifest?.efectos.zoom_mira; if (z?.length) playSample(sample(z[0]), 0.18, pitchVar(), audio().currentTime + 0.06); }
  }
  private playFx(key: string, gain: number, rate = 1, when = 0) {
    const f = this.fxPick.pick(key, soundManifest?.efectos[key]);
    return f ? playSample(sample(f), gain, rate * pitchVar(), when) : null;
  }
  /** Impacto de bala en el escenario según su material (etiqueta `userData.surface` o rasgos del material). */
  private impactSound(hit: THREE.Intersection) {
    const m = (Array.isArray((hit.object as THREE.Mesh).material) ? ((hit.object as THREE.Mesh).material as THREE.Material[])[0] : (hit.object as THREE.Mesh).material) as THREE.MeshStandardMaterial | undefined;
    const surf = surfaceOf({ tag: hit.object.userData.surface, metalness: m?.metalness, roughness: m?.roughness, transparent: m?.transparent, opacity: m?.opacity, color: m?.color?.getHex() });
    // (a distancia suena menos; a partir de ~25 m apenas se oye)
    const far = Math.max(0, 1 - hit.distance / 28);
    if (far > 0.05) this.playFx(impactKey(surf), 0.32 * far);
  }
  private airWhoosh(k: number) {
    try { const a = audio(), t0 = a.currentTime; this.noise(a, 0.16 + 0.06 * k, 2.2, "bandpass", 380 + Math.random() * 120, 0.16 * k, t0, 0.9 + Math.random() * 0.1); this.noise(a, 0.1, 3, "lowpass", 250, 0.1 * k, t0 + 0.02); } catch { /* sin audio */ }
  }
  /** Capa procedural del impacto de puño: distinta por golpe (graves y chasquido) y más fuerte en el remate. */
  private punchThump(step: number) {
    try {
      const a = audio(), t0 = a.currentTime, heavy = step === 3;
      this.noise(a, heavy ? 0.18 : 0.1, heavy ? 2.6 : 3.4, "lowpass", heavy ? 105 : step === 2 ? 150 : 180, heavy ? 0.24 : 0.12, t0);
      this.noise(a, 0.04, 4.5, "bandpass", heavy ? 620 : step === 2 ? 900 : 780, heavy ? 0.1 : 0.05, t0, 1);
    } catch { /* sin audio */ }
  }
  private noise(a: AudioContext, len: number, decay: number, filter: BiquadFilterType, freq: number, gain: number, when: number, rate = 1, dest: AudioNode = out()) {
    const buf = a.createBuffer(1, Math.max(1, Math.floor(a.sampleRate * len)), a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, decay);
    const src = a.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
    const f = a.createBiquadFilter(); f.type = filter; f.frequency.value = freq;
    const g = a.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(dest); src.start(when);
  }
  /**
   * Disparo por capas: ataque (chasquido), cuerpo (explosión filtrada por tipo), cola (eco, más larga bajo la
   * marquesina) y mecánica (cerrojo). Tono con variación aleatoria; el supresor apaga ataque y cuerpo.
   */
  /**
   * Disparo con muestras del pack: una al azar del tipo (silenciada si hay silenciador), más la capa grave a ~0,5, con
   * tono ±4 % y volumen ±10 %. En cadencia alta corta la cola del anterior. false si no hay muestras (→ síntesis).
   */
  private sampleShot(type: WeaponType, quiet: boolean): boolean {
    const m = soundManifest; if (!m) return false;
    const p = pickShot(m, type, quiet, Math.random, this.spec?.seed); if (!p) return false;
    // Revólver: siempre el disparo del Python (el del Judge sonaba a escopeta; el usuario pondrá otro más adelante)
    if (type === "revolver") { const py = m.tipos.revolver?.disparo.find((f) => /python/.test(f)); if (py) p.main = py; }
    // (si la suya aún no se ha cargado, otra ya cargada del mismo grupo: nunca la síntesis, que sonaba sin silenciador)
    let buf = sample(p.main);
    if (!buf) { const k = type === "bullpup" ? "rifle" : type, t = m.tipos[k], list = (p.quiet ? t?.silenciado : t?.disparo) ?? []; for (const f of list) { const b = sample(f); if (b) { buf = b; break; } } }
    if (!buf) return false;
    const a = audio(), now = a.currentTime;
    if (this.lastShot && now - this.lastShotT < 0.25) fadeOut(this.lastShot, 0.025);
    const rate = 0.96 + Math.random() * 0.08, vol = p.gain * (0.9 + Math.random() * 0.2) * (p.quiet ? 0.8 : 1);
    this.lastShot = playSample(buf, vol, rate); this.lastShotT = now;
    if (p.grave) playSample(sample(p.grave), vol * 0.5, rate);
    return true;
  }

  private layeredShot(a: AudioContext, type: WeaponType, quiet: boolean) {
    const t = a.currentTime, pitch = 0.94 + Math.random() * 0.12;
    const body: Record<string, [number, number, number]> = { pistol: [2400, 0.14, 0.32], revolver: [1500, 0.3, 0.42], smg: [2800, 0.12, 0.28], rifle: [2000, 0.18, 0.34], bullpup: [2100, 0.17, 0.33], shotgun: [1100, 0.34, 0.5], sniper: [1200, 0.42, 0.5], lmg: [1800, 0.2, 0.36] };
    const [freq, len, gain] = body[type] ?? body.rifle;
    const z = this.camera.position.z, indoor = z > 1.4 && z < 12.8;
    if (!quiet) this.noise(a, 0.02, 1, "highpass", 3500, gain * 0.6, t, pitch);              // ataque
    this.noise(a, len, 3, "lowpass", quiet ? 700 : freq, quiet ? gain * 0.3 : gain, t, pitch);  // cuerpo
    // cola: eco con retardo; bajo techo, más corta y más presente
    const delay = a.createDelay(); delay.delayTime.value = indoor ? 0.06 : 0.14;
    const fb = a.createGain(); fb.gain.value = indoor ? 0.35 : 0.25; delay.connect(fb); fb.connect(delay);
    const out = a.createGain(); out.gain.value = quiet ? 0.25 : 0.5; delay.connect(out); out.connect(masterOut());
    this.noise(a, len * (indoor ? 1.6 : 2.4), 2, "lowpass", indoor ? 900 : 600, gain * 0.35, t + 0.01, pitch, delay);
    setTimeout(() => { delay.disconnect(); fb.disconnect(); }, 2000);
    this.noise(a, 0.03, 2, "bandpass", 3200, 0.06, t + 0.035, pitch * 1.3);                // mecánica
  }

  /** ¿La escopeta equipada lleva cargador (cuelga bajo el cajón) en vez de tubo bajo el cañón? */
  /** Basculante de dos cañones de verdad: arquetipo «double» y sin cargador (19-12: guardados de antes podían traer
   *  «double» en escopetas con cargador o tambor, y recargaban abriendo unos cañones que no tienen). */
  private get breakAction(): boolean { return this.spec?.archetype === "double" && !this.model?.parts.some((p) => p.role === "magazine"); }
  private boxMagShotgun(): boolean {
    const mg = this.model?.parts.find((p) => p.role === "magazine"); if (!mg) return false;
    // (caja en ejes del arma: +X = boca; el arma en mano va girada)
    const g = this.model!.group; g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), b = new THREE.Box3(), v = new THREE.Vector3();
    mg.object.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i += 4) b.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv)); });
    const sz = b.getSize(new THREE.Vector3());
    return sz.y > sz.x * 0.8;
  }

  /** Cancela la recarga en curso sin acreditar munición (basculante al disparar o al cambiar de arma). */
  private cancelReload() {
    this.digiEnd(true); // (E14: una recarga digistruct cancelada deja el arma en la mano)
    this.reloadT = 0; this.reloadSnd = null; this.reloadDone = 0; this.reloadAmmo = 0;
    this.shellTrack = null; this.anim.reloadOverride = null; this.reloadPhase = null;
    this.breakEjected = false; this.breakEjectN = 0; this.breakAng = 0;
  }

  /** Munición ya dentro del arma en la recarga en curso: el cargador entero, algún cartucho suelto o nada. */
  get loaded(): "mag" | "some" | "" {
    if (this.reloadT <= 0 || this.digi) return "";
    const p = 1 - this.reloadT / this.reloadDur, ph = this.reloadPhases(), at = seatedAt(ph, this.keyState()?.track.mag);
    return at !== null ? (p >= at ? "mag" : "") : roundsIn(ph, p) > 0 ? "some" : "";
  }
  private reloadPhases() { return this.anim.reloadOverride?.phases ?? this.anim.p.reload.phases; }
  /** Fin de la recarga: munición y efectos. */
  private completeReload() {
    const it = this.item, s = this.spec; this.reloadT = 0; if (!it || !s) return;
    it.ammo = this.reloadAmmo > 0 ? breakReloadAmmo(s.stats.cargador, it.ammo, this.reloadAmmo) : s.stats.cargador; this.reloadAmmo = 0; if (!this.reloadSnd && !this.digi) this.sfx("cycle");
    for (const a of this.fx?.reloadEnd() ?? []) {
      // Eco de recarga: bala extra por encima del cargador; el resto de acciones, por runFx
      if (a.type === "ammo") it.ammo = Math.max(it.ammo, Math.min(this.magCap + a.n, it.ammo + a.n));
      else this.runFx([a], 0);
    }
    this.digiEnd(true); // (E14: el arma nueva queda construida)
  }
  /** Se queda con lo que ya está dentro al cortar una recarga. Devuelve si había algo. */
  private bankReload(): boolean {
    const l = this.loaded; if (!l || !this.item) return false;
    if (l === "mag") this.completeReload(); else this.item.ammo = Math.min(this.magCap, this.item.ammo + roundsIn(this.reloadPhases(), 1 - this.reloadT / this.reloadDur));
    return true;
  }
  /** Corta la recarga con la munición ya dentro (correr): se salta solo el final del gesto. */
  finishReload() { if (this.bankReload()) this.cancelReload(); }

  startReload() {
    // (pulsada un instante antes de poder —sacando el arma, golpeando o lanzando—: se hace en cuanto se pueda)
    if (this.equipT > 0 || this.pending || this.strikeT > 0) { this.reloadBuf = BUFFER; return; }
    // 93: con el lanzador activo, la recarga es la suya (mano de apoyo al lanzador, sin tocar el cargador del arma)
    if (this.ubglOn) { this.startUbglReload(); return; }
    const s = this.spec; if (!s || !this.item || this.reloadT > 0 || this.item.ammo >= this.magCap || this.equipT > 0) return;
    // (tarea 13: tiempos por clase en gunfeel.ts; la de vacío dura algo más: hay que soltar la corredera o el cerrojo)
    let time = reloadTime(tipoManejo(s), s.stats.manejo, this.item.ammo === 0);
    this.hooks.onReloadStart?.(this.item.ammo === 0);
    const missing = Math.max(1, this.magCap - this.item.ammo);
    // Escopetas: con cargador (cuelga bajo el cajón), cambio de cargador; con tubo, cartucho a cartucho los que falten
    // (antes siempre 4) y solo se bombea si estaba vacía
    this.anim.reloadOverride = null; this.reloadAmmo = 0;
    if (s.type === "shotgun" && this.model && this.breakAction) {
      // Basculante: abrir (los cañones caen sobre la bisagra), expulsar las vainas, meter uno o dos cartuchos y cerrar
      const plan = breakReloadPlan(s.stats.cargador, this.item.ammo, s.stats.manejo, this.reloadT > 0 || this.equipT > 0);
      if (!plan) return;
      this.anim.reloadOverride = { style: "break", phases: plan.phases, tilt: [-0.12, 0.18, -0.3], drop: [0.02, 0.02, 0] };
      time = plan.duration; this.breakEjected = false; this.breakEjectN = plan.ejected; this.reloadAmmo = plan.rounds;
    } else if (s.type === "revolver" && this.actionOf?.(s) === "revolver_simple") {
      // Acción simple: se abre la portilla y se carga bala a bala, girando el tambor una recámara cada vez
      const ph: [string, number][] = [["tilt", 0.5], ["gate", 0.35], ...Array.from({ length: missing }, () => ["round", 1] as [string, number]), ["close", 0.35], ["settle", 0.45]];
      const tot = ph.reduce((a, x) => a + x[1], 0);
      this.anim.reloadOverride = { style: "gate", phases: ph.map(([id, w]) => [id, w / tot] as [string, number]), tilt: [-0.08, 0.35, 0.35], drop: [0.03, 0.04, 0] };
      time = (0.75 + 0.38 * missing) * (1.35 - s.stats.manejo / 200);
    } else if (s.type === "shotgun" && this.model) {
      if (this.boxMagShotgun()) {
        this.anim.reloadOverride = { style: "mag", phases: [["tilt", 0.14], ["grab", 0.12], ["out", 0.14], ["pouch", 0.16], ["in", 0.2], ["rack", 0.14], ["settle", 0.1]], mag: [-0.01, -0.2, 0], rackPart: "pump" };
      } else {
        const n = Math.max(1, this.magCap - this.item.ammo), empty = this.item.ammo === 0;
        const ph: [string, number][] = [["tilt", 0.5], ...Array.from({ length: n }, () => ["shell", 1] as [string, number]), ...(empty ? [["rack", 0.7] as [string, number]] : []), ["settle", empty ? 0.4 : 0.8]]; // (4d: sin bombeo, la vuelta desde el arma rolada —55°— era de golpe; más fase de asentar, mismo tiempo total)
        const tot = ph.reduce((a, x) => a + x[1], 0);
        this.anim.reloadOverride = { style: "shells", phases: ph.map(([id, w]) => [id, w / tot] as [string, number]) };
        time = (0.45 + 0.4 * n + (empty ? 0.35 : 0)) * (1.35 - s.stats.manejo / 200);
      }
    }
    const startFx = this.fx && this.item.ammo >= 0 ? this.fx.reloadStart(this.item.ammo, s.stats.dano) : []; // (arma de usar y tirar)
    // E14: la Throwaway no se recarga: se lanza al final de la preparación (digistruct.ts) y un arma nueva se construye en la mano
    const digiGun = isThrownGun(this.fx?.sig); // (E40: toda la familia, no solo la Throwaway)
    if (digiGun) { this.anim.reloadOverride = null; this.reloadAmmo = 0; this.breakEjected = false; }
    if (!digiGun) this.runFx(startFx, 0);
    time *= (this.fx?.reloadMult(this.item.ammo / this.magCap) ?? 1) * Math.max(0.5, 1 - this.perks.reload); // (armadura: recarga más rápida)
    if (digiGun) {
      // E14: el plan corre en segundos reales y `reloadT` avanza a `reloadSpeed` por segundo: nunca menos que lanzar + mano vacía + construir
      const spd = this.perks.reloadSpeed || 1, plan = digiPlan(time / spd);
      this.digi = { plan, t: 0, st: digiState(plan, 0), thrown: false, throwFx: startFx, scan: null, box: new THREE.Box3() };
      time = plan.total * spd;
    }
    this.cockT = 0; this.reloadT = this.reloadDur = time; this.burstLeft = 0; this.inspectT = 0;
    this.tacReload = this.item.ammo > 0;
    // Variante de recarga fija del arma (por su semilla); cada paso suena en su fracción del tiempo de recarga
    this.asiento.clase(tipoManejo(s)); this.reloadSnd = soundManifest ? pickReload(soundManifest, claseDe(s) === "shotgun" ? s.type : claseDe(s), s.seed) : null; this.reloadDone = 0;
    // Revólver: cada paso del pack suena en su fase de la animación del tambor (abrir, vaciar, cargar, cerrar); con las
    // fracciones fijas del pack se oía el tambor cerrarse mientras la mano aún cargaba
    if (s.type === "revolver" && this.reloadSnd) {
      // (portilla de acción simple: sus fases son tilt/gate/round×N/close/settle; antes se mapeaban contra las del
      //  tambor basculante y el cierre sonaba mientras aún se cargaba la última bala)
      const gate = this.anim.reloadOverride?.style === "gate";
      const phs = this.anim.reloadOverride?.phases ?? this.anim.p.reload.phases;
      const at = (id: string, f: number, nth = 0) => { let acc = 0, seen = 0; for (const [p, w] of phs) { if (p === id) { if (seen === nth) return acc + w * f; seen++; } acc += w; } return null; };
      const rounds = phs.filter(([p]) => p === "round").length;
      const PH: Record<string, [string, number]> = gate
        ? { abrir_tambor: ["gate", 0.2], vaciar: ["gate", 0.9], cargar: ["round", 0.85], girar: ["round", 0.95], cerrar_tambor: ["close", 0.7] }
        : { abrir_tambor: ["open", 0.5], vaciar: ["eject", 0.4], cargar: ["load", 0.75], girar: ["close", 0.1], cerrar_tambor: ["close", 0.7] };
      const loads = this.reloadSnd.pasos.filter((p) => p.evento === "cargar").length; let k = 0;
      this.reloadSnd = { ...this.reloadSnd, pasos: this.reloadSnd.pasos.map((p) => {
        const m = PH[p.evento]; if (!m) return p;
        if (gate && (p.evento === "cargar" || p.evento === "girar")) {
          const idx = p.evento === "girar" ? Math.max(0, rounds - 1)
            : loads > 1 ? Math.min(rounds - 1, Math.floor((k++) * rounds / loads)) : Math.min(rounds - 1, Math.max(0, Math.floor(rounds * 0.6)));
          return { ...p, en: at("round", m[1], idx) ?? p.en };
        }
        const f = p.evento === "cargar" && loads > 1 ? 0.5 + 0.4 * (k++ / (loads - 1)) : m[1];
        return { ...p, en: at(m[0], f) ?? p.en };
      }).sort((a, b) => a.en - b.en) };
    }
    if (s.type === "shotgun" && soundManifest && this.anim.reloadOverride) { // (la de usar y tirar no tiene fases: al recargarla el juego fallaba)
      const vs = soundManifest.tipos.shotgun?.recarga ?? [];
      const box = this.anim.reloadOverride?.style === "mag", v = vs.find((x) => x.id === (box ? "cargador" : "bombeo")) ?? null;
      // (cartucho a cartucho: un paso de carga por cada fase "shell" y el bombeo solo si se bombea)
      if (v && !box) {
        const phs = this.anim.reloadOverride!.phases!, loads = v.pasos.filter((p) => p.evento === "cargar_cartucho"), arm = v.pasos.filter((p) => p.evento === "armar");
        let acc = 0, k = 0; const pasos: RecargaVariante["pasos"] = [];
        for (const [id, w] of phs) { if (id === "shell") pasos.push({ ...loads[k++ % loads.length], en: acc + w * 0.55 }); if (id === "rack") arm.forEach((p, j) => pasos.push({ ...p, en: acc + w * (0.2 + 0.5 * j) })); acc += w; }
        this.reloadSnd = { id: v.id, pasos };
      } else this.reloadSnd = v;
    }
    // Basculante: con la variante de bombeo no había fases "shell" ni "rack" y la recarga quedaba muda; cada cartucho
    // suena al entrar en su recámara y la báscula al abrirse y al cerrarse (bloque 4b)
    if (this.anim.reloadOverride?.style === "break" && soundManifest) {
      const v = soundManifest.tipos.shotgun?.recarga?.find((x) => x.id === "bombeo");
      const load = v?.pasos.find((p) => p.evento === "cargar_cartucho"), arm = v?.pasos.find((p) => p.evento === "armar");
      if (v && load) {
        const pasos: RecargaVariante["pasos"] = []; let acc = 0;
        for (const [id, w] of this.anim.reloadOverride.phases!) {
          if (id === "load") pasos.push({ ...load, en: acc + w * 0.7 });
          if (arm && (id === "open" || id === "close")) pasos.push({ ...arm, en: acc + w * (id === "open" ? 0.3 : 0.75) });
          acc += w;
        }
        this.reloadSnd = { id: "basculante", pasos };
      }
    }
    // Cambio de cargador (pistolas, subfusiles, fusiles, francotiradores, ametralladoras y escopetas con cargador): cada
    // paso del pack suena en su fase de la animación (antes en fracciones fijas: el cargador «entraba» con la mano aún
    // en el bolsillo); en la recarga táctica no se monta el arma, así que tampoco suena el montaje (salvo el cerrojo de
    // un arma de cerrojo).
    const magStyle = !this.anim.reloadOverride || this.anim.reloadOverride.style === "mag";
    if (this.reloadSnd && magStyle && s.type !== "revolver" && (s.type !== "shotgun" || this.anim.reloadOverride?.style === "mag")) {
      const phs = this.anim.reloadOverride?.phases ?? this.anim.p.reload.phases;
      if (phs.some(([id]) => id === "in") && phs.some(([id]) => id === "out")) {
        const PH: Record<string, [string, number[]]> = { cargador_fuera: ["out", [0.55]], cargador_dentro: ["in", [0.85, 0.5]], armar: ["rack", [0.45, 0.2, 0.8]], abrir_tapa: ["grab", [0.4]], cerrar_tapa: ["rack", [0.15]] };
        const at = (id: string, f: number) => { let acc = 0; for (const [p, w] of phs) { if (p === id) return acc + w * f; acc += w; } return null; };
        const bolt = s.fireMode === "bolt", seen: Record<string, number> = {};
        const of = (e: string) => this.reloadSnd!.pasos.filter((p) => p.evento === e).length;
        this.reloadSnd = { ...this.reloadSnd, pasos: this.reloadSnd.pasos.flatMap((p) => {
          const m = PH[p.evento]; if (!m) return [p];
          if (p.evento === "armar" && this.tacReload && !bolt) return [];
          const k = seen[p.evento] = (seen[p.evento] ?? -1) + 1, n = of(p.evento);
          // (dos pasos iguales: el primero a media fase y el último al final; armar×2 del cerrojo: abrir y cerrar)
          const f = n > 1 ? (p.evento === "armar" ? m[1][1 + Math.min(1, k)] : k === n - 1 ? m[1][0] : m[1][1]) : m[1][0];
          const en = at(m[0], f); return [{ ...p, en: en ?? p.en }];
        }).sort((a, b) => a.en - b.en) };
      }
    }
    if (!this.reloadSnd) this.sfx("reload");
  }

  /** Suma el muelle de la recarga girando alrededor de la empuñadura: la muñeca acusa el golpe, no el centro del arma. */
  private pesoRecarga(dt: number) {
    this.asiento.update(dt); if (!this.asiento.vivo) return;
    const x = this.asiento.x, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x[3], x[4], x[5]));
    const piv = this.gripOffset.clone().applyQuaternion(this.holder.quaternion).add(this.holder.position);
    this.sway.position.add(piv.clone().sub(piv.applyQuaternion(q)).applyQuaternion(this.sway.quaternion)).add(new THREE.Vector3(x[0], x[1], x[2]));
    this.sway.quaternion.multiply(q);
  }

  /** Cancela la recarga propia del lanzador sin mover munición y devuelve sus pivotes a reposo. */
  private cancelUbglReload() { this.ubglReload = null; this.poseUbgl(0); }

  /** Recarga del lanzador (93): mano de apoyo al lanzador, pose simple de ida y vuelta. */
  private startUbglReload() {
    const s = this.spec; if (!s || this.ubglReload || this.equipT > 0 || this.reloadT > 0) return;
    const r = ubglReloadStart(s, this.perks.reload);
    if (!r) return;
    this.ubglReload = r;
    this.burstLeft = 0; this.sfx("reload");
  }

  /** ¿El lanzador montado está activo y con algo que disparar? (si no, manda el arma) */
  private ubglActive(): boolean {
    const s = this.spec;
    return this.ubglOn && !!s && !!ubglOf(s) && !ubglEmpty(s);
  }

  /** Pivotes del lanzador: `open` 0..1 abre la recámara (granada) o mueve la corredera (escopeta auxiliar). */
  private poseUbgl(open: number) {
    for (const p of this.ubglPivots) {
      if (p.o.name === "mov_tubo") p.o.rotation.z = p.rot.z - 0.61 * open;
      else if (p.o.name === "mov_corredera") p.o.position.x = p.pos.x - 0.06 * open;
      else if (p.o.name === "mov_nucleo") p.o.rotation.z = p.rot.z + open * Math.PI;
    }
  }

  /**
   * E13: anclas del lanzador en espacio del arma (una por arma, en reposo): traba trasera del tubo, boca del tubo y
   * agarre bajo el modulo. Salen de la caja real del lanzador, no de numeros fijos.
   */
  private ubglAnchorSet(m: { group: THREE.Group }): { latch: THREE.Vector3; mouth: THREE.Vector3; hold: THREE.Vector3 } | null {
    if (this.ubglAnchors) return this.ubglAnchors;
    const tubo = this.ubglPivots.find((p) => p.o.name === "mov_tubo") ?? this.ubglPivots[0];
    if (!tubo) return null;
    // (la escena GLB del accesorio trae pivotes vacios: la caja se mide por los vertices reales de sus mallas, ya en
    // espacio del arma — una AABB de mundo girada por el sway se infla y las anclas salian fuera del lanzador)
    const root = tubo.o.parent ?? tubo.o;
    m.group.updateWorldMatrix(true, true);
    const inv = m.group.matrixWorld.clone().invert(), v = new THREE.Vector3();
    const b = new THREE.Box3();
    root.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh) return;
      const pos = me.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(me.matrixWorld).applyMatrix4(inv); b.expandByPoint(v); }
    });
    if (!Number.isFinite(b.min.x) || b.max.x - b.min.x < 0.01) return null;
    this.ubglAnchors = {
      latch: new THREE.Vector3(b.min.x + 0.025, b.max.y + 0.01, 0),
      mouth: new THREE.Vector3(b.max.x - 0.02, b.max.y + 0.008, 0),
      hold: new THREE.Vector3(b.min.x + (b.max.x - b.min.x) * 0.45, b.min.y - 0.012, 0),
    };
    return this.ubglAnchors;
  }

  /** Proyectil del lanzador en la mano durante la recarga (E13): granada o plasma, colocado en espacio de camara. */
  private ensureUbglAmmoProp(kind: "grenade" | "plasma") {
    if (this.ubglAmmoProp) return this.ubglAmmoProp;
    const root = new THREE.Group();
    if (kind === "plasma") {
      root.add(new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), new THREE.MeshBasicMaterial({ color: 0x36e0ff, toneMapped: false })));
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.033, 12, 10), new THREE.MeshBasicMaterial({ color: 0x36e0ff, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false }));
      root.add(halo);
    } else {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), new THREE.MeshStandardMaterial({ color: 0xc8b070, metalness: 0.35, roughness: 0.55 }));
      body.scale.set(1, 1.18, 1); root.add(body);
      const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.015, 0.016, 10), new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.7, roughness: 0.35 }));
      nose.position.y = 0.033; root.add(nose);
    }
    root.visible = false; root.renderOrder = 12; this.camera.add(root); this.ubglAmmoProp = root; return root;
  }

  /** Disparo del lanzador: granada en parábola, 8 perdigones o bola de plasma que rebota. */
  private fireUbgl() {
    const s = this.spec, it = this.item; if (!s || !it) return;
    const u = ubglOf(s), st = ubglState(s); if (!u || !st) return;
    if (st.loaded <= 0) { this.sfx("empty"); this.startUbglReload(); return; }
    if (!ubglFire(s)) return;
    this.trigT = 1; this.onTrigT = 0.2;
    this.crossKick = Math.min(1.8, this.crossKick + 0.5);
    this.cooldown = 60 / (u.def.kind === "shotgun" ? 90 : 55);
    this.shotCount++; this.hooks.onShot?.();
    this.anim.shot(0.45);
    this.recoil += 0.7; this.recoilYaw += (Math.random() - 0.5) * 0.4;
    if (u.def.kind === "shotgun") this.sfx("shot", "shotgun"); else this.sfx("boom");
    const origin = this.camera.getWorldPosition(new THREE.Vector3());
    const muzzle = this.flash.getWorldPosition(new THREE.Vector3());
    const q = this.camera.getWorldQuaternion(new THREE.Quaternion());
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(q).normalize();
    if (u.def.kind === "shotgun") {
      const dmg = shotgunPelletDamage(s.level);
      const targets = [...this.hooks.dummies().filter((d) => d.alive).flatMap((d) => d.hitboxes), ...this.world];
      for (let p = 0; p < UBGL_PELLETS; p++) {
        const a = THREE.MathUtils.degToRad(3.2) * Math.sqrt(Math.random()), th = Math.random() * Math.PI * 2;
        const d = new THREE.Vector3(Math.tan(a) * Math.cos(th), Math.tan(a) * Math.sin(th), -1).normalize().applyQuaternion(q);
        this.ray.set(origin, d); this.ray.far = 60;
        const hits = this.ray.intersectObjects(targets, false);
        let end = origin.clone().addScaledVector(d, 60);
        for (const hit of hits) {
          const dummy = hit.object.userData.dummy as Dummy | undefined;
          if (dummy ? dummy.intangible : (ghostHit(hit.object) as boolean | undefined)) continue;
          end = hit.point;
          if (!dummy) { (hit.object.userData.onShot as ((p: THREE.Vector3) => void) | undefined)?.(hit.point); this.decal(hit); }
          else this.applyHit(dummy, hit.object.userData.zone as Zone, hit.point, dmg, "explosive", (hit.object.userData.zone as Zone) === "head", p === 0);
          break;
        }
        this.tracer(muzzle, end, "#e9dcc0");
      }
    } else {
      this.spawnUbglShot(u.def.kind, muzzle, dir);
      const red = settings.reduceFlash;
      if (u.def.kind === "plasma" && !red) this.combat.charge(muzzle, 0x36e0ff, 0.12);
      this.flashLight.intensity = red ? 0.6 : 3.2;
    }
    this.fogonazo.dispara(u.def.kind === "shotgun" ? "shotgun" : "normal", 0.045, 1, settings.reduceFlash);
    if (ubglEmpty(s)) this.ubglOn = false; // sin carga ni reserva: vuelve sola al arma
  }

  /** Proyectil del lanzador: granada con caída o bola de plasma lenta que rebota (2 rebotes, mecha 3 s). */
  private spawnUbglShot(kind: "grenade" | "plasma", from: THREE.Vector3, dir: THREE.Vector3) {
    const plasma = kind === "plasma";
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(plasma ? 0.035 : 0.03, 10, 8), new THREE.MeshBasicMaterial({ color: plasma ? 0x36e0ff : 0xc8b070, toneMapped: false }));
    mesh.position.copy(from); this.scene.add(mesh);
    const vel = plasma
      ? dir.clone().normalize().multiplyScalar(UBGL_PLASMA.speed)
      : dir.clone().normalize().multiplyScalar(22).add(new THREE.Vector3(0, 2.5, 0));
    this.ubglShots.push({ mesh, vel, t: plasma ? UBGL_PLASMA.fuse : 3, bounces: plasma ? UBGL_PLASMA.bounces : 0, kind });
  }

  /**
   * Esfera del Núcleo de Plasma: núcleo blanco y halo violeta que tiembla. Nace sobre la línea de la mirada a la profundidad de la
   * boca (no en la boca: junto a una esquina la boca queda dentro del muro y la esfera estallaba al salir); el fogonazo sigue en la boca.
   */
  private spawnOrb(eye: THREE.Vector3, muzzle: THREE.Vector3, dir: THREE.Vector3, dmg: number, critMult: number, fx: EffectRunner<Dummy, THREE.Vector3>) {
    const core = new THREE.Mesh(ORB_CORE_GEO, new THREE.MeshBasicMaterial({ color: 0xf1e4ff, toneMapped: false }));
    const halo = new THREE.Mesh(ORB_HALO_GEO, new THREE.MeshBasicMaterial({ color: 0x9a4dff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    // (profundidad de la boca sobre ESTA dirección: por perdigón cada esfera usa la suya; si la boca quedara tras el plano del ojo, nace en el ojo, como un rayo)
    const t = Math.max(0, muzzle.clone().sub(eye).dot(dir));
    core.add(halo); core.position.copy(eye).addScaledVector(dir, t); this.scene.add(core);
    if (!settings.reduceFlash) this.combat.charge(muzzle, 0xf1e4ff, 0.14);
    core.visible = false; animeFx(this.scene).impacto(muzzle, 0x9a4dff, 0.22); // (lo que se ve es la bola del motor de efectos; esta malla solo lleva la posición; el destello no se mueve)
    core.userData.eye = eye.clone(); core.userData.dir = dir.clone(); core.userData.dist = t; // (línea de la mirada; con dist=t el paso de updateOrbs aterriza ya en la línea: convergencia neutra desde el nacimiento)
    this.orbShots.push({ core, halo, vel: dir.clone().multiplyScalar(SUNCORE.speed), t: SUNCORE.life, dmg, critMult, fx });
    this.sfx("boom");
  }

  /** Veneno (efecto «Lluvia ácida»): daño cada medio segundo mientras dura. */
  private dots = new Map<Dummy, { dps: number; t: number; tick: number; color?: number }>();
  private updateDots(dt: number) {
    for (const [d, v] of this.dots) {
      v.t -= dt; v.tick -= dt;
      if (d.alive && v.tick <= 0) {
        v.tick += 0.5; this.combat.blast(d.center, v.color ?? 0x7ee04a, 0.22);
        if (this.spec) this.applyHit(d, "body", d.center.clone(), v.dps * 0.5, null, false, false); else d.damage(v.dps * 0.5, null, false, d.center);
      }
      if (!d.alive || v.t <= 0) this.dots.delete(d);
    }
  }

  /** Minas de bala (efecto B): rombo naranja que parpadea cada vez más rápido y detona tras `delay`. */
  private mines: { mesh: THREE.Mesh; t: number; life: number; dmg: number; radius: number }[] = [];
  private plantMine(at: THREE.Vector3, delay: number, dmg: number, radius: number) {
    const mesh = new THREE.Mesh(MINE_GEO, new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false }));
    mesh.position.copy(at); this.scene.add(mesh);
    this.mines.push({ mesh, t: delay, life: delay, dmg, radius });
  }
  private updateMines(dt: number) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i]; m.t -= dt; m.mesh.rotation.y += dt * 4;
      const k = 1 - m.t / m.life; (m.mesh.material as THREE.MeshBasicMaterial).color.setHex(Math.sin(k * k * 60) > 0 ? 0xffd27a : 0xff5a1a);
      if (m.t > 0) continue;
      this.scene.remove(m.mesh); (m.mesh.material as THREE.Material).dispose(); this.mines.splice(i, 1);
      this.explode(m.mesh.position, m.dmg, null, undefined, 0xff8a2a, false, m.radius);
    }
  }

  /**
   * Recarga detonante (legendaria «Parting Shot», idea 45 pedida por el usuario): al recargar, el arma se queda flotando
   * delante de ti y dispara sola al enemigo visible más cercano durante unos segundos; después explota. Una a la vez.
   */
  private floats: { obj: THREE.Object3D; t: number; cd: number; shot: number; blast: number; every: number; range: number; base: THREE.Vector3 }[] = [];
  private floatGun(shot: number, blast: number, seconds: number, every: number, range: number) {
    const m = this.model; if (!m || this.floats.length) return;
    const obj = m.group.clone(true); obj.scale.setScalar(1.15);
    const eye = this.camera.getWorldPosition(new THREE.Vector3()), dir = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)); // (arriba a la derecha: no tapa el arma de la mano)
    obj.position.copy(eye).addScaledVector(dir, 2.2).addScaledVector(right, 0.45).add(new THREE.Vector3(0, 0.12, 0)); obj.quaternion.copy(this.camera.getWorldQuaternion(new THREE.Quaternion()));
    obj.traverse((o) => { o.layers.set(0); o.userData.noHook = true; }); this.scene.add(obj);
    this.floats.push({ obj, t: seconds, cd: 0.35, shot, blast, every, range, base: obj.position.clone() });
    this.sfx("cycle");
  }
  private floatRay = new THREE.Raycaster();
  /** Enemigos vivos a la vista desde `at` (sin pared en medio), del más cercano al más lejano. */
  private visibleFrom(at: THREE.Vector3, range: number, max = 1): Dummy[] {
    const out: Dummy[] = [];
    const near = this.hooks.dummies().filter((d) => d.alive).map((d) => ({ d, dist: d.center.distanceTo(at) })).filter((x) => x.dist < range).sort((x, y) => x.dist - y.dist);
    for (const { d, dist } of near) {
      this.floatRay.set(at, d.center.clone().sub(at).normalize()); this.floatRay.far = dist - 0.4;
      if (this.floatRay.intersectObjects(this.world, false).length) continue;
      out.push(d); if (out.length >= max) break;
    }
    return out;
  }
  /** Metros libres desde `at` en la dirección `dir` (tope `max`). */
  private freeDist(at: THREE.Vector3, dir: THREE.Vector3, max: number) {
    this.floatRay.set(at, dir); this.floatRay.far = max;
    return solidFirst(this.floatRay.intersectObjects(this.world, false))?.distance ?? max;
  }

  /** Bumerán, Patas y Órbita (E40): copia del arma que vuela o corre por su cuenta y acaba explotando (trayectorias en thrownguns.ts). */
  private flyers: { obj: THREE.Object3D; mode: "legs" | "boomerang" | "orbit"; dmg: number; aux: ThrowAux; t: number; cd: number; vel: THREE.Vector3; yaw: number; from: THREE.Vector3; fwd: THREE.Vector3; right: THREE.Vector3; reach: number; width: number; extra?: THREE.Object3D }[] = [];
  private startFlyer(obj: THREE.Object3D, mode: "legs" | "boomerang" | "orbit", dmg: number, aux: ThrowAux, dir: THREE.Vector3) {
    const up = new THREE.Vector3(0, 1, 0), fwd = dir.clone().normalize();
    if (mode === "legs") { fwd.setY(0); if (fwd.lengthSq() < 1e-4) this.camera.getWorldDirection(fwd).setY(0); }
    else fwd.y = Math.max(0, fwd.y); // (mirando al suelo, sale en horizontal)
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, up); if (right.lengthSq() < 1e-4) right.set(1, 0, 0); right.normalize();
    const from = obj.position.clone(); let reach = 0, width = 0;
    if (mode === "boomerang") { // El arco se encoge para caber en el sitio
      reach = Math.max(1, this.freeDist(from, fwd, BOOMERANG.reach + 0.5) - 0.5);
      const mid = from.clone().addScaledVector(fwd, reach / 2);
      width = Math.max(0, Math.min(BOOMERANG.width, this.freeDist(mid, right, 4) - 0.4, this.freeDist(mid, right.clone().negate(), 4) - 0.4));
    }
    let extra: THREE.Object3D | undefined;
    if (mode === "legs") { extra = new THREE.Group(); for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(LEG_GEO, LEG_MAT); l.position.set(i % 2 ? 0.07 : -0.07, 0, i < 2 ? 0.13 : -0.13); extra.add(l); } this.scene.add(extra); obj.rotation.set(0, 0, 0); }
    if (mode === "orbit") {
      extra = new THREE.Mesh(ORB_HALO_GEO, new THREE.MeshBasicMaterial({ color: 0x6fd8ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      extra.scale.setScalar(0.1); this.scene.add(extra);
    }
    extra?.traverse((o) => { o.userData.noHook = true; });
    this.flyers.push({ obj, mode, dmg, aux, t: 0, cd: 0.3, vel: mode === "orbit" ? fwd.clone().multiplyScalar(6) : new THREE.Vector3(), yaw: Math.atan2(-fwd.x, -fwd.z), from, fwd, right, reach, width, extra });
  }
  private updateFlyers(dt: number) {
    const up = new THREE.Vector3(0, 1, 0);
    for (const f of [...this.flyers]) {
      f.t += dt; f.cd -= dt;
      const at = f.obj.position; let boom = false;
      if (f.mode === "boomerang") {
        const u = f.t / BOOMERANG.seconds, p = boomerangAt(u, f.reach, f.width);
        at.copy(f.from).addScaledVector(f.fwd, p.fwd).addScaledVector(f.right, p.side); f.obj.rotation.set(0, f.t * 16, Math.PI / 2 * 0.15);
        boom = u >= BOOMERANG.boomAt;
      } else if (f.mode === "legs") {
        f.yaw = legsHeading(f.yaw, (y) => this.freeDist(at, new THREE.Vector3(-Math.sin(y), 0, -Math.cos(y)), 3));
        at.x += -Math.sin(f.yaw) * f.aux.speed! * dt; at.z += -Math.cos(f.yaw) * f.aux.speed! * dt;
        // (pega las patas al suelo que tenga debajo; al pasar un borde, cae)
        const drop = this.freeDist(at.clone().add(new THREE.Vector3(0, 0.4, 0)), new THREE.Vector3(0, -1, 0), 3) - 0.4;
        const ground = Math.max(0, at.y - drop); at.y += THREE.MathUtils.clamp(ground + LEG_LEN + Math.abs(Math.sin(f.t * 16)) * 0.04 - at.y, -4 * dt, 4 * dt);
        boom = f.t >= f.aux.seconds!;
      } else {
        const v = this.visibleFrom(at, f.aux.range)[0] ?? null;
        const n = orbitVelocity(f.vel, at, v?.center ?? null, f.aux.speed!, dt); f.vel.set(n.x, n.y, n.z);
        const len = f.vel.length() * dt;
        if (len > 1e-5 && this.freeDist(at, f.vel.clone().normalize(), len + 0.2) < len + 0.2) f.vel.multiplyScalar(0); else at.addScaledVector(f.vel, dt);
        f.obj.rotation.x += dt * 7; f.obj.rotation.y += dt * 9; f.obj.scale.setScalar(Math.max(0.35, 1 - f.t * 1.6)); // (el arma se encoge dentro de la esfera)
        f.extra!.position.copy(at); f.extra!.visible = false; animeFx(this.scene).esfera(at, 0x4ab0ff, 0.26 * Math.min(1, f.t * 3.5), dt, 1.6);
        boom = f.t >= f.aux.seconds! || (!!v && v.center.distanceTo(at) < 0.9 * (v.kind.scale ?? 1));
      }
      if (f.aux.shot) {
        const seen = this.visibleFrom(at, f.aux.range, f.aux.targets ?? 1);
        if (f.mode === "legs" && seen[0]) f.obj.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(at, seen[0].center, up)), Math.min(1, dt * 12));
        else if (f.mode === "legs") f.obj.quaternion.slerp(new THREE.Quaternion().setFromAxisAngle(up, f.yaw), Math.min(1, dt * 12));
        if (f.cd <= 0 && !boom) {
          f.cd += f.aux.every!; if (seen.length || f.mode === "boomerang") this.sfx("shot");
          for (const d of seen) { this.tracer(at, d.center, "#ffd27a", 0.06); if (this.spec) this.applyHit(d, "body", d.center.clone(), f.aux.shot, null, false, false); }
          // (bumerán: trazas sueltas alrededor, para que se vea que dispara en todas direcciones)
          if (f.mode === "boomerang") for (let k = 0; k < 3; k++) { const a = f.t * 9 + k * 2.1, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); this.tracer(at, at.clone().addScaledVector(dir, this.freeDist(at, dir, 5)), "#ffd27a", 0.05); }
        }
      }
      if (f.mode === "legs") { f.extra!.position.set(at.x, at.y - LEG_LEN * 0.3, at.z); f.extra!.rotation.y = f.yaw; f.extra!.children.forEach((l, i) => { l.rotation.x = Math.sin(f.t * 22 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7; }); }
      if (!boom) continue;
      this.flyers.splice(this.flyers.indexOf(f), 1); this.scene.remove(f.obj);
      if (f.extra) { this.scene.remove(f.extra); if (f.mode === "orbit") ((f.extra as THREE.Mesh).material as THREE.Material).dispose(); }
      this.explode(at.clone(), f.dmg, "explosive", undefined, f.mode === "orbit" ? 0x6fd8ff : 0xffb060, false, 3.2);
    }
  }
  /** Cañón fantasma: réplica de la bala por la línea de la mirada; atraviesa paredes y a todos los enemigos que cruza. */
  private ghostShot(dmg: number, range: number) {
    const eye = this.camera.getWorldPosition(new THREE.Vector3()), dir = this.camera.getWorldDirection(new THREE.Vector3()), seen = new Set<Dummy>();
    this.ray.set(eye, dir); this.ray.far = range;
    const hits = this.ray.intersectObjects(this.hooks.dummies().filter((d) => d.alive && !d.intangible).flatMap((d) => d.hitboxes), false);
    this.combat.beam(this.flash.getWorldPosition(new THREE.Vector3()), eye.clone().addScaledVector(dir, range), 0xb48cff, 0.22); animeFx(this.scene).haz(this.flash.getWorldPosition(new THREE.Vector3()), eye.clone().addScaledVector(dir, range), 0x9a5cff, 0.07, 0.3);
    for (const h of hits) {
      const d = h.object.userData.dummy as Dummy | undefined; if (!d || seen.has(d)) continue;
      seen.add(d); this.applyHit(d, "body", h.point.clone(), dmg, null, false, false); this.combat.blast(h.point, 0xb48cff, 0.3);
    }
  }
  private updateFloats(dt: number) {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]; f.t -= dt; f.cd -= dt;
      f.obj.position.copy(f.base).y += Math.sin(f.t * 5) * 0.05; // (flota)
      const at = f.obj.position;
      // Enemigo vivo más cercano a la vista (sin pared en medio)
      const best = this.visibleFrom(at, f.range)[0] ?? null;
      if (best) { // apunta (el cañón del modelo mira a −Z) y dispara a ritmo fijo
        const look = new THREE.Matrix4().lookAt(at, best.center, new THREE.Vector3(0, 1, 0));
        f.obj.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(look), Math.min(1, dt * 12));
        if (f.cd <= 0) {
          f.cd = f.every; this.tracer(at, best.center, "#ffd27a", 0.06); this.sfx("shot");
          this.applyHit(best, "body", best.center.clone(), f.shot, null, false, false);
        }
      } else f.obj.rotation.y += dt * 1.5;
      if (f.t > 0) continue;
      this.scene.remove(f.obj); this.floats.splice(i, 1);
      this.explode(at.clone(), f.blast, "explosive", undefined, 0xff8a3a, false, 3.2);
    }
  }

  /** Armas lanzadas (legendaria «Throwaway»): una copia del arma sale girando, cae y explota al tocar algo. */
  private thrown: { obj: THREE.Object3D; vel: THREE.Vector3; spin: THREE.Vector3; t: number; dmg: number; mode?: ThrowMode; aux?: ThrowAux; rolling?: boolean }[] = [];
  private throwGun(dmg: number, mode?: ThrowMode, own = false, aux?: ThrowAux) {
    const m = this.model; if (!m) return;
    const obj = m.group.clone(true); obj.scale.setScalar(1);
    // E14 (`own`): la copia lleva materiales propios, para que lo que se le haga al arma de la mano no la afecte en vuelo
    if (own) {
      const mats = new Map<THREE.Material, THREE.Material>();
      const ownMat = (mt: THREE.Material) => { let c = mats.get(mt); if (!c) { c = mt.clone(); mats.set(mt, c); } return c; };
      obj.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) x.material = Array.isArray(x.material) ? x.material.map(ownMat) : ownMat(x.material); });
    }
    const eye = this.camera.getWorldPosition(new THREE.Vector3()), dir = this.camera.getWorldDirection(new THREE.Vector3());
    obj.position.copy(eye).addScaledVector(dir, 0.6).add(new THREE.Vector3(0, -0.15, 0)); obj.quaternion.copy(this.camera.getWorldQuaternion(new THREE.Quaternion()));
    obj.traverse((o) => { o.layers.set(0); }); this.scene.add(obj);
    if (aux && (mode === "boomerang" || mode === "orbit")) { this.startFlyer(obj, mode, dmg, aux, dir); return; }
    this.thrown.push({ obj, vel: dir.multiplyScalar(14).add(new THREE.Vector3(0, 2.2, 0)), spin: new THREE.Vector3(9 + Math.random() * 4, 3, 2), t: 1.6, dmg, mode, aux });
  }
  private updateThrown(dt: number) {
    for (const g of [...this.thrown]) {
      g.t -= dt;
      if (g.rolling) {
        // Sabueso: rueda por el suelo hacia el enemigo vivo más cercano (15 m) y estalla al alcanzarlo
        let best: Dummy | null = null, bd = 15;
        for (const d of this.hooks.dummies()) { if (!d.alive) continue; const dd = d.center.clone().setY(0).distanceTo(g.obj.position.clone().setY(0)); if (dd < bd) { bd = dd; best = d; } }
        if (best) g.vel.copy(best.center.clone().sub(g.obj.position).setY(0).normalize().multiplyScalar(7)); else g.vel.multiplyScalar(0.96);
        { const a = g.obj.position.clone(); g.obj.position.addScaledVector(g.vel, dt).y -= 6 * dt; rebota(a, g.obj.position, g.vel.clone(), 0.12); if (g.obj.position.y < 0.12) g.obj.position.y = 0.12; } // (por el piso en que cae, sin cruzar muros) g.obj.rotation.y = Math.atan2(-g.vel.z, g.vel.x); g.obj.rotation.x += 14 * dt;
        if ((best && bd < 0.9) || g.t <= 0) { this.scene.remove(g.obj); this.thrown.splice(this.thrown.indexOf(g), 1); this.explode(g.obj.position.clone(), g.dmg, "explosive", undefined, 0xffb060, false, 3.2); }
        continue;
      }
      g.vel.y -= 14 * dt;
      const prev = g.obj.position.clone(), next = prev.clone().addScaledVector(g.vel, dt);
      g.obj.rotation.x += g.spin.x * dt; g.obj.rotation.y += g.spin.y * dt; g.obj.rotation.z += g.spin.z * dt;
      let boom = next.y <= 0.1 || g.t <= 0;
      if (!boom) for (const d of this.hooks.dummies()) if (d.alive && d.center.distanceTo(next) < 0.6 * (d.kind.scale ?? 1)) { boom = true; break; }
      if (!boom) { const seg = next.clone().sub(prev), len = seg.length(); if (len > 1e-5) { this.ray.set(prev, seg.divideScalar(len)); this.ray.far = len; const hit = solidFirst(this.ray.intersectObjects(this.world, false)); if (hit) { next.copy(hit.point); boom = true; } } }
      g.obj.position.copy(next);
      if (boom && g.mode === "legs" && g.aux && g.t > 0) { this.thrown.splice(this.thrown.indexOf(g), 1); this.startFlyer(g.obj, "legs", g.dmg, g.aux, g.vel); continue; } // (cae de pie y echa a correr)
      if (boom && g.mode === "seek" && !g.rolling && g.t > 0) { g.rolling = true; g.t = 2.5; g.obj.rotation.set(0, 0, 0); continue; } // (cae y echa a rodar)
      if (boom) {
        this.scene.remove(g.obj); this.thrown.splice(this.thrown.indexOf(g), 1); this.explode(next, g.dmg, "explosive", undefined, 0xffb060, false, 3.2);
        if (g.mode === "cluster") for (let k = 0; k < 4; k++) {        // Racimo: cuatro cargas que saltan alrededor y estallan escalonadas
          const a = k * Math.PI / 2 + Math.random() * 0.6, at = next.clone().add(new THREE.Vector3(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6)).setY(0.1), it = this.item;
          setTimeout(() => { if (this.item === it) this.explode(at, g.dmg, "explosive", undefined, 0xff8a3a, false, 2.6); }, 150 + k * 90);
        }
      }
    }
  }

  /** E14: avanza la recarga «digistruct» (preparación → lanzamiento → mano vacía → arma nueva). Devuelve su estado, o null si no hay una en curso. */
  private stepDigi(dt: number) {
    const d = this.digi; if (!d) return null;
    d.t += dt; d.st = digiState(d.plan, d.t);
    if (!d.thrown && d.st.phase !== "windup") {
      d.thrown = true;
      for (const a of d.throwFx) if (a.type === "throwGun") this.throwGun(a.dmg, a.mode, true, a.aux); else this.runFx([a], 0);
    }
    // Sin arma en la mano desde que sale volando hasta que empieza a construirse la nueva
    this.anchor.visible = d.st.phase !== "gone";
    if (d.st.phase === "build" && !d.scan) this.digiBuildStart();
    return d;
  }
  /** E14: fin de la recarga «digistruct» (arma construida, cambio de arma o recarga cancelada). El arma lanzada no vuelve a la mano salvo que se pida. */
  private digiEnd(show: boolean) {
    const d = this.digi;
    this.anchor.visible = show || !d?.thrown;
    this.digi = null;
    this.digiPlane.constant = 1e6; // (E14: el plano vuelve a no recortar nada)
    if (d?.scan) { d.scan.removeFromParent(); d.scan.geometry.dispose(); (d.scan.material as THREE.Material).dispose(); }
  }
  /** E14: deja el arma equipada lista para reconstruirse. El plano va en sus materiales desde el equipo, para no recompilar
   *  shaders en mitad de la recarga (con el plano lejos no recorta nada). */
  private digiArm() {
    for (const [mat, prev] of this.digiMats) mat.clippingPlanes = prev;
    this.digiMats = [];
    if (!this.model || !isThrownGun(this.fx?.sig)) return;
    this.digiPlane.constant = 1e6;
    for (const mat of digiMaterials(this.model.group)) { this.digiMats.push([mat, mat.clippingPlanes]); mat.clippingPlanes = [this.digiPlane]; }
  }
  /** E14: empieza la construcción del arma nueva: su caja en el marco del arma y la línea de escaneo que sube con ella. */
  private digiBuildStart() {
    const d = this.digi, m = this.model; if (!d || !m) return;
    const g = m.group;
    d.box = digiLocalBox(g);
    const b = d.box;
    if (b.isEmpty() || !isFinite(b.min.y) || !isFinite(b.max.y)) return; // (sin caja fiable no hay línea; el recorte sigue)
    // (E14: marco en pantalla alrededor de la parte del arma que falta por construir; se recalcula en digiClip. Un
    //  rectángulo en el plano del arma salía escorado y separado de ella porque el arma va girada en primera persona.)
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    const scan = new THREE.LineLoop(geo, new THREE.LineBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0.9, depthTest: false }));
    scan.frustumCulled = false; scan.layers.set(0); scan.renderOrder = 11; // (capa 0: la misma cámara que dibuja el arma)
    scan.onBeforeRender = () => this.digiClip();
    this.scene.add(scan); d.scan = scan;
    this.digiClip(); // (primer fotograma ya recortado: sin esto el arma entera parpadearía un fotograma)
  }
  /** E14: plano de recorte y marco de escaneo a la altura de construcción (se ve lo ya construido: por debajo del plano). */
  private digiClip() {
    const d = this.digi, m = this.model; if (!d || !m || !d.scan) return;
    m.group.updateWorldMatrix(true, false);
    const b = d.box, y = THREE.MathUtils.clamp(b.min.y + (b.max.y - b.min.y) * d.st.build, b.min.y, b.max.y);
    this.digiPlane.set(DIGI_DOWN, y + 0.002).applyMatrix4(m.group.matrixWorld);
    const scan = d.scan; scan.visible = d.st.build < 1; if (!scan.visible) return;
    // caja de lo que falta (y..max.y) en pantalla: 8 esquinas -> rectángulo que se cierra con el corte
    const cam = this.camera, M = m.group.matrixWorld, v = DIGI_V;
    cam.updateMatrixWorld();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, zn = Infinity;
    for (const cx of [b.min.x, b.max.x]) for (const cy of [y, b.max.y]) for (const cz of [b.min.z, b.max.z]) {
      v.set(cx, cy, cz).applyMatrix4(M).project(cam);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); zn = Math.min(zn, v.z);
    }
    const pos = scan.geometry.attributes.position, z = Math.min(1, zn - 0.001), c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    for (let i = 0; i < 4; i++) { v.set(c[i][0], c[i][1], z).unproject(cam); pos.setXYZ(i, v.x, v.y, v.z); }
    pos.needsUpdate = true;
  }

  /** Enemigos revelados (escáner, reconocimiento): rombo naranja sobre la cabeza que se ve a través de las paredes. */
  private revealed = new Map<Dummy, { until: number; mark: THREE.Mesh }>();
  private reveal(at: THREE.Vector3, radius: number, seconds: number, cone?: THREE.Vector3) {
    const now = performance.now() / 1000;
    for (const d of this.hooks.dummies()) {
      if (!d.alive || d.center.distanceTo(at) > radius) continue;
      if (cone && d.center.clone().sub(at).normalize().dot(cone) < 0.5) continue; // (escáner: lo que tienes delante)
      const r = this.revealed.get(d);
      if (r) { r.until = Math.max(r.until, now + seconds); continue; }
      const mark = new THREE.Mesh(REVEAL_GEO, new THREE.MeshBasicMaterial({ color: 0xff8a2a, depthTest: false, transparent: true, opacity: 0.9, toneMapped: false }));
      mark.renderOrder = 999; mark.userData.noHook = true; this.scene.add(mark); this.revealed.set(d, { until: now + seconds, mark });
    }
  }
  /** ¿Lo ha marcado o revelado el arma (escáner, reconocimiento, presa, rastreador)? (mapa) */
  marks(d: Dummy) { const now = performance.now() / 1000; return this.revealed.has(d) || !!this.fx?.isTracked(d, now); }
  private updateRevealed(dt: number) {
    const sc = this.fx?.scan(dt, this.aimT > 0.6);
    if (sc) { const eye = this.camera.getWorldPosition(new THREE.Vector3()); this.reveal(eye, sc.range, sc.seconds, this.camera.getWorldDirection(new THREE.Vector3())); }
    if (!this.revealed.size) return;
    const now = performance.now() / 1000;
    for (const [d, r] of this.revealed) {
      if (!d.alive || now > r.until) { this.scene.remove(r.mark); (r.mark.material as THREE.Material).dispose(); this.revealed.delete(d); continue; }
      r.mark.position.copy(d.center).y += 0.9 * (d.kind.scale ?? 1); r.mark.rotation.y += dt * 2.5;
      (r.mark.material as THREE.MeshBasicMaterial).opacity = r.until - now < 0.6 ? 0.45 + 0.45 * Math.sin(now * 25) : 0.9;
    }
  }

  /** Esferas en vuelo: chocan con enemigos (impacto directo, cabeza = crítico) o con la sala, y estallan. */
  private updateOrbs(dt: number) {
    if (!this.orbShots.length) return;
    const targets = [...this.hooks.dummies().filter((d) => d.alive).flatMap((d) => d.hitboxes), ...this.world];
    for (const o of [...this.orbShots]) {
      o.t -= dt;
      const prev = o.core.position.clone(), ud = o.core.userData;
      ud.dist += SUNCORE.speed * dt;
      // (de la boca a la línea de la mirada en los primeros 4 m)
      const onLine = (ud.eye as THREE.Vector3).clone().addScaledVector(ud.dir as THREE.Vector3, ud.dist);
      const next = prev.clone().addScaledVector(o.vel, dt).lerp(onLine, Math.min(1, ud.dist / 4));
      const seg = next.clone().sub(prev), len = seg.length();
      let boom: THREE.Vector3 | null = null, victim: Dummy | null = null, zone: Zone = "body";
      if (len > 1e-5) {
        this.ray.set(prev, seg.clone().divideScalar(len)); this.ray.far = len + 0.12;
        for (const hit of this.ray.intersectObjects(targets, false)) {
          const d = hit.object.userData.dummy as Dummy | undefined;
          if (d ? d.intangible : ghostHit(hit.object)) continue;
          boom = hit.point.clone(); if (d) { victim = d; zone = hit.object.userData.zone as Zone; } else (hit.object.userData.onShot as ((p: THREE.Vector3) => void) | undefined)?.(hit.point);
          break;
        }
        // (es una bola de energía gorda: rozar a un enemigo cuenta como impacto directo al cuerpo)
        if (!boom) for (const d of this.hooks.dummies()) {
          if (!d.alive || d.intangible) continue;
          if (d.center.distanceTo(next) < 0.5 * (d.kind.scale ?? 1)) { boom = next.clone(); victim = d; zone = "body"; break; }
        }
      }
      o.core.position.copy(boom ?? next);
      if (!boom) animeFx(this.scene).bola(next, o.vel, 0x9a4dff, 0.17, dt); // (núcleo, corona, estela y arcos)
      if (!boom && o.t > 0) continue;
      const at = boom ?? next;
      this.scene.remove(o.core); (o.core.material as THREE.Material).dispose(); (o.halo.material as THREE.Material).dispose();
      this.orbShots.splice(this.orbShots.indexOf(o), 1);
      if (victim) {
        const crit = zone === "head", big = (victim.kind.scale ?? 1) > 1.2 || !!victim.kind.boss;
        const dmg = o.dmg * o.fx.orbDirect() * o.fx.hitMult(hitCtx(victim, big, crit)) * (crit ? o.critMult : 1);
        this.applyHit(victim, zone, at, dmg, null, crit, true);
        this.runFx(o.fx.afterHit({ target: victim, point: at.clone(), dmg, crit, baseDmg: o.dmg, now: performance.now() / 1000 }), 0);
      }
      this.explode(at, o.dmg * SUNCORE.splash, null, victim ?? undefined, 0x9a4dff, false, SUNCORE.radius);
    }
  }

  /** Recarga y proyectiles del lanzador (93); también devuelve el arma si el lanzador se queda seco. */
  private updateUbgl(dt: number) {
    const s = this.spec;
    if (this.ubglReload) {
      if (s) {
        const r = tickUbglReload(s, this.ubglReload, dt);
        this.ubglReload = r.state;
        // (E13: la recámara/tubo se abre y cierra según la fase de la curva, en sincronía con la mano)
        this.poseUbgl(r.state ? ubglReloadAnim(r.progress).open : 0);
      } else { this.ubglReload = null; this.poseUbgl(0); }
    } else this.poseUbgl(0);
    // Regeneración lenta de la reserva del lanzador mientras el arma esté en la mano y fuera de combate
    if (s && ubglOf(s)) { const r = regenUbglReserve(s, dt, this.ubglRegenT, { inCombat: this.hooks.inCombat?.() ?? false }); this.ubglRegenT = r.acc; }
    else this.ubglRegenT = 0;
    if (this.ubglOn && s && ubglEmpty(s)) this.ubglOn = false;
    // Proyectiles: avanzan, chocan con enemigos, paredes o suelo; el plasma rebota antes de estallar
    for (const p of [...this.ubglShots]) {
      p.t -= dt;
      const prev = p.mesh.position.clone(), next = prev.clone();
      if (p.kind === "grenade") p.vel.y -= 14 * dt;
      next.addScaledVector(p.vel, dt);
      let boom = false;
      for (const d of this.hooks.dummies()) {
        if (!d.alive) continue;
        const rad = 0.55 * (d.kind.scale ?? 1);
        if (d.center.distanceTo(prev) < rad || d.center.distanceTo(next) < rad) { boom = true; break; }
      }
      if (!boom && next.y <= 0.05) {
        if (p.kind === "grenade") boom = true;
        else if (p.bounces > 0) {
          p.bounces--; p.vel.y = Math.abs(p.vel.y) * 0.55; p.vel.x *= 0.82; p.vel.z *= 0.82;
          next.y = 0.06;
        } else boom = true;
      }
      if (!boom) {
        const seg = next.clone().sub(prev), len = seg.length();
        if (len > 1e-5) {
          this.ray.set(prev, seg.clone().normalize()); this.ray.far = len;
          const hit = solidFirst(this.ray.intersectObjects(this.world, true));
          if (hit) {
            const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : seg.clone().normalize().negate();
            if (p.kind === "plasma" && p.bounces > 0) {
              p.bounces--; p.vel.reflect(n).multiplyScalar(0.85); next.copy(hit.point).addScaledVector(n, 0.04);
            } else { next.copy(hit.point); boom = true; }
          }
        }
      }
      p.mesh.position.copy(next);
      if (p.kind === "plasma" && !boom) { p.mesh.visible = false; animeFx(this.scene).bola(next, p.vel, 0x36e0ff, 0.12, dt); }
      if (boom || p.t <= 0) {
        this.scene.remove(p.mesh); p.mesh.geometry.dispose(); (p.mesh.material as THREE.Material).dispose(); this.ubglShots.splice(this.ubglShots.indexOf(p), 1);
        if (p.kind === "plasma") this.explode(next, UBGL_PLASMA.damage, "explosive", undefined, 0x36e0ff, false, UBGL_PLASMA.radius);
        else this.explode(next, UBGL_GRENADE.damage, "explosive", undefined, 0xffb060, false, UBGL_GRENADE.radius);
      }
    }
  }

  update(dt: number, c: Control) {
    const s = this.spec, it = this.item;
    // (4d: el gesto de sacar empieza cuando el arma ya está en la mano; antes, la primera vez, aparecía a medio subir)
    this.cooldown -= dt; if (this.model || !this.item) this.equipT = Math.max(0, this.equipT - dt); this.cycleT = Math.max(0, this.cycleT - dt); this.cockT = Math.max(0, this.cockT - dt);
    if (this.holsterT > 0) { this.holsterT -= dt; if (this.holsterT <= 0 && this.pending) { const pnd = this.pending; this.pending = null; this.holsterT = 0; void this.doEquip(pnd.item, pnd.rebuild); } }
    this.grounded = c.grounded !== false;
    this.fx?.tick(dt, { aiming: this.aimT > 0.6, firing: c.fire, sprinting: c.sprinting, grounded: this.grounded, sliding: c.sliding }); this.crouched = !!c.crouched;
    const outT = sprintOutTime(s ? tipoManejo(s) : "pistol", s?.stats.manejo ?? 60);
    this.sprintOutT = c.sprinting ? outT * Math.min(1, this.sprintT * 1.4) : Math.max(0, this.sprintOutT - dt);
    this.sprintT += ((c.sprinting ? 1 : 0) - this.sprintT) * Math.min(1, dt * (c.sprinting ? 8 : 14));
    this.strikeInput(dt, c);
    this.fistStride = Math.max(0, Math.min(1, this.fistStride + (c.sprinting ? 1 : -1) * dt / 0.25));
    this.walkT += ((c.sprinting ? 0 : Math.min(1, c.moving)) - this.walkT) * Math.min(1, dt * 8);
    this.crossKick = Math.max(0, this.crossKick - dt * (2.2 + (this.spec?.stats.manejo ?? 60) / 40));
    this.hitmarker = Math.max(0, this.hitmarker - dt); this.critmarker = Math.max(0, this.critmarker - dt); this.killmarker = Math.max(0, this.killmarker - dt);
    if (this.reloadT > 0 && this.strikeT <= 0 && this.reloadSnd && !this.digi) {
      const frac = 1 - (this.reloadT - dt) / this.reloadDur, steps = this.reloadSnd.pasos;
      while (this.reloadDone < steps.length && steps[this.reloadDone].en <= frac) { playSample(sample(steps[this.reloadDone].archivo), 0.55, 0.98 + Math.random() * 0.04); this.asiento.golpe(steps[this.reloadDone].evento); this.reloadDone++; }
    }
    if (this.reloadT > 0 && this.strikeT <= 0) { this.reloadT -= dt * this.perks.reloadSpeed; if (this.reloadT <= 0 && it && s) this.completeReload(); }
    if (c.fire && !this.triggerHeld) this.fireBuf = it ? Math.max(0.12, this.sprintOutT + 0.05) : BUFFER; else this.fireBuf = Math.max(0, this.fireBuf - dt);
    if (this.reloadBuf > 0) { if (this.strikeT <= 0) this.reloadBuf -= dt; if (this.equipT <= 0 && !this.pending && this.strikeT <= 0) { this.reloadBuf = 0; this.startReload(); } }
    // De uno en uno (escopeta de tubo, portilla): disparar corta la recarga con lo que ya haya entrado
    if (this.reloadT > 0 && c.fire && !this.triggerHeld && this.strikeT <= 0 && !this.pending && this.loaded === "some") this.finishReload();
    // Basculante: si queda un cartucho vivo, disparar interrumpe la recarga (se cierra y se dispara ese cartucho)
    if (this.reloadT > 0 && c.fire && !this.triggerHeld && it && it.ammo > 0 && s?.type === "shotgun" && this.breakAction
      && breakReloadCancelsOnFire(it.ammo) && this.cooldown <= 0 && this.cycleT <= 0 && this.equipT <= 0 && !this.digi && !c.sprinting && this.pending === null && this.overheatT <= 0)
      this.cancelReload();
    if (c.inspect && s && this.reloadT <= 0 && this.aimT < 0.2 && !c.aim && !c.fire) {
      this.alternateInspect = this.nextAlternate.delete(s);
      if (!this.alternateInspect) this.nextAlternate.add(s);
      this.inspectT = this.inspectDur = Gun.INSPECT_DUR + (this.pantalla ? Gun.PANTALLA_DUR : 0);
    }
    this.inspectT = Math.max(0, this.inspectT - dt);
    // Calor: se enfría solo; sobrecalentada no dispara hasta enfriarse
    if (this.overheatT > 0) { this.overheatT -= dt; if (this.overheatT <= 0) this.heat = 0.3; } else if (!c.fire) this.heat = Math.max(0, this.heat - dt * 0.3);
    // Atracción: los enemigos cercanos se acercan al centro (fuerza y duración con tope); los fijos no se mueven y los jefes apenas
    for (const pl of this.pulls) { pl.t -= dt; { const fx = animeFx(this.scene), c = pl.at.clone().setY(pl.at.y + 0.9); fx.vortice(c, 0x8060ff, pl.radius, dt); fx.esfera(c, 0x5a30ff, 0.28, dt); } for (const d of this.hooks.dummies()) { if (!d.alive || d.kind.fixed) continue; const to = pl.at.clone().sub(d.group.position).setY(0), dist = to.length(); if (dist > 1.2 && dist < pl.radius) d.group.position.addScaledVector(to.normalize(), Math.min(dist - 1.2, (d.kind.boss ? 1.8 : 6) * dt)); } }
    this.pulls = this.pulls.filter((pl) => pl.t > 0);
    const busy = this.dropT > 0 || this.sprintOutT > 0 || (this.strikeT > 0 && this.strikeT < this.strike.free) || this.equipT > 0 || this.reloadT > 0 || !!this.ubglReload || c.sprinting || this.pending !== null || this.overheatT > 0;
    const canAim = !!s && this.dropT <= 0 && !c.sprinting && this.reloadT <= 0 && this.strikeT <= 0;
    // (tarea 13: el tiempo de apuntar depende de la clase —0,15 s pistolas … 0,45 s ametralladoras— y del manejo)
    const adsSpeed = adsRate(adsTime(s ? tipoManejo(s) : "rifle", s?.stats.manejo ?? 50)) * (this.fx?.equipFast() ? 1.5 : 1) * (this.fx?.adsMult() ?? 1);
    this.aimT += ((c.aim && canAim ? 1 : 0) - this.aimT) * Math.min(1, dt * (this.strikeT > 0 ? Math.max(20, adsSpeed) : adsSpeed));
    { const w = !!(c.aim && canAim); if (w !== this.aimWant) { this.aimWant = w; if (s) this.aimSound(w, claseDe(s)); } }
    // (02/12: alza de mirilla —diópter, anillo—: a 13–17 cm del ojo su disco tapaba el blanco; al apuntar del todo se
    //  oculta, como el desenfoque real, y el punto de mira manda)
    if (this.rearIron) this.rearIron.visible = this.aimT < 0.85;
    if (c.aim || c.fire) this.inspectT = 0;

    // Disparo según el modo
    if (s && it && !busy) {
      const pressed = this.fireBuf > 0; // (pulsación de ahora o de hace un instante, cuando aún no se podía)
      // 93: con el lanzador activo, dispara él (un tiro por pulsación); si está vacío, recarga o vuelve al arma
      if (this.ubglActive()) {
        if (this.cooldown <= 0 && pressed) {
          const st = ubglState(s);
          this.fireBuf = 0; if (st && st.loaded > 0) this.fireUbgl();
          else if (st && st.reserve > 0) { this.sfx("empty"); this.startUbglReload(); }
        }
      } else {
        const mode = this.fx?.fireMode(effectiveFireMode(s), this.burstLeft > 0) ?? effectiveFireMode(s); // (furia y ruptura: automático un rato; modo por apuntado)
        const burstRate = s.stats.cadencia * 1.6 * (this.fx?.burstRate() ?? 1);
        if (this.burstLeft > 0) {
          this.burstTimer -= dt;
          if (this.burstTimer <= 0 && it.ammo > 0) { this.fire(c.moving); this.burstLeft--; this.burstTimer = 60 / burstRate; if (!this.burstLeft) this.cooldown = 0.28; }
          if (it.ammo <= 0) this.burstLeft = 0;
        } else if (this.cooldown <= 0 && this.cycleT <= 0 && (mode === "auto" ? c.fire || pressed : pressed)) {
          this.fireBuf = 0;
          if (it.ammo > 0) {
            if (mode === "burst") { this.burstLeft = (this.fx?.burstSize() ?? (effectiveBurst(s) || 3)) - 1; this.burstTimer = 60 / burstRate; }
            this.fire(c.moving);
          } else if (pressed) { this.sfx("empty", s?.type); this.startReload(); }
        }
      }
    }
    if (!it && !this.pending) this.fistsInput(dt, c);
    this.kickInput(dt);
    this.triggerHeld = c.fire;
    this.sprayT += dt; if (this.sprayT > 0.35) this.sprayIndex = 0;
    animeFx(this.scene).update(dt); // (motor común de efectos: armas, granadas, equipamiento, súper y enemigos)
    if (this.combatFx) { this.combatFx.setCameraQuaternion(this.camera.getWorldQuaternion(this.frameRotation)); this.combatFx.update(dt); }
    this.updateCasings(dt);
    this.updateUbgl(dt);
    this.updateOrbs(dt);
    this.updateThrown(dt); this.updateFlyers(dt);
    this.updateMines(dt); this.updateFloats(dt); this.updateDots(dt);
    this.updateRevealed(dt);

    // Recuperación del retroceso
    const handling = s?.stats.manejo ?? 50;
    this.recoil += (0 - this.recoil) * Math.min(1, dt * (5 + handling / 12) * recoilRecover(s ? tipoManejo(s) : "") * camRecoverFactor(s ? tipoManejo(s) : "", this.aimT));
    this.recoilYaw += (0 - this.recoilYaw) * Math.min(1, dt * 8 * recoilRecover(s ? tipoManejo(s) : ""));

    // ---------- Animación (capa procedural: src/game/anim.ts) ----------
    // (encuadre por arma desactivado: empeoraba la mayoría; la pose de cadera es la de cada clase, como en la 0.16.0)
    if (FIT_ENABLED && this.model && (!this.fit || Math.abs(this.fitAspect - this.camera.aspect) > 0.01)) this.computeFit();
    // Progresos efectivos (con poseOverride) para las manos: así las capturas fijan la recarga/sacar sin tocar el reloj.
    // E14: recarga digistruct: el arma en mano no hace la recarga; la mano baja (como al guardar) y sube (como al sacar) con el arma nueva
    const dgi = this.digi ? this.stepDigi(dt) : null;
    const reloadIn = this.reloadT > 0 && this.strikeT <= 0 && s && !dgi ? 1 - this.reloadT / this.reloadDur : null;
    this.reloadProg = this.poseOverride?.reload ?? reloadIn ?? 1;
    this.drawIn = this.poseOverride?.draw ?? (dgi ? 0 : this.equipT > 0 ? this.equipT / this.equipDur : 0);
    this.inspectIn = this.poseOverride?.inspect !== undefined ? this.poseOverride.inspect : this.inspeccion();
    this.pantallaIn = this.inspectT > 0 && this.inspectIn === null ? 1 - this.inspectT / Gun.PANTALLA_DUR : -1;
    this.keyed = this.keyState();
    const ks = this.keyed;
    const frame = this.anim.p.frame;
    if (this.model && frame && (!this.hipSol || Math.abs(this.hipAspect - this.camera.aspect) > 0.005)) {
      this.hipSol = solveHipFit(this.model.height ?? 0, this.gripOffset, this.muzzleOffset, frame, frame, VM_FOV, this.camera.aspect, VM_BACK); this.hipAspect = this.camera.aspect;
    }
    const pose = this.anim.update({
      dt, time: performance.now() / 1000, ads: this.aimT, moving: c.moving, sprinting: c.sprinting, grounded: c.grounded, vy: 0,
      lookX: c.lookX, lookY: c.lookY, length: this.model?.length ?? 0.3, bulk: this.model?.height, sightY: this.sightY, visor: this.ojoV || undefined, nearEye: this.spec?.type === "bullpup" && !(this.spec.layout === "proc-long" && this.sight === "irons"), lomo: this.sight === "irons" && !!this.model?.bodyLine, sightX: this.sight === "irons" ? this.model?.sightX : undefined, sightZ: this.sight === "irons" ? this.model?.sightZ : undefined, opticX: this.sight !== "irons" ? this.model?.opticX : undefined, gripX: this.model?.handles.grip.x, gripY: this.model?.handles.grip.y, fit: this.fit ?? undefined, hip: this.hipSol ?? undefined, iron: this.sight === "iron",
      reload: reloadIn, gripMag: !!this.model?.handles.magwell && s?.type === "smg" && Math.abs(this.model.handles.magwell.x - this.model.handles.grip.x) < 0.035,
      draw: dgi ? 0 : this.equipT > 0 ? this.equipT / this.equipDur : 0,
      holster: dgi ? dgi.st.away : this.pending ? Math.max(0, 1 - Math.max(0, this.holsterT) / Math.max(0.01, this.anim.p.holster)) : 0,
      inspect: this.inspeccion(), sprintOut: Math.LN10 / outT,
      cycle: this.cycleT > 0 ? 1 - this.cycleT / this.cycleDur : null, tactical: this.tacReload, cycleKind: this.spec?.fireMode === "bolt" ? "bolt" : this.spec?.fireMode === "pump" ? "pump" : undefined, cock: this.cockT > 0 ? 1 - this.cockT / 0.42 : null, empty: !!it && it.ammo <= 0,
      keyed: ks ? { reload: ks.action === "reload", inspect: ks.action === "inspect", draw: ks.action === "draw" } : undefined,
      ...this.poseOverride,
    });
    // ViewAnimator aporta una compresión fija de 25 mm durante 250 ms.
    // Retirarla antes de aplicar la caída real, sin interferir en el balanceo aéreo.
    const onGround = this.poseOverride?.grounded ?? c.grounded;
    if (this.airborne && onGround) this.fixedLanding = 0.25;
    this.airborne = !onGround;
    this.fixedLanding = Math.max(0, this.fixedLanding - dt);
    const jump = this.jumpOffset.update(dt, onGround, this.poseOverride?.vy ?? c.vy);
    if (this.poseOverride?.vy === undefined) pose.pos[1] += jump + 0.025 * tri(1 - this.fixedLanding / 0.25, 0, 1);
    this.palancaK = null; if (ks) this.applyKeyedGun(ks, pose);
    if (dgi?.st.phase === "windup") { const push = digiPush(dgi.st.windup); pose.pos[2] -= push; pose.pos[1] += push * 0.25; } // (E14: empujón de lanzamiento)
    this.reloadPhase = pose.phase;
    if (this.mag) {
      this.mag.object.position.copy(this.mag.base).add(this.frameOffset.set(...pose.mag.offset)); this.mag.object.visible = pose.mag.visible;
      // Revólver: el tambor bascula hacia la izquierda (−Z del arma) mientras está abierto
      const ph = pose.phase, cyl = ks?.track.cyl ? sampleNum(ks.track.cyl, ks.t) : (this.anim.reloadOverride?.style ?? this.anim.p.reload.style) === "cylinder" && ph ? (ph.id === "open" ? ease(ph.t) : ph.id === "eject" || ph.id === "load" ? 1 : ph.id === "close" ? 1 - ease(ph.t) : 0) : 0;
      this.mag.object.position.add(this.frameOffset.set(0, -0.006 * cyl, -0.032 * cyl));
      this.mag.object.rotation.x = -0.45 * cyl;
      if (this.model && (this.reloadT > 0 || this.inspectT > 0)) agrupaEnReposo(this.model.group, false);
      this.applyKeyedMag(ks);
    }
    // Revólver con pista: al vaciar (boca arriba) caen las vainas del tambor
    if (ks?.action === "reload" && this.spec?.type === "revolver") {
      const ph = this.anim.reloadOverride?.style === "gate" ? this.anim.reloadOverride.phases! : null; // (portilla: caen solo las gastadas, al final de abrirla)
      if (ks.t >= (ph ? ph[0][1] + ph[1][1] * 0.9 : 0.32) && !this.keyEjected) { this.keyEjected = true; this.ejectRounds(ph ? ph.length - 4 : 6); }
    }
    else this.keyEjected = false;
    // Basculante: los cañones giran sobre la bisagra; al abrir del todo salen las dos vainas
    if (this.breakParts.length) {
      const ph = pose.phase, st = this.anim.reloadOverride?.style;
      const ang = st === "break" && ph ? (ph.id === "open" ? ease(ph.t) : ph.id === "eject" || ph.id === "load" ? 1 : ph.id === "close" ? 1 - ease(Math.min(1, ph.t * 1.6)) : 0) : 0;
      const a = -0.75 * ang, c = Math.cos(a), sn = Math.sin(a); this.breakAng = a;
      for (const { p, rz } of this.breakParts) {
        const d = p.base.clone().sub(this.hinge);
        p.object.position.set(this.hinge.x + d.x * c - d.y * sn, this.hinge.y + d.x * sn + d.y * c, p.base.z);
        p.object.rotation.z = rz + a;
      }
      if (st === "break" && ph?.id === "eject" && !this.breakEjected) { this.breakEjected = true; this.ejectShells(this.breakEjectN); }
    }
    // Acción simple: el tambor gira una recámara (60°) por cada bala que entra
    if (this.mag && this.tambor && this.anim.reloadOverride?.style === "gate" && pose.phase) { // (con la grúa fundida no gira: sin eje propio salía volando del arma)
      const ph = pose.phase, k = ph.id === "round" ? ph.index - 2 + ease(Math.min(1, ph.t / 0.7)) : 0;
      this.mag.object.rotation.x = (k * Math.PI) / 3;
    }
    // Revólver: con cada tiro el tambor pasa a la recámara siguiente (con el gesto del martillo en los de acción simple); gira sobre su propio eje
    if (this.mag && this.tambor) {
      const o = this.mag.object, T = this.tambor;
      if (this.reloadT <= 0) { const k = this.martillo ? (this.cockT > 0 ? (1 - this.cockT / 0.42 - 0.37) / 0.154 : 1) : (this.anim.desdeTiro - 0.045) / 0.1; o.rotation.x = (ease(THREE.MathUtils.clamp(k, 0, 1)) - 1) * Math.PI / 3; }
      if (this.reloadT <= 0 || this.anim.reloadOverride?.style === "gate") { const c = Math.cos(o.rotation.x), n = Math.sin(o.rotation.x); o.position.y += T.y - (T.y * c - T.z * n); o.position.z += T.z - (T.y * n + T.z * c); }
    }
    if (this.tamborDentro) this.tamborDentro.rotation.x = (ease(THREE.MathUtils.clamp((this.anim.desdeTiro - 0.045) / 0.1, 0, 1)) - 1) * Math.PI / 3;
    // Martillo: cae al disparar y vuelve atrás con el gesto; sin munición se queda caído
    if (this.martillo) this.martillo.rotation.z = MARTILLO_ATRAS * (it && it.ammo > 0 ? martilloEn(this.cockT > 0 ? 1 - this.cockT / 0.42 : null) : 0);
    if (this.martilloDA) this.martilloDA.rotation.z = (MARTILLO_DOBLE[this.model?.parts[0]?.from.id ?? ""]?.giro ?? MARTILLO_ATRAS) * Math.max(this.reloadT <= 0 && it && it.ammo > 0 ? this.trigT * 0.5 : 0, 1 - Math.min(1, this.anim.desdeTiro / 0.05));
    // Piezas móviles: la pieza retrocede a lo largo del arma (+X = boca)
    if (this.palanca) { const a = this.anim.p, r = this.reloadT > 0 ? this.palancaK ?? pose.parts.charging / Math.max(1e-4, a.reload.rackTravel || 0.045) : golpeCurve(this.anim.desdeTiro / 0.09); this.palanca.o.position.x = this.palanca.x - VIAJE_PALANCA * THREE.MathUtils.clamp(it && it.ammo <= 0 && this.reloadT <= 0 ? 1 : r, 0, 1); }
    if (this.corredera.length) for (const { o, x } of this.corredera) o.position.x = x - Math.min(pose.parts.slide, this.correderaMax);
    for (const [role, part] of Object.entries(this.moving) as [MovingPart, AssembledPart][]) if (role !== "slide" || !this.corredera.length) part.object.position.copy(part.base).add(new THREE.Vector3(-(role === "pump" ? Math.min(pose.parts.pump, this.pumpMax) : pose.parts[role]), 0, 0));
    if (this.puerto && it?.spec.fireMode !== "bolt") abrirVentana(this.puerto, it && it.ammo <= 0 && this.reloadT <= 0 ? 1 :
      this.reloadT > 0 ? Math.max(pose.parts.slide, pose.parts.charging) / .03 : golpeCurve(this.anim.desdeTiro / .09));
    this.miraPantalla(pose); this.animaXp(dt);
    const follow = this.snap ? 1 : 0;
    this.holder.position.lerp(this.frameOffset.set(...pose.pos), Math.max(follow, Math.min(1, dt * 22)));
    this.holder.rotation.set(
      THREE.MathUtils.lerp(this.holder.rotation.x, pose.rot[0], Math.max(follow, Math.min(1, dt * 18))),
      THREE.MathUtils.lerp(this.holder.rotation.y, pose.rot[1], Math.max(follow, Math.min(1, dt * 14))),
      THREE.MathUtils.lerp(this.holder.rotation.z, pose.rot[2], Math.max(follow, Math.min(1, dt * 16))));
    this.sway.rotation.set(...pose.swayRot); this.sway.position.set(...pose.swayPos);
    this.pesoRecarga(dt);
    this.updateViewScale(dt);
    this.planAtypicalFit(pose);
    this.poseStrike();
    this.updateDevice(dt);
    // Ajuste fino del encuadre sobre la pose real (la estimación de computeFit no ve la inclinación de la pose): durante
    // el primer segundo y medio en cadera y quieto, se mide en pantalla la empuñadura y la mira y se corrige el desfase
    if (FIT_ENABLED && this.fit && this.model && this.fitTune < 1.5 && this.aimT < 0.02 && this.reloadT <= 0 && this.sprintT < 0.05 && this.equipT <= 0 && this.inspectT <= 0) {
      this.fitTune += dt;
      const m = this.model; m.group.updateMatrixWorld(true);
      const pr = (x: number, y: number) => new THREE.Vector3(x, y, 0).applyMatrix4(m.group.matrixWorld).project(this.camera);
      const g = pr(m.handles.grip.x, m.handles.grip.y), si = pr(m.sightX ?? m.handles.grip.x + 0.06, this.sightY);
      const handgun = this.spec?.type === "pistol" || this.spec?.type === "revolver";
      const ty = handgun ? -0.12 : -0.08;
      // Prioridad: la empuñadura dentro de la pantalla; después, la mira en su altura
      const ey = g.y < -0.78 ? -0.76 - g.y : g.y > -0.35 ? -0.37 - g.y : (ty - si.y) * 0.5;
      const ex = si.x < 0.12 ? 0.14 - si.x : si.x > 0.5 ? 0.48 - si.x : 0;
      const k = Math.min(1, dt * 6), d = -this.holder.position.z;
      this.fit[1] = THREE.MathUtils.clamp(this.fit[1] + ey * 0.35 * d * k, -0.08, 0.22);
      this.fit[0] = THREE.MathUtils.clamp(this.fit[0] + ex * 0.6 * d * k, -0.08, 0.12);
    }
    // (visor.ts: con visor el arma se queda a la vista y se mira por su ocular)
    this.viewmodel.visible = !this.hidden && !(this.sight === "scope" && !this.ojoV && this.aimT > 0.9);
    // Al apuntar, la culata queda entre el ojo y la mira: asomaba cruzando la vista (y la cámara la cortaba en seco).
    // Se oculta a partir de medio apuntado; en cadera se ve entera.
    if (this.model) {
      const hideStock = this.aimT > 0.55 && this.stockGap() < Gun.STOCK_GAP;
      for (const p of this.model.parts) if (p.role === "stock") p.object.visible = !hideStock;
      const M = this.model; if (hideStock && this.tapaDe !== M) { this.tapaDe = M; const c = M.parts.some((p) => p.role === "stock") ? M.parts.find((p) => p.role === "receiver") : null; this.tapa = c ? tapaCulata(c.object, M.group) : null; }
      agrupaEnReposo(M.group, !hideStock && this.reloadT <= 0 && this.inspectT <= 0 && !ks?.track.mag);
      if (this.tapa && this.tapaDe === M) this.tapa.visible = hideStock;
    }
    // Manos obligatorias (05-E): siempre que se ve el arma
    const fists = !this.item && !this.pending;
    this.arms.visible = !this.hidden && (fists || (this.viewmodel.visible && !!this.model));
    this.trigT = Math.max(0, this.trigT - dt * 9);
    for (const hoja of this.hojas) hoja.rotation.z = -.16 * this.trigT;
    this.onTrigT = Math.max(0, this.onTrigT - dt);
    if (c.fire) this.onTrigT = 1.2;
    if (this.helmetT >= 0 && (this.helmetT += dt) > Gun.HELMET_DUR) this.helmetT = -1;
    if (this.helmetEqT >= 0 && (this.helmetEqT += dt) > Gun.HELMET_EQ_DUR) this.helmetEqT = -1;
    // Gesto de equipamiento/granada: solo avanza el tiempo (el daño no lo corta)
    if (this.gestureHold) this.gesture.set(this.gestureHold.kind, this.gestureHold.t);
    else { this.gesture.update(dt * this.gestoRitmo); if (this.palmHold && this.gesture.kind === "palm" && this.gesture.progress > PALMA.fija) this.gesture.t = PALMA.fija * this.gesture.dur; if (this.palmWait && this.gesture.kind === "palm" && this.gesture.progress > SUELTA.palm - 0.01) this.gesture.t = (SUELTA.palm - 0.01) * this.gesture.dur; this.suelta(); }
    this.updatePackProps(dt);
    this.arms.trim = !(fists && !this.model); // (los puños sin muñequera ni ribete de la manga)
    if (this.model) this.updateHands(dt); else if (fists) this.updateFists(dt);
    // Invocación de un súper: las manos siguen la línea de tiempo y el arma baja fuera de la vista
    this.arms.override = this.superPose ? { right: this.superPose.right, left: this.superPose.left } : null;
    if (this.superPose) { this.arms.update({ right: this.v2Clean(this.superPose.right)!, left: this.v2Clean(this.superPose.left), dt }); this.arms.visible = !this.hidden; }
    const helmetDrop = this.helmetEqT >= 0 ? Math.max(0, 1 - this.helmetEqT / (Gun.HELMET_EQ_DUR * 0.62)) : 0;
    // (E13, corrección del usuario) Al lanzar (granada o gadget) el arma NO desaparece (estilo Infinite Warfare):
    // se queda en pantalla sujeta por la mano derecha y solo baja unos cm y canta hacia la derecha/abajo para dejar
    // sitio a la mano que lanza (que está en espacio de cámara y no se entera). da9a5799 la bajaba fuera de la vista.
    const throwRoom = this.gesture.kind === "nade" || this.gesture.kind === "throw" || this.gesture.kind === "soft" || this.gesture.kind === "palm" || this.gesture.kind === "slash" || this.gesture.kind === "inject" || this.gesture.kind === "detonate" ? throwClearance(this.gesture.progress) : 0;
    // (2ª corrección del usuario: la versión d89908d5 bajaba y giraba demasiado; ahora la mitad, con la mano
    //  derecha visible en el cacha: 3 cm abajo, 1 cm der. y ~6 deg de giro en vez de 6/2 y ~12)
    this.viewmodel.position.y = (this.superPose ? -0.75 * this.superPose.lower : 0) - 0.28 * helmetDrop - 0.03 * throwRoom;
    this.viewmodel.position.x = 0.01 * throwRoom;
    this.viewmodel.rotation.set(-0.08 * throwRoom, -0.06 * throwRoom, -0.03 * throwRoom);
    // Entrada, meseta y recuperación reversibles incluso si se cancela al saltar.
    this.slideA = THREE.MathUtils.clamp(this.slideA + (c.sliding ? dt : -dt) / 0.465, 0, 1);
    const lean = ease(this.slideA) * (1 - 0.88 * this.aimT) * (this.superPose ? 0 : 1);
    this.viewmodel.position.x -= 0.012 * lean;
    this.viewmodel.position.y -= 0.018 * lean;
    this.viewmodel.position.z = 0.003 * lean;
    this.viewmodel.rotation.z += 0.098 * lean;
    const free = !this.keyed && !this.gesture.kind && !this.reloading && !this.cycleT && !this.superPose && this.item;
    this.balanceHand = free ? lean : Math.max(0, this.balanceHand - dt * 8);

    // Efectos: el fogonazo se apaga en ~60 ms, sin escala aleatoria por fotograma
    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 48);
    this.flash.scale.setScalar(1); this.fogonazo.update(dt);
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i]; tr.t -= dt; (tr.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, tr.t / tr.max);
      if (tr.t <= 0) { this.scene.remove(tr.line); tr.line.geometry.dispose(); this.tracers.splice(i, 1); }
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]; b.t -= dt; b.mesh.scale.setScalar(1 + (0.35 - b.t) * 9); (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, b.t / 0.35);
      if (b.t <= 0) {
        this.scene.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        if (b.own) b.mesh.geometry.dispose(); // (las explosiones crean geometría propia: liberarla o la GPU se llena)
        this.bursts.splice(i, 1);
      }
    }
  }

  /**
   * Recorte del arma en cadera por su silueta proyectada (encargo 46, recalibrado en el 50 y en el 54). Proyecta los
   * vértices muestreados del modelo con la cámara del viewmodel (`VM_FOV`, `VM_BACK`) y, solo si ocupa más de
   * `HIP_W_MAX`/`HIP_H_MAX` (o del alto de la clase) de la pantalla, encoge el modelo hasta esos límites (sin bajar de
   * `VM_SCALE_MIN`, sin alejarlo); el resto se ve exactamente igual que antes del 46. Las atípicas se alejan antes de
   * encoger (`planAtypicalFit`) y la clase puede pedir una silueta mayor (`hipScale`). El apuntado deshace todo ello
   * (1 en ADS) y el cambio va suavizado, sin saltos. Se usa la silueta real (vértices por pieza) y no las 8 esquinas
   * del AABB del conjunto: esa caja inventa esquinas que el modelo no tiene y en armas largas la culata queda junto a
   * la cámara, con lo que medía varias pantallas y encogía todas. La mano de apoyo sigue al arma (sus anclajes se
   * transforman con el grupo).
   */
  private updateViewScale(dt: number) {
    const m = this.model;
    let target = 1, rawW = 0, rawH = 0;
    if (m && this.vmPts.length) {
      this.viewmodel.updateMatrix(); this.sway.updateMatrix(); m.group.updateMatrix();
      this.vmMat2.multiplyMatrices(this.viewmodel.matrix, this.sway.matrix);
      this.vmOrigin.copy(this.gripOffset).applyQuaternion(this.holder.quaternion).add(this.holder.position).applyMatrix4(this.vmMat2);
      // Cadena hasta la cámara sin la escala del holder: se mide el arma a escala 1 (así el objetivo no depende del
      // encogido del fotograma anterior y el suavizado converge)
      this.vmMat.compose(this.holder.position, this.holder.quaternion, this.vmUnit);
      this.vmMat.premultiply(this.vmMat2).multiply(m.group.matrix);
      for (let i = 0; i < this.vmLocal.length; i++) {
        const l = this.vmLocal[i], p = this.vmPts[i];
        this.vmVec.set(l[0], l[1], l[2]).applyMatrix4(this.vmMat);
        p[2] = this.vmVec.z - VM_BACK;
        if (p[2] >= -0.02) { p[0] = NaN; p[1] = NaN; p[2] = NaN; } // (detrás del plano cercano: no se ve)
        else { p[0] = this.vmVec.x; p[1] = this.vmVec.y; }
      }
      const raw = projectedSize(this.vmPts, VM_FOV, this.camera.aspect, true);
      rawW = raw.w; rawH = raw.h;
      // Armas pequeñas: se acercan/agrandan en cadera hasta un tamaño aparente similar al resto (ADS no cambia).
      const small = apparentEnlarge(raw.w, raw.h, HIP_APPARENT_MIN_W, HIP_APPARENT_MIN_H, HIP_ENLARGE_MAX, HIP_W_MAX, this.anim.p.hipMaxH ?? HIP_H_MAX);
      target = this.hipSol ? small : this.fitScale(raw) * small; // (el encuadre por objetivos ya decide el tamaño: sin encoger)
    }
    this.vmScale = this.snap ? target : this.vmScale + (target - this.vmScale) * Math.min(1, dt * 8);
    // Encargo 54: la clase puede pedir una silueta mayor en cadera (subfusiles, que salían pequeños); `aimScale` la
    // deshace al apuntar, así que ADS no cambia.
    const big = 1 + ((this.anim.p.adsBig ?? 1) - 1) * ease(this.aimT);
    const s = aimScale(this.vmScale * (this.hipSol ? 1 : this.anim.p.hipScale ?? 1), this.aimT) * big;
    // (al apuntar, el pivote del escalado pasa de la empuñadura al punto de mira: sobre la línea de vista, así la mira
    //  no se mueve al agrandar el arma)
    const pivot = this.gripOffset.clone().lerp(this.sightOffset, ease(this.aimT));
    // Encogido anclado en la empuñadura: escala `s` alrededor del pivote (la mano de la empuñadura no se mueve)
    this.anchor.scale.setScalar(s);
    this.anchor.position.copy(pivot).multiplyScalar(1 - s);
    // El fogonazo sigue a la boca con el mismo encogido anclado en la empuñadura
    this.flash.position.copy(pivot).multiplyScalar(1 - s).addScaledVector(this.muzzleOffset, s);
    this.flashLight.position.copy(this.flash.position);
    // Medida final (la que se ve): la misma silueta con la escala aplicada, para capturas y pruebas
    const fin = m && this.vmPts.length ? this.measureAt(s) : { w: 0, h: 0 };
    this.vmFit.w = fin.w; this.vmFit.h = fin.h; this.vmFit.rawW = rawW; this.vmFit.rawH = rawH; this.vmFit.scale = s;
  }

  /** Silueta proyectada (fracción de pantalla, recortada al viewport) con el arma escalada `s` sobre su empuñadura. */
  private measureAt(s: number): { w: number; h: number } {
    if (s === 1) return projectedSize(this.vmPts, VM_FOV, this.camera.aspect, true);
    const ox = this.vmOrigin.x, oy = this.vmOrigin.y, oz = this.vmOrigin.z - VM_BACK;
    while (this.vmScaled.length < this.vmPts.length) this.vmScaled.push([0, 0, 0]);
    for (let i = 0; i < this.vmPts.length; i++) {
      const p = this.vmPts[i], q = this.vmScaled[i];
      if (!Number.isFinite(p[0])) { q[0] = NaN; q[1] = NaN; q[2] = NaN; continue; }
      q[0] = ox + s * (p[0] - ox); q[1] = oy + s * (p[1] - oy); q[2] = oz + s * (p[2] - oz);
    }
    return projectedSize(this.vmScaled, VM_FOV, this.camera.aspect, true);
  }

  /**
   * Mayor escala de cadera que deja la silueta dentro de los límites (el alto puede venir de la clase: encargo 54).
   * `hipScale()` de vmfit da la estimación; el recorte de pantalla no es lineal con la escala (lo que sale de cuadro
   * deja de contar), así que se afina con una búsqueda alrededor de esa estimación; si ni con el suelo cabe, se queda
   * el suelo (normal o duro para las atípicas).
   */
  private fitScale(raw: { w: number; h: number }): number {
    const maxH = this.anim.p.hipMaxH ?? HIP_H_MAX;
    const cabe = (q: { w: number; h: number }) => q.w <= HIP_W_MAX + 1e-6 && q.h <= maxH + 1e-6;
    if (cabe(raw)) return 1;
    // Encargo 54: las atípicas ya se han alejado y convergido en `planAtypicalFit`; aquí solo queda el suelo duro.
    if (this.fitAtypical) return VM_SCALE_FLOOR;
    // Suelo normal (0,82) para todas (encargo 50); solo las atípicas que ya llenan la pantalla sin escalar (Partisan y
    // similares: silueta recortada de lado a lado) siguen encogiéndose hasta un suelo duro (encargo 51).
    const floor = raw.w >= 0.9 || raw.h >= 0.9 ? VM_SCALE_FLOOR : VM_SCALE_MIN;
    const est = Math.min(1, Math.max(floor, hipScale(raw.w, raw.h, floor, HIP_W_MAX, maxH)));
    let lo: number, hi: number;
    if (cabe(this.measureAt(est))) { lo = est; hi = 1; }
    else { lo = floor; hi = est; if (!cabe(this.measureAt(lo))) return floor; }
    for (let i = 0; i < 5; i++) { const mid = (lo + hi) / 2; if (cabe(this.measureAt(mid))) lo = mid; else hi = mid; }
    return lo;
  }

  /**
   * Encargo 54: silueta y anclas (empuñadura y boca) con un ajuste extra de cadera (`dx`, `dy`, `dz` en coordenadas de
   * la cámara, como `AnimInput.fit`) y la escala `s`, medidas con la cámara del arma: el mismo camino que el render,
   * sobre la pose de destino (sin el suavizado del fotograma).
   */
  private probeFit(s: number, dx: number, dy: number, dz: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    const m = this.model!;
    this.viewmodel.updateMatrix(); this.sway.updateMatrix(); m.group.updateMatrix();
    this.vmMat2.multiplyMatrices(this.viewmodel.matrix, this.sway.matrix);
    this.vmMatA.compose(this.vmVec.set(pos.x + dx, pos.y + dy, pos.z + dz), quat, this.vmUnit);
    // (encogido anclado en la empuñadura, como el render: T(g·(1−s)) · S(s))
    this.vmMatB.makeTranslation(this.gripOffset.x * (1 - s), this.gripOffset.y * (1 - s), this.gripOffset.z * (1 - s)).multiply(this.vmMatC.makeScale(s, s, s));
    this.vmMat.copy(this.vmMat2).multiply(this.vmMatA).multiply(this.vmMatB).multiply(m.group.matrix);
    while (this.vmProbe.length < this.vmLocal.length) this.vmProbe.push([0, 0, 0]);
    for (let i = 0; i < this.vmLocal.length; i++) {
      const l = this.vmLocal[i], p = this.vmProbe[i], v = this.vmVec.set(l[0], l[1], l[2]).applyMatrix4(this.vmMat);
      p[2] = v.z - VM_BACK;
      if (p[2] >= -0.02) { p[0] = NaN; p[1] = NaN; p[2] = NaN; } else { p[0] = v.x; p[1] = v.y; }
    }
    const size = projectedSize(this.vmProbe, VM_FOV, this.camera.aspect, true);
    const scr = (v: THREE.Vector3): [number, number] => {
      const q = this.vmVec.copy(v).applyMatrix4(this.vmMat), z = q.z - VM_BACK;
      if (z >= -0.02) return [NaN, NaN];
      const p = projectPoint([q.x, q.y, z], VM_FOV, this.camera.aspect);
      return p ?? [NaN, NaN];
    };
    const grip = scr(m.handles.grip), muzzle = scr(m.muzzle);
    const gripZ = this.vmVec.copy(m.handles.grip).applyMatrix4(this.vmMat).z - VM_BACK;
    return { w: size.w, h: size.h, grip, muzzle, gripZ };
  }

  /**
   * Encargo 54: las atípicas que aun con el suelo de escala no caben (la silueta se corta de lado a lado, como la
   * Partisan 233) se alejan y convergen antes de encogerlas. Se busca el menor alejamiento (z hacia delante de la
   * cámara) que, con la escala del suelo (0,78) y la convergencia de cadera de la clase, deja el alto en el objetivo
   * (≤ 0,56, se apunta a 0,55), conserva 0,40 de ancho y no saca la empuñadura ni la boca de su rango; el
   * desplazamiento lateral devuelve la empuñadura hacia su sitio (alejar la lleva al centro y encogía el cuadro).
   * Se calcula una vez por arma, en cadera, y se aplica con `AnimInput.fit` (se desvanece al apuntar: ADS no cambia).
   */
  private planAtypicalFit(pose: Pose) {
    if (!this.model || !this.vmLocal.length || this.hipSol) return; // (con encuadre por objetivos no hace falta)
    if (this.fitAimed) return;
    if (this.aimT > 0.02 || this.drawIn > 0.02 || this.reloadT > 0 || this.holsterT > 0 || this.sprintT >= 0.05 || this.inspectT > 0 || Math.abs(this.anim.kick) > 0.05) return;
    this.fitAimed = true;
    const raw = { w: this.vmFit.rawW, h: this.vmFit.rawH };
    // (solo las que llenan la pantalla sin escalar: el resto queda exactamente como está desde el encargo 51)
    if (raw.w < 0.9 && raw.h < 0.9) return;
    this.fitAtypical = true;
    const pos = this.vmPosePos.set(pose.pos[0], pose.pos[1], pose.pos[2]), quat = this.vmPoseQ.setFromEuler(this.vmPoseE.set(pose.rot[0], pose.rot[1], pose.rot[2]));
    const s = VM_SCALE_FLOOR, hMax = HIP_H_TALL - 0.002, wMin = HIP_W_MIN + 0.002;
    const base = this.probeFit(s, 0, 0, 0, pos, quat);
    const hh = Math.tan((VM_FOV * Math.PI) / 360), hw = hh * Math.max(1e-4, this.camera.aspect);
    const inR = (v: number, a: number, b: number) => v >= a - 1e-6 && v <= b + 1e-6;
    const gripOK = (p: { grip: [number, number] }) => inR(p.grip[0], 0.72, 0.92) && inR(p.grip[1], 0.78, 0.98);
    const muzzleOK = (p: { muzzle: [number, number] }) => inR(p.muzzle[0], 0.5, 0.62) && inR(p.muzzle[1], 0.45, 0.6);
    const cabe = (p: { w: number; h: number; grip: [number, number]; muzzle: [number, number] }) =>
      p.h <= hMax && p.w >= wMin && p.w <= HIP_W_MAX + 1e-6 && gripOK(p) && muzzleOK(p);
    let best: { d: [number, number, number]; score: number } | null = null;
    for (let dz = -0.02; dz >= -0.45 - 1e-9; dz -= 0.005) {
      // (compensación lateral: cuánto del desvío de la empuñadura se devuelve; 0 = ninguna, 1 = dejarla donde estaba)
      for (const c of [0.5, 0.65, 0.35, 0.8]) {
        let dx = 0, dy = 0, p = this.probeFit(s, 0, 0, dz, pos, quat);
        for (let it = 0; it < 3; it++) {
          const z = Math.max(0.1, -p.gripZ);
          dx += (base.grip[0] - p.grip[0]) * c * 2 * z * hw;
          dy -= (base.grip[1] - p.grip[1]) * c * 2 * z * hh;
          p = this.probeFit(s, dx, dy, dz, pos, quat);
        }
        const score = Math.max(0, p.h - hMax) * 20 + Math.max(0, wMin - p.w) * 20 + Math.max(0, p.w - HIP_W_MAX) * 5
          + (gripOK(p) ? 0 : 1) + (muzzleOK(p) ? 0 : 1);
        if (cabe(p)) { best = { d: [dx, dy, dz], score: 0 }; break; }
        if (!best || score < best.score - 1e-9) best = { d: [dx, dy, dz], score };
      }
      if (best && best.score <= 0) break;
    }
    if (best) this.fit = [best.d[0], best.d[1], best.d[2], 0];
  }

  /**
   * Vértices muestreados de la silueta del modelo en su espacio local (sin el FX del accesorio: su cono/haz mide
   * metros y no es el arma). Se muestrean hasta ~40 por malla: basta para la silueta y evita recorrer todas cada
   * fotograma (el encargo 46 permite medir al equipar y al cambiar de pose; aquí la pose solo mueve los puntos).
   */
  private cacheVmPoints(m: AssembledWeapon) {
    this.vmLocal = []; this.vmPts = []; this.vmScaled = []; this.vmScale = 1;
    m.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(m.group.matrixWorld).invert();
    const v = new THREE.Vector3();
    for (const p of m.parts) {
      if (!p.object.visible) continue;
      p.object.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh || me.visible === false || !me.geometry) return;
        const mat = me.material as THREE.Material | THREE.Material[];
        if (!me.userData.agrupada && (Array.isArray(mat) ? mat[0] : mat)?.visible === false) return;
        const pos = me.geometry.attributes.position;
        const step = Math.max(1, Math.ceil(pos.count / 40));
        for (let i = 0; i < pos.count; i += step) {
          v.fromBufferAttribute(pos, i).applyMatrix4(me.matrixWorld).applyMatrix4(inv);
          this.vmLocal.push([v.x, v.y, v.z]);
        }
      });
    }
    for (let i = 0; i < this.vmLocal.length; i++) this.vmPts.push([0, 0, 0]);
  }

  /**
   * Puños: combo de tres golpes (izquierda, derecha y remate) con un pequeño "imán" que acerca al jugador al blanco
   * si está a pocos metros, como el cuerpo a cuerpo de los shooters rápidos; al esprintar se va directo al remate.
   */
  private fistsInput(dt: number, c: Control) {
    this.fistCd -= dt;
    if (this.punchT > 0) {
      this.punchT += dt;
      if (this.punchT >= this.punchDur) { this.punchT = 0; this.fistCombo.openWindow(); } // ventana de 0,5 s
    } else this.fistCombo.update(dt);
    if (this.fireBuf > 0 && this.fistCd <= 0 && this.equipT <= 0) { // (el siguiente puñetazo, pulsado un instante antes, sale al acabar este)
      this.fireBuf = 0;
      this.punchStep = this.fistCombo.press(c.sprinting);
      this.punchHeavy = this.punchStep === 3;
      this.punchSide = this.strikeIndex % 2 === 0 ? -1 : 1;
      this.strikeIndex = (this.strikeIndex + 1) % 4;
      this.punchDur = this.punchHeavy ? 0.5 : 0.34; this.punchT = 1e-4; this.punchDone = false;
      this.fistCd = this.punchHeavy ? 0.6 : 0.36;
      this.playFx("punos_preparar", this.punchHeavy ? 0.34 : 0.24, this.punchHeavy ? 0.94 : 1.03); // (tarea 7: carga del golpe al empezar)
      this.hooks.onShot?.(true);
      // Imán: si hay un blanco delante a menos de 4 m, embestida corta hacia él
      const eye = this.camera.getWorldPosition(new THREE.Vector3());
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
      let best: { d: number; dir: THREE.Vector3 } | null = null;
      for (const d of this.hooks.dummies()) {
        if (!d.alive) continue;
        const to = d.center.clone().sub(eye).setY(0); const dist = to.length(); to.normalize();
        // (tras una pared no se pega a ciegas: mismo segmento que la granada de tiempo, de la cámara al blanco)
        if (dist < 4.2 && to.dot(fwd) > 0.82 && !segmentBlocked(eye, d.center) && (!best || dist < best.d)) best = { d: dist, dir: to };
      }
      if (best && best.d > 1.3) this.hooks.lunge?.(best.dir, Math.min(best.d - 1.1, this.punchHeavy ? 3 : 2.2));
    }
    // El golpe se resuelve cuando el puño llega al final del recorrido
    if (this.punchT > 0 && !this.punchDone && this.punchT >= this.punchDur * 0.28) { this.punchDone = true; this.punchResolve(); this.recoilYaw += this.punchSide * (this.punchHeavy ? 0.006 : 0.01); if (this.punchHeavy) this.recoil += 0.012; } // (el cuerpo acompaña: la vista gira medio grado con el hombro, también al aire)
  }
  /** Pierna de respaldo (primitivas): solo si el GLB de la bota no está disponible. */
  private proceduralLeg(): THREE.Group {
    // (en el espacio de la pierna: el tobillo en el origen, la espinilla hacia +Z (hacia el jugador), la bota hacia −Z)
    const g = new THREE.Group(), pants = new THREE.MeshStandardMaterial({ color: 0x3e4652, roughness: 0.9 }), boot = new THREE.MeshStandardMaterial({ color: 0x2e2822, roughness: 0.7 });
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 4, 12).rotateX(Math.PI / 2), pants); shin.position.set(0, 0.03, 0.32); g.add(shin);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.068, 0.07, 12).rotateX(Math.PI / 2), boot); cuff.position.set(0, 0.03, 0.06); g.add(cuff);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.2), boot); upper.position.set(0, 0, -0.06); g.add(upper);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 8), boot); toe.scale.set(1, 0.75, 1.1); toe.position.set(0, -0.012, -0.16); g.add(toe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.3), new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.95 })); sole.position.set(0, -0.06, -0.08); g.add(sole);
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.12), new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.9 })); lace.position.set(0, 0.052, -0.04); g.add(lace);
    g.traverse((o) => { o.renderOrder = 9; });
    return g;
  }
  /** Golpe con el arma en la mano: arranca (también con la pulsación de hace un instante), da en el contacto y vuelve. */
  private strikeInput(dt: number, c: Control) {
    this.kickBuf = c.kick ? BUFFER : Math.max(0, this.kickBuf - dt); this.kickCd -= dt;
    if (this.strikeT > 0) {
      this.strikeT += dt;
      if (!this.strikeDone && this.strikeT >= this.strike.hit) { this.strikeDone = true; if (this.meleeHit(STRIKE.reach, STRIKE.dmg, STRIKE.push, false)) { this.hooks.shake?.(0.16); this.recoilYaw += 0.012; } }
      if (this.strikeT >= this.strike.dur) this.strikeT = 0;
      return;
    }
    if (this.kickBuf <= 0 || this.kickCd > 0 || !this.item || !this.model || this.equipT > 0 || this.pending || this.digi || this.superPose || this.gesturing || !this.spec) return;
    // Recargando: con el cargador dentro, la recarga acaba ahí; si no, espera al golpe (y el cambio de cargador empieza otra vez, sin repetir sus efectos)
    if (this.reloadT > 0) {
      if (this.loaded === "mag") this.finishReload();
      else if (seatedAt(this.reloadPhases(), this.keyState()?.track.mag) !== null) { this.reloadT = this.reloadDur; this.reloadDone = 0; this.breakEjected = true; }
    }
    this.strike = strikeOf(tipoManejo(this.spec)); this.strikeT = 1e-4; this.strikeDone = false; this.kickBuf = 0; this.kickCd = STRIKE_CD * this.perks.meleeCd; this.hooks.onSwing?.(); this.burstLeft = 0; this.inspectT = 0; this.fireBuf = 0;
    this.hooks.onShot?.(true); this.airWhoosh(0.9);
  }
  /** Coloca el arma en el golpe girando en la empuñadura (las manos la siguen: sus agarres salen de la posición del arma). */
  private poseStrike() {
    if (this.dropT > 0) { const w = THREE.MathUtils.smoothstep(this.dropT, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(this.dropT, 0.6, DROP.dur)); this.sway.position.add(new THREE.Vector3(0.17, -0.27, 0.12).multiplyScalar(w)); this.sway.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1 * w, -0.55 * w, -0.5 * w, "YXZ"))); }
    if (this.strikeT <= 0) return;
    const o = strikePose(this.strike, this.strikeT), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o[3], o[4], o[5], "YXZ"));
    const pivot = this.gripOffset.clone().applyQuaternion(this.holder.quaternion).add(this.holder.position).applyQuaternion(this.sway.quaternion).add(this.sway.position);
    this.sway.position.sub(pivot).applyQuaternion(q).add(pivot).add(new THREE.Vector3(o[0], o[1], o[2]));
    this.sway.quaternion.premultiply(q);
  }
  /** Patada voladora (habilidad, 28/12): segundos desde que empezó (0 = no). Los golpes y el impulso los lleva main.ts. */ dropT = 0;
  private legs2: THREE.Group | null = null;
  dropkick(): boolean {
    if (this.dropT > 0 || this.kickCd > 0 || this.strikeT > 0 || this.superPose || this.gesturing) return false;
    if (this.reloadT > 0) this.cancelReload(); this.dropT = 1e-4; this.kickBuf = 0; this.kickCd = 1.1; this.burstLeft = 0; this.inspectT = 0; this.fireBuf = 0; this.hooks.onShot?.(true); this.airWhoosh(1); return true;
  }
  /**
   * Las dos piernas (piernas.ts): rodillas al pecho con las espinillas colgando, extensión seca con las suelas por delante,
   * rebote del choque (las rodillas ceden y las puntas vibran) y recogida hacia abajo.
   */
  private dropLegs(dt: number) {
    if (this.dropT > 0) { this.dropT += dt; if (this.dropT >= DROP.dur) this.dropT = 0; }
    if (this.dropT > 0 && !this.legs2) { this.legs2 = new THREE.Group(); for (const s of [1, -1]) { const l = piernaPatada(), g = new THREE.Group(); l.scale.x = s; g.add(l); this.legs2.add(g); } this.camera.add(this.legs2); }
    if (!this.legs2) return; this.legs2.visible = this.dropT > 0 && !this.hidden; if (!this.legs2.visible) return;
    this.legs2.children.forEach((g, i) => {
      // (la derecha va un pelo por delante: dos piernas clavadas a la vez parecen una pieza)
      const s = i ? -1 : 1, t = this.dropT - (i ? 0.018 : 0), ss = THREE.MathUtils.smoothstep, sube = ss(t, 0, 0.12), da = ss(t, 0.09, DROP.hit) ** 1.5, va = ss(t, 0.42, DROP.dur), c = Math.max(0, t - DROP.hit), choque = t > DROP.hit ? Math.exp(-c * 11) : 0, vibra = choque * Math.sin(c * 75);
      const cede = 0.085 * choque * Math.min(1, c * 22), x = 0.15 - 0.045 * da + 0.03 * va, y = -1.05 + 0.42 * sube + 0.42 * da - 0.02 * vibra - 0.85 * va, z = -0.46 - 0.36 * da + cede + 0.22 * va; g.scale.setScalar(1.1);
      g.position.set(s * x, y + (i ? -0.012 : 0), z); g.rotation.set(-0.75 * sube + 1.12 * da + 0.12 * cede / 0.085 - 0.8 * va, s * (0.05 + 0.05 * da), -s * (0.1 + 0.03 * vibra), "YXZ");
      const b = g.getObjectByName("mov_tobillo"); if (b) b.rotation.x = 0.22 * (1 - da) - 0.14 * da + 0.12 * choque + 0.06 * vibra;
    });
  }
  /** Patada: solo sin arma en la mano (con arma, `strikeInput`). */
  private kickInput(dt: number) {
    if (this.kickBuf > 0 && !this.item && !this.pending && this.kickCd <= 0 && this.kickT <= 0 && this.equipT <= 0) {
      this.kickBuf = 0; this.kickT = 1e-4; this.kickDone = false; this.kickCd = 0.85 * this.perks.meleeCd; this.hooks.onSwing?.(); this.hooks.onShot?.(true);
      this.airWhoosh(0.9);
    }
    const DUR = 0.55;
    // (el impacto se resuelve en el contacto del gesto —35 % de la acción—, no al final del anticipo)
    if (this.kickT > 0) { this.kickT += dt; if (!this.kickDone && this.kickT >= DUR * 0.35) { this.kickDone = true; this.meleeHit(2.5, 55, 2.4, true); } if (this.kickT >= DUR) this.kickT = 0; }
    // Pierna: bota GLB (Blender, mismo estilo que los guantes V2) con la caña hasta la rodilla y pivote de tobillo;
    // la pierna procedural de antes queda como respaldo si el modelo no carga.
    if (!this.leg) {
      const root = new THREE.Group(); root.visible = false; this.camera.add(root); this.leg = root;
      root.add(this.proceduralLeg());
      const attach = (m: THREE.Group | null) => {
        if (!m || this.leg !== root) return;
        root.clear();
        root.add(m);
        this.bootAnkle = m.getObjectByName("mov_tobillo") ?? null;
      };
      const now = bootModelNow();
      if (now) attach(now);
      else if (!this.bootRequested) { this.bootRequested = true; void loadBootModel().then(attach); }
    }
    const k = this.kickT > 0 ? this.kickT / DUR : 0, cur = k > 0 ? kickCurve(k) : { drive: 0, snap: 0, toe: 0 };
    const { drive, snap, toe } = cur;
    this.leg.visible = k > 0 && !this.hidden;
    // (la pierna apunta hacia abajo con la bota abajo; al patear gira hacia delante y sube hasta el centro de la vista)
    // Anticipo: la pierna carga atrás y abajo (drive negativo) antes de subir; después la rodilla sube y la espinilla
    // estira con un overshoot corto en el contacto; la vuelta es más lenta y asienta sin salto al desaparecer.
    this.leg.position.set(
      0.24 - 0.10 * drive,
      -0.85 + 0.64 * drive - 0.02 * snap,
      -0.30 - 0.46 * drive - 0.05 * snap);
    // (la bota sube hacia el centro y se aleja lo justo para que se lea entera: el tobillo queda por delante de la rodilla)
    this.leg.rotation.set(-1.05 + 1.80 * drive + 0.10 * toe, -0.05 - 0.20 * drive, 0.12 + 0.10 * drive - 0.04 * toe);
    // (tobillo: flexiona la bota —dorsiflexión al cargar, extensión al contacto—; el modelo trae el pivote `mov_tobillo`)
    if (this.bootAnkle) this.bootAnkle.rotation.x = 0.55 * (1 - Math.max(0, snap)) - 0.40 * Math.max(0, snap);
    // (la bota se acerca un poco al extender —lectura en primera persona— sin que la espinilla cruce la cámara)
    this.leg.scale.setScalar(1 + 0.16 * Math.max(0, drive)); this.dropLegs(dt);
  }
  /** Golpe cuerpo a cuerpo genérico (con el arma o patada): rayos en abanico delante de la cámara. Devuelve si dio. */
  private meleeHit(reach: number, dmg: number, push: number, kick: boolean): boolean {
    const eye = this.camera.getWorldPosition(new THREE.Vector3()), q = this.camera.getWorldQuaternion(new THREE.Quaternion());
    this.meleeProp(eye, q, reach);
    const targets = this.hooks.dummies().filter((d) => d.alive).flatMap((d) => d.hitboxes);
    for (const [ox, oy] of [[0, 0], [0.1, 0], [-0.1, 0], [0, -0.12], [0, 0.08]]) {
      const dir = new THREE.Vector3(ox, oy, -1).normalize().applyQuaternion(q);
      this.ray.set(eye, dir); this.ray.far = reach;
      const hit = this.ray.intersectObjects(targets, false)[0]; if (!hit) continue;
      if (segmentBlocked(eye, hit.point)) continue; // (pared entre la cámara y el contacto: el golpe no la cruza)
      const d = hit.object.userData.dummy as Dummy, zone = hit.object.userData.zone as Zone, alive = d.alive;
      const mm = this.item ? this.fx?.meleeMult() ?? 1 : 1; dmg *= mm * this.perks.melee; push *= Math.sqrt(mm) * this.perks.meleePush; // (culatazo rápido y habilidades)
      this.hooks.onHit(d, zone, hit.point, dmg, null, false, true);
      d.push(dir.clone().setY(0).normalize(), push);
      if (settings.impactFx) {
        const material = impactMaterial({ metal: (zone === "head" && d.helmeted) || (zone === "body" && d.armored && !d.mech), zone, robot: d.mech });
        this.impactFx(hit.point, material, undefined, false, dir.clone().negate(), 10);
      }
      this.hitmarker = 0.15;
      // (tarea 7: patada del pack; con arma, el culatazo de siempre)
      if (kick) this.playFx("patada", 0.7); else { const l = soundManifest?.efectos.melee_culatazo; if (l?.length) playSample(sample(l[0]), 0.7, 1); }
      if (alive && !d.alive) { this.killmarker = 0.35; this.hitSound("kill"); this.fx?.meleeKill(); this.hooks.onMelee?.(d); this.hooks.onKill?.(d); } else this.hitSound(d.impactSound(zone));
      this.recoil += 0.03; return true;
    }
    return false;
  }
  /** Golpes a objetos del escenario que reaccionan (saco de boxeo, asistente, drones): llevan `userData.onShot`. */
  private meleeProp(eye: THREE.Vector3, q: THREE.Quaternion, reach: number) {
    this.ray.set(eye, new THREE.Vector3(0, 0, -1).applyQuaternion(q)); this.ray.far = reach;
    const hit = solidFirst(this.ray.intersectObjects(this.world, true));
    if (hit) (hit.object.userData.onShot as ((p: THREE.Vector3) => void) | undefined)?.(hit.point);
  }
  private punchResolve() {
    const eye = this.camera.getWorldPosition(new THREE.Vector3()), q = this.camera.getWorldQuaternion(new THREE.Quaternion());
    const step = this.punchStep, heavy = step === 3;
    this.meleeProp(eye, q, heavy ? 2.6 : 2.2);
    const targets = this.hooks.dummies().filter((d) => d.alive).flatMap((d) => d.hitboxes);
    const reach = heavy ? 2.6 : 2.2;
    for (const [ox, oy] of [[0, 0], [0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08]]) {
      const dir = new THREE.Vector3(ox, oy, -1).normalize().applyQuaternion(q);
      this.ray.set(eye, dir); this.ray.far = reach;
      const hit = this.ray.intersectObjects(targets, false)[0]; if (!hit) continue;
      if (segmentBlocked(eye, hit.point)) continue; // (pared entre la cámara y el contacto: el puñetazo no la cruza)
      const d = hit.object.userData.dummy as Dummy, zone = hit.object.userData.zone as Zone, crit = zone === "head";
      // Cuerpo a cuerpo de emergencia (como en los shooters rápidos): no compite con un arma
      const dmg = fistDamage(20, step) * this.perks.melee * (crit ? 1.25 : 1);
      const alive = d.alive;
      this.hooks.onHit(d, zone, hit.point, dmg, null, crit, true);
      d.push(dir.clone().setY(0).normalize(), fistPush(step));
      if (crit) this.critmarker = 0.15; else this.hitmarker = 0.12;
      // (sin destellos: solo hitmarker; sonido distinto por golpe y el remate más fuerte y grave)
      this.playFx(step === 1 ? "punos_gancho_izq" : step === 2 ? "punos_gancho_der" : "punos_uppercut", heavy ? 0.72 : 0.5, step === 2 ? 1.04 : heavy ? 0.95 : 1);
      this.playFx("punos_golpe_carne", heavy ? 0.55 : 0.4);
      this.punchThump(step);
      if (alive && !d.alive) { this.killmarker = 0.35; this.hitSound("kill"); this.fx?.meleeKill(); this.hooks.onMelee?.(d); this.hooks.onKill?.(d); } else this.hitSound(d.impactSound(zone));
      // sacudida de impacto; el remate da un golpe de cámara corto y seco
      this.recoil += heavy ? 0.055 : 0.014; this.recoilYaw += (Math.random() - 0.5) * (heavy ? 0.028 : 0.01);
      return;
    }
    this.airWhoosh(heavy ? 1 : 0.75); // golpe al aire: barrido de aire (no el filo de un cuchillo)
    this.playFx("punos_golpe", heavy ? 0.4 : 0.25, heavy ? 0.95 : 1.1);
  }
  /** Pose de los puños en guardia (espacio de la cámara) y animación del golpe, del esprint y de sacarlos. */
  /** Antebrazo de cada punyo en reposo (indice 0 = izquierdo), para que al correr la muneca no baile. */
  private restFore: (THREE.Vector3 | null)[] = [null, null];
  private updateFists(dt: number) {
    this.fistTime += dt;
    const tm = this.fistTime, sp = ease(this.fistStride), wk = this.walkT; this.fistRun += dt * (11.5 * sp + 7.5 * wk); // zancada al correr; vaivén más corto al andar
    const raise = this.equipDur > 0 ? ease(1 - this.equipT / this.equipDur) : 1;
    const breathe = Math.sin(tm * 1.7) * 0.006;
    const k = this.punchT > 0 ? this.punchT / this.punchDur : 0;
    const hit = this.punchT > 0 ? punchPhase(this.punchStep, k) : null, ext = hit?.ext ?? 0;
    const fist = (side: 1 | -1): HandPose => {
      // Guardia como los puños de Garry's Mod (02/12-d, referencia del usuario): el antebrazo entra en diagonal desde
      // la esquina inferior de su lado (codo hacia fuera) y el puño sigue esa línea hacia arriba y hacia dentro, con el
      // dorso del guante hacia la cámara y el pulgar recogido debajo. La mano va ANCLADA: su pose es exacta y el
      // antebrazo y el hombro se acomodan a ella (sin anclar, la IK decidía el codo y el puño quedaba doblado o
      // vertical, «una cosa torcida»). Cerca y algo más grande que antes («se ven pequeños y finos»).
      const base = new THREE.Vector3(side * 0.19, -0.11 + breathe - 0.3 * (1 - raise) + (side > 0 ? 0.006 : 0), -0.36);
      // (02/12, nota del usuario «al correr la animación se vuelve loca»: el vaivén solo sube/baja y abre un poco)
      const run = Math.sin(this.fistRun + (side > 0 ? 0 : Math.PI)); // un puño adelante mientras el otro va atrás
      const heave = 0.5 + 0.5 * Math.cos(this.fistRun * 2); // dos pisadas por zancada: el cuerpo baja en cada apoyo
      // (la guardia se mantiene visible: al esprintar sube ~2 cm en vez de hundirse fuera de pantalla)
      base.z -= 0.022 * wk * run; base.y += (0.010 + 0.010 * run - 0.006 * heave) * wk; base.x += side * 0.004 * wk; // (al andar, como estaba)
      // Deslizándose: la izquierda se abre y baja hacia el suelo para el equilibrio; la derecha se queda en guardia, más recogida
      if (this.slideA > 0.001) base.add((side < 0 ? new THREE.Vector3(-0.055, -0.062, 0.02) : new THREE.Vector3(-0.045, 0.026, 0.012)).multiplyScalar(this.slideA));
      const hitting = this.punchT > 0 && side === this.punchSide;
      if (hit && !hitting) base.set(base.x - side * 0.018 * ext, base.y + 0.014 * ext, base.z + 0.035 * ext - 0.02 * hit.wind); // (la otra se recoge hacia la barbilla mientras el tronco gira)
      const pose = tuneFist(side, { pos: base, orient: handBasis(new THREE.Vector3(-side * FIST_DIR[0], FIST_DIR[1], FIST_DIR[2]), new THREE.Vector3(side * FIST_BACK[0], FIST_BACK[1], FIST_BACK[2])), curl: fistCurl(side), thumbTurn: 0.6, thumbSwing: 0.4, anchored: true, girth: 1.08, handScale: ARMS_V2 ? 1.24 : 1.28, fore: new THREE.Vector3(side * FIST_FORE[0], FIST_FORE[1], FIST_FORE[2]) }, hitting ? hit : null);
      // Segundo par en arco. El hombro acompaña sin alterar el daño del combo.
      if (hit && hitting && (this.strikeIndex === 3 || this.strikeIndex === 0)) {
        const arc = Math.sin(Math.PI * ext);
        pose.pos.x += side * (0.054 * arc + 0.018 * hit.wind);
        pose.pos.y += 0.031 * ext - 0.024 * hit.back;
      }
      // Al correr la mano sube, baja y avanza: el antebrazo conserva el angulo del reposo y el brazo va de una pieza
      const rest = this.restFore[side > 0 ? 1 : 0], stride = Math.min(1, sp + wk);
      if (!hitting && rest && stride > 0) { pose.foreDir = rest.clone(); pose.foreMix = Math.min(1, stride * 3); }
      // Carrera (28/12): braceo de corredor. El codo va doblado y pivota en el hombro; el antebrazo sube al frente y se cierra
      // hacia el centro, y baja y se esconde al ir atrás. Mano y antebrazo son una sola pieza: antes solo se movía la mano,
      // el antebrazo se quedaba vertical y la muñeca se partía en «cuello de cisne».
      const rk = sp * (1 - (hitting ? 1 : 0)) * (1 - this.slideA) * raise;
      if (rk > 0.001) {
        const u = 0.5 + 0.5 * run, L = THREE.MathUtils.lerp, e = L(0.22, 1.02, u), y = L(0.06, 0.42, u);
        const dir = new THREE.Vector3(-side * Math.sin(y) * Math.cos(e), Math.sin(e), -Math.cos(y) * Math.cos(e));
        const at = new THREE.Vector3(side * L(0.235, 0.2, u), L(-0.385, -0.35, u) + 0.012 * heave + breathe, L(0, -0.19, u)).addScaledVector(dir, 0.335);
        pose.orient = pose.orient.clone().slerp(handBasis(dir, new THREE.Vector3(side * 0.72, 0.3, 0.62)), rk); pose.pos.lerp(at, rk);
        pose.foreDir = (pose.foreDir ?? dir).clone().lerp(dir, rk).normalize(); pose.foreMix = 1;
      }
      return pose;
    };
    // Gesto de equipamiento/granada sobre la mano libre (también sin arma equipada)
    const gk = this.gesture.kind, gc = this.gesture.curve(), fl = fist(-1), fr = fist(1);
    const left = gk && gc && this.gesture.side === -1 ? this.gestureHand(fl, -1, gc, gk) : fl;
    const right = gk && gc && this.gesture.side === 1 ? this.gestureHand(fr, 1, gc, gk) : fr;
    // (esprint: los hombros acompañan la zancada —traslado lateral corto y bajada en cada pisada— sin abrir los codos)
    const swayK = Math.min(1, sp + 0.55 * wk);
    const sway = 0.01 * Math.sin(this.fistRun) * swayK, bounce = 0.008 * (0.5 + 0.5 * Math.cos(this.fistRun * 2)) * swayK;
    const hL = this.helmetEqHand(this.v2Clean(left), -1), hR = this.helmetEqHand(this.v2Clean(right), 1);
    this.arms.update({ right: hR!, left: this.helmetLeft(hL), dt, shoulder: new THREE.Vector3(sway - this.punchSide * 0.041 * ext, -bounce, -0.085 * ext + 0.03 * (hit?.wind ?? 0)) });
    if (sp < 0.02 && wk < 0.02 && this.punchT <= 0 && !gk) this.restFore = [this.arms.foreAxis(-1), this.arms.foreAxis(1)];
  }
  /** El cargador vacío cae al suelo (copia del real, con física simple como los casquillos). */
  private dropMag() {
    const src = this.mag!.object; src.updateMatrixWorld(true);
    const c = src.clone(true); src.matrixWorld.decompose(c.position, c.quaternion, c.scale);
    c.traverse((o) => { o.renderOrder = 0; });
    this.scene.add(c);
    const camQ = this.camera.getWorldQuaternion(new THREE.Quaternion());
    this.casings.push({ mesh: c, vel: new THREE.Vector3(-0.2, -0.6, 0.15).applyQuaternion(camQ), spin: new THREE.Vector3(2 + Math.random() * 3, Math.random(), 3 + Math.random() * 3), t: 4 });
  }
  /** Centro de la cara trasera del tambor, en coordenadas del arma (por la caja de sus mallas, en su propio espacio). */
  private cylFace(cyl: THREE.Object3D, gun: THREE.Object3D): THREE.Vector3 | null {
    let box = this.cylBox.get(cyl);
    if (!box) {
      cyl.updateMatrixWorld(true); const inv = cyl.matrixWorld.clone().invert(); box = new THREE.Box3();
      cyl.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (!g) return; if (!g.boundingBox) g.computeBoundingBox(); box!.union(g.boundingBox!.clone().applyMatrix4(o.matrixWorld.clone().premultiply(inv))); });
      if (box.isEmpty()) return null; this.cylBox.set(cyl, box);
    }
    const c = box.getCenter(new THREE.Vector3()); c.x = box.min.x;
    cyl.updateMatrixWorld(true); return gun.worldToLocal(cyl.localToWorld(c));
  }
  /** Cargador rápido del revólver y cartucho de escopeta en la mano izquierda, en las fases en que se llevan. */
  private updateInHand(m: AssembledWeapon, ph: Phase | null, style: string) {
    if (!this.inHand) {
      const loader = new THREE.Group();
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.016, 8), new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.5 })); knob.position.y = -0.012; loader.add(knob);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.006, 12), new THREE.MeshStandardMaterial({ color: 0x2a2b2e, metalness: 0.5, roughness: 0.4 })); loader.add(disc);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; const rd = new THREE.Mesh(casingGeo.small, brassMat); rd.position.set(Math.cos(a) * 0.011, 0.012, Math.sin(a) * 0.011); loader.add(rd); }
      loader.rotation.z = -Math.PI / 2; // las balas apuntan hacia la boca (+X del arma)
      const bala = this.spec?.type === "revolver", shell = new THREE.Mesh(bala ? casingGeo.small : casingGeo.shell, bala ? brassMat : shellMat); shell.rotation.z = -Math.PI / 2; if (bala) shell.scale.setScalar(0.8);
      this.inHand = { loader, shell };
    }
    const { loader, shell } = this.inHand;
    if (loader.parent !== m.group) { m.group.add(loader, shell); }
    loader.visible = shell.visible = false;
    if (!ph) return;
    const h = m.handles;
    if (style === "cylinder" && ph.id === "load" && ph.t > 0.45) {
      const cyl = this.mag ? this.mag.object.position.clone().sub(this.mag.base) : new THREE.Vector3();
      const atCyl = h.magwell.clone().add(cyl), pouch = h.magwell.clone().add(new THREE.Vector3(-0.02, -0.25, 0.04));
      loader.position.copy(pouch.lerp(atCyl, ease(Math.min(1, (ph.t - 0.45) / 0.4)))).add(new THREE.Vector3(-0.012, 0, -0.03));
      loader.visible = true;
    } else if (style === "shells" && ph.id === "shell" && ph.t < 0.6) {
      const pouch = h.magwell.clone().add(new THREE.Vector3(-0.02, -0.25, 0.04));
      shell.position.copy(pouch.lerp(h.magwell, ease(Math.min(1, ph.t / 0.5)))).add(new THREE.Vector3(0.012, 0.004, -0.028));
      shell.visible = true;
    }
  }
  /** Cartucho sujeto por el culote entre las yemas: sigue la línea de los dedos y, al llegar a la recámara, se alinea con el cañón. */
  private holdShell(m: AssembledWeapon, shell: THREE.Mesh) {
    m.group.updateWorldMatrix(true, false); const at = m.group.worldToLocal(PINZA), dir = SHELL_FWD.clone().transformDirection(this.camera.matrixWorld).transformDirection(m.group.matrixWorld.clone().invert());
    const near = 1 - THREE.MathUtils.smoothstep(at.distanceTo(this.breakAction ? this.hinge : m.handles.magwell), 0.05, 0.14);
    dir.lerp(EJE_X, near).normalize(); shell.quaternion.setFromUnitVectors(EJE_Y, dir); shell.position.copy(at).addScaledVector(dir, this.spec?.type === "revolver" ? 0.009 : 0.026);
  }
  /** Basculante abierta: las vainas saltan hacia atrás desde la recámara. */
  private ejectShells(n: number) {
    const m = this.model; if (!m) return;
    const camQ = this.camera.getWorldQuaternion(new THREE.Quaternion());
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(casingGeo.shell, shellMat); mesh.position.copy(m.group.localToWorld(this.hinge.clone().add(new THREE.Vector3(0.01, 0.015, (i - 0.5) * 0.02))));
      this.scene.add(mesh);
      this.casings.push({ mesh, vel: new THREE.Vector3(0.3 + (i - 0.5) * 0.4, 2.2 + Math.random() * 0.4, 1.4).applyQuaternion(camQ), spin: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12), t: 2.5 });
    }
    const l = soundManifest?.efectos.casquillo; if (l?.length) playSample(sample(l[0]), 0.3, 0.8, audio().currentTime + 0.4);
  }
  /** Casquillo expulsado por la ventana del cajón, con física simple. */
  private ejectCasing() {
    const s = this.spec!; const m = this.model; if (!m || s.type === "revolver" || this.breakAction) return; // (la basculante expulsa al abrirla)
    const kl = claseDe(s), big = kl === "sniper" || kl === "shotgun";
    const port = m.group.localToWorld(this.puerto?.position.clone() ?? m.handles.charge.clone().add(new THREE.Vector3(0.02, -0.01, 0)));
    const camQ = this.camera.getWorldQuaternion(new THREE.Quaternion());
    const vel = new THREE.Vector3(1.6 + Math.random() * 0.6, 1.2 + Math.random() * 0.6, 0.4).applyQuaternion(camQ);
    // (el sonido ya no se programa a un tiempo fijo: suena al botar en el suelo, ver onCasingBounce en `combat`)
    this.combat.casing(port, vel, kl === "shotgun" ? "shell" : big ? "big" : "small", 18, this.hooks.floorY?.() ?? 0);
  }
  private updateCasings(dt: number) {
    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i]; c.t -= dt;
      c.vel.y -= 9.8 * dt; c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.spin.x * dt; c.mesh.rotation.y += c.spin.y * dt; c.mesh.rotation.z += c.spin.z * dt;
      const piso = (c.piso ??= sueloBajo(c.mesh.position)) + 0.01; if (c.mesh.position.y < piso) { c.mesh.position.y = piso; c.vel.multiplyScalar(0.35); c.vel.y = Math.abs(c.vel.y) * 0.5; c.spin.multiplyScalar(0.5); }
      if (c.t <= 0) { this.scene.remove(c.mesh); this.casings.splice(i, 1); }
    }
  }

  /** Manos: la derecha en la empuñadura; la izquierda en el guardamanos o siguiendo la fase de recarga / corredera. */
  // ---------- Tarea 13: animación por poses clave (vmpose.ts + vmtracks.ts) ----------
  /** Acción que anima ahora una pista de poses clave, con su progreso (0..1); null = la animación procedural de antes. */
  private keyState(): Gun["keyed"] {
    const s = this.spec; if (!s || !this.model) return null;
    if (!this.digi && ((this.reloadT > 0 && this.strikeT <= 0) || this.poseOverride?.reload != null)) {
      // (recargas especiales con su propio estilo —escopetas de cartuchos, basculantes, portilla— siguen como estaban)
      const st = this.anim.reloadOverride?.style;
      if (st === "shells") { this.shellTrack ??= shotgunShells(this.anim.reloadOverride!.phases!); return { action: "reload", t: this.reloadProg, track: this.shellTrack }; }
      if (st === "break") { this.shellTrack ??= breakAction(this.anim.reloadOverride!.phases!); return { action: "reload", t: this.reloadProg, track: this.shellTrack }; }
      if (st === "gate") { this.shellTrack ??= gateRounds(this.anim.reloadOverride!.phases!); return { action: "reload", t: this.reloadProg, track: this.shellTrack }; }
      if (st && st !== "mag") return null;
      if (this.palanca && !this.tacReload) { const v = this.magArriba ? topMagEmpty : trackFor(s.type, "reloadEmpty"); if (v) return { action: "reload", t: this.reloadProg, track: conPalanca(v, VIAJE_PALANCA) }; }
      if (!this.palanca && s.type === "sniper" && (s.fireMode === "bolt" || !this.tacReload) &&
          chargeSide(s.parts[0].from, s.fireMode === "bolt", this.model.handles.charge.z) === "right")
        return { action: "reload", t: this.reloadProg, track: this.tacReload ? precisionTac : precisionRight };
      if (this.magArriba) return { action: "reload", t: this.reloadProg, track: this.tacReload ? topMag : topMagEmpty };
      const tr = (!this.tacReload ? trackFor(s.type, "reloadEmpty") : null) ?? trackFor(s.type, "reload");
      return tr ? { action: "reload", t: this.reloadProg, track: tr } : null;
    }
    this.shellTrack = null;
    if (this.inspectIn !== null && s.type === "revolver" && this.actionOf?.(s) === "revolver_simple")
      return { action: "inspect", t: this.inspectIn, track: gateInspect };
    if (this.inspectIn !== null) { const tr = inspectionFor(s.type, this.alternateInspect); return tr ? { action: "inspect", t: this.inspectIn, track: tr } : null; }
    if (this.drawIn > 0) { const tr = trackFor(s.type, "draw"); return tr ? { action: "draw", t: 1 - this.drawIn, track: tr } : null; }
    return null;
  }
  /** Suma la pose del arma de la pista (desplazamiento en la cámara y giro con pivote en la empuñadura) y la corredera. */
  private applyKeyedGun(ks: NonNullable<Gun["keyed"]>, pose: Pose) {
    if (ks.track.gun) {
      const o = (ks.track.suave ? sampleCurva : sampleVec)(ks.track.gun, ks.t, [0, 0, 0, 0, 0, 0] as Gun6);
      const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.rot[0], pose.rot[1], pose.rot[2]));
      pose.rot[0] += o[3]; pose.rot[1] += o[4]; pose.rot[2] += o[5];
      const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.rot[0], pose.rot[1], pose.rot[2]));
      // (gira alrededor de la mano derecha: la muñeca mueve el arma, no el centro del modelo)
      const d = this.gripOffset.clone().applyQuaternion(q0).sub(this.gripOffset.clone().applyQuaternion(q1));
      pose.pos[0] += o[0] + d.x; pose.pos[1] += o[1] + d.y; pose.pos[2] += o[2] + d.z;
    }
    if (this.palanca) { if (ks.action === "reload" && ks.track.slide) this.palancaK = cierre(ks.track.slide, ks.t); }
    else if (ks.action === "reload" && this.spec?.type === "sniper") {
      const manual = this.spec.fireMode === "bolt";
      pose.parts.charging = manual || !this.tacReload ? this.anim.p.reload.rackTravel * reloadStroke(ks.t, manual).pull : 0;
    } else if (ks.track.slide) {
      const v = ks.action === "reload" ? cierre(ks.track.slide, ks.t) : sampleNum(ks.track.slide, ks.t), p = this.anim.p;
      if ((this.spec?.type === "pistol" || p.cycle.part === "pump") && p.cycle.part) pose.parts[p.cycle.part] = p.cycle.travel * v;
      else if (p.reload.rackPart) pose.parts[p.reload.rackPart] = Math.max(pose.parts[p.reload.rackPart], p.reload.rackTravel * v);
    }
  }
  /** Cargador encima del cajón (caja superior o plato): la recarga va por arriba. */ private magArriba = false;
  /** Cargador según la pista: en su sitio, en el brocal desplazado, en la mano (lo coloca `keyedLeft`) u oculto; al pasar
   *  del brocal a oculto (recarga en vacío) se suelta el viejo y cae. */
  private applyKeyedMag(ks: Gun["keyed"]) {
    const mg = this.mag;
    if (!mg || !ks?.track.mag || this.spec?.type === "revolver") { this.keyMagPrev = "seat"; this.keyMagOut = 0; this.keyMagHand = false; return; }
    const st = sampleMag(ks.track.mag, ks.t);
    if (ks.action === "reload" && st.mode === "well") st.out = Math.max(0, st.out + muelleMag(ks.track.mag, ks.t));
    if (this.keyMagPrev === "well" && st.mode === "hide" && this.keyMagOut > 0.02) this.dropMag();
    mg.object.visible = st.mode !== "hide";
    mg.object.position.copy(mg.base);
    if (st.mode === "well") mg.object.position.y += this.magArriba ? st.out : -st.out;
    this.keyMagPrev = st.mode; this.keyMagOut = st.out; this.keyMagHand = st.mode === "hand";
  }
  /** Vainas del tambor del revólver: caen del tambor abierto. */
  private ejectRounds(n: number) {
    const m = this.model; if (!m) return;
    const camQ = this.camera.getWorldQuaternion(new THREE.Quaternion());
    const at = this.mag ? this.mag.object.position.clone() : m.handles.magwell.clone();
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(casingGeo.small, brassMat); mesh.position.copy(m.group.localToWorld(at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.02, (Math.random() - 0.5) * 0.02))));
      this.scene.add(mesh);
      this.casings.push({ mesh, vel: new THREE.Vector3(-0.3 + Math.random() * 0.4, -0.4 - Math.random() * 0.6, 0.2 + Math.random() * 0.3).applyQuaternion(camQ), spin: new THREE.Vector3(Math.random() * 14, Math.random() * 14, Math.random() * 14), t: 2.5 });
    }
    const l = soundManifest?.efectos.casquillo; if (l?.length) playSample(sample(l[0]), 0.35, 1.1, audio().currentTime + 0.35);
  }
  /** Mano izquierda de la pista: mezcla las dos poses clave del tramo (anclas del arma o de la cámara). */
  private keyedLeft(ks: NonNullable<Gun["keyed"]>, rest: HandPose | null, m: AssembledWeapon, toCam: (p: THREE.Vector3) => THREE.Vector3, hq: THREE.Quaternion, sup: THREE.Vector3): HandPose | null {
    const sl = sampleLeft(ks.track.left, ks.t); if (!sl) return rest;
    // (19-12, nota de prueba «la mano agarra el arma desde arriba al inspeccionar»): en un tramo que solo pide la mano
    //  en reposo, la mano sigue en su apoyo del arma y debe ir ANCLADA. La pose rehecha aquí perdía `support`/`anchored`,
    //  el IK la trataba como suelta (reachBack + retirada) y al rolar el arma se despegaba ~16 cm hacia arriba.
    const plain = (L: LeftKey) => L.at === "rest" && !L.off && !L.offW && !L.dir && !L.hand;
    // (también el reposo desplazado SOBRE el arma —bombeo: la mano tira del guardamanos 8,5 cm atrás—: sigue en el arma)
    const onGun = (L: LeftKey) => L.at === "rest" && !L.off && !L.dir && !L.hand;
    if (rest && plain(sl.a) && plain(sl.b)) return { ...rest, anchored: true };
    // (sin mano de apoyo en reposo —pistola a una mano—, su «reposo» es fuera de cuadro, abajo a la izquierda)
    const restP: HandPose = rest ?? { pos: V(-0.24, -0.5, -0.18), orient: hq.clone().multiply(GRIPS.grab.q), curl: SHAPES.relax };
    const h = m.handles;
    const magOff = this.mag ? this.mag.object.position.clone().sub(this.mag.base) : new THREE.Vector3();
    const anchor = (a: LeftKey["at"]): THREE.Vector3 | null => {
      switch (a) {
        case "magwell": return h.magwell.clone();
        case "mag": case "cyl": if (this.anim.reloadOverride?.style === "gate" && this.mag) { const c = this.cylFace(this.mag.object, m.group); if (c) return c; } // (portilla: la cara de atrás del tambor)
          return h.magwell.clone().add(magOff);
        case "support": {
          // (basculante: el guardamanos gira con los cañones sobre la bisagra, y la mano con él)
          if (!this.breakParts.length || !this.breakAng) return sup.clone();
          const d = sup.clone().sub(this.hinge), c = Math.cos(this.breakAng), sn = Math.sin(this.breakAng);
          return new THREE.Vector3(this.hinge.x + d.x * c - d.y * sn, this.hinge.y + d.x * sn + d.y * c, sup.z);
        }
        case "charge": {
          if (this.spec?.type !== "sniper" || this.palanca) return h.charge.clone();
          const id = this.spec.parts[0].from, side = chargeSide(id, false, h.charge.z);
          return chargePoint(id, h.charge, side, m.parts.find(p => p.role === "receiver")?.object).add(V(0, side === "top" ? 0.027 : 0, -0.024));
        }
        case "slide": return h.charge.clone();
        case "grip": return h.grip.clone();
        case "muzzle": return m.muzzle.clone();
        default: return null;
      }
    };
    const resolve = (L: LeftKey): HandPose => {
      let pos: THREE.Vector3;
      if (L.at === "rest") { pos = restP.pos.clone(); if (L.offW) pos.add(V(...L.offW).applyQuaternion(hq)); }
      else if (L.at === "cam") pos = new THREE.Vector3();
      else { const a = anchor(L.at)!; if (L.offW) a.add(V(...L.offW)); pos = toCam(a); }
      if (L.off) pos.add(V(...L.off));
      const orient = L.dir ? hq.clone().multiply(handBasis(V(...L.dir), V(...(L.up ?? [-0.3, 0.8, 0.5]))))
        : L.at === "rest" ? restP.orient.clone()
        : handBasis(toCam(h.grip).sub(pos).lengthSq() > 1e-6 ? toCam(h.grip).sub(pos) : V(1, 0, -0.5), V(-0.3, 0.8, 0.5));
      const curl = L.hand ? SHAPES[L.hand] : L.at === "rest" ? restP.curl : SHAPES.grab;
      return { pos, orient, curl };
    };
    const corta = this.spec?.type === "pistol" || this.spec?.type === "revolver", enArma = (L: LeftKey) => (L.at === "rest" ? !!rest && onGun(L) : L.at !== "cam");
    const A = resolve(sl.a), B = resolve(sl.b), k = sl.k;
    const out: HandPose = {
      pos: A.pos.lerp(B.pos, k), orient: A.orient.slerp(B.orient, k),
      curl: { fingers: A.curl.fingers.map((f, i) => f + (B.curl.fingers[i] - f) * k) as Curl["fingers"], thumb: A.curl.thumb + (B.curl.thumb - A.curl.thumb) * k },
      straight: rest?.straight ?? 0.4,
      // (19-12) Volviendo al reposo (fin de recarga/inspección): anclada, o el IK de mano suelta la subía y la retrasaba
      //  sobre el cajón (~9 cm por encima) justo antes de llegar; el brazo funde suelta→anclada con `anchorBlend`.
      // (yendo a un punto del arma o volviendo de él: sin anclar, el IK retraía la mano si no llegaba —13 a 35 cm en 29 de 35 ametralladoras— y el cargador salía y entraba solo)
      ...(corta ? (rest && onGun(sl.b) ? { anchored: true } : {}) : enArma(sl.a) || enArma(sl.b) ? { anchored: true, foreWant: FORE_PISTA, foreWantK: 1 } : {}), // (las cortas quedan a mano: siguen con el IK libre)
    };
    // Cargador en la mano: va con ella (un poco por encima de la palma, hacia los dedos)
    if (this.keyMagHand && this.mag) {
      const p = out.pos.clone().add(V(0, 0.02, -0.03).applyQuaternion(out.orient));
      const local = m.group.worldToLocal(this.camera.localToWorld(p));
      this.mag.object.position.copy(this.mag.base).add(local.sub(h.magwell)); this.mag.object.visible = true;
    }
    // Escopeta: el cartucho va en los dedos mientras la mano lo lleva a la ventana
    if (this.inHand && this.anim.reloadOverride?.style === "shells" && ks.action === "reload") {
      const show = sl.b.hand === "pinch" && sl.b.at === "grip" && sl.a.hand === "pinch" && sl.k < 0.98 && !!sl.b.off && sl.b.off[1] > -0.05;
      this.inHand.shell.visible = show; SHELL_FWD.set(0, 0.12, -1).applyQuaternion(out.orient);
    }
    // Basculante: un cartucho en los dedos en cada fase de carga, hasta que entra en la recámara
    if (this.anim.reloadOverride?.style === "break" && !this.inHand) this.updateInHand(m, null, "break");
    if (this.inHand && this.anim.reloadOverride?.style === "break" && ks.action === "reload") {
      let acc = 0, show = false;
      for (const [id, frac] of this.anim.reloadOverride.phases ?? []) {
        if (this.reloadProg < acc + frac) { const k = (this.reloadProg - acc) / frac; show = id === "load" && k > 0.02 && k < 0.72; break; }
        acc += frac;
      }
      this.inHand.shell.visible = show; SHELL_FWD.set(0, 0.12, -1).applyQuaternion(out.orient);
    }
    // Revólver: el cargador rápido va en la mano izquierda mientras viene y se mete
    if (this.inHand && this.anim.reloadOverride?.style === "gate" && ks.action === "reload") {
      // Portilla: una bala en los dedos en cada gesto, hasta que entra en la recámara
      this.inHand.shell.visible = sl.b.hand === "pinch" && sl.b.offW !== undefined && !(sl.a.at !== "cam" && sl.a.offW![0] > -0.01 && sl.k < 0.5) && !(sl.b.offW[0] > -0.01 && sl.k > 0.75);
      SHELL_FWD.set(0, 0.12, -1).applyQuaternion(out.orient);
    } else if (this.inHand && this.spec?.type === "revolver" && ks.action === "reload") {
      const show = ks.t > 0.5 && ks.t < 0.72;
      this.inHand.loader.visible = show;
      if (show) {
        const inHand = m.group.worldToLocal(this.camera.localToWorld(out.pos.clone().add(V(0, 0.015, -0.035).applyQuaternion(out.orient))));
        // Se alinea con el eje del tambor por detrás y entra recto (pegado a la mano caía fuera del eje y las balas
        // no «acertaban», notas 04/12): 0,5–0,6 desde la mano a 4 cm detrás; 0,6–0,68 empuja hasta la cara del tambor.
        const face = this.mag ? this.cylFace(this.mag.object, m.group) : null;
        if (face) {
          const behind = face.clone().add(V(-0.04, 0, 0)), seated = face.clone().add(V(-0.005, 0, 0));
          const p = ks.t < 0.6 ? inHand.lerp(behind, ease((ks.t - 0.5) / 0.1)) : behind.lerp(seated, ease(Math.min(1, (ks.t - 0.6) / 0.08)));
          this.inHand.loader.position.copy(p);
        } else this.inHand.loader.position.copy(inHand);
      }
    }
    return out;
  }

  /** Dirección del antebrazo de las armas cortas: la de reposo (cámara) se lleva al marco del arma en cadera y sigue al
   *  arma cuando se mueve (recargas, inspección): si se quedaba fija, al tumbar el revólver la manga tapaba la vista. */
  /** Agrandado actual del arma al apuntar (las manos lo siguen para no quedar pequeñas en la empuñadura). */
  /** Las manos siguen el agrandado solo en parte: con el 100 % el dorso era el triple de ancho que la corredera y tapaba la vista. */
  private adsHandNow() { return 1 + ((this.anim.p.adsBig ?? 1) * ADS_HAND - 1) * ease(this.aimT); }
  private handgunFore(rest: THREE.Vector3, hq: THREE.Quaternion): THREE.Vector3 {
    const h = this.hipSol; if (!h) return rest.clone();
    const hipQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(h.rot[0], h.rot[1], h.rot[2]));
    // (a medias: el antebrazo acompaña el giro del arma pero sigue saliendo por abajo, sin cruzar la pantalla)
    const hip = rest.clone().lerp(rest.clone().applyQuaternion(hipQ.invert()).applyQuaternion(hq), 0.5).normalize();
    // (apuntando: los dos antebrazos en «V» desde el borde inferior, como en las referencias; si seguían al arma,
    //  apuntaban a la cámara y se veían las mangas como bloques)
    const ads = new THREE.Vector3(Math.sign(rest.x) * 0.85, -0.45, 0.28).normalize();
    return hip.lerp(ads, ease(Math.min(1, Math.max(0, this.aimT)))).normalize();
  }
  // ---------- Agarre por geometría (encargo 68): la sección real de la malla por anclaje ----------
  /** Piezas que pueden rodear un anclaje (se miden todas: la sección es la del conjunto, no la de una pieza suelta). */
  private gripParts(m: AssembledWeapon, roles: PartRole[]): AssembledPart[] {
    const out: AssembledPart[] = [];
    for (const r of roles) for (const p of m.parts) if (p.role === r && !out.includes(p)) out.push(p);
    return out;
  }
  /** Vértices y centroides de las piezas, en coordenadas del arma (una vez por anclaje, nunca por fotograma). */
  private gripPoints(m: AssembledWeapon, parts: AssembledPart[]): THREE.Vector3[] {
    m.group.updateMatrixWorld(true);
    const inv = m.group.matrixWorld.clone().invert();
    const pts: THREE.Vector3[] = [];
    for (const part of parts) part.object.traverse((o) => {
      const mm = o as THREE.Mesh; if (!mm.isMesh) return;
      const pos = mm.geometry.attributes.position, idx = mm.geometry.index;
      const n = idx ? idx.count : pos.count;
      const at = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mm.matrixWorld).applyMatrix4(inv);
      for (let t = 0; t + 2 < n; t += 3) {
        const a = at(t), b = at(t + 1), c = at(t + 2);
        pts.push(a, b, c, a.clone().add(b).add(c).divideScalar(3)); // (centroides: en caras grandes, solo los vértices dejaban la superficie lejos)
      }
    });
    return pts;
  }
  /** Triángulos por componente de malla, en coordenadas del arma (solo se usa al medir la empuñadura, una vez por arma). */
  private gripMeshes(m: AssembledWeapon, parts: AssembledPart[]): [THREE.Vector3, THREE.Vector3, THREE.Vector3][][] {
    m.group.updateMatrixWorld(true);
    const inv = m.group.matrixWorld.clone().invert(), out: [THREE.Vector3, THREE.Vector3, THREE.Vector3][][] = [];
    for (const part of parts) part.object.traverse((o) => {
      const mm = o as THREE.Mesh; if (!mm.isMesh || !mm.visible) return;
      const pos = mm.geometry.attributes.position, idx = mm.geometry.index, n = idx ? idx.count : pos.count;
      const at = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mm.matrixWorld).applyMatrix4(inv);
      const tris: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
      for (let t = 0; t + 2 < n; t += 3) tris.push([at(t), at(t + 1), at(t + 2)]);
      if (tris.length) out.push(tris);
    });
    return out;
  }
  /** Puntos exactos donde los triángulos cortan tres planos perpendiculares al eje (-half, centro, +half). */
  private gripSlice(tris: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3][], at: THREE.Vector3, axis: THREE.Vector3, half = 0.015): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    for (const off of [-half, 0, half]) for (const tr of tris) {
      const d = tr.map((p) => p.clone().sub(at).dot(axis) - off);
      for (let e = 0; e < 3; e++) {
        const i = (e + 1) % 3, a = tr[e], b = tr[i], da = d[e], db = d[i];
        if (Math.abs(da) < 1e-8) out.push(a.clone());
        if ((da <= 0 && db >= 0) || (da >= 0 && db <= 0)) {
          const den = da - db;
          if (Math.abs(den) > 1e-10) out.push(a.clone().lerp(b, THREE.MathUtils.clamp(da / den, 0, 1)));
        }
      }
    }
    return out;
  }
  /** Empuñadura (90): componente que contiene el ancla, eje PCA solo si es plausible y rodaja cortada por triángulos. */
  private measuredGripSection(m: AssembledWeapon, parts: AssembledPart[], anchor: THREE.Vector3): GripSection | null {
    const meshes = this.gripMeshes(m, parts);
    const tri = new THREE.Triangle(), q = new THREE.Vector3();
    // (fp-cortas) Cada malla de la empuñadura con su punto más cercano al ancla. Se prueba de la más cercana a la más
    // lejana (hasta 2 cm más lejos que la primera): en revólveres rsuper/rmagnum/rheavy la más cercana es una pieza
    // pequeña (remate de 24-96 triángulos) cuya rodaja sale vacía; sin sección, la mano del gatillo tomaba la del
    // apoyo y envolvía el arma por encima.
    const cands = meshes.map((tris) => {
      let d = Infinity; const p = new THREE.Vector3();
      for (const tv of tris) { tri.set(tv[0], tv[1], tv[2]).closestPointToPoint(anchor, q); const e = q.distanceTo(anchor); if (e < d) { d = e; p.copy(q); } }
      return { tris, d, p };
    });
    return firstGripSection(cands, (c) => this.gripSectionFrom(c.tris, c.p, c.d, anchor));
  }
  private gripSectionFrom(best: [THREE.Vector3, THREE.Vector3, THREE.Vector3][], bestP: THREE.Vector3, bestD: number, anchor: THREE.Vector3): GripSection | null {
    // Si el ancla quedó a más de 3 cm de malla, la rodaja se baja a la superficie vertical más próxima (bajo el cajón),
    // en vez de medir una nube de vértices alrededor de un punto al aire.
    const at = bestD <= 0.03 ? anchor.clone() : bestP.clone();
    const ref = new THREE.Vector3(0.3, 0.95, 0).normalize();
    // (91d) Pistola de una pieza: solo la empuñadura; con la corredera dentro el eje salía a 45° y la muñeca quedaba arriba
    const onePiece = this.spec?.type === "pistol" && this.spec.layout === "body";
    const pp = best.flat().filter((p) => p.distanceTo(at) <= 0.12 && (!onePiece || (p.y <= at.y + 0.02 && Math.abs(p.x - at.x) <= 0.05)));
    let axis = ref.clone();
    if (pp.length >= 6) {
      const c = pp.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pp.length);
      let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
      for (const p of pp) { const v = p.clone().sub(c); xx += v.x * v.x; yy += v.y * v.y; zz += v.z * v.z; xy += v.x * v.y; xz += v.x * v.z; yz += v.y * v.z; }
      const v = ref.clone();
      for (let i = 0; i < 10; i++) {
        const w = new THREE.Vector3(xx * v.x + xy * v.y + xz * v.z, xy * v.x + yy * v.y + yz * v.z, xz * v.x + yz * v.y + zz * v.z);
        if (w.lengthSq() < 1e-12) break;
        v.copy(w.normalize());
      }
      // Un eje casi horizontal es el cajón/culata ganando al PCA, no una empuñadura: vuelve a la inclinación de referencia.
      if (v.dot(ref) >= Math.cos(THREE.MathUtils.degToRad(30))) axis = v;
    }
    // (28/12, «mal agarrada») Largas por código: la inclinación se sabe por el diseño. Medida por vértices salía al revés cuando el dibujo
    //  del frente concentraba malla (escopetas de caja y tambor, ametralladoras de cinta), y la mano quedaba 3 cm baja, con el índice bajo el guardamonte.
    const gd = this.spec?.layout === "proc-long" ? this.spec.tweaks.long?.grip : null;
    if (gd?.kind === "pistol") axis = new THREE.Vector3(Math.sin(gd.angle), Math.cos(gd.angle), 0);
    let pts = this.gripSlice(best, at, axis);
    let section = measureGripSection(pts, at, axis, GRIP_PALM.grip, 0.015, 0.055, true);
    if (!section) return null;
    // Una mano abarca como mucho 6 cm por delante-detrás y 5 cm de ancho. Se recorta la rodaja alrededor del centro de
    // la componente (no del arma entera) y se vuelve a medir, así `contact` queda centrado en la empuñadura resultante.
    pts = pts.filter((p) => { const d = p.clone().sub(section!.center); return Math.abs(d.dot(section!.major)) <= 0.0295 && Math.abs(d.dot(section!.minor)) <= 0.0245; });
    section = measureGripSection(pts, at, axis, GRIP_PALM.grip, 0.015, 0.055, true) ?? section;
    if (section.width > 0.06 || section.depth > 0.05) {
      // Respaldo para rodajas con muy pocos cortes: recorta su contorno convexo ya medido, sin devolver nunca una
      // sección mayor que la mano por haber fallado la segunda estimación.
      const clipped = section.hull.map(([u, v]) => section!.center.clone().addScaledVector(section!.major, THREE.MathUtils.clamp(u, -0.0295, 0.0295)).addScaledVector(section!.minor, THREE.MathUtils.clamp(v, -0.0245, 0.0245)));
      section = measureGripSection(clipped, section.center, axis, GRIP_PALM.grip, 0.015, 0.055, true) ?? section;
    }
    return section;
  }
  /** Sección alrededor de un punto con el eje y la cara de la palma de su tipo de anclaje (empuñadura por su inclinación). */
  private gripSectionAt(m: AssembledWeapon, kind: GeoAnchor["kind"], at: THREE.Vector3, pca: boolean): GripSection | null {
    const parts = this.gripParts(m, GRIP_ROLES[kind]);
    if (kind === "grip") return this.measuredGripSection(m, parts, at);
    const pts = this.gripPoints(m, parts);
    let axis = GRIP_AXIS[kind].clone();
    // Eje de agarre = eje largo real de la PIEZA del agarre (su inclinación), no del arma entera
    const pp = pca ? this.gripPoints(m, this.gripParts(m, [GRIP_ROLES[kind][0]])) : [];
    if (pp.length >= 6) {
      const c = pp.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pp.length);
      let xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0;
      for (const p of pp) {
        const q = p.clone().sub(c);
        xx += q.x * q.x; yy += q.y * q.y; zz += q.z * q.z; xy += q.x * q.y; xz += q.x * q.z; yz += q.y * q.z;
      }
      let v = axis.clone();
      for (let i = 0; i < 8; i++) {
        const w = new THREE.Vector3(xx * v.x + xy * v.y + xz * v.z, xy * v.x + yy * v.y + yz * v.z, xz * v.x + yz * v.y + zz * v.z);
        if (w.lengthSq() < 1e-12) break;
        v = w.normalize();
      }
      if (v.dot(axis) < 0) v.negate();
      axis = v;
    }
    return measureGripSection(pts, at, axis, GRIP_PALM[kind]);
  }
  /** Sección horizontal del segmento 88: palma BAJO el guardamanos, pulgar al frente y dedos hacia el lado derecho. */
  private supportSectionAt(m: AssembledWeapon, at: THREE.Vector3): GripSection | null {
    // (91) Corte exacto por triángulos, solo los 6 cm de abajo (lo que abarca la mano; nada de miras ni lomos altos)
    const ax = new THREE.Vector3(1, 0, 0), from = at.clone(); from.y += 0.03;
    let pts = this.gripSlice(this.gripMeshes(m, this.gripParts(m, GRIP_ROLES.front)).flat(), from, ax).filter((p) => Math.hypot(p.y - from.y, p.z - from.z) <= 0.075);
    const low = pts.reduce((b, p) => Math.min(b, p.y), Infinity);
    pts = pts.filter((p) => p.y <= low + 0.06);
    const measured = measureGripSection(pts, from, ax, new THREE.Vector3(0, -1, 0), 0.02, 0.1, true);
    if (measured) return measured;
    const seg = m.handles.supportSegment; if (!seg) return null;
    const t = THREE.MathUtils.clamp((at.x - seg.start[0]) / (seg.end[0] - seg.start[0] || 1), 0, 1);
    const s = sampleSupportSegment(seg, t).section, w = Math.min(0.12, s.width), h = Math.min(0.12, s.height);
    // Respaldo con la sección muestreada al ensamblar (mallas muy finas o una corrección ADS entre dos rodajas).
    const center = new THREE.Vector3(at.x, at.y + h / 2, at.z), axis = new THREE.Vector3(1, 0, 0);
    const major = new THREE.Vector3(0, 0, 1), minor = new THREE.Vector3(0, -1, 0);
    return { center, axis, major, minor, width: w, depth: h, palm: new THREE.Vector3(0, -1, 0),
      contact: at.clone(), hull: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], half: 0.015 };
  }
  /** Mide UNA vez por arma la sección de la malla alrededor de cada anclaje de mano (rodaja de ±1,5 cm). */
  private gripGeoFor(m: AssembledWeapon): GeoAnchor[] {
    if (this.gripGeo) return this.gripGeo;
    const h = m.handles;
    const defs: { kind: GeoAnchor["kind"]; at: THREE.Vector3; pca?: boolean }[] = [
      { kind: "grip", at: h.grip, pca: true },
      { kind: "support", at: h.support },
      ...(h.anchors.front ? [{ kind: "front" as const, at: h.anchors.front }] : []),
      ...(h.anchors.vgrip ? [{ kind: "vgrip" as const, at: h.anchors.vgrip }] : []),
      ...(h.anchors.mag ? [{ kind: "mag" as const, at: h.anchors.mag, pca: true }] : []),
      ...(h.anchors.frame ? [{ kind: "frame" as const, at: h.anchors.frame }] : []),
      ...(h.anchors.pump ? [{ kind: "pump" as const, at: h.anchors.pump }] : []),
      { kind: "magwell", at: h.magwell },
      { kind: "charge", at: h.charge },
    ];
    this.gripGeo = defs.map((d) => ({ kind: d.kind, at: d.at.clone(), section: this.gripSectionAt(m, d.kind, d.at, !!d.pca) }));
    // (23/12) Pistolas con el anclaje alto (kit, empuñaduras largas): la rodaja caía a la altura del guardamonte, que falseaba
    // el eje (46° donde hay 21°) y la mano quedaba 2–4 cm alta, con el medio DENTRO del guardamonte. Se mide por debajo.
    const g0 = this.gripGeo[0], sec = g0.section;
    if (sec && (this.spec?.type === "pistol" || this.spec?.type === "revolver")) {
      m.group.updateMatrixWorld(true);
      const inv = m.group.matrixWorld.clone().invert(); this.gripTris ??= m.parts.flatMap((q) => objectTris(q.object, inv));
      const low = guardBottom(this.gripTris, h.grip); (m.group.userData as { guardLow?: typeof low }).guardLow = low;
      if (low && sec.center.y > low.y - 0.008) {
        const at = new THREE.Vector3(low.x - 0.022, low.y, 0).addScaledVector(low.axis, -0.028);
        const s2 = measureGripSection(this.gripSlice(this.gripMeshes(m, this.gripParts(m, GRIP_ROLES.grip)).flat(), at, low.axis), at, low.axis, GRIP_PALM.grip, 0.015, 0.05, true);
        if (s2) { g0.section = s2; delete (m.group.userData as { gripGuard?: unknown }).gripGuard; }
      }
    }
    return this.gripGeo;
  }
  /**
   * Mano sobre su anclaje (agarre por geometría): el más cercano (≤ 4 cm), su marco construido desde la sección y el
   * trabajo de ajuste de dedos pendiente de esa mano. Null si el punto no está sobre ningún anclaje con malla.
   * `dynamic` mide la sección en el punto real de la mano (la de apoyo no cae sobre el anclaje del modelo: va algo
   * atrás, a un brazo cómodo) y la guarda en caché por posición cuantizada (1 cm): una vez por sitio, no por fotograma.
   */
  private geoJob(m: AssembledWeapon, side: 1 | -1, at: THREE.Vector3, dynamic = false, ads = 0, under = false): FitJob | null {
    if (under && side < 0) {
      const q = (v: number) => Math.round(v * 100), id = `under@${q(at.x)},${q(at.y)},${q(at.z)}`;
      const cached = this.geoDyn.get(id);
      const section = cached === undefined ? this.supportSectionAt(m, at) : cached;
      this.geoDyn.set(id, section);
      if (!section) return null;
      const frame = buildSupportFrame(section, SUPPORT_ROLL, SUPPORT_YAW, SUPPORT_PITCH);
      return { key: `-1:${id}`, hand: this.arms.leftHand, section, delta: new THREE.Vector3(), frame };
    }
    let best: GeoAnchor | null = null, bestD = 0.04, near: GeoAnchor | null = null, nearD = Infinity;
    for (const a of this.gripGeoFor(m)) {
      // (la empuñadura es de la mano de disparo; la de apoyo la envuelve por fuera —`wrap`—, no se mide sobre ella)
      if (side < 0 && a.kind === "grip") continue;
      const d = a.at.distanceTo(at);
      if (d < nearD) { near = a; nearD = d; }
      if (d < bestD && a.section) { best = a; bestD = d; }
    }
    let section = best?.section ?? null, key = best ? `${side}:${best.kind}` : "";
    if (!section && dynamic && near) {
      // (sección en el punto real: se mide una vez por sitio; la cara y el eje son los de su tipo de anclaje)
      const q = (v: number) => Math.round(v * 100);
      const k = `${near.kind}@${q(at.x)},${q(at.y)},${q(at.z)}`;
      const cached = this.geoDyn.get(k);
      section = cached === undefined ? this.gripSectionAt(m, near.kind, at, near.kind === "grip" || near.kind === "mag") : cached;
      this.geoDyn.set(k, section);
      key = `${side}:${k}`;
    }
    if (!section) return null;
    const delta = at.clone().sub(best?.at ?? at); // (piezas que viajan con su anclaje: el cargador al recargar, la bomba)
    // (encargo 68d: la mano de apoyo sobre el guardamanos, la bomba o la armadura lleva los dedos por encima y la muñeca
    //  abajo —colgando de la muñeca, el antebrazo cruzaba la mira al apuntar—; la sección dinámica es siempre la de esa
    //  mano en su reposo, aunque el anclaje más cercano sea otro (el del cerrojo, 5 cm más atrás); el resto, como siempre.
    //  Al apuntar esa mano gira sobre el arma hacia abajo y la coge por debajo: con el arma pegada a la cara, en el
    //  costado tapaba la mira)
    const support = side < 0 && (dynamic || HANDGUARD.has(best?.kind ?? near?.kind ?? ""));
    // (91) En una empuñadura vertical la mano no gira al apuntar: giraba 90° y se quedaba detrás del agarre.
    if (/vgrip|mag/.test(best?.kind ?? near?.kind ?? "")) ads = 0;
    if (support) key += `~${Math.round(THREE.MathUtils.clamp(ads, 0, 1) * 10)}`; // (el cierre de los dedos se reajusta por cada 10 % de giro, no cada fotograma)
    const frame = buildGripFrame(section, side, PALM_HALF, support, support ? THREE.MathUtils.degToRad(90) * THREE.MathUtils.clamp(ads, 0, 1) : 0);
    if (side > 0 && (best?.kind ?? near?.kind) === "grip") {
      limitGripRake(section, frame);
      seatGripHand(section, frame);
      // (bloque 7, 04/12) La palma de disparo nunca sube a la altura de la corredera: en empuñaduras que arrancan justo
      // bajo el cajón (kit del usuario: x-pistol-1, x-mp9, x-subfusil-1/2…) el encaje la subía y el puño tapaba la mira
      // al apuntar. Como en las pistolas buenas (Sparrow: 2 cm), su centro queda ≥ PALM_BELOW_SLIDE bajo el cajón.
      // (22/12) Con guardamonte medido, la altura es la de un agarre real: medio, anular y meñique cierran por debajo de él y
      // el índice queda a la altura del gatillo. Sin guardamonte, el tope de siempre bajo el cajón.
      let guard = this.gripGuard(m, section), cap = this.palmCap(m);
      // (por encima del bajo del cajón no hay guardamonte que valga: es otra cosa —w-l115, culata de una pieza—)
      if (guard && cap && section.center.y + guard.guard * section.axis.clone().normalize().y > cap.top + PALM_BELOW_SLIDE + 0.012) guard = null;
      if (guard) cap = null;
      // (23/12) Pistolas y revólveres: el medio, bajo el guardamonte del arma, no el del eje medido
      const low = (m.group.userData as { guardLow?: ReturnType<typeof guardBottom> }).guardLow;
      if (low) { cap = null; seatMiddle(frame, Math.atan2(section.axis.x, section.axis.y), low, low.foot + 0.034); }
      else if (guard) seatUnderGuard(section, frame, guard);
      // (23/12) Cajón bajo sobre una empuñadura tumbada (vector: 3,5 cm): perpendicular a ella, el pulgar pasaba por encima del
      // raíl. La mano se endereza sobre los dedos (hasta 14°) y, si aún asoma, baja hasta 16 mm.
      if (guard && LOW_RECEIVER.has(this.spec?.type ?? "") && m.parts.some((q) => q.role === "grip")) {
        const lack = THUMB_ROOM - this.roomAbove(m, frame.pos);
        if (lack > 0.004) {
          const turn = Math.min(THREE.MathUtils.degToRad(14), lack / 0.045), z = new THREE.Vector3(0, 0, 1), piv = section.center.clone().addScaledVector(section.axis.clone().normalize(), guard.guard - 0.02).add(new THREE.Vector3(section.width / 2, 0, 0));
          const qz = new THREE.Quaternion().setFromAxisAngle(z, turn);
          frame.orient.premultiply(qz); frame.pos.sub(piv).applyQuaternion(qz).add(piv);
          frame.pos.addScaledVector(section.axis.clone().normalize(), -Math.min(0.016, Math.max(0, lack - turn * 0.02)));
        }
      }
      // (22/12) Armas cortas de perfil bajo: el dorso no llega a la línea de miras (la mano cede unos milímetros hacia el pie).
      if (this.spec?.type === "pistol" || this.spec?.type === "revolver") {
        const lim = (m.sightY ?? Infinity) - PALM_BELOW_SIGHT;
        if (frame.pos.y > lim) frame.pos.y = Math.max(lim, frame.pos.y - 0.02);
      }
      if (cap && frame.pos.y > cap.top) frame.pos.y = Math.max(cap.top, Math.min(frame.pos.y, cap.floor));
    }
    frame.pos.add(delta);
    return { key, hand: side > 0 ? this.arms.rightHand : this.arms.leftHand, section, delta, frame };
  }
  /** Lo que sube el arma (cajón y culata, sin miras) por encima de la palma, en su columna (m). */
  private roomAbove(m: AssembledWeapon, p: THREE.Vector3): number {
    const ud = m.group.userData as { roomAbove?: number };
    if (ud.roomAbove !== undefined) return ud.roomAbove - p.y;
    m.group.updateMatrixWorld(true);
    const inv = m.group.matrixWorld.clone().invert(); let top = -Infinity;
    for (const q of m.parts) if (q.role === "receiver" || q.role === "stock") for (const tr of objectTris(q.object, inv)) for (let e = 0; e < 3; e++) {
      const A = tr[e], B = tr[(e + 1) % 3];
      for (const dx of [-0.01, 0, 0.01, 0.02]) { const x = p.x + dx; if ((A.x < x) === (B.x < x)) continue; const k = (x - A.x) / (B.x - A.x); if (Math.abs(A.z + (B.z - A.z) * k) < 0.02) top = Math.max(top, A.y + (B.y - A.y) * k); }
    }
    ud.roomAbove = top;
    return top - p.y;
  }
  /** Guardamonte y pie de la empuñadura sobre su eje (una vez por arma, con las piezas en reposo). */
  private gripGuard(m: AssembledWeapon, s: GripSection): { guard: number; foot: number } | null {
    const ud = m.group.userData as { gripGuard?: { guard: number; foot: number } | null };
    if (ud.gripGuard !== undefined) return ud.gripGuard;
    m.group.updateMatrixWorld(true);
    const inv = m.group.matrixWorld.clone().invert();
    this.gripTris ??= m.parts.flatMap((q) => objectTris(q.object, inv)); // (los mismos que usa después `clearGrip`)
    return ud.gripGuard = guardHeight(s, this.gripTris);
  }
  /**
   * Altura máxima del centro de la palma de disparo (espacio del arma): `top` = bajo del cajón o la corredera en la
   * columna de la empuñadura menos PALM_BELOW_SLIDE; `floor` = lo más bajo que se puede bajar (pie de la empuñadura +
   * 3 cm). null si el arma es de una pieza (el cuerpo incluye la empuñadura: no hay cajón aparte que medir).
   */
  private palmCap(m: AssembledWeapon): { top: number; floor: number } | null {
    const ud = m.group.userData as { palmCap?: { top: number; floor: number } | null };
    if (ud.palmCap !== undefined) return ud.palmCap;
    m.group.updateMatrixWorld(true);
    const inv = m.group.matrixWorld.clone().invert(), v = new THREE.Vector3(), gx = m.handles.grip.x;
    const span = (roles: string[]) => {
      let lo = Infinity;
      for (const p of m.parts) {
        if (!roles.includes(p.role)) continue;
        p.object.traverse((o) => {
          const me = o as THREE.Mesh; if (!me.isMesh) return;
          const pos = me.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(me.matrixWorld).applyMatrix4(inv); if (Math.abs(v.x - gx) < 0.02 && Math.abs(v.z) < 0.03) lo = Math.min(lo, v.y); }
        });
      }
      return lo;
    };
    const slide = span(["receiver", "slide", "frame"]), foot = span(["grip"]);
    ud.palmCap = Number.isFinite(slide) && Number.isFinite(foot) && slide > foot + 0.035 ? { top: slide - PALM_BELOW_SLIDE, floor: foot + 0.03 } : null;
    return ud.palmCap;
  }
  /** (fp-dedos) Tope del pulgar de apoyo bajo el guardamanos (espacio del arma): 1 cm bajo el lomo medido del segmento en
   *  el punto de la mano; sin segmento, sin tope. Con el pulgar más alto que el arma se leía como un cuerno. */
  private supportThumbTop(m: AssembledWeapon, p: HandPose): number | undefined {
    const seg = m.handles.supportSegment; if (!seg || !p.support) return undefined;
    const at = m.group.worldToLocal(this.camera.localToWorld(p.pos.clone()));
    const t = THREE.MathUtils.clamp((at.x - seg.start[0]) / (seg.end[0] - seg.start[0] || 1), 0, 1);
    return sampleSupportSegment(seg, t).section.top - SUPPORT_THUMB_BELOW_TOP;
  }
  /** Cierre del ajuste por geometría sobre el estilo de `GRIPS`: ángulos por falange (el índice lo manda el gatillo). */
  private geoCurl(fit: GripFit, style: Curl, side: 1 | -1, sp: number, support = false): Curl {
    // (90) Las tres falanges en el tope significan que la bisección nunca encontró contacto: no es un puño válido.
    // Ese dedo vuelve al cierre del estilo GRIPS; solo se conserva el ajuste geométrico cuando realmente toca.
    const usable: GripFit = { ...fit, phal: fit.phal.map((a) => a && a.every((x, k) => x >= GRIP_MAX_ANG[k] - 0.06) ? undefined : a) };
    // (91b) Pulgar de apoyo tumbado por el costado hacia la boca, igual en todas las armas.
    if (support) return { ...supportGripCurl(usable, style, sp), thumbPhal: [-0.62, 0.35, 0.3] };
    const loose = 1 - 0.12 * sp, floor = side > 0 ? [0.28, 0.36, 0.24] : [0.24, 0.32, 0.22];
    return {
      fingers: style.fingers, thumb: style.thumb,
      // Un contacto plano no puede dejar un dedo recto como una púa; conserva el ajuste y añade un cierre mínimo.
      phal: usable.phal.map((a, f) => (side > 0 && f === 0 ? undefined : a?.map((x, k) => Math.max(x, floor[k] ?? 0) * loose))),
      thumbPhal: fit.thumbPhal.map((x) => x * loose),
    };
  }
  /** Resuelve el agarre de una mano quieta contra el volumen del arma (y de la otra mano si se toca con ella). */
  private clearGrip(m: AssembledWeapon, key: string, side: 1 | -1, p: HandPose, o: { free?: number[]; thumbSide?: number; thumbTop?: number; wide?: boolean; along?: boolean; trigger?: boolean; tips?: { side: 1 | -1; at: number } }, other = false) {
    const hand = side > 0 ? this.arms.rightHand : this.arms.leftHand;
    if (!(hand instanceof HandV2)) return;
    m.group.updateMatrixWorld(true);
    const inv = m.group.matrixWorld.clone().invert();
    this.gripTris ??= m.parts.flatMap((q) => objectTris(q.object, inv));
    // (si ya lleva el ajuste de otro estado, se deshace: el movimiento se busca desde el marco original)
    const pivot = this.camera.localToWorld(p.pos.clone()).applyMatrix4(inv);
    const on = side > 0 ? this.clearApplied.R : this.clearApplied.L, invH = inv.clone();
    if (on) invH.premultiply(new THREE.Matrix4().compose(pivot.clone().add(on.offset), on.rot, new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z)).invert());
    const c = hand.fingers[1][0].getWorldPosition(new THREE.Vector3()).applyMatrix4(invH);
    let tris: Tri[] = this.gripTris;
    const rh = this.arms.rightHand;
    if (other && rh instanceof HandV2) { rh.skin.updateMatrixWorld(true); tris = [...tris, ...objectTris(rh.skin, inv, (q) => q.distanceToSquared(c) < 0.04)]; }
    const seed = this.gripClear.get(key.replace(/^(.*:.)(.)/, (_s, a, b) => a + (1 - Number(b))));
    // (el marco de la mano se lee ya; el resto, a trozos en los fotogramas siguientes)
    const solid = new GripSolid(c, 0.1, tris, true);
    // (23/12) Armas cortas: la yema del índice va al gatillo (2,4 cm por delante de la empuñadura, 1,6 sobre el bajo del guardamonte)
    const low = side > 0 ? (m.group.userData as { guardLow?: ReturnType<typeof guardBottom> }).guardLow : null, tf = low ? triggerFront(this.gripTris, low) : null;
    // (AST-013: con el gatillo medido, la yema va justo delante de su cara; sin él, la distancia de las pistolas)
    const pull = tf ? new THREE.Vector3(tf.x + 0.007, tf.y, 0.003) : low ? new THREE.Vector3(low.x + 0.024, low.y + 0.016, 0.004) : undefined;
    if (side > 0) (m.group.userData as { gatillo?: unknown }).gatillo = tf;
    const search = hand.resolveGrip(solid, invH, pivot, p.curl, p.thumbTurn ?? 0, { ...o, pull, seed: seed?.hand === hand ? seed.res : undefined });
    search.next();
    this.clearJob = (function* (clear: Map<string, { hand: unknown; res: GripResolved }>): Generator<void, void> {
      yield* solid.work;
      for (let step = 0; step < 1e6; step++) { const r = search.next(); if (r.done) { // (tope de seguridad: la búsqueda del agarre termina mucho antes)
        clear.set(key, { hand, res: r.value });
        // (tope de memoria: la caché guarda unas pocas entradas por arma; se va la más antigua)
        if (clear.size > 240) for (const k of clear.keys()) if (k !== key) { clear.delete(k); break; }
        return;
      } yield; }
    })(this.gripClear);
  }
  private updateHands(dt: number) {
    const m = this.model!; const h = m.handles;
    // La cámara primero: si no, el arma se calculaba con la rotación de la cámara del fotograma anterior y las manos
    // con la del actual, y al girar los brazos saltaban en proporción a la velocidad de giro
    this.camera.updateMatrixWorld(true);
    const toCam = (p: THREE.Vector3) => this.camera.worldToLocal(m.group.localToWorld(p.clone()));
    const camQ = this.camera.getWorldQuaternion(new THREE.Quaternion()).invert();
    // (clone: multiply modifica camQ, y luego hq salía con la rotación del mundo dentro; las manos dependían de hacia
    // dónde se miraba y al girar los brazos se retorcían)
    const orient = camQ.clone().multiply(this.holder.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, 0)));
    // Mano de apoyo según el perfil de agarre: su soporte en la cadera y al apuntar (con transición suave); sin soporte,
    // la mano baja fuera de la vista (pistola a una mano)
    const hold = this.spec?.hold, A = h.anchors, k = ease(Math.min(1, Math.max(0, this.poseOverride?.ads ?? this.aimT)));
    /** Punto válido (existe y no es NaN/Infinity): una pieza sin malla dejaba anclajes en NaN y la mano desaparecía. */
    const fin = (p: THREE.Vector3 | null | undefined): p is THREE.Vector3 => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
    // (una pistola sin culata se sujeta a una mano y su apoyo es la empuñadura; con culata, como un arma larga)
    const twoHanded = !hold ? true : hold.stance !== "hip";
    const at = (s: Support | undefined) => {
      if (!s || s === "none") return null;
      if (h.supportWrap && s === "front" && fin(A.front)) return A.front!.clone(); // (sin sitio: envuelve la mano del gatillo)
      const t = supportParameter(this.spec?.type, s, hold?.at);
      if (t !== null && h.supportSegment && (!handgun || twoHanded)) {
        // (91) La mano entera cabe en el guardamanos (4 cm por detrás; 7,5 por delante, que el índice sale en diagonal) y nunca a más de 28 cm de la empuñadura
        return V(...supportTargetAt(h.supportSegment, h.grip.x, this.spec?.type, t, s === "custom"));
      }
      if (s === "custom") { // respaldo sin segmento: agarre libre entre la empuñadura y la boca
        const f = Math.min(1, Math.max(0, hold?.at ?? 0.5)), x0 = h.grip.x + 0.07, x1 = Math.min(m.muzzle.x - 0.04, h.grip.x + 0.42);
        return new THREE.Vector3(x0 + (x1 - x0) * f, (A.front ?? h.support).y, 0);
      }
      // (anclaje que el arma no tiene o que salió inválido: en armas largas y pistolas con culata, al guardamanos; nunca
      // a la empuñadura, que era agarrarla como una pistola y la izquierda quedaba encima de la derecha)
      if (fin(A[s])) return A[s]!.clone();
      if (fin(h.support) && twoHanded) return h.support.clone();
      if (fin(A.grip) && !twoHanded) return A.grip!.clone();
      return fin(h.support) ? h.support.clone() : null;
    };
    const rest = h.grip.clone().add(new THREE.Vector3(-0.05, -0.24, -0.12));
    // Pistolas y revólveres: en la cadera a una mano (la otra entra al apuntar), como en los shooters de referencia;
    // si el jugador eligió otro agarre en el banco, se respeta
    const handgun = this.spec?.type === "pistol" || this.spec?.type === "revolver";
    // (variedad: cada pistola trae su agarre de serie, a una o a dos manos; ya no se fuerza a una mano)
    // (91) Empuñadura vertical fuera del alcance cómodo (junto a la boca): la mano coge el guardamanos, no el aire detrás.
    const vFar = fin(A.vgrip) && !!h.supportSegment && A.vgrip.x - h.grip.x > 0.38; // (02/12 tarde: el generador ya los pone a ≤32 cm; más lejos —armas guardadas antes— el brazo de 57 cm no llega desde la cadera y la mano coge el guardamanos) (02/12: a 0,4 una de cada tres empuñaduras verticales quedaba sin agarrar; nota del usuario «la mano tiene que agarrar la empuñadura vertical»)
    // (ED-410) La escopeta de dos cañones (familia coach) puede traer el perfil «vgrip» solo por el interruptor de extras,
    // sin una empuñadura vertical real que agarrar (su anclaje caía sobre el lomo de los cañones): la mano de apoyo va
    // BAJO el guardamanos de madera, como en la referencia, así que ese perfil se resuelve como «front» en esta familia.
    const doubleBarrel = this.breakAction;
    // (fp-cortas, P6) Pistola con el perfil «mag» (cargador delantero): la izquierda lo rodeaba como una empuñadura vertical
    //  10 cm por delante de la derecha y el brazo cruzaba la pantalla en horizontal desde la izquierda. Como en las
    //  referencias, las dos manos juntas: el apoyo envuelve la mano del gatillo y el brazo entra desde abajo.
    const norm = (s: Support | undefined): Support | undefined => normSupport(s, handgun, doubleBarrel || vFar);
    const hipS = norm(hold?.hip), adsS = norm(hold?.ads);
    const hipP = at(hipS ?? "front"), adsP = at(adsS ?? "front");
    let base: THREE.Vector3 | null = hipP && adsP ? hipP.lerp(adsP, k) : adsP ? (k < 0.03 ? null : rest.clone().lerp(adsP, k)) : hipP ? (k > 0.97 ? null : hipP.lerp(rest, k)) : null;
    if (!hold && !base) base = h.support.clone();
    // La mano de apoyo no se estira más allá de un brazo cómodo (en armas largas se iba a la punta del guardamanos)
    // (y nunca más allá del 55 % del tramo empuñadura→boca: en armas cortas como la MP5K agarraba el cañón)
    const sReach = this.spec?.type === "bullpup" ? Math.min(0.17, Math.max(0.06, (m.muzzle.x - h.grip.x) * 0.4)) : this.spec?.type === "smg" ? Math.min(0.24, Math.max(0.06, (m.muzzle.x - h.grip.x) * 0.5)) : Math.min(0.22, Math.max(0.06, (m.muzzle.x - h.grip.x) * 0.4)); // (tarea 13: a ~20 cm de la empuñadura, a media altura del guardamanos; más lejos la mano acababa en la punta y el antebrazo cruzaba la pantalla)
    // (tarea 13: salvo en la empuñadura vertical o el cargador, que son piezas concretas: recortarla dejaba la mano
    //  7 cm por detrás de la empuñadura vertical, agarrando el aire)
    const sNow = (k > 0.5 ? adsS : hipS) ?? "front";
    // Con segmento 88 la distancia la fija `t`; los topes de alcance antiguos solo quedan como respaldo sin malla.
    if (!h.supportSegment && base && sNow !== "vgrip" && sNow !== "mag" && base.x - h.grip.x > sReach) base.x = h.grip.x + sReach;
    // …y el mínimo junto a la empuñadura también es solo respaldo: en el segmento, t = 0 ya es el frente del brocal.
    if (!h.supportSegment && base && (sNow === "front" || sNow === "pump" || sNow === "frame") && !handgun) {
      const sMin = Math.min(sReach, this.spec?.type === "bullpup" ? 0.1 : this.spec?.type === "smg" ? Math.max(0.14, (m.muzzle.x - h.grip.x) * 0.35) : Math.max(0.16, (m.muzzle.x - h.grip.x) * 0.26));
      if (base.x - h.grip.x < sMin) base.x = h.grip.x + sMin;
    }
    const sup = base ?? (fin(A.grip) ? A.grip!.clone() : fin(h.support) ? h.support.clone() : h.grip.clone()); // a dónde vuelve la mano tras recargar
    // Anclas del recorrido real (src/data/poses.json): reposo, cargador, cartuchera (baja, para sacar) y punto alto
    // (corredera/tambor, para inspeccionar). En espacio del modelo, como `sup`.
    const pouch = h.magwell.clone().add(new THREE.Vector3(-0.02, -0.25, 0.04));
    const tipo = this.spec?.type;
    // Armas cortas: la cartuchera del recorrido real se ancla en un punto visible abajo a la izquierda de la vista
    // (en espacio de cámara y convertido al del modelo), no 25 cm bajo el arma, que la sacaba de cuadro.
    const handPouch = tipo === "pistol" || tipo === "revolver"
      ? m.group.worldToLocal(this.camera.localToWorld(new THREE.Vector3(-0.09, -0.13, -0.30)))
      : pouch;
    // Punto alto (corredera/tambor) de la inspección: en armas cortas se mantiene a una distancia mínima de la cámara
    // (la inspección salía «muy pegada» y la mano llenaba la pantalla); se empuja por el mismo rayo de vista, así el
    // encuadre no cambia de lado.
    // Punto alto de la inspección: corredera/tambor en armas cortas (separado de la cámara para que la mano no llene
    // la vista) y cerrojo/palanca de carga en las largas (subfusiles y escopetas con dato de inspección).
    let highP = handgun ? new THREE.Vector3(sup.x + 0.03, sup.y + 0.05, sup.z) : h.charge.clone();
    if (handgun) {
      const hc = toCam(highP); if (hc.z > -0.37) hc.z = -0.37;
      highP = m.group.worldToLocal(this.camera.localToWorld(hc));
    }
    const anchors = {
      rest: [sup.x, sup.y, sup.z] as [number, number, number],
      mag: [h.magwell.x, h.magwell.y, h.magwell.z] as [number, number, number],
      far: [handPouch.x, handPouch.y, handPouch.z] as [number, number, number],
      high: [highP.x, highP.y, highP.z] as [number, number, number],
    };
    let left: THREE.Vector3 | null = base;
    /** Curvatura de los dedos para esta mano de apoyo si el recorrido real la trae (si no, la del agarre). */
    let pathCurl: Curl | null = null;
    /** Giro de muñeca de la referencia y punto al que apuntan los dedos (marco del arma), si la secuencia lo trae. */
    let pathOrient: V4 | null = null, pathTarget: THREE.Vector3 | null = null;
    const ph = this.keyed ? null : this.reloadPhase, style = this.anim.reloadOverride?.style ?? this.anim.p.reload.style;
    const phId = ph ? `${ph.index}:${ph.id}` : "";
    if (phId !== this.lastPhaseId && ph?.id === "pouch" && style === "mag" && this.mag) this.dropMag();
    this.lastPhaseId = phId;
    this.updateInHand(m, ph, style);
    const pumpOff = new THREE.Vector3(-(this.moving.pump ? this.moving.pump.base.x - this.moving.pump.object.position.x : 0), 0, 0);
    if (ph && style === "shells") {
      // Cartucho a cartucho. Con recorrido real (poses.json): la mano viaja del guardamanos a la ventana de carga
      // durante el primer cartucho, alimenta ahí (con el empujón de cada uno) y vuelve al guardamanos en el último
      // para recoger el bombeo. Sin dato, el vaivén procedural de siempre.
      const phs = this.anim.reloadOverride?.phases ?? this.anim.p.reload.phases;
      let s0 = -1, s1 = -1;
      phs.forEach(([id], i) => { if (id === "shell") { if (s0 < 0) s0 = i; s1 = i; } });
      const f = ph.id !== "shell" ? -1 : ph.index === s0 ? ph.t * 0.5 : ph.index === s1 ? 0.5 + ph.t * 0.5 : 0.5;
      const real = f >= 0 ? sequencePathAt(tipo ?? "", "reload", f, anchors, this.spec!.seed) : null;
      const ori = f >= 0 ? sequenceOrientAt(tipo ?? "", "reload", f, anchors, this.spec!.seed) : null;
      if (ph.id === "rack") left = sup.clone().add(pumpOff);
      else if (real) {
        left = new THREE.Vector3(real.pos[0], real.pos[1], real.pos[2]);
        left.x += 0.02 * tri(ph.t, 0.5, 1); // (empujón de cada cartucho hacia la recámara)
        pathCurl = real.curl;
        if (ori) { pathOrient = ori; pathTarget = h.magwell.clone(); }
      } else if (ph.id === "shell") left = ph.t < 0.5 ? pouch.clone().lerp(h.magwell, ease(ph.t * 2)) : h.magwell.clone().add(new THREE.Vector3(0.02 * tri(ph.t, 0.5, 1), 0.01 * tri(ph.t, 0.5, 1), 0));
      else if (ph.id === "settle") left = h.magwell.clone().lerp(sup, ease(ph.t));
      else left = sup.clone().lerp(h.magwell, ease(ph.t));
    } else if (ph && style === "break") {
      // Basculante: la mano baja los cañones (empuja el guardamanos), va a la canana y mete los cartuchos en la
      // recámara, y sube los cañones para cerrar
      const ang = ph.id === "open" ? ease(ph.t) : ph.id === "eject" || ph.id === "load" ? 1 : ph.id === "close" ? 1 - ease(Math.min(1, ph.t * 1.6)) : 0;
      const a = -0.75 * ang, d = sup.clone().sub(this.hinge), onFore = new THREE.Vector3(this.hinge.x + d.x * Math.cos(a) - d.y * Math.sin(a), this.hinge.y + d.x * Math.sin(a) + d.y * Math.cos(a), sup.z);
      const breech = this.hinge.clone().add(new THREE.Vector3(0.02, 0.03, 0));
      if (ph.id === "load") left = ph.t < 0.5 ? onFore.clone().lerp(pouch, ease(ph.t * 2)) : pouch.clone().lerp(breech, ease((ph.t - 0.5) * 2));
      else if (ph.id === "close") left = breech.clone().lerp(onFore, ease(Math.min(1, ph.t * 2)));
      else if (ph.id === "settle") left = onFore.clone().lerp(sup, ease(ph.t));
      else left = onFore;
    } else if (ph && style === "gate") {
      // Portilla: la mano de apoyo va y viene de la cartuchera a la portilla (lado derecho del tambor) con cada bala
      const gate = h.magwell.clone().add(new THREE.Vector3(-0.005, 0.012, 0.03));
      if (ph.id === "round") left = ph.t < 0.5 ? gate.clone().lerp(pouch, ease(ph.t * 2)) : pouch.clone().lerp(gate, ease((ph.t - 0.5) * 2));
      else if (ph.id === "gate" || ph.id === "tilt") left = sup.clone().lerp(gate, ease(ph.t));
      else if (ph.id === "close") left = gate;
      else if (ph.id === "settle") left = gate.clone().lerp(sup, ease(ph.t));
    } else if (ph && style === "cylinder") {
      // Revólver: la mano bascula el tambor (sale a la izquierda), lo vacía, mete un cargador rápido y lo cierra.
      // Si hay recorrido real (poses.json), lo sigue con el tambor abierto como ancla central.
      const cyl = this.mag ? this.mag.object.position.clone().sub(this.mag.base) : new THREE.Vector3();
      const atCyl = h.magwell.clone().add(cyl);
      const real = sequencePathAt(tipo ?? "revolver", "reload", this.reloadProg,
        { ...anchors, mag: [atCyl.x, atCyl.y, atCyl.z] }, this.spec!.seed);
      const ori = sequenceOrientAt(tipo ?? "revolver", "reload", this.reloadProg,
        { ...anchors, mag: [atCyl.x, atCyl.y, atCyl.z] }, this.spec!.seed);
      if (real) {
        left = new THREE.Vector3(real.pos[0], real.pos[1], real.pos[2]);
        pathCurl = real.curl;
        if (ori) { pathOrient = ori; pathTarget = atCyl; }
      } else if (ph.id === "open") left = sup.clone().lerp(atCyl, ease(ph.t));
      else if (ph.id === "eject") left = atCyl;
      else if (ph.id === "load") left = ph.t < 0.45 ? atCyl.clone().lerp(pouch, ease(ph.t / 0.45)) : pouch.clone().lerp(atCyl, ease(Math.min(1, (ph.t - 0.45) / 0.4)));
      else if (ph.id === "close") left = atCyl.clone().add(new THREE.Vector3(0, 0, 0.02 * tri(ph.t, 0, 1)));
      else if (ph.id === "settle") left = atCyl.clone().lerp(sup, ease(ph.t));
    } else if (ph) {
      // Recarga real por clase (src/data/poses.json, generado desde los aportes). Fusiles/bullpups conservan su
      // recorrido; pistolas, revólveres, subfusiles, cerrojos y ametralladoras usan `reload_empty` cuando el cargador
      // estaba vacío. Sin dato, camino procedural.
      const seq: HandSequence = tipo && EMPTY_RELOAD.includes(tipo) && !this.tacReload && hasSequence(tipo, "reload_empty")
        ? "reload_empty" : "reload";
      const prog = this.reloadProg;
      const real = sequencePathAt(tipo ?? "", seq, prog, anchors, this.spec!.seed)
        ?? (seq !== "reload" ? sequencePathAt(tipo ?? "", "reload", prog, anchors, this.spec!.seed) : null);
      const ori = sequenceOrientAt(tipo ?? "", seq, prog, anchors, this.spec!.seed)
        ?? (seq !== "reload" ? sequenceOrientAt(tipo ?? "", "reload", prog, anchors, this.spec!.seed) : null);
      if (real) {
        left = new THREE.Vector3(real.pos[0], real.pos[1], real.pos[2]);
        pathCurl = real.curl;
        if (ori) { pathOrient = ori; pathTarget = h.magwell.clone(); }
      } else {
        const mag = this.mag ? this.mag.object.position.clone().sub(this.mag.base) : new THREE.Vector3();
        const atMag = h.magwell.clone().add(mag);
        const pumpRack = this.anim.reloadOverride?.rackPart === "pump";
        if (ph.id === "grab") left = sup.clone().lerp(atMag, ease(ph.t));
        else if (ph.id === "out") left = atMag;
        else if (ph.id === "pouch") {
          // Ida a la cartuchera con la mano vacía (el cargador viejo cae al suelo) y vuelta con el nuevo en la mano
          // La cartuchera está abajo a la izquierda de la vista (en espacio de cámara; el arma va girada al recargar)
          const away = m.group.worldToLocal(this.camera.localToWorld(new THREE.Vector3(-0.16, -0.5, -0.22)));
          if (ph.t < 0.5) left = atMag.clone().lerp(away, ease(ph.t * 2));
          else {
            left = away.clone().lerp(atMag, ease((ph.t - 0.5) * 2));
            if (this.mag) { this.mag.object.visible = true; this.mag.object.position.copy(this.mag.base).add(left.clone().sub(h.magwell)); }
          }
        }
        else if (ph.id === "in") left = atMag;
        // (19-12, nota «la mano arriba después de recargar»: escopeta de cargador) se arma el guardamanos de bombeo, que está
        //  DEBAJO del cañón: la mano lo lleva atrás y adelante desde su apoyo, no va a la palanca de arriba del cajón.
        else if (ph.id === "rack" && !this.tacReload && pumpRack) left = sup.clone().add(new THREE.Vector3(-0.06 * tri(ph.t, 0, 1), 0, 0));
        else if (ph.id === "rack" && !this.tacReload) left = h.charge.clone().add(new THREE.Vector3(-0.05 * tri(ph.t, 0, 1), 0.01, 0.03));
        else if (ph.id === "rack") left = atMag.clone().lerp(sup, ease(ph.t)); // táctica: la mano vuelve directa al guardamanos
        else if (ph.id === "settle") left = this.tacReload || pumpRack ? sup.clone() : h.charge.clone().lerp(sup, ease(ph.t));
      }
    } else if (this.cycleT > 0 && this.spec?.fireMode === "pump") {
      // (notas2 00:46) solo si la escopeta tiene una corredera REAL: sin pieza de bombeo (guardamanos de madera,
      // funda…) la mano se deslizaba sola por el aire y parecía que algo raro pasaba con ella. Se queda en su anclaje.
      // (27/12) Sigue siendo el agarre de reposo, medido y envuelto; el recorrido se le suma al final. Antes
      // pasaba a una mano genérica y los dedos aparecían por encima del cajón en cada tiro.
      left = sup.clone();
    }
    // 93 (E13): recarga del lanzador bajo el cañón: recorrido real de la mano (traba → abrir → cartuchera con el
    // proyectil → insertar → cerrar → volver al apoyo); la curva de fases vive en ubgl.ts (ubglReloadAnim).
    const ua = this.ubglAnchorSet(m);
    const udef = ubglOf(this.spec)?.def;
    if (this.ubglAmmoProp) this.ubglAmmoProp.visible = false;
    if (this.ubglReload && ua) {
      const f = 1 - this.ubglReload.remaining / this.ubglReload.duration;
      const A = ubglReloadAnim(f);
      const away = m.group.worldToLocal(this.camera.localToWorld(new THREE.Vector3(-0.16, -0.5, -0.22)));
      const rest = fin(h.support) ? h.support.clone() : h.grip.clone();
      const at = A.phase === "latch" ? rest.clone().lerp(ua.latch, ease(THREE.MathUtils.clamp((f - 0.02) / 0.16, 0, 1)))
        : A.phase === "open" ? ua.latch.clone().add(new THREE.Vector3(0, -0.012 * A.open, 0.006 * A.open))
          : A.phase === "fetch" ? ua.latch.clone().lerp(away, A.fetch)
            : A.phase === "insert" ? ua.latch.clone().lerp(ua.mouth, A.insert)
              : A.phase === "close" ? ua.mouth.clone().lerp(ua.latch, THREE.MathUtils.clamp((f - 0.74) / 0.1, 0, 1))
                : ua.latch.clone().lerp(rest, A.ret);
      left = at;
      // Dedos: agarre en la traba, puño cerrado con el proyectil, empuje al insertar
      pathCurl = A.carry > 0.02 ? C(1.32, 1.0) : A.phase === "insert" ? C(0.38, 0.5) : C(1.15, 0.7);
      pathOrient = null; pathTarget = null;
      if (A.carry > 0.02 && A.insert < 0.9 && udef && udef.kind !== "shotgun") {
        const prop = this.ensureUbglAmmoProp(udef.kind);
        prop.visible = true;
        prop.position.copy(toCam(at)).add(new THREE.Vector3(0.008, 0.012, 0.01));
      }
    } else if (this.ubglOn && ua) {
      // Lanzador activo: la mano de apoyo se pasa a SU tubo (agarre delantero), no al guardamanos del arma
      left = ua.hold;
      pathCurl = C(1.25, 0.7); pathOrient = null; pathTarget = null;
    }
    // Cerrojo: lo acciona la mano derecha (va a la manilla, a la derecha del cajón, tira atrás y vuelve); la izquierda sujeta
    // (cuatro tiempos: a la manilla, arriba, atrás, adelante, abajo y de vuelta a la empuñadura)
    const manual = this.spec?.fireMode === "bolt";
    const bc = (this.keyed?.track === precisionRight || this.keyed?.track === precisionTac) ? reloadStroke(this.keyed.t, manual)
      : this.cycleT > 0 && manual ? boltCurve(1 - this.cycleT / this.cycleDur) : null;
    if (manual && this.puerto) abrirVentana(this.puerto, bc?.pull ?? 0);
    const reach = bc?.reach ?? 0;
    if (this.cerrojo) { const z = this.cerrojo; z.o.position.x = z.x0 - (bc ? bc.pull * (this.keyed ? this.anim.p.reload.rackTravel : this.anim.p.cycle.travel) : 0); z.o.rotation.x = -z.alza * (bc?.lift ?? 0); }
    // Agarre de cada mano (marco del arma en primera persona: -Z boca, +Y arriba, +X derecha)
    const hq = camQ.clone().multiply(this.holder.getWorldQuaternion(new THREE.Quaternion())); void orient;
    const kind: HandKind = ph ? (style === "shells" ? (ph.id === "rack" ? "under" : "grab") : ph.id === "rack" || ph.id === "settle" ? "grab" : "grab")
      : supportKind(left && base && left.equals(base) ? (k > 0.5 ? adsS : hipS) : undefined, this.spec?.type);
    const pose = (at: THREE.Vector3, g: HandGrip, curl: Curl): HandPose => ({ pos: toCam(at).add(g.off.clone().applyQuaternion(hq)), orient: hq.clone().multiply(g.q), curl });
    const R = this.spec?.type === "pistol" || this.spec?.type === "revolver" ? GRIPS.rightHandgun : GRIPS.right, sp = this.sprintT;
    const trig = 0.85 + 0.25 * this.trigT - 0.1 * sp;
    // (armas cortas: el índice va cerrado sobre el gatillo y el pulgar pegado al armazón; validado por el usuario)
    const shortGun = this.spec?.type === "pistol" || this.spec?.type === "revolver";
    // Índice de la mano del gatillo: sobre el gatillo al disparar/apuntar y recto sobre el armazón cuando no se dispara.
    const onTrig = shortGun || this.onTrigT > 0 || this.aimT > 0.3 || this.trigT > 0.05 || this.reloadT > 0;
    // (90) Fuera del gatillo el índice va recto, siguiendo el eje del agarre hacia la boca (+X del arma).
    const idx = onTrig ? Math.max(shortGun ? 1.5 : 0.85, trig) + 0.15 * this.trigT - 0.1 * sp : 0;
    const rightStyle: Curl = { fingers: [idx, Math.max(1.7, 1.02) - 0.1 * sp, Math.max(1.7, 1.06) - 0.1 * sp, Math.max(1.7, 1.1) - 0.1 * sp], thumb: (shortGun ? 0.55 : 0.62) - 0.15 * sp };
    // (encargo 68) Agarre por geometría: cada mano RODEA la sección real de la malla medida alrededor de su anclaje
    // (palma a ras de la cara correcta y falanges cerradas hasta tocar). `GRIPS` queda como estilo y respaldo.
    const gq = camQ.clone().multiply(m.group.getWorldQuaternion(new THREE.Quaternion()));
    const fits: FitJob[] = [];
    const geoPose = (side: 1 | -1, at: THREE.Vector3, style: Curl, dynamic = false, under = false, queue = true): HandPose | null => {
      const job = this.geoJob(m, side, at, dynamic, k, under);
      if (!job) return null;
      const cached = this.gripFits.get(job.key);
      const fit = cached && cached.hand === job.hand ? cached.fit : null;
      if (!fit && queue) fits.push(job);
      return {
        pos: toCam(job.frame.pos), orient: gq.clone().multiply(job.frame.orient),
        curl: fit ? this.geoCurl(fit, style, side, sp, under) : style, thumbTurn: fit?.thumbTurn, support: under || undefined,
      };
    };
    const rightGeo = geoPose(1, h.grip, rightStyle);
    // (90) En el agarre medido manda la mano; el antebrazo y el hombro son los que ceden.
    let right = rightGeo ? { ...rightGeo, anchored: true } : pose(h.grip, R, rightStyle);
    // (91b) Pulgar de disparo por la izquierda, sobre los dedos: el ajuste libre lo escondía y la mano parecía una pinza.
    if (rightGeo && right.curl.thumbPhal) right.curl = { ...right.curl, thumbPhal: shortGun ? [0.35, 0.5, 0.4] : [0.6, 0.55, 0.45] };
    // (tarea 13: muñeca casi recta pero sin seguir del todo el eje de la mano: con 1 el antebrazo venía hacia la cámara y
    //  se veía como un bloque enorme abajo a la derecha)
    if (this.spec?.type === "pistol" || this.spec?.type === "revolver") { right.straight = 0.35; right.elbowDrop = 0.12; } // (brazo elevado, muñeca sin torcer de lado: notas 04/12)
    // (tarea 13: el antebrazo derecho baja en diagonal hacia la esquina inferior derecha, como en las referencias; si
    //  venía hacia la cámara se veía la manga cortada como un bloque)
    if (this.spec?.type === "pistol" || this.spec?.type === "revolver") right = { ...right, fore: this.handgunFore(HG_FORE, hq), girth: 0.8 - 0.22 * ease(this.aimT), handScale: this.adsHandNow() };
    // (el francotirador ya no encoge la mano al apuntar: con el 70 % los dedos no llegaban a la empuñadura)
    // (el pulgar del modelo, aun cerrado, salía hacia fuera a 45°: con su giro pasa por delante y rodea la empuñadura;
    //  con el agarre por geometría el giro lo busca el ajuste, que ya lo pone en oposición al otro lado)
    if (reach <= 0.3 && right.curl.thumbPhal === undefined) right.thumbTurn = 0.75;
    // (tarea 13, validado por el usuario en el revólver: el pulgar girado hacia dentro rodea la empuñadura sin asomar)
    if (reach <= 0.3 && this.spec?.type !== "pistol" && right.curl.thumbPhal === undefined) right.thumbSwing = 1.2;
    // (revólver: el pulgar plegado junto al martillo; recto salía hacia la izquierda como un dedo «asomando»)
    const L = GRIPS[kind], lc = L.curl;
    const loose: Curl = { fingers: lc.fingers.map((f) => f - 0.2 * sp) as Curl["fingers"], thumb: lc.thumb - 0.15 * sp };
    // Hombros: siguen la mitad de los movimientos rápidos del arma (retroceso, balanceo) respecto a su media lenta
    const hc = this.camera.worldToLocal(this.holder.getWorldPosition(new THREE.Vector3()));
    if (!this.holdAvg) this.holdAvg = hc.clone(); else this.holdAvg.lerp(hc, Math.min(1, dt * 2.5));
    const shoulder = hc.clone().sub(this.holdAvg).multiplyScalar(0.5).clampLength(0, 0.08);
    // Agarre a dos manos derivado del reposo de la referencia (pistolas y revólveres)
    const gdat = tipo === "pistol" || tipo === "revolver" ? gripAt(tipo, anchors, this.spec?.seed ?? 0) : null;
    // Sacar e inspeccionar con el recorrido real: el apoyo llega desde abajo al sacar y sube a la corredera/tambor
    // (armas cortas) o al cerrojo/palanca (largas con dato) al inspeccionar. Su reposo es la pose de apoyo, para no
    // saltar al acabar.
    if (!this.keyed && left && base && (gdat || hasSequence(tipo ?? "", "draw") || hasSequence(tipo ?? "", "inspect"))) {
      // Armas cortas: reposo en el agarre a dos manos derivado de la referencia; largas: el propio apoyo del arma.
      let restL: [number, number, number] = anchors.rest;
      if (gdat) {
        const r = m.group.worldToLocal(this.camera.localToWorld(right.pos.clone()));
        restL = [r.x + gdat.offset[0], r.y + gdat.offset[1], r.z + gdat.offset[2]];
      }
      const ga = { ...anchors, rest: restL };
      const kDraw = this.drawIn > 0 ? 1 - this.drawIn : -1;
      const kInsp = this.inspectIn !== null ? tri(this.inspectIn, 0, 1) : -1;
      const k = kDraw >= 0 ? kDraw : kInsp;
      const seq = kDraw >= 0 ? "draw" : "inspect";
      const real = k >= 0 ? sequencePathAt(tipo ?? "", seq, k, ga, this.spec!.seed) : null;
      const ori = k >= 0 ? sequenceOrientAt(tipo ?? "", seq, k, ga, this.spec!.seed) : null;
      if (real) { left = new THREE.Vector3(real.pos[0], real.pos[1], real.pos[2]); pathCurl = real.curl; }
      if (ori) { pathOrient = ori; pathTarget = seq === "inspect" ? h.charge.clone() : h.grip.clone(); }
    }
    // La mano de apoyo viaja (en coordenadas del arma) solo en los saltos de agarre reales: cartuchera, cambio de soporte
    if (left) { if (!this.leftLocal || this.leftLocal.distanceTo(left) < 0.02) this.leftLocal = left.clone(); else this.leftLocal.lerp(left, Math.min(1, dt * 14)); }
    else this.leftLocal = null;
    // Pistola a dos manos: agarre en C. La izquierda se coloca respecto a la derecha según el reposo de la referencia
    // (`gripAt`: dirección y diferencia entre dedos), con la muñeca recta para que no parezca un palo cruzado
    // (encargo 68: la mano de apoyo también RODEA lo que agarra —guardamanos, empuñadura vertical, cargador,
    //  bomba— cuando está en su anclaje; en los recorridos de recarga manda la pista y el estilo de `GRIPS`)
    // (la de apoyo no cae sobre el anclaje del modelo: va algo atrás, a un brazo cómodo; en reposo se mide la sección
    //  en su punto real —una vez por sitio—, durante recargas e inspección se deja el estilo de `GRIPS` de siempre)
    // (19-12) Tramo de pista que solo pide la mano en reposo (inspección de armas largas): es el MISMO agarre de reposo,
    //  con su orientación y su holgura medida; antes se rehacía como mano suelta y los dedos quedaban por encima del arma.
    const kl = this.keyed?.track.left ? sampleLeft(this.keyed.track.left, this.keyed.t) : null;
    const keyedRest = !!kl && [kl.a, kl.b].every((L) => L.at === "rest" && !L.off && !L.offW && !L.dir && !L.hand);
    // (AST-014) Al sacar, el «reposo» al que llega la pista es el agarre de verdad (medido, envuelto y con holgura): antes era uno
    //  sin medir y al acabar la mano izquierda saltaba 8–10 cm de golpe. Mientras la pista mande, solo sirve de destino.
    const drawing = this.drawIn > 0 && this.keyed?.action === "draw" && !!this.keyed.track.left;
    // Resolver el apoyo medido en ambos extremos, también mientras la mano viaja.
    const usesRest = !!kl && (kl.a.at === "rest" || kl.b.at === "rest");
    const pumping = this.cycleT > 0 && this.spec?.fireMode === "pump";
    const leftRest = !ph && (this.cycleT <= 0 || manual || pumping) && (!this.keyed?.track.left || usesRest || drawing) && !pathOrient && (this.drawIn <= 0 || drawing) && (this.inspectIn === null || usesRest) && !this.ubglReload && !(this.ubglOn && this.ubglPivots.length > 0);
    const underLeft = leftRest && !!h.supportSegment && !h.supportWrap && (!handgun || twoHanded) && (sNow === "front" || (sNow === "frame" && !handgun) || sNow === "custom" || sNow === "pump");
    const sightPenalty = (p: HandPose) => {
      const palm = m.group.worldToLocal(this.camera.localToWorld(p.pos.clone()));
      const bore = Math.max(0, palm.y - m.muzzle.y - 0.001);
      const cone = k > 0.35 ? Math.max(0, aimConePenetration(supportHandPoints(p)) + 0.002) : 0;
      return bore * 8 + cone;
    };
    let leftPose: HandPose | null = null;
    if (left && this.leftLocal && underLeft) {
      let bestAt = this.leftLocal.clone();
      let best = geoPose(-1, bestAt, loose, true, true, false) ?? pose(bestAt, L, loose);
      const initialSight = sightPenalty(best);
      let score = initialSight; // (el alcance lo resuelve solveArmV2 acercando el hombro: retroceder aquí arrastraba la mano a t = 0)
      const seg = h.supportSegment!, t0 = THREE.MathUtils.clamp((bestAt.x - seg.start[0]) / (seg.end[0] - seg.start[0] || 1), 0, 1);
      if (score > 0) {
        const options: { t: number; drop: number }[] = [];
        // Bajar la palma solo resuelve la mira, nunca el alcance: para eso se retrocede dentro del segmento.
        if (initialSight > 0) for (const d of [0.008, 0.016, 0.024, 0.036, 0.05, 0.065]) options.push({ t: t0, drop: d });
        const drops = initialSight > 0 && k > 0.35 ? [0, 0.016, 0.036, 0.065] : [0];
        // (4c: en el bullpup el guardamanos queda justo bajo la línea de mira; retroceder acercaba la mano a la cámara y la
        //  agrandaba hasta tapar la vista. Ahí solo se baja la palma.)
        if (sNow !== "pump" && this.spec?.type !== "bullpup") for (let i = 1; i <= Math.ceil(t0 / 0.05); i++) for (const d of drops) options.push({ t: Math.max(0, t0 - i * 0.05), drop: d });
        const seen = new Set<string>();
        for (const o of options) {
          const id = `${o.t.toFixed(2)}:${o.drop}`; if (seen.has(id)) continue; seen.add(id);
          const q = V(...sampleSupportSegment(seg, o.t).at); q.y -= o.drop * (k > 0.35 ? k : 1);
          const p = geoPose(-1, q, loose, true, true, false) ?? { ...pose(q, L, loose), support: true };
          const s = sightPenalty(p);
          if (s < score) { score = s; best = p; bestAt = q; }
          if (s <= 0) { best = p; bestAt = q; break; }
        }
      }
      // (sin reescribir leftLocal: guardar el candidato hacía que cada fotograma retrocediera desde el anterior)
      // Solo el candidato definitivo encola su ajuste por falanges; las pruebas ADS no ensucian la caché.
      leftPose = { ...(geoPose(-1, bestAt, loose, true, true, true) ?? best), support: true };
    } else if (left && this.leftLocal) { const g = geoPose(-1, this.leftLocal, loose, leftRest); leftPose = g ? { ...g, anchored: leftRest } : { ...pose(this.leftLocal, L, loose), anchored: leftRest }; } // (4c: sin sección medida —empuñadura vertical lejana de ametralladora— el hombro fijo no llegaba y la mano se quedaba junto a la derecha)
    // (22/12) A dos manos también la compacta sin sitio delante de la empuñadura (`supportWrap`): antes la izquierda abrazaba el
    //  cajón por encima y los dedos tapaban la vista.
    const wrap = (kind === "wrap" && handgun) || (h.supportWrap && kind === "under" && leftRest && sNow === "front");
    if (leftPose && wrap && (this.drawIn <= 0 || drawing) && (this.inspectIn === null || usesRest)) {
      const r = m.group.worldToLocal(this.camera.localToWorld(right.pos.clone()));
      // (22/12) Pulgares adelante, como en los shooters modernos: la palma contra la cacha izquierda, en el hueco que dejan los
      //  dedos de la derecha, y los suyos por delante, bajo el guardamonte, encima de los otros.
      const anchor = handgunSupportAnchor([r.x, r.y, r.z] as SupportVec, m.sightY ?? h.charge.y);
      const hp = V(r.x + WRAP_AT.x, Math.min(r.y + WRAP_AT.y, anchor[1] + 0.012), WRAP_AT.z);
      const orient = gq.clone().multiply(handBasis(WRAP_FINGERS, WRAP_BACK));
      // Palma hacia la derecha y dedos sobre los de la de disparo; si entra en la mira baja y sale un poco a la izquierda.
      // (notas2 13:36) El pulgar de la mano de apoyo asomaba como un cuerno por detrás de la empuñadura: menos giro
      // lateral y algo más cerrado, tumbado sobre los dedos de la mano de disparo como en las referencias.
      for (let i = 0; i < 8; i++) {
        leftPose = { pos: toCam(hp), orient, curl: { fingers: [1.2, 1.25, 1.3, 1.35], thumb: 0.62 }, thumbTurn: 0.35, straight: 1, support: true };
        if (sightPenalty(leftPose) <= 0) break;
        hp.y -= 0.008; hp.z -= 0.002;
      }
    }
    else if (leftPose && !leftPose.support) leftPose.straight = tipo === "sniper" ? 0.55 : tipo === "lmg" || tipo === "bullpup" ? 0.32 : 0.4; // respaldo v1: el apoyo 88 usa el polo IK, no giros por clase
    // Orientación de muñeca de las referencias (giro respecto al reposo de la secuencia) sobre una base «que agarra»:
    // los dedos apuntan a lo que la mano manipula (cargador, empuñadura, corredera) y el dorso mira arriba/cámara, así
    // el puño del guante no queda de frente (el «disco» negro) y el antebrazo baja hacia el borde inferior de la vista.
    // (el fusil conserva su pose de mano actual hasta su tanda; escopetas, subfusiles, cerrojos, ametralladoras y
    // bullpup ya usan la orientación real)
    if (leftPose && pathOrient && (handgun || tipo === "shotgun" || tipo === "smg" || tipo === "sniper" || tipo === "lmg" || tipo === "bullpup")) {
      const fingers = (pathTarget ? toCam(pathTarget) : toCam(h.grip)).sub(leftPose.pos);
      if (fingers.length() < 0.03) fingers.copy(toCam(h.grip).sub(leftPose.pos));
      if (fingers.lengthSq() < 1e-8) fingers.set(1, 0, -0.6);
      fingers.normalize();
      // Dorso del guante hacia arriba y algo hacia la cámara (se ve el dorso, no la boca del puño). Si los dedos van
      // casi en esa dirección, se usa otro eje para que la base no degeneré.
      const back = Math.abs(fingers.dot(V(-0.3, 0.8, 0.5))) > 0.97 ? V(1, 0, 0) : V(-0.3, 0.8, 0.5);
      const base = handBasis(fingers, back);
      const dq = new THREE.Quaternion(pathOrient[0], pathOrient[1], pathOrient[2], pathOrient[3]);
      const qd = hq.clone().multiply(dq).multiply(hq.clone().invert());
      // Armas cortas: muñeca recta. Largas: el antebrazo de apoyo cae en diagonal hacia el borde inferior, sin quedar
      // como un poste rígido delante de la vista (cerrojos, ametralladoras y bullpup: algo más tumbado que escopetas y
      // subfusiles, que llevan la mano más adelantada).
      leftPose = { ...leftPose, orient: qd.multiply(base), straight: handgun ? 0.85 : tipo === "sniper" ? 0.55 : tipo === "lmg" || tipo === "bullpup" ? 0.34 : 0.45 };
    }
    if (leftPose && pathCurl) leftPose = { ...leftPose, curl: pathCurl }; // dedos de la mano de apoyo según el recorrido (recarga real)
    // Tarea 13: acción con pista de poses clave: la mano izquierda va de pose en pose (anclas del arma o puntos fijos de
    // la cámara); su reposo es la pose de agarre de siempre, así entra y sale sin saltos
    // Recarga de pistola: el codo derecho se abre mientras el arma está arriba, para que el antebrazo no tape el cargador
    // (91d) En cadera el antebrazo derecho entra por la derecha, no desde debajo del arma: se ve la mano, no la muñeca de espaldas
    right = { ...right, open: (shortGun ? (this.spec?.hold?.stance === "shoulder" ? 0.6 : 0.8) : tipo === "lmg" ? 1 : 0.6) * (1 - ease(this.aimT) * (shortGun ? 0 : 1)) };
    if (tipo === "pistol" && this.keyed?.action === "reload" && this.keyed.track.gun) {
      const roll = sampleVec(this.keyed.track.gun, this.keyed.t, [0, 0, 0, 0, 0, 0] as Gun6)[5];
      right = { ...right, open: Math.max(right.open ?? 0, THREE.MathUtils.clamp(-roll / 0.6, 0, 1)) };
    }
    // (91e) Ningún dedo atraviesa: los cierres (y unos milímetros de la mano) resueltos contra el volumen real.
    // (92b) La caché es por arma (`uid` de la pieza), mano y estado: volver a un arma no repite la búsqueda. Se invalida
    // al cambiar de piezas (`forget`) o de mano (el valor guarda la mano con la que se resolvió).
    const adsKey = this.aimT > 0.5 ? 1 : 0;
    const wid = `${this.item?.uid ?? 0}:`;
    const keyR = `${wid}R${adsKey}${onTrig ? 1 : 0}`, keyL = `${wid}L${adsKey}${wrap ? "w" : ""}`;
    /** Altura del centro de una palma en el espacio del arma. */
    const palmY = (p: HandPose) => m.group.worldToLocal(this.camera.localToWorld(p.pos.clone())).y;
    const rightIn = right, leftIn = leftPose;
    const cleared = (p: HandPose, key: string, hand: unknown): HandPose => {
      // (E33, nota 48V «los dedos de abajo desaparecen al disparar») Al disparar en cadera el índice pasa al gatillo y la
      // clave cambia de R·0 a R·1. Esa holgura no se calcula mientras se dispara (`steady` pide el gatillo quieto), así
      // que la mano perdía su ajuste (~8 mm) y medio, anular y meñique se hundían en la empuñadura durante 1,2 s. Mientras
      // falte, vale la del mismo apuntado con el otro estado del gatillo; el índice sigue la pose viva (gatillo o recto).
      const { c, viaTrig } = pickClear(this.gripClear, key, adsKey, p === rightIn);
      if (!c || c.hand !== hand) return p;
      const w: (number[] | undefined)[] = c.res.phal.map((a) => a.slice());
      if (hand === this.arms.rightHand) this.clearApplied.R = c.res; else this.clearApplied.L = c.res;
      if (viaTrig) w[0] = undefined; // (índice del estilo: cerrado sobre el gatillo con `trigT`, o recto)
      else if (p === rightIn && onTrig && w[0]) w[0] = [w[0][0] + 0.06 * this.trigT, w[0][1] + 0.1 * this.trigT, w[0][2], w[0][3]];
      return { ...p, pos: p.pos.clone().add(c.res.offset.clone().applyQuaternion(gq)), orient: gq.clone().multiply(c.res.rot).multiply(gq.clone().invert()).multiply(p.orient), curl: { ...p.curl, phal: w, thumbPhal: c.res.thumbPhal } };
    };
    this.clearApplied = { R: null, L: null };
    const steady = right.anchored && reach <= 0.02 && (!this.keyed || drawing) && !this.gesture.kind && !this.superPose && this.reloadT <= 0 && (this.drawIn <= 0 || drawing) && this.inspectIn === null
      && sp < 0.02 && this.strikeT <= 0 && this.trigT < 0.05 && (this.aimT < 0.02 || this.aimT > 0.98);
    if (right.anchored) right = cleared(right, keyR, this.arms.rightHand);
    if (bc && reach > 0 && this.spec) {
      const caja = m.parts.find(p => p.role === "receiver")?.object, knob = chargePoint(this.spec.parts[0].from, h.charge, "right", caja);
      knob.x -= bc.pull * ((this.keyed?.track === precisionRight || this.keyed?.track === precisionTac) ? this.anim.p.reload.rackTravel : this.anim.p.cycle.travel);
      if (this.cerrojo && caja) { const z = this.cerrojo, y = knob.y, a = z.bola.clone().applyAxisAngle(V(1, 0, 0), -z.alza * bc.lift).sub(z.bola); knob.y = y + a.y; knob.z += a.z; } else knob.y += bc.lift * 0.018;
      knob.z += 0.027 + 0.035 * Math.sin(Math.PI * reach);
      const hand = gq.clone().multiply(handBasis(V(0.55, 0.3, -0.78), V(0, 0.9, 0.42)));
      const close = reach * reach;
      right = { ...right, pos: right.pos.clone().lerp(toCam(knob), reach),
        orient: right.orient.clone().slerp(hand, reach),
        curl: { fingers: right.curl.fingers.map((f, i) => f + (0.95 + i * 0.08 - f) * close) as Curl["fingers"],
          thumb: right.curl.thumb + (0.88 - right.curl.thumb) * close }, anchored: true };
    }
    if (leftPose && (leftPose.support || (leftRest && (usesRest || this.reloadT <= 0)))) leftPose = cleared(leftPose, keyL, this.arms.leftHand);
    if (pumping && leftPose && this.moving.pump) leftPose = { ...leftPose, pos: leftPose.pos.clone().add(pumpOff.clone().applyQuaternion(gq)) };
    if (this.keyed?.track.left) leftPose = this.keyedLeft(this.keyed, leftPose, m, toCam, hq, sup);
    // Gesto de equipamiento/granada (encargo 34): capa sobre la mano libre. La recarga no se cancela ni se toca: si la
    // izquierda está recargando, el gesto lo hace la derecha; el arma y sus piezas no cambian.
    const gk = this.gesture.kind, gc = this.gesture.curve();
    if (gk && gc && !this.superPose) {
      if (this.gesture.side === 1) right = this.gestureHand(right, 1, gc, gk);
      else if (this.reloadT <= 0) {
        // (pistola a una mano: la izquierda está fuera de cuadro y no tiene pose; entra una mano desde abajo al gesto)
        const base = leftPose ?? { pos: new THREE.Vector3(-0.2, -0.5, -0.3), orient: hq.clone().multiply(GRIPS.grab.q), curl: GRIPS.grab.curl };
        leftPose = this.gestureHand(base, -1, gc, gk);
      }
    }
    // Cerrojos, ametralladoras y bullpup: la mano de apoyo suele quedar baja en cadera; el codo se abre hacia fuera para
    // que el antebrazo salga en diagonal por el borde inferior (como en las referencias), no como un poste vertical.
    // (francotirador: menos apertura; el antebrazo cae más hacia el borde inferior, no cruza la pantalla)
    if (leftPose && !leftPose.support && (tipo === "sniper" || tipo === "lmg" || tipo === "bullpup")) leftPose = { ...leftPose, flare: tipo === "sniper" ? 0.5 : 1, girth: tipo === "sniper" ? 0.78 : undefined };
    // Francotirador: la mano de apoyo recarga por el lado de la cámara; al ir al cargador y al volver se acerca por el
    // mismo rayo de vista (escala alrededor de la cámara: la posición en pantalla no cambia) para que no quede pequeña
    // y tapada por el cajón del arma (el modelo es grande y la mano iba muy atrás).
    if (leftPose && tipo === "sniper" && ph) {
      const near = ph.id === "grab" ? ease(ph.t) : ph.id === "settle" ? 1 - ease(ph.t)
        : ph.id === "out" || ph.id === "pouch" || ph.id === "in" || ph.id === "rack" ? 1 : 0;
      if (near > 0) {
        const dz = 0.12 * near, z = leftPose.pos.z, k = (z + dz) / z;
        leftPose = { ...leftPose, pos: new THREE.Vector3(leftPose.pos.x * k, leftPose.pos.y * k, z + dz) };
      }
    }
    // (tarea 13: armas largas en reposo/apuntando: el antebrazo de apoyo baja casi en vertical hacia el borde inferior
    //  izquierdo y algo más fino; si subía hacia la cámara, en línea con la vista, tapaba la propia mano y se veía como
    //  un tubo enorme)
    if (leftPose && !leftPose.fore && tipo !== "pistol" && tipo !== "revolver") {
      leftPose = { ...leftPose, fore: kind === "vgrip" ? new THREE.Vector3(-0.42, -0.88, 0.2) : new THREE.Vector3(-0.55, -0.78, 0.3), girth: leftPose.girth ?? 0.86 };
    }
    // (88: el apoyo paramétrico ya resolvió la mira deslizándose por el segmento y lleva `support`; `arms.ts`
    //  conserva `supportWithdrawal` solo para recargas/gestos y para el respaldo sin segmento, nunca baja este ancla)
    // (tarea 13: pistolas y revólveres a dos manos: el antebrazo izquierdo, en espejo del derecho, baja hacia la esquina
    //  inferior izquierda, más fino; antes era un bloque de manga junto a la pistola)
    if (leftPose && (tipo === "pistol" || tipo === "revolver")) leftPose = { ...leftPose, fore: this.handgunFore(new THREE.Vector3(-HG_FORE.x, HG_FORE.y, HG_FORE.z), hq), girth: 0.8 - 0.22 * ease(this.aimT), handScale: this.adsHandNow() };
    // (mano izquierda: el pulgar rodea lo que agarra en proporción a lo cerrada que está la mano; abierta, no se mete)
    if (leftPose && leftPose.thumbTurn === undefined) {
      const avg = leftPose.curl.fingers.reduce((a, f) => a + f, 0) / 4;
      leftPose = { ...leftPose, thumbTurn: 0.7 * Math.min(1, Math.max(0, (avg - 0.4) / 0.6)) };
    }
    // (90) Solo los apoyos que siguen en el arma van anclados; un gesto los despega y devuelve el IK de siempre.
    const gesturingR = !!(gk && gc && !this.superPose && this.gesture.side === 1);
    const gesturingL = !!(gk && gc && !this.superPose && this.gesture.side !== 1 && this.reloadT <= 0);
    if (gesturingR) right = { ...right, anchored: false };
    if (leftPose) leftPose = { ...leftPose, anchored: (!!leftPose.support || !!leftPose.anchored) && !gesturingL };
    // Rhino (nota t≈1140): una sola mano en reposo/apuntando/cadera; la izquierda solo entra a recargar o en gestos.
    let leftOut = this.oneHand && this.reloadT <= 0 && !ph && !gesturingL && !this.keyed?.track.left && this.helmetEqT < 0 ? null : leftPose;
    // (22/12) Armas cortas apuntando: los antebrazos suben desde las esquinas de abajo hasta la empuñadura, como en los
    //  shooters modernos; con el IK libre quedaban casi horizontales, como dos alas, y la manga tapaba media pantalla.
    if (shortGun && k > 0 && !ph) {
      const w = (p: HandPose, side: number) => (p.anchored ? { ...p, foreWant: HG_FORE_ADS.clone().multiply(V(side, 1, 1)), foreWantK: k } : p);
      right = w(right, 1); if (leftOut) leftOut = w(leftOut, -1);
    }
    // (AST-014) El agarre se resuelve MIENTRAS se saca el arma, no con ella ya quieta en pantalla: la mano se recolocaba unos
    //  3 cm hasta 2,4 s después. En los fotogramas en los que se mide, la mano va sin retraso a su sitio (la derecha, al
    //  empezar; la izquierda, 6 fotogramas después de aplicarse la derecha, para que no se vea el paso).
    this.clearRest = this.clearJob ? 0 : this.clearRest + 1;
    this.clearFresh = drawing ? 1.2 : Math.max(0, this.clearFresh - dt); // (equipo lento: si no dio tiempo al sacar, se remata enseguida)
    const settle = steady && drawing && !this.clearJob && (this.gripClear.get(keyR)?.hand !== this.arms.rightHand || (keyedRest && this.clearRest >= 6 && this.gripClear.get(keyL)?.hand !== this.arms.leftHand));
    if (leftOut && this.balanceHand > 0 && !this.oneHand && !gesturingL) {
      const open = this.balanceHand;
      leftOut = { ...leftOut, pos: leftOut.pos.clone().addScaledVector(V(-0.013, -0.009, 0), open),
        curl: { fingers: leftOut.curl.fingers.map(f => f + (0.25 - f) * open) as Curl["fingers"],
          thumb: leftOut.curl.thumb * (1 - 0.55 * open) }, thumbTurn: (leftOut.thumbTurn ?? 0.7) * (1 - open) };
    }
    const doneR = this.helmetEqHand(this.v2Clean(right), 1);
    this.arms.update({ right: doneR!, left: this.helmetLeft(this.helmetEqHand(this.v2Clean(leftOut), -1)), dt: settle ? 1 : dt, shoulder, ads: k });
    // El cartucho va donde están de verdad las yemas (una vez colocado el brazo), entre el pulgar y el índice
    if (this.inHand?.shell.visible && this.arms.leftHand.pinch(PINZA)) this.holdShell(m, this.inHand.shell);
    if (this.cockT > 0 && tipo === "revolver" && !this.reloading && !this.hidden && this.spec) {
      cockThumb(this.spec.parts[0].from, 0.42 - this.cockT, this.arms.rightHand.thumb, m.group, h.charge);
    }
    // (encargo 68) Cierres por falanges: una vez por anclaje y mano, con la mano ya puesta en su marco. El resultado
    // se cachea por arma (solo se recalcula si cambia el anclaje o se sustituye la mano), no cuesta en cada fotograma.
    // (91) Con la mano quieta en su sitio: al sacar el arma aún venía de camino y el pulgar se ajustaba en el aire.
    for (const j of fits) {
      const n = (this.gripWait.get(j.key) ?? 0) + 1; this.gripWait.set(j.key, n);
      if (settle ? j.hand === this.arms.leftHand && !keyedRest : this.drawIn > 0 || n < 6) continue;
      this.gripFits.set(j.key, { hand: j.hand, fit: j.hand.fitGrip((w) => sectionDistAt(j.section, j.delta, m.group.worldToLocal(w.clone()))) });
    }
    // (91e) Una mano por fotograma, con todo quieto y los cierres de partida ya medidos; la izquierda, tras la derecha.
    // (al sacar basta con que la mano que toca tenga ya medidos sus dedos; la izquierda, cuando la pista la deja en el arma)
    const pend = fits.some((j) => j.hand === this.arms.rightHand || !drawing || keyedRest);
    this.clearWait = steady && !pend ? this.clearWait + 1 : 0;
    if (this.clearJob) { const t = performance.now(); while (this.clearJob && performance.now() - t < (drawing ? 8 : this.clearFresh > 0 ? 5 : 2.5)) if (this.clearJob.next().done) { this.clearJob = null; this.clearWait = 0; } }
    if (settle ? !pend : this.clearWait >= (this.clearFresh > 0 ? 10 : 20)) {
      if (this.clearJob) { /* (en marcha) */ }
      else if (this.gripClear.get(keyR)?.hand !== this.arms.rightHand) { this.clearGrip(m, keyR, 1, rightIn, { free: onTrig ? [] : [0], ...(tipo === "shotgun" ? { along: true } : { thumbSide: -1, thumbTop: Math.min(palmY(rightIn) + (tipo === "revolver" ? 0.034 : 0.044), shortGun ? (m.sightY ?? 9) - 0.022 : 9) }), trigger: onTrig, tips: { side: -1, at: 0.012 } }); this.clearWait = 0; }
      else if (leftIn && (leftIn.support || leftRest) && (!drawing || keyedRest) && this.gripClear.get(keyL)?.hand !== this.arms.leftHand) { this.clearGrip(m, keyL, -1, leftIn, { wide: wrap, thumbSide: wrap ? -1 : undefined, thumbTop: wrap ? Math.min(palmY(rightIn) + 0.036, (m.sightY ?? 9) - 0.026) : this.supportThumbTop(m, leftIn), tips: wrap ? { side: 1, at: 0.006 } : leftIn.support ? { side: 1, at: 0.012 } : undefined }, wrap); this.clearWait = 0; }
    }
  }

  /**
   * Mezcla el gesto de equipamiento/granada en la pose de una mano (espacio de la cámara): `out` la saca (a la cadera
   * al activar, atrás al lanzar) y `hit` la trae con el toque corto o el golpe hacia delante (la suave, por debajo).
   */
  private gestureHand(p: HandPose, side: 1 | -1, c: GestureCurve, kind: GestureKind): HandPose {
    const out = c.out, hit = c.hit, rot = new THREE.Euler();
    // Puntos de la mano en el espacio de la cámara (espejados para la derecha): no dependen de dónde esté el arma, así
    // el gesto se ve igual con cualquier arma. La cadera queda al borde inferior (la mano baja y vuelve a asomar).
    const hip = new THREE.Vector3(0.16 * side, -0.27, -0.55);
    const softBack = new THREE.Vector3(0.25 * side, -0.26, -0.3), softFwd = new THREE.Vector3(0.06 * side, -0.06, -0.5);
    const pos = p.pos.clone();
    if (kind === "activate") {
      pos.lerp(hip, out); // (baja hasta la cadera)
      pos.add(new THREE.Vector3(0, -0.02 * hit, -0.05 * hit)); // (toque corto hacia delante y abajo)
      rot.set(-0.55 * out - 0.25 * hit, 0, 0.12 * side * out);
    } else if (kind === "throw") {
      // (02/12: antes el final quedaba a 72 cm, fuera del alcance: el brazo subía recto como un palo y se quedaba ahí
      //  con el puño cerrado. Ahora: preparación alta junto a la cabeza con la muñeca echada atrás, lanzamiento
      //  adelante y abajo con el brazo aún doblado, y la mano se abre al soltar)
      //  (la preparación va arriba y atrás, casi fuera de cuadro, con los nudillos hacia la cámara; la suelta cruza por
      //  delante con la palma abajo. Orientaciones en el espacio de la cámara: igual con cualquier arma)
      const wind = new THREE.Vector3(0.22 * side, 0.03, -0.36), rel = new THREE.Vector3(0.09 * side, -0.05, -0.4);
      pos.lerp(wind, out).lerp(rel, hit);
      const qWind = handBasis(new THREE.Vector3(-0.25 * side, 0.85, -0.45), new THREE.Vector3(0.45 * side, 0.1, 0.9));
      const qRel = handBasis(new THREE.Vector3(-0.15 * side, -0.25, -0.95), new THREE.Vector3(0.1 * side, 1, 0.1));
      const orient = p.orient.clone().slerp(qWind, 0.6 * out).slerp(qRel, 0.75 * hit);
      const open = THREE.MathUtils.smoothstep(hit, 0.55, 0.9);
      const g = c.grip * (1 - open);
      const curl: Curl = { fingers: p.curl.fingers.map((f) => f + (1.2 - f) * g) as Curl["fingers"], thumb: p.curl.thumb + (0.85 - p.curl.thumb) * g };
      if (open > 0) curl.fingers = curl.fingers.map((f) => f * (1 - 0.7 * open)) as Curl["fingers"];
      return { ...p, pos, orient, curl, support: false }; // (sin `support`: con él la IK acercaba el hombro a la muñeca y asomaba el corte de la manga)
    } else if (kind === "nade") {
      // Latigazo: muñeca atrás al recoger, palma abierta hacia delante al soltar y mano floja al volver
      const q = this.gestureHold ? this.gestureHold.t : this.gesture.progress;
      const { pos, wind, release } = this.nadeHandPose(q, side, p.pos);
      const qWind = handBasis(new THREE.Vector3(-0.2 * side, 0.9, -0.3), new THREE.Vector3(0.75 * side, 0.1, 0.6));
      const qRel = handBasis(new THREE.Vector3(-0.35 * side, 0.12, -0.93), new THREE.Vector3(0.35 * side, 0.92, 0.0));
      const orient = p.orient.clone().slerp(qWind, wind).slerp(qRel, release);
      const mix = (f: number, i: number) => { const g = f + ((0.75 + 0.08 * i) - f) * wind; return g + ((0.12 + 0.07 * i) - g) * release; };
      const curl: Curl = { fingers: p.curl.fingers.map(mix) as Curl["fingers"], thumb: p.curl.thumb + (0.5 - p.curl.thumb) * wind + (0.1 - p.curl.thumb) * release };
      return { ...p, pos, orient, curl, support: false };
    } else if (kind === "inject") {
      // Inyector (28/12): puño cerrado con el pulgar en el pulsador; la pose entera sale de `injectHandPose`
      const q = this.gestureHold ? this.gestureHold.t : this.gesture.progress, inj = this.injectHandPose(q, side), w = THREE.MathUtils.smoothstep(q, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(q, 0.88, 1));
      const curl: Curl = { fingers: p.curl.fingers.map((f, i) => f + ((0.2 + (0.92 + 0.05 * i) * inj.curl) - f) * w) as Curl["fingers"], thumb: p.curl.thumb + (0.12 + 0.3 * inj.curl + 0.3 * inj.thumb - p.curl.thumb) * w };
      return { ...p, pos: p.pos.clone().lerp(inj.pos, w), orient: p.orient.clone().slerp(inj.orient, w), curl, support: false };
    } else if (kind === "detonate") {
      const q = this.gestureHold ? this.gestureHold.t : this.gesture.progress, r = poseDetonador(q, side), w = r.w;
      return { ...p, pos: p.pos.clone().lerp(r.pos, w), orient: p.orient.clone().slerp(r.orient, w), curl: { fingers: p.curl.fingers.map((f, i) => f + (1.0 + 0.05 * i - f) * w) as Curl["fingers"], thumb: p.curl.thumb + (0.4 - p.curl.thumb) * w, ...(w > 0.35 ? { phal: r.phal, thumbPhal: r.thumbPhal } : {}) }, support: false };
    } else if (kind === "palm" || kind === "slash") {
      const q = this.gestureHold ? this.gestureHold.t : this.gesture.progress, r = poseEnergia(this.gestoEnergia, q, side, this.palmHold, performance.now() / 1000), w = r.w;
      const pos = p.pos.clone().lerp(r.pos, w), orient = p.orient.clone().slerp(r.orient, w); this.palmAt.copy(new THREE.Vector3(0, -0.075, -0.075).applyQuaternion(orient).add(pos)); this.filoAt[0].set(side * 0.03, 0, -0.03).applyQuaternion(orient).add(pos); this.filoAt[1].set(side * 0.045, 0, -0.56).applyQuaternion(orient).add(pos);
      const curl: Curl = { fingers: p.curl.fingers.map((f, i) => f + (r.phal[i][1] / 1.15 - f) * w) as Curl["fingers"], thumb: p.curl.thumb + (r.thumb - p.curl.thumb) * w, ...(w > 0.35 ? { phal: r.phal } : {}) };
      return { ...p, pos, orient, curl, support: false };
    } else {
      // Desplegar (27/12): la mano se recoge abajo y suelta el aparato de abajo arriba, con la palma vuelta hacia él
      pos.lerp(softBack, out).lerp(softFwd, hit);
      const qB = handBasis(new THREE.Vector3(-0.2 * side, -0.25, -0.95), new THREE.Vector3(0.9 * side, 0.3, 0.1)), qF = handBasis(new THREE.Vector3(-0.3 * side, 0.45, -0.84), new THREE.Vector3(0.15 * side, -0.85, -0.5));
      const orient = p.orient.clone().slerp(qB, 0.8 * out).slerp(qF, 0.85 * hit), g = c.grip * 0.6;
      return { ...p, pos, orient, curl: { fingers: p.curl.fingers.map((f, i) => { const v = f + (0.85 - f) * g; return v + (0.15 + 0.06 * i - v) * hit; }) as Curl["fingers"], thumb: p.curl.thumb + (0.2 - p.curl.thumb) * hit }, support: false };
    }
    const grip = c.grip;
    const curl: Curl = {
      fingers: p.curl.fingers.map((f) => f + (1.2 - f) * grip) as Curl["fingers"],
      thumb: p.curl.thumb + (0.85 - p.curl.thumb) * grip,
    };
    return { ...p, pos, orient: p.orient.clone().multiply(new THREE.Quaternion().setFromEuler(rot)), curl, support: false };
  }

  private fire(moving: number, echo = false) {
    const s = this.spec!, it = this.item!; this.trigT = 1;
    // Retícula: se abre con cada disparo y se acumula en ráfaga (solo visual: la dispersión real no cambia)
    this.crossKick = Math.min(1.8, this.crossKick + 0.35 + (100 - s.stats.precision) / 160 + (["shotgun", "sniper", "revolver"].includes(claseDe(s)) ? 0.4 : 0));
    const fx = this.fx!;
    const ammoBefore = it.ammo, cap = this.magCap;
    const fullMag = ammoBefore >= cap;
    const ammoFrac = Math.min(1, ammoBefore / Math.max(1, cap));
    if (!echo) {
      // Balas por disparo (racimo gasta varias; en furia, ninguna) y calor (armas que se sobrecalientan)
      if (!this.buff.freeAmmo && !(this.perks.ammoSave > 0 && Math.random() < this.perks.ammoSave)) it.ammo -= Math.min(it.ammo, fx.ammoPerShot());
      this.cooldown = 60 / (s.stats.cadencia * fx.rateMult() * this.buff.rate * this.perks.rate * this.perks.armorRate);
      const hp = fx.heatPerShot(); if (hp) { this.heat = Math.min(1, this.heat + hp); if (this.heat >= 1) { this.overheatT = fx.overheatTime(); this.sfx("empty"); } }
      if (fx.orbs()) this.cooldown = Math.max(this.cooldown, SUNCORE.minGap);
    }
    this.shotCount++;
    if (!echo) this.hooks.onShot?.(false, !!accessory(s.muzzle)?.quiet);
    if (s.fireMode === "pump" || s.fireMode === "bolt") {
      this.cycleT = this.cycleDur = CYCLE_TIME[s.fireMode];
      // Ciclo con las muestras del pack (cerrojo: atrás/adelante…; bombeo: atrás/adelante), repartidas por el gesto
      const kind = cycleKind(this.actionOf?.(s), s.fireMode, s.type), files = soundManifest && kind ? cycleSounds(soundManifest, claseDe(s), kind) : [];
      if (files.length) { const a = audio(), t0 = a.currentTime + (s.fireMode === "bolt" ? 0.28 : 0.1), span = this.cycleDur * 0.6; files.forEach((f, k) => playSample(sample(f), 0.6, 1, t0 + (k / Math.max(1, files.length - 1)) * span * (files.length > 1 ? 1 : 0))); }
      setTimeout(() => { if (!files.length) this.sfx("cycle"); if (this.item === it) this.ejectCasing(); }, s.fireMode === "bolt" ? 380 : 170);
    } else if (cycleKind(this.actionOf?.(s), s.fireMode, s.type) === "martillo") {
      // Revólver de acción simple: se amartilla tras cada disparo
      const f = it.ammo > 0 && soundManifest && cycleSounds(soundManifest, s.type, "martillo")[0]; if (f) playSample(sample(f), 0.5, 1, audio().currentTime + 0.22);
      this.cockT = it.ammo > 0 ? 0.42 : 0; // (gesto de amartillar: el pulgar tira del martillo y el arma se inclina un poco)
    }
    else if (!echo) {
      if (this.puerto) {
        const seq = this.equipSeq;
        setTimeout(() => { if (seq === this.equipSeq && this.item === it) this.ejectCasing(); }, 30);
      } else this.ejectCasing();
    }
    const quiet = !!accessory(s.muzzle)?.quiet;
    const sig = fx.sig;
    this.sfx("shot", claseDe(s), quiet);
    // Pistola semiautomática: la corredera recorre su ciclo tras cada disparo (antes el pack tenía la muestra y no sonaba)
    if (s.type === "pistol" && s.fireMode !== "bolt") {
      const f = soundManifest ? cycleSounds(soundManifest, s.type, "corredera") : [];
      if (f.length) playSample(sample(f[Math.floor(Math.random() * f.length)]), 0.3, 0.96 + Math.random() * 0.08, audio().currentTime + 0.05);
    }
    if (sig) this.sfx("sig");
    const red = settings.reduceFlash;
    // Lo que cambian los efectos en este disparo (multiplicadores, perdigones, perforación, elemento…); sprayT = segundos sin disparar (gatillo de pelo)
    // (una sola lectura de la cámara por disparo: el mismo origen sirve para nearCount y para los rayos; nada mueve la cámara entre medias)
    const origin = this.camera.getWorldPosition(new THREE.Vector3());
    const nearCount = this.hooks.dummies().filter((d) => d.alive && d.center.distanceTo(origin) < 8).length;
    const mods = fx.shot({ fullMag, ammoFrac, aiming: this.aimT > 0.6, nearCount, pellets: PELLETS[claseDe(s)] ?? 1, moving, sinceShot: this.sprayT, crouched: this.crouched, airborne: !this.grounded, ammoLeft: ammoBefore, hp: this.hooks.hpFrac?.() });
    const rp = this.anim.p.recoil;
    // (el calibre del revólver cambia el retroceso: el mágnum patea, el ligero apenas)
    const calKick = (s.tweaks?.pistol?.cyl ? CAL_EFFECT[s.tweaks.pistol.cyl.cal].recoil : 1) * (1 + (accessory(s.muzzle)?.retro ?? 0) / 100);
    // (revólveres, escopetas y francotiradores: más retroceso y contundencia según calibre/daño, con retorno suave)
    const kickPower = RECOIL_SCALE * rp.power * (1.4 - s.stats.manejo / 100) * (1 - this.aimT * 0.35) * mods.recoil * calKick * recoilPunch(tipoManejo(s), s.stats.dano) * this.perks.armorRecoil;
    // Patrón de retroceso propio del arma: subida dominante + deriva lateral determinista (con un poco de ruido)
    const pat = recoilPattern(s.statSeed), i = Math.min(this.sprayIndex++, pat.length - 1);
    const lateral = accessory(s.muzzle)?.id === "acc:compensator" || accessory(s.muzzle)?.id === "acc:brake" ? 0.55 : 1;
    // (notas 19/12) Al apuntar, la cámara sube de verdad por clase (`camKickShot`); en cadera, el mismo valor de siempre
    const ctrl = (1.4 - s.stats.manejo / 100) * mods.recoil * calKick * recoilPunch(tipoManejo(s), s.stats.dano) * this.perks.armorRecoil * mods.recoilV * pat[i][0];
    const ck = camKickShot(tipoManejo(s), this.aimT, rp.vertical * kickPower * mods.recoilV * pat[i][0], ctrl);
    this.recoil += ck.spring; this.recoilCarry += ck.carry;
    this.recoilYaw += rp.horizontal * kickPower * (pat[i][1] * lateral + (Math.random() - 0.5) * 0.3);
    const shakeN = recoilShake(tipoManejo(s), s.stats.dano, calKick) * mods.recoil * (quiet ? 0.4 : 1);
    if (shakeN > 0) this.hooks.shake?.(shakeN);
    this.sprayT = 0;
    this.anim.shot(Math.min(2.2, kickPower / rp.power));
    const element = mods.element as Element;
    // Fogonazo propio + luz breve: variación por arma (pistola/subfusil cortos, francotirador largo) y silenciador (tenue);
    // con «Reducir destellos», al mínimo. La luz sigue el tamaño del fogonazo (pistola 0,9×; francotirador 1,1×).
    const fp = flashProfile({ quiet, type: claseDe(s), element });
    const lightK = 0.7 + 0.3 * fp.scale, apaga = apagaLlama(s);
        this.flashLight.intensity = (quiet ? (red ? 0.2 : 0.3) : (red ? 0.6 : 3.2) * (apaga ? APAGADO.luz : 1)) * lightK;
    const pellets = mods.pellets;
    const spreadDeg = this.spread(moving) * mods.spread;
    const muzzle = this.flash.getWorldPosition(new THREE.Vector3());
    if (!echo) this.fogonazo.dispara(fp.kind, fp.life, fp.scale * (1 - 0.4 * this.aimT), red, Math.random, apaga); // (uno por disparo; con «Reducir destellos», pequeño y tenue)
    const q = this.camera.getWorldQuaternion(new THREE.Quaternion());
    // Blancos del tiro en un solo bucle (mismo orden que el filter+flatMap anterior, sin arrays intermedios)
    const targets: THREE.Object3D[] = [];
    for (const d of this.hooks.dummies()) if (d.alive) for (const h of d.hitboxes) targets.push(h);
    for (const w of this.world) targets.push(w);
    const dmgMult = mods.dmg * this.buff.dmg * this.perks.dmg * (this.hooks.shotDmg?.() ?? 1) * (PUNCH[tipoManejo(s)] ?? 1), forceCrit = mods.forceCrit || this.buff.crit, critMult = mods.critMult * this.buff.critMult * this.perks.critMult, pierceN = mods.pierce + this.perks.pierce;
    const tracerColor = pickTracerColor({ element, sig, sigColor: sig ? effectDef(sig)?.color : undefined });
    // Núcleo de Plasma: esferas de energía en vez de balas (estallan al impactar; ver updateOrbs)
    if (fx.orbs()) {
      for (let p = 0; p < pellets; p++) {
        const dir = new THREE.Vector3(0, 0, -1), a = THREE.MathUtils.degToRad(spreadDeg) * Math.sqrt(Math.random()), th = Math.random() * Math.PI * 2;
        dir.x = Math.tan(a) * Math.cos(th); dir.y = Math.tan(a) * Math.sin(th); dir.normalize().applyQuaternion(q);
        this.spawnOrb(origin, muzzle, dir, s.stats.dano * dmgMult, critMult, fx);
      }
      this.runFx(fx.afterShot({ shotCount: this.shotCount, firstHit: null, echo, baseDmg: s.stats.dano, hitAny: false, firstTarget: null }), moving);
      return;
    }
    // Ámbito del disparo para que los ecos anidados tengan sus propios temporales.
    const seen = new Set<Dummy>(), dir = new THREE.Vector3();
    let firstHit: THREE.Vector3 | null = null, hitAny = false, firstTarget: Dummy | null = null;
    for (let p = 0; p < pellets; p++) {
      dir.set(0, 0, -1);
      const a = THREE.MathUtils.degToRad(spreadDeg) * Math.sqrt(Math.random()), th = Math.random() * Math.PI * 2;
      dir.x = Math.tan(a) * Math.cos(th); dir.y = Math.tan(a) * Math.sin(th); dir.normalize().applyQuaternion(q);
      this.ray.set(origin, dir); this.ray.far = 250;
      const hits = this.ray.intersectObjects(targets, false);
      let pierced = 0, end = origin.clone().addScaledVector(dir, 250);
      seen.clear();
      for (const hit of hits) {
        const dummy = hit.object.userData.dummy as Dummy | undefined;
        // (02/12, notas del usuario «¿por qué las balas no le llegan?» / «¿paredes invisibles?»: el adorno fino sin
        //  colisión y los enemigos en pleno salto de fase dejan pasar la bala en vez de comérsela)
        if (dummy ? dummy.intangible : ghostHit(hit.object)) continue;
        end = hit.point; firstHit ??= hit.point.clone();
        if (!dummy) { (hit.object.userData.onShot as ((p: THREE.Vector3, k?: number) => void) | undefined)?.(hit.point, BREAK_PUNCH[claseDe(s)] ?? BREAK_PUNCH.rifle); this.decal(hit, element === "fuego" || element === "explosive"); if (element === "explosive") this.explode(hit.point, s.stats.dano * 0.4 * dmgMult, element); break; }
        if (seen.has(dummy)) continue; seen.add(dummy); firstTarget ??= dummy;
        const zone = hit.object.userData.zone as Zone;
        const falloff = hit.distance <= s.stats.alcance ? 1 : Math.max(0.45, 1 - (hit.distance - s.stats.alcance) / (s.stats.alcance * 2));
        const crit = forceCrit || zone === "head";
        const big = (dummy.kind.scale ?? 1) > 1.2 || !!dummy.kind.boss;
        const dmg = s.stats.dano * falloff * dmgMult * fx.hitMult({ ...hitCtx(dummy, big, crit), dist: hit.distance }) * (this.hooks.hitDmg?.(dummy) ?? 1) * (crit ? critMult : zone === "limb" ? 0.8 : 1) * (pierced > 0 ? 0.5 : 1);
        this.applyHit(dummy, zone, hit.point, dmg, element, crit, p === 0);
        hitAny = true;
        this.runFx(fx.afterHit({ target: dummy, point: hit.point.clone(), dmg, crit, baseDmg: s.stats.dano, now: performance.now() / 1000 }), moving);
        if (++pierced >= pierceN) break;
      }
      // Trazadora cada N balas (TRACER_EVERY por calidad): la primera de cada grupo; en escopeta, hasta 3 perdigones de ese disparo
      if (tracerDue(this.shotCount, TRACER_EVERY[settings.quality]) && (p === 0 || (pellets > 1 && p < 3))) this.tracer(muzzle, end, tracerColor);
    }
    this.runFx(fx.afterShot({ shotCount: this.shotCount, firstHit, echo, baseDmg: s.stats.dano, hitAny, firstTarget }), moving);
  }

  /** Ejecuta las acciones que piden los efectos (el módulo de efectos no sabe de rayos ni posiciones). */
  private runFx(actions: FxAction<Dummy, THREE.Vector3>[], moving: number) {
    const s = this.spec, it = this.item; if (!s || !it) return;
    for (const a of actions) {
      switch (a.type) {
        case "explode": this.explode(a.at, a.dmg, a.element, a.except, a.color); break;
        case "chain": this.chain(a.from, a.dmg, a.n, a.range); break;
        // (E17: el rebote suena al rebotar; antes solo se oía el impacto en el segundo enemigo. Duro si sale de un mech.)
        case "bounce": { const next = this.nearest(a.from, a.at, 15); if (next) { this.playFx(a.from.mech ? "rebote_duro" : "rebote_medio", 0.3); this.tracer(a.at, next.center, "#e8e1d3"); this.applyHit(next, "body", next.center, a.dmg, this.fx?.element() as Element ?? null, false, false); } break; }
        case "igniteNear": for (const o of this.hooks.dummies()) if (o !== a.except && o.alive && o.center.distanceTo(a.at) < a.radius) { animeFx(this.scene).haz(a.at, o.center, 0xff7a2a, 0.06, 0.2); this.applyHit(o, "body", o.center, a.dmg * 0.3, "fuego", false, false); } break;
        case "unstableNear": { const until = performance.now() / 1000 + a.seconds; for (const o of this.hooks.dummies()) if (o !== a.except && o.alive && o.center.distanceTo(a.at) < a.radius) this.unstable.set(o, until); break; }
        case "shards": { const near = this.hooks.dummies().filter((d) => d.alive && d.center.distanceTo(a.at) < 20).slice(0, a.n); for (const d of near) { this.tracer(a.at, d.center, "#ffb347", 0.12); this.applyHit(d, "body", d.center, a.dmg, null, false, false); } break; }
        case "strike": {
          const at = a.target.center;
          this.skyBolt(at); this.sfx("boom");
          for (const o of this.hooks.dummies()) if (o !== a.target && o.alive && o.center.distanceTo(at) < a.radius) { animeFx(this.scene).rayo(at, o.center, 0x5ab8ff, { ancho: 0.035, ramas: 1 }); this.applyHit(o, "body", o.center, a.dmg, "electrico", false, false); }
          break;
        }
        case "shockwave": this.explode(a.at, a.dmg, null, undefined, 0xd8f4f6); break;
        case "super": this.hooks.superGain?.(a.n); break;
        case "mine": this.plantMine(a.at, a.delay, a.dmg, a.radius); break;
        case "mark": this.reveal(a.target.center, 0.05, a.seconds); break;
        case "reloadOther": { const o = this.spare?.(); if (o) { o.ammo = Math.max(o.ammo, o.spec.stats.cargador); this.sfx("cycle"); } break; }
        case "dot": { const d = this.dots.get(a.target); this.dots.set(a.target, { dps: a.dps, t: a.seconds, tick: d?.tick ?? 0.5, color: a.color }); break; }
        case "floatGun": this.floatGun(a.shot, a.blast, a.seconds, a.every, a.range); break;
        case "later": { const item = it; setTimeout(() => { if (this.item === item) this.runFx([a.action], moving); }, a.delay * 1000); break; }
        case "ammo": it.ammo = Math.max(it.ammo, Math.min(this.magCap, it.ammo + a.n)); break;
        case "refill": it.ammo = Math.max(it.ammo, this.magCap); break;
        case "overfill": it.ammo = Math.min(Math.floor(this.magCap * a.cap), it.ammo + a.n); break;
        case "nade": this.hooks.nadeGain?.(a.k); break;
        case "heal": this.hooks.heal?.(a.n); break;
        case "push": if (a.target.alive) a.target.push(a.target.center.clone().sub(this.camera.getWorldPosition(new THREE.Vector3())).setY(0).normalize(), a.k); break;
        case "throwGun": this.throwGun(a.dmg, a.mode, false, a.aux); break;
        case "ghost": this.ghostShot(a.dmg, a.range); break;
        case "loot": this.hooks.extraLoot?.(a.target); break;
        case "reveal": this.reveal(a.at, a.radius, a.seconds); break;
        case "echo": { const item = it; setTimeout(() => { if (this.item === item) this.fire(moving, true); }, a.delay * 1000); break; }
        case "strikeAt": {
          this.skyBolt(a.at); this.sfx("boom");
          for (const o of this.hooks.dummies()) if (o.alive && o.center.distanceTo(a.at) < a.radius) { animeFx(this.scene).rayo(a.at, o.center, 0x5ab8ff, { ancho: 0.035, ramas: 1 }); this.applyHit(o, "body", o.center, a.dmg, "electrico", false, false); }
          break;
        }
        case "pull": {
          // Atracción (Event Horizon y Ancla de gravedad): tope de duración y de fuerza; al terminar, explota en el centro
          this.pulls.push({ at: a.at.clone(), radius: a.radius, t: a.seconds });
          const item = it; setTimeout(() => { if (this.item === item) this.explode(a.at, a.then, null, undefined, 0x8060ff); }, a.seconds * 1000);
          break;
        }
        case "selfBlast": {
          this.explode(a.at, a.dmg, "explosive");
          // E36: las explosiones propias no hacen daño al jugador. Única excepción: la contrapartida de «Carga inestable»,
          // y solo a quemarropa (antes, a menos de 4 m: disparar de cerca costaba 6 de vida por bala)
          if (a.at.distanceTo(this.camera.getWorldPosition(new THREE.Vector3())) < SELF_BLAST_RANGE) this.hooks.hurt?.(a.self);
          break;
        }
      }
    }
  }

  /** Chispas/polvo/aceite/carne del pool en un punto (bala o culatazo); el escudo suma su destello energético. */
  private impactFx(point: THREE.Vector3, material: ImpactMaterial, color: number | undefined, crit: boolean, normal?: THREE.Vector3, count?: number) {
    this.combat.impact(point, normal ?? this.camera.position.clone().sub(point).normalize(), material, { count: count ?? (crit ? 6 : 3), decal: false, color });
    if (material === "shield") this.combat.blast(point, 0x9fe8ff, 0.16);
    if (crit) animeFx(this.scene).impacto(point, color ?? 0xffc040, 0.2, 0.11); // (estrella seca del golpe crítico)
  }

  private applyHit(d: Dummy, zone: Zone, point: THREE.Vector3, dmg: number, element: Element, crit: boolean, sound: boolean) {
    const alive = d.alive;
    if (this.item) this.lastDealt.set(this.item.uid, performance.now() / 1000);
    this.hooks.onHit(d, zone, point, dmg, element, crit);
    if (settings.impactFx) {
      // (los robots no llevan chapa en el cuerpo aunque `armored` sea cierto por tener forma: aceite; el casco, chispas)
      const material = impactMaterial({ metal: (zone === "head" && d.helmeted) || (zone === "body" && d.armored && !d.mech), zone, robot: d.mech });
      const color = element === "fuego" ? 0xffa060 : element === "electrico" ? 0xbfe8ff : crit ? 0xffe08a : undefined;
      this.impactFx(point, material, color, crit);
      if (element === "fuego") this.combat.fire(point, this.camera.position.clone().sub(point).normalize(), crit ? 5 : 3);
      else if (element === "electrico" && Math.random() < 0.5) animeFx(this.scene).descarga(point, 0x5ab8ff, 0.35, 2);
    }
    if (crit) this.critmarker = 0.15; else this.hitmarker = 0.12;
    if (alive && !d.alive) {
      this.killmarker = 0.35; this.hitSound("kill");
      this.hooks.onKill?.(d);
      const s = this.spec!;
      // Enemigo inestable (cadáver inestable): explota al morir
      const un = this.unstable.get(d); this.unstable.delete(d);
      if (un != null && performance.now() / 1000 < un) this.explode(d.center, s.stats.dano * 1.2, "explosive", d);
      if (this.fx) this.runFx(this.fx.kill({ target: d, point: d.center, baseDmg: s.stats.dano, mag: this.magCap, head: zone === "head", airborne: !this.grounded }), 0);
    } else if (sound) this.hitSound(zone === "head" ? (d.helmeted ? "metal" : "head") : zone === "shield" || (zone === "body" && d.armored) ? "metal" : "body");
  }
  private nearest(from: Dummy, at: THREE.Vector3, max: number, skip: Dummy[] = []) {
    return this.hooks.dummies().filter((d) => d !== from && d.alive && !skip.includes(d) && d.center.distanceTo(at) < max)
      .sort((x, y) => x.center.distanceTo(at) - y.center.distanceTo(at))[0];
  }
  /** Rayo que cae del cielo sobre un punto, con su onda y su quemadura. */
  private skyBolt(at: THREE.Vector3) {
    const fx = animeFx(this.scene), y = Math.max(0, at.y - 1); fx.rayo(at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 12, (Math.random() - 0.5) * 3)), at, 0x5ab8ff, { ancho: 0.13, vida: 0.3, ramas: 5, quiebro: 0.09 });
    fx.anillo(new THREE.Vector3(at.x, y + 0.05, at.z), 0x5ab8ff, 2.6); fx.quemado(new THREE.Vector3(at.x, y, at.z), 0x5ab8ff, 0.9);
  }
  /** Descarga eléctrica: salta a `jumps` enemigos, cada uno a menos de `range` m del anterior, con un arco corto. */
  private chain(from: Dummy, dmg: number, jumps: number, range = CHAIN_RANGE) {
    let src = from.center;
    const rayos = animeFx(this.scene); for (const n of chainHops(from, this.hooks.dummies().filter((d) => d.alive), (a, b) => a.center.distanceTo(b.center), jumps, range)) {
      const at = n.center; if (segmentBlocked(src, at)) break; rayos.rayo(src, at, 0x5ab8ff, { ancho: 0.045, vida: 0.22, ramas: 2 }); src = at;
      this.applyHit(n, "body", at, dmg, null, false, false); n.applyStatus("electrico", dmg);
    }
  }
  /** Explosión: destello, onda y daño a los enemigos cercanos (`fxOnly`: solo el efecto, p. ej. bombas enemigas). */
  explode(at: THREE.Vector3, dmg: number, element: Element, except?: Dummy, color = 0xffb060, fxOnly = false, radius = 2.2) {
    // (24/12: fogonazo, bola de fuego con volumen, onda, humo y brasas; con rayos si el color es de energía o el daño, eléctrico)
    animeFx(this.scene).explosion(at, color, radius, { rayos: element === "electrico" || esEnergia(color) });
    this.sfx("boom");
    if (fxOnly) return;
    for (const d of this.hooks.dummies()) {
      const dist = d.center.distanceTo(at);
      if (d === except || !d.alive || dist >= radius || segmentBlocked(at, d.center)) continue;
      // Con radio de granada (93) el daño cae hacia el borde; con el de siempre (2,2 m) es pleno, como antes
      const k = radius > 2.2 ? Math.max(0.25, 1 - 0.75 * Math.max(0, (dist / radius - 0.3) / 0.7)) : 1;
      this.applyHit(d, "body", d.center, dmg * k, element === "explosive" ? null : element, false, false);
      // Explosión (LISTA 5): a bocajarro o con daño de sobra se deshace entero en píxeles; si no, se parte en 2–3
      // pedazos por las junturas ya marcadas del modelo (los jefes, nunca)
      if (!d.alive && settings.impactFx && !d.kind.boss && dmg * k > 0) {
        const over = dmg * k / Math.max(1, d.maxHp), near = dist / radius;
        if ((near < 0.35 && over >= 1.5) || over >= 3) d.derezz(at, 1.2 + Math.min(1, over / 4));
        else d.deathCut("explosion", at, over >= 1 ? 1.7 : 1.1);
      }
      d.push(d.center.clone().sub(at).setY(0).normalize(), d.alive ? 0.35 : 1.1); // empuje corto (si muere, sale despedido)
    }
  }

  private combatFx: CombatFx | null = null;
  private get combat() {
    if (!this.combatFx) {
      this.combatFx = new CombatFx(this.scene, settings.quality);
      // El casquillo suena al botar de verdad en el suelo (antes, a un tiempo fijo desde la expulsión), más flojo en cada bote
      this.combatFx.onCasingBounce = (k) => {
        const l = soundManifest?.efectos.casquillo; if (!l?.length) return;
        playSample(sample(l[Math.floor(Math.random() * l.length)]), 0.12 + 0.22 * k, 0.92 + Math.random() * 0.14);
      };
    }
    return this.combatFx;
  }
  /** Haz de energía del equipamiento: mismo pool acotado que el resto de efectos del arma. */
  beamFx(from: THREE.Vector3, to: THREE.Vector3, color = 0x8fd8ff, life = 0.08) {
    this.combat.beam(from, to, color, life);
  }
  /** Rehace los pools de efectos si cambió la calidad gráfica (menú de ajustes). */
  refreshFxQuality() { this.combatFx?.setQuality(settings.quality); }
  private tracer(a: THREE.Vector3, b: THREE.Vector3, color: string, life = 0.07) {
    this.combat.tracer(a, b, color, Math.max(0.05, life));
  }
  /** Impacto en la sala: chispas/polvo del pool y marca pegada a la superficie (tope y desvanecido del pool). */
  private lastImpactT = 0;
  /** Quita las marcas de bala pegadas a algo que se ha roto. */
  clearMarks(box: THREE.Box3) { this.combat.clearMarks(box); }
  private decal(hit: THREE.Intersection, scorch = false) {
    // (tarea 7: sonido del impacto según el material; los perdigones de un mismo disparo suenan una vez)
    { const now = performance.now(); if (now - this.lastImpactT > 40) { this.lastImpactT = now; this.impactSound(hit); } }
    if (!settings.impactFx) return; // ajuste: marcas y chispas de impacto
    if (!hit.face) return;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (!scorch) {
      const mt = (hit.object as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined, one = Array.isArray(mt) ? mt[0] : mt;
      const surf = String(surfaceOf({ tag: hit.object.userData.surface, metalness: one?.metalness, roughness: one?.roughness, transparent: one?.transparent, opacity: one?.opacity, color: one?.color?.getHex() }));
      const metal = /metal|rejilla|cristal/.test(surf), color = /cristal/.test(surf) ? 0xbfe8ff : /madera/.test(surf) ? 0xb08050 : undefined;
      this.combat.impact(hit.point, n, metal ? "metal" : "concrete", { count: metal ? 9 : 7, color, decal: true });
      if (!metal) this.combat.smoke(hit.point.clone().addScaledVector(n, 0.05));
    } else {
      this.combat.mark(hit.point, n, 1.8, true);
      this.combat.fire(hit.point, n, 3);
    }
  }
}

// ---------- Agarres de las manos (05-E / 08) ----------
/** Puños en guardia: dirección de los nudillos y del antebrazo (lado derecho; el izquierdo, en espejo). */
/** Mano respecto al arma al apuntar con arma corta. */
const ADS_HAND = 0.87;
const HG_FORE = new THREE.Vector3(0.3, -0.88, 0.38);
/** Antebrazo derecho al apuntar con un arma corta (codo→muñeca, espacio de la cámara; el izquierdo, en espejo). */
const HG_FORE_ADS = new THREE.Vector3(-0.5, 0.52, -0.69).normalize();
/** (fp-dedos) Distancia mínima del pulgar de apoyo bajo el lomo del guardamanos (m). */
const SUPPORT_THUMB_BELOW_TOP = 0.01;
/** (fp-dedos) Agarre en C de las armas cortas (espacio del arma): dirección de los dedos y del dorso de la mano de apoyo. */
export const WRAP_FINGERS = new THREE.Vector3(0.67, -0.6, 0.44), WRAP_BACK = new THREE.Vector3(-0.32, 0.25, -0.91);
/** Centro de la palma de apoyo a dos manos: adelante y abajo respecto a la de disparo, y a la izquierda del plano medio (m). */
const WRAP_AT = new THREE.Vector3(0.02, -0.014, -0.036);
/** Perfil de apoyo efectivo: la empuñadura vertical inalcanzable (o de la doble cañón) pasa al guardamanos y, en armas
 *  cortas, el cargador delantero pasa a las dos manos juntas (fp-cortas, P6). */
export function normSupport(s: Support | undefined, handgun: boolean, vgripToFront: boolean): Support | undefined {
  if (s === "vgrip" && vgripToFront) return "front";
  if (s === "mag" && handgun) return "grip";
  return s;
}
/** (fp-cortas) Primera sección válida entre las mallas candidatas de la empuñadura, de la más cercana al ancla a la más
 *  lejana; solo se prueban las que quedan a ≤ `slack` (2 cm) más que la más cercana. */
export function firstGripSection<C extends { d: number }, S>(cands: readonly C[], measure: (c: C) => S | null, slack = 0.02): S | null {
  const sorted = [...cands].sort((a, b) => a.d - b.d);
  for (const c of sorted) {
    if (c.d > sorted[0].d + slack) break;
    const s = measure(c);
    if (s) return s;
  }
  return null;
}
/** Puño (02/12): cierre por falange como uno real (nudillo ~85°, falange media ~100°, punta ~57°); con 1,75 en las tres
 *  los dedos se metían en la palma y el puño se leía como un bulto. */
/** (02/12-d) Nudillo algo más cerrado que la falange media (con 1,9–1,95 en la media los dedos se veían como varillas) y
 *  pulgar recogido bajo el puño: oposición 1,2 sin separación (antes asomaba como un bulto junto a la muñeca). */
const fistCurl = (side: 1 | -1): Curl => ({ fingers: [1.45, 1.45, 1.45, 1.45], thumb: 0.9, phal: [[1.35, 1.45, 0.7], [1.4, 1.5, 0.7], [1.45, 1.5, 0.7], [1.5, 1.5, 0.7]], thumbPhal: [0.9 * side, 1.15, 0.95, 0] });
const FIST_DIR = [0.38, 0.75, -0.54] as const, FIST_BACK = [0.55, 0.45, 0.7] as const, FIST_FORE = [0.22, -0.55, 0.8] as const;
type HandKind = "under" | "wrap" | "vgrip" | "grab";
/** Cierres de la mano izquierda que usan las pistas de poses clave. */
const SHAPES: Record<HandShape, Curl> = {
  grab: { fingers: [0.55, 0.6, 0.65, 0.7], thumb: 0.35 },
  palm: { fingers: [0.12, 0.12, 0.14, 0.18], thumb: 0.12 },
  pinch: { fingers: [0.75, 0.9, 1.15, 1.25], thumb: 0.65 },
  wrap: { fingers: [0.95, 0.99, 1.01, 1.03], thumb: 0.35 },
  open: { fingers: [0.3, 0.34, 0.38, 0.42], thumb: 0.22 },
  relax: { fingers: [0.62, 0.68, 0.74, 0.8], thumb: 0.35 },
  fist: { fingers: [1.5, 1.6, 1.6, 1.6], thumb: 1 },
};
interface HandGrip { q: THREE.Quaternion; off: THREE.Vector3; curl: Curl }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const rx = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a);
const C = (f: number, t: number): Curl => ({ fingers: [f, f + 0.04, f + 0.06, f + 0.08], thumb: t });
/** Orientación (dedos, dorso), desplazamiento de la palma respecto al anclaje y cierre de cada agarre. */
/** Centro de la palma de disparo bajo el cajón o la corredera, como mínimo (m). */
const PALM_BELOW_SLIDE = 0.02;
/** Cajón que hace falta por encima de la palma (m) para que el pulgar descanse en su costado y no por encima. */
const THUMB_ROOM = 0.078;
/** Tipos con empuñadura separada bajo el cajón (en cerrojos y escopetas el pulgar por encima de la muñeca es lo natural). */
const LOW_RECEIVER = new Set(["smg", "rifle", "bullpup", "lmg"]);
/** …y bajo la línea de miras en armas cortas (media mano y un dedo de aire). */
const PALM_BELOW_SIGHT = 0.066;
const GRIPS: Record<HandKind | "right" | "rightHandgun", HandGrip> = {
  // Empuñadura: dorso a la derecha, dedos rodeando el frente; la palma sigue la inclinación de la empuñadura
  right: { q: rx(-0.3).multiply(handBasis(V(-0.33, -0.1, -0.94), V(0.97, 0.24, 0))), off: V(0.019, 0.012, 0.012), curl: C(1.05, 0.7) },
  // Pistolas: la mano más baja en la empuñadura (la membrana entre pulgar e índice justo bajo la corredera, que asoma
  // por encima de la mano como en los shooters de referencia) y la muñeca algo menos inclinada
  rightHandgun: { q: rx(-0.22).multiply(handBasis(V(-0.1, -0.1, -0.99), V(0.99, 0.12, 0))), off: V(0.014, 0.002, 0.012), curl: C(1.1, 0.75) },
  // Bajo el guardamanos: palma arriba, dedos hacia la derecha envolviéndolo
  // (tarea 13: algo más abajo —la palma atravesaba el guardamanos— y los dedos más cerrados: agarraba «sin fuerza»)
  // (tarea 13: como en los tácticos modernos, la mano va en el COSTADO izquierdo del guardamanos, con los dedos
  //  rodeándolo por encima y el dorso hacia la cámara: debajo, palma arriba, solo se veía la manga)
  under: { q: handBasis(V(0.5, 0.75, -0.43), V(-0.82, 0.05, 0.55)), off: V(-0.028, -0.022, 0.006), curl: C(1.3, 0.65) },
  // Segunda mano en la empuñadura: por la izquierda, envolviendo los dedos de la derecha
  // (agarre en C: la izquierda queda debajo de la derecha y la envuelve, pulgares hacia delante)
  wrap: { q: rx(-0.25).multiply(handBasis(V(0.45, -0.25, -0.86), V(-0.9, -0.15, 0.1))), off: V(-0.026, -0.022, -0.004), curl: C(1.3, 0.5) },
  // Empuñadura vertical o cargador: mano cerrada alrededor, dorso a la izquierda
  // (tarea 13: dorso hacia la cámara y algo arriba: la mano se ve rodeando la empuñadura desde la izquierda)
  // (28/11, nota del usuario «agarra del revés»: con el dorso a la cámara y los dedos a la derecha, el pulgar de la
  //  mano izquierda quedaba abajo. Ahora palma hacia la empuñadura, dedos hacia delante rodeándola y pulgar arriba)
  vgrip: { q: handBasis(V(0.3, -0.2, -0.93), V(-0.88, 0.25, 0.4)), off: V(-0.024, 0.004, 0.018), curl: C(1.35, 0.8) },
  // Coger el cargador o la palanca: mano semiabierta que llega desde la izquierda
  grab: { q: handBasis(V(0.45, -0.25, -0.85), V(-0.85, 0.3, 0.2)), off: V(-0.02, 0, 0), curl: C(0.55, 0.35) },
};
function supportKind(s: string | undefined, type: string | undefined): HandKind {
  if (s === "grip") return "wrap";
  if (s === "frame" && (type === "pistol" || type === "revolver")) return "wrap"; // (91) armazón corto: a dos manos, como las referencias
  if (s === "vgrip" || s === "mag") return "vgrip";
  if (s === "front" || s === "pump" || s === "frame") return "under";
  return type === "pistol" || type === "revolver" ? "wrap" : "under";
}

// ---------- (encargo 68) Caras de la palma y ejes de agarre por anclaje ----------
// PISTAS para medir la sección real de la malla (coordenadas del arma: +X boca, +Y arriba, +Z derecha); la pose de la
// mano la construye `buildGripFrame` a partir de la malla, no de aquí. Las caras salen de los agarres validados de
// `GRIPS`, que queda como estilo (mano abierta, pinza, puño de recarga) y como respaldo si un anclaje no tiene malla.
/** Normal de la cara donde apoya la palma (de la malla hacia la palma). */
const GRIP_PALM: Record<GeoAnchor["kind"], THREE.Vector3> = {
  grip: new THREE.Vector3(-0.42, 0.15, 0.87),       // empuñadura: cara trasera/lateral derecha
  support: new THREE.Vector3(-0.55, 0.05, -0.82),  // guardamanos: cara inferior/lateral izquierda
  front: new THREE.Vector3(-0.55, 0.05, -0.82),
  frame: new THREE.Vector3(-0.55, 0.05, -0.82),
  pump: new THREE.Vector3(-0.55, 0.05, -0.82),
  vgrip: new THREE.Vector3(-0.4, 0.25, -0.88),     // empuñadura vertical o cargador: costado izquierdo
  mag: new THREE.Vector3(-0.4, 0.25, -0.88),
  magwell: new THREE.Vector3(-0.4, 0.25, -0.88),
  charge: new THREE.Vector3(-0.2, 0.3, -0.85),     // corredera/bomba: mano que llega desde la izquierda
};
/** Eje de agarre, orientado hacia el índice (el de la empuñadura sale de su propia inclinación por PCA). */
const GRIP_AXIS: Record<GeoAnchor["kind"], THREE.Vector3> = {
  grip: new THREE.Vector3(0, 1, 0),
  support: new THREE.Vector3(1, 0, 0), // (eje del cañón)
  front: new THREE.Vector3(1, 0, 0),
  frame: new THREE.Vector3(1, 0, 0),
  pump: new THREE.Vector3(1, 0, 0),
  vgrip: new THREE.Vector3(0, 1, 0),
  mag: new THREE.Vector3(0, 1, 0),
  magwell: new THREE.Vector3(0, 1, 0),
  charge: new THREE.Vector3(1, 0, 0),
};
/** Piezas que pueden rodear cada anclaje (se miden todas juntas: la sección es la del conjunto). */
/** Mano de apoyo en armas largas (91): giro hacia el costado izquierdo y diagonal hacia la boca. */
/** (22/12) Menos diagonal que antes (0,8/0,88/0,45): los dedos cruzan por debajo y suben por el costado derecho, no «señalan» a la boca. */
const SUPPORT_ROLL = 0.52, SUPPORT_YAW = 0.45, SUPPORT_PITCH = 0.3;
const GRIP_ROLES: Record<GeoAnchor["kind"], PartRole[]> = {
  grip: ["grip", "frame", "body", "receiver"],
  support: ["front", "pump", "body", "receiver", "frame"],
  front: ["front", "pump", "body", "receiver", "frame"],
  frame: ["frame", "body", "receiver"],
  pump: ["pump", "front", "body", "receiver"],
  vgrip: ["device", "front", "body", "receiver"],
  mag: ["magazine", "body", "receiver"],
  magwell: ["magazine", "body", "receiver", "frame"],
  charge: ["charging", "slide", "body", "receiver", "frame", "device"],
};
/** Anclajes horizontales de la mano de apoyo (guardamanos, bomba, armadura): la mano va por el costado izquierdo con los
 *  dedos por encima y la muñeca abajo (encargo 68d). */
const HANDGUARD = new Set<string>(["support", "front", "frame", "pump"]);
/** Anclaje de mano con la sección real de la malla medida alrededor (coordenadas del arma). */
interface GeoAnchor {
  kind: "grip" | "support" | "front" | "vgrip" | "mag" | "frame" | "pump" | "magwell" | "charge";
  at: THREE.Vector3; section: GripSection | null;
}
/** Trabajo de ajuste de una mano sobre su anclaje: se resuelve tras poner la mano en su marco (una vez por anclaje). */
interface FitJob {
  key: string; hand: Arms["rightHand"]; section: GripSection;
  delta: THREE.Vector3; frame: { pos: THREE.Vector3; orient: THREE.Quaternion };
}
