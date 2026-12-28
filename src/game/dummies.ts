// Muñecos de tiro con forma humana: vida, estados (quemadura, aturdimiento), barras de vida flotantes,
// números de daño y reaparición. De momento solo tienen vida; las capas están preparadas como lista
// para añadir escudo o armadura más adelante.
import { tone } from "./colorblind";
import * as THREE from "three";
import { climbStep, enemyGround, groundY } from "./ground";
import { Bloque, tocaBloque } from "./bloque";
import { VertexPbrMaterial, applyVertexPbr, mergeByVertexPbr } from "./vcmerge";
import { t } from "../i18n";
/** Nombre del tipo: los de combate (`foe.*`) tienen el suyo; el resto (campo de tiro y robots) sigue en `dummy.*`. */
export const kindName = (key: string, g: Grado = 1) => { const f = `foe.${key}`, n = t(f); return nombreGrado(n !== f ? n : t(`dummy.${key}`), g); };
import { conDisenos, eligeDiseno, ponDiseno, type Diseno } from "./enemydesign";
import { armaduraGrado, nombreGrado, type Grado } from "./grados";
import { decalMaterial, decalMesh, dustAt, dustColor, foeTheme, makeVariant, THEME_DRESS, variantColor, type Variant } from "./enemyvariant";
import { animaBrote, animaNodulo, BROTE } from "./brote";
import { AS_IS, DETALLADOS, SIN_RODEO, enemyModelNow, humanoidFor, humanoidModelNow, humanoidSilhouette, vistePiezas, isModelShape, isRobotShape, loadEnemyModel, robotModelNow, loadHumanoidModel, type EnemyModel, type ModelShape, lejosDe } from "./enemymodels";
import { Footwork, legGeo, poseLegs, type LegGeo } from "./footwork";
import { heldGun, holdGun, type GripResult, type HeldGun } from "./gunpose";
import { CHAPA, LOMO, OJO, SUPRESION } from "./tanda27";
import { CONTACTO, CQC, cqcCorta, cqcPose, holdMelee, isCqc, type CqcId } from "./cqc";
import { cqcWeapon, Estela } from "./cqcweapon";
import { Puesto } from "./tiroteo";
import { acabadoMaterial, texturaAcabado } from "./acabado";
import { ENEMY_MAG, KNOCKABLE, KNOCKDOWN, LIE_LIFT, alertGain, alertPose, meleeWindOf, robotWind, rollerBeep, enemyReload, knockPose, flankPoint, gaitRate, MELEE_MAX_DY, meleeReach, pounceState, runnerClock, shotWind, strideAmp, strideK, turnToward, type P2 } from "./enemyai";
import { chestPlate, guardShield, spiderShell } from "./enemyparts";
import { detour } from "./enemypath";
import { domeAbsorb, surroundPoint, wantsDodge } from "./squadai";
import { blockers, clearFlight, segmentBlocked, unstickPoint } from "./projblock";
import { STASIS, fallDamage, stasisTick, type StasisBody } from "./timegrenade";
import type { HumanoidParts, Ragdoll } from "./ragdoll";
import { FLINCH, deathStyle, type DeathHit, type FlinchStyle, type HitClass, type HitPart } from "./deathstyle";
import { SoftFall } from "./softfall";
import { gore, MUNON, sideOf } from "./gore";
import { trozoGeo } from "./munon";
import { isShared, share, shareGeometry } from "./dispose";
import { DEATH_BIT_BUDGET, deathBitCount, deathChunkCount } from "./dismember";
import { settings } from "./settings";
import { layoutBossBars } from "./bossbar";
import { BAR_FAR, barHeight, barPoint, barScale, NAME_FAR } from "./hpbar";
/** Materiales de los humanoides de GLB que se funden por segmento (02/12). */
/** Reacción de una extremidad: tirón en la primera quinta parte y vuelta más lenta (`t` = lo que queda de `dur`). */
const hitCurve = (t: number, dur: number) => { if (t <= 0) return 0; const u = 1 - Math.min(1, t / dur); return u < 0.2 ? Math.sin((u / 0.2) * Math.PI / 2) : Math.pow(1 - (u - 0.2) / 0.8, 1.4); };
const FUSE = new Set(["mat_traje", "mat_chaleco", "mat_oscuro", "mat_acento", "mat_visor"]);
let dummyNum = 0;

export type Element = "fuego" | "electrico" | "explosive" | "cortante" | null;
/** Corte de la muerte (LISTA 5): por zona y tipo de daño. La cabeza FUERTE estalla (`headExplode`) o, si es de filo,
 *  se decapita limpia (`head`); la explosión parte por las junturas, el fuego carboniza y la electricidad deja tieso. */
export type DeathCut = "headExplode" | "head" | "explosion" | "fire" | "shock";
export type Zone = "head" | "body" | "limb" | "shield";
/** Capa de protección. Por ahora solo existe "health". */
export interface Layer { id: "health"; value: number; max: number }
/** Forma del enemigo: humanoide (por defecto) o robots de la simulación. */
export type Shape = "humanoid" | "drone" | "spider" | "roller" | "turret" | "hound" | "repairer" | "sentinel" | "gunroller" | "bomber" | "swarmling" | "mech" | "pylon" | "core" | "coremod" | "brote" | "nodulo";
interface Kind {
  key: string; health: number; level: number; scale?: number; boss?: boolean; /** Grado del soldado (grados.ts): 1 = el de siempre. */ grado?: Grado;
  shape?: Shape; /** Altura a la que vuela (drones). */ fly?: number;
  /** Fijo al suelo (torreta): no retrocede ni se deja arrastrar; se queda donde se despliega. */
  fixed?: boolean;
  /** Colores propios (médico, comandante, fallo). */ paint?: { suit: number; dark: number; vest: number };
  /** Fallo de código: se teletransporta a saltos y es intocable mientras salta. */ glitch?: boolean;
  /** Soldados: arma que llevan (fusil o fusil de francotirador). Guardián: escudo frontal. */ gun?: "rifle" | "sniper" | "pistol" | "shotgun" | "crossbow"; shield?: boolean; /** Peto balístico: el pecho rebota (zona «shield»). */ placa?: boolean; // (crossbow: virotes explosivos, el arma generada solo da la empu
  /** 16/12 (PASO 3): arma generada que empuña con la mano derecha (luchador cuerpo a cuerpo o a distancia). */
  melee?: "pistol" | "smg" | "shotgun" | "rifle" | "sniper";
  /** Cuerpo a cuerpo con arma propia (cqc.ts). */ cqc?: boolean;
  /** Altura del centro (para apuntar, súperes) y de la barra de vida, en m sin escalar. */ cy?: number; top?: number;
}
/** Vida de los enemigos normales (14/12, el usuario los notaba esponjas de balas). Los jefes no cambian. */
export const ENEMY_HEALTH_SCALE = 0.8;
/**
 * Feedback de impacto en los enemigos (E09, el usuario: «necesito algo más de feedback visual… algún retroceso,
 * algo sutil»). La inclinación del torso (rad/s que recibe el muelle por impacto, según la zona) y el retroceso (m/s)
 * suben un 30 % y un 50 % respecto a lo de antes (2,4 / 1,8 / 1,2 y 0,8): un tirón que se nota, sin que el cuerpo
 * salga volando. Los fijos (torreta) no retroceden.
 */
export const IMPACT = { flinch: { head: 3.1, body: 2.3, limb: 1.5 }, knockRef: 60, knock: 1.2, knockBig: 2.4 } as const;
/** Retroceso de un impacto (m/s; se frena con `exp(-9 t)`, así que recorre v/9 metros: 7 cm un tiro de 30, 13 cm uno de 60). */
export function impactKnock(dmg: number, big: boolean, mass: number, fixed = false): number {
  return fixed ? 0 : Math.min(1, dmg / IMPACT.knockRef) * (big ? IMPACT.knockBig : IMPACT.knock) / mass;
}
/** Sabueso blindado (variante de sabueso): aviso agachado, embestida en recta a 4,2× su velocidad, choque o recta agotada = aturdimiento. */
export const HOUNDBLIND = { wind: 0.6, leap: 0.45, speedK: 4.2, dist: 10, stun: 1.5, cd: 3.6 } as const;
/** El Purgador del Shaft: su cuerpo se pone aparte (purgadormodel.ts) y su vida la manda purger.ts. */
export const PURGADOR = { key: "purgador", health: 12000, level: 20, cy: 2, top: 3.75 };
export const KINDS: Record<string, Kind> = {
  // Humanoides: `cy`/`top` medidos de su GLB (encargo 72, alto × 0,6 / × 1,06; sin escalar)
  small: { key: "small", health: 150, level: 8, scale: 0.8, cy: 1.05, top: 1.85, melee: "pistol" },
  basic: { key: "basic", health: 300, level: 10, cy: 1.08, top: 1.91, melee: "smg" },
  // Cacería del clon (clonehunt.ts:372): copia del jugador con fusil; el literal que se registraba en runtime.
  clone: { key: "clone", health: 2000, level: 20, gun: "rifle", cy: 1.08, top: 1.91 },
  large: { key: "large", health: 1600, level: 14, scale: 1.25, cy: 1.1, top: 1.95, melee: "shotgun" },
  sturdy: { key: "sturdy", health: 750, level: 12, scale: 1.04, cy: 1.1, top: 1.95, melee: "shotgun" },
  elite: { key: "elite", health: 1400, level: 15, scale: 1.08, cy: 1.09, top: 1.93, melee: "rifle" },
  boss: { key: "boss", health: 7000, level: 20, scale: 1.7, boss: true, cy: 1.32, top: 2.33, melee: "shotgun" },
  // Oleadas: lanzador de esferas de energía (ataca a distancia) y jefe cada 5 oleadas
  caster: { key: "caster", health: 420, level: 12, scale: 0.95, cy: 1.08, top: 1.91, melee: "pistol" },
  warden: { key: "warden", health: 9000, level: 25, scale: 2.0, boss: true, cy: 1.32, top: 2.33, melee: "shotgun" },
  // Robots de la simulación
  drone: { key: "drone", health: 260, level: 11, shape: "drone", fly: 3.2, cy: 0, top: 0.7 },
  // Variante de dron (C, idea libre): mismo cuerpo volador, vida y frágil del dron base; acecha en altura y pica.
  zapdrone: { key: "zapdrone", health: 260, level: 11, shape: "drone", fly: 3.2, cy: 0, top: 0.7 },
  spider: { key: "spider", health: 380, level: 12, shape: "spider", cy: 0.55, top: 1.2 },
  // Portadora y dron de humo (27/12, tanda27.ts)
  broodspider: { key: "broodspider", health: 560, level: 13, scale: 1.25, shape: "spider", cy: 0.55, top: 1.2 },
  webspider: { key: "webspider", health: 260, level: 11, shape: "spider", cy: 0.55, top: 1.2 },
  fieldmender: { key: "fieldmender", health: 380, level: 13, scale: 1.18, shape: "repairer", fly: 2.6, cy: 0, top: 0.55 },
  smokedrone: { key: "smokedrone", health: 240, level: 11, scale: 1.12, shape: "drone", fly: 3.6, cy: 0, top: 0.7 },
  roller: { key: "roller", health: 120, level: 9, shape: "roller", cy: 0.4, top: 1.0 },
  turret: { key: "turret", health: 600, level: 12, shape: "turret", cy: 1.15, top: 1.9, fixed: true },
  // Variante de torreta (C, idea libre): mismo cuerpo fijo de torreta, frágil (mitad de vida) y disparo de riel tras carga visible.
  railturret: { key: "railturret", health: 300, level: 13, shape: "turret", cy: 1.15, top: 1.9, fixed: true },
  // Robots nuevos con modelo de Blender (tarea 2, PLAN_ENEMIGOS.md): sabueso en jauría, dron que repara y centinela con escudo
  hound: { key: "hound", health: 340, level: 12, shape: "hound", cy: 0.75, top: 1.05 },
  // Variante de sabueso (C): mismo cuerpo y galope, blindado (algo más de vida) y embestida recta que aturde al chocar.
  houndblind: { key: "houndblind", health: 420, level: 13, shape: "hound", cy: 0.75, top: 1.05 },
  repairer: { key: "repairer", health: 240, level: 12, shape: "repairer", fly: 2.4, cy: 0, top: 0.55 },
  sentinel: { key: "sentinel", health: 900, level: 14, shape: "sentinel", fly: 0.22, cy: 1.15, top: 1.75 },
  // Fase 2: rodante artillero (ráfagas a media distancia), bombardero (bombas de área con aviso en el suelo),
  // arañitas (enjambre de poca vida) y mech pesado (mini-jefe: ametralladora y andanadas de misiles)
  gunroller: { key: "gunroller", health: 420, level: 12, shape: "gunroller", cy: 0.75, top: 1.2 },
  bomber: { key: "bomber", health: 380, level: 13, shape: "bomber", fly: 4.2, cy: 0, top: 0.65 },
  // Bicho del biolaboratorio (brote.ts): golpea a distancia con los látigos y se regenera si lo dejas tranquilo
  brote: { key: "brote", health: 420, level: 12, shape: "brote", cy: 0.6, top: 1.35 },
  swarmling: { key: "swarmling", health: 45, level: 9, shape: "swarmling", cy: 0.27, top: 0.55 },
  // Campaña: generador/antena que hay que destruir (no se mueve ni ataca; su núcleo de luz es el punto débil)
  pylon: { key: "pylon", health: 900, level: 12, shape: "pylon", cy: 1.2, top: 2.6 },
  mech: { key: "mech", health: 6500, level: 18, shape: "mech", boss: true, cy: 2.3, top: 3.4 },
  // Campaña, fase d: jefe final «El Núcleo». Esfera blindada flotante (Ø 2,44 m; origen abajo, centro a 1,2 m del
  // origen → 2,7 m del suelo) y sus módulos, que orbitan a 1,8 m. La lógica de fases vive en coreboss.ts.
  core: { key: "core", health: 12000, level: 25, shape: "core", boss: true, fly: 2.0, cy: 1.2, top: 2.4 },
  // Jefes propios de las etapas 3, 4, 7 y 9 (encargo jefes, stageboss.ts): su mecánica vive ahí; aquí solo la ficha
  // (vida, silueta y colores) para que tengan barra propia y reciban daño como cualquier muñeco.
  carrion: { key: "carrion", health: 9000, level: 25, scale: 3.1, boss: true, shape: "brote", cy: 0.6, top: 1.35 },
  butcher: { key: "butcher", health: 8500, level: 25, scale: 2.0, boss: true, cy: 1.1, top: 1.95, melee: "shotgun", paint: { suit: 0x3a3a44, dark: 0x14161a, vest: 0x5a5a68 } },
  overcharge: { key: "overcharge", health: 10000, level: 25, shape: "core", boss: true, fly: 1.4, cy: 1.2, top: 2.4 },
  polymorph: { key: "polymorph", health: 9500, level: 25, scale: 1.05, boss: true, cy: 1.05, top: 1.85, melee: "pistol", paint: { suit: 0x1a3a3a, dark: 0x0a1414, vest: 0x2a6a6a } },
  // Partes de esos jefes: nódulos del carrion y condensadores del overcharge (destruibles), y el clon del polymorph
  nodule: { key: "nodule", health: 900, level: 20, shape: "nodulo", cy: 1.08, top: 1.6 },
  condenser: { key: "condenser", health: 1000, level: 20, shape: "coremod", cy: 1.2, top: 2.6 },
  mirror: { key: "mirror", health: 1300, level: 20, scale: 1.0, cy: 1.05, top: 1.85, melee: "pistol", paint: { suit: 0x1a3a3a, dark: 0x0a1414, vest: 0x2a6a6a } },
  // (el módulo mide 0,93 m: su centro queda a 0,45 m del origen; así al caer se apoya en el suelo en vez de hundirse)
  coremod: { key: "coremod", health: 700, level: 18, shape: "coremod", fly: 1.8, cy: 0.45, top: 1.0 },
  // Pesados y tiradores
  guardian: { key: "guardian", health: 1800, level: 14, scale: 1.25, shield: true, melee: "pistol", cy: 1.1, top: 1.95 },
  gunner: { key: "gunner", health: 360, level: 11, gun: "rifle", cy: 1.08, top: 1.91 },
  sniper: { key: "sniper", health: 240, level: 12, scale: 0.97, gun: "sniper", cy: 1.11, top: 1.96 },
  // Soldados cibernéticos (E06): cuerpo humanoide con arma propia (patrón de disparo en gunmen.ts)
  cyberrifle: { key: "cyberrifle", health: 440, level: 11, gun: "rifle", cy: 1.08, top: 1.91 },
  cyberpistol: { key: "cyberpistol", health: 340, level: 10, scale: 1, gun: "pistol", cy: 1.05, top: 1.85 },
  cybershotgun: { key: "cybershotgun", health: 620, level: 12, scale: 1.05, gun: "shotgun", cy: 1.1, top: 1.95 },
  // Los frágiles (27/12): el recluta, con pistola o subfusil y mala puntería, y el androide tirador, de lejos y de tiro en tiro.
  // Ocupan el hueco que dejó el cibersoldado al endurecerse (`Reparto`, tiroteo.ts).
  cyberrecruit: { key: "cyberrecruit", health: 130, level: 8, scale: 0.95, gun: "pistol", cy: 1.08, top: 1.91 },
  cyberlight: { key: "cyberlight", health: 110, level: 9, scale: 0.98, gun: "rifle", cy: 1.05, top: 1.85 },
  // E12: plantilla de combate completa (cibersoldado = cyberpistol, CQC = cybershotgun, asalto = cyberrifle)
  cybergrenadier: { key: "cybergrenadier", health: 520, level: 13, scale: 1.06, gun: "crossbow", cy: 1.1, top: 1.95 },
  cyberelite: { key: "cyberelite", health: 1000, level: 15, scale: 1.1, gun: "rifle", cy: 1.09, top: 1.93 },
  cybercaptain: { key: "cybercaptain", health: 900, level: 14, scale: 1.08, gun: "pistol", cy: 1.09, top: 1.93 },
  // Cuerpo a cuerpo con arma (24/12, cqc.ts): básico, porra que aturde, blindado con mazo y hacha láser
  cyberblade: { key: "cyberblade", health: 210, level: 10, scale: 0.94, cy: 1.05, top: 1.85, cqc: true },
  cybershock: { key: "cybershock", health: 340, level: 11, cy: 1.08, top: 1.91, cqc: true },
  cyberbreacher: { key: "cyberbreacher", health: 950, level: 13, scale: 1.08, cy: 1.1, top: 1.95, cqc: true },
  cyberaxe: { key: "cyberaxe", health: 620, level: 13, scale: 1.06, cy: 1.1, top: 1.98, cqc: true },
  cybertwin: { key: "cybertwin", health: 190, level: 12, scale: 0.95, cy: 1.05, top: 1.85, cqc: true },
  // Marcador (27/12, tanda27.ts): su láser hace que los demás afinen
  cybermarker: { key: "cybermarker", health: 280, level: 12, gun: "rifle", cy: 1.11, top: 1.96 },
  // Artillero de supresión y zapador (27/12, tanda27.ts)
  cybersuppress: { key: "cybersuppress", health: 620, level: 13, scale: 1.05, gun: "rifle", cy: 1.1, top: 1.95 },
  // Placa, francotirador móvil y mech de mortero (27/12, tanda27.ts)
  cyberplate: { key: "cyberplate", health: 560, level: 13, scale: 1.06, gun: "rifle", cy: 1.1, top: 1.95, placa: true },
  cyberscout: { key: "cyberscout", health: 260, level: 13, scale: 0.98, gun: "sniper", cy: 1.11, top: 1.96 },
  mortarmech: { key: "mortarmech", health: 1700, level: 14, scale: 0.6, shape: "mech", cy: 2.3, top: 3.4 },
  // Rompemuros, técnico y su torreta, araña de techo y acechador (27/12, tanda27.ts)
  cyberhammer: { key: "cyberhammer", health: 820, level: 14, scale: 1.12, cy: 1.1, top: 2, cqc: true },
  cybertech: { key: "cybertech", health: 360, level: 12, gun: "pistol", cy: 1.08, top: 1.95 },
  fieldturret: { key: "fieldturret", health: 170, level: 12, scale: 0.62, shape: "turret", cy: 1.15, top: 1.9, fixed: true },
  roofspider: { key: "roofspider", health: 230, level: 12, shape: "spider", cy: 0.55, top: 1.2 },
  stalker: { key: "stalker", health: 290, level: 13, scale: 0.94, shape: "hound", cy: 0.75, top: 1.05 },
  cybersapper: { key: "cybersapper", health: 340, level: 12, gun: "pistol", cy: 1.08, top: 1.95 },
  // Apoyo y anomalías
  medic: { key: "medic", health: 320, level: 11, cy: 1.08, top: 1.91, paint: { suit: 0xb9c0c4, dark: 0x232b28, vest: 0x47544e } },
  commander: { key: "commander", health: 1600, level: 15, scale: 1.12, cy: 1.09, top: 1.93, melee: "rifle", paint: { suit: 0x2e3440, dark: 0x14171c, vest: 0x4a3f2c } },
  glitch: { key: "glitch", health: 420, level: 13, glitch: true, cy: 1.05, top: 1.85, melee: "pistol", paint: { suit: 0x2c3a46, dark: 0x11171c, vest: 0x4c7078 } },
};

const _chapa = new THREE.Color();
const ELEMENT_COLOR: Record<string, string> = { fuego: "#f07a2a", electrico: "#5cc8f0", explosive: "#ffb060", cortante: "#dfe9ff" };
const BURN_DPS_CAP = 60;
/** Centinela de protección (C1): radio en planta (m) y factor de daño para aliados cerca de un centinela vivo. */
export const SENTINEL_GUARD_RADIUS = 6, SENTINEL_GUARD_MULT = 0.75;
/** Centinelas vivos que proyectan el aura; el daño los consulta en el momento (sin esperar al siguiente fotograma). */
const SENTINELS = new Set<Dummy>();
/** Frontera entre el campo de tiro y la sala de oleadas (pared del fondo, ver world.ts). */
export const WAVES_ROOM_Z = 28.5; // tope de daño por segundo de la quemadura

// Maniquí de simulación: cuerpo oscuro con una rejilla de luz tenue (textura pixelada) y peana metálica
function gridTexture() {
  const c = document.createElement("canvas"); c.width = 16; c.height = 16; const g = c.getContext("2d")!;
  g.fillStyle = "#000"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#2a8a90"; g.fillRect(0, 0, 16, 1); g.fillRect(0, 0, 1, 16);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; /* (pixelada de cerca, sin parpadeo a distancia) */ t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 6);
  return t;
}
const GRID = gridTexture();
const mat = (color: number, emissive = 0.55) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.3, emissive: 0xffffff, emissiveMap: GRID, emissiveIntensity: emissive });
// Naranja de muñeco de pruebas: se distingue bien sobre el gris claro de la sala (y de noche, con su rejilla)
const skin = mat(0xd2702e, 0.18), skinDark = mat(0x3a3f45, 0.25), vest = mat(0x5c5e4a, 0.15);
const standMat = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.5, metalness: 0.7 });
// Equipo de los soldados de la simulación (oleadas e incursiones)
const armorMat = new THREE.MeshStandardMaterial({ color: 0x3a414b, roughness: 0.45, metalness: 0.55 });
const pouchMat = new THREE.MeshStandardMaterial({ color: 0x2c3128, roughness: 0.85 });
const bootMat = new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.6, metalness: 0.3 }), soleMat = new THREE.MeshStandardMaterial({ color: 0x111316, roughness: 0.9 });
const emblemMat = new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.6, side: THREE.DoubleSide });
/** Botes del dron de humo (geometría y materiales compartidos). */
const BOTE = new THREE.CylinderGeometry(0.062, 0.062, 0.34, 14).rotateZ(Math.PI / 2), BOTE_ARO = new THREE.CylinderGeometry(0.069, 0.069, 0.03, 14).rotateZ(Math.PI / 2), BOTE_BOCA = new THREE.CylinderGeometry(0.03, 0.045, 0.06, 10).rotateZ(Math.PI / 2);
const boteMat = new THREE.MeshStandardMaterial({ color: 0x7a7d74, roughness: 0.55, metalness: 0.45 }), aroMat = new THREE.MeshStandardMaterial({ color: 0x1c1e1d, roughness: 0.5, metalness: 0.7 });
const granadaMat = new THREE.MeshStandardMaterial({ color: 0x8a5a22, roughness: 0.5, metalness: 0.35 });
const hiloMat = new THREE.MeshStandardMaterial({ color: 0x9a5a2c, roughness: 0.45, metalness: 0.7 });
/** Color del visor por tipo. */
const VISOR: Record<string, number> = { commander: 0xffb040, medic: 0x4aff9a, glitch: 0x3fd0ff, caster: 0x8fd8ff, elite: 0xff4a12, sniper: 0xff2a1a, cyberrifle: 0x6ad8ff, cybersuppress: 0xffc040, cybersapper: 0xff8a20, cyberhammer: 0xffa060, cyberplate: 0xffd060, cyberscout: 0xff5a8a, cybertech: 0x8affc0, cyberpistol: 0x4affe0, cyberrecruit: 0xf0f4e8, cyberlight: 0xffe14a, cybershotgun: 0xff9a3a, cybergrenadier: 0xb6ff3a, cyberelite: 0xffcc33, cybercaptain: 0xe040ff, cyberblade: 0xeaf4ff, cybershock: 0x5ab4ff, cyberbreacher: 0xffb04a, cyberaxe: 0xff3a1a, cybertwin: 0xff6a3a, cybermarker: 0xff3030 };
/** Paleta por tipo para los humanoides de GLB (encargo 72): de lejos distinguen el acento y el visor, de cerca la
 *  silueta del modelo. Pinturas y telas de uniforme, apagadas: el color vivo se queda en el visor, que es lo que se
 *  distingue a distancia. (`basic` es también el blanco naranja de la galería; en combate lo tiñe `waves.ts`.) El `look` de las oleadas mantiene su variedad en las piezas oscuras y el chaleco. */
const HUMANOID_TINT: Record<string, { suit: number; dark: number; vest: number; accent: number; visor: number }> = {
  small: { suit: 0x6b5f48, dark: 0x2c3036, vest: 0x4a4b46, accent: 0x8f7a3a, visor: 0xffd040 },
  basic: { suit: 0xd2702e, dark: 0x3a3f45, vest: 0x5c5e4a, accent: 0xe8a040, visor: 0xff3a1e },
  large: { suit: 0x4d5054, dark: 0x24282c, vest: 0x5a5749, accent: 0x8a5430, visor: 0xff7a2a },
  sturdy: { suit: 0x4d5054, dark: 0x24282c, vest: 0x5a5749, accent: 0x8a5430, visor: 0xff7a2a },
  elite: { suit: 0x4e3a3a, dark: 0x26282c, vest: 0x4a2a2a, accent: 0x7e3626, visor: 0xff4a12 },
  caster: { suit: 0x39424f, dark: 0x1a1f28, vest: 0x4a5564, accent: 0x7d95a3, visor: 0x8fd8ff },
  boss: { suit: 0x3e2e2c, dark: 0x1c1616, vest: 0x553530, accent: 0x7c3a30, visor: 0xff4a3a },
  warden: { suit: 0x3e2e2c, dark: 0x1c1616, vest: 0x553530, accent: 0x7c3a30, visor: 0xff4a3a },
  guardian: { suit: 0x434b54, dark: 0x232a32, vest: 0x56606a, accent: 0x4c7088, visor: 0x46b8ff },
  gunner: { suit: 0x4f5a44, dark: 0x2c3028, vest: 0x6a5a40, accent: 0xb08a3a, visor: 0xff3a1e },
  sniper: { suit: 0x4a5038, dark: 0x24281c, vest: 0x5a5c46, accent: 0x6e4034, visor: 0xff2a1a },
  cyberrifle: { suit: 0x3c4753, dark: 0x171c22, vest: 0x57646f, accent: 0x5e8494, visor: 0x6ad8ff },
  cyberpistol: { suit: 0x3a4846, dark: 0x141c1b, vest: 0x546460, accent: 0x4f8078, visor: 0x4affe0 },
  cyberrecruit: { suit: 0x5c594b, dark: 0x24221d, vest: 0x77735f, accent: 0x8c8468, visor: 0xf0f4e8 },
  cyberlight: { suit: 0x6e7378, dark: 0x1d2024, vest: 0x8d9296, accent: 0xb59a34, visor: 0xffe14a },
  cybershotgun: { suit: 0x4e4236, dark: 0x1f1914, vest: 0x6a5844, accent: 0x94663a, visor: 0xff9a3a },
  cybergrenadier: { suit: 0x3a4a22, dark: 0x161c0e, vest: 0x56682e, accent: 0x7c9440, visor: 0xb6ff3a },
  cyberelite: { suit: 0x2c2e33, dark: 0x101114, vest: 0x45474c, accent: 0x74653a, visor: 0xffcc33 },
  cybercaptain: { suit: 0x3d384a, dark: 0x18161e, vest: 0x57506a, accent: 0x7a4a86, visor: 0xe040ff },
  cyberblade: { suit: 0x464a50, dark: 0x16181b, vest: 0x5e636a, accent: 0x9aa4ae, visor: 0x86b8dc },
  cybershock: { suit: 0x2c3844, dark: 0x12171d, vest: 0x43525f, accent: 0x3f6f96, visor: 0x5ab4ff },
  cyberbreacher: { suit: 0x4c463a, dark: 0x1a1814, vest: 0x6c6452, accent: 0xa07a34, visor: 0xffb04a },
  cyberaxe: { suit: 0x3a2e2c, dark: 0x151112, vest: 0x54403a, accent: 0x8e3a26, visor: 0xff3a1a },
  cybertwin: { suit: 0x3a3432, dark: 0x141212, vest: 0x5c4a42, accent: 0xb0623a, visor: 0xff6a3a },
  cybersuppress: { suit: 0x4a4536, dark: 0x1b1914, vest: 0x67604a, accent: 0xa8842e, visor: 0xffc040 },
  cyberplate: { suit: 0x3d4148, dark: 0x15171a, vest: 0x5b616a, accent: 0xb08a3c, visor: 0xffd060 },
  cyberscout: { suit: 0x4a4640, dark: 0x1c1a17, vest: 0x6a6254, accent: 0x9a3e58, visor: 0xff5a8a },
  cyberhammer: { suit: 0x453c36, dark: 0x191512, vest: 0x5f5248, accent: 0xc06a2a, visor: 0xffa060 },
  cybertech: { suit: 0x3f4644, dark: 0x161a19, vest: 0x5a6660, accent: 0xb89a3a, visor: 0x8affc0 },
  cybersapper: { suit: 0x4b4238, dark: 0x1c1814, vest: 0x6b5a44, accent: 0xb85a1e, visor: 0xff8a20 },
  cybermarker: { suit: 0x43463f, dark: 0x191b18, vest: 0x5e6052, accent: 0xa8402e, visor: 0xff3030 },
  medic: { suit: 0xa3a7a4, dark: 0x2a302d, vest: 0x5e6a62, accent: 0x4a7f66, visor: 0x4aff9a },
  commander: { suit: 0x3a3e44, dark: 0x181b20, vest: 0x5a4e3a, accent: 0x9a7436, visor: 0xffb040 },
  glitch: { suit: 0x2c3a46, dark: 0x11171c, vest: 0x4c7078, accent: 0x5a92a2, visor: 0x3fd0ff },
  // Jefes de etapa (stageboss.ts): carroña verdosa, verdugo de hierro y clon/espejo cian frente al polymorph violeta
  carrion: { suit: 0x4a5a2a, dark: 0x141c10, vest: 0x6a7a30, accent: 0xaaff4a, visor: 0xaaff4a },
  butcher: { suit: 0x3a3534, dark: 0x141212, vest: 0x50302e, accent: 0x84442e, visor: 0xff5a2a },
  polymorph: { suit: 0x34344a, dark: 0x15151e, vest: 0x50466a, accent: 0x6e5a94, visor: 0xb07aff },
  mirror: { suit: 0x2c4646, dark: 0x121c1c, vest: 0x446a6a, accent: 0x4c8e8e, visor: 0x4affff },
};
/** Venas de luz (los «víricos» de la simulación): lanzadores, élites y fallos de código. */
function veinMat(kind: { key: string }) {
  const c = ({ caster: 0x5fd8ff, elite: 0xff4a12, glitch: 0x3fd0ff, commander: 0xffb040 } as Record<string, number>)[kind.key];
  return c ? new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: c, emissiveIntensity: 1.6 }) : null;
}
// Robots: chapa clara, metal oscuro y piezas negras (las luces de cada uno van aparte)
const crossbowBolt = new THREE.MeshStandardMaterial({ color: 0xb6ff3a, emissive: 0xb6ff3a, emissiveIntensity: 1.2, roughness: 0.5 });
const spiderPlate = new THREE.MeshStandardMaterial({ name: "robot_arana", color: 0x59626d, roughness: 0.5, metalness: 0.6, flatShading: true });
const robotPlate = new THREE.MeshStandardMaterial({ name: "robot_chapa", color: 0xb4bcc6, roughness: 0.45, metalness: 0.55 }), robotMetal = new THREE.MeshStandardMaterial({ name: "robot_metal", color: 0x4a525c, roughness: 0.4, metalness: 0.75 }), robotDark = new THREE.MeshStandardMaterial({ name: "robot_oscuro", color: 0x1c2026, roughness: 0.5, metalness: 0.6 });
/** Variante de aspecto de un enemigo de oleada. */
export interface DummyLook { suit: number; dark: number; vest: number; bulk: number; extras: ("helmet" | "vest" | "pack" | "visor" | "pads")[] }
const SUITS = [0xd2702e, 0x4f7a5c, 0x5b6f8a, 0x8a4a4a, 0xb0a070, 0x6a5a86, 0x3c4a54];
/** Aspecto al azar para un enemigo de oleada (colores de traje y algunos accesorios). */
export function randomLook(rnd: () => number = Math.random): DummyLook {
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const extras = (["helmet", "vest", "pack", "visor", "pads"] as const).filter(() => rnd() < 0.4);
  return { suit: pick(SUITS), dark: pick([0x2c3036, 0x3a3f45, 0x24282c]), vest: pick([0x5c5e4a, 0x3d4a3a, 0x4a4f58, 0x6a5a40]), bulk: 0.92 + rnd() * 0.2, extras: [...extras] };
}
/** Marca de impacto (cuadradito oscuro, pixelado) y su versión metálica (más clara). */
const MARK_GEO = share(new THREE.PlaneGeometry(0.035, 0.035));
/** Vida de una marca de impacto en el cuerpo y tramo final en que se encoge hasta irse (s). */
const MARK_LIFE = 12, MARK_FADE = 2;
const markMat = new THREE.MeshBasicMaterial({ color: 0x1a1410, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
const markMetal = new THREE.MeshBasicMaterial({ color: 0xc8c0b0, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
/** Fragmentos del estallido de cabeza (15/12): geometría unitaria compartida (el mesh se escala) y materiales
 *  cacheados por color. `gore.dropChunk` no libera nada, así que crearlos por pieza fugaba GPU en cada muerte. */
/** Radio de la cara del corte según por dónde se parte (m). */
const RADIO_CORTE = { cabeza: 0.072, brazo: 0.074, antebrazo: 0.052, muslo: 0.095, espinilla: 0.066 };
/** Peana del maniquí (disco y poste) con su altura. */
const PEANA_GEO = [[share(new THREE.CylinderGeometry(0.35, 0.42, 0.08, 16)), 0.04], [share(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8)), 0.3]] as const;
const _gm = new THREE.Matrix4(), _gv = new THREE.Vector3(), _gt = new THREE.Vector3();

/** Rareza con la que se arma a los enemigos (16/12, PASO 3): común, sin accesorios → sin linternas ni focos nuevos. */
export const ENEMY_WEAPON_RARITY = "comun";
/** Tipos de apoyo que van sin arma (16/12): curandero y el dron reparador. */
export const UNARMED_KINDS = ["medic", "repairer", "fieldmender"];
/** Arma que empuña un tipo: la que ya tenía asignada (`gun`) o la de cuerpo a cuerpo (`melee`); null si es apoyo. Es el
 *  TIPO DEL GENERADOR de armas: la ballesta del cibergranadero se monta sobre un fusil generado (ver `crossbowProp`). */
export function enemyWeapon(key: string): "pistol" | "smg" | "shotgun" | "rifle" | "sniper" | null {
  if (UNARMED_KINDS.includes(key)) return null;
  const k = KINDS[key as keyof typeof KINDS];
  return k ? (k.gun === "crossbow" ? "rifle" : k.gun ?? k.melee ?? null) : null;
}
/**
 * 16/12 (PASO 3): envuelve un arma en un grupo cuyo ORIGEN es el punto de agarre del ensamblado. El generador
 * construye las armas mirando a +X (`handles.grip` queda al final de la culata y la boca de fuego en `box.max.x`),
 * así que `front` es la dirección del cañón en el marco del arma y el holder gira lo justo para que ese eje caiga
 * sobre +X del humanoide —que `wrap` ya convierte en +Z del juego, el frente del soldado—. Con el desplazamiento
 * −R·grip, `handles.grip` queda clavado en el origen del nodo padre (la muñeca): agarre anclado al hueso, no arma
 * flotando. Pura matemática de transformadas: no añade luces, materiales ni draw calls.
 */
export function anchorWeaponByGrip(group: THREE.Object3D, grip: THREE.Vector3, front = new THREE.Vector3(1, 0, 0)): THREE.Group {
  const holder = new THREE.Group();
  const dir = new THREE.Vector3(front.x, 0, front.z);
  if (dir.lengthSq() < 1e-9) dir.set(1, 0, 0);
  holder.rotation.y = Math.atan2(dir.z, dir.x); // R_y(θ)·front = +X
  holder.position.copy(grip.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), holder.rotation.y).negate());
  holder.add(group);
  return holder;
}
/** Metros (a 75° de campo de visión) desde los que un enemigo detallado usa su versión ligera; en móvil, antes. */
const LEJOS_M = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? 9 : 14, CAM = new THREE.Vector3();

export class Dummy {
  readonly group = new THREE.Group();
  readonly body = new THREE.Group();
  readonly hitboxes: THREE.Mesh[] = [];
  readonly layers: Layer[];
  alive = true;
  /** Invulnerable (núcleo cerrado): el impacto rebota sin daño ni número de daño (el dibujo hace chispas). */
  invulnerable = false;
  /** En pleno salto de fase (fallo de código): las balas lo atraviesan. */
  get intangible() { return this.phaseT > 0; }
  /** Pétalos del núcleo abiertos (0..1); lo mueve quien dibuja el jefe. */
  openK = 0;
  /** Altura de vuelo propia (si no, la del tipo): el núcleo baja de 3,2 a 2,4 m al abrirse. */
  flyY = 0;
  /** Altura de vuelo de ahora y a la que va (esquiva losas); `eyeY` = altura de los ojos del jugador. */ private flyNow = 0; private flyGoal = 0; private flyT = 0; private eyeY = 0;
  private deadT = 0;
  private flash = 0;
  /** Quemadura: segundos restantes y daño por segundo (no se apila: se renueva). */
  private burnT = 0; private burnDps = 0; private burnTick = 0; private bleedT = 0; private bleedDps = 0; private bleedTick = 0; private goteando = false;
  /** Aturdimiento breve de la descarga eléctrica (no se apila). */
  private stunT = 0;
  /** Estasis (súper): congelado sin temblar y recibe más daño mientras dura. */
  holdT = 0; vulnT = 0; vuln = 1;
  /** Gravedad cero (súper): flota indefenso a cierta altura mientras dura. */ liftT = 0; liftH = 0;
  /** Estasis (granada de tiempo, timegrenade.ts): flota congelado y sin actuar; al expirar cae con gravedad. */
  stasisB: StasisBody | null = null;
  /** Cuánto cuelga el cuerpo suelto en el aire (0 = pose normal, 1 = ingrávido), cuánto cae y el golpe al aterrizar (1 → 0). */
  private looseW = 0; private dropW = 0; private landW = 0; private looseT = Math.random() * 9;
  suspend(sec: number, h: number) {
    const b = this.stasisB ?? (this.stasisB = { y: 0, target: 0, t: 0, fallV: 0, falling: false });
    b.y = this.group.position.y; b.target = this.flyY ? b.y : b.y + h; b.t = Math.max(b.t, sec); b.fallV = 0; b.falling = false;
    this.liftT = 0;
  }
  // ---------- Respuesta a los impactos ----------
  /** Inclinación del cuerpo por los impactos (muelle amortiguado): x = hacia atrás, z = de lado. */
  private flinch = new THREE.Vector2(); private flinchV = new THREE.Vector2();
  /** Cabezazo hacia atrás (impacto en la cabeza) y flexión de pierna (impacto en una pierna). */
  private headKick = 0; private headKickV = 0; private limpT = 0; private limpSide = 1;
  /** Giro del torso y encogimiento por el impacto (muelles), brazo que se sacude y sacudida/pausa del jefe. */
  private hitTwist = 0; private hitTwistV = 0; private hitDip = 0; private hitDipV = 0;
  private hitArmT = 0; private hitArmSide = 1; private hitArmDur = 0.42; private hitArmK = 0.6;
  /** Cuánto cede la pierna alcanzada y durante cuánto; latigazo de la cabeza (muelle: cabeceo y ladeo). */
  private limpDur = 0.45; private limpK = 0; private snap = new THREE.Vector2(); private snapV = new THREE.Vector2();
  /** Golpe que lo mató (zona, arma, rumbo) y daño del último instante (los perdigones de un mismo tiro se suman). */
  deathHit: DeathHit | null = null; private idleHit: DeathHit | null = null; private lastBlow = 0;
  /** Caída ligera (sin Rapier) y si la capa de física ya ha renunciado a este cuerpo. */
  private soft: SoftFall | null = null; noRapier = false;
  /** Cadáver que cae sin Rapier (para pruebas). */
  get softFall() { return this.soft; }
  /** Parte alcanzada y lado (−1 izquierda, +1 derecha del enemigo): el daño solo distingue «extremidad». */
  private hitPart(zone: Zone, point: THREE.Vector3): { part: HitPart; side: number; lat: number } {
    const lp = this.group.worldToLocal(point.clone()), lat = -lp.x, side = lat >= 0 ? 1 : -1; // (la derecha del modelo cae en −X)
    if (zone === "head") return { part: "head", side, lat };
    if (zone !== "limb") return { part: "torso", side, lat };
    let best: { part: HitPart; side: number; lat: number } = { part: lp.y < 1.05 * (this.kind.scale ?? 1) ? "leg" : "arm", side, lat }, bd = Infinity;
    if (this.model?.humanoid) for (const [n, sd] of [["izq", -1], ["der", 1]] as const) for (const [b, y, part] of [["brazo", -0.15, "arm"], ["antebrazo", -0.18, "arm"], ["muslo", -0.18, "leg"], ["espinilla", -0.25, "leg"]] as const) {
      const o = this.model.rig.get(`mov_${b}_${n}`); if (!o) continue; o.updateWorldMatrix(true, false);
      const d = o.localToWorld(new THREE.Vector3(0, y, 0)).distanceToSquared(point); if (d < bd) { bd = d; best = { part, side: sd, lat }; }
    }
    return best;
  } private bossShakeT = 0; private bossPause = 0;
  // (04/12, «casi todos se mueven raro y atacan igual») Amago del golpe (se ve venir y se puede esquivar), tambaleo
  // con los impactos fuertes (corta el golpe), empujón, desplazamientos laterales a ráfagas, giro suave y fusil al hombro
  private windT = 0; private windDur = 0; private windDmg = 0; private staggerT = 0;
  private gunWrist: THREE.Object3D | null = null; /** Muñeca izquierda (doble cuchilla). */ private wrist2: THREE.Group | null = null;
  private knock = new THREE.Vector3(); private strafeT = 0; private strafeDir = 0; private speedNow = 0; private aimW = 0;
  /** Destino de escuadra suavizado (ver `update`). */
  private sqGoalS = new THREE.Vector3(); private hasSqS = false;
  /** Va andando por una línea de patrulla (1 = sí): alimenta la zancada aunque no persiga a nadie. */
  private pathW = 0;
  /** Empuje del cuerpo al morir, en la dirección del disparo, y caída hacia atrás. */
  private deathV = new THREE.Vector3(); private deathOff = new THREE.Vector3(); private deathTilt = 0; private deathDir = new THREE.Vector2(0, 1);
  /** Destello blanco de los materiales al recibir un impacto (más fuerte con críticos). */
  private hitGlow = 0; private glowColor = new THREE.Color(1, 1, 1); private mats: THREE.MeshStandardMaterial[] = [];
  /** El último golpe lo frenó el aura de un centinela (destello de impacto azulado). */ private guardedHit = false;
  /** Marcas de impacto pegadas al cuerpo mientras vive (se borran al morir). */
  private marks: THREE.Mesh[] = [];
  /** Daño reciente en la barra: la parte perdida se queda un momento en blanco y luego baja. */
  private lagW = 100; private lagHold = 0;
  private glowSkip = new Set<THREE.MeshStandardMaterial>(); private baseEm: THREE.Color[] = [];
  private home = new THREE.Vector3(); private heads: { m: THREE.Mesh; z: number }[] = [];
  /** ¿Lleva blindaje? (los impactos suenan y saltan chispas metálicas) */
  get armored() { return /^(sturdy|elite|large|boss|warden)$/.test(this.kind.key) || !!this.kind.shape || this.android || !!this.look?.extras.includes("vest"); }
  get helmeted() { return /^(boss|warden)$/.test(this.kind.key) || !!this.look?.extras.includes("helmet"); }
  /** Sonido de un golpe cuerpo a cuerpo en este enemigo: tañido en blindaje, escudo y casco; golpe en carne en el resto. */
  impactSound(zone: Zone): "head" | "body" | "metal" { return zone === "shield" ? "metal" : zone === "head" ? (this.helmeted ? "metal" : "head") : zone === "body" && this.armored ? "metal" : "body"; }

  /**
   * Reacción a un impacto: el cuerpo se dobla hacia donde le das (cabeza atrás, torso encogido, pierna que flexiona),
   * escalado con la fuerza; partículas según el enemigo y una marca en el punto. `dir` = dirección del disparo; `cls` =
   * con qué le dan (deathstyle.ts): cada arma dobla, gira y descoloca de una manera. Solo cambia lo que se ve.
   */
  react(zone: Zone, point: THREE.Vector3, dir: THREE.Vector3, dmg: number, crit: boolean, fx = true, cls?: HitClass) {
    const sc = this.kind.scale ?? 1, mass = this.kind.boss ? 4 : sc * sc, s = Math.min(1, Math.max(0.15, dmg / 140)) / mass;
    // Dirección del disparo en el espacio del muñeco: inclina hacia atrás (x) y de lado (z)
    const local = dir.clone().applyQuaternion(this.group.quaternion.clone().invert());
    const k = (zone === "head" ? IMPACT.flinch.head : zone === "limb" ? IMPACT.flinch.limb : IMPACT.flinch.body) * s;
    const F: FlinchStyle | null = cls ? FLINCH[cls] : null, hp = this.hitPart(zone, point), kb = k * (F?.bend ?? 1);
    this.flinchV.x += -local.z * kb * 5; this.flinchV.y += local.x * kb * 4;
    if (zone === "head") this.headKickV += 3.2 * s;
    // (la cabeza sigue al tiro; con uno en el pecho da el latigazo contrario)
    if (F) { const n = F.snap * 26 * (zone === "head" ? Math.sqrt(s) : zone === "limb" ? 0 : -0.35 * s); this.snapV.x += -local.z * n; this.snapV.y += local.x * n; }
    // El cuerpo cuenta qué le ha pasado (Halo / Doom 2016: retroceso, giro y recuperación; sin destellos):
    // el torso gira hacia el lado por el que entra el disparo, el pecho se encoge y el brazo de ese lado se sacude.
    const side = Math.max(-1, Math.min(1, local.x));
    // (el giro lo da el brazo de palanca: un tiro en el hombro derecho se lleva atrás ese hombro)
    this.hitTwistV += (F ? Math.max(-1.3, Math.min(1.3, side + (hp.lat / (0.2 * sc)) * local.z)) * F.twist : side) * k * 3.4;
    this.hitDipV += (zone === "body" ? 1 : 0.65) * k * 2.4 * (F?.dip ?? 1);
    if (zone !== "limb" || this.hitArmT <= 0) { this.hitArmT = this.hitArmDur = 0.42; this.hitArmK = 0.6; this.hitArmSide = F ? hp.side : side >= 0 ? 1 : -1; }
    if (F && hp.part === "arm") { this.hitArmDur = this.hitArmT = F.hold; this.hitArmSide = hp.side; this.hitArmK = 0.6 + 0.8 * F.arm * Math.sqrt(s); }
    if (this.kind.boss) {
      // Jefe (warden): sacudida corta y pausa brevísima; no se convierte en un pelele
      const f = Math.min(1, dmg / 220);
      this.bossShakeT = Math.max(this.bossShakeT, 0.16 + 0.26 * f);
      this.bossPause = Math.max(this.bossPause, 0.09 + 0.13 * f);
      if (this.chase) this.chase.cd = Math.max(this.chase.cd, this.bossPause);
    }
    // Los grandes, con mucho castigo de frente en poco tiempo, caen de espaldas y se levantan
    if (this.alive && KNOCKABLE.test(this.kind.key) && this.model?.humanoid && zone !== "shield") {
      this.recentDmg += dmg; const max = this.layers.reduce((a, l) => a + l.max, 0);
      if (this.fallT < 0 && this.fallCd <= 0 && local.z < 0.2 && this.recentDmg >= max * KNOCKDOWN.frac) { this.fallT = 0; this.fallCd = KNOCKDOWN.cd; this.recentDmg = 0; this.windT = 0; this.attackT = 0; }
    }
    if (this.alive && !this.kind.boss && !this.kind.fixed) {
      const max = this.layers.reduce((a, l) => a + l.max, 0), big = dmg >= max * 0.18 || (zone === "head" && crit);
      if (big) { this.staggerT = Math.max(this.staggerT, 0.32 / Math.sqrt(mass)); if (this.windT > 0) { this.windT = 0; } if (this.chase) this.chase.cd = Math.max(this.chase.cd, 0.45); }
      const kv = impactKnock(dmg, big, mass); this.knock.add(new THREE.Vector3(dir.x, 0, dir.z).normalize().multiplyScalar(kv));
    }
    if (zone === "limb" && point.y - this.group.position.y < 1.25 * sc) { this.limpT = this.limpDur = 0.45; this.limpK = 0; this.limpSide = this.group.worldToLocal(point.clone()).x < 0 ? -1 : 1; }
    if (F && this.model?.humanoid && zone === "limb") { if (hp.part === "leg") { this.limpT = this.limpDur = F.hold + 0.1; this.limpK = F.knee * Math.sqrt(s); this.limpSide = hp.side; } else this.limpT = 0; }
    this.hitGlow = crit ? 0.5 : 0.25; this.glowColor.set(this.guardedHit ? 0x8ad8ff : crit ? 0xfff0a0 : 0xffffff); // (azul hielo si lo frenó el centinela)
    if (!this.alive && this.deadT === 0) {
      this.lastBlow += dmg; const g = dir.clone().setY(0); if (g.lengthSq() < 1e-6) g.set(0, 0, -1).applyQuaternion(this.group.quaternion).setY(0); g.normalize();
      const first = this.deathHit, c = cls ?? first?.cls ?? "auto", part = first && first.cls === c ? first.part : hp.part, sd = first && first.cls === c ? first.side : hp.side;
      this.deathHit = { cls: c, part, side: sd, dir: { x: g.x, z: g.z }, style: deathStyle(c, part, this.lastBlow / this.maxHp) };
    }
    if (!this.alive && this.deadT === 0) { const f = local.clone().setY(0).normalize(); this.deathDir.set(f.x, f.z); this.deathV.copy(f).multiplyScalar(0.8 + 2.5 * Math.min(1, dmg / 200) / mass); this.deathTilt = 0.01; }
    if (!fx) return;
    // Partículas: chispas en blindados (o casco), energía en el escudo, aceite en robots, fragmentos en la cabeza, polvo y trozos en el resto
    const shield = zone === "shield", metal = !shield && ((zone === "head" && this.helmeted) || (zone === "body" && this.armored && !this.mech));
    const robot = this.mech && !shield && !metal, hard = shield || metal;
    const back = dir.clone().negate(), floor = this.floorY();
    const n = Math.round((crit ? 10 : 6) * Math.min(1.6, 0.6 + s));
    for (let i = 0; i < n; i++) {
      const col = hard ? (shield ? (Math.random() < 0.5 ? 0xaef4ff : 0x5fd0f0) : (Math.random() < 0.5 ? 0xffd27a : 0xfff4d0))
        : robot ? (Math.random() < 0.6 ? 0x3d321c : 0x6b5424)
        : zone === "head" ? (Math.random() < 0.6 ? new THREE.Color(this.look?.suit ?? 0xd2702e).getHex() : 0xf0e6d8) : (Math.random() < 0.5 ? 0xb8b0a4 : new THREE.Color(this.look?.suit ?? 0xd2702e).getHex());
      const v = back.clone().multiplyScalar(hard ? 2.5 : robot ? 1.4 : 1.4).add(new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * (hard ? 2 : 1.6), (Math.random() - 0.5) * 2));
      gore.bit(point, v, col, { glow: hard, g: !hard, floor, life: hard ? 0.22 : robot ? 0.42 + Math.random() * 0.25 : 0.5 + Math.random() * 0.3, size: hard ? 0.7 : robot ? 1.25 : zone === "head" ? 1.6 : 1.1 });
    }
    // Marca de impacto: pegada a la pieza más cercana (se mueve con ella), máximo 14; se desvanece sola (ver tickMarks)
    if (this.alive) {
      let best: THREE.Mesh | null = null, bd = Infinity;
      for (const h of this.hitboxes) { if (!h.visible) continue; const d = h.getWorldPosition(new THREE.Vector3()).distanceToSquared(point); if (d < bd) { bd = d; best = h; } }
      if (best) {
        const mk = new THREE.Mesh(MARK_GEO, hard ? markMetal : markMat); best.add(mk);
        mk.position.copy(best.worldToLocal(point.clone().addScaledVector(dir, -0.012)));
        mk.lookAt(point.clone().addScaledVector(dir, -1)); // (la cara mira hacia el tirador)
        const ws = new THREE.Vector3(); best.getWorldScale(ws); mk.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z).multiplyScalar(crit ? 1.4 : 1);
        mk.userData.life = MARK_LIFE; mk.userData.s0 = mk.scale.clone();
        this.marks.push(mk); if (this.marks.length > 14) this.marks.shift()!.removeFromParent();
      }
    }
  }

  /** Marcas del cuerpo: a los `MARK_LIFE` s se encogen hasta desaparecer (sin clonar el material compartido). */
  private tickMarks(dt: number) {
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i], t = (m.userData.life as number) - dt;
      if (t <= 0) { m.removeFromParent(); this.marks.splice(i, 1); continue; }
      m.userData.life = t;
      if (t < MARK_FADE) m.scale.copy(m.userData.s0 as THREE.Vector3).multiplyScalar(Math.max(0.01, t / MARK_FADE));
    }
  }
  readonly bar: HTMLDivElement;
  /** Nodos de la etiqueta que el refresco toca cada fotograma, cacheados al nacer la barra (el innerHTML del
   *  constructor es la única reconstrucción de la etiqueta; si se rehace, rehacer también esta caché). */
  private elNm!: HTMLElement; private elLag!: HTMLElement; private elHp!: HTMLElement;
  private clip!: THREE.Plane; private scan!: THREE.Mesh; private top = 2.4;
  /** Reacciones visibles: brasas (fuego), chispas azules (eléctrico) y empuje (explosivo). */
  /** Piezas arrancadas (se restauran al reaparecer). */
  private severed: THREE.Object3D[] = [];
  /** Caras de corte pegadas al cuerpo (se quitan al reaparecer o al deshacerse). */ private munones: THREE.Object3D[] = [];
  private quitaMunones() { for (const m of this.munones) m.removeFromParent(); this.munones.length = 0; }
  /** Cortes de la muerte (LISTA 5): piezas soltadas por el tipo de baja y cortes aplazados (el fuego se deshace). */
  readonly cutLog: string[] = [];
  private pendingCuts: { t: number; zone: Zone }[] = [];
  private trail: { obj: THREE.Object3D; t: number; acc: number } | null = null;
  private charred = false; private emberT = 0;
  /** Muerte eléctrica: cae tieso (sin doblar las piernas ni pasar a ragdoll). */
  private stiffDeath = false;
  private charSaved: { m: THREE.MeshStandardMaterial; color: number; rough: number; emissive: number; ei: number }[] = [];
  /** Vida máxima total (todas las capas). */
  get maxHp() { return this.layers.reduce((a, l) => a + l.max, 0); }
  /** Robot (chatarra y chispas en vez de cubitos de colores). */
  get mech() { return this.kind.shape ? this.kind.shape !== "humanoid" : this.android; }
  /** Androide: cuerpo de soldado por dentro (pose, armas, zonas), pero es una máquina. */
  private get android() { return humanoidFor(this.kind.key) === "androide_ligero"; }
  /** ¿Carbonizado? (muerte por fuego; para pruebas). */
  get burned() { return this.charred; }
  /** Sin ragdoll (se deshizo entero o el corte se llevó el torso): cae con la animación de siempre. */
  noRagdoll = false;
  /** Deshacer los cortes al reaparecer (blancos de práctica). */
  private cutUndo: (() => void)[] = [];
  /** Suelo bajo el muñeco (para los trozos sin física). */
  private floorY() { return this.group.getWorldPosition(new THREE.Vector3()).y - this.flyY; }
  /** Nodo de segmento (GLB) al que pertenece una pieza, o la propia pieza. */
  private segOf(hit: THREE.Object3D) {
    let piece: THREE.Object3D = hit;
    // (la pieza del GLB es el nodo del segmento: el más alto antes del torso —los hombros cuelgan de `mov_torso`—;
    //  los robots, cuyas piezas no son nodos de segmento, se quedan como estaban)
    if (this.model) for (let p = hit.parent; p && p !== this.body; p = p.parent) if (/^mov_(cabeza|brazo|antebrazo|muslo|espinilla)(_|$)/.test(p.name) || p.name === "pelvis") piece = p;
    return piece;
  }
  /**
   * Desmembramiento pixelado: la pieza alcanzada (cabeza o extremidad) se desprende entera y estalla en cubitos de su
   * color. Para impactos de daño muy alto (francotirador, revólver, escopeta…). Con los humanoides de GLB la pieza que
   * se desprende es el nodo del segmento entero (y sus `pieza_*`, como el casco del muñeco).
   */
  private dismemberNear(zone: Zone, at: THREE.Vector3, power: number, quiet = false): THREE.Object3D | null {
    const cands = this.hitboxes.filter((m) => m.userData.zone === zone && m.visible);
    if (!cands.length) return null;
    const wp = new THREE.Vector3();
    const hit = cands.reduce((a, b) => (a.getWorldPosition(wp).distanceTo(at) <= b.getWorldPosition(new THREE.Vector3()).distanceTo(at) ? a : b));
    return this.sever(hit, at, power, quiet);
  }
  dismember(zone: Zone, at: THREE.Vector3, power = 1) {
    if (this.kind.boss) return;
    this.dismemberNear(zone, at, power);
  }
  /** Varias piezas a la vez (explosiones, escopeta a quemarropa): las `n` más cercanas a `at`, distintas. */
  blowApart(at: THREE.Vector3, n: number, power = 1.3, quiet = false) {
    if (this.kind.boss) return 0;
    const rag = this.ragdolled ? this.physRagdoll : null;
    const seen = new Set<THREE.Object3D | string>(), list: { h: THREE.Mesh; d: number }[] = [];
    for (const h of this.hitboxes) {
      if (!h.visible || (h.userData.zone !== "limb" && h.userData.zone !== "head")) continue;
      // (en ragdoll la pieza es la rama física entera —brazo+antebrazo—, sea cual sea la malla que lo representa)
      let s: THREE.Object3D | string;
      if (rag) { const rid = rag.segAt(h); if (!rid) continue; s = rag.limbRoot(rid); } else s = this.segOf(h);
      if (seen.has(s)) continue; seen.add(s);
      list.push({ h, d: h.getWorldPosition(new THREE.Vector3()).distanceTo(at) + Math.random() * 0.4 });
    }
    list.sort((a, b) => a.d - b.d);
    let k = 0;
    for (const { h } of list.slice(0, n)) if (h.visible) { this.sever(h, at, power, quiet); k++; }
    return k;
  }
  private sever(hit: THREE.Mesh, at: THREE.Vector3, power: number, quiet = false): THREE.Object3D | null {
    const zone = hit.userData.zone as Zone, mech = this.mech, floor = this.floorY();
    const rag = this.ragdolled ? this.physRagdoll : null, rid = rag?.segAt(hit) ?? null;
    const piece = rag && rid ? null : this.segOf(hit);
    const color = (hit.userData.debris as number | undefined) ?? ((hit.material as THREE.MeshStandardMaterial).color ?? new THREE.Color(0xd2702e)).getHex(); // (fundidas: color del traje)
    // Muñón: un ancla en el padre de la pieza, donde se unía (gotea mientras el cuerpo cae o vuela con el ragdoll)
    const joint = rag && rid ? rag.anchorPos(rid) : piece!.getWorldPosition(new THREE.Vector3());
    const holder = rag && rid ? (rag.holderPivot(rid) ?? this.body) : (piece === hit ? this.body : (piece!.parent ?? this.body));
    holder.updateWorldMatrix(true, false);
    const anchor = new THREE.Object3D(); holder.add(anchor); anchor.position.copy(holder.worldToLocal(joint.clone()));
    const c = hit.getWorldPosition(new THREE.Vector3());
    // La pieza arrancada sale volando entera (girando) en la dirección del impacto
    const away = c.clone().sub(at).setY(0); if (away.lengthSq() < 1e-4) away.set(Math.random() - 0.5, 0, Math.random() - 0.5); away.normalize();
    let chunk: THREE.Object3D;
    if (rag && rid) {
      // (cadáver en ragdoll: se copian sus mallas visibles en la pose física actual y se desprende el segmento del ragdoll)
      chunk = rag.chunkOf(rag.treeOf(rid));
      for (const r of rag.detach(rid, true)) this.markSevered(r);
    } else if (piece === hit) {
      const one = new THREE.Mesh(hit.geometry, (hit.material as THREE.Material).clone());
      hit.matrixWorld.decompose(one.position, one.quaternion, one.scale); chunk = one; this.group.parent?.add(one);
    } else {
      // (nodo del GLB entero: arranca donde estaba y en su escala. Se clona sin el `userData` de las mallas —apunta al
      //  muñeco y forma un ciclo— y con materiales propios para poder fundirlos)
      const saved: [THREE.Object3D, Record<string, unknown>][] = [];
      piece!.traverse((o) => { saved.push([o, o.userData]); o.userData = {}; });
      chunk = piece!.clone(true);
      for (const [o, ud] of saved) o.userData = ud;
      chunk.traverse((o) => { o.userData = {}; const m = o as THREE.Mesh; if (m.isMesh) m.material = (m.material as THREE.Material).clone(); });
      piece!.parent!.add(chunk);
    }
    if (!(rag && rid)) piece!.traverse((o) => { o.visible = false; this.severed.push(o); });
    // (y lo que lleva encima: casco o visor sobre la cabeza; también en ragdoll)
    if (zone === "head") for (const m of this.body.children as THREE.Mesh[]) if (m.isMesh && m.visible && m !== hit && m.position.y > 2.05) this.markSevered(m);
    const sp = (3 + Math.random() * 2.5) * power;
    const vuela = away.clone().multiplyScalar(sp);
    // Caras del corte: una en el cuerpo y otra en la pieza, mirándose, y el chorro del muñón hacia fuera
    const sc = this.kind.scale ?? 1, eje = c.clone().sub(joint); if (eje.lengthSq() < 1e-4) eje.copy(away); eje.normalize();
    const radio = RADIO_CORTE[/cabeza|head/.test(piece?.name ?? rid ?? "") ? "cabeza" : /antebrazo|fore/.test(piece?.name ?? rid ?? "") ? "antebrazo" : /brazo|arm/.test(piece?.name ?? rid ?? "") ? "brazo" : /muslo|thigh/.test(piece?.name ?? rid ?? "") ? "muslo" : "espinilla"] * sc;
    if (this.model && (rid || piece !== hit)) {
      const m = gore.munon(holder, joint.clone().addScaledVector(eje, 0.01), eje, radio, color, mech); if (m) this.munones.push(m);
      const t = gore.munon(chunk, joint.clone().addScaledVector(eje, 0.03), eje.clone().negate(), radio * 0.95, color, mech, MUNON.clone()); if (t) t.userData.pieza = true;
      anchor.quaternion.copy(holder.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), eje));
    }
    gore.stump(anchor, color, mech ? 1.8 : 3.2, mech, true);
    if (!mech && !quiet) gore.aPared(c, away, 3.5, 0.35, 0x5a0c10);
    gore.chunk(chunk, vuela.add(new THREE.Vector3(0, (3 + Math.random() * 2) * Math.min(1.4, power), 0)),
      new THREE.Vector3((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16), floor, 6, undefined, { color, mech });
    // (corte limpio y legible: pocos fragmentos opacos en vez del estallido de píxeles de los gibs)
    if (quiet) {
      const n = zone === "head" ? 10 : 7, col = mech ? 0x8a8f96 : color;
      for (let i = 0; i < n; i++) {
        const v = away.clone().multiplyScalar(0.7).add(new THREE.Vector3((Math.random() - 0.5) * 0.9, Math.random() * 0.9, (Math.random() - 0.5) * 0.9));
        gore.bit(joint, v, mech || i % 3 === 0 ? col : 0x7a1418, { floor, life: 0.6 + Math.random() * 0.5, size: 0.8, stain: !mech && Math.random() < 0.4, estira: true });
      }
    } else gore.burst(joint.clone().lerp(c, 0.35), color, zone === "head" ? 60 : 44, floor, mech, Math.min(1.5, power), away);
    return chunk;
  }
  /**
   * La cabeza ESTALLA (disparo muy fuerte): se oculta entera (no queda pieza rígida, el ragdoll descarta el segmento),
   * y salen fragmentos + salpicadura + humo con muñón en el cuello. NO la corta limpia (eso es `deathCut("head")`,
   * reservado al filo). En modo «violencia reducida» solo se desvanece, sin restos.
   */
  private headExplode(at: THREE.Vector3, power = 1) {
    const cands = this.hitboxes.filter((m) => m.userData.zone === "head" && m.visible);
    if (!cands.length) return;
    this.group.updateMatrixWorld(true);
    const mech = this.mech, floor = this.floorY(), reduced = settings.goreReduced, sc = this.kind.scale ?? 1;
    const c = new THREE.Vector3(); for (const h of cands) c.add(h.getWorldPosition(new THREE.Vector3())); c.multiplyScalar(1 / cands.length);
    const color = (cands[0].userData.debris as number | undefined) ?? ((cands[0].material as THREE.MeshStandardMaterial)?.color?.getHex() ?? 0xd2702e);
    // Muñón en el cuello, prendido al torso (gotea mientras el cuerpo cae o vuela con el ragdoll).
    const rag = this.ragdolled ? this.physRagdoll : null, rid = rag?.segAt(cands[0]) ?? null;
    const piece = rag && rid ? null : this.segOf(cands[0]);
    const holder = rag && rid ? (rag.holderPivot(rid) ?? this.body) : (piece === cands[0] ? this.body : (piece!.parent ?? this.body));
    holder.updateWorldMatrix(true, false);
    const anchor = new THREE.Object3D(); holder.add(anchor); anchor.position.copy(holder.worldToLocal(c.clone().setY(c.y - 0.16 * sc)));
    // Ocultar la cabeza entera y lo que lleva encima (casco/visor): no vuelve a aparecer hasta reaparecer el muñeco.
    if (rag && rid) for (const r of rag.detach(rid, true)) this.markSevered(r);
    else for (const h of cands) this.markSevered(this.segOf(h));
    for (const m of this.body.children as THREE.Mesh[]) if (m.isMesh && m.visible && m.position.y > 2.05) this.markSevered(m);
    this.cutLog.push("head");
    if (reduced) { gore.smoke(c, 5, floor); return; } // violencia reducida: la cabeza se desvanece, sin restos
        // Uno o dos fragmentos grandes salen despedidos (casquete de cráneo o placa de armadura), nunca la cabeza entera.
    const away = c.clone().sub(at).setY(0); if (away.lengthSq() < 1e-4) away.set(Math.random() - 0.5, 0, Math.random() - 0.5); away.normalize();
    gore.headBurst(c, color, floor, mech, deathBitCount("headExplode", DEATH_BIT_BUDGET.headExplode, false), away);
    { const cuello = c.clone().setY(c.y - 0.13 * sc), arriba = new THREE.Vector3(0, 1, 0).addScaledVector(away, 0.25).normalize(); if (this.model) { const m = gore.munon(holder, cuello, arriba, RADIO_CORTE.cabeza * sc, color, mech); if (m) this.munones.push(m); }
      anchor.quaternion.copy(holder.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), arriba)); gore.stump(anchor, color, mech ? 1.6 : 3, mech, true); }
    const frags = deathChunkCount("headExplode", 1, false) + (power >= 1.3 ? 1 : 0);
    for (let i = 0; i < Math.min(2, frags); i++) {
      const s = (0.17 + Math.random() * 0.08) * sc;
      const frag = new THREE.Mesh(trozoGeo(mech, mech ? 0x8a8f96 : color, i), MUNON.clone()); frag.scale.setScalar(s);
      this.group.parent?.add(frag); frag.position.copy(c).add(new THREE.Vector3((Math.random() - 0.5) * 0.1, 0, (Math.random() - 0.5) * 0.1));
      gore.chunk(frag, away.clone().multiplyScalar(4 + Math.random() * 3).add(new THREE.Vector3(0, 3 + Math.random() * 2.5 * Math.min(1.4, power), 0)),
        new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14), floor, 4, undefined, { color, mech });
    }
  }
  /**
   * Cortes de la muerte (LISTA 5): lo que se desprende según la zona y el tipo de daño. Se llama una vez, justo
   * cuando el enemigo acaba de morir. Contundente y legible, sin salpicaduras de pantalla: la cabeza se va y rueda,
   * la explosión parte por las junturas ya marcadas del modelo, el fuego carboniza y deshace, y la chispa deja el
   * cuerpo tieso. `cutLog` apunta las piezas soltadas (pruebas e informe).
   */
  deathCut(cause: DeathCut, at: THREE.Vector3, power = 1) {
    // (también vale sobre un cadáver ya en ragdoll: una explosión posterior lo parte; las piezas que quedan se agotan solas)
    if (this.kind.boss || this.gone) return;
    if (cause === "headExplode") this.headExplode(at, power);
    else if (cause === "head") {
      const chunk = this.dismemberNear("head", at, Math.max(0.8, Math.min(1.4, power)), true);
      if (chunk) { this.cutLog.push("head"); this.trail = { obj: chunk, t: 0.55, acc: 0 }; }
    } else if (cause === "explosion") {
      // 2–3 pedazos por las junturas (cabeza y extremidades); el torso se queda y cae con el ragdoll
      const n = power >= 1.6 ? 3 : 2, k = this.blowApart(at, n, 1.15 + 0.15 * (power - 1), true);
      for (let i = 0; i < k; i++) this.cutLog.push("piece");
    } else if (cause === "fire") {
      // Carbonizado: material oscuro con brasas tenues; luego se deshace por brazos, piernas y cabeza
      this.char();
      this.noRagdoll = true;
      this.pendingCuts = [{ t: 0.4, zone: "limb" }, { t: 0.8, zone: "limb" }, { t: 1.2, zone: "limb" }, { t: 1.6, zone: "head" }];
    } else if (cause === "shock") {
      // Chispas y caída tiesa: sin ragdoll (cae rígido, como un tablón) y un chispazo breve en el pecho
      this.noRagdoll = true; this.stiffDeath = true;
      const floor = this.floorY(), c = this.center;
      for (let i = 0; i < 34; i++) {
        const v = new THREE.Vector3((Math.random() - 0.5) * 3.2, (Math.random() - 0.1) * 2.6, (Math.random() - 0.5) * 3.2);
        gore.bit(c, v, Math.random() < 0.5 ? 0x9fe0ff : 0xd8f8ff, { glow: true, g: false, floor, life: 0.24 + Math.random() * 0.32, size: 1.7 });
      }
      // (y unas chispas opacas que caen: se leen incluso sobre el suelo claro de la sala)
      for (let i = 0; i < 12; i++) {
        const v = new THREE.Vector3((Math.random() - 0.5) * 2.6, Math.random() * 2.2, (Math.random() - 0.5) * 2.6);
        gore.bit(c, v, 0xbfe8ff, { g: true, floor, life: 0.3 + Math.random() * 0.3, size: 1.4 });
      }
    }
  }
  /** Oscurece el cuerpo como carbón y deja un rescoldo tenue (muerte por fuego). */
  private char() {
    if (this.charred) return;
    this.charred = true;
    const seen = new Set<THREE.Material>();
    for (const root of this.visRoots()) root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh || m.userData?.sliceCap) return;
      for (const x of ([] as THREE.Material[]).concat(m.material)) {
        const mm = x as THREE.MeshStandardMaterial;
        if (!mm || seen.has(mm) || !("color" in mm)) continue;
        seen.add(mm);
        this.charSaved.push({ m: mm, color: mm.color.getHex(), rough: mm.roughness, emissive: mm.emissive ? mm.emissive.getHex() : 0, ei: mm.emissiveIntensity });
        mm.color.setScalar(0.055);
        mm.roughness = 1;
        if (mm.emissive) { mm.emissive.setHex(0x2a0d04); mm.emissiveIntensity = 0.5; }
        if (mm instanceof VertexPbrMaterial) mm.emK.value = 0; // (visor fundido: sin brillo al carbonizarse)
      }
    });
  }
  /** Deshace el carbonizado (blancos de práctica que reaparecen). */
  private unchar() {
    for (const s of this.charSaved) {
      s.m.color.setHex(s.color); s.m.roughness = s.rough; if (s.m instanceof VertexPbrMaterial) s.m.emK.value = 1;
      if (s.m.emissive) { s.m.emissive.setHex(s.emissive); s.m.emissiveIntensity = s.ei; }
    }
    this.charSaved = []; this.charred = false; this.emberT = 0;
  }
  /** Avanza los cortes aplazados y el rastro de la cabeza (los llama `update` cada fotograma). */
  cutTick(dt: number) {
    for (let i = this.pendingCuts.length - 1; i >= 0; i--) {
      const p = this.pendingCuts[i]; p.t -= dt;
      if (p.t > 0) continue;
      if (this.pendingCuts.length === 0) break;
      this.pendingCuts.splice(i, 1);
      // (en ragdoll el cuerpo está tumbado: se apunta a su torso, no al origen del grupo)
      const t = this.ragdolled ? this.physRagdoll?.torso() : null, at = t ? new THREE.Vector3(t.x, t.y, t.z) : this.center;
      if (this.dismemberNear(p.zone, at, 0.75, true)) this.cutLog.push(p.zone);
    }
    if (this.trail) {
      const tr = this.trail; tr.t -= dt; tr.acc += dt;
      if (tr.t > 0) {
        // (trote discreto: un fragmento opaco cada ~0,08 s en la posición de la pieza que rueda)
        while (tr.acc >= 0.08) {
          tr.acc -= 0.08;
          const p = tr.obj.getWorldPosition(new THREE.Vector3());
          gore.bit(p, new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.4, (Math.random() - 0.5) * 0.5), 0x3a2a24, { g: true, floor: this.floorY(), life: 1.2, size: 0.8 });
        }
      } else this.trail = null;
    }
    if (this.charred && !this.gone && !this.alive) {
      this.emberT += dt;
      if (this.emberT >= 0.16) {
        this.emberT = 0;
        const p = this.group.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.3 + Math.random() * 1.2, (Math.random() - 0.5) * 0.4));
        gore.bit(p, new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.35 + Math.random() * 0.25, (Math.random() - 0.5) * 0.2), Math.random() < 0.5 ? 0xff6a2a : 0xd2401a, { glow: true, g: false, life: 0.45, size: 0.7, floor: this.floorY() });
      }
    }
  }
  /**
   * Se deshace entero en píxeles (explosión a bocajarro, súper): todas sus piezas visibles estallan a la vez, sin
   * ragdoll. Reparte los cubitos por el volumen de cada pieza.
   */
  derezz(at: THREE.Vector3, power = 1.5) {
    if (this.kind.boss) return;
    const mech = this.mech, floor = this.floorY(), box = new THREE.Box3();
    const meshes: THREE.Mesh[] = [], roots = this.visRoots();
    for (const r of roots) r.updateMatrixWorld(true);
    for (const r of roots) r.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.visible && m.userData?.sliceCap !== true && (m.material as THREE.Material).clippingPlanes?.includes(this.clip)) meshes.push(m); });
    for (const m of meshes) {
      box.setFromObject(m, false);
      const color = (m.userData.debris as number | undefined) ?? ((m.material as THREE.MeshStandardMaterial).color ?? new THREE.Color(0xd2702e)).getHex();

      const n = Math.max(4, Math.min(40, Math.round(box.getSize(new THREE.Vector3()).length() * 30)));
      const out = box.getCenter(new THREE.Vector3()).sub(at).setY(0.3).normalize().multiplyScalar(2.5 * power);
      for (let i = 0; i < n; i++) {
        const p = new THREE.Vector3(box.min.x + Math.random() * (box.max.x - box.min.x), box.min.y + Math.random() * (box.max.y - box.min.y), box.min.z + Math.random() * (box.max.z - box.min.z));
        const big = Math.random() < 0.3;
        gore.bit(p, out.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3.5, (Math.random() - 0.5) * 4)), mech ? [0x5a5f66, 0x8a8f96, color][i % 3] : Math.random() < 0.8 ? color : 0x9fe8ee,
          { floor, life: 1.6 + Math.random() * 1.6, size: big ? 2.8 : 1.5, spin: big ? 9 : 0, stain: !mech && Math.random() < 0.35, shape: mech && big ? [3, 0.5, 2] : undefined });
      }
      m.visible = false; this.severed.push(m);
    }
    const rag = this.ragdolled ? this.physRagdoll : null;
    if (rag) for (const id of rag.ids()) for (const r of rag.detach(id, false)) this.markSevered(r);
    gore.burst(at, mech ? 0x8a8f96 : 0x9fe8ee, 30, floor, mech, power);
    this.noRagdoll = true; this.quitaMunones();
  }
  /**
   * Corte limpio por un plano (cuerpo a cuerpo, discos, láser…): mata y parte el cuerpo en dos. La mitad del lado de
   * `normal` sale despedida con `push` (m/s) y la otra se queda y cae (con ragdoll si conserva el torso). Sin geometría
   * nueva: cada mitad usa sus propias copias de material con un plano de recorte que la sigue, y la cara del corte es
   * el interior de la malla dibujado en luz cian (caras traseras), así parece maciza. Devuelve si cortó algo.
   */
  slice(origin: THREE.Vector3, normal: THREE.Vector3, push: THREE.Vector3) {
    if (this.kind.boss || this.gone) return false;
    const rag = this.ragdolled ? this.physRagdoll : null;
    const n = normal.clone().normalize();
    const keepLow = new THREE.Plane().setFromNormalAndCoplanarPoint(n.clone().negate(), origin);
    const keepUp = new THREE.Plane().setFromNormalAndCoplanarPoint(n, origin);
    const roots = rag ? rag.pivots() : [this.body];
    for (const r of roots) r.updateMatrixWorld(true);
    const ups: THREE.Mesh[] = [], cuts: THREE.Mesh[] = [];
    for (const root of roots) root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible || m.userData?.sliceCap || !(m.material as THREE.Material).clippingPlanes?.includes(this.clip)) return;
      for (let p: THREE.Object3D | null = m; p && p !== root; p = p.parent) if (!p.visible) return;
      const s = sideOf(m, keepUp); if (s === 1) ups.push(m); else if (s === 0) cuts.push(m);
    });
    if (!ups.length && !cuts.length) return false;
    if (this.alive) this.damage(1e9, null, false, origin);
    if (!this.alive && this.deadT === 0) { this.deathTilt = 0.01; }
    const mech = this.mech, floor = this.floorY();
    const CAP = mech ? 0xffc070 : 0xbff8ff;
    // Mitad que sale despedida: copias de las mallas en su pose actual dentro de un grupo
    const half = new THREE.Group(); this.group.parent?.add(half);
    const capFor = (m: THREE.Mesh, planes: THREE.Plane[]) => {
      const cap = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: CAP, side: THREE.BackSide, clippingPlanes: planes }));
      cap.renderOrder = m.renderOrder; cap.userData = { sliceCap: true }; return cap;
    };
    const upPlane = keepUp.clone(), never = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
    const pts: THREE.Vector3[] = [];
    for (const m of [...ups, ...cuts]) {
      const cut = cuts.includes(m);
      const mat = ([] as THREE.Material[]).concat(m.material).map((x) => { const c = x.clone(); c.clippingPlanes = [cut ? upPlane : never]; return c; });
      const copy = new THREE.Mesh(m.geometry, mat.length === 1 ? mat[0] : mat);
      m.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale); half.add(copy);
      if (cut) { const cap = capFor(m, [upPlane]); gore.enfria(cap.material as THREE.MeshBasicMaterial, mech); copy.add(cap); }
      const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox!;
      for (let i = 0; i < 8; i++) {
        const p = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld);
        const d = keepUp.distanceToPoint(p); if (d < 0) p.addScaledVector(n, -d); pts.push(p);
      }
    }
    for (const m of ups) { m.visible = false; this.severed.push(m); }
    // Mitad que se queda: recortada por el otro lado, con su plano pegado a cada malla (el ragdoll las mueve por separado)
    for (const m of cuts) {
      const orig = m.material, planeW = keepLow.clone();
      m.material = ([] as THREE.Material[]).concat(orig).map((x) => { const c = x.clone(); c.clippingPlanes = [this.clip, planeW]; return c; }) as unknown as THREE.Material;
      if ((m.material as unknown as THREE.Material[]).length === 1) m.material = (m.material as unknown as THREE.Material[])[0];
      const cap = capFor(m, [this.clip, planeW]); gore.enfria(cap.material as THREE.MeshBasicMaterial, mech); m.add(cap);
      const cortes = [m.material, cap.material].flat(); for (const x of cortes) this.own.add(x);
      gore.follow(m, planeW);
      this.cutUndo.push(() => { m.material = orig; cap.removeFromParent(); for (const x of cortes) { x.dispose(); this.own.delete(x); } });
    }
    // ¿Se ha llevado el torso? (lo que queda son piernas sueltas: sin ragdoll, cae con la animación)
    if (rag) {
      // (en ragdoll: los segmentos cuya mitad visible se fue quedan sin mallas propias; se desprenden para no dejar cuerpos fantasma)
      for (const id of rag.ids()) if (!rag.hasVisibleOwn(id)) for (const r of rag.detach(id, false)) this.markSevered(r);
    } else if (this.model?.humanoid) {
      let torsoLeft = false;
      this.body.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh || !m.visible || !(m.material as THREE.Material).clippingPlanes) return;
        for (let p: THREE.Object3D | null = m.parent; p && p !== this.body; p = p.parent) if (/^mov_(cabeza|brazo|antebrazo|muslo|espinilla)(_|$)/.test(p.name)) return;
        torsoLeft = true;
      });
      if (!torsoLeft) this.noRagdoll = true;
    }
    this.group.updateMatrixWorld(true);
    gore.follow(half, upPlane);
    const box = new THREE.Box3().setFromPoints(pts);
    gore.chunk(half, push.clone().addScaledVector(n, 1.2), new THREE.Vector3().crossVectors(n, push).setLength(3 + Math.random() * 3), floor, 7, box, { color: mech ? 0x8a8f96 : 0x7a1418, mech });
    // Chispazo a lo largo del corte: píxeles de luz que saltan de la línea, y trozos del color de cada pieza
    const center = box.getCenter(new THREE.Vector3()); keepUp.projectPoint(center, center);
    const t1 = new THREE.Vector3().crossVectors(n, Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
    const t2 = new THREE.Vector3().crossVectors(n, t1);
    const span = Math.max(0.25, box.getSize(new THREE.Vector3()).length() * 0.35);
    for (let i = 0; i < 46; i++) {
      const p = center.clone().addScaledVector(t1, (Math.random() - 0.5) * 2 * span).addScaledVector(t2, (Math.random() - 0.5) * 0.5 * span);
      gore.bit(p, t1.clone().multiplyScalar((Math.random() - 0.5) * 3).addScaledVector(n, (Math.random() - 0.3) * 2.5).add(new THREE.Vector3(0, Math.random() * 1.5, 0)), i % 3 ? CAP : 0xffffff, { glow: true, g: mech, floor, life: 0.25 + Math.random() * 0.35, size: 1, estira: true });
    }
    const col = cuts[0] ? ((cuts[0].userData.debris as number | undefined) ?? ((cuts[0].material as THREE.MeshStandardMaterial).color?.getHex() ?? 0xd2702e)) : 0xd2702e;
    gore.burst(center, col, 36, floor, mech, 0.8, push);
    return true;
  }
  private emitT = 0; private pushV = new THREE.Vector3(); private pushOff = new THREE.Vector3();
  /** Empuje corto (onda de choque). */
  /** Congela al enemigo `sec` segundos; mientras, recibe `vuln` veces el daño. */
  freeze(sec: number, vuln = 1) { this.holdT = Math.max(this.holdT, sec); this.vulnT = Math.max(this.vulnT, sec); this.vuln = Math.max(vuln, 1); }
  /** Lo levanta en el aire `sec` segundos a `h` m (luego cae de golpe). */
  lift(sec: number, h: number) { this.liftT = Math.max(this.liftT, sec); this.liftH = h * (0.85 + Math.random() * 0.3); }
  /** Arrastra al enemigo por el suelo hacia un punto (vórtice), sin pasarse. */
  drag(to: THREE.Vector3, dist: number) { if (this.kind.fixed) return; const v = to.clone().setY(0).sub(this.group.position.clone().setY(0)); const l = v.length(); if (l > 0.6) this.group.position.addScaledVector(v.normalize(), Math.min(dist, l - 0.6)); }
  /** Lo tumba de un golpe (patada voladora), sin contar el daño acumulado. Devuelve si ha caído. */
  derriba(dir: THREE.Vector3, dist: number): boolean {
    if (!this.alive || this.kind.fixed) return false; this.knock.addScaledVector(dir, dist * 9 / Math.max(1, (this.kind.scale ?? 1) ** 2) * (this.kind.boss ? 0.15 : 1)); // (se frena con e⁻⁹ᵗ: recorre `dist` metros)
    if (this.kind.boss || this.fallT >= 0 || !/^(large|sturdy|guardian|cyber)/.test(this.kind.key) || !this.model?.humanoid) return false; this.fallT = 0; this.fallCd = KNOCKDOWN.cd; this.recentDmg = 0; this.windT = 0; this.attackT = 0; return true; }
  push(dir: THREE.Vector3, amount: number) {
    // Si el mismo golpe lo acaba de matar, sale volando: lo recoge el ragdoll (m/s; los grandes pesan más)
    if (!this.alive || this.kind.fixed) {
      if (this.deadT === 0) { const v = Math.min(9, amount * 4.5) / Math.max(1, this.kind.scale ?? 1) * (this.kind.boss ? 0.5 : 1); this.launch = dir.clone().multiplyScalar(v).setY(v * 0.6); }
      return;
    }
    this.pushV.addScaledVector(dir, amount * 6);
  }
  /** Velocidad con la que sale despedido el cuerpo (explosiones, súper y golpes que matan); null si muere de un disparo. */
  launch: THREE.Vector3 | null = null;
  private path: { a: THREE.Vector3; b: THREE.Vector3; speed: number; t: number } | null = null;
  private onDamage: (d: Dummy, amount: number, color: string, crit: boolean, at: THREE.Vector3) => void;

  /** Aspecto: sin peana (camina con piernas completas) y variante de color y accesorios (enemigos de las oleadas). */
  private look: DummyLook | null = null;
  /** Tarea 1: el cuerpo ha pasado a ragdoll (física): no se anima la caída ni se tocan sus piezas desde aquí. */
  ragdolled = false;
  /** Ragdoll físico activo de este cadáver (lo fija `PhysicsLayer`; null si no hay o ya se deshizo). */
  physRagdoll: Ragdoll | null = null;
  /** Raíces visibles del cuerpo: los pivotes del ragdoll si está activo, o el grupo del cuerpo. */
  private visRoots(): THREE.Object3D[] {
    const rag = this.ragdolled ? this.physRagdoll : null;
    return rag ? rag.pivots() : [this.body];
  }
  /** Punto de mira para golpes sobre cadáveres: el torso físico si está en ragdoll; si no, el centro de pie. */
  get aimCenter(): THREE.Vector3 {
    const t = !this.alive && this.ragdolled ? this.physRagdoll?.torso() : null;
    return t ? new THREE.Vector3(t.x, t.y, t.z) : this.center;
  }
  /** Oculta un nodo y todo lo que cuelga y lo apunta para restaurarlo al reaparecer (sin duplicados). */
  private markSevered(o: THREE.Object3D) {
    o.traverse((x) => { x.visible = false; if (!this.severed.includes(x)) this.severed.push(x); });
  }
  /** Partes visuales para el ragdoll (todos los humanoides: con piernas articuladas o las piezas fijas de peana). */
  ragdollParts() {
    if (this.kind.shape || this.noRagdoll) return null;
    const sev = new Set(this.severed);
    const push = () => new THREE.Vector3(this.deathDir.x, 0, this.deathDir.y).applyQuaternion(this.group.quaternion).multiplyScalar(this.deathV.length());
    // (encargo 72: humanide de GLB — cada segmento del ragdoll es su nodo `mov_*`; codos y rodillas doblan en el
    //  eje Z del modelo, hacia su frente, de ahí el `hingeAxis`)
    if (this.model?.humanoid) {
      const rig = this.model.rig;
      const arms = (["izq", "der"] as const)
        .map((s) => [rig.get(`mov_brazo_${s}`), rig.get(`mov_antebrazo_${s}`)] as [THREE.Object3D | undefined, THREE.Object3D | undefined])
        .filter((p): p is [THREE.Object3D, THREE.Object3D] => !!p[0] && !!p[1]);
      const legs = (["izq", "der"] as const)
        .map((s) => [rig.get(`mov_muslo_${s}`), rig.get(`mov_espinilla_${s}`)] as [THREE.Object3D | undefined, THREE.Object3D | undefined])
        .filter((p) => !!p[0])
        .map((p) => (p[1] ? [p[0]!, p[1]] as [THREE.Object3D, THREE.Object3D] : [p[0]!] as [THREE.Object3D]));
      const head = [rig.get("mov_cabeza")].filter((o): o is THREE.Object3D => !!o);
      if (!arms.length || !legs.length) return null;
      return {
        body: this.body, head, arms, legs,
        isSevered: (o: THREE.Object3D) => sev.has(o) || !o.visible,
        hingeAxis: new THREE.Vector3(0, 0, -1),
        push: push(), gun: this.gunWrist?.children.length ? this.gunWrist : null, hit: this.deathHit ?? this.idleHit,
      };
    }
    // Brazos: los grupos de hombro guardados al construir; si no, los dos únicos grupos hijos del cuerpo
    const armGroups = this.armsH.length ? this.armsH : (this.body.children.filter((c) => (c as THREE.Group).isGroup === true) as THREE.Object3D[]);
    if (armGroups.length < 2) return null;
    const head = (this.body.children as THREE.Object3D[]).filter((m) => (m as THREE.Mesh).isMesh && m.position.y > 2.05);
    const elbow = (sh: THREE.Object3D) => sh.children.find((c) => !(c as THREE.Mesh).isMesh) ?? sh;
    // Piernas: cadera con rodilla (los con look) o las dos piezas fijas del muñeco de peana (una por pierna)
    const legs: HumanoidParts["legs"] = this.legs.length
      ? this.legs.map((h, i) => [h, this.knees[i]] as [THREE.Object3D, THREE.Object3D])
      : (this.body.children.filter((m) => (m as THREE.Mesh).isMesh && (m as THREE.Mesh).userData?.zone === "limb") as THREE.Object3D[]).map((m) => [m] as [THREE.Object3D]);
    if (!legs.length) return null;
    return {
      body: this.body, head,
      arms: armGroups.slice(0, 2).map((sh) => [sh, elbow(sh)] as [THREE.Object3D, THREE.Object3D]),
      legs,
      isSevered: (o: THREE.Object3D) => sev.has(o) || !o.visible,
      /** Empuje de la muerte en el mundo (dirección del disparo y fuerza), para el impulso inicial. */
      push: push(),
    };
  }
  /** Aspecto por sitio y rango (`enemyvariant.ts`); los de la galería (sin `look`), jefes e intocables no llevan. */
  readonly variant: Variant | null;
  /** Diseño con el que ha nacido (`enemydesign.ts`): 0 = el de siempre. Solo en los de verdad (con `look`), nunca en jefes ni intocables. */
  readonly diseno: Diseno = 0;
  private legs: THREE.Object3D[] = []; private knees: THREE.Object3D[] = []; private bobY = 0; private walkT = Math.random() * 6;
  constructor(readonly kind: Kind, readonly id: string, pos: THREE.Vector3, overlay: HTMLElement, onDamage: (d: Dummy, amount: number, color: string, crit: boolean, at: THREE.Vector3) => void, look?: DummyLook) {
    this.look = look ? (kind.paint ? { ...look, ...kind.paint, extras: kind.key === "commander" ? ["helmet", "vest", "pads"] : kind.key === "medic" ? ["pack"] : look.extras } : look) : null;
    this.onDamage = onDamage; this.variant = look && !AS_IS.test(kind.key) ? makeVariant(kind.key, Math.random, kind.grado) : null;
    if (look && !kind.boss && !AS_IS.test(kind.key) && kind.key !== "clone") this.diseno = eligeDiseno();
    const hp = kind.boss ? kind.health : Math.round(kind.health * ENEMY_HEALTH_SCALE);
    this.layers = [{ id: "health", value: hp, max: hp }];
    this.group.position.copy(pos); this.home.copy(pos);
    if (kind.key === "sentinel") SENTINELS.add(this);
    this.flyY = kind.fly ?? 0;
    this.body.scale.setScalar(kind.scale ?? 1);
    this.group.add(this.body);
    if (kind.shape && kind.shape !== "humanoid") this.buildRobot(kind.shape); else this.build(kind);
    if (this.flyY) this.group.position.y = this.flyNow = this.flyGoal = this.flyY;
    // Cada muñeco usa sus propias copias de material con un plano de recorte: así se materializa y se desintegra
    // de arriba abajo con una línea de escaneo, sin afectar a los demás.
    this.top = (kind.top ?? 2.4) * (kind.scale ?? 1);
    this.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), this.top);
    const cache = new Map<THREE.Material, THREE.Material>();
    this.body.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const src = m.material as THREE.Material;
      if (!cache.has(src)) {
        const c = src.clone() as THREE.MeshStandardMaterial; c.clippingPlanes = [this.clip]; cache.set(src, c); gore.warm(c);
        // Colores de la variante (traje, piezas oscuras y chaleco)
        if (this.look) { if (src === skin) c.color.set(this.look.suit); else if (src === skinDark) c.color.set(this.look.dark); else if (src === vest) c.color.set(this.look.vest); }
        // Humanoides de GLB (encargo 72): paleta de las ranuras `mat_*` por tipo
        if (/^mat_/.test(src.name) || OJO[kind.key] !== undefined) this.tintMaterial(c);
      }
      m.material = cache.get(src)!;
    });
    this.fuseSegments(); const solo = this.detailSolo(); if (this.model) this.decals();
    for (const m of cache.values()) if ((m as THREE.MeshStandardMaterial).emissive) this.mats.push(m as THREE.MeshStandardMaterial);
    if (solo) this.mats.push(solo);
    if (this.blink) this.blink = (cache.get(this.blink) as THREE.MeshStandardMaterial) ?? this.blink;
    this.glowSkip = new Set(this.mats.filter((m) => m.emissiveIntensity > 1)); this.baseEm = this.mats.map((m) => m.emissive.clone());
    if (!this.model) this.body.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.userData.zone === "head") this.heads.push({ m, z: m.position.z }); });
    // (modelo procedural de respaldo: cuando llegue el GLB, se cambia por él)
    if (this.model && !this.model.fromGlb && isModelShape(kind.shape)) void loadEnemyModel(kind.shape).then((m) => { if (m && !this.gone) this.useModel(m, true); });
    else if (!this.model && isRobotShape(kind.shape)) void loadEnemyModel(kind.shape).then((m) => { if (m && !this.gone && this.alive) this.useModel(m, true); });
    // (humanoides: el muñeco de primitivas hace de reserva hasta que llega el GLB de su tipo)
    if (!this.model) { const hs = humanoidFor(kind.key); if (hs) void loadHumanoidModel(hs).then((m) => { if (m && !this.gone && !this.ragdolled) this.useModel(m, true); }); }
    this.scan = new THREE.Mesh(new THREE.RingGeometry(0.36 * (kind.scale ?? 1), 0.42 * (kind.scale ?? 1), 32), new THREE.MeshBasicMaterial({ color: 0x9fe8ee, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    this.scan.rotation.x = -Math.PI / 2; this.group.add(this.scan);
    this.adopt();
    this.bar = document.createElement("div");
    this.bar.className = "hpbar" + (kind.boss ? " boss" : "");
    this.bar.innerHTML = `<div class="hpname"><b>${kind.level}</b> <span class="nm">${kindName(kind.key, kind.grado)}</span></div><div class="hptrack"><i class="lag"></i><i class="hp"></i></div>`;
    // (bloque D: cacheados aquí, donde nace la barra; relabel solo cambia texto, así que no caducan)
    this.elNm = this.bar.querySelector<HTMLElement>(".nm")!;
    this.elLag = this.bar.querySelector<HTMLElement>(".lag")!;
    this.elHp = this.bar.querySelector<HTMLElement>(".hp")!;
    (kind.boss ? document.getElementById("bossbar")! : overlay).appendChild(this.bar);
  }

  // ---------- Memoria: lo que es solo de este enemigo y se libera con él ----------
  /** Geometrías fundidas o hechas a medida y copias de material (con su plano de recorte) de este enemigo. */
  private own = new Set<THREE.BufferGeometry | THREE.Material>();
  /** Apunta lo propio que cuelga del cuerpo. Lo de caché (GLB, prendas, armas generadas) no es suyo y no se toca. */
  private adopt() {
    for (const root of [this.body, ...(this.physRagdoll?.pivots() ?? [])]) root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      if (!m.userData.shared && !isShared(m.geometry)) this.own.add(m.geometry);
      for (const x of ([] as THREE.Material[]).concat(m.material)) if (x.clippingPlanes?.includes(this.clip)) this.own.add(x);
    });
  }
  /** Libera lo propio (al retirarlo, o al cambiar el muñeco de reserva por su GLB). */
  private freeOwn() { for (const r of this.own) r.dispose(); this.own.clear(); }
  /** Se retira del juego: sin esto cada enemigo dejaba en la gráfica sus ~15 mallas fundidas para siempre. */
  dispose() {
    SENTINELS.delete(this);
    this.quitaBloque(); this.estela?.dispose(); this.estela = null; this.estela2?.dispose(); this.estela2 = null;
    this.gone = true; // (la física retira su ragdoll y un GLB o un arma que lleguen tarde no se montan)
    for (const p of this.physRagdoll?.pivots() ?? []) p.visible = false; // (un fotograma más dibujado lo volvería a subir)
    this.adopt(); // (por si le cambiaron algo después de montarlo: el traje de color de las oleadas es una copia de su malla)
    this.freeOwn(); this.scan.geometry.dispose(); (this.scan.material as THREE.Material).dispose();
  }

  /** Segundos que quedan de "combate" (el jefe solo enseña su barra mientras se le está atacando). */
  engagedT = 0;
  /** Estado escrito bajo la barra (se ve con el modo para daltónicos). */ private shownSt = "";
  /** Última clase aplicada a la barra, por grupo (mismo patrón que shownSt): si no cambia, no se toca el DOM. */
  private barCls: Record<"status-fire" | "status-bleed" | "status-shock" | "status-frozen" | "status-stasis" | "ally" | "far", boolean> = { "status-fire": false, "status-bleed": false, "status-shock": false, "status-frozen": false, "status-stasis": false, ally: false, far: false };
  private barLos = false; private barLosT = 0;
  /** Jefe de oleada: su barra se ve siempre mientras vive (estilo jefe de shooter de botín). */ alwaysBar = false;
  /** De nuestro lado (dron de escolta y convoy): el mapa y su barra no lo pintan como enemigo. */ ally = false;
  get health() { return this.layers[this.layers.length - 1].value; }
  /** Para el sonido (foesound.ts): reloj del paso y si prepara o da un golpe ahora mismo. */
  get stepClock() { return this.walkT; }
  /** Empieza un golpe con su aviso sin tener al objetivo a tiro (rompemuros contra una cobertura). */
  amaga(dur: number, dano: number): boolean { if (!this.alive || this.windT > 0 || this.knockedDown || this.stunT > 0 || !this.chase) return false; this.windT = this.windDur = dur; this.windDmg = dano; this.golpeN++; this.chase.cd = Math.max(this.chase.cd, dur + 0.6); this.onWind?.(dur, true); return true; }
  /** En plena agachada o salto (sabuesos). */ get enSalto() { return this.leapClock >= 0; }
  get amagando() { return this.windT > 0; }
  /** Sin saltos durante un rato (araña y sabueso). */ sinSalto(t: number) { this.pounceCd = Math.max(this.pounceCd, t); }
  aturde(t: number) { this.stunT = Math.max(this.stunT, t); }
  get attacking() { return this.alive && (this.windT > 0 || this.attackT > 0 || this.charge > 0 || this.salvoK > 0 || this.leapClock >= 0); }
  /** Delante del nombre: afijos, llave… (Descenso). */ prefijo = ""; /** Nombre propio en lugar del de su tipo (el Purgador). */ apodo: (() => string) | null = null;
  relabel() { this.elNm.textContent = this.prefijo + (this.apodo?.() ?? kindName(this.kind.key, this.kind.grado)); }
  /** Deja la ronda (ya sabe que hay alguien). */ dejaRonda() { this.path = null; }
  setPath(a: THREE.Vector3, b: THREE.Vector3, speed: number) { this.path = { a, b, speed, t: Math.random() }; }
  /** Armadura 22b: segundos que hay que ver al jugador antes de disparar (Paso fantasma; 0 = al momento) y barras de
   *  vida de todos los enemigos cercanos a la vista (Ojo del Pozo). Los fija main.ts cada fotograma. */
  static spotDelay = 0; static showAllBars = false;
  private spotT = 0;
  /** Enemigo de oleada: no reaparece; avanza hacia el jugador y le golpea al llegar. */
  respawn = true;
  /** Ha terminado de desintegrarse (se puede quitar de la escena). */
  gone = false;
  chase: { target: () => THREE.Vector3; /** Altura sobre los pies solo si el blanco es una torreta; sin ella se conservan las alturas anteriores. */ aimY?: () => number | undefined; speed: number; range: number; interval: number; damage: number; onAttack: (dmg: number) => void; cd: number; /** Mete un destino dentro de su sala. */ clamp?: (p: THREE.Vector3) => void } | null = null;
  /** Dispara a distancia: solo ataca si ve a su objetivo (lo pone `Waves`; con la lista de cajas vacía no cambia nada). */
  needsLos = false;
  // Escuadra (02/12, squad.ts): número estable, destino que le da la escuadra (flanco o cobertura), si ya está en su
  // cobertura y si ve al jugador (línea de visión medida cada ~0,3 s, solo humanoides)
  readonly num = ++dummyNum;
  squadGoal: THREE.Vector3 | null = null;
  squadHold = false;
  /** Corre (granada a los pies o malherido): más deprisa y sin pararse a disparar. */ squadRun = false;
  /** Fuego de supresión: dispara a este punto aunque no vea al jugador. */ suppressAt: THREE.Vector3 | null = null;
  seesPlayer = false;
  private losT = Math.random() * 0.3;
  /** Tirador de a pie (tiroteo.ts): se planta a disparar y se mueve a tramos. Los permisos y la reacción los pone `Waves`. */
  private puesto: Puesto | null = null; mayFire?: () => boolean; mayMove?: () => boolean; reaccion = 0;
  /** Plantado en su sitio (para el reparto de movimientos y las pruebas). */ get plantado() { return !!this.puesto?.fijo; }
  /** Tiene cobertura: los pasos cortos para asomarse y esconderse no cuentan como dejar el puesto. */ squadCover = false;
  get tirador() { return !!this.kind.gun && this.kind.gun !== "sniper" && !this.kind.boss && !!this.model?.humanoid && !SIN_RODEO.test(this.kind.key); }
  /** Cúpula de escudo del sanitario (fase 2): daño que absorbe antes de tocar la vida (0: sin cúpula). */
  domeShield = 0;
  /** Disparos hechos (francotirador): la escuadra los lee para mudarlo de puesto. */
  shotsFired = 0;
  /** El jugador le apunta con la mira (lo pone `main.ts`): el élite esquiva de lado. */
  aimed = false;
  private dodgeT = 0; private dodgeCd = 0; private dodgeSide = 1;
  /** Alerta (D3, auditoría 15-12): s restantes de la reacción al ganar visión, envoltorio del respingo y
   * estado visto del frame anterior (el flanco de subida lo marca `alertGain`; radio «spot» ya lo avisa solo). */
  alertT = 0; private alertLift = 0; private seenPrev = false; private alertCool = 0;

  private part(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, zone: Zone | null) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    this.body.add(m);
    if (zone) { m.userData = { dummy: this, zone }; this.hitboxes.push(m); }
    return m;
  }

  private build(kind: Kind) {
    // (encargo 72: los humanoides montan el GLB de su tipo; el muñeco de primitivas es la reserva hasta que cargue)
    const hs = humanoidFor(kind.key);
    if (hs) {
      const m = humanoidModelNow(hs);
      if (m) { this.useModel(m, false); return; }
    }
    const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 10);
    const L = this.look;
    if (!L) {
      // (la peana va fuera del cuerpo: no se inclina con los impactos ni se desintegra)
      for (const [geo, y] of PEANA_GEO) { const m = new THREE.Mesh(geo, standMat); m.name = "peana"; m.position.y = y * (kind.scale ?? 1); m.scale.setScalar(kind.scale ?? 1); m.castShadow = m.receiveShadow = true; this.group.add(m); }
      this.part(cap(0.085, 0.62), skin, -0.11, 0.98, 0, "limb");
      this.part(cap(0.085, 0.62), skin, 0.11, 0.98, 0, "limb");
    } else {
      // Sin peana: piernas completas hasta el suelo, con pies; cada pierna gira desde la cadera al andar
      for (const x of [-0.11, 0.11]) {
        const hip = new THREE.Group(); hip.position.set(x, 1.27, 0); this.body.add(hip); this.legs.push(hip);
        // Rodilla: la mitad baja de la pierna cuelga de ella y se dobla al dar el paso (antes la pierna era rígida)
        const knee = new THREE.Group(); knee.position.y = -0.6; hip.add(knee); this.knees.push(knee);
        const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, z = 0, zone: Zone | null = "limb") => { const m = new THREE.Mesh(geo, mat); const low = y < -0.6; m.position.set(0, low ? y + 0.6 : y, z); m.castShadow = true; (low ? knee : hip).add(m); if (zone) { m.userData = { dummy: this, zone }; this.hitboxes.push(m); } return m; };
        add(cap(0.09, 0.5), skin, -0.33); add(cap(0.075, 0.5), skin, -0.92);
        add(new THREE.BoxGeometry(0.13, 0.08, 0.24), skinDark, -1.23, 0.04);
        // Soldado de la simulación (referencias de Coded Arms): rodillera, espinillera y bota gruesa con suela
        add(new THREE.BoxGeometry(0.13, 0.12, 0.1), armorMat, -0.62, 0.07, null);
        add(new THREE.BoxGeometry(0.11, 0.3, 0.06), armorMat, -0.9, 0.065, null);
        add(new THREE.BoxGeometry(0.15, 0.12, 0.28), bootMat, -1.2, 0.05, null);
        add(new THREE.BoxGeometry(0.16, 0.035, 0.3), soleMat, -1.26, 0.05, null);
        const vein = veinMat(kind); if (vein) { add(new THREE.BoxGeometry(0.012, 0.42, 0.012), vein, -0.4, 0.088, null); add(new THREE.BoxGeometry(0.012, 0.36, 0.012), vein, -0.9, 0.1, null); }
      }
    }
    this.part(new THREE.BoxGeometry(0.36, 0.2, 0.2), skinDark, 0, 1.38, 0, "body");
    this.part(cap(0.19, 0.38), skin, 0, 1.68, 0, "body").scale.set(1.15, 1, 0.75);
    // Brazos colgando del hombro (giran desde ahí al andar y al golpear, no desde el centro)
    // (brazo con codo: brazo, antebrazo algo doblado hacia delante y guante; antes era un solo «palo»)
    const arm = (x: number) => {
      const sh = new THREE.Group(); sh.position.set(x, 1.86, 0); sh.rotation.z = x < 0 ? 0.18 : -0.18; this.body.add(sh);
      const hit = (m: THREE.Mesh, parent: THREE.Object3D) => { m.castShadow = true; parent.add(m); m.userData = { dummy: this, zone: "limb" }; this.hitboxes.push(m); return m; };
      hit(new THREE.Mesh(cap(0.075, 0.2), skin), sh).position.y = -0.15;
      const el = new THREE.Group(); el.position.y = -0.31; el.rotation.x = -0.35; sh.add(el);
      hit(new THREE.Mesh(cap(0.062, 0.2), skin), el).position.y = -0.14;
      const hand = hit(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.07), skinDark), el); hand.position.y = -0.31;
      return sh;
    };
    const armL = arm(-0.3), armR = arm(0.3);
    if (L) this.armsH = [armL, armR];
    this.part(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), skinDark, 0, 1.98, 0, "body");
    this.part(new THREE.SphereGeometry(0.13, 16, 12), skin, 0, 2.13, 0, "head").scale.set(1, 1.12, 1.02);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.08, 24), new THREE.MeshBasicMaterial({ color: 0xe8a040 }));
    ring.position.set(0, 1.7, 0.145); this.body.add(ring);
    // Los muñecos más duros llevan chaleco (solo estética: no es una capa de armadura)
    if (kind.key !== "basic" || L?.vest !== undefined && L.extras.includes("vest")) this.part(new THREE.BoxGeometry(0.46, 0.48, 0.34), vest, 0, 1.68, 0, "body");
    if (L) {
      if (L.extras.includes("helmet")) { const h = this.part(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), vest, 0, 2.17, 0, "head"); h.scale.set(1.05, 0.9, 1.1); }
      if (L.extras.includes("pack")) this.part(new THREE.BoxGeometry(0.34, 0.4, 0.16), skinDark, 0, 1.66, -0.26, "body");
      if (L.extras.includes("visor")) this.part(new THREE.BoxGeometry(0.2, 0.05, 0.06), new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.3, metalness: 0.5 }), 0, 2.16, 0.12, null);
      if (L.extras.includes("pads")) for (const x of [-0.3, 0.3]) this.part(new THREE.BoxGeometry(0.16, 0.08, 0.2), vest, x, 1.86, 0, "limb");
      if (L.bulk !== 1) this.body.scale.x *= L.bulk;
      // Armadura: casco con visor luminoso, hombreras con emblema, chaleco con bolsas, cinturón y mochila de energía
      const visor = new THREE.MeshStandardMaterial({ color: 0x220806, emissive: VISOR[kind.key] ?? 0xff3a1e, emissiveIntensity: 1.8 });
      this.part(new THREE.SphereGeometry(0.155, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), armorMat, 0, 2.15, 0, "head").scale.set(1.04, 1, 1.1);
      // Visor: una banda curva continua por delante del casco (antes una caja que el casco tapaba en el centro y parecían dos ojos)
      { const v = this.part(new THREE.CylinderGeometry(0.168, 0.168, 0.065, 20, 1, true, -0.85, 1.7), visor, 0, 2.15, 0, null); v.scale.set(1.04, 1, 1.1); (visor as THREE.MeshStandardMaterial).side = THREE.DoubleSide; }
      this.part(new THREE.BoxGeometry(0.2, 0.06, 0.08), armorMat, 0, 2.06, 0.1, null); // (protector de la mandíbula)
      for (const x of [-0.3, 0.3]) {
        this.part(new THREE.BoxGeometry(0.2, 0.09, 0.24), armorMat, x, 1.9, 0, "limb").rotation.z = -Math.sign(x) * 0.25;
        this.part(new THREE.CircleGeometry(0.045, 12), emblemMat, x * 1.12, 1.9, 0.0, null).rotation.y = Math.sign(x) * Math.PI / 2;
      }
      this.part(new THREE.BoxGeometry(0.44, 0.36, 0.08), armorMat, 0, 1.68, 0.16, "body");
      for (const x of [-0.12, 0, 0.12]) this.part(new THREE.BoxGeometry(0.1, 0.11, 0.07), pouchMat, x, 1.48, 0.2, null);
      this.part(new THREE.BoxGeometry(0.42, 0.06, 0.3), pouchMat, 0, 1.33, 0, null);
      this.part(new THREE.BoxGeometry(0.32, 0.36, 0.14), armorMat, 0, 1.72, -0.22, "body");
      this.part(new THREE.BoxGeometry(0.2, 0.04, 0.02), visor, 0, 1.8, -0.295, null); // (luz de la mochila)
      const vein = veinMat(kind);
      if (vein) { for (const x of [-0.31, 0.31]) this.part(new THREE.BoxGeometry(0.012, 0.4, 0.012), vein, x, 1.55, 0.07, null); this.part(new THREE.BoxGeometry(0.014, 0.3, 0.012), vein, 0.06, 1.66, 0.205, null); }
    }
    if (L) { this.bulkUp(kind); this.dressKind(kind); }
    // Soldados: arma en las manos, apuntando al frente (fusil corto o fusil largo con mira)
    if (kind.gun) {
      const g = this.gunProp(kind.gun === "sniper" || kind.gun === "crossbow"); if (kind.gun === "crossbow") g.add(this.crossbowProp()); g.position.set(0.12, 1.55, 0.26); this.body.add(g);
      for (const [x, rz] of [[-0.3, 0.18], [0.3, -0.18]] as const) { const arm = this.body.children.find((o) => o.position.x === x && o.position.y === 1.86); if (arm) { arm.rotation.set(-1.25, 0, rz * 0.4); arm.position.set(x * 0.75, 1.84, 0.04); } }
    }
    // Guardián: placas de armadura y un escudo frontal grande (las balas rebotan; hay que rodearlo o darle en las piernas)
    if (kind.shield) {
      for (const [w, h, d, x, y, z] of [[0.52, 0.5, 0.36, 0, 1.68, 0], [0.24, 0.12, 0.3, -0.3, 1.88, 0], [0.24, 0.12, 0.3, 0.3, 1.88, 0]] as const) this.part(new THREE.BoxGeometry(w, h, d), robotMetal, x, y, z, "body");
      const sh = this.part(new THREE.BoxGeometry(0.9, 1.3, 0.08), this.escudoAcento(), -0.05, 1.3, 0.42, "shield");
      this.part(new THREE.BoxGeometry(0.6, 0.06, 0.02), new THREE.MeshStandardMaterial({ color: 0x220806, emissive: 0xff7a2a, emissiveIntensity: 1.4 }), -0.05, 1.75, 0.47, null);
      sh.rotation.x = -0.06;
    }
  }

  /** Arma del soldado (cajas mirando a +Z del juego): en las manos del muñeco o en la mano del nodo del GLB. */
  private crossbowProp() {
    const g = new THREE.Group();
    // (ballesta del cibergranadero: culata, carril, arco ancho y un virote explosivo cargado)
    const pieces: [number, number, number, number, number, number, THREE.Material][] = [[0.06, 0.1, 0.34, 0, 0, -0.08, robotDark], [0.03, 0.04, 0.52, 0, 0.06, 0.28, robotDark], [0.62, 0.035, 0.05, 0, 0.06, 0.4, robotDark], [0.045, 0.045, 0.3, 0, 0.1, 0.3, crossbowBolt]];
    for (const [w, h, d, x, y, z, mt] of pieces) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); m.position.set(x, y, z); m.castShadow = true; g.add(m); }
    return g;
  }
  private gunProp(long: boolean) {
    const g = new THREE.Group();
    const pieces: [number, number, number, number, number, number][] = [[0.07, 0.11, 0.42, 0, 0, 0], [0.035, 0.035, long ? 0.62 : 0.32, 0, 0.02, long ? 0.5 : 0.36], [0.06, 0.12, 0.2, 0, -0.01, -0.28], [0.05, 0.13, 0.06, 0, -0.1, 0.05]];
    if (long) pieces.push([0.05, 0.05, 0.24, 0, 0.09, 0.02]); else pieces.push([0.05, 0.16, 0.07, 0, -0.12, 0.14]);
    for (const [w, h, d, x, y, z] of pieces) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), robotDark); m.position.set(x, y, z); m.castShadow = true; g.add(m); }
    return g;
  }

  /** Fábrica que conecta `main.ts` (armas generadas): da grupo + punto de agarre por tipo de enemigo. */
  static weaponProvider: ((kindKey: string, id: string) => Promise<{ group: THREE.Group; grip: THREE.Vector3; muzzle?: THREE.Vector3; support?: THREE.Vector3; mag?: THREE.Vector3; short?: boolean } | null>) | null = null;
  /** Arma empuñada a dos manos (gunpose.ts): medidas, su nodo, peso de la postura, retroceso y último resultado. */
  private held: HeldGun | null = null; private heldNode: THREE.Object3D | null = null; private holdW = 0; private kick = 0; private weaponKey = "";
  grip: GripResult | null = null;
  /** Blanco al que encara el arma (mundo) y su dirección suavizada en el marco del modelo. */
  readonly aimPt = new THREE.Vector3(); private aimDir = new THREE.Vector3(1, 0, 0); private hasAim = false;
  /** Boca del arma en el mundo; false si no lleva arma de fuego a la vista (sigue saliendo del pecho). */
  /** Punta del arma cuerpo a cuerpo (mundo), para el aviso. */
  puntaPos(out: THREE.Vector3): boolean { if (!this.kind.cqc || !this.gunWrist?.children.length) return false; this.gunWrist.updateWorldMatrix(true, false); out.set(CQC[this.kind.key as CqcId].filo[1], 0.02, 0).applyMatrix4(this.gunWrist.matrixWorld); return true; }
  muzzlePos(out: THREE.Vector3): boolean {
    if (!this.kind.gun || !this.held || !this.heldNode || this.ragdolled) return false;
    this.heldNode.updateWorldMatrix(true, false); out.copy(this.held.muzzle).applyMatrix4(this.heldNode.matrixWorld); return true;
  }
  /** Dirección real del cañón (mundo). */
  barrelDir(out: THREE.Vector3): boolean { if (!this.held || !this.heldNode) return false; this.heldNode.updateWorldMatrix(true, false); out.set(1, 0, 0).transformDirection(this.heldNode.matrixWorld); return true; }
  /** Recarga a la vista: cada cargador, dentro de la pausa entre andanadas. */
  private volley = 0; private reloadT = 0; private reloadDur = 1; private reloadIn = 0;
  get reloading() { return this.reloadT > 0; }
  private fired(interval: number) {
    const g = this.kind.gun, sup = this.kind.key === "cybersuppress"; if (!g || (++this.volley < ENEMY_MAG[g] && !sup)) return;
    if (sup) { this.volley = 0; this.reloadDur = SUPRESION.recarga; this.reloadIn = SUPRESION.tiros * SUPRESION.pausa + 0.4; return; } // (vacía el tambor entero y recarga a la vista)
    this.volley = 0; this.reloadDur = enemyReload(interval); this.reloadIn = g === "sniper" ? 1.5 : Math.max(0.02, interval * 0.17); // (el francotirador, tras su aviso láser y el tiro)
  }
  /** Derribo: segundos desde que empezó a caer (−1: de pie), daño reciente y espera hasta el siguiente. */
  private fallT = -1; private fallCd = 0; private recentDmg = 0;
  /** Aturdido, derribado o levantado por los aires. */ get indefenso() { return this.stunT > 0.3 || this.fallT >= 0 || this.liftT > 0; }
  get knockedDown() { return this.fallT >= 0; }
  /** Culatazo de cada disparo. */
  recoil(k = 1) { this.kick = Math.min(1.3, this.kick + k); }
  /** Cambia el modelo del arma (cibersoldado con subfusil). */
  armWith(key: string) { this.weaponKey = key; const wrist = this.gunWrist;
    if (wrist && isCqc(key)) { void cqcWeapon(key).then((w) => { if (!w || this.gone || this.gunWrist !== wrist || this.weaponKey !== key) return; this.setWeapon(w.group, new THREE.Vector3()); this.armaLuz = w.luz; if (w.luz) this.own.add(w.luz);
      if (this.wrist2) { const g = w.group.clone(true); g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.userData.noHit = true; o.userData.shared = true; } }); this.wrist2.clear(); this.wrist2.add(g); this.adopt(); } }); return; }
    if (wrist && Dummy.weaponProvider) void Dummy.weaponProvider(key, this.id).then((w) => { if (w && !this.gone && this.gunWrist === wrist && this.weaponKey === key) this.setWeapon(w.group, w.grip, w); }); }

  /**
   * 16/12 (PASO 3): pone el arma generada en la mano derecha del humanoide. El generador modela las armas mirando
   * a +X (ver `anchorWeaponByGrip`), que es ya el frente del soldado, y el holder desplaza el grupo para que el
   * punto de agarre del ensamblado (`handles.grip`) caiga exactamente sobre el origen de la muñeca: agarre anclado
   * al hueso, no arma flotando. Sustituye a la reserva de primitivas si ya estaba puesta.
   */
  setWeapon(group: THREE.Group, grip: THREE.Vector3, info?: { muzzle?: THREE.Vector3; support?: THREE.Vector3; mag?: THREE.Vector3; short?: boolean }) {
    const wrist = this.gunWrist; if (!wrist) return;
    // (la reserva de primitivas: geometrías al colector. Las del arma generada NO: son clones que comparten
    //  geometría y material con la del cache del tipo, destruirlas dejaría sin arma a los demás enemigos)
    for (const old of wrist.children.slice()) old.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !m.userData.shared) m.geometry.dispose(); });
    wrist.clear();
    group.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.userData.noHit = true; o.userData.shared = true; } }); shareGeometry(group);
    const held = anchorWeaponByGrip(group, grip);
    // (E12: la ballesta del cibergranadero monta sobre el arma generada, girada al frente del soldado +X)
    if (this.kind.gun === "crossbow") {
      const cb = this.crossbowProp(); cb.rotation.y = Math.PI / 2;
      cb.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.userData.noHit = true; });
      held.add(cb);
    }
    wrist.add(held);
    if (info?.muzzle && info.support) { this.held = heldGun(group, grip, info.muzzle, info.support, !!info.short, info.mag); this.heldNode = wrist; if (this.kind.gun === "crossbow") this.held.muzzle.set(0.56, 0.08, 0); }
    this.adopt();
  }

  /**
   * (02/12, rendimiento) Humanoides de GLB: en cada segmento, las piezas de traje, chaleco, oscuro y acento se funden
   * en una sola malla con color, rugosidad y metalicidad por vértice (mismo aspecto, 1 llamada en vez de 4, también en
   * sombras). Sigue colgando del mismo nodo `mov_*`: ragdoll, animación y desmembramiento no cambian. El visor se queda.
   * Robots de GLB: igual con las piezas del cuerpo que cuelgan del mismo nodo.
   */
  private fuseSegments() {
    const md = this.model; if (!md?.fromGlb) return;
    const pivots = new Set(md.rig.values());
    // (robots: solo las piezas del cuerpo —las de cabeza y extremidades se arrancan sueltas—, sin luces ni pivotes)
    const ok = (m: THREE.Mesh) => {
      const mt = m.material as THREE.MeshStandardMaterial;
      if (md.humanoid) return FUSE.has(mt.name);
      const z = m.userData.zone, own = m.parent !== md.root && m.parent!.name !== "Scene"; // (patas y cabezas: cada una de su nodo)
      return !!mt.isMeshStandardMaterial && !mt.map && !mt.transparent && (z === "body" || z === "head" || (z === "limb" && own)) && !/luz|lente/.test(mt.name)
        && (mt.emissive.getHex() === 0 || mt.emissiveIntensity === 0) && (!pivots.has(m) || /_\d+$/.test(m.name));
    };
    const groups = new Map<string, THREE.Mesh[]>();
    md.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.children.length || m.userData.noHit || !m.parent) return;
      // (tiras del visor: piezas finas que brillan; su sombra no se aprecia y costaba 8 llamadas por soldado)
      if (md.humanoid && (m.material as THREE.Material).name === "mat_visor") m.castShadow = false; // (19/12: y se funde con su segmento, emisivo por vertice)
      if (!ok(m)) return;
      const k = `${m.parent.id}|${m.userData.zone}`; (groups.get(k) ?? groups.set(k, []).get(k)!).push(m);
    });
    const ligera = lejosDe(md.root.name.replace("modelo_", "")), porNombre = new Map<string, THREE.Material>(); this.quitaBloque(); this.niveles.length = 0; this.lejano = false;
    if (ligera) for (const ms of groups.values()) for (const m of ms) porNombre.set((m.material as THREE.Material).name, m.material as THREE.Material);
    let mat: VertexPbrMaterial | null = null; const detail = !AS_IS.test(this.kind.key) || (!md.humanoid && !!ligera);
    for (const ms of groups.values()) {
      if (ms.length < (detail ? 1 : 2)) continue;
      if (!mat) {
        mat = Object.assign(new VertexPbrMaterial(), { clippingPlanes: [this.clip] });
        // (16/12 pase 3: el humanoide fundido comparte la textura de tela — una instancia para los 18 tipos,
        // 0 llamadas extra; los robots no se tocan porque su fusión no dependía del `map`)
        // (y con detalle propio —camuflaje, relieve y desgaste en metros— no hace falta: `enemydetail.ts`)
        if (detail) mat.detail = true; else if (md.humanoid) mat.map = texturaAcabado("tela");
        if (this.variant) { const v = this.variant, D = v.dress; mat.camoC.value.set(D.camo); mat.camoK.value.set(v.role === "medico" ? 0.35 : 0.9, 1 / D.patch, D.bands ? 1 : 0, v.off); mat.wearK.value = v.wear; }
        gore.warm(mat);
      }
      if (this.variant && md.humanoid) this.dress(ms);
      const zone = ms[0].userData.zone, debris = (ms[0].material as THREE.MeshStandardMaterial).color.getHex();
      const f = mergeByVertexPbr(ms, mat, (s) => s.name === "mat_visor", detail); if (!f) continue;
      if (this.variant && md.humanoid) this.dust(f); else if (!md.humanoid && this.look) this.repaintRobot(f);
      const gone = new Set<THREE.Object3D>(ms);
      for (let i = this.hitboxes.length - 1; i >= 0; i--) if (gone.has(this.hitboxes[i])) this.hitboxes.splice(i, 1);
      f.userData = { dummy: this, zone, debris }; this.hitboxes.push(f);
      const L = ligera?.get(f.parent!.name); if (L) this.nivelLejano(f, [...L, ...ms.filter((m) => m.userData.diseno)], mat, porNombre, zone); // (las piezas del diseño, también de lejos: son silueta)
    }
    if (mat) { this.mats.push(mat); this.baseEm.push(mat.emissive.clone()); }
  }

  /** Segmentos con versión ligera: la misma malla cambia de geometría según lo lejos que se vea. */
  private niveles: { m: THREE.Mesh; cerca: THREE.BufferGeometry; lejos: THREE.BufferGeometry }[] = []; private lejano = false;
  private nivelLejano(f: THREE.Mesh, L: THREE.Mesh[], mat: THREE.Material, mats: Map<string, THREE.Material>, zone: Zone) {
    const g = new THREE.Group(); g.name = f.parent!.name; if (!this.model!.humanoid) L = L.filter((m) => !/luz|lente|energia/.test((m.material as THREE.Material).name)); if (!L.length) return; // (las luces van aparte)
    const ms = L.map((m) => { const c = new THREE.Mesh(m.geometry, mats.get((m.material as THREE.Material).name) ?? m.material); c.position.copy(m.position); c.quaternion.copy(m.quaternion); c.userData.zone = zone; g.add(c); return c; });
    if (this.variant && this.model!.humanoid) this.dress(ms);
    const n = mergeByVertexPbr(ms, mat, (s) => s.name === "mat_visor", true, f.position); if (!n) return; // (con el mismo origen que la de cerca)
    const cerca = f.geometry; f.geometry = n.geometry; if (this.variant && this.model!.humanoid) this.dust(f); else if (!this.model!.humanoid && this.look) this.repaintRobot(f); f.geometry = cerca;
    this.niveles.push({ m: f, cerca, lejos: n.geometry }); this.own.add(cerca); this.own.add(n.geometry);
  }
  /** Cambia al modelo ligero a partir de `LEJOS_M` metros (los que parece haber: el zoom de la mira acerca). */
  private bloques: { cerca: Bloque | null; lejos: Bloque | null } = { cerca: null, lejos: null }; private sinBloque = false;
  /** Vivo y entero, el cuerpo se dibuja de una vez (`bloque.ts`), uno por nivel de detalle; si no, por piezas. */
  private enBloque() {
    const N = this.niveles, k = this.lejano ? "lejos" : "cerca", B = this.bloques, ok = this.alive && !this.cutUndo.length && !this.charred && N.length > 1;
    if (ok && !B[k] && !this.sinBloque && tocaBloque()) { try { B[k] = new Bloque(this.group, N.map((n) => n.m), N.map((n) => n[k]), N[0].m.material as VertexPbrMaterial, this.top); } catch { this.sinBloque = true; } }
    const b = B[k], on = ok && !!b && b.vale((i) => N[i][k]); B[this.lejano ? "cerca" : "lejos"]?.pon(false); b?.pon(on);
  }
  private sueltaBloque() { this.bloques.cerca?.pon(false); this.bloques.lejos?.pon(false); }
  private quitaBloque() { this.bloques.cerca?.dispose(); this.bloques.lejos?.dispose(); this.bloques = { cerca: null, lejos: null }; this.sinBloque = false; }
  private nivel(camera: THREE.Camera) {
    if (!this.niveles.length) return; if (!this.alive) { this.enBloque(); return; }
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 75, d = this.group.position.distanceTo(CAM.setFromMatrixPosition(camera.matrixWorld)) * (Math.tan((fov * Math.PI) / 360) / 0.767), l = d > (this.lejano ? LEJOS_M - 2 : LEJOS_M);
    if (l !== this.lejano) { this.lejano = l; for (const n of this.niveles) n.m.geometry = l ? n.lejos : n.cerca; }
    this.enBloque();
  }

  /** Pinta las piezas de un segmento según su ranura, el sitio y el rango (antes de fundirlas: el color va al vértice). */
  private dress(ms: THREE.Mesh[]) {
    const T = HUMANOID_TINT[this.kind.key], v = this.variant!; if (!T) return; const n = ms[0].parent!.name, part = ms[0].userData.zone === "head" ? "cabeza" : /^mov_brazo/.test(n) ? "hombro" : /torso/.test(n) ? "torso" : "resto";
    const done = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    for (const m of ms) { const src = m.material as THREE.MeshStandardMaterial; let c = done.get(src); if (!c) { const col = variantColor(v, src.name, part, T); c = src; if (col) { c = src.clone(); c.color.copy(col); } done.set(src, c); } m.material = c; }
  }
  /** Polvo del sitio en botas y espinillas, por caras (con la altura de reposo del modelo). */
  private dust(f: THREE.Mesh) {
    if (!/pie|espinilla|bota/.test(f.parent!.name)) return; const v = this.variant!, col = f.geometry.attributes.color as THREE.BufferAttribute, P = f.geometry.attributes.position, em = f.geometry.attributes.em, p = new THREE.Vector3(), c = new THREE.Color(), o = new THREE.Color();
    this.model!.root.updateWorldMatrix(true, true); const inv = this.model!.root.matrixWorld.clone().invert().multiply(f.matrixWorld);
    for (let i = 0; i < P.count; i++) { if (em.getX(i) + em.getY(i) + em.getZ(i) > 0.05) continue; p.fromBufferAttribute(P, i).applyMatrix4(inv); const t = Math.floor(i / 3), k = dustAt(v, p.y, Math.abs(Math.sin(t * 12.9898 + v.off * 40) * 43758.5453) % 1); if (k > 0) { dustColor(v, c.setRGB(col.getX(i), col.getY(i), col.getZ(i)), k, o); col.setXYZ(i, o.r, o.g, o.b); } }
  }
  /** Robots: la chapa clara toma el tono del sitio (conserva su luminosidad para que se sigan distinguiendo las piezas). */
  private repaintRobot(m: THREE.Mesh) {
    const th = foeTheme(); if (!th) return; const col = m.geometry.attributes.color as THREE.BufferAttribute | undefined; if (!col) return; const T = new THREE.Color(THEME_DRESS[th].plate), tl = Math.max(0.05, (T.r + T.g + T.b) / 3);
    for (let i = 0; i < col.count; i++) { const r = col.getX(i), g = col.getY(i), b = col.getZ(i), l = (r + g + b) / 3, sat = Math.max(r, g, b) - Math.min(r, g, b); if (sat > 0.35) continue; const k = 0.6 * Math.min(1, l / 0.12), s = l / tl; col.setXYZ(i, r + (T.r * s - r) * k, g + (T.g * s - g) * k, b + (T.b * s - b) * k); }
  }
  /** Galones, emblema, número y símbolo del papel sobre el torso. */
  private decals() {
    const torso = this.model?.humanoid && this.model.fromGlb && this.variant ? this.model.rig.get("mov_torso") : null; if (!torso) return;
    const m = decalMesh(this.variant!, `${this.kind.key}|${this.variant!.dress.mochila}|${this.diseno}`, torso); if (!m) return;
    const c = decalMaterial().clone(); c.clippingPlanes = [this.clip]; gore.warm(c); m.material = c; torso.add(m); this.mats.push(c); this.baseEm.push(c.emissive.clone());
  }

  /** Robots hechos por código y escudo del guardián: el mismo acabado (`enemydetail.ts`), con un solo material para todos. */
  private detailSolo(): VertexPbrMaterial | null {
    if (AS_IS.test(this.kind.key)) return null;
    let mat: VertexPbrMaterial | null = null, n = 0;
    this.body.traverse((o) => {
      const m = o as THREE.Mesh, sm = m.material as THREE.MeshStandardMaterial; if (!m.isMesh || !/^(robot_|mat_escudo$|escudo_marco$)/.test(sm.name)) return;
      if (!mat) { mat = Object.assign(new VertexPbrMaterial(), { clippingPlanes: [this.clip], detail: true }); gore.warm(mat); }
      m.userData.debris ??= sm.color.getHex(); applyVertexPbr(m, mat, n++); if (this.look && /^robot_/.test(sm.name)) this.repaintRobot(m);
    });
    return mat;
  }

  /**
   * 16/12: material de la placa del escudo del guardián. Usa la ranura `mat_acento` del pack para heredar el tinte
   * del tipo y el acabado procedural de metal (antes iba con `robotPlate` liso y salía como una losa gris/blanca).
   * Lleva los valores iniciales y el `map` cacheado por si la placa no pasa por la clonación con `late`.
   */
  private escudoAcento() {
    const T = HUMANOID_TINT[this.kind.key];
    return new THREE.MeshStandardMaterial({
      // (pintura gastada: el acento puro del tipo, tan saturado, lo dejaba como una losa de plástico azul)
      name: "mat_escudo", color: new THREE.Color(T?.accent ?? 0xb4bcc6).lerp(new THREE.Color(T?.suit ?? 0x3a4a5a), 0.72),
      roughness: 0.46, metalness: 0.55, map: texturaAcabado("metal"),
    });
  }

  /** Colores del humanoide de GLB por tipo (encargo 72): traje, acento y visor; oscuro y chaleco, del `look`. */
  private tintMaterial(c: THREE.Material) {
    const sm = c as THREE.MeshStandardMaterial, T = HUMANOID_TINT[this.kind.key], ojo = OJO[this.kind.key];
    if (ojo !== undefined) { if (/^luz_/.test(c.name) || (sm.emissiveIntensity > 1 && sm.emissive?.getHex())) { sm.emissive.set(ojo); sm.color.set(ojo).multiplyScalar(0.12); } else if (c.name === "placa" || c.name === "gris" || c.name === "arena") sm.color.multiply(_chapa.set(CHAPA[this.kind.key])).multiplyScalar(1.35); else if (c.name === "oliva" && this.kind.key === "mortarmech") sm.color.set(0x8f7d5a); return; }
    if (!T) return;
    if (c.name === "mat_traje") sm.color.set(T.suit);
    else if (c.name === "mat_acento") sm.color.set(T.accent);
    else if (c.name === "mat_visor") { sm.color.set(0x220806); sm.emissive.set(T.visor); sm.emissiveIntensity = 1.8; }
    else if (c.name === "mat_oscuro") sm.color.set(this.look?.dark ?? T.dark);
    else if (c.name === "mat_chaleco") sm.color.set(this.look?.vest ?? T.vest);
    // (16/12 pase 3: metal 0,3-0,6 / rough 0,45-0,75 según pieza + textura procedural cacheada como map)
    acabadoMaterial(c);
  }

  get center() { return this.group.localToWorld(new THREE.Vector3(0, (this.kind.cy ?? 1.5) * (this.kind.scale ?? 1), 0)); }

  // ---------- Robots ----------
  /** Piezas animadas de los robots: rotores, patas de araña, bola rodante, cabeza de torreta y luz que parpadea. */
  private rotors: THREE.Object3D[] = []; private spiderLegs: { g: THREE.Group; ph: number; side: number }[] = [];
  private rollBall: THREE.Object3D | null = null; private turretHead: THREE.Object3D | null = null; private blink: THREE.MeshStandardMaterial | null = null;
  /** Salto de la araña (se abalanza al acercarse). */ private pounceT = 0; private pounceCd = 2;
  /** Aura del comandante: más velocidad y daño mientras dura. */ buffT = 0;
  /** Ralentizado (torreta criogénica, brea): fracción de su velocidad mientras dura. */ slowT = 0; slowF = 1;
  /** Corte que sangra (cuchillo arrojadizo): `total` de daño repartido en `sec` s. Otro corte lo renueva y se queda el peor; no se suman. */
  sangra(total: number, sec: number) { if (!this.alive || total <= 0) return; this.bleedT = sec; this.bleedDps = Math.max(this.bleedDps, total / sec); }
  /** Hueso del pecho (o el cuerpo entero en las máquinas): lo que se clava va con él. */
  get torso(): THREE.Object3D { return this.model?.rig?.get("mov_torso") ?? this.group; }
  get sangrando() { return this.bleedT > 0; }
  slow(sec: number, f: number) { this.slowT = Math.max(this.slowT, sec); this.slowF = Math.min(this.slowT > sec ? this.slowF : 1, f); }
  /** Brazos de los humanoides (balanceo al andar y zarpazo al atacar). */ private armsH: THREE.Object3D[] = []; private attackT = 0;
  /** Fallo de código: tiempo hasta el siguiente salto y salto en curso (intocable). */ private glitchT = 2 + Math.random() * 2; private phaseT = 0;
  /** Cura (médico): no pasa de la vida máxima. Devuelve lo curado. */
  /** Jefe con cuerpo de Brote (bossfight.ts): cuánto avisa y cuánto golpea ahora mismo. */ gesto: { aviso: number; golpe: number } | null = null;
  /** Segundos sin recibir daño, y si se está regenerando (Brote). */ private tranquilo = 0; private curaK = 0; get curando() { return this.kind.key === "brote" && this.alive && this.tranquilo > BROTE.espera && this.burnT <= 0 && this.hurt > 0; }
  heal(n: number) { if (!this.alive) return 0; const l = this.layers[this.layers.length - 1], h = Math.min(n, l.max - l.value); l.value += h; return h; }
  get hurt() { const l = this.layers[this.layers.length - 1]; return 1 - l.value / l.max; }
  private add(o: THREE.Object3D, parent: THREE.Object3D, zone: Zone | null) {
    parent.add(o); o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.castShadow = true; if (zone) { m.userData = { dummy: this, zone }; this.hitboxes.push(m); } } }); return o;
  }
  // ---------- Robots con modelo (sabueso, dron reparador, centinela) ----------
  /** Modelo GLB (o su respaldo procedural) y sus pivotes `mov_*`. */ private model: EnemyModel | null = null;
  /** Materiales que brillan (ojos, luces): se avivan para avisar de un ataque. */ private lights: { m: THREE.MeshStandardMaterial; base: number }[] | null = null;
  /** Lado por el que rodea el sabueso (±1) y reloj de su salto (-1: sin saltar). */ private flankSide = Math.random() < 0.5 ? -1 : 1; private leapClock = -1;
  /** Sabueso blindado: dirección fijada al agacharse para embestir y metros que le quedan de recta. */
  private hbDir = new THREE.Vector3(); private hbLeft = 0;
  /** Rayo de reparación en curso (lo pone `Waves` al curar) y hacia dónde. */ beamT = 0; readonly beamTo = new THREE.Vector3();
  /** Avisos de ataque: empieza un amago (duración, ¿cuerpo a cuerpo?) y pitido del kamikaze (cercanía 0..1). Los oye `Waves`. */
  onWind?: (dur: number, melee: boolean) => void; onBeep?: (near: number) => void; private beepT = 0;
  /** Dron de descarga: picado en curso (`at` = punto capturado al acabar el amago, `t` = lleva así, `hit` = ya dio el calambrazo). */
  zapDive: { at: THREE.Vector3; t: number; hit: boolean } | null = null;
  /** Calambrazo del picado al contacto: lo enchufa `Waves` con su enrutado de blanco (jugador/torre/núcleo). */
  zapHit?: (dmg: number) => void;
  /** Ráfaga del jefe en camino (0..1, lo pone `Waves`). */ volleyK = 0;
  /** Avance del aviso en curso (0..1; 0 = no hay ataque en camino). */
  get warnK() { return this.alive ? Math.max(this.windT > 0 && this.windDur > 0 ? 1 - this.windT / this.windDur : 0, this.salvoK, this.volleyK) : 0; }
  /** Carga del disparo (0..1, aviso: centinela, rodante, bombardero, mech). */ charge = 0;
  /** Hacia dónde está su objetivo (rad, en el mundo): torretas y torso del mech. */ aimYaw = 0;
  /** Bombardero: bahía vacía tras soltar (s). Mech: ráfaga en curso (s) y aviso de andanada (0..1); los pone `Waves`. */ dropT = 0; fireT = 0; salvoK = 0;
  /**
   * Pone el modelo: sus mallas son las cajas de impacto (zona según el nombre de la pieza). `late` = después del
   * constructor (el GLB ha llegado tarde): clona aquí los materiales con el plano de recorte.
   */
  /** Cuerpo propio, animado desde fuera (el Purgador): ni la pose de los demás ni el freno de las paredes. */
  ponCuerpo(m: EnemyModel) { this.useModel(m, true); this.ajeno = true; } private ajeno = false;
  private useModel(m: EnemyModel, late: boolean) {
    if (this.model) {
      const old = new Set<THREE.Object3D>(); this.model.root.traverse((o) => old.add(o));
      for (let i = this.hitboxes.length - 1; i >= 0; i--) if (old.has(this.hitboxes[i])) this.hitboxes.splice(i, 1);
      this.body.remove(this.model.root);
    } else if (this.hitboxes.length) {
      // (reserva de primitivas de los humanoides: se retira el muñeco entero al llegar el GLB)
      this.hitboxes.length = 0; this.armsH = []; this.legs = []; this.knees = []; this.heads = [];
      this.body.clear(); this.rotors = []; this.spiderLegs = []; this.rollBall = this.turretHead = null; this.blink = null;
    }
    this.freeOwn();
    if (this.kind.shape === "turret") this.turretHead = m.rig.get("mov_cabeza") ?? null; // (la gira el bucle de persecución)
    this.model = m; this.lights = null; this.body.add(m.root);
    // (16/12, PASO 2: proporción y bulto propios por tipo antes de montar la muñeca y el arma, para que el agarre
    //  se ancle sobre la mano ya escalada; no toca el esqueleto ni los pivotes que usan las animaciones)
    if (m.humanoid) { humanoidSilhouette(m.root, m.rig, this.kind.key, this.variant?.dress.mochila); if (m.fromGlb && (this.kind.grado ?? 1) > 1) vistePiezas(m.root, armaduraGrado((n) => m.rig.get(n) ?? m.root.getObjectByName(n), this.kind.grado!)); }
    { const f = m.root.name.replace("modelo_", ""); if (this.diseno && m.fromGlb && conDisenos(f, !!m.humanoid, DETALLADOS.has(f))) ponDiseno(m.root, f, this.diseno, !!m.humanoid); }
    // (GLB del jefe final: su origen está en el CENTRO de la pieza, no en el suelo como en el resto; se sube `cy` para
    //  que el centro quede a la misma altura que en la reserva procedural y cuadren barra de vida, `center` y láser)
    if (m.fromGlb && (this.kind.shape === "core" || this.kind.shape === "coremod")) m.root.position.y = this.kind.cy ?? 0;
    // (encargo 72: el arma del soldado va en la mano del GLB; sus cajas no son cajas de impacto. 16/12, PASO 3:
    //  todos los luchadores —a distancia o cuerpo a cuerpo— empuñan un arma generada; la de primitivas del fusil
    //  sigue siendo la reserva hasta que `Dummy.weaponProvider` entrega la generada)
    if ((this.kind.gun || this.kind.melee || this.kind.cqc) && m.humanoid) {
      // (04/12: muñeca entre la mano y el arma; `animHumanoid` la gira para que el cañón no dependa del antebrazo)
      const wrist = new THREE.Group(); wrist.position.set(0.1, -0.36, 0.04); this.gunWrist = wrist;
      (m.rig.get("mov_antebrazo_der") ?? m.root).add(wrist);
      if (this.kind.gun) {
        const g = this.gunProp(this.kind.gun === "sniper" || this.kind.gun === "crossbow");
        if (this.kind.gun === "crossbow") g.add(this.crossbowProp()); // (ballesta del granadero sobre el arma base)
        g.rotation.y = Math.PI / 2; // (el arma se modela mirando a +Z del juego; el humanoide, a +X)
        g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.userData.noHit = true; });
        wrist.add(g);
        // (mientras llega el arma del generador, la de reserva se empuña igual)
        const far = this.kind.gun === "sniper" || this.kind.gun === "crossbow"; this.held = { support: new THREE.Vector3(0.24, -0.03, 0), muzzle: new THREE.Vector3(far ? 0.81 : 0.52, 0.02, 0), stock: 0.38, mag: new THREE.Vector3(0.14, -0.12, 0), short: false }; this.heldNode = wrist;
      }
      if (this.kind.cqc && CQC[this.kind.key as CqcId].doble) { this.wrist2 = new THREE.Group(); this.wrist2.position.set(0.1, -0.36, -0.04); (m.rig.get("mov_antebrazo_izq") ?? m.root).add(this.wrist2); }
      this.armWith(this.weaponKey || this.kind.key);
    }
    this.carga(m);
    // (guardián: su escudo frontal también es pieza del juego —zona «shield», las balas rebotan—; va en la raíz del
    //  modelo, vertical delante del torso, como el de la ruta procedural, no en el antebrazo que lo tumbaba)
    if (this.kind.shield && m.humanoid) {
      const g = guardShield(this.escudoAcento());
      g.position.set(-0.05, 1.3, 0.42);
      m.root.add(g);
    }
    if (this.kind.placa && m.humanoid) { // (va con el torso: al inclinarse y girar sigue tapándolo)
      const g = chestPlate(this.escudoAcento()), t = m.root.getObjectByName("mov_torso"); g.position.set(0, 1.31, 0.27); m.root.add(g); m.root.updateMatrixWorld(true); t?.attach(g);
    }
    const cache = new Map<THREE.Material, THREE.Material>();
    m.root.traverse((o) => {
      const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
      if (!mesh.userData.noHit) { mesh.userData = { dummy: this, zone: mesh.userData.zone ?? "body" }; this.hitboxes.push(mesh); }
      if (!late) return;
      const src = mesh.material as THREE.Material;
      if (!cache.has(src)) { const c = src.clone() as THREE.MeshStandardMaterial; c.clippingPlanes = [this.clip]; this.tintMaterial(c); cache.set(src, c); gore.warm(c); }
      mesh.material = cache.get(src)!;
    });
    for (const c of cache.values()) { const sm = c as THREE.MeshStandardMaterial; if (!sm.emissive) continue; this.mats.push(sm); this.baseEm.push(sm.emissive.clone()); if (sm.emissiveIntensity > 1) this.glowSkip.add(sm); }
    if (late) { this.fuseSegments(); const solo = this.detailSolo(); if (solo) { this.mats.push(solo); this.baseEm.push(solo.emissive.clone()); } this.decals(); this.adopt(); }
  }
  /** Portadora de la que salió (arañitas); reloj del humo (dron) y de la marca (marcador): los lleva `Waves`. */ madre: Dummy | null = null; /** Relojes de la tejedora/zapador, avance del reparador de campo y si a este ya lo han levantado. */ obraT = 0; vidaAntes = 0; levantado = false; resto = false; /** Araña de techo: altura a la que cuelga (null: en el suelo). */ cuelga: number | null = null; /** 1 boca abajo, 0 derecha. */ vuelta = 1; /** Cobertura a la que va el mazazo, o sitio de la obra del técnico. */ muro: THREE.Vector3 | null = null; /** Segundos sin moverse del sitio (obra). */ obrando = 0; /** Acechador: punto al que se retira mientras lo miran. */ acecho: THREE.Vector3 | null = null; lado = Math.random() < 0.5 ? -1 : 1; humoT: number | null = null; marcaT = 0;
  /** Las tres crías de la portadora, sobre el lomo (se ocultan cuando saltan). */ private crias: THREE.Object3D[] = [];
  /** Lo que llevan encima las variantes de robot: crías o botes de humo. Piezas de adorno: las balas las atraviesan. */
  private carga(m: EnemyModel) {
    const dentro = m.root.children[0] ?? m.root; // (ejes del GLB: +X al frente)
    if (this.kind.key === "broodspider") void loadEnemyModel("swarmling").then((c) => {
      if (!c || this.gone || this.model !== m || !this.alive) return;
      for (const [x, y, z, giro] of LOMO) { const g = c.root.clone(true); g.traverse((o) => { o.userData = { noHit: true, shared: true }; }); g.position.set(x, y, z); g.rotation.y = Math.PI / 2 + giro; g.scale.multiplyScalar(0.62); dentro.add(g); this.crias.push(g); }
    });
    else if (this.kind.key === "webspider") { // (carrete de cable sobre el lomo)
      const g = new THREE.Group(), eje = new THREE.Mesh(BOTE_ARO, aroMat), hilo = new THREE.Mesh(BOTE, hiloMat); eje.rotation.y = hilo.rotation.y = Math.PI / 2; hilo.scale.set(0.62, 1.5, 1.5); g.add(hilo);
      for (const z of [-0.11, 0.11]) { const a = eje.clone(); a.position.z = z; a.scale.set(0.8, 1.9, 1.9); g.add(a); }
      g.position.set(-0.08, 0.74, 0); g.traverse((o) => { o.userData = { noHit: true, shared: true }; o.castShadow = true; }); dentro.add(g);
    } else if (this.kind.key === "mortarmech") { // (mortero a la espalda: tubo con aros, culata, trípode y tres granadas en su soporte)
      const g = new THREE.Group(), tubo = new THREE.Group(), pon = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, a = 1, b = 1, en: THREE.Object3D = tubo) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(a, b, b); en.add(o); return o; };
      pon(BOTE, boteMat, 0.18, 0, 0, 4, 2.9); pon(BOTE, aroMat, 0.4, 0, 0, 3, 2.35); pon(BOTE_BOCA, aroMat, -0.56, 0, 0, 2.4, 4.4).rotation.y = Math.PI; for (const x of [-0.44, -0.12, 0.3, 0.8]) pon(BOTE_ARO, aroMat, x, 0, 0, x > 0.7 ? 3.4 : 2, 3); tubo.rotation.z = 0.98; tubo.position.set(0, 0.42, 0); g.add(tubo);
      for (const z of [-0.24, 0.24]) { const p = pon(BOTE, aroMat, 0.02, 0.12, z, 2, 0.9, g); p.rotation.z = 1.25; } pon(BOTE, aroMat, 0.05, 0.3, 0, 1.7, 0.9, g).rotation.y = Math.PI / 2;
      for (const i of [0, 1, 2]) { const q = pon(BOTE, granadaMat, -0.34, 0.12, -0.24 + i * 0.24, 1.1, 1.55, g); q.rotation.z = Math.PI / 2; pon(BOTE_BOCA, granadaMat, -0.34, 0.36, -0.24 + i * 0.24, 2, 2, g).rotation.z = -Math.PI / 2; pon(BOTE_ARO, aroMat, -0.34, 0.1, -0.24 + i * 0.24, 1.4, 1.65, g).rotation.z = Math.PI / 2; }
      g.position.set(-0.3, 2.72, -0.08); g.traverse((o) => { o.userData = { noHit: true, shared: true }; o.castShadow = true; }); dentro.add(g); m.root.updateMatrixWorld(true); m.root.getObjectByName("mov_torso")?.attach(g);
    } else if (this.kind.key === "smokedrone") {
      const g = new THREE.Group();
      for (const z of [-0.13, 0.13]) {
        const b = new THREE.Mesh(BOTE, boteMat); b.position.set(-0.02, -0.17, z); g.add(b);
        for (const x of [-0.13, 0.11]) { const a = new THREE.Mesh(BOTE_ARO, aroMat); a.position.set(x, -0.17, z); g.add(a); }
        const t = new THREE.Mesh(BOTE_BOCA, aroMat); t.position.set(0.17, -0.17, z); g.add(t);
      }
      g.traverse((o) => { o.userData = { noHit: true, shared: true }; o.castShadow = true; }); dentro.add(g);
    }
  }
  /** Suelta las crías: se quitan del lomo y devuelve cuántas salen (0 si no es una portadora o ya salieron). */
  suelta(): number { if (this.kind.key !== "broodspider" || this.vacia) return 0; this.vacia = true; for (const c of this.crias) c.visible = false; return LOMO.length; }
  private vacia = false;
  /** ¿Aún tiene crías que soltar? (la sala no está limpia hasta que salgan) */ get cargada() { return this.kind.key === "broodspider" && !this.vacia; }
  /** Generador de la campaña: base, columna con aletas de radiador, núcleo que late (cabeza) y antena. */
  private buildPylon() {
    const B = this.body, at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x2a0a04, emissive: 0xff5a2a, emissiveIntensity: 2.2 });
    this.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.35, 8), robotDark), 0, 0.17, 0), B, "body");
    this.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.6, 8), robotMetal), 0, 1.15, 0), B, "body");
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.5), robotPlate); f.position.set(Math.cos(i * Math.PI / 2) * 0.42, 1.1, Math.sin(i * Math.PI / 2) * 0.42); f.rotation.y = -i * Math.PI / 2; this.add(f, B, "limb"); }
    this.add(at(new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), coreMat), 0, 2.15, 0), B, "head");
    this.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), robotDark), 0, 2.7, 0), B, null);
    this.blink = coreMat;
  }
  /** Latido de las luces de los robots, con el destello del aviso de ataque. */
  private pulso(rate: number) { return -0.5 + 0.7 * (0.5 + 0.5 * Math.sin(this.walkT * rate)) + 1.4 * this.warnK; } private aObjetivo = 99;
  /** Animación de los robots con modelo: patas al galope y mordisco, rotores y brazo soldador, anillo y cañón. */
  private animModel(dt: number, moving: number) {
    const m = this.model!, rig = m.rig, P = this.pose, a = this.attackT > 0 ? Math.sin((1 - this.attackT / 0.4) * Math.PI) : 0;
    const rest = (o: THREE.Object3D) => o.userData.rest as { p: THREE.Vector3; r: THREE.Euler };
    if (!this.lights) {
      const ls: { m: THREE.MeshStandardMaterial; base: number }[] = [], seen = new Set<THREE.Material>();
      // (ojos, focos y franjas de luz: los materiales con nombre de luz o que ya brillan)
      m.root.traverse((o) => { const mt = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (mt?.emissive && !seen.has(mt) && (/luz|lente/.test(mt.name) || mt.emissiveIntensity > 1)) { seen.add(mt); ls.push({ m: mt, base: mt.emissiveIntensity }); } });
      this.lights = ls;
    }
    const glow = (k: number) => { for (const l of this.lights!) l.m.emissiveIntensity = this.alive ? l.base * (1 + k) : 0; };
    if (m.humanoid) { this.animHumanoid(moving, a, glow); return; }
    const sh = this.kind.shape;
    if (sh === "hound") {
      // Galope: las patas de delante van juntas (algo desfasadas) y las de detrás, en contra; el lomo cabecea
      // (D5: amplitud y cadencia van con la velocidad real, no es un ciclo fijo acelerado)
      const ps = this.kind.key === "houndblind" ? pounceState(this.leapClock, HOUNDBLIND.wind, HOUNDBLIND.leap) : pounceState(this.leapClock), w = this.walkT * 3.1, A = strideAmp(this.speedNow, 0.45, 0.78, 3, 5.6) * moving;
      const legs = [0, 0.35, Math.PI, Math.PI + 0.35];
      for (let i = 0; i < 4; i++) {
        const leg = rig.get(`mov_pata_${i + 1}`); if (!leg) continue;
        let r = Math.sin(w + legs[i]) * A;
        if (ps.phase === "crouch") r = (i < 2 ? -0.35 : 0.45) * ps.k; // (agachado: patas recogidas)
        else if (ps.phase === "leap") r = i < 2 ? 0.9 : -0.8; // (en el aire: estirado, delante y detrás)
        leg.rotation.z = rest(leg).r.z + r;
      }
      const jaw = rig.get("mov_mandibula");
      if (jaw) jaw.rotation.z = rest(jaw).r.z - (ps.phase !== "none" ? 0.55 : 0.6 * a + 0.05 * Math.sin(this.walkT * 7) * moving);
      P.lean = Math.sin(w * 2) * 0.05 * moving;
      if (ps.phase === "crouch") { P.dip = 0.12 * ps.k; P.lean = 0.12 * ps.k; }
      else if (ps.phase === "leap") { P.dip = -Math.sin(ps.k * Math.PI) * 0.45; P.lean = -0.25 + 0.5 * ps.k; }
      glow(ps.phase === "crouch" ? 2.5 * ps.k : ps.phase === "leap" ? 2 : 0);
    } else if (sh === "repairer") {
      for (let i = 1; i <= 4; i++) { const r = rig.get(`mov_rotor_${i}`); if (r) r.rotation.y += dt * (i % 2 ? 46 : -46); }
      this.beamT = Math.max(0, this.beamT - dt);
      const arm = rig.get("mov_brazo"), on = this.beamT > 0 && this.alive;
      // (curando: el brazo baja hacia el aliado y tiembla al soldar)
      if (arm) { const R = rest(arm).r; arm.rotation.z += ((on ? -0.55 + Math.sin(this.walkT * 30) * 0.05 : R.z) - arm.rotation.z) * Math.min(1, dt * 8); arm.rotation.y = R.y + (on ? Math.sin(this.walkT * 9) * 0.12 : 0); }
      for (const n of ["haz_soldadura", "halo_soldadura", "chispa_haz"]) { const o = rig.get(n); if (o) o.visible = on && (n !== "chispa_haz" || Math.random() < 0.7); }
      P.lean = 0.2 * moving + (on ? 0.12 : 0);
      glow(on ? 0.6 + Math.random() * 0.4 : 0);
    } else if (sh === "gunroller") {
      // Monociclo: la rueda gira con el avance, el cuerpo se inclina para equilibrarse y la torreta apunta
      const wh = rig.get("mov_rueda"); if (wh) wh.rotation.z -= dt * moving * 3.2 / 0.35;
      const tu = rig.get("mov_torreta"); if (tu) tu.rotation.y = rest(tu).r.y + Math.atan2(Math.sin(this.aimYaw - this.group.rotation.y), Math.cos(this.aimYaw - this.group.rotation.y));
      P.lean = 0.14 * moving + Math.sin(this.walkT * 2.3) * 0.03 - 0.1 * a;
      glow(this.charge * 2.5);
    } else if (sh === "bomber") {
      for (let i = 1; i <= 4; i++) { const r = rig.get(`mov_rotor_${i}`); if (r) r.rotation.y += dt * (i % 2 ? 50 : -50); }
      // (tras soltar la carga, la bahía queda vacía hasta que «recarga»)
      this.dropT = Math.max(0, this.dropT - dt);
      for (const [n, o] of rig) if (n.startsWith("carga_")) o.visible = this.dropT <= 0;
      P.lean = 0.18 * moving; P.roll = Math.sin(this.walkT * 0.9) * 0.06;
      glow(this.charge * 2.5);
    } else if (sh === "brote") {
      const G = this.gesto, av = G ? G.aviso : this.windT > 0 && this.windDur > 0 ? 1 - this.windT / this.windDur : 0; this.curaK += ((this.curando ? 1 : 0) - this.curaK) * Math.min(1, dt * 5);
      animaBrote(rig, { t: this.walkT, anda: moving, aviso: Math.min(1, av * 1.6), golpe: G ? G.golpe : a, cura: this.curaK }); glow(av * 2 + this.curaK * (0.8 + 0.5 * Math.sin(this.walkT * 9)));
    } else if (sh === "nodulo") { animaNodulo(rig, this.walkT); glow(0.6 + 0.6 * Math.max(0, Math.sin(this.walkT * 2.4)));
    } else if (sh === "swarmling") {
      // Trípode alterno muy rápido: las patas barren adelante y atrás; el cuerpo vibra
      const w = this.walkT * 6;
      for (let i = 0; i < 8; i++) { const l = rig.get(`mov_pata_${i + 1}`); if (l) l.rotation.y = rest(l).r.y + Math.sin(w + (i % 2 ? Math.PI : 0) + Math.floor(i / 2) * 0.4) * 0.45 * moving; }
      P.dip = -Math.abs(Math.sin(w)) * 0.02 * moving; P.lean = -0.2 * a;
    } else if (sh === "mech") {
      // Pasos pesados: piernas alternas, el cuerpo cae en cada pisada; el torso gira hacia ti (con retraso) y el brazo
      // de la ametralladora tiembla al disparar
      const w = this.walkT * 1.6, A = 0.32 * moving;
      const lr = rig.get("mov_pierna_der"), ll = rig.get("mov_pierna_izq");
      if (lr) lr.rotation.z = rest(lr).r.z + Math.sin(w) * A; if (ll) ll.rotation.z = rest(ll).r.z - Math.sin(w) * A;
      P.dip = Math.abs(Math.cos(w)) * 0.09 * moving; P.roll = Math.sin(w) * 0.025 * moving;
      const to = rig.get("mov_torso");
      if (to) { const want = Math.atan2(Math.sin(this.aimYaw - this.group.rotation.y), Math.cos(this.aimYaw - this.group.rotation.y)); to.rotation.y = turnToward(to.rotation.y, rest(to).r.y + Math.max(-0.9, Math.min(0.9, want)), dt * 1.6); }
      this.fireT = Math.max(0, this.fireT - dt);
      const gun = rig.get("mov_brazo_der"); if (gun) { const R = rest(gun); gun.position.x = R.p.x - (this.fireT > 0 ? 0.04 * Math.abs(Math.sin(this.walkT * 60)) : 0); gun.rotation.z = R.r.z + this.charge * 0.05; }
      const sh2 = rig.get("mov_brazo_izq"); if (sh2) sh2.rotation.z = rest(sh2).r.z + this.salvoK * 0.35;
      glow(this.charge * 2 + this.salvoK * 2);
    } else if (sh === "drone") {
      for (let i = 1; i <= 4; i++) { const r = rig.get(`mov_rotor_${i}`); if (r) r.rotation.y += dt * (i % 2 ? 1 : -1) * (40 - 36 * this.looseW); }
      const can = rig.get("mov_canon"); if (can) can.position.x = rest(can).p.x - 0.05 * a;
      glow(this.pulso(1.5));
    } else if (sh === "spider") {
      // Trípode alterno: delantera y trasera de un lado con la del medio del otro; la pata avanza levantada y empuja apoyada
      const A = strideAmp(this.speedNow, 0.3, 0.55, 2.2, 5), G = strideK(this.speedNow, 2.2, 5);
      for (let i = 0; i < 6; i++) { const l = rig.get(`mov_pata_${i + 1}`); if (!l) continue; const s = i < 3 ? 1 : -1, p = this.walkT * 2.6 + (i % 2 ? Math.PI : 0); l.rotation.y = s * Math.sin(p) * A * moving; l.rotation.x = -s * Math.max(0, Math.cos(p)) * (0.2 + 0.12 * G) * moving; }
      P.dip -= Math.abs(Math.sin(this.walkT * 2.6)) * (0.03 + 0.035 * G) * moving;
      glow(this.pulso(1.5));
    } else if (sh === "roller") {
      const b = rig.get("mov_bola"); if (b) { b.rotation.z -= dt * Math.min(16, Math.max(9 * moving, this.speedNow / 0.37)); b.position.y = rest(b).p.y + Math.abs(Math.sin(this.walkT * 3)) * (0.05 + 0.07 * strideK(this.speedNow, 2.5, 6.5)) * moving; }
      glow(this.pulso(2 + 14 * Math.max(0, 1 - this.aObjetivo / 14))); // (parpadea más rápido cuanto más cerca)
    } else if (sh === "turret") {
      const can = rig.get("mov_canon"); if (can) can.position.x = rest(can).p.x - 0.1 * a;
      glow(this.pulso(1.5));
    } else if (sh === "sentinel") {
      const ring = rig.get("mov_anillo"); if (ring) ring.rotation.y += dt * (1.6 + 6 * this.charge);
      const can = rig.get("mov_canon"); if (can) can.position.x = rest(can).p.x - 0.06 * a + 0.01 * this.charge * Math.sin(this.walkT * 40);
      glow(this.charge * 3);
    } else if (sh === "core") {
      // Pétalos de la coraza: giran en su eje local al abrirse (el núcleo queda al descubierto y vulnerable)
      for (let i = 1; i <= 6; i++) {
        const p = rig.get(`mov_petalo_${i}`);
        // (GLB de Blender, encargo 65: bisagra = eje local X; encargo 65c: 1,70 rad ≈ 97° deja ver el núcleo desde el
        //  suelo a 8/12/16 m —65,8/80/84,3 % de silueta como mínimo— sin que las puntas bajen de 0,35 m; la reserva
        //  procedural gira en Z)
        if (p) { if (this.model?.fromGlb) p.rotation.x = rest(p).r.x + this.openK * 1.70; else p.rotation.z = rest(p).r.z + this.openK * 1.5; }
      }
      // (brilla más al abrirse y mucho más en el aviso de un ataque: `charge` lo pone quien lleva la pelea)
      P.dip = Math.sin(this.walkT * 0.8) * 0.01;
      glow(0.05 + this.openK * 0.18 + (this.invulnerable ? 0 : 0.08) + this.charge * 1);
    } else if (sh === "coremod") {
      // Módulo: el anillo gira alrededor del octaedro y el núcleo de luz late
      const ring = rig.get("mov_anillo"); if (ring) ring.rotation.y += dt * 1.8;
      const aro = rig.get("mov_aro"); if (aro) aro.rotation.z += dt * 1.8; // (GLB de Blender: el aro gira en su eje local Z)
      const nuc = rig.get("mov_nucleo"); if (nuc) nuc.rotation.y -= dt * 0.9;
      glow(0.15 + this.charge * 2.5);
    }
  }
  /**
   * Humanoides de GLB (encargo 72): zancada con muslos, espinillas y brazos; ataque con el brazo (lo que hace
   * `armsH`/`attackT` en el muñeco) y cabeza que mira al jugador. Los giros van siempre por los nodos `mov_*` sobre
   * su pivote: el frente del modelo es +X, así que el paso y los golpes giran en su eje local Z.
   */
  /** Amago antes del golpe cuerpo a cuerpo (s): humanoides sin arma; cada tipo con su ritmo. 0 = golpe instantáneo. */
  private meleeWind(range: number): number {
    if (this.kind.cqc) return CQC[this.kind.key as CqcId].wind;
    if ((!this.model?.humanoid && !humanoidFor(this.kind.key)) || this.kind.gun || range > 2.6) return 0; // (por datos: si su modelo aún no ha cargado, el primer golpe salía sin amago)
    return meleeWindOf(this.kind.key);
  }
  /** Pisada (footwork.ts): pies plantados en el mundo, con la cadera bajando lo que haga falta. */
  readonly footwork = new Footwork(); private legsGeo: LegGeo | null | undefined; private feetW = 0; private coverK = 0;
  private stepFeet(dt: number) {
    const m = this.model; if (!m?.humanoid) return;
    const inner = m.rig.get("mov_muslo_der")?.parent, off = !this.alive || this.ragdolled || (this.fallT >= 0 && (knockPose(this.fallT)?.tilt ?? 0) > 0.12) || this.looseW > 0.02 || this.landW > 0.05 || this.liftT > 0 || !!this.stasisB || !inner;
    if (off) { this.footwork.reset(); this.feetW = 0; return; }
    const g = (this.legsGeo ??= legGeo(m.rig)); if (!g) return;
    // Cubierto y sin nada que disparar todavía (o recargando): se agacha; se asoma medio segundo antes del tiro
    const duck = this.squadHold && this.windT <= 0 && this.attackT <= 0 && ((this.chase?.cd ?? 0) > 0.5 || !this.seesPlayer) ? 1 : 0; this.coverK += (duck - this.coverK) * Math.min(1, dt * 6);
    const s = (this.kind.scale ?? 1), P = this.group.position, aim = this.kind.gun ? this.aimW : 0;
    this.footwork.step(dt, P.x, P.z, this.group.rotation.y, s, g, 0.05 + 0.1 * aim, Math.max((this.kind.gun === "sniper" ? 0.2 : 0.035) * aim, this.coverK * 0.3));
    this.feetW = Math.min(1, this.feetW + dt * 7); this.body.position.y -= this.footwork.dip * s * this.feetW;
    this.body.updateWorldMatrix(true, false); inner.updateWorldMatrix(true, false); poseLegs(this.footwork, m.rig, inner, g, s, P.y, this.feetW);
    // (el resto de la animación —brazos, vaivén— va con el paso real)
    if (Math.hypot(this.footwork.vx, this.footwork.vz) > 0.2) this.walkT = this.footwork.phase * Math.PI * 2 + Math.PI * 1.5;
  }
  /** Cuerpo a cuerpo con arma (cqc.ts): segundos desde el último golpe, número de golpe, carrera suavizada, luz y estela. */
  private golpeT = 99; private golpeN = 0; private correK = 0; private armaLuz: THREE.MeshStandardMaterial | null = null; private estela: Estela | null = null; private estela2: Estela | null = null; private cqcDt = 0;
  /** «aire»: el arma empieza a bajar; «toca»: el golpe ha alcanzado a su objetivo. */ onSwing?: (que: "aire" | "toca") => void;
  /** Se queda clavado tras el golpe: es el momento de responderle. */
  get recovering() { return !!this.kind.cqc && this.golpeT < CQC[this.kind.key as CqcId].recover; }
  private holdCqc(moving: number) {
    const wrist = this.gunWrist!, id = this.kind.key as CqcId, dt = this.cqcDt, suelto = this.fallT >= 0 || this.looseW > 0.02 || this.landW > 0.05;
    this.holdW += ((suelto ? 0 : 1) - this.holdW) * (suelto ? 0.35 : 0.14); if (this.holdW > 0.99) this.holdW = 1;
    this.correK += (Math.min(1, this.speedNow / 2.2) - this.correK) * Math.min(1, dt * 6);
    const r = { wind: this.windT, since: this.golpeT, n: this.golpeN, run: this.correK }, P = CQC[id];
    if (this.holdW < 0.02) { wrist.matrixAutoUpdate = true; if (this.wrist2) this.wrist2.matrixAutoUpdate = true; const t = this.model!.rig.get("mov_torso"), q = t?.userData.rest as { r: THREE.Euler } | undefined; if (t && q) t.rotation.copy(q.r); }
    else { const p = cqcPose(id, r); this.pose.lean = p.lean * 0.5 * this.holdW; this.pose.dip += p.dip * this.holdW; holdMelee(this.model!.rig, wrist, id, p, this.holdW, Math.sin(this.walkT * 2) * moving, this.wrist2); }
    const wk = this.windT > 0 ? 1 - this.windT / P.wind : 0;
    if (this.armaLuz) this.armaLuz.emissiveIntensity = this.alive ? 1.5 + 3.2 * wk + 0.25 * Math.sin(this.walkT * 7 + this.num) : 0.25;
    const corta = this.alive && !suelto && cqcCorta(id, r);
    if (corta && !this.estela && this.group.parent) { this.estela = new Estela(P.color, P.luz ? 0.75 : 0.32); this.group.parent.add(this.estela.mesh); }
    if (this.estela) { wrist.updateWorldMatrix(true, false); this.estela.paso(dt, corta, _gv.set(P.filo[0], 0, 0).applyMatrix4(wrist.matrixWorld), _gt.set(P.filo[1], 0.02, 0).applyMatrix4(wrist.matrixWorld)); }
    const w2 = this.wrist2; if (!w2) return;
    if (corta && !this.estela2 && this.group.parent) { this.estela2 = new Estela(P.color, 0.32); this.group.parent.add(this.estela2.mesh); }
    if (this.estela2) { w2.updateWorldMatrix(true, false); this.estela2.paso(dt, corta, _gv.set(P.filo[0], 0, 0).applyMatrix4(w2.matrixWorld), _gt.set(P.filo[1], 0.02, 0).applyMatrix4(w2.matrixWorld)); }
  }
  /** Postura del arma: quien dispara la lleva siempre a dos manos; quien pega de cerca, solo entre golpe y golpe. */
  private holdWeapon(moving: number) {
    if (this.kind.cqc && this.gunWrist) { this.holdCqc(moving); return; }
    const wrist = this.gunWrist, g = this.held; if (!wrist || !g) return;
    const melee = !this.kind.gun; if (melee && (g.short || this.kind.shield || this.kind.boss)) return;
    const busy = this.fallT >= 0 || this.windT > 0 || this.attackT > 0 || this.looseW > 0.02 || this.landW > 0.05;
    this.holdW += ((busy && (melee || this.looseW > 0.02) ? 0 : 1) - this.holdW) * (busy ? 0.35 : 0.12); if (this.holdW > 0.99) this.holdW = 1;
    if (this.holdW < 0.02) { wrist.matrixAutoUpdate = true; const t = this.model!.rig.get("mov_torso"), r = t?.userData.rest as { r: THREE.Euler } | undefined; if (t && r) t.rotation.copy(r.r); return; }
    const inner = this.model!.rig.get("mov_torso")?.parent; if (!inner) return;
    if (this.hasAim && this.aimW > 0.02) {
      // (desde la boca, no desde el pecho: así el cañón y la bala van en la misma línea)
      inner.updateWorldMatrix(true, false); const to = _gt.copy(this.aimPt).applyMatrix4(_gm.copy(inner.matrixWorld).invert()).sub(this.grip?.muzzle ?? _gv.set(0.5, 1.4, 0)); const yaw = Math.max(-1, Math.min(1, Math.atan2(to.z, to.x))), pit = Math.max(-0.9, Math.min(0.9, Math.atan2(to.y, Math.hypot(to.x, to.z))));
      _gt.set(Math.cos(yaw) * Math.cos(pit), Math.sin(pit), Math.sin(yaw) * Math.cos(pit)); this.aimDir.lerp(_gt, 0.3).normalize();
    }
    const sway = Math.sin(this.walkT * 2) * 0.012 * moving, hitK = hitCurve(this.hitArmT, this.hitArmDur) * this.hitArmK / 0.6;
    const rl = this.reloadT > 0 ? 1 - this.reloadT / this.reloadDur : -1, low = rl >= 0 ? Math.sin(Math.min(1, rl * 1.15) * Math.PI) * 0.45 : 0;
    this.grip = holdGun(this.model!.rig, wrist, g, this.aimDir, this.kind.gun ? this.aimW * (1 - low) : 0, Math.min(1, this.kick), hitK + sway * 6, this.holdW, this.hitArmSide < 0 ? hitK * 0.7 : 0, rl);
  }
  private animHumanoid(moving: number, a: number, glow: (k: number) => void) {
    const rig = this.model!.rig;
    // (04/12: el antebrazo y la espinilla cuelgan ya del brazo y del muslo —enemymodels `wrap`—; sus ángulos de aquí
    //  siguen siendo respecto al cuerpo, así que se les resta el giro del padre: misma pose, pero con el codo unido)
    const PARENT: Record<string, string> = { mov_antebrazo_izq: "mov_brazo_izq", mov_antebrazo_der: "mov_brazo_der", mov_espinilla_izq: "mov_muslo_izq", mov_espinilla_der: "mov_muslo_der" };
    const given = new Map<string, number>();
    const rot = (name: string, dx = 0, dy = 0, dz = 0) => {
      const o = rig.get(name), r = o?.userData.rest as { r: THREE.Euler } | undefined;
      given.set(name, dz); const par = PARENT[name], pdz = par && o?.parent === rig.get(par) ? given.get(par) ?? 0 : 0;
      if (o && r) o.rotation.set(r.r.x + dx, r.r.y + dy, r.r.z + dz - pdz);
    };
    const w = this.walkT, key = this.kind.key, k = this.attackT > 0 ? 1 - this.attackT / 0.4 : 0;
    // Zancada: el muslo alterna adelante/atrás y la rodilla se dobla al llevar la pierna hacia delante (el pie no
    // arrastra); los brazos van en contrafase
    const A = 0.5 * moving, flex = (ph: number) => (Math.max(0, Math.sin(ph + 1.1)) * 0.85 + 0.06) * moving;
    rot("mov_muslo_izq", 0, 0, -Math.sin(w) * A);
    rot("mov_muslo_der", 0, 0, -Math.sin(w + Math.PI) * A);
    rot("mov_espinilla_izq", 0, 0, -flex(w));
    rot("mov_espinilla_der", 0, 0, -flex(w + Math.PI));
    this.pose.dip = Math.abs(Math.cos(w)) * 0.02 * moving; // (el cabeceo: lo justo para que los pies no se hundan)
    let bL = -Math.sin(w) * 0.35 * moving, bR = -Math.sin(w + Math.PI) * 0.35 * moving, fL = 0.25 + 0.15 * moving, fR = 0.25 + 0.15 * moving;
    let up = this.attackT > 0 ? (k < 0.6 ? k / 0.6 : 1 - (k - 0.6) / 0.4) : 0;
    // Amago (0→1 mientras se prepara el golpe): echa el brazo atrás o lo sube; el golpe sale después de un tirón
    const wk = this.windT > 0 && this.windDur > 0 ? 1 - this.windT / this.windDur : 0;
    if (this.windDur > 0 && /^(large|sturdy|boss|warden)$/.test(key)) up = this.windT > 0 ? wk : this.attackT > 0 ? 1 - k : 0;
    if (this.kind.gun) {
      // Con arma: los brazos la sujetan (el retroceso lo da el ataque) y el francotirador se agacha apuntando
      // (la postura va en las piernas: bajar el cuerpo entero hundía la capa del modelo en el suelo)
      // (04/12, «no está apuntando ni agarrando su fusil»: antes lo llevaba 54° hacia arriba). El cañón va por el +X
      // del arma y queda horizontal con el antebrazo derecho colgando recto (0): bajo al andar (~25° hacia el suelo) y
      // encarado cuando te ve y está a tiro, con el codo arriba y la izquierda al guardamanos; cabecea al disparar
      const aw = this.aimW;
      bR = 0.3 + 0.3 * aw; fR = 0.9 + 1.0 * aw;
      bL = 0.55 + 0.1 * aw; fL = 1.2 + 0.5 * aw;
      // (el cañón: ~25° hacia el suelo al andar, horizontal al apuntar; la muñeca resta el ángulo del antebrazo)
      if (this.gunWrist) this.gunWrist.rotation.z = -0.42 * (1 - aw) + 0.16 * a - fR;
      this.pose.lean = -0.06 * a;
      if (this.kind.gun === "sniper" && !moving) {
        this.pose.lean = 0.12;
        rot("mov_muslo_izq", 0, 0, -0.35); rot("mov_espinilla_izq", 0, 0, -0.45);
        rot("mov_muslo_der", 0, 0, 0.35); rot("mov_espinilla_der", 0, 0, -0.7);
      }
    } else if (key === "small") {
      // Pequeños: dos golpes rápidos alternos
      const jab = this.attackT > 0 ? Math.max(0, Math.sin(k * Math.PI * 2)) : 0, jab2 = this.attackT > 0 ? Math.max(0, -Math.sin(k * Math.PI * 2)) : 0;
      bR += 1.6 * jab - 0.5 * wk; bL += 1.6 * jab2 - 0.3 * wk; fR = 0.5 - 0.3 * jab + 0.4 * wk; fL = 0.5 - 0.3 * jab2;
      this.pose.lean = 0.12 * moving + 0.05;
    } else if (/^(large|sturdy|boss|warden)$/.test(key)) {
      // Pesados y jefes: golpe a dos manos por encima de la cabeza (sube y baja de golpe, agachándose al caer)
      bL += 2.6 * up; bR += 2.6 * up; fL = fR = 0.25 - 0.15 * up;
      if (this.attackT > 0 && k > 0.6) this.pose.dip = 0.1 * (1 - (k - 0.6) / 0.4);
      this.pose.roll = Math.sin(w) * 0.08 * moving; this.pose.lean = 0.06;
    } else if (key === "elite") {
      // Élite: guardia alta con el izquierdo y gancho con el derecho
      bL += 0.7; fL = 0.9; bR += 0.7 + 2.0 * a - 0.6 * wk; fR = 0.9 - 0.5 * a + 0.5 * wk;
      this.pose.lean = 0.12; this.pose.roll = -0.12 * a;
    } else if (key === "caster") {
      // Lanzador: los dos brazos al frente al lanzar (balanceo de canalización)
      bL += 0.3 + 1.3 * a; bR += 0.3 + 1.3 * a; fL = fR = 0.35;
      this.pose.dip = Math.sin(w * 0.8) * 0.02;
    } else if (key === "medic") {
      // Médico: se agacha y extiende el brazo al curar
      bR += 1.5 * a; fR = 0.5 - 0.35 * a;
      this.pose.dip = 0.18 * a; this.pose.lean = 0.15 * a;
    } else if (key === "guardian") {
      // Guardián: carga con el escudo por delante
      this.pose.lean = 0.05 + 0.2 * a - 0.12 * wk; if (a > 0) this.pushOff.z += a * 0.01; this.pose.roll = Math.sin(w) * 0.05 * moving;
      bL += 0.8; fL = 1.2; bR += 1.2 * a;
    } else {
      // Resto (básicos, artilleros, comandante…): puñetazo con el brazo derecho, algo echado hacia delante
      bR += 1.7 * a - 0.7 * wk; fR = 0.55 - 0.4 * a + 0.6 * wk; this.pose.lean -= 0.08 * wk;
      if (a > 0) this.pushOff.z += a * 0.004;
      if (key === "glitch") bL += (Math.random() < 0.08 ? (Math.random() - 0.5) * 1.2 : 0) + 1.5 * a;
      if (key === "commander") this.pose.roll = Math.sin(w) * 0.04 * moving;
    }
    // Golpe encajado: el brazo del lado del disparo se sacude y el codo cede (el cuerpo lo cuenta, sin destellos); la
    // pierna alcanzada flexiona y el cuerpo cojea un paso.
    const hitJ = hitCurve(this.hitArmT, this.hitArmDur) * this.hitArmK;
    if (hitJ > 0) { if (this.hitArmSide > 0) { bR -= hitJ; fR += hitJ * 0.45; } else { bL -= hitJ; fL += hitJ * 0.45; } }
    const limpK = hitCurve(this.limpT, this.limpDur) * (1 + this.limpK);
    if (limpK > 0) {
      if (this.limpSide < 0) { rot("mov_muslo_izq", 0, 0, -0.24 * limpK); rot("mov_espinilla_izq", 0, 0, -0.6 * limpK); }
      else { rot("mov_muslo_der", 0, 0, -0.24 * limpK); rot("mov_espinilla_der", 0, 0, -0.6 * limpK); }
    }
    rot("mov_brazo_izq", 0, 0, bL); rot("mov_brazo_der", 0, 0, bR);
    rot("mov_antebrazo_izq", 0, 0, fL); rot("mov_antebrazo_der", 0, 0, fR);
    this.holdWeapon(moving);
    // Cabeza: mira al jugador mientras le persigue; el cabezazo de los impactos la echa hacia atrás
    const rel = this.chase ? Math.atan2(Math.sin(this.aimYaw - this.group.rotation.y), Math.cos(this.aimYaw - this.group.rotation.y)) : 0;
    rot("mov_cabeza", this.headKick * 0.8 - this.snap.y, Math.max(-0.8, Math.min(0.8, rel * 0.8)), this.snap.x);
    // Ingravidez: cada extremidad cuelga y se mece a su ritmo; al caer suben por inercia, y al aterrizar dobla las rodillas
    if (this.looseW > 0 || this.landW > 0) {
      const t = this.looseT, u = this.looseW, d = this.dropW, f = this.landW * this.landW;
      const mix = (name: string, dx: number, dz: number, crouch: number) => {
        const o = rig.get(name), r = o?.userData.rest as { r: THREE.Euler } | undefined;
        if (!o || !r) return;
        given.set(name, dz); const par = PARENT[name]; if (par && o.parent === rig.get(par)) dz -= given.get(par) ?? 0;
        o.rotation.x += (r.r.x + dx - o.rotation.x) * u; o.rotation.y += (r.r.y - o.rotation.y) * u; o.rotation.z += (r.r.z + dz - o.rotation.z) * u + crouch * f;
      };
      const s = (w: number, ph: number, k: number) => Math.sin(t * w + ph) * k;
      mix("mov_muslo_izq", s(0.9, 0.4, 0.1), 0.35 + s(1.1, 0, 0.22) + 0.35 * d, 0.55); mix("mov_muslo_der", s(0.8, 2, 0.1), 0.05 + s(1.3, 1.9, 0.22) + 0.5 * d, 0.35);
      mix("mov_espinilla_izq", 0, -0.85 + s(1.4, 0.8, 0.2) + 0.3 * d, -0.8); mix("mov_espinilla_der", 0, -0.55 + s(1.2, 2.7, 0.25) + 0.2 * d, -0.65);
      mix("mov_brazo_izq", s(0.7, 1, 0.18) - 0.3, 0.75 + s(1, 2.2, 0.28) + 1.3 * d, -0.3); mix("mov_brazo_der", s(0.8, 3, 0.18) + 0.3, 0.5 + s(1.2, 0.6, 0.28) + 1.4 * d, -0.3);
      mix("mov_antebrazo_izq", 0, 0.6 + s(1.5, 1.4, 0.2), 0); mix("mov_antebrazo_der", 0, 0.75 + s(1.3, 3.1, 0.2), 0);
      mix("mov_cabeza", s(0.8, 0.9, 0.12), 0.3 + s(0.9, 0, 0.15) - 0.55 * d, -0.3);
      this.pose.lean += (-0.32 + s(0.8, 1.5, 0.12) + 0.5 * d) * u + 0.22 * f; this.pose.roll += s(0.6, 0.3, 0.14) * u; this.pose.dip += 0.17 * f;
    }
    glow(Math.max(a * 1.5, wk * 1.6)); // (el visor aviva al atacar, como las luces de los robots; también avisa del amago)
  }
  private buildRobot(shape: Shape) {
    if (isModelShape(shape as string)) { this.useModel(enemyModelNow(shape as ModelShape), false); return; }
    if (shape === "pylon") { this.buildPylon(); return; }
    const m24 = isRobotShape(shape as string) ? robotModelNow(shape as ModelShape) : null; if (m24) { this.useModel(m24, false); return; }
    const B = this.body, box = (w: number, h: number, d: number, m: THREE.Material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    const cyl = (r0: number, r1: number, h: number, m: THREE.Material, n = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), m);
    const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x220806, emissive: shape === "drone" ? 0x3fd0ff : 0xff3a1e, emissiveIntensity: 1.6 });
    if (shape === "drone") {
      // Dron: cuerpo achatado, cuatro brazos con rotores y un ojo-cámara (punto débil) delante; cañón debajo
      const hull = this.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 10), robotPlate), 0, 0, 0), B, "body"); hull.scale.set(1, 0.5, 1.1);
      this.add(at(box(0.5, 0.08, 0.5, robotMetal), 0, -0.06, 0), B, "body");
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * Math.PI) / 2, arm = box(0.5, 0.05, 0.07, robotMetal); arm.position.set(Math.cos(a) * 0.36, 0.02, Math.sin(a) * 0.36); arm.rotation.y = -a; this.add(arm, B, "limb");
        const hub = at(new THREE.Group(), Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6); B.add(hub);
        this.add(cyl(0.05, 0.05, 0.08, robotMetal), hub, "limb");
        const blade = box(0.42, 0.012, 0.05, robotDark); blade.position.y = 0.05; hub.add(blade); const b2 = blade.clone(); b2.rotation.y = Math.PI / 2; hub.add(b2); this.rotors.push(hub);
      }
      this.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), eyeMat), 0, -0.02, 0.33), B, "head");
      this.add(at(cyl(0.035, 0.035, 0.3, robotDark).rotateX(Math.PI / 2), 0, -0.16, 0.18), B, "body");
    } else if (shape === "spider") {
      // Araña robot: abdomen y cabeza con dos ojos rojos (punto débil), seis patas articuladas que dan pasos
      const sh = spiderShell();
      for (const [g, m] of [[sh.plate, spiderPlate], [sh.metal, robotMetal], [sh.dark, robotDark]] as const) this.add(new THREE.Mesh(g, m), B, "body");
      B.add(new THREE.Mesh(sh.glow, eyeMat));
      const head = this.add(at(box(0.22, 0.15, 0.18, robotDark), 0, 0.58, 0.44), B, "head");
      // (visor continuo en lugar de dos ojos)
      this.add(at(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.02), eyeMat), 0, 0.02, 0.095), head, "head");
      for (let i = 0; i < 6; i++) {
        const side = i < 3 ? -1 : 1, k = i % 3, g = at(new THREE.Group(), side * 0.2, 0.58, 0.28 - k * 0.24); g.rotation.y = side * (0.5 - k * 0.5) * -1; B.add(g);
        const upper = new THREE.Group(); upper.rotation.z = side * 0.6; g.add(upper); // (muslo hacia arriba y afuera)
        const seg1 = box(0.42, 0.075, 0.075, robotMetal); seg1.position.x = side * 0.21; this.add(seg1, upper, "limb");
        const knee = at(new THREE.Group(), side * 0.42, 0, 0); upper.add(knee); knee.rotation.z = -side * 1.85; // (y la tibia baja hasta el suelo)
        this.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), robotMetal), 0, 0, 0), knee, "limb");
        const seg2 = box(0.86, 0.06, 0.06, robotDark); seg2.position.x = side * 0.43; this.add(seg2, knee, "limb");
        const foot = at(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 6), robotMetal), side * 0.88, 0, 0); foot.rotation.z = side * Math.PI / 2; this.add(foot, knee, "limb");
        g.userData.y0 = g.rotation.y; this.spiderLegs.push({ g, ph: (k + (side > 0 ? 1 : 0)) % 2 ? Math.PI : 0, side });
      }
      this.blink = eyeMat;
    } else if (shape === "roller") {
      // Kamikaze: bola rodante con una banda de luz que parpadea más rápido al acercarse y explota
      const ball = at(new THREE.Group(), 0, 0.4, 0); B.add(ball); this.rollBall = ball;
      this.add(new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), robotPlate), ball, "body");
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.04, 6, 24), eyeMat); this.add(band, ball, "head");
      const band2 = new THREE.Mesh(band.geometry, eyeMat); band2.rotation.y = Math.PI / 2; this.add(band2, ball, "head");
      this.blink = eyeMat;
    } else {
      // Torreta (E09): placa de base con tres patas y zapatas, columna con anillo giratorio, cabeza blindada con dos
      // cañones (tubo, freno de boca y tambor de munición a cada lado) y el núcleo trasero brillante (punto débil,
      // triple daño). Materiales de siempre de los robots; piezas que sobresalen, zonas de impacto de siempre.
      this.add(at(cyl(0.34, 0.4, 0.08, robotDark, 8), 0, 0.04, 0), B, "body");
      // Patas: cada una cuelga de un pivote en la columna y baja recta hasta su zapata (antes el tercer pie quedaba
      // torcido, porque la inclinación se aplicaba en el eje del mundo y no en el de la pata)
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2, leg = at(new THREE.Group(), 0, 0.5, 0); leg.rotation.y = a; B.add(leg);
        const run = 0.5, drop = 0.47, len = Math.hypot(run, drop);
        this.add(at(box(0.08, 0.08, len, robotMetal), 0, -drop / 2, run / 2), leg, "limb").rotation.x = Math.atan2(drop, run);
        this.add(at(box(0.2, 0.06, 0.2, robotDark), 0, -0.47, run), leg, "limb");
      }
      this.add(at(cyl(0.17, 0.2, 0.14, robotDark, 12), 0, 0.5, 0), B, "body");
      this.add(at(cyl(0.12, 0.16, 0.6, robotMetal), 0, 0.75, 0), B, "body");
      this.add(at(cyl(0.19, 0.19, 0.06, robotDark, 16), 0, 1.02, 0), B, "body");
      const head = at(new THREE.Group(), 0, 1.15, 0); B.add(head); this.turretHead = head;
      this.add(box(0.55, 0.36, 0.6, robotPlate), head, "body");
      this.add(at(box(0.6, 0.05, 0.5, robotDark), 0, 0.2, -0.03), head, "body");
      for (const s of [-1, 1]) {
        this.add(at(box(0.04, 0.26, 0.34, robotMetal), s * 0.3, 0, 0.1), head, "body"); // (mejillas)
        this.add(at(cyl(0.11, 0.11, 0.14, robotDark, 12).rotateZ(Math.PI / 2), s * 0.36, -0.03, -0.06), head, "body"); // (tambor)
      }
      for (const x of [-0.12, 0.12]) {
        // (cañón: el pivote queda en z = 0,55, que es lo que retrocede al disparar `animRobot`)
        const gun = at(new THREE.Group(), x, 0, 0.55); head.add(gun);
        this.add(cyl(0.04, 0.045, 0.6, robotDark).rotateX(Math.PI / 2), gun, "body");
        this.add(at(cyl(0.062, 0.062, 0.07, robotMetal, 12).rotateX(Math.PI / 2), 0, 0, 0.3), gun, "body"); // (freno de boca)
        this.add(at(box(0.075, 0.075, 0.3, robotMetal), 0, 0, -0.1), gun, "body"); // (camisa del cañón)
      }
      this.add(at(box(0.36, 0.06, 0.04, eyeMat), 0, 0.1, 0.31), head, null);
      this.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 16), robotMetal), 0, 0, -0.3), head, "body"); // (aro del núcleo)
      const coreMat = new THREE.MeshStandardMaterial({ color: 0x062026, emissive: 0x3fd0d8, emissiveIntensity: 1.8 });
      this.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), coreMat), 0, 0, -0.32), head, "head");
      this.add(at(cyl(0.008, 0.008, 0.34, robotMetal, 6), -0.22, 0.38, -0.22), head, null); // (antena)
      this.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), eyeMat), -0.22, 0.56, -0.22), head, null);
    }
  }
  /** Postura extra de este fotograma (inclinación, agachado, alabeo) que suma cada estilo de animación. */
  private pose = { lean: 0, dip: 0, roll: 0 }; private cmdT = 3 + Math.random() * 4;
  /**
   * Animación propia de cada tipo: cómo anda y cómo ataca (attackT se pone a 0,4 s en cada ataque).
   * Pequeños: corren encorvados y lanzan dos golpes rápidos. Grandes, resistentes y jefes: andar pesado de lado a lado
   * y golpe con los dos brazos por encima de la cabeza. Élite: guardia alta, se mueve de lado y gancho. Lanzador: los
   * dos brazos al frente al lanzar. Médico: se agacha y extiende el brazo al curar. Comandante: señala al frente de vez
   * en cuando. Fallo: brazos con tics. Tirador: retroceso del arma. Francotirador: agachado al apuntar. Guardián: carga
   * con el escudo. Robots: el dron se inclina y retrocede al disparar, la bola bota, la torreta retrocede, la araña salta.
   */
  private animStyle(dt: number, moving: number) {
    const P = this.pose; P.lean = P.dip = P.roll = 0; P.lean = this.huntch;
    this.orbsK.forEach((o, i) => { o.position.y += Math.sin(this.walkT * 1.5 + i) * 0.002; o.rotation.y += dt * 2; });
    this.attackT = Math.max(0, this.attackT - dt); this.cqcDt = dt;
    const k = this.attackT > 0 ? 1 - this.attackT / 0.4 : 0, a = this.attackT > 0 ? Math.sin(k * Math.PI) : 0, key = this.kind.key;
    if (!this.alive) return;
    const arms = this.armsH, ease = (m: THREE.Object3D, x: number, z: number | null, r: number) => { m.rotation.x += (x - m.rotation.x) * Math.min(1, dt * r); if (z != null) m.rotation.z += (z - m.rotation.z) * Math.min(1, dt * r); };
    const w = this.walkT;
    if (this.kind.shape === "drone") { P.lean = 0.22 * moving - 0.25 * a; }
    else if (this.kind.shape === "roller" && this.rollBall) this.rollBall.position.y = 0.4 + Math.abs(Math.sin(w * 3)) * (0.05 + 0.07 * strideK(this.speedNow, 2.5, 6.5)) * moving;
    else if (this.kind.shape === "turret" && this.turretHead) this.turretHead.position.y = 1.15 - 0.03 * a, this.turretHead.children.forEach((c) => { if (c.position.z > 0.4) c.position.z = 0.55 - 0.12 * a; });
    else if (this.kind.shape === "spider") { if (this.pounceT > 0) P.dip = -Math.sin((1 - this.pounceT / 0.35) * Math.PI) * 0.5; P.lean = -0.15 * a; }
    if (!arms.length) return;
    const [L, R] = arms;
    if (this.kind.gun) {
      // Soldados con arma: retroceso al disparar; el francotirador se agacha cuando está parado apuntando
      P.lean = -0.06 * a;
      if (this.kind.gun === "sniper" && !moving) { P.dip = 0.28; P.lean += 0.12; this.legs.forEach((l, i) => (l.rotation.x = i ? 0.9 : -0.3)); }
      return;
    }
    if (this.kind.shield) { P.lean = 0.05 + 0.2 * a; if (a > 0) this.pushOff.z += a * 0.01; P.roll = Math.sin(w) * 0.05 * moving; return; } // (carga con el escudo)
    switch (key) {
      case "small": {
        P.lean = 0.12 * moving + 0.05;
        const jab = this.attackT > 0 ? Math.max(0, Math.sin(k * Math.PI * 2)) : 0, jab2 = this.attackT > 0 ? Math.max(0, -Math.sin(k * Math.PI * 2)) : 0;
        ease(L, Math.sin(w) * 0.45 * moving - 1.6 * jab2 - 0.15, null, 16); ease(R, -Math.sin(w) * 0.45 * moving - 1.6 * jab - 0.15, null, 16);
        break;
      }
      case "large": case "sturdy": case "boss": case "warden": {
        P.roll = Math.sin(w) * 0.08 * moving; P.lean = 0.06;
        // Golpe a dos manos: sube (60 %) y baja de golpe (agachándose al caer)
        const up = this.attackT > 0 ? (k < 0.6 ? k / 0.6 : 1 - (k - 0.6) / 0.4) : 0;
        if (this.attackT > 0 && k > 0.6) P.dip = 0.1 * (1 - (k - 0.6) / 0.4);
        ease(L, Math.sin(w) * 0.3 * moving - 2.8 * up, 0.18, 10); ease(R, -Math.sin(w) * 0.3 * moving - 2.8 * up, -0.18, 10);
        break;
      }
      case "elite": {
        P.lean = 0.12; this.pushOff.x += Math.sin(w * 0.45) * 0.003 * moving; // (se mueve de lado mientras avanza)
        ease(L, -0.7 + Math.sin(w) * 0.2 * moving, 0.4, 12); ease(R, -0.7 - 2.0 * a, -0.4 + 0.5 * a, 16); P.roll = -0.12 * a;
        break;
      }
      case "caster": {
        P.dip = Math.sin(w * 0.8) * 0.03; // (balanceo de canalización)
        // Amago del lanzamiento: recoge los brazos un momento antes de soltar la esfera (aviso, se puede esquivar)
        const wk = this.windT > 0 && this.windDur > 0 ? 1 - this.windT / this.windDur : 0;
        ease(L, -0.3 - 1.3 * a + 0.8 * wk, 0.25 - 0.2 * a, 12); ease(R, -0.3 - 1.3 * a + 0.8 * wk, -0.25 + 0.2 * a, 12);
        break;
      }
      case "medic": {
        const healing = this.attackT > 0 ? 1 : 0;
        P.dip = 0.18 * healing; P.lean = 0.15 * healing;
        ease(L, Math.sin(w) * 0.4 * moving, null, 10); ease(R, healing ? -1.5 : -Math.sin(w) * 0.4 * moving, null, 12);
        break;
      }
      case "commander": {
        this.cmdT -= dt; const point = this.cmdT < 1 ? Math.sin(Math.max(0, this.cmdT) * Math.PI) : 0; if (this.cmdT <= 0) this.cmdT = 5 + Math.random() * 4;
        P.lean = 0.04; P.roll = Math.sin(w) * 0.04 * moving;
        ease(L, Math.sin(w) * 0.35 * moving, null, 10); ease(R, -Math.sin(w) * 0.35 * moving - 1.6 * point - 1.9 * a, null, 12);
        break;
      }
      case "glitch": {
        const tic = () => (Math.random() < 0.08 ? (Math.random() - 0.5) * 2 : 0);
        ease(L, Math.sin(w) * 0.5 * moving + tic() - 1.5 * a, null, 20); ease(R, -Math.sin(w) * 0.5 * moving + tic() - 1.5 * a, null, 20); P.roll = (Math.random() < 0.05 ? (Math.random() - 0.5) * 0.3 : 0);
        break;
      }
      default: {
        ease(L, Math.sin(w) * 0.45 * moving, null, 10); ease(R, -Math.sin(w) * 0.45 * moving - 1.7 * a, null, 14);
        if (a > 0) this.pushOff.z += a * 0.004; // (se echa hacia delante al golpear)
      }
    }
  }
  /**
   * Volumen de soldado de la simulación (como las referencias): casco grande con visor estrecho, hombreras
   * redondeadas, peto y espaldar gruesos, mochila grande con cables, muslos y antebrazos acolchados. Solo estética.
   */
  private bulkUp(kind: Kind) {
    // (armadura del color de cada enemigo, algo más oscura: así no se pierde lo que distingue a cada uno)
    const tone = new THREE.Color(this.look?.suit ?? 0x5a6470);
    const B = this.body, arm = new THREE.MeshStandardMaterial({ color: tone.clone().multiplyScalar(0.75), roughness: 0.55, metalness: 0.35 }), dark = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.7 });
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, parent: THREE.Object3D = B) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; parent.add(o); return o; };
    // Casco grande que envuelve la cabeza (el visor del casco base queda delante)
    add(new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.7), arm, 0, 2.12, -0.02, 1, 0.95, 1.1);
    add(new THREE.BoxGeometry(0.34, 0.08, 0.3), dark, 0, 2.02, -0.02);
    // Visor estrecho y luminoso delante del casco grande
    { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 20, 1, true, -0.8, 1.6), new THREE.MeshStandardMaterial({ color: 0x220806, emissive: VISOR[kind.key] ?? 0xff3a1e, emissiveIntensity: 2, side: THREE.DoubleSide })); v.position.set(0, 2.14, -0.02); v.scale.set(1, 1, 1.1); B.add(v); }
    // Hombreras redondeadas
    for (const x of [-0.34, 0.34]) add(new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), arm, x, 1.86, 0, 1.15, 0.9, 1.2);
    // Peto y espaldar gruesos, con faja
    add(new THREE.BoxGeometry(0.52, 0.42, 0.12), arm, 0, 1.7, 0.17); add(new THREE.BoxGeometry(0.5, 0.42, 0.1), arm, 0, 1.72, -0.18);
    add(new THREE.CylinderGeometry(0.22, 0.24, 0.16, 12), dark, 0, 1.36, 0, 1.15, 1, 0.85);
    // Mochila grande con cables que bajan a la cintura
    add(new THREE.BoxGeometry(0.42, 0.5, 0.22), dark, 0, 1.74, -0.34);
    for (const x of [-0.14, 0.14]) { const c = add(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), dark, x, 1.44, -0.3); c.rotation.x = 0.25; }
    // Muslos acolchados (cuelgan de la cadera de cada pierna)
    for (const hip of this.legs) add(new THREE.BoxGeometry(0.17, 0.3, 0.19), arm, 0, -0.22, 0.01, 1, 1, 1, hip);
    // Leve encorvamiento de combate
    this.huntch = 0.08;
  }
  /** Inclinación base hacia delante (soldados acorazados). */ private huntch = 0;
  /** Rasgos propios de cada tipo de humanoide, para reconocerlo de lejos por su silueta (solo estética). */
  private dressKind(kind: Kind) {
    const k = kind.key, B = this.body;
    const M = (c: number, e = 0, ei = 1.4) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.3, emissive: e, emissiveIntensity: e ? ei : 0 });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rx = 0, rz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; B.add(o); return o; };
    const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, m: THREE.Material, seg = 12) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(x, y, z); o.castShadow = true; B.add(o); return o; };
    const glow = (c: number) => M(0x101010, c, 2);
    switch (k) {
      case "small": { // explorador: antenas y visor amarillo
        for (const x of [-0.07, 0.07]) { cyl(0.008, 0.008, 0.28, x, 2.4, -0.04, M(0x30343a)); cyl(0.022, 0.022, 0.03, x, 2.55, -0.04, glow(0xffd040)); }
        box(0.24, 0.05, 0.05, 0, 2.16, 0.15, glow(0xffd040));
        break;
      }
      case "large": case "sturdy": { // pesado: hombreras enormes y peto grueso
        const pm = M(0x4a4e56);
        for (const x of [-0.36, 0.36]) { box(0.3, 0.16, 0.36, x, 1.98, 0, pm, 0, -Math.sign(x) * 0.3); box(0.26, 0.04, 0.32, x, 2.07, 0, glow(0xff7a2a), 0, -Math.sign(x) * 0.3); }
        box(0.56, 0.44, 0.14, 0, 1.68, 0.2, pm); box(0.3, 0.05, 0.02, 0, 1.78, 0.275, glow(0xff7a2a));
        break;
      }
      case "elite": { // élite: cresta y capa
        box(0.03, 0.14, 0.26, 0, 2.33, -0.02, glow(0xff2a6a));
        const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.95), new THREE.MeshStandardMaterial({ color: 0x5a0f22, side: THREE.DoubleSide, roughness: 0.9 })); cape.position.set(0, 1.45, -0.31); cape.rotation.x = 0.12; B.add(cape);
        break;
      }
      case "caster": { // lanzador: capucha, túnica y esferas flotando junto a las manos
        const robe = M(0x23304a);
        cyl(0.17, 0.11, 0.3, 0, 2.27, -0.03, robe, 10).rotation.x = -0.25;
        cyl(0.22, 0.34, 0.55, 0, 1.08, 0, robe, 12);
        for (const x of [-0.42, 0.42]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glow(0x8fd8ff)); o.position.set(x, 1.3, 0.2); B.add(o); this.orbsK.push(o); }
        break;
      }
      case "medic": { // médico: cruces verdes y botiquín
        const g = glow(0x4aff9a);
        for (const z of [0.205, -0.3]) { box(0.16, 0.05, 0.02, 0, 1.7, z, g); box(0.05, 0.16, 0.02, 0, 1.7, z, g); }
        box(0.18, 0.14, 0.12, 0.26, 1.34, 0.06, M(0xe8e8e8)); box(0.08, 0.025, 0.125, 0.26, 1.34, 0.06, M(0xd02a2a));
        break;
      }
      case "commander": { // comandante: penacho, estandarte y banda roja
        box(0.04, 0.22, 0.12, 0, 2.38, 0, glow(0xffb040));
        cyl(0.012, 0.012, 1.0, 0.12, 2.2, -0.3, M(0x30343a), 6);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), new THREE.MeshStandardMaterial({ color: 0xc8402e, side: THREE.DoubleSide, emissive: 0x401008 })); flag.position.set(0.3, 2.55, -0.3); B.add(flag);
        box(0.08, 0.6, 0.02, 0, 1.6, 0.215, M(0xc8402e), 0, 0.6);
        break;
      }
      case "gunner": { // artillero: cinta de munición cruzada
        box(0.07, 0.62, 0.025, 0, 1.64, 0.215, M(0xb08a3a, 0x201000, 0.5), 0, -0.65);
        break;
      }
      case "sniper": { // francotirador: capa de camuflaje y antena larga
        const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.8), new THREE.MeshStandardMaterial({ color: 0x3a4a2a, side: THREE.DoubleSide, roughness: 1 })); cape.position.set(0, 1.62, -0.33); cape.rotation.x = 0.2; B.add(cape);
        cyl(0.006, 0.006, 0.7, -0.12, 2.15, -0.3, M(0x202020), 5);
        break;
      }
      case "glitch": { // fallo de código: fragmentos luminosos alrededor
        const g = glow(0x3fd0ff);
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const o = box(0.06, 0.06, 0.06, Math.cos(a) * 0.45, 1.3 + (i % 3) * 0.35, Math.sin(a) * 0.45, g); this.orbsK.push(o); }
        break;
      }
      case "boss": case "warden": { // jefes: corona de pinchos
        const g = glow(0xff4a3a);
        for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const o = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 6), g); o.position.set(Math.sin(a) * 0.14, 2.32, Math.cos(a) * 0.15); B.add(o); }
        break;
      }
    }
  }
  /** Esferas y fragmentos que orbitan (lanzador y fallo de código). */ private orbsK: THREE.Object3D[] = [];
  /** Animación de los robots: rotores, pasos de la araña, bola que rueda, torreta que apunta, luz que parpadea. */
  private animRobot(dt: number, moving: number, toTarget: number) {
    this.aObjetivo = toTarget;
    for (const r of this.rotors) r.rotation.y += dt * (40 - 36 * this.looseW); // (en estasis se frenan)
    if (this.flyY && this.alive && this.liftT <= 0 && !this.stasisB) {
      // (rodea las losas de balcones y puentes por debajo o por encima: dentro no le llegaban las balas)
      if ((this.flyT -= dt) <= 0) { this.flyT = 0.2; this.flyGoal = clearFlight(this.group.position.x, this.group.position.z, this.flyY, this.eyeY); }
      this.flyNow += Math.max(-3 * dt, Math.min(3 * dt, this.flyGoal - this.flyNow)); this.group.position.y = this.flyNow + Math.sin(this.walkT * 0.7) * 0.18;
    }
    // Patas en trípode alterno: cada pata avanza levantada y apoya hacia atrás; el cuerpo se balancea un poco
    // (D5: zancada y rebote crecen con la velocidad real del spider; la bola del rodante gira según m/s, no fijo)
    const legA = strideAmp(this.speedNow, 0.3, 0.55, 2.2, 5), gallop = strideK(this.speedNow, 2.2, 5);
    for (const l of this.spiderLegs) { const p = this.walkT * 2.6 + l.ph; l.g.rotation.y = l.g.userData.y0 + Math.sin(p) * legA * moving; l.g.rotation.z = Math.max(0, Math.cos(p)) * (0.25 + 0.15 * gallop) * moving * l.side; }
    if (this.spiderLegs.length) this.body.position.y += Math.abs(Math.sin(this.walkT * 2.6)) * (0.03 + 0.035 * gallop) * moving;
    if (this.rollBall) this.rollBall.rotation.x += dt * Math.min(16, Math.max(9 * moving, this.speedNow / 0.4));
    if (this.blink) { const rate = this.kind.shape === "roller" ? 2 + 14 * Math.max(0, 1 - toTarget / 14) : 1.5; this.blink.emissiveIntensity = this.alive ? 0.8 + 1.4 * (0.5 + 0.5 * Math.sin(this.walkT * rate)) + 2.2 * this.warnK : 0; }
  }

  /** Aura del centinela: ¿hay otro centinela vivo a menos de SENTINEL_GUARD_RADIUS en planta? El propio centinela no se protege con su aura. */
  private guardedBySentinel(): boolean {
    const p = this.group.position;
    for (const s of SENTINELS) {
      if (s === this || !s.alive || s.gone) continue;
      const q = s.group.position, dx = p.x - q.x, dz = p.z - q.z;
      if (dx * dx + dz * dz < SENTINEL_GUARD_RADIUS * SENTINEL_GUARD_RADIUS) return true;
    }
    return false;
  }
  /** Aplica daño a las capas, de fuera adentro (hoy, solo vida). Devuelve el daño infligido. */
  damage(amount: number, element: Element, crit: boolean, at: THREE.Vector3): number {
    this.guardedHit = false;
    if (!this.alive) return 0;
    // (núcleo cerrado: la bala rebota, chispa y ni número de daño ni vida; el escudo del guardián usa la zona «shield»)
    if (this.invulnerable) { this.flash = 0.06; return 0; }
    if (this.phaseT > 0) return 0; // (fallo de código saltando: las balas lo atraviesan)
    this.flash = 0.08;
    // Barra visible tras el daño: jefe 12 s; élites, resistentes y grandes 9 s; el resto 5 s (luego se desvanece)
    this.engagedT = this.kind.boss ? 12 : /^(elite|sturdy|large)$/.test(this.kind.key) ? 9 : 5;
    const guarded = this.guardedBySentinel(); this.guardedHit = guarded;
    let left = amount * (this.vulnT > 0 ? this.vuln : 1) * (guarded ? SENTINEL_GUARD_MULT : 1), dealt = 0; this.lagHold = 0.4;
    if (this.domeShield > 0) { const ab = domeAbsorb(left, this.domeShield); this.domeShield = ab.shield; left = ab.health; } // (cúpula del sanitario, fase 2)
    for (const layer of this.layers) { if (left <= 0) break; const d = Math.min(layer.value, left); layer.value -= d; left -= d; dealt += d; }
    if (dealt > 0) this.tranquilo = 0;
    if (dealt > 0) { const color = this.goteando ? "#d8483c" : element ? ELEMENT_COLOR[element] : crit ? tone("crit") : "#ffffff"; this.onDamage(this, dealt, color, crit, at); }
    if (this.health <= 0) this.die(element, at);
    return dealt;
  }

  /** Estados: el fuego quema unos segundos (se renueva, no se apila); la descarga aturde un instante. */
  applyStatus(el: Element, hitDamage: number) {
    if (el === "fuego") { this.burnT = 3; this.burnDps = Math.min(BURN_DPS_CAP, Math.max(this.burnDps, hitDamage * 0.25)); }
    if (el === "electrico") this.stunT = Math.max(this.stunT, 0.3);
  }

  /**
   * Saca al enemigo de las cajas sólidas del nivel (paredes, coberturas y atrezo con colisión): si su círculo ha
   * quedado dentro de una, lo proyecta a la cara más cercana. Se llama tras moverlo hacia el objetivo porque el
   * avance es directo, sin física propia: sin esto se metían en los muros y acababan fuera del mapa.
   */
  private navT = Math.random() * 0.4; private navPt: P2 | null = null;
  /**
   * Dirección (unitaria) para ir hacia `to` (vector relativo) sin quedarse empujando una caja: si la recta está tapada,
   * apunta al siguiente punto del rodeo (enemypath.ts). El camino se revisa cada 0,4–0,6 s, desfasado entre enemigos.
   */
  private steer(to: THREE.Vector3, dt: number): THREE.Vector3 {
    const p = this.group.position, sc = this.kind.scale ?? 1;
    this.navT -= dt;
    if (this.navPt && Math.hypot(this.navPt.x - p.x, this.navPt.z - p.z) < 0.25) this.navT = 0;
    if (this.navT <= 0) { this.navT = 0.4 + Math.random() * 0.2; this.navPt = enemyGround.nav ? enemyGround.nav(p, { x: p.x + to.x, z: p.z + to.z }) : detour(p, { x: p.x + to.x, z: p.z + to.z }, blockers(), 0.32 * sc, p.y, 1.5 * sc); }
    return (this.navPt ? new THREE.Vector3(this.navPt.x - p.x, 0, this.navPt.z - p.z) : to.clone().setY(0)).normalize();
  }
  private quieto = new THREE.Vector3(NaN); private quietoN = 0; private quietoT = 0;
  private unstick() { if (this.ajeno) return; // (lo mueve otro: el Purgador lleva su propio paso)
   
    // (parado en un sitio que ya estaba libre no hay nada que mirar: con 26 enemigos y 600 cajas era un 5 % del fotograma)
    const p = this.group.position, n = blockers().length; if (p.equals(this.quieto) && n === this.quietoN && ++this.quietoT < 30) return;
    this.libre(); this.quieto.copy(p); this.quietoN = n; this.quietoT = 0;
  }
  private libre() {
    unstickPoint(this.group.position, 0.32 * (this.kind.scale ?? 1), 1.5 * (this.kind.scale ?? 1));
  }

  private die(element: Element = null, at?: THREE.Vector3) {
    for (const m of this.marks) m.removeFromParent(); this.marks = [];
    this.sueltaBloque(); SENTINELS.delete(this); this.alive = false; this.deadT = 0; this.burnT = 0; this.bleedT = 0; this.bleedDps = 0; this.stunT = 0; this.holdT = 0; this.vulnT = 0; this.liftT = 0; this.stasisB = null;
    // (quien golpea lo afina enseguida en `react`; la quemadura y las muertes sin disparo se quedan con esto)
    { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.group.quaternion), cls: HitClass = element === "fuego" ? "fire" : element === "electrico" ? "shock" : "pistol"; this.lastBlow = 0; this.deathHit = null;
      this.idleHit = { cls, part: "torso", side: Math.random() < 0.5 ? -1 : 1, dir: { x: f.x, z: f.z }, style: deathStyle(cls, "torso") }; }
    // Muerte por el propio daño: el fuego carboniza y deshace; la chispa deja chispas y caída tiesa (la cabeza y la
    // explosión las decide quien golpea, que conoce la zona y el arma).
    if (element === "fuego") this.deathCut("fire", at ?? this.center);
    else if (element === "electrico") this.deathCut("shock", at ?? this.center);
  }

  update(dt: number, camera: THREE.Camera, viewW: number, viewH: number) {
    this.stunT = Math.max(0, this.stunT - dt); this.holdT = Math.max(0, this.holdT - dt); this.vulnT = Math.max(0, this.vulnT - dt);
    this.dodgeT = Math.max(0, this.dodgeT - dt); this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.obrando = Math.max(0, this.obrando - dt); this.cutTick(dt);
    this.tickMarks(dt);
    this.nivel(camera);
    // Estasis: sube suave, se queda congelado en el aire y cae con gravedad (la física es pura, en timegrenade.ts)
    if (this.stasisB && this.alive) {
      const landed = stasisTick(this.stasisB, dt, this.flyY ? this.flyY : 0);
      this.group.position.y = this.stasisB.y;
      if (landed) {
        // Aterrizaje: daño de caída (≈15 % de la vida máxima; los jefes, a lo sumo 1) y un aturdimiento breve
        this.stasisB = null; this.landW = this.flyY ? 0 : 1;
        if (!this.flyY) {
          const max = this.layers.reduce((a, l) => a + l.max, 0), dmg = fallDamage(max, !!this.kind.boss);
          if (dmg > 0) this.damage(dmg, null, false, this.center);
          this.stunT = Math.max(this.stunT, STASIS.stun);
        }
      }
    }
    if (this.liftT > 0 && this.alive) { this.liftT -= dt; const y = this.group.position.y; this.group.position.y = y + (this.liftH - y) * Math.min(1, dt * 3); this.group.rotation.z = Math.sin(this.liftT * 2) * 0.25; }
    // (04/12: el suelo puede estar en alto —balcones, azoteas de la ProcNet—; al salirse del borde, cae)
    const gy = this.flyY ? 0 : groundY(this.group.position.x, this.group.position.z, this.group.position.y + 0.45);
    if (this.liftT > 0 && this.alive) { /* (levantado: arriba) */ }
    else if (this.cuelga !== null && this.alive) { this.group.position.y = this.cuelga; this.group.rotation.z = Math.PI * this.vuelta; }
    else if (!this.stasisB && this.group.position.y > gy && !(this.flyY && this.alive)) { this.group.position.y = Math.max(gy, this.group.position.y - dt * (this.flyY ? 6 : 16)); if (this.group.position.y === gy) this.group.rotation.z = 0; }
    else if (!this.stasisB && !this.flyY && this.group.position.y < gy) this.group.position.y = gy;
    this.staggerT = Math.max(0, this.staggerT - dt);
    this.tranquilo += dt; if (this.curando) this.heal(this.maxHp * BROTE.ritmo * dt); // (el fuego lo impide)
    // (E09, torreta: clavada a su base; sin esto el retroceso de cada disparo la empujaba fuera de la sala, y al salir
    //  del borde de su cobertura caía o se metía en las paredes. Lo que la mueva otro efecto vuelve aquí mismo)
    if (this.kind.fixed) { this.knock.set(0, 0, 0); if (this.alive) this.group.position.set(this.home.x, this.group.position.y, this.home.z); }
    else if (this.alive && this.knock.lengthSq() > 1e-4) { this.group.position.addScaledVector(this.knock, dt); this.knock.multiplyScalar(Math.exp(-9 * dt)); }
    const px0 = this.group.position.x, pz0 = this.group.position.z;
    this.fallCd = Math.max(0, this.fallCd - dt); this.recentDmg = Math.max(0, this.recentDmg - dt / KNOCKDOWN.window * this.maxHp * KNOCKDOWN.frac);
    if (this.fallT >= 0) { this.fallT += dt; if (!this.alive || !knockPose(this.fallT)) this.fallT = -1; }
    if (this.reloadIn > 0) { this.reloadIn -= dt; if (this.reloadIn <= 0) this.reloadT = this.reloadDur; } else this.reloadT = Math.max(0, this.reloadT - dt);
    const held = this.fallT >= 0 || this.staggerT > 0 || this.stunT > 0 || this.holdT > 0 || this.liftT > 0 || this.stasisB !== null || (this.group.position.y > gy + 0.05 && !this.flyY);
    let moving = 0, toTarget = 99, hbCharge = false, hbK = 0;
    if (this.chase && this.alive && !held) {
      // Avanza hacia el jugador por el suelo; al llegar, golpea cada cierto tiempo
      const c = this.chase, tgt = c.target(); this.eyeY = tgt.y + (c.aimY?.() ?? 1.6); const to = tgt.clone().setY(0).sub(this.group.position.clone().setY(0));
      const d = to.length(), dy = tgt.y - this.group.position.y; c.cd = Math.max(0, c.cd - dt);
      toTarget = d;
      // (cuerpo a cuerpo: el alcance tiene en cuenta la altura — no se golpea a través del suelo de una pasarela;
      //  a distancia y drones siguen igual. La persecución directa se mantiene: si la escalera cae en su recta, sube)
      const melee = !this.kind.gun && c.range <= 2.6 && (!this.kind.shape || this.kind.shape === "humanoid" || this.kind.shape === "spider" || this.kind.shape === "roller" || this.kind.shape === "hound" || this.kind.shape === "swarmling" || this.kind.shape === "brote");
      const yawTo = this.suppressAt && !this.seesPlayer ? Math.atan2(this.suppressAt.x - this.group.position.x, this.suppressAt.z - this.group.position.z) : Math.atan2(to.x, to.z);
      const reach = (r: number) => melee ? meleeReach(d, dy, r) : d <= r;
      const cq = this.kind.cqc ? CQC[this.kind.key as CqcId] : null; if (cq) { this.golpeT += dt; if (this.windT > CONTACTO && this.windT - dt <= CONTACTO) this.onSwing?.("aire"); }
      if (this.windT > 0) { this.windT -= dt; if (this.windT <= 0) { this.windT = 0; this.attackT = 0.4; if (cq) this.golpeT = 0; const aim = c.target().clone().add(new THREE.Vector3(0, c.aimY?.() ?? 1.4, 0)); if (reach(c.range + (cq ? 0.45 : 0.7)) && (!melee || !segmentBlocked(this.center, aim))) { if (cq) this.onSwing?.("toca"); c.onAttack(this.windDmg); this.flash = 0.1; this.fired(c.interval); } } }
      // Araña: se abalanza cuando está cerca (salto rápido)
      this.pounceCd -= dt; if (this.kind.shape === "spider" && d < 7 && d > c.range && this.pounceCd <= 0) { this.pounceT = 0.35; this.pounceCd = 3 + Math.random() * 2; }
      this.pounceT = Math.max(0, this.pounceT - dt);
      // Sabueso: de lejos corre abierto hacia un flanco; cerca se agacha (aviso: ojos encendidos) y salta
      let goal = to, leapK = 1;
      if (this.kind.shape === "hound") {
        const p = this.group.position, tg = c.target(), f = flankPoint({ x: p.x, z: p.z }, { x: tg.x, z: tg.z }, this.flankSide);
        goal = new THREE.Vector3(f.x - p.x, 0, f.z - p.z);
        if (this.kind.key === "houndblind") {
          // Sabueso blindado: se agacha mirando al jugador (aviso: glow y pitido de carga) y fija la recta de la embestida.
          if (this.leapClock < 0 && this.windT <= 0 && d < 7.5 && d > c.range + 1.5 && this.pounceCd <= 0) {
            this.hbDir.set(tg.x - p.x, 0, tg.z - p.z);
            if (this.hbDir.lengthSq() < 1e-4) this.hbDir.set(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
            this.hbDir.normalize(); this.leapClock = 0; this.hbLeft = HOUNDBLIND.dist; this.pounceCd = HOUNDBLIND.cd;
            this.onWind?.(HOUNDBLIND.wind, false);
          }
          if (this.leapClock >= 0) {
            this.leapClock += dt; const ps = pounceState(this.leapClock, HOUNDBLIND.wind, HOUNDBLIND.leap);
            hbCharge = true; hbK = ps.k; leapK = ps.phase === "crouch" ? 0.1 : ps.phase === "leap" ? HOUNDBLIND.speedK : 1; goal = this.hbDir;
            // (fin del tiempo de embestida sin contacto ni choque, p. ej. ralentizado: recta agotada = aturdido)
            if (ps.phase === "none") { this.leapClock = -1; hbCharge = false; this.stunT = Math.max(this.stunT, HOUNDBLIND.stun); }
          }
        } else {
          if (this.leapClock < 0 && d < 7.5 && d > c.range + 1.5 && this.pounceCd <= 0) { this.leapClock = 0; this.pounceCd = 3.2 + Math.random() * 1.6; }
          if (this.leapClock >= 0) { this.leapClock += dt; const ps = pounceState(this.leapClock); leapK = ps.phase === "crouch" ? 0.1 : ps.phase === "leap" ? 4.2 : 1; if (ps.phase === "none") this.leapClock = -1; }
        }
      }
      // Cuerpo a cuerpo con el objetivo en alto (04): sigue los escalones de climbWaypoint si el objetivo está elevado.
      let climbTo: THREE.Vector3 | null = null;
      if (melee && dy > MELEE_MAX_DY) {
        const p = this.group.position, wp = climbStep({ x: p.x, y: p.y, z: p.z }, { x: tgt.x, y: tgt.y, z: tgt.z });
        if (wp) { climbTo = new THREE.Vector3(wp.x, 0, wp.z); goal = new THREE.Vector3(wp.x - p.x, 0, wp.z - p.z); }
      }
      const sp = c.speed * (this.pounceT > 0 ? 4 : 1) * leapK * (this.buffT > 0 ? 1.25 : 1) * (this.slowT > 0 ? this.slowF : 1) * (this.bossPause > 0 || this.obrando > 0 ? 0 : 1) * (this.squadRun ? 1.4 : 1) * (cq ? (this.windT > 0 ? cq.windStep : this.golpeT < cq.recover ? 0 : 1) : 1);
      // Escuadra: va a su flanco o a su cobertura; en la cobertura se queda y dispara desde ahí (hasta 6 m más allá de su alcance)
      // (el destino se suaviza: la escuadra reparte destinos cada ~1 s y un brinco de golpe hacía que el camino saliera
      //  en zigzag — notas-enemigos, punto 1)
      let sq: THREE.Vector3 | null = null;
      if (this.squadGoal) {
        const want = new THREE.Vector3(this.squadGoal.x, 0, this.squadGoal.z);
        if (this.hasSqS) this.sqGoalS.lerp(want, Math.min(1, dt * 2.5)); else { this.sqGoalS.copy(want); this.hasSqS = true; }
        sq = new THREE.Vector3(this.sqGoalS.x - this.group.position.x, 0, this.sqGoalS.z - this.group.position.z);
      } else this.hasSqS = false;
      let sqMove = !!sq && sq.length() > (this.squadCover ? 0.25 : 0.5) && !this.squadHold && !climbTo;
      if (this.needsLos || this.squadGoal || !this.kind.shape || this.kind.shape === "humanoid") { this.losT -= dt; if (this.losT <= 0) { this.losT = 0.3; this.seesPlayer = d < 35 && !segmentBlocked(this.center, c.target().clone().add(new THREE.Vector3(0, c.aimY?.() ?? 1.4, 0))); } } // (E22: también los cuerpo a cuerpo, para que la escuadra sepa si los ven: torreta, carga, mina)
      const inReach = reach(c.range) || ((this.squadHold || !!this.suppressAt) && reach(c.range + 6));
      // Puesto (tiroteo.ts): plantado no se mueve por mucho que la escuadra le cambie el destino; solo asoma y se cubre (tramos cortos)
      let clavado = false;
      if (this.tirador && c.range > 3) {
        const corto = this.squadCover && sq!.length() <= 2.6;
        clavado = (this.puesto ??= new Puesto()).paso(dt, { ve: this.seesPlayer, aTiro: inReach, d, alcance: c.range, fija: !!this.suppressAt, corre: this.squadRun || !!climbTo || this.dodgeT > 0, llego: !sqMove, aCubierto: this.squadCover && !corto, turno: () => this.mayMove?.() ?? true });
        if (clavado && sqMove && !corto) sqMove = false;
      }
      // Fase 3: el élite esquiva de lado cuando el jugador le apunta (con enfriamiento y alternando el lado).
      if (this.dodgeT <= 0 && wantsDodge(this.kind.key, this.aimed, this.dodgeCd)) { this.dodgeT = 0.26; this.dodgeCd = 2.6; this.dodgeSide = -this.dodgeSide; }
      const dodging = this.dodgeT > 0;
      // Dron de descarga: picado hacia el punto capturado al acabar el amago. Un solo calambrazo al rozar al
      // jugador; si llega al punto y ya no está (se apartó), tarda demasiado o un muro se cruza, falla y asciende.
      if (this.zapDive) {
        const z = this.zapDive, p = this.group.position, paso = c.speed * 3.6 * dt;
        z.t += dt; this.flyY = z.at.y; this.flyT = 0; // (baja por el mismo vuelo del dron: clearFlight rodea losas)
        const chest = tgt.clone().add(new THREE.Vector3(0, c.aimY?.() ?? 1.4, 0)); // (el mismo punto al que apunta el amago)
        const roza = () => this.center.distanceTo(chest) <= 1;
        let fin = z.t > 1.4 || p.distanceTo(z.at) <= 0.3 || segmentBlocked(this.center, z.at);
        if (!fin && !z.hit && roza()) { z.hit = true; this.flash = 0.1; this.zapHit?.(this.windDmg); fin = true; }
        if (!fin) {
          // Barrido del picado: el avance horizontal va troceado en subpasos de ≤0,25 m comprobando el contacto (y
          // el muro) en cada uno, para no saltarse al jugador a pocos fps. El vertical de flyNow va a ≤3 m/s
          // (0,6 m por fotograma incluso a 5 fps): no puede saltarse la esfera de contacto de 1 m.
          const h = new THREE.Vector3(z.at.x - p.x, 0, z.at.z - p.z), hd = h.length();
          if (hd > 1e-4) {
            const avanza = Math.min(hd, paso), n = Math.max(1, Math.ceil(avanza / 0.25));
            h.divideScalar(hd); moving = 1;
            for (let i = 0; i < n && !fin; i++) {
              this.group.position.addScaledVector(h, avanza / n);
              if (segmentBlocked(this.center, z.at)) fin = true;
              else if (!z.hit && roza()) { z.hit = true; this.flash = 0.1; this.zapHit?.(this.windDmg); fin = true; }
            }
          }
        }
        if (fin) { this.zapDive = null; this.flyY = this.kind.fly ?? 0; }
      } else if (dodging) {
        const side = new THREE.Vector3(to.z, 0, -to.x);
        if (side.lengthSq() > 1e-4) { side.normalize(); this.group.position.addScaledVector(side, this.dodgeSide * 8 * dt); goal.copy(side).multiplyScalar(this.dodgeSide); moving = 1; }
      } else if (sqMove) { goal = this.steer(sq!, dt); this.group.position.addScaledVector(goal, Math.min(sq!.length(), sp * dt)); moving = 1; }
      if (dodging || sqMove || this.squadHold || clavado) { /* (la escuadra o la esquiva manda: ni se acerca ni se aparta) */ }
      else if (hbCharge) {
        // Sabueso blindado: agachado solo gira hacia su recta; al saltar avanza en línea recta con la dirección fijada.
        const p = this.group.position;
        if (leapK > 1) {
          const r = 0.32 * (this.kind.scale ?? 1), top = 1.5 * (this.kind.scale ?? 1), tg2 = c.target(), aim = tg2.clone().add(new THREE.Vector3(0, c.aimY?.() ?? 1.4, 0));
          if (this.hbLeft > 0 && reach(c.range) && !segmentBlocked(this.center, aim)) {
            // (un solo golpe al contacto: acaba la embestida; el empuje lo aplica Waves por onSwing)
            this.hbLeft = 0; this.leapClock = -1; hbCharge = false; this.attackT = 0.4; this.flash = 0.1;
            this.onSwing?.("toca"); c.onAttack(c.damage); c.cd = Math.max(c.cd, c.interval);
          } else {
            // Subpasos de 0,25 m (< radio del cuerpo 0,32 y que cualquier grosor de muro): a dt grande (~1,18 m a 0,05 s)
            // el punto final podía saltar un muro fino; así un subpaso intermedio siempre solapa la caja y choca.
            const step = Math.min(sp * dt, this.hbLeft), n = Math.max(1, Math.ceil(step / 0.25)), sub = step / n;
            let crash = false;
            for (let i = 0; i < n && !crash; i++) {
              const next = p.clone().addScaledVector(this.hbDir, sub);
              if (unstickPoint(next, r, top)) crash = true; else { p.copy(next); this.hbLeft -= sub; }
            }
            if (crash) {
              // (pared o cobertura: no entra ni se incrusta; se para y queda aturdido)
              this.hbLeft = 0; this.leapClock = -1; hbCharge = false; this.stunT = Math.max(this.stunT, HOUNDBLIND.stun);
            } else {
              moving = 1;
              if (this.hbLeft <= 0) { this.leapClock = -1; hbCharge = false; this.stunT = Math.max(this.stunT, HOUNDBLIND.stun); }
            }
          }
        } else moving = 0.2;
      }
      else if (climbTo) {
        const rem = Math.hypot(climbTo.x - this.group.position.x, climbTo.z - this.group.position.z);
        if (rem > 0.05) { this.group.position.addScaledVector(goal.clone().normalize(), Math.min(rem, sp * dt)); moving = 1; }
      }
      else if (melee && enemyGround.nav && Math.abs(dy) > 1.2) { goal = this.steer(to, dt); this.group.position.addScaledVector(goal, sp * dt); moving = 1; } // (niveles a mano: está en otra planta; se sube por donde se pueda)
      else if ((this.kind.key === "small" || ((this.kind.key === "cyberblade" || this.kind.key === "cybertwin") && d > (this.kind.key === "cybertwin" ? 4 : 6))) && d > c.range) { // (E12: el pequeño pasa a ser el cibersoldado raso)
        // Fase 3: el pequeño rodea al jugador por detrás, abierto a un costado (no va de frente en línea recta).
        const p = this.group.position, w = surroundPoint({ x: p.x, z: p.z }, { x: tgt.x, z: tgt.z }, this.flankSide < 0 ? -1 : 1);
        goal.set(w.x - p.x, 0, w.z - p.z);
        const gl = Math.hypot(goal.x, goal.z);
        if (gl > 0.05) { goal = this.steer(goal, dt); this.group.position.addScaledVector(goal, Math.min(gl, sp * dt)); moving = 1; }
      }
      // (5 cm de más: parándose justo en el alcance, el redondeo lo dejaba a 1,9000001 m de 1,9 y no pegaba nunca a quien no se moviera)
      else if (d > c.range) { if (leapK <= 1) goal = this.steer(goal, dt); this.group.position.addScaledVector(goal.clone().normalize(), Math.min(d - c.range + (SIN_RODEO.test(this.kind.key) ? 0 : 0.05), sp * dt)); moving = this.leapClock >= 0 && leapK < 1 ? 0.2 : 1; }
      if (inReach && !hbCharge && !this.squadRun && (!sqMove || d <= c.range || dodging)) {
        const suelto = !this.puesto || clavado || this.squadHold || dodging || d < 6 || (this.squadCover && !!sq && sq.length() < 0.8); // (andando no dispara, salvo a bocajarro)
        // Solo ataca con el objetivo a la vista (el segmento real manda también para cuerpo a cuerpo; si no, se mueve para buscar ángulo)
        const seen = !segmentBlocked(this.center, c.target().clone().add(new THREE.Vector3(0, c.aimY?.() ?? 1.4, 0)));
        const healer = this.kind.key === "medic" || this.kind.key === "repairer" || this.kind.key === "fieldmender"; // (curan con la visión de healTarget, no con la del jugador)
        this.seesPlayer = seen; this.spotT = seen || this.suppressAt || healer ? this.spotT + dt : 0;
        // A distancia (dron): se mueve de lado mientras dispara, para no ser un blanco fijo
        if (clavado) { /* (quieto y apuntando) */ }
        else if (!sqMove && !this.squadHold && this.model?.humanoid && c.range > 3) {
          // Humanoides a distancia: se reacomodan por rachas (paran, cambian de lado), no se mecen sin parar; y si
          // pierden la línea de visión VAN hacia el jugador en vez de seguir de lado (antes andaban en zigzag sin
          // intención: notas-enemigos, punto 1).
          const side = new THREE.Vector3(to.z, 0, -to.x).normalize();
          this.strafeT -= dt;
          if (this.strafeT <= 0) {
            this.strafeT = 1.6 + Math.random() * 2;
            this.strafeDir = !seen ? 0 : this.puesto ? this.puesto.lado : Math.random() < 0.38 ? 0 : Math.random() < 0.5 ? -1 : 1;
          }
          if (!seen) {
            // (a tiro pero tapado: antes el paso era `d - alcance`, o sea 0, y se quedaba clavado tras la cobertura)
            goal = this.steer(to, dt); this.group.position.addScaledVector(goal, Math.min(this.navPt && enemyGround.nav ? 1 : Math.max(0, d - (SIN_RODEO.test(this.kind.key) ? c.range : 2.5)), sp * dt));
            moving = 1;
          } else if (this.strafeDir !== 0) {
            // (entra y sale del desplazamiento lateral con una rampa corta: sin tirones de lado a lado)
            const ramp = Math.min(1, (1.6 + 2 - this.strafeT) / 0.3, this.strafeT / 0.3);
            this.group.position.addScaledVector(side, this.strafeDir * c.speed * (this.puesto ? 0.7 : 0.42) * dt * Math.max(0, Math.min(1, ramp)));
            moving = Math.max(moving, 0.6);
            if (d < c.range * 0.4) this.group.position.addScaledVector(to.clone().normalize(), -c.speed * 0.7 * dt);
          }
        } else if (!sqMove && !this.squadHold && this.kind.shape === "drone" && !this.zapDive) {
          // Dron: se mece en el aire (es un volador, ahí el vaivén sí tiene sentido)
          const side = new THREE.Vector3(to.z, 0, -to.x).normalize(); this.group.position.addScaledVector(side, Math.sin(this.walkT * 0.6) * c.speed * 0.35 * dt); moving = 0.5;
        } else if (!sqMove && !this.squadHold && !seen) {
          // Robot de suelo que no ve al jugador: avanza hacia él para recuperar el ángulo (no hace ochos)
          goal = this.steer(to, dt); this.group.position.addScaledVector(goal, Math.min(this.navPt && enemyGround.nav ? 1 : Math.max(0, d - (SIN_RODEO.test(this.kind.key) ? c.range : 2.5)), sp * dt)); moving = 1;
        }
        // (el centinela solo dispara cuando ya mira al jugador: gira despacio y se le puede rodear)
        // (los soldados con arma tampoco disparan de espaldas: esperan a tenerte en el arco que cubre el torso)
        const arc = this.model?.humanoid && this.kind.gun ? 0.9 : 0.3, aimed = (this.kind.shape !== "sentinel" && this.kind.shape !== "mech" && arc < 0.5) || Math.abs(Math.atan2(Math.sin(yawTo - this.group.rotation.y), Math.cos(yawTo - this.group.rotation.y))) < arc;
        if (c.cd <= 0 && aimed && (seen || this.suppressAt || healer) && this.spotT >= Dummy.spotDelay + this.reaccion && this.windT <= 0 && suelto && (this.mayFire?.() ?? true)) {
          c.cd = c.interval; const dmg = c.damage * (this.buffT > 0 ? 1.3 : 1), heals = this.kind.key === "medic" || this.kind.key === "repairer" || this.kind.key === "fieldmender", wind = this.meleeWind(c.range) || shotWind(this.kind.shape, this.kind.gun, c.range) || (heals ? 0 : robotWind(this.kind.shape));
          if (wind > 0) { this.windT = this.windDur = wind; this.windDmg = dmg; if (cq) this.golpeN++; if (!heals) this.onWind?.(wind, melee); }
          else { c.onAttack(dmg); this.flash = 0.1; this.attackT = 0.4; this.fired(c.interval); }
        }
      }
      this.aimYaw = yawTo;
      if (this.kind.gun) { this.aimPt.copy(this.suppressAt ?? tgt).y += this.suppressAt ? 1.4 : c.aimY?.() ?? ((this as unknown as { toCore?: boolean }).toCore ? 1.2 : 1.4); this.hasAim = true; }
      // Alerta (D3): justo al GANAR visión (flanco de subida de `seesPlayer`, el dato real de LOS) arranca una
      // reacción corta: giro rápido del torso/cabeza al jugador y respingo de postura de 5 cm en 0,3 s. Sin
      // destellos ni luces nuevas; sin audio nuevo (la escuadra ya suelta su «spot» por radio en el mismo flanco).
      this.alertCool = Math.max(0, this.alertCool - dt);
      const ag = alertGain(this.seenPrev, this.seesPlayer, this.alertCool);
      if (ag > 0) { this.alertT = ag; this.alertCool = 6; }
      this.seenPrev = this.seesPlayer;
      this.alertLift = alertPose(this.alertT);
      if (this.alertT > 0) this.alertT = Math.max(0, this.alertT - dt);
      // (la carga es el propio amago: sube entera antes de CADA disparo, también del primero)
      if (robotWind(this.kind.shape) > 0) this.charge = this.kind.key === "houndblind" && (hbCharge || this.leapClock >= 0) ? (leapK > 1 ? 1 : hbK) : this.windT > 0 && this.windDur > 0 ? 1 - this.windT / this.windDur : 0;
      if (this.kind.shape === "roller" && this.alive) { const every = rollerBeep(d); this.beepT = every ? this.beepT - dt : 0; if (every && this.beepT <= 0) { this.beepT = every; this.onBeep?.(1 - d / 14); } }
      if (this.turretHead) this.turretHead.rotation.y = Math.atan2(to.x, to.z) - this.group.rotation.y;
      else if (this.kind.shape === "sentinel" || this.kind.shape === "mech") this.group.rotation.y = turnToward(this.group.rotation.y, Math.atan2(goal.x, goal.z), dt * (this.kind.shape === "mech" ? 0.8 : 0.9));
      else {
        const face = this.model?.humanoid && inReach && c.range > 3 && (this.seesPlayer || !this.needsLos || this.suppressAt) ? yawTo : Math.atan2(goal.x, goal.z);
        // (andando, gira antes para no avanzar de lado —que se veía como deslizarse—; parado, gira suave; en la
        //  reacción de alerta mira al jugador de golpe: el torso gira a 16 rad/s y la cabeza adelanta con `rel`)
        this.group.rotation.y = turnToward(this.group.rotation.y, this.alertT > 0 ? this.aimYaw : face, dt * (this.alertT > 0 ? 16 : this.kind.shape === "hound" || this.kind.shape === "spider" || this.windT > 0 ? 14 : this.speedNow > 0.5 ? 11 : 7));
      }
      // Velocidad real (también de lado o hacia atrás): la zancada va con ella, no con «se está acercando»
      { const v = Math.hypot(this.group.position.x - px0, this.group.position.z - pz0) / Math.max(1e-4, dt); this.speedNow += (v - this.speedNow) * Math.min(1, dt * 10); }
      if (this.model?.humanoid) moving = Math.max(moving, Math.min(1, this.speedNow / 2.2));
      this.aimW += ((inReach && !this.squadRun && (this.seesPlayer || !this.needsLos || this.suppressAt) && this.kind.gun ? 1 : 0) - this.aimW) * Math.min(1, dt * 6);
      // Andar: las piernas se balancean (más rápido cuanto más rápido avanza)
      // (los humanoides de GLB llevan su zancada en `animHumanoid`: aquí solo les avanza el reloj del paso)
      if ((this.legs.length || this.model?.humanoid) && ((d > c.range && !this.squadHold) || sqMove || (this.model?.humanoid && this.speedNow > 0.3))) {
        // Paso: la cadera adelanta y atrasa la pierna; la rodilla se dobla mientras la pierna va hacia delante (el pie
        // no arrastra) y el cuerpo sube y baja dos veces por ciclo
        // (zancada corta y cadencia ligada a la velocidad REAL: el pie recorre lo mismo que avanza el cuerpo, así no
        // patina; la cadera baja lo justo para que los pies sigan en el suelo con las piernas abiertas)
        const A = 0.36, sc = this.kind.scale ?? 1;
        this.walkT += dt * Math.min(30, gaitRate(this.speedNow, this.model?.humanoid ? 0.5 * Math.max(0.12, moving) : A)) / sc;
        let drop = 0;
        this.legs.forEach((l, i) => { const ph = this.walkT + i * Math.PI, a = Math.sin(ph) * A; l.rotation.x = a; drop = Math.max(drop, 1.27 * (1 - Math.cos(a))); if (this.knees[i]) this.knees[i].rotation.x = 0.05 + Math.max(0, Math.cos(ph)) * Math.max(0, Math.sin(ph + 0.6)) * 0.75; });
        this.bobY = -drop * 0.85;
      } else if (!this.ragdolled) { this.legs.forEach((l) => (l.rotation.x *= 0.85)); this.knees.forEach((k) => (k.rotation.x *= 0.85)); this.bobY *= 0.85; }
    }
    // Paredes: el avance es directo hacia el objetivo (o de lado), sin física propia; si el paso ha metido al enemigo
    // dentro de una caja del nivel (pared, prop, cobertura) o lo ha sacado de la sala, se le proyecta fuera. Sin esto
    // atravesaban paredes y desaparecían del mapa (notas-bugs, punto 2).
    // 15/12 (ProcNet injugable): ya no se exige el retroceso a cero. Cada bala encajada añade knock y con una
    // ráfaga el unstick no llegaba nunca a correr: los enemigos persecución en mano atravesaban los muros.
    if (this.alive && !this.path) this.unstick();
    // (los que patrullan por una línea no tienen persecución: su «va andando» sale de esta marca)
    if (!this.path) this.pathW = Math.max(0, this.pathW - dt * 4);
    if (this.kind.shape && this.kind.shape !== "humanoid") { if (!this.stasisB || this.stasisB.t <= 0) { this.walkT += dt * runnerClock(this.kind.shape, this.speedNow, Math.max(moving, this.pathW)); this.animRobot(dt, Math.max(moving, this.pathW), toTarget); } }
    this.buffT = Math.max(0, this.buffT - dt); this.slowT = Math.max(0, this.slowT - dt);
    // Granada de tiempo: congelado en el gesto que tuviera. Cuerpo suelto, al caer de la estasis o en gravedad cero
    const frozen = this.alive && this.stasisB !== null && this.stasisB.t > 0;
    const drop = this.alive && this.stasisB !== null && !frozen, air = drop || (this.alive && this.liftT > 0);
    this.looseT += dt; this.landW = this.alive ? Math.max(0, this.landW - dt / STASIS.stun) : 0;
    this.looseW += ((air ? 1 : 0) - this.looseW) * Math.min(1, dt * (drop ? 10 : air ? 4 : 22)); if (!air && this.looseW < 0.01) this.looseW = 0;
    this.dropW += ((drop ? 1 : 0) - this.dropW) * Math.min(1, dt * 9);
    if (!frozen) this.animStyle(dt, Math.max(moving, this.pathW));
    if (this.model && this.alive && !frozen && !this.ajeno) this.animModel(dt, Math.max(moving, this.pathW));
    // Fallo de código: parpadea y cada pocos segundos salta a otro sitio cerca del jugador (intocable durante el salto)
    if (this.kind.glitch && this.alive) {
      this.glitchT -= dt; this.phaseT = Math.max(0, this.phaseT - dt);
      if (this.glitchT <= 0 && this.chase && !held) {
        this.glitchT = 2.2 + Math.random() * 1.6; this.phaseT = 0.35;
        const to = this.chase.target().clone().setY(0).sub(this.group.position.clone().setY(0)), side = new THREE.Vector3(to.z, 0, -to.x).normalize();
        this.group.position.addScaledVector(to.normalize(), Math.min(6, to.length() * 0.4)).addScaledVector(side, (Math.random() - 0.5) * 8);
      }
      this.body.visible = this.phaseT <= 0 && (settings.reduceFlash || !(Math.random() < 0.06));
      for (const m of this.mats) if (!this.glowSkip.has(m)) { if (settings.reduceFlash) m.emissive.setRGB(0.1, 0.8, 0.7).multiplyScalar(0.55); else m.emissive.setRGB(0.1, 0.6 + Math.random() * 0.4, 0.7).multiplyScalar(Math.random() < 0.15 ? 1.6 : 0.4); }
    }
    if (this.path && this.alive && !held) {
      const prev = this.group.position.clone();
      this.path.t += dt * this.path.speed / this.path.a.distanceTo(this.path.b);
      const k = 0.5 - 0.5 * Math.cos(this.path.t * Math.PI);
      this.group.position.lerpVectors(this.path.a, this.path.b, k);
      // (patrulla: antes solo se deslizaba por la línea, sin girar ni mover las piernas — notas-enemigos, punto 1)
      const vx = (this.group.position.x - prev.x) / Math.max(1e-4, dt), vz = (this.group.position.z - prev.z) / Math.max(1e-4, dt), v = Math.hypot(vx, vz);
      if (v > 0.05) {
        this.pathW = 1;
        this.group.rotation.y = turnToward(this.group.rotation.y, Math.atan2(vx, vz), dt * 7);
        moving = Math.max(moving, 1);
        this.speedNow = v;
        if (this.legs.length || this.model?.humanoid) this.walkT += dt * Math.min(30, gaitRate(v, this.model?.humanoid ? 0.5 * Math.min(1, v / 2.2) : 0.36)) / (this.kind.scale ?? 1);
      }
    }
    if (this.alive && this.burnT > 0) {
      this.burnT -= dt; this.burnTick += dt;
      if (this.burnTick >= 0.5) { this.burnTick = 0; this.damage(this.burnDps * 0.5, "fuego", false, this.center); }
      if (this.burnT <= 0) this.burnDps = 0;
    }
    if (this.alive && this.bleedT > 0) { // (sangre en los soldados, aceite en las máquinas; gotea de media altura)
      this.bleedT -= dt; this.bleedTick += dt;
      if (this.bleedTick >= 0.5) {
        this.bleedTick -= 0.5; this.goteando = true; this.damage(this.bleedDps * 0.5, null, false, this.center); this.goteando = false;
        const sc = this.kind.scale ?? 1; for (let i = 0; i < 4; i++) gore.bit(this.center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4 * sc, 0.1 + Math.random() * 0.25, (Math.random() - 0.5) * 0.4 * sc)), new THREE.Vector3((Math.random() - 0.5) * 0.7, Math.random() * 0.5, (Math.random() - 0.5) * 0.7), this.mech ? 0x3d321c : Math.random() < 0.5 ? 0x8a1a16 : 0x5e100e, { g: true, floor: this.floorY(), life: 0.9, size: 0.9, stain: i === 0 });
      }
      if (this.bleedT <= 0) { this.bleedDps = 0; this.bleedTick = 0; }
    }
    // Brasas (quemado) y chispas (aturdido): partículas pixeladas que suben y se apagan
    this.emitT -= dt;
    if (this.alive && (this.burnT > 0 || this.stunT > 0) && this.emitT <= 0) {
      this.emitT = 0.05;
      const fire = this.burnT > 0;
      const sc = this.kind.scale ?? 1;
      const p = this.group.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.45 * sc, (0.7 + Math.random() * 1.3) * sc, (Math.random() - 0.5) * 0.3 * sc));
      gore.bit(p, new THREE.Vector3((Math.random() - 0.5) * 0.4, fire ? 0.9 + Math.random() * 0.6 : (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 0.4), fire ? (Math.random() < 0.5 ? 0xff8a2a : 0xffc04a) : 0x9fe0ff, { glow: true, g: false, life: fire ? 0.7 : 0.18 });
    }
    // Empuje: muelle amortiguado que devuelve el cuerpo a su sitio
    this.pushOff.addScaledVector(this.pushV, dt); this.pushV.multiplyScalar(Math.max(0, 1 - dt * 6)); this.pushOff.multiplyScalar(Math.max(0, 1 - dt * 3));
    this.flash = Math.max(0, this.flash - dt);
    // Reacción a los impactos: muelles de inclinación y cabeza, flexión de pierna, empuje y caída al morir
    this.flinchV.addScaledVector(this.flinch, -110 * dt); this.flinchV.multiplyScalar(Math.max(0, 1 - 14 * dt)); this.flinch.addScaledVector(this.flinchV, dt);
    this.flinch.clampScalar(-0.45, 0.45);
    // Giro y encogimiento por el impacto: muelle que vuelve solo (0,1 s de ida, ~0,3 s de recuperación)
    this.hitTwistV += -90 * this.hitTwist * dt; this.hitTwistV *= Math.max(0, 1 - 13 * dt); this.hitTwist = Math.max(-0.3, Math.min(0.3, this.hitTwist + this.hitTwistV * dt));
    this.hitDipV += -120 * this.hitDip * dt; this.hitDipV *= Math.max(0, 1 - 15 * dt); this.hitDip = Math.max(-0.1, Math.min(0.16, this.hitDip + this.hitDipV * dt));
    this.hitArmT = Math.max(0, this.hitArmT - dt);
    this.bossShakeT = Math.max(0, this.bossShakeT - dt); this.bossPause = Math.max(0, this.bossPause - dt);
    this.headKickV += -140 * this.headKick * dt; this.headKickV *= Math.max(0, 1 - 16 * dt); this.headKick = Math.min(0.12, this.headKick + this.headKickV * dt);
    if (!this.ragdolled) for (const h of this.heads) h.m.position.z = h.z - this.headKick;
    this.kick *= Math.exp(-14 * dt);
    this.limpT = Math.max(0, this.limpT - dt); const limp = hitCurve(this.limpT, this.limpDur), limpDip = 0.06 + 0.12 * this.limpK * (this.kind.scale ?? 1);
    this.snapV.addScaledVector(this.snap, -150 * dt); this.snapV.multiplyScalar(Math.max(0, 1 - 13 * dt)); this.snap.addScaledVector(this.snapV, dt).clampScalar(-0.75, 0.75);
    // Muerte: cae hacia donde le dispararon (rodillas que ceden, golpe contra el suelo con un pequeño rebote)
    const topples = !this.kind.shape || String(this.kind.shape) === "mech", heavy = topples && (!!this.kind.boss || !!this.kind.shape); // los robots grandes de suelo tambien caen
    if (!this.alive && this.deathTilt === 0 && topples) { this.deathTilt = 0.01; if (Math.abs(this.deathDir.x) + Math.abs(this.deathDir.y) < 0.1) this.deathDir.y = -1; } // (muertes sin disparo: fuego, súper…)
    // Sin Rapier (o si este cuerpo no va a pasar por él): caída ligera contra el suelo y las paredes
    if (!this.alive && !this.soft && !this.ragdolled && this.model?.humanoid && this.deadT < 0.5 && (!SoftFall.rapier || this.noRapier || this.noRagdoll || this.deadT > 0.12)) {
      const h = this.deathHit ?? this.idleHit;
      this.soft = SoftFall.make(this.model.rig, { hit: h, launch: this.launch, scale: this.kind.scale ?? 1, boxes: blockers(), ground: groundY, gun: this.gunWrist?.children.length ? this.gunWrist : null, rigid: this.stiffDeath });
    }
    const limpBody = !this.ragdolled && !this.soft; // (el cuerpo aún lo mueve esta función)
    if (this.soft && !this.ragdolled) this.soft.update(dt);
    else if (!this.alive && this.deathTilt > 0 && !this.ragdolled) {
      const k = Math.min(1, this.deadT / (heavy ? 0.85 : 0.62)), fall = k < 0.85 ? Math.pow(k / 0.85, 1.8) : 1 - Math.sin((k - 0.85) / 0.15 * Math.PI) * 0.06;
      this.deathTilt = 0.01 + fall * (topples ? (heavy ? 1.48 : 1.42) : 0.5);
      this.deathOff.addScaledVector(this.deathV, dt); this.deathV.multiplyScalar(Math.max(0, 1 - 4 * dt));
      if (!this.stiffDeath) this.legs.forEach((l) => (l.rotation.x = -Math.min(0.9, k * 1.6) * 0.6));
    }
    const dt2 = this.deathTilt > 0.02 ? this.deathTilt : 0;
    // (sacudida del jefe: vibración corta y de alta frecuencia al encajar el impacto)
    const shake = this.bossShakeT > 0 ? Math.sin(this.looseT * 72) * 0.03 * Math.min(1, this.bossShakeT / 0.2) : 0;
    if (limpBody) { this.body.rotation.x = this.flinch.x + (this.alive ? limp * 0.2 * this.limpK : 0) + dt2 * this.deathDir.y + (this.alive ? this.pose.lean : 0) + shake; this.body.rotation.z = this.flinch.y + limp * (0.08 + 0.14 * this.limpK) * this.limpSide - dt2 * this.deathDir.x + (this.alive ? this.pose.roll : 0) - shake * 0.6; this.body.rotation.y = (this.alive ? this.hitTwist : 0); }
    this.hitGlow = Math.max(0, this.hitGlow - dt * 9);
    // Lerp del brillo de impacto: normal 0.125 y crítico 0.25 (antes del suavizado, 0.55); con «Reducir destellos», la mitad
    const glowK = this.hitGlow * (settings.reduceFlash ? 0.25 : 0.5);
    for (let i = 0; i < this.mats.length; i++) { const m = this.mats[i]; if (this.glowSkip.has(m) || this.charred) continue; m.emissive.copy(this.baseEm[i]).lerp(this.glowColor, glowK); }
    if (limpBody) this.body.position.set((this.stunT > 0 ? (Math.random() - 0.5) * 0.03 : 0) + this.pushOff.x + this.deathOff.x, -limp * limpDip - (this.alive ? this.pose.dip + this.hitDip : 0) + this.bobY + (this.alive ? this.alertLift * 0.05 : 0), this.pushOff.z + this.deathOff.z);
    const kp = this.fallT >= 0 && !this.ragdolled ? knockPose(this.fallT) : null;
    if (kp) {
      const s = this.kind.scale ?? 1, a = kp.tilt * 1.5; this.body.rotation.x -= a; this.body.position.y += ((LIE_LIFT[this.kind.key] ?? 0.2) * Math.sin(a) - 0.3 * kp.crouch * (1 - kp.tilt)) * s;
      // Brazos abiertos al caer y piernas que ceden; al levantarse se apoya en las rodillas
      const R = this.model!.rig, bend = (n: string, x: number, z: number, k: number) => { const o = R.get(n); if (o) { o.rotation.x += (x - o.rotation.x) * k; o.rotation.z += (z - o.rotation.z) * k; } }, k = Math.max(kp.tilt, kp.crouch);
      bend("mov_brazo_izq", 0.75, 0.5, kp.tilt); bend("mov_brazo_der", -0.75, 0.5, kp.tilt); bend("mov_antebrazo_izq", 0, 0.5, kp.tilt); bend("mov_antebrazo_der", 0, 0.5, kp.tilt);
      bend("mov_muslo_izq", 0, 0.25 + 1 * kp.crouch, k); bend("mov_muslo_der", 0, 0.55 + 0.3 * kp.crouch, k); bend("mov_espinilla_izq", 0, -0.35 - 1.1 * kp.crouch, k); bend("mov_espinilla_der", 0, -0.8 - 0.7 * kp.crouch, k);
    }
    this.stepFeet(dt);
    // Escaneo: al morir se desintegra de arriba abajo; al reaparecer se compila de abajo arriba
    const wy = this.group.getWorldPosition(_gv).y; // (temporal del módulo _gv: muere aquí, solo se lee .y)
    const sm = this.scan.material as THREE.MeshBasicMaterial;
    if (!this.alive) {
      this.deadT += dt;
      let h = this.top;
      // (primero cae; luego se desintegra de arriba abajo)
      // (con ragdoll, el cuerpo cae con física y se funde más tarde, a los 4–5 s)
      const late = this.ragdolled ? 3.4 : this.soft ? 1.5 : heavy ? 1 : 0; // el peso pesado queda tumbado antes de desintegrarse
      if (this.deadT < 0.85 + late) h = this.top + 1;
      else if (this.deadT < 1.55 + late) h = this.top * (1 - (this.deadT - 0.85 - late) / 0.7);
      else if (this.deadT < 4.0) h = 0;
      else if (this.deadT < 4.8) h = this.top * ((this.deadT - 4.0) / 0.8);
      else if (!this.respawn) { this.gone = true; h = 0; }
      else { this.quitaMunones(); this.alive = true; if (this.kind.key === "sentinel") SENTINELS.add(this); this.ragdolled = false; this.physRagdoll = null; this.soft?.restore(); this.soft = null; this.noRapier = false; this.deathHit = null; for (const l of this.layers) l.value = l.max; for (const m of this.severed) m.visible = true; this.severed = []; for (const u of this.cutUndo) u(); this.cutUndo = []; this.noRagdoll = false; this.deathTilt = 0; this.deathV.set(0, 0, 0); this.deathOff.set(0, 0, 0); this.stasisB = null; this.launch = null; this.cutLog.length = 0; this.pendingCuts = []; this.trail = null; this.unchar(); this.stiffDeath = false; }
      this.clip.constant = wy + h;
      this.scan.position.y = h; sm.opacity = h > 0.02 && h < this.top - 0.02 ? 0.9 : 0;
    } else { this.clip.constant = wy + this.top + 1; sm.opacity = 0; }
    this.scan.visible = sm.opacity > 0; // (19/12: a opacidad 0 seguia costando una llamada por muneco)
    this.refrescaBarra(dt, camera, viewW, viewH);
  }

  /** Última parte del fotograma: estado y colocación de la barra de vida. Separada de update() para poder probar que
   *  con el mismo estado no reescribe el DOM (bloque D). Los anchos y estilos se escriben por nodos cacheados solo si
   *  el valor cambió respecto al que ya hay (patrón del dataset.want del jefe; una escritura externa no queda
   *  enmascarada) y las clases, según el último estado aplicado (patrón de shownSt). */
  private refrescaBarra(dt: number, camera: THREE.Camera, viewW: number, viewH: number) {
    const b = this.bar;
    const hp = this.layers[this.layers.length - 1];
    const hpW = Math.max(0, (hp.value / hp.max) * 100);
    const w = `${hpW}%`;
    if (this.elHp.style.width !== w) this.elHp.style.width = w;
    // Daño reciente: se queda en blanco ~0,4 s y luego baja hasta la vida actual
    if (hpW > this.lagW || !this.alive && this.deadT > 1) this.lagW = hpW;
    if (this.lagHold > 0) this.lagHold -= dt; else this.lagW += (hpW - this.lagW) * Math.min(1, dt * 6);
    const lw = `${Math.max(hpW, this.lagW)}%`;
    if (this.elLag.style.width !== lw) this.elLag.style.width = lw;
    const tgl = (c: keyof typeof this.barCls, on: boolean) => { if (this.barCls[c] !== on) { this.barCls[c] = on; b.classList.toggle(c, on); } };
    tgl("status-fire", this.burnT > 0); tgl("status-bleed", this.bleedT > 0); tgl("status-shock", this.stunT > 0); tgl("status-frozen", this.holdT > 0); tgl("status-stasis", !!this.stasisB); tgl("ally", this.ally);
    const st = this.stasisB ? "stasis" : this.holdT > 0 ? "frozen" : this.stunT > 0 ? "shock" : this.burnT > 0 ? "fire" : this.bleedT > 0 ? "bleed" : "";
    if (st !== this.shownSt) { this.shownSt = st; if (st) b.dataset.st = t(`st.${st}`); else delete b.dataset.st; }
    if (this.kind.boss) {
      // Barra del jefe arriba, solo durante el combate con él (se oculta 12 s después del último golpe).
      // Como mucho 2 a la vista: aquí se marca el deseo (dataset.want) y layoutBossBars reparte los huecos y el «+N».
      this.engagedT = Math.max(0, this.engagedT - dt);
      const want = this.engagedT > 0 || this.alwaysBar || (!this.alive && this.deadT < 2);
      { const dw = want ? "1" : ""; if (b.dataset.want !== dw) b.dataset.want = dw; }
      const bo = this.alive ? "1" : "0.4";
      if (b.style.opacity !== bo) b.style.opacity = bo;
      if (b.parentElement) layoutBossBars(b.parentElement); else { const bd = want ? "" : "none"; if (b.style.display !== bd) b.style.display = bd; }
      return;
    }
    const top = this.group.localToWorld(_gv.set(0, barHeight(this.kind), 0)); // (_gv: temporal del módulo, muere en el fotograma)
    const at = barPoint(top, camera, viewW, viewH), dist = at?.dist ?? Infinity;
    // La sala de oleadas está detrás de la pared del fondo: solo se ven las barras de la sala en la que está el jugador
    const sameRoom = (camera.position.z > WAVES_ROOM_Z) === (this.group.position.z > WAVES_ROOM_Z);
    // Como en Borderlands o Destiny: la barra solo se ve al mirar al enemigo o tras dañarlo, y se desvanece al acabar
    this.engagedT = Math.max(0, this.engagedT - dt);
    const aim = !!at && this.alive && sameRoom && dist < BAR_FAR && Math.hypot(at.nx * viewW / viewH, at.ny) < 0.05; // cerca del centro de la mira
    const eye = Dummy.showAllBars && this.alive && sameRoom && dist < 30; // (la mejora que enseña todas las barras sí atraviesa muros)
    // E36: detrás de una pared no hay barra (antes, apuntar hacia un muro enseñaba la de cualquiera a 70 m al otro lado)
    if (aim || this.engagedT > 0) {
      this.barLosT -= Math.max(dt, 1 / 240);
      if (this.barLosT <= 0) { this.barLosT = 0.15; const e = _gt.setFromMatrixPosition(camera.matrixWorld); this.barLos = this.group.visible && (!segmentBlocked(e, top) || !segmentBlocked(e, this.center)); } // (_gt y _gv: temporales del módulo; segmentBlocked solo los lee)
    } else this.barLosT = 0;
    if ((aim && this.barLos) || eye) this.engagedT = Math.max(this.engagedT, 1.5);
    const visible = !!at && dist < BAR_FAR && this.alive && sameRoom && this.engagedT > 0 && (this.barLos || eye);
    const op = String(Math.min(1, this.engagedT / 0.8));
    if (b.style.opacity !== op) b.style.opacity = op;
    const disp = visible ? "" : "none";
    if (b.style.display !== disp) b.style.display = disp;
    if (visible) tgl("far", dist > NAME_FAR);
    if (visible) { const tf = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%) scale(${barScale(dist)})`; if (b.style.transform !== tf) b.style.transform = tf; }
  }
}

/** Números de daño flotantes. */
export class DamageNumbers {
  private items: { el: HTMLDivElement; pos: THREE.Vector3; t: number; vx: number; key?: object; crit: boolean; sum: number; color: string }[] = [];
  constructor(private overlay: HTMLElement) {}
  /** Número de daño. Los impactos seguidos al mismo enemigo (mismo tipo, crítico o no) se suman en un solo número que sube. */
  spawn(amount: number, color: string, crit: boolean, at: THREE.Vector3, key?: object) {
    if (amount < 0.5) return;
    const prev = key ? this.items.find((x) => x.key === key && x.crit === crit && x.t < 0.45 && x.color === color) : null;
    if (prev) { prev.sum += amount; prev.el.textContent = String(Math.round(prev.sum)); prev.t = Math.min(prev.t, 0.12); prev.el.classList.remove("bump"); void prev.el.offsetWidth; prev.el.classList.add("bump"); return; }
    const el = document.createElement("div");
    el.className = "dmg" + (crit ? " crit" : "");
    el.textContent = String(Math.round(amount));
    el.style.color = color;
    this.overlay.appendChild(el);
    this.items.push({ el, pos: at.clone(), t: 0, vx: (Math.random() - 0.5) * 0.6, key, crit, sum: amount, color });
    if (this.items.length > 60) this.items.shift()!.el.remove();
  }
  update(dt: number, camera: THREE.Camera, w: number, h: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.t += dt;
      it.pos.y += dt * 0.9; it.pos.x += it.vx * dt;
      const p = _gt.copy(it.pos).project(camera); // (_gt: temporal del módulo, como en refrescaBarra; el clon solo servía para proyectar y moría aquí — los números guardan su pos propio y nada retiene p)
      it.el.style.transform = `translate(${(p.x * 0.5 + 0.5) * w}px, ${(-p.y * 0.5 + 0.5) * h}px) translate(-50%, -50%) scale(${it.t < 0.1 ? 1 + (0.1 - it.t) * 6 : 1})`;
      it.el.style.opacity = String(Math.max(0, 1 - Math.max(0, it.t - 0.6) / 0.4));
      it.el.style.display = p.z < 1 ? "" : "none";
      if (it.t > 1) { it.el.remove(); this.items.splice(i, 1); }
    }
  }
}

/** Coloca de una vez los muñecos del campo de tiro. */
export function spawnDummies(...a: Parameters<typeof creaDummies>): Dummy[] { const it = creaDummies(...a); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
/** Muñecos del campo de tiro. Por trozos: cada muñeco son decenas de piezas y los quince de golpe eran medio segundo. */
export function* creaDummies(scene: THREE.Scene, lanes: number[], overlay: HTMLElement, onDamage: ConstructorParameters<typeof Dummy>[4], pt: (x: number, z: number) => THREE.Vector3 = (x, z) => new THREE.Vector3(x, 0, z)): Generator<void, Dummy[]> {
  const list: Dummy[] = [];
  const at = (kind: keyof typeof KINDS, p: THREE.Vector3) => { const d = new Dummy(KINDS[kind], `${kind}-${list.length}`, p, overlay, onDamage); scene.add(d.group); list.push(d); return d; };
  // (los del campo de tiro: coordenadas locales del campo, línea de tiro en z = 0; `pt` los lleva a su sala y miran a la línea)
  const face = pt(0, 0).sub(pt(0, -1)), yaw = Math.atan2(face.x, face.z);
  const add = (kind: keyof typeof KINDS, x: number, z: number) => { const d = at(kind, pt(x, z)); d.group.rotation.y = yaw; return d; };
  // Tamaños distintos (pequeño, normal, grande), todos solo con vida
  add("small", lanes[0], -10); add("basic", lanes[1], -15); add("sturdy", lanes[2], -25); yield;
  add("basic", lanes[3], -25); add("large", lanes[4], -35); add("small", lanes[5], -50); yield;
  add("large", lanes[0], -40); add("basic", lanes[5], -18); add("small", lanes[2], -12); yield;
  add("basic", 0, -20).setPath(pt(-14, -20), pt(14, -20), 3);
  add("elite", 0, -42).setPath(pt(12, -42), pt(-12, -42), 2.2);
  yield; add("boss", 0, -64); yield;
  // Zona de entrenamiento (puños y pruebas): tres muñecos en el pasillo lateral del campo de tiro, junto a la pared,
  // mirando hacia el círculo de pruebas (en coordenadas del campo: x = -21,5; el campo va girado, así que miran a -x)
  for (const z of [-6, -8.5, -11]) at(z === -8.5 ? "basic" : "small", pt(-21.5, z)).group.rotation.y = -Math.PI / 2;
  return list;
}
