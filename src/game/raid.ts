import { unstickPoint } from "./projblock";
// Incursión: mapa generado (raidgen.ts) que se construye lejos del complejo, salas que se cierran al entrar hasta
// acabar con sus enemigos, salas de botín y un jefe al final. Al ganar o morir se vuelve al vestíbulo (main.ts).
// Sin luces nuevas (el número de luces es fijo): paneles emisivos en el techo y barreras aditivas en las puertas.
import { EV, GOODS, eventFits, makeEvent, type Good, type RoomEvent, type RoomEventKind } from "./roomevent";
import { EventView } from "./eventview";
import { SHOWCASE, showcasePrice } from "./shop";
import type { RarityId } from "../weapons/types";
import { RARITIES } from "../weapons/generator";
import type { PlanMarks } from "./floorplan";
import { toned, toneOr } from "./colorblind";
import * as THREE from "three";
import { aroSuelo } from "./arosuelo";
import { setFoeTheme } from "./enemyvariant";
import { buildSigns, roomName, type Signage } from "./signage";
import { getLang } from "../i18n";
import { SKIES, Sky, skyOwner } from "./sky";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { dataPanel } from "./simtex";
import { disposeObject3D } from "./dispose";
import { materializeStep, newMaterializeState, resetMaterializeState, type MaterializeState } from "./materialize";
import { Breakables, breakKind, type BreakKind } from "./breakables";
import { mergeStatic } from "./merge";
import { LumBatch, SignSheet } from "./lummesh";
import { lightLeg, lightRoom } from "./raidlum";
import { corridorDecor, type DecorMat } from "./corridordecor";
import { clipToLanes, doorLanes } from "./doorclip";
import { planCorridors } from "./corridorplan";
import { legGear, type GearMat } from "./corridorgear";
import type { PropPart } from "./props/catalog";
import { viste } from "./torreobra";
import { CELL, DOOR_W, RAID_THEMES, VERTICAL_STYLES, verticalRoom, clearCabin, doorWidth, doorsOf, generateRaid, isSurface, roomEnemies, rng, roomGoalSay, topOf, type RaidBox, type RaidMap, type RaidOptions, type RaidRoom } from "./raidgen";
import type { DecoRole } from "./roomsets";
import { kitFor } from "./themes";
import { ALBEDO_CAP, dressPainted, paintedTex } from "./paintedtex";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemeWorld } from "./themes/kit";
import { dress, dressObject, projectUV, surfaceMat } from "./surfmaps";
import { gateSound } from "./audio";
import { AMBIENCES, ambOfTheme, type RaidPlace } from "./ambdefs";
import type { Space } from "./acoustics";
import { layoutCoreProps, layoutRoomProps, propSolidBox, type PropAmbience } from "./props/place";
import { coverMeshes, propGroup } from "./props/mesh";
import { COVER_STYLE, coverGear } from "./props/covergear";
import { Gate, gateSinks, GATE_T, preloadGateLeaves } from "./gates";
import { tagPbr } from "./pbrmaterials";
import { puertasGuia, salaFinal } from "./camino";
import { settings } from "./settings";
import { surfPlan, type Patch } from "./surfgear";
import { decalMesh, liftMat, patchGeometry } from "./surfmesh";
import { enemyGround } from "./ground";
import { nivelDe } from "../data/niveles";
import { Lugar } from "./lugar/lugar";
import { NORMAL } from "./lugar/planta";
import type { Nivel } from "../data/niveles/tipos";
import { climbWaypoint } from "./enemyai";
import type { CampaignRun } from "./campaignrun";
import type { LevelEvent, LevelEventKind, LootPiece } from "./campaign";
import { campaignRaidOptions, prepareCampaignMap } from "./campaign";
import { pickObjectiveSpot } from "./objspot";
import { vistePieza } from "./collect3d";
import { COLLECTIBLES, type Collectible } from "./hallcollect";
import { collectibleSpot, type CollectibleSpot } from "./collectspawn";
import { RoomGrid } from "./roomgrid";
import { pickSpawnPoint } from "./spawnpoint";
import { RaidExtras, type ExtraPrompt } from "./raidextras";
import { EXTRA_ODDS, planExtras } from "./secretplan";
import { EscortTask, HackTask, HuntTask, ReactorTask, TASK_KINDS, TASK_SIZE, isTask, makeTask, taskFits, type RoomTask, type TaskHud, type TaskKind } from "./roomtask";
import { TaskView } from "./goalview";
import { segmentBlocked } from "./projblock";
import { COFRE, sitioLibre } from "./torresitio";
import type { Objective } from "./campaign";
import type { Dummy } from "./dummies";
import { CoreBossFight, type Waves } from "./waves";
import { StageBossFight } from "./bossfight";
import { STAGE_BOSS_KINDS } from "./stageboss";
import { jefeDeClave, preparaJefe } from "./shaftjefemodelo";
import type { KINDS } from "./dummies";

/** Origen del mapa de la incursión (lejos del complejo; la niebla lo separa). */
export const RAID_ORIGIN = new THREE.Vector3(700, 0, 0);
const SOLID_COVERS = new Set<string>(["pillar", "rack", "block", "wall", "crate", "barrier"]);
/** Solo para el rayo de los disparos: no se dibuja. */ const INVISIBLE = new THREE.MeshBasicMaterial({ visible: false });
const CH = 4.2;

/** De qué color saltan los trozos de cada cosa. */
const TROZOS = { madera: [0x8a6a48, 0x6d5238, 0xa5815a, 0x3c3f42], metal: [0x5c6368, 0x3a3f44, 0x7c858b, 0x8a8f92], cristal: [0xbfe0e6, 0x9fc4cc, 0xdcebee], muro: [0x9a958b, 0x7f7a72, 0x6b675f, 0xb0aba0] } as const;
export interface RaidHooks {
  /** Se rompe algo de un nivel (mueble, cristal, muro flojo): polvo y ruido según de qué es. */ onRoto?(at: THREE.Vector3, clase: "madera" | "metal" | "cristal" | "muro", box: THREE.Box3): void; /** Revienta un bidón. */ onBidon?(at: THREE.Vector3): void;
  mobs: Waves; colliders: THREE.Box3[]; shootables: THREE.Object3D[];
  toast(msg: string): void;
  /** Sala despejada (índice entre las de combate, total). */ onClear(n: number, of: number): void;
  onWin(): void;
  /** Cofre de una sala de botín abierto; `rarity` = rareza autorada del cofre (campaña) y `loot` = su botín escrito (cofre de la sala secreta), si los tiene. */ onChest(at: THREE.Vector3, rarity?: RarityId, loot?: readonly LootPiece[]): void;
  /** Aviso del objetivo de la sala o de una fase del jefe (clave de texto y parámetros). */ announce(key: string, p?: Record<string, string | number>): void;
  /** Fase nueva del jefe (2 o 3): golpe de efecto en main. */ onBossPhase?(n: number): void;
  /** Campaña: un objetivo de la cadena se ha cumplido (para el aviso y el sonido). */ onObjective?(): void;
  /** Campaña: la partida se ha perdido por un objetivo (dron destruido, mensajero escapado, mecha agotada…). */ onFail?(): void;
  /** Campaña: suceso de nivel con efecto en el jugador o la escena (gravedad baja, apagón, mercader). */ onLevelEvent?(kind: LevelEventKind): void;
  /** Coleccionable de incursión recogido al acercarse: `id` del catálogo de hallcollect.ts (una vez). */ onCollect?(id: string): void;
  /** Objetivo de sala: paso cumplido, alarma o descarga del reactor, conseguido o fallado (sonido y sacudida en main). */ onTask?(ev: "step" | "alarm" | "burst" | "done" | "fail", at: THREE.Vector3): void;
  /** Una cobertura pierde `n` fragmentos alrededor de `at` (breakables.ts): polvo, sonido y sacudida en main. */ onBreak?(at: THREE.Vector3, n: number, kind: BreakKind, bounds: THREE.Box3): void;
  /** Reto opcional superado: suelta su premio. */ onDare?(at: THREE.Vector3): void;
  /** Usa los niveles hechos a mano (src/data/niveles) donde los haya; sin esto, siempre el generador. */ lugares?: boolean; /** Botiquín usado (niveles a mano). */ onHeal?(n: number): boolean | void; /** Gira un poco (0–1) la vista hacia un rumbo: al meterse en un escondite. */ onTurn?(yaw: number, k: number): void; /** Frío: mientras dura no se recupera vida. */ onCold?(si: boolean): void; /** Corriente de aire que lo lleva hacia arriba a `v` m/s. */ onLift?(v: number, dt: number): void;
  /** Impulsor pisado: lanza al jugador (velocidad vertical y empuje horizontal). */ launch?(vy: number, vx: number, vz: number): void;
  /** Evento de sala: aviso que se acerca, máquina manejada o puesto que llega (sonido). */ onEvent?(ev: "alarm" | "step" | "land", at: THREE.Vector3): void;
  /** Evento de sala: apagón, 0 = luz normal, 1 = a oscuras (main baja la exposición). */ onDark?(k: number): void;
  /** Aspecto de la etapa (tema actual o null al salir): main ajusta exposición y bloom para que no deslumbre. */
  onLook?(theme: string | null): void;
  /** Cielo sencillo (calidad baja). */
  lowSky?(): boolean;
  /** Calidad Baja activa: desactiva el barrido de materialización de sala (07). */
  low?(): boolean;
  /** Materiales nuevos del mapa montados: main aplica los PBR KTX2 (pbrmaterials.ts) a los etiquetados. */
  applyPbr?(): void;
}
/** Temas con suelo/emisivos que se quemaban en blanco (notas): se atenúan reflejos y emisivos, y bajan bloom/exposición. */
const DIMMED: Record<string, number> = { datacore: 0.6, foundry: 0.55, reactor: 0.55, nexus: 0.6, citadel: 0.6 };
/** Temas que seguían apagados: se les levanta la lectura del mapa con un emisivo suave sobre la propia textura. */
const LIFTED: Record<string, boolean> = { datacore: true, citadel: true };
/** Tapa invisible de la compuerta cerrada: para las balas (el dibujo son las hojas de gates.ts). */
const GATE_STOP = new THREE.MeshStandardMaterial({ color: 0x8d959d, metalness: 0.6, roughness: 0.5, visible: false });
interface RoomState { /** El jugador ha entrado (mapa). */ seen?: boolean; room: RaidRoom; started: boolean; cleared: boolean; queue: string[]; spawnT: number; second: string[]; t: number; barriers: { mesh: THREE.Mesh; box: THREE.Box3 }[]; chest?: THREE.Group; /** Campaña: botín escrito que cae en esta sala (HandLevel.loot). */ loot?: LootPiece[];
  /** Campaña: objetivo de la sala, oleadas que faltan (survive), objetivo prioritario, generadores y refuerzos del hack. */
  obj?: Objective | null; more?: string[][]; target?: Dummy; pylons?: Dummy[]; reinforceT?: number;
  /** Campaña: aviso de "fuera del anillo" (evita repetirlo cada fotograma). */
  hackHintT?: number;
  /** Jefe final de la campaña: el núcleo (muñeco) y su pelea (fases y ataques). */
  core?: Dummy; coreFight?: CoreBossFight;
  /** Jefes propios de las etapas 3, 4, 7 y 9 (stageboss.ts → bossfight.ts). */
  stageBoss?: StageBossFight;
  /** Enemigos de esta sala (para saber si está limpia sin contar los de las demás). */
  mobs: Dummy[];
  /** Sala ya poblada al generar el nivel (04/12): sin barreras ni oleadas; sus enemigos esperan a que entres. */
  pre?: boolean;
  /** Segundos seguidos sin ningún enemigo vivo dentro de la sala (para abrirla si se han escapado). */
  escT?: number;
  /** Objetivo de sala en marcha (roomtask.ts), su dibujo, la caja del carro, el objetivo de la caza y sus guardaespaldas. */
  task?: RoomTask | null; view?: TaskView; cartBox?: THREE.Box3; prey?: Dummy; guards?: Dummy[]; preyOut?: number;
  /** Evento a mitad de sala (roomevent.ts), su dibujo, el enemigo de élite y la caja del mercader. */
  ev?: RoomEvent; evView?: EventView; foe?: Dummy; evBox?: THREE.Box3;
  /** Segundos seguidos del jugador fuera de la sala cerrada. */ outT?: number;
  // Objetivos nuevos (campaña): estado de los marcadores de esta sala.
  zoneG?: THREE.Group; /** Ya ha pisado la zona de ahora (antes no cuenta el tiempo fuera). */ zoneIn?: boolean;
  chargeG?: THREE.Group[]; charges?: number; chargeCd?: number;
  frags?: THREE.Group[];
  courier?: Dummy; courierMark?: THREE.Object3D;
  switches?: THREE.Group[]; switchOrder?: number[]; 
  coreG?: THREE.Group; coreMark?: THREE.Object3D; coreT?: number; coreOpen?: boolean;
  captive?: THREE.Group; captiveHp?: number; captiveMax?: number;
  /** Campaña: suceso de nivel asignado a esta sala y registro recogible de la etapa. */
  cpEv?: LevelEvent;
}

const PALETTES = [
  // (más oscuras y con neón, como las salas de las referencias de Coded Arms)
  { floor: "#4e545c", wall: "#5e646d", trim: 0xff4a8a, accent: 0x3fd0d8 },  // instalación
  { floor: "#3e4856", wall: "#4e5b6b", trim: 0x3a9ad8, accent: 0x7affc8 },  // laboratorio azul
  { floor: "#4e4842", wall: "#625a50", trim: 0xc99a2e, accent: 0xff7a4a },  // almacén oxidado
  { floor: "#3a3e3a", wall: "#4a524a", trim: 0x9aff3a, accent: 0xd8ff5a },  // planta química
  { floor: "#45383a", wall: "#57474a", trim: 0xff3a3a, accent: 0xffa040 },  // alerta roja
];
/** Enemigos que se apuestan en alto cuando la sala tiene balcones o azoteas. */
const PERCHERS: readonly string[] = ["sniper", "cybergrenadier", "cyberrifle", "turret", "caster", "commander", "cybermarker", "cybersuppress", "cyberscout", "cyberlight"];
/** Objetivos nuevos (encargo «objetivos variados»): sellan la sala como hack/destroy. */
const NEW_OBJECTIVES: readonly Objective["type"][] = ["escort", "defend", "reactor", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue"];
/** Lo que no se tapa con atrezo ni columnas: pasarelas, escaleras, recortes, balcones, edificios, impulsores y fosos. */
const bulky = (c: RaidBox) => isSurface(c) || c.kind === "notch" || c.kind === "pad" || c.kind === "hazard";

/**
 * Radio del chaflán de una caja estática (15/12, encargo «más detalle»): solo piezas tochas y de tamaño de
 * prop —los tres lados ≥ 0,55 m y el mayor ≤ 6,5 m—, que son las coberturas, cajas y marcos que el jugador ve
 * y toca. Muros, losas, lamas, tubos y molduras (con un lado fino) y las piezas kilométricas quedan como caja
 * plana: son demasiadas para el presupuesto de triángulos y el bisel no se vería. Cada chaflán cuesta +96
 * triángulos (de 12 a 108, 1 solo segmento) y no añade draw calls (sigue indexado → mergeStatic lo fusiona).
 */
const propBevel = (w: number, h: number, d: number) => {
  const mn = Math.min(w, h, d), mx = Math.max(w, h, d);
  return mn >= 0.55 && mx <= 6.5 ? Math.min(0.06, mn * 0.1) : 0;
};
/** Suelo de energía del foso: franjas diagonales y vetas (pixelado). */
function hazardTex() { return paintedTex((g) => {
  g.fillStyle = "#401a08"; g.fillRect(0, 0, 32, 32);
  for (let i = -32; i < 32; i += 8) { g.fillStyle = "#ffffff"; for (let k = 0; k < 32; k++) g.fillRect((i + k) & 31, k, 3, 1); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.5})`; g.fillRect(Math.floor(Math.random() * 32), Math.floor(Math.random() * 32), 1, 1); }
}, 32, 32, { repeat: [6, 6] }); }
/** Retícula holográfica del barrido de materialización de sala (07): rejilla blanca sobre transparente, repetible. */
function scanTex() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = 2;
  for (const p of [1, 17, 33, 49]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 64); g.moveTo(0, p); g.lineTo(64, p); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,1)";
  for (const x of [17, 33, 49]) for (const y of [17, 33, 49]) g.fillRect(x - 2, y - 2, 4, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Paneles de pared: placas con juntas, remaches y una banda inferior más oscura (pixelado, como el resto). */

export class Raid {
  active = false;
  map: RaidMap | null = null;
  opt: RaidOptions = { rooms: 6, difficulty: 0 };
  /** Ambientación del atrezo colocada en buildMap (incursión por tema, defensa, hack, shaft o campaña). */
  propMode: PropAmbience = "incursion";
  private group = new THREE.Group();
  /** Barrido de materialización de sala (07): plano aditivo, sin luces, visible solo durante el barrido. */
  private scan: THREE.Mesh | null = null;
  private scanState: MaterializeState = newMaterializeState();
  private boxes: THREE.Box3[] = [];
  private states: RoomState[] = [];
  /** Compuertas de cada sala (gates.ts) y las cajas de las que se están abriendo: dejan pasar cuando el hueco ya es ancho. */
  private gates = new Map<number, Gate[]>();
  private releasing: { box: THREE.Box3; mesh: THREE.Mesh; t: number }[] = [];
  /**
   * Blancos que añadió este mapa (04/12, «paredes invisibles»): al fusionar lo estático, las piezas salen del grupo pero
   * siguen en la lista de blancos como molde del impacto; end() no las encontraba al recorrer el grupo y se quedaban en
   * la misma zona para la incursión siguiente, parando balas donde ya no había nada.
   */
  private shot: THREE.Object3D[] = [];
  /** Superficies donde se puede estar de pie (coordenadas del mundo): balcones, puentes, azoteas, pasarelas, escalones. */
  private surfaces: THREE.Box3[] = [];
  /** Impulsores (centro en el mundo, dirección del empuje) y suelos que queman (foso). */
  private pads: { x: number; z: number; aim: [number, number]; cd: number; ring: THREE.Object3D }[] = [];
  private hazards: { x0: number; x1: number; z0: number; z1: number }[] = [];
  private burnT = 0;
  /** Kit de ambientación del tema y estado previo de fondo/niebla (se restaura al desmontar). */
  private kit: ThemeKit | null = null;
  /** Cartelería del mapa montado (signage.ts). */
  signs: Signage | null = null;
  private sky: Sky | null = null;
  private prevBg: THREE.Scene["background"] = null;
  private prevFog: THREE.Scene["fog"] = null;
  /** Animaciones de la etapa (aspas, cadenas, chispas, rachas). */
  private tickers: ((t: number, dt: number) => void)[] = [];
  private animT = 0;
  /** Suelo en (x, z): lo más alto de las superficies bajo el punto que no pase de `maxY` (0 = el piso). */
  floorAt(x: number, z: number, maxY = 99) {
    let g = 0;
    for (const b of this.surfaces) if (b.max.y <= maxY && b.max.y > g && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) g = b.max.y;
    return g;
  }
  private fightsDone = 0;
  /** Nivel hecho a mano en marcha (src/data/niveles): manda él, y nada del mapa por semilla. */ lugar: Lugar | null = null;
  /** Fases del jefe ya desatadas (al 66 % y al 33 % de vida). */ private bossPhase = 1;
  private won = false;
  /** Posición del jugador en el último fotograma (la usan los ataques del jefe núcleo). */
  private readonly playerPos = new THREE.Vector3();
  current: RoomState | null = null;
  constructor(private scene: THREE.Scene, private hooks: RaidHooks) {}

  get fights() { return this.states.filter((s) => s.room.kind === "fight" || s.room.kind === "boss").length; }
  get cleared() { return this.fightsDone; }
  get enemiesLeft() { if (this.lugar) return this.lugar.despiertos; return this.current && this.current.started && !this.current.cleared ? this.current.queue.length + this.roomLiving(this.current) : 0; }
  /** Vivos de una sala (sus enemigos, generadores y núcleo), sin contar los que esperan en otras. */
  private roomLiving(st: RoomState): number {
    for (const d of this.hooks.mobs.list) if (d.madre && st.mobs.includes(d.madre) && !st.mobs.includes(d)) st.mobs.push(d); // (crías de la portadora: también hay que acabar con ellas)
    return st.mobs.filter((d) => d.alive || d.cargada).length;
  }
  /** ¿Sala que se cierra y genera sus enemigos al entrar? Jefes, contrarreloj y oleadas, y los objetivos de aguantar. */
  private lockdown(st: RoomState): boolean {
    const r = st.room, o = st.obj;
    if (r.kind === "boss" || r.goal !== "purge" || r.enemies.includes("core") || r.enemies.includes("warden")) return true;
    return !!o && (o.type === "survive" || o.type === "hack" || o.type === "destroy" || o.type === "boss" || NEW_OBJECTIVES.includes(o.type));
  }
  private populated = false;
  private sleepers = new Map<Dummy, { st: RoomState; chase: NonNullable<Dummy["chase"]> }>();
  /**
   * 04/12 («que los enemigos se generen al generar el nivel»): las salas normales nacen pobladas. Sus enemigos esperan
   * quietos hasta que entras, les das o te acercas (y entonces despierta toda la sala), y no salen de ella: su objetivo
   * se recorta a la planta de la sala (no hay barreras y atravesarían paredes al perseguirte).
   */
  private populate(player: THREE.Vector3) {
    this.populated = true;
    for (const st of this.states) {
      if (!st.cleared && !st.started && this.lockdown(st)) for (const gate of this.gates.get(st.room.i) ?? []) gate.prepare(); // (las hojas, solo donde se cierra)
      if (st.cleared || st.started || !st.room.enemies.length || this.lockdown(st)) continue;
      st.pre = true;
      this.siembra(st, st.room.enemies, player);
    }
  }
  /** Pone enemigos dormidos en una sala; no salen de ella. */
  private siembra(st: RoomState, kinds: string[], player: THREE.Vector3) {
    for (const k of kinds) {
      const d = this.spawnIn(st, player, this.hooks.mobs.tropa(k)), c = d.chase; if (!c) continue;
      const base = c.target, r = st.room, O = RAID_ORIGIN, mx = r.w / 2 - 1, mz = r.d / 2 - 1;
      const clamp = (p: THREE.Vector3) => { p.x = THREE.MathUtils.clamp(p.x, O.x + r.cx - mx, O.x + r.cx + mx); p.z = THREE.MathUtils.clamp(p.z, O.z + r.cz - mz, O.z + r.cz + mz); };
      c.target = () => { const p = base().clone(); clamp(p); return p; }; c.clamp = clamp;
      this.sleepers.set(d, { st, chase: c }); d.chase = null;
    }
  }
  /** SHAFT// (Descenso): vuelve a poblar una sala ya limpia y vacía, lejos del jugador. Devuelve si había sitio. */
  repuebla(kinds: string[], player: THREE.Vector3, min = 14): boolean {
    const O = RAID_ORIGIN, l = this.states.filter((s) => s.room.kind === "fight" && s.cleared && s !== this.current && !this.roomLiving(s) && Math.hypot(O.x + s.room.cx - player.x, O.z + s.room.cz - player.z) > min + Math.max(s.room.w, s.room.d) / 2); if (!l.length) return false;
    this.siembra(l[Math.floor(Math.random() * l.length)], kinds, player); return true;
  }
  /** ¿Ha pisado el jugador esta sala? */ pisada(i: number) { return !!this.states[i]?.seen; }
  /** Salas de pelea ya limpias. */ get limpias() { return this.states.filter((s) => s.room.kind === "fight" && s.cleared); }
  private wake(player: THREE.Vector3, here: RoomState | null) {
    for (const [d, s] of this.sleepers) {
      if (!d.alive) { this.sleepers.delete(d); continue; }
      if (here === s.st || d.layers.some((l) => l.value < l.max) || d.group.position.distanceTo(player) < 8)
        for (const [e, t] of this.sleepers) if (t.st === s.st) { e.chase = t.chase; this.sleepers.delete(e); }
    }
  }
  /** Segundos que quedan del contrarreloj de la sala actual (null si no lo hay). */
  get timeLeft() { const c = this.current; return c && c.started && !c.cleared && c.room.goal === "timed" ? Math.max(0, c.room.limit - c.t) : null; }
  /** Sala de nodo (startNode, SHAFT//): despejada y, si tiene cofre, abierto. */
  get nodeDone() { const s = this.states[1]; return !!s && s.cleared && (!s.chest || !!s.chest.userData.open); }
  get inBoss() { return this.current?.room.kind === "boss" && this.current.started; }

  /** Construye el mapa y devuelve dónde aparece el jugador (y hacia dónde mira). */
  start(seed: number, opt: RaidOptions, prep?: (map: RaidMap) => void, post?: () => void): { pos: THREE.Vector3; yaw: number } {
    this.end();
    this.opt = opt; this.map = generateRaid(seed, opt); this.active = true; this.won = false; this.fightsDone = 0; this.bossPhase = 1;
    this.propMode = opt.props ?? "incursion";
    prep?.(this.map);
    if (opt.secrets) this.extras = new RaidExtras((this.map.extras = planExtras(this.map, opt.secrets === true ? EXTRA_ODDS : opt.secrets === "always" ? { ...EXTRA_ODDS, secret: 1 } : opt.secrets)));
    // (coleccionable opt-in: el punto se calcula sobre el mapa ya preparado; buildMap lo monta en su sala)
    this.pendingCollect = opt.collectibles ? collectibleSpot(this.map, seed) : null;
    this.build(this.map);
    post?.();
    const s = this.map.rooms[0], nx = this.map.rooms[1];
    const dir = new THREE.Vector3(nx.cx - s.cx, 0, nx.cz - s.cz).normalize();
    // (yaw 0 mira a −Z)
    return { pos: new THREE.Vector3(s.cx, 0, s.cz).add(RAID_ORIGIN), yaw: Math.atan2(-dir.x, -dir.z) };
  }

  /** Modo Hack: ¿la última sala de contrarreloj se superó a tiempo? */
  lastTimedOk = false;
  /** Modo Hack: construye una sola sala de nodo (con su entrada) y devuelve dónde aparece el jugador. */
  /**
   * Red de seguridad: una cobertura maciza siempre frena a quien anda y a las balas. Varios temas dibujan sus pilares y
   * estantes con mallas sueltas, sin caja, y se atravesaban. Si lo que ha añadido el tema desde la caja `from` no ocupa su
   * centro a la altura del cuerpo, se pone una caja con su tamaño (y una malla invisible para los disparos del jugador).
   */
  private solidCover(c: RaidBox, y0: number, from: number, g: THREE.Object3D) {
    const k = c.kind ?? "crate"; if (!SOLID_COVERS.has(k) || c.h < 0.5) return;
    const O = RAID_ORIGIN, x = O.x + c.x, z = O.z + c.z, y = y0 + Math.min(c.h, 1.7) / 2;
    for (let i = from; i < this.boxes.length; i++) { const b = this.boxes[i]; if (x > b.min.x - 0.05 && x < b.max.x + 0.05 && z > b.min.z - 0.05 && z < b.max.z + 0.05 && b.min.y < y + 0.35 && b.max.y > y - 0.2) return; }
    const f = k === "pillar" ? 0.86 : 1, m = new THREE.Mesh(new THREE.BoxGeometry(c.w * f, c.h, c.d * f), INVISIBLE); m.position.set(x, y0 + c.h / 2, z); m.userData.noMerge = true; g.add(m); m.updateMatrixWorld(true); this.hooks.shootables.push(m);
    const b = new THREE.Box3().setFromObject(m); this.boxes.push(b); this.hooks.colliders.push(b);
  }

  /** No empezar la sala aunque el jugador esté dentro (SHAFT//: con las puertas de la cabina cerradas). */
  holdBegin = false;
  /** Coberturas, barreras y columnas que se rompen (breakables.ts). */ breakables: Breakables | null = null;
  startNode(seed: number, kind: "fight" | "loot", enemies: string[], timed: number, palette: number, bare = false, clearFloor = false, vertical = false, props: PropAmbience = "shaft") {
    this.end();
    this.propMode = props;
    const base = generateRaid(seed, { rooms: 3, difficulty: 0 }), start = base.rooms[0], room = { ...base.rooms[1], kind, enemies, goal: (timed > 0 ? "timed" : "purge") as RaidRoom["goal"], limit: timed };
    if (kind === "loot" || bare || clearFloor) room.covers = []; // (clearFloor: SHAFT//, salas sin combate)
    if (bare) {
      // Defensa: sala amplia y distinta cada vez (tamaño, proporción y obstáculos al azar), con el centro y los anillos
      // de plataformas libres
      const r = rng(seed ^ 0x5bd1e995); room.w = 78 + Math.floor(r() * 23); room.d = 78 + Math.floor(r() * 23); room.h = 9 + r() * 4;
      // (mucho más grande: se aleja de la sala de entrada en la misma dirección para que no se solapen)
      { const dx = room.cx - start.cx, dz = room.cz - start.cz, L = Math.hypot(dx, dz) || 1, along = Math.abs(dx) > Math.abs(dz) ? (start.w + room.w) / 2 : (start.d + room.d) / 2, need = along + 8;
        if (L < need) { room.cx = start.cx + (dx / L) * need; room.cz = start.cz + (dz / L) * need; } }
      const R = Math.min(room.w, room.d) / 2 - 2, n = 14 + Math.floor(r() * 12);
      for (let i = 0, tries = 0; i < n && tries < 80; tries++) {
        const a = r() * Math.PI * 2, rr = R * (r() < 0.5 ? 0.46 + r() * 0.06 : 0.76 + r() * 0.12), x = room.cx + Math.cos(a) * rr, z = room.cz + Math.sin(a) * rr;
        if (room.covers.some((c) => Math.hypot(c.x - x, c.z - z) < 5)) continue;
        const pillar = r() < 0.4; room.covers.push(pillar ? { x, z, w: 1.4, d: 1.4, h: room.h, kind: "pillar" } : { x, z, w: 1.6 + r() * 2.4, d: 1 + r() * 1.4, h: 1.1 + r() * 0.6, kind: "crate" }); i++;
      }
    }
    this.map = { seed, rooms: [start, room], corridors: base.corridors.filter((c) => c.a < 2 && c.b < 2), palette, theme: base.theme };
    // SHAFT// (04/12, «que sea muchísimo más dinámico»): planta de combate de varias alturas (atrio, plaza o foso)
    if (vertical && kind === "fight" && !bare && !clearFloor) {
      const r = rng(seed ^ 0x2c1b3c6d); room.covers = []; room.style = VERTICAL_STYLES[Math.floor(r() * VERTICAL_STYLES.length)];
      verticalRoom(room, r, doorsOf(this.map, room));
      { const dx = room.cx - start.cx, dz = room.cz - start.cz, l = Math.hypot(dx, dz) || 1; clearCabin(room, { x: dx / l, z: dz / l }); } // (la cabina se abre dentro de esta sala)
    }
    this.opt = { rooms: 2, difficulty: 0 }; this.active = true; this.won = false; this.fightsDone = 0; this.bossPhase = 1; this.lastTimedOk = false;
    this.build(this.map);
    if (bare) { this.states[1].cleared = true; this.states[1].started = true; }
    const dir = new THREE.Vector3(room.cx - start.cx, 0, room.cz - start.cz).normalize();
    return { pos: new THREE.Vector3(start.cx, 0, start.cz).add(RAID_ORIGIN), yaw: Math.atan2(-dir.x, -dir.z) };
  }

  // ---------- Sala secreta, atajo y reto (raidextras.ts) ----------
  extras: RaidExtras | null = null;
  private readonly roomClear = (i: number) => !!this.states[i]?.cleared;
  /** Lo que se puede usar (o saber) justo delante del jugador; null si nada. */
  extraPrompt(p: THREE.Vector3, fx: number, fz: number): ExtraPrompt | null { if (this.lugar) { const d = this.lugar.delante(p, fx, fz); return d && { key: d.texto, use: d.usa }; } return this.extras?.prompt(p, fx, fz, this.roomClear) ?? null; }
  extraUse(p: THREE.Vector3, fx: number, fz: number): boolean { if (this.lugar) { const d = this.lugar.delante(p, fx, fz); d?.hacer?.(); return !!d?.hacer; } return !!this.extras?.use(p, fx, fz, this.roomClear); }

  /** Peleas de jefe con proyectiles propios (para el escudo magnético). */ get coreFights(): CoreBossFight[] { return this.states.flatMap((st) => (st.coreFight ? [st.coreFight] : [])); }
  /** Desmonta el mapa (al ganar, morir o salir). */
  end() {
    setFoeTheme(null); this.lugar?.quita(); this.lugar = null;
    this.populated = false; this.sleepers.clear();
    this.tickers = []; this.animT = 0;
    if (this.lastDark) { this.lastDark = 0; this.hooks.onDark?.(0); }
    if (this.kit) { this.scene.background = this.prevBg; this.scene.fog = this.prevFog; this.kit = null; this.sky?.dispose(); this.sky = null; skyOwner.on = false; }
    this.hooks.onLook?.(null);
    this.hooks.mobs.stop();
    for (const st of this.states) { st.coreFight?.dispose(); st.stageBoss?.dispose(); }
    for (const b of this.boxes) { const i = this.hooks.colliders.indexOf(b); if (i >= 0) this.hooks.colliders.splice(i, 1); }
    { const mine = new Set(this.shot); for (let i = this.hooks.shootables.length - 1; i >= 0; i--) if (mine.has(this.hooks.shootables[i])) this.hooks.shootables.splice(i, 1); this.shot = []; this.extras = null; }
    for (const b of [...this.states.flatMap((st) => st.barriers), ...this.releasing]) this.dropBarrier(b);
    this.releasing = []; this.gates.clear(); this.guiaPuertas = true; this.guiaClave = ""; this.guiaSala = 0; this.guiaT = 0; this.breakables?.clear(); this.breakables = null;
    // Todos los recursos del mapa (geometrías, materiales y texturas, incluidas las de líneas, puntos y sprites) se
    // liberan en un solo sitio (dispose.ts). Antes solo se recorrían mallas: cada visita dejaba basura en la GPU.
    this.group.traverse((o) => { const i = this.hooks.shootables.indexOf(o); if (i >= 0) this.hooks.shootables.splice(i, 1); });
    disposeObject3D(this.group);
    this.scene.remove(this.group); this.group = new THREE.Group();
    this.signs = null; this.scan = null; resetMaterializeState(this.scanState);
    this.boxes = []; this.states = []; this.sueltos = []; this.current = null; this.active = false; this.map = null;
    this.surfaces = []; this.pads = []; this.hazards = []; enemyGround.at = null; enemyGround.climb = null;
    this.campaign = null; this.exit = null; this.terminal = null; this.coreItem = null; this.pendingCollect = null; this.collectible = null;
    this.ally = null; this.failedSent = false; this.convoy = null;
    if (this.coreMine) { this.hooks.mobs.core = null; this.coreMine = false; }
  }

  // ---------- Objetivos de sala (roomtask.ts): incursión y campaña ----------
  /** El blanco de los enemigos (carro o antena) lo ha puesto este mapa: solo entonces se quita. */
  private coreMine = false;
  /** Suelo al que se llega andando desde donde está el jugador (sin pisar fosos ni impulsores, si se puede). */
  private grid(st: RoomState, from: THREE.Vector3): RoomGrid {
    const O = RAID_ORIGIN, r = st.room, hx = r.w / 2 - 0.8, hz = r.d / 2 - 0.8, cx = O.x + r.cx, cz = O.z + r.cz, rect = { x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz };
    // (con el jugador fuera de la sala, se mira desde una de sus puertas)
    if (Math.abs(from.x - cx) > hx + 0.4 || Math.abs(from.z - cz) > hz + 0.4) { const d = doorsOf(this.map!, r)[0]; from = new THREE.Vector3(cx + (d === "e" ? hx - 1 : d === "w" ? 1 - hx : 0), 0, cz + (d === "n" ? hz - 1 : d === "s" ? 1 - hz : 0)); }
    const pads = this.pads.map((p) => ({ x0: p.x - 0.9, x1: p.x + 0.9, z0: p.z - 0.9, z1: p.z + 0.9 }));
    // (pilares y estantes cuentan siempre: en archive, datacore, labyrinth, biolab y citadel el tema los dibuja sin colisión)
    for (const c of r.covers) if ((c.kind === "pillar" || c.kind === "rack") && (c.y ?? 0) < 1) pads.push({ x0: O.x + c.x - c.w / 2 - 0.35, x1: O.x + c.x + c.w / 2 + 0.35, z0: O.z + c.z - c.d / 2 - 0.35, z1: O.z + c.z + c.d / 2 + 0.35 });
    const a = new RoomGrid(rect, this.hooks.colliders, [from], { avoid: [...this.hazards, ...pads] });
    if (a.area * 0.25 > 60) return a; // (si el foso parte la sala y esto es un rincón, se cuenta también con cruzarlo)
    const b = new RoomGrid(rect, this.hooks.colliders, [from], { avoid: pads }); return b.area > a.area * 1.5 ? b : a;
  }
  /** Empieza el objetivo de la sala. Devuelve false si no cabe (incursión): se queda en limpiarla. */
  private beginTask(st: RoomState, kind: TaskKind, player: THREE.Vector3, o: Objective | null): boolean {
    const O = RAID_ORIGIN, r = st.room, raid = !o, g = this.grid(st, player), rnd = rng((((this.map?.seed ?? 1) ^ 0x2f6b1d) + r.i * 7919) >>> 0);
    if (raid && !taskFits(kind, g)) { const k = TASK_KINDS.find((x) => taskFits(x, g)); if (!k) return false; kind = k; }
    if (kind === "hunt") {
      if (raid) { st.queue.shift(); st.prey = this.spawnIn(st, player, (["cybercaptain", "cyberelite", "commander"] as const)[this.opt.difficulty]); }
      st.guards = [];
    }
    const task = (st.task = makeTask(kind, g, { raid, difficulty: this.opt.difficulty, hold: o?.hold, dist: o?.count, hp: o?.hp }, { x: player.x, z: player.z }, rnd, raid ? 3 : 2));
    // Lo sólido, a la lista de cajas: el hueco de alrededor lo garantiza el colocador
    for (const s of task.spots) if (s.solid && s.kind !== "dock") {
      const [h, top] = TASK_SIZE[s.kind], b = new THREE.Box3(new THREE.Vector3(s.x - h, 0, s.z - h), new THREE.Vector3(s.x + h, top, s.z + h)); this.boxes.push(b); this.hooks.colliders.push(b);
      if (task instanceof HackTask && o && s === task.at) { const a = new THREE.Group(); a.position.set(s.x, 0, s.z); this.terminal = { state: st, g: a, box: b }; }
    }
    if (task instanceof HackTask && o && !this.terminal) { const a = new THREE.Group(); a.position.set(task.at.x, 0, task.at.z); this.terminal = { state: st, g: a, box: new THREE.Box3() }; }
    if (task instanceof EscortTask) { const p = task.at; st.cartBox = new THREE.Box3(new THREE.Vector3(p.x, 0, p.z), new THREE.Vector3(p.x, TASK_SIZE.cart[1], p.z)); this.moveCart(st, task, player); this.boxes.push(st.cartBox); this.hooks.colliders.push(st.cartBox); }
    st.view = new TaskView(task, r.accent ?? PALETTES[(this.map?.palette ?? 0) % PALETTES.length].accent); this.group.add(st.view.g);
    if (task.core()) {
      const pos = new THREE.Vector3(O.x + r.cx, 0, O.z + r.cz), share = kind === "defend" ? 0.6 : 0.5; this.coreMine = true;
      this.hooks.mobs.core = { pos, targets: (k) => this.current === st && k !== "medic" && k !== "repairer" && Math.random() < share, hit: (d) => { if (this.current === st) st.task?.hit(d); } };
      const c = task.core()!; pos.set(c.x, 0, c.z);
    }
    return true;
  }
  /** Lleva la caja del carro donde está su dibujo, sin meterla nunca dentro del jugador. */
  private moveCart(st: RoomState, k: EscortTask, p: THREE.Vector3) {
    const b = st.cartBox!, at = k.at, h = TASK_SIZE.cart[0], pad = 0.37;
    if (p.y < TASK_SIZE.cart[1] - 0.05 && Math.abs(p.x - at.x) < h + pad && Math.abs(p.z - at.z) < h + pad) { if (b.max.x - b.min.x < 0.1) b.max.y = 0; return; }
    b.min.set(at.x - h, 0, at.z - h); b.max.set(at.x + h, TASK_SIZE.cart[1], at.z + h);
  }
  /** Un paso del objetivo de la sala; devuelve true mientras mande él (la sala no se abre por quedarse sin enemigos). */
  private taskTick(st: RoomState, dt: number, player: THREE.Vector3): boolean {
    const k = st.task!, O = RAID_ORIGIN, r = st.room, prey = st.prey, living = this.roomLiving(st);
    if (k instanceof HuntTask) {
      if (k.t === 0 && !st.guards!.length) st.guards = st.mobs.filter((d) => d !== prey && d.alive && d.chase !== undefined && d.kind.key !== "turret" && d.kind.key !== "roller").sort((a, b) => a.group.position.distanceTo(prey?.group.position ?? player) - b.group.position.distanceTo(prey?.group.position ?? player)).slice(0, k.total);
      const pp = prey?.group.position, inside = (p: THREE.Vector3) => Math.abs(p.x - O.x - r.cx) < r.w / 2 + 0.5 && Math.abs(p.z - O.z - r.cz) < r.d / 2 + 0.5 && p.y > -3;
      if (prey?.alive && pp) {
        // Si se ha salido de la sala (muro, vacío), vuelve al suelo al que llega el jugador
        st.preyOut = inside(pp) ? 0 : (st.preyOut ?? 0) + dt;
        if (st.preyOut > 1.5) { const g = this.grid(st, player), at = g.pick(1, (x, z) => -Math.min(14, Math.hypot(x - player.x, z - player.z))); if (at) pp.set(at.x, 0, at.z); st.preyOut = 0; }
        k.pos = { x: pp.x, z: pp.z };
      }
      const cover = st.guards!.filter((d) => d.alive && pp && inside(d.group.position) && d.group.position.distanceTo(pp) < 14).length;
      k.tick(dt, { x: player.x, y: player.y, z: player.z, target: !!prey?.alive, guards: cover });
      if (prey) prey.invulnerable = k.shielded && prey.alive;
    } else k.tick(dt, { x: player.x, y: player.y, z: player.z });
    if (k instanceof EscortTask) this.moveCart(st, k, player);
    const core = this.coreMine ? this.hooks.mobs.core : null, c = k.core(); if (core && c) core.pos.set(c.x, 0, c.z);
    const at = () => { const q = k.guide(); return new THREE.Vector3(q?.x ?? player.x, 1.2, q?.z ?? player.z); };
    for (const e of k.drain()) {
      if (e.t === "say") { this.hooks.announce(e.key, e.p); if (e.key === "ob.reactor.warn") this.hooks.onTask?.("alarm", at()); }
      else if (e.t === "step") this.hooks.onTask?.("step", at());
      else if (e.t === "alarm") this.hooks.onTask?.("alarm", at());
      else if (e.t === "squad") this.reinforce(st, e.n);
      else {
        st.view?.burst(); const from = new THREE.Vector3(e.x, 1.3, e.z), to = player.clone().setY(player.y + 1.1); this.hooks.onTask?.("burst", from);
        // (una cobertura para la descarga: se mira contra las cajas, sin contar la del propio reactor)
        if (from.distanceTo(to) < e.r && !segmentBlocked(from, to, this.hooks.colliders.filter((b) => !b.containsPoint(from)))) this.hooks.mobs.hitPlayer(e.dmg, "explosive", from);
      }
    }
    // Presión: mientras dura, siempre queda alguien (con un respiro entre refuerzos; en los niveles de convoy no, que el dron aliado no aguantaría)
    st.reinforceT = (st.reinforceT ?? 6) - dt;
    if (st.reinforceT <= 0 && !st.queue.length && !this.convoy && living < k.press()) { st.reinforceT = 6; this.reinforce(st, 2); }
    st.view?.update(dt, prey?.alive ? { x: prey.group.position.x, y: prey.group.position.y, z: prey.group.position.z, top: (prey.kind.top ?? 1.9) * (prey.kind.scale ?? 1) } : null);
    this.syncRun(st, k);
    if (k.status === "run") return true;
    // Fin: los enemigos vuelven a ir a por el jugador y la sala se abre (o, si se ha fallado en la incursión, toca limpiarla)
    if (this.coreMine) { this.hooks.mobs.core = null; this.coreMine = false; }
    if (prey) prey.invulnerable = false;
    st.view?.settle(); const ok = k.status === "done", run = this.campaign;
    this.hooks.onTask?.(ok ? "done" : "fail", at());
    if (run && st.obj) {
      if (!ok) { run.fail(); this.failRun(); return true; }
      if (run.complete(st.obj.type)) this.hooks.onObjective?.();
      this.hooks.announce(`cp.done.${st.obj.type}`); this.clear(st); return true;
    }
    this.hooks.announce(`ob.${k.kind}.${ok ? "ok" : "fail"}`);
    if (!ok) { st.task = null; this.reinforce(st, 3 + this.opt.difficulty); return true; }
    const g = this.grid(st, player), spot = g.pick(1.2, (x, z) => Math.hypot(x - O.x - r.cx, z - O.z - r.cz)); this.clear(st);
    st.chest = this.chest(new THREE.Vector3(spot?.x ?? O.x + r.cx, 0, spot?.z ?? O.z + r.cz), 0xffd040); if (spot) st.chest.position.y = 0; return true; // (en el suelo, no en el balcón que haya encima)
  }
  private reinforce(st: RoomState, n: number) { const l = roomEnemies(rng((Math.random() * 1e9) | 0), 2, 6, this.opt.difficulty); for (let i = 0; i < n; i++) st.queue.push(l[i % l.length]); st.spawnT = Math.min(st.spawnT, 0.5); }
  /** Refleja el avance en la cadena de la campaña (HUD, resultado y pruebas). */
  private syncRun(st: RoomState, k: RoomTask) {
    const run = this.campaign, o = st.obj; if (!run || !o || run.current !== o) return;
    if (k instanceof HackTask) run.hackT = Math.min(o.hold ?? k.hold, k.prog);
    if (k instanceof EscortTask) { run.escortD = (k.s / k.len) * (o.count ?? k.len); run.escortHp = k.body.hp; }
  }
  /** Lo que dice el objetivo de la sala en curso, para el HUD (null si no hay). */
  taskHud(): (TaskHud & { kind: TaskKind; n: number; of: number }) | null {
    if (this.lugar) { const h = this.lugar.hud(); return h && { ...h, kind: "hack", n: 1, of: 1 }; }
    const st = this.current, k = st?.task; if (!st || !k || st.cleared || k.status !== "run") return null;
    const l = this.states.filter((x) => x.room.kind === "fight"); return { ...k.hud(), kind: k.kind, n: l.indexOf(st) + 1, of: l.length };
  }

  // ---------- Eventos a mitad de sala (roomevent.ts): incursión y campaña ----------
  private lastDark = 0;
  /** Prepara el evento de la sala al entrar: sus máquinas ya se ven, en reposo. Si no cabe, la sala se queda sin él. */
  private beginEvent(st: RoomState, kind: RoomEventKind, player: THREE.Vector3) {
    const O = RAID_ORIGIN, r = st.room, g = this.grid(st, player); if (!eventFits(kind, g)) return;
    const ev = (st.ev = makeEvent(kind, g, this.opt.difficulty, { x: player.x, z: player.z }, rng((((this.map?.seed ?? 1) ^ 0x71c9b3) + r.i * 6151) >>> 0)));
    for (const s of [ev.spot, ev.leak]) if (s?.solid) {
      const [h, top] = TASK_SIZE[s.kind as "valve"], b = new THREE.Box3(new THREE.Vector3(s.x - h, 0, s.z - h), new THREE.Vector3(s.x + h, top, s.z + h));
      if (kind === "merchant") st.evBox = b; else { this.boxes.push(b); this.hooks.colliders.push(b); }
    }
    const walls = doorsOf(this.map!, r).flatMap((s) => { const ns = s === "n" || s === "s", k = doorWidth(this.map!, r, s) / 2 + 1.1, w = (ns ? r.d : r.w) / 2 - 0.06, d = s === "n" || s === "e" ? 1 : -1; return [-k, k].map((q) => ({ x: O.x + r.cx + (ns ? q : d * w), z: O.z + r.cz + (ns ? d * w : q), yaw: s === "n" ? Math.PI : s === "s" ? 0 : s === "e" ? -Math.PI / 2 : Math.PI / 2 })); });
    st.evView = new EventView(ev, r.accent ?? PALETTES[(this.map?.palette ?? 0) % PALETTES.length].accent, walls); this.group.add(st.evView.g);
  }
  private eventTick(st: RoomState, dt: number, player: THREE.Vector3, here: RoomState | null) {
    const ev = st.ev!, foe = st.foe, s = ev.spot; ev.tick(dt, { x: player.x, y: player.y, z: player.z, here: here === st, clear: st.cleared, alive: foe?.alive });
    const at = () => new THREE.Vector3(s?.x ?? player.x, 1.2, s?.z ?? player.z);
    for (const e of ev.drain()) {
      if (e.t === "say") this.hooks.announce(e.key, e.p);
      else if (e.t === "hurt") this.hooks.mobs.hitPlayer(e.dmg, "orb");
      else if (e.t === "squad") this.reinforce(st, e.n);
      else if (e.t === "champion") {
        const d = (st.foe = this.spawnIn(st, player, (["cybercaptain", "cyberelite", "commander"] as const)[this.opt.difficulty]));
        for (const l of d.layers) l.max = l.value = Math.round(l.max * EV.champion.hp); this.hooks.announce("ev.champion.on");
      } else if (e.t === "chest") {
        if (st.chest) continue; const p = foe!.group.position, q = this.grid(st, player).pick(1.2, (x, z) => Math.hypot(x - p.x, z - p.z));
        st.chest = this.chest(new THREE.Vector3(q?.x ?? p.x, 0, q?.z ?? p.z), 0xffd040); st.chest.position.y = 0;
      } else this.hooks.onEvent?.(e.t === "alarm" && ev.kind === "merchant" ? "land" : e.t, at());
    }
    // El puesto del mercader se hace sólido al llegar (si no hay nadie justo debajo)
    if (st.evBox && ev.phase === "on" && !st.evBox.clone().expandByScalar(0.45).containsPoint(new THREE.Vector3(player.x, 0.5, player.z))) { this.boxes.push(st.evBox); this.hooks.colliders.push(st.evBox); st.evBox = undefined; }
    st.evView!.update(dt, st.foe?.alive ? { x: st.foe.group.position.x, y: st.foe.group.position.y, z: st.foe.group.position.z, top: (st.foe.kind.top ?? 1.9) * (st.foe.kind.scale ?? 1) } : null);
  }
  /** Lo que dice el evento de la sala en curso, para el HUD (null si no hay o aún no ha saltado). */
  eventHud(): (TaskHud & { n: number; of: number }) | null {
    const st = this.current, h = st?.ev && !st.cleared ? st.ev.hud() : null; if (!st || !h) return null;
    const l = this.states.filter((x) => x.room.kind === "fight"); return { ...h, n: l.indexOf(st) + 1, of: l.length };
  }
  /** Hueco del mercader que tienes delante: qué vende, a qué precio (escaparate de la tienda) y cómo se marca vendido. */
  stall(p: THREE.Vector3, level: number): { good: Good; price: number; rarity: RarityId; sold: boolean; take(): void } | null {
    const st = this.states.find((x) => x.ev?.kind === "merchant" && x.ev.phase === "on" && Math.hypot(x.ev.spot!.x - p.x, x.ev.spot!.z - p.z) < EV.buy), ev = st?.ev; if (!st || !ev || p.y > 1.2) return null;
    const a = (ev.spot!.q * Math.PI) / 2, dx = p.x - ev.spot!.x, dz = p.z - ev.spot!.z, side = dx * Math.cos(a) - dz * Math.sin(a), front = dx * Math.sin(a) + dz * Math.cos(a); if (front < 0.3) return null;
    const good = GOODS[side < -0.29 ? 0 : side < 0.29 ? 1 : 2], rarity: RarityId = rng(((this.map?.seed ?? 1) ^ 0x1d3f77) >>> 0)() < 0.7 ? "rara" : "epica";
    return { good, price: good === "weapon" ? showcasePrice(rarity, level) : this.campaign ? 0 : SHOWCASE.price.comun, rarity, sold: ev.sold.has(good), take: () => void ev.sold.add(good) };
  }

  // ---------- Campaña Hack (tarea 3) ----------
  /** Cadena de objetivos de la partida de campaña en curso (null fuera de la campaña). */
  campaign: CampaignRun | null = null;
  private exit: { state: RoomState; beacon: THREE.Group } | null = null;
  private terminal: { state: RoomState; g: THREE.Group; box: THREE.Box3 } | null = null;
  private coreItem: THREE.Group | null = null;
  /** Coleccionable de incursión (opt.collectibles): punto calculado al arrancar y su grupo ya montado. */
  private pendingCollect: CollectibleSpot | null = null;
  private collectible: { id: string; g: THREE.Group } | null = null;
  /** Aliado rescatado: dispara con el jugador mientras dure su compañía. */
  private ally: { g: THREE.Group; t: number; cd: number } | null = null;
  /** Convoy (tipo de nivel): dron aliado que debe sobrevivir hasta la salida. */
  private convoy: Dummy | null = null;
  /** La partida ya se ha dado por perdida por un objetivo (una sola vez). */
  private failedSent = false;
  /**
   * Partida de campaña: el mapa del tema del nivel con tantas salas de combate como pide su plan (más la de inicio y,
   * si no hay jefe, la de salida). Cada objetivo va en su sala; las demás son de solo combate.
   */
  startCampaign(run: CampaignRun, seed: number): { pos: THREE.Vector3; yaw: number } {
    const mano = this.hooks.lugares ? nivelDe(run.level.id) : null; if (mano) return this.startLugar(run, seed, mano);
    const at = this.start(seed, campaignRaidOptions(seed, run.level),
      (map) => prepareCampaignMap(map, run.level, run.plan),
      () => this.setupCampaign(run));
    this.campaign = run;
    // Convoy: dron aliado que acompaña al jugador; si lo destruyen, se pierde el nivel.
    if ((run.level.kind ?? "normal") === "convoy") {
      const d = this.hooks.mobs.spawnAt("drone", at.pos.clone().add(new THREE.Vector3(1.4, 0, 1.4)));
      d.chase = null; d.layers[0].max = d.layers[0].value = 120 + run.level.difficulty * 60; d.ally = true; this.convoy = d;
    }
    return at;
  }
  /** Un nivel ya dibujado (de un generador: autor/). */
  startNivel(run: CampaignRun, seed: number, n: Nivel) { return this.startLugar(run, seed, n); }
  /** Nivel hecho a mano: el mismo ciclo (cajas, blancos, enemigos, objetivos, cofres y final), con el lugar dibujado en src/data/niveles. */
  /** Quien sabe montar la pelea de un jefe del Shaft (main.ts: la torre). */ jefePrestado: ((d: Dummy, sala: { x: number; z: number; w: number; d: number }) => { update(dt: number): void; dobla(s: number): void } | null) | null = null;
  private startLugar(run: CampaignRun, seed: number, n: Nivel): { pos: THREE.Vector3; yaw: number } {
    this.end(); this.opt = { rooms: 1, difficulty: run.level.difficulty }; this.active = true; this.won = false; this.fightsDone = 0; this.campaign = run; const O = RAID_ORIGIN, theme = run.level.theme;
    if (run.challenge?.type === "time" && n.contrarreloj) run.challenge.goal = Math.max(run.challenge.goal, n.contrarreloj);
    this.map = { seed, rooms: [], corridors: [], palette: 0, theme }; setFoeTheme(theme);
    this.prevBg = this.scene.background; this.prevFog = this.scene.fog; this.kit = {} as ThemeKit; this.scene.background = new THREE.Color(n.niebla.color); this.scene.fog = new THREE.Fog(n.niebla.color, n.niebla.cerca, n.niebla.lejos); skyOwner.on = true;
    if (n.cielo && n.cielo in SKIES) this.sky = new Sky(this.scene, SKIES[n.cielo as keyof typeof SKIES], this.hooks.lowSky?.());
    if (n.rompible || n.enseres) this.breakables = new Breakables({ scene: this.group, colliders: this.hooks.colliders, shootables: this.hooks.shootables, onBreak: (...a) => this.hooks.onBreak?.(...a) });
    for (const e of n.jefe?.prestado ? n.encuentros : []) for (const q of e.tropa) { const id = jefeDeClave(q.tipo); if (id) preparaJefe(id); }
    this.lugar = new Lugar(n, {
      prestado: (d, sala) => this.jefePrestado?.(d, sala) ?? null,
      salta: (b, clase, de, f, y) => { const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), k = Math.min(46, Math.round(9 + s.x * s.y * s.z * 11 + Math.max(s.x, s.z) * 4)); this.breakables?.cascotes(b, clase === "muro" ? 46 : k, TROZOS[clase], de, f, y, clase === "cristal"); this.hooks.onRoto?.(c, clase, b); }, estalla: (en) => this.hooks.onBidon?.(en),
      O, grupo: this.group, colliders: this.hooks.colliders, shootables: this.hooks.shootables, run, tema: theme, toast: (s) => this.hooks.toast(s), cura: (k) => { run.healed = true; this.hooks.onHeal?.(k); }, entero: () => this.hooks.onHeal?.(0) === false, frio: (si) => this.hooks.onCold?.(si), sube: (v, dt) => this.hooks.onLift?.(v, dt), gira: (y, k) => this.hooks.onTurn?.(y, k), dana: (k) => this.hooks.mobs.hitPlayer(k, "orb"), golpe: (at) => this.hooks.onEvent?.("land", at), objetivo: () => this.hooks.onObjective?.(),
      nace: (k, at) => this.hooks.mobs.spawnAt(this.hooks.mobs.tropa(k) as never, at), gana: () => { if (!this.won) { this.won = true; this.hooks.onWin(); } }, cofre: (at, giro) => { const c = this.chest(at, 0xffd040); c.rotation.y = giro; c.userData.campaign = true; return c; },
    });
    n.cofres.forEach((c, i) => { this.lugar!.cofres[i].userData.zona = c.zona; }); if (this.breakables) this.breakables.extra = this.lugar.rotos; this.signs = { repaint: () => this.lugar?.repinta() } as unknown as Signage;
    this.scene.add(this.group); this.hooks.onLook?.(theme); this.hooks.applyPbr?.();
    const [x, z] = NORMAL[n.inicio.mira]; return { pos: new THREE.Vector3(n.inicio.x, n.inicio.y ?? 0, n.inicio.z).add(O), yaw: Math.atan2(-x, -z) };
  }
  private setupCampaign(run: CampaignRun) {
    const O = RAID_ORIGIN, path = this.states.filter((s) => s.room.kind === "fight" || s.room.kind === "boss" || (s.room.kind === "start" && s.room.i > 0)).sort((a, b) => a.room.i - b.room.i);
    const hasBoss = run.level.objectives.some((o) => o.type === "boss");
    const fights = hasBoss ? path : path.slice(0, -1);
    fights.forEach((st, k) => { st.obj = run.roomObjective(k + 1); });
    // Sucesos del nivel: cada uno queda asignado a su sala de combate (1..rooms).
    // Nunca encima de un objetivo ni dos en la misma: si la suya está ocupada, pasa a la libre más cercana (y si no hay, no sale).
    for (const ev of run.level.events ?? []) {
      const free = fights.filter((s) => s.room.kind === "fight" && !s.cpEv && (!s.obj || s.obj.type === "clear")), k = ev.room - 1;
      const st = free.sort((a, b) => Math.abs(fights.indexOf(a) - k) - Math.abs(fights.indexOf(b) - k))[0]; if (st) st.cpEv = ev;
    }
    // Salida: baliza de luz en el centro de la última sala
    if (!hasBoss) {
      const st = path[path.length - 1], g = new THREE.Group(); g.position.set(O.x + st.room.cx, 0, O.z + st.room.cz); g.position.y = this.floorAt(g.position.x, g.position.z);
      const exC = toneOr("ally", 0x7affc8), tint = <M extends THREE.Material>(m: M, prop: "color" | "emissive" = "color") => toned(m, "ally", 0x7affc8, prop);
      const ring = aroSuelo(3.7, tint(new THREE.MeshBasicMaterial({ color: exC, opacity: 0.95 }))); g.add(ring);
      const ring2 = aroSuelo(1.5, new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.5 })); ring2.position.y = 0.05; g.add(ring2);
      const frameMat = tint(new THREE.MeshStandardMaterial({ color: 0x13343a, emissive: exC, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.45 }), "emissive");
      const frameGlow = tint(new THREE.MeshBasicMaterial({ color: exC, transparent: true, opacity: 0.92 }));
      const PH = 4.6, PW = 4.4;
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, PH, 0.45), frameMat); post.position.set(sx * PW / 2, PH / 2, 0); g.add(post);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, PH - 0.6, 0.52), frameGlow); strip.position.set(sx * (PW / 2 - 0.24), PH / 2, 0); g.add(strip);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.9, 0.5, 0.5), frameMat); lintel.position.set(0, PH + 0.2, 0); g.add(lintel);
      const lstrip = new THREE.Mesh(new THREE.BoxGeometry(PW - 0.4, 0.12, 0.56), frameGlow); lstrip.position.set(0, PH + 0.02, 0); g.add(lstrip);
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(PW - 1.1, PH - 0.4), tint(new THREE.MeshBasicMaterial({ color: exC, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))); veil.position.set(0, PH / 2 - 0.1, 0); g.add(veil);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 24, 20, 1, true), tint(new THREE.MeshBasicMaterial({ color: exC, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))); beam.position.y = 12; g.add(beam);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 24, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })); core.position.y = 12; g.add(core);
      for (const ch of g.children) ch.userData.noMerge = true;
      this.group.add(g); this.exit = { state: st, beacon: g };
    }
    // Cofre oculto (opcional): en una esquina de su sala, medio escondido.
    // Niveles a mano con cofres autorados (`chests`): cada uno en SU sala de combate (misma esquina que el del plan) y
    // con SU rareza (color de acento y userData.rarity). La lista manda: si existe, no se coloca además el del plan.
    // Siempre desbloqueado: la llave del HandChest no se transporta (sin sistema de llaves en el runtime, `locked`
    // sería una trampa permanente). Varios cofres en la misma sala: el primero va en st.chest (el que marca el reto y
    // el aviso de campaña); los demás, por el camino de torre (ponCofre), que también se abren al pasar cerca.
    const autorados = run.level.chests;
    if (autorados?.length) {
      const puestos = new Map<number, number>();
      for (const c of autorados) {
        if (!Number.isInteger(c.room) || c.room < 1 || c.room > fights.length) continue;
        const st = fights[c.room - 1]; if (!st) continue;
        const r = st.room, sx = r.i % 2 ? 1 : -1, sz = r.i % 3 ? -1 : 1, n = puestos.get(r.i) ?? 0;
        puestos.set(r.i, n + 1);
        // El 2.º+ cofre se separa hacia el CENTRO de la sala (-sx), nunca hacia el muro: con n = 0 queda en la esquina de siempre.
        const at = new THREE.Vector3(O.x + r.cx + sx * (r.w / 2 - 1.6) - sx * n * 1.6, 0, O.z + r.cz + sz * (r.d / 2 - 1.6));
        const accent = parseInt((RARITIES.find((x) => x.id === c.rarity)?.color ?? "#ffd040").slice(1), 16);
        if (!st.chest) { st.chest = this.chest(at, accent); st.chest.userData.campaign = true; st.chest.userData.rarity = c.rarity; }
        else { const extra = this.ponCofre(at, accent, 0, false); extra.userData.rarity = c.rarity; extra.userData.sala = r.i; }
      }
    } else if (run.plan.chestRoom > 0) {
      const st = fights[Math.min(fights.length - 1, run.plan.chestRoom - 1)];
      if (st) { const r = st.room, sx = r.i % 2 ? 1 : -1, sz = r.i % 3 ? -1 : 1; st.chest = this.chest(new THREE.Vector3(O.x + r.cx + sx * (r.w / 2 - 1.6), 0, O.z + r.cz + sz * (r.d / 2 - 1.6)), 0xffd040); st.chest.userData.campaign = true; }
    }
    // Botín escrito (`loot`): cada pieza en SU sala de combate (1..rooms), con sus campos tal cual (sin inventar
    // amount/rarity). Fuera de rango o fraccionaria se ignora, como los cofres. Queda en la sala para que el botín de
    // campaña lo entregue; sin campo, las salas quedan como siempre.
    for (const l of run.level.loot ?? []) {
      if (!Number.isInteger(l.room) || l.room < 1 || l.room > fights.length) continue;
      const st = fights[l.room - 1]; if (!st) continue;
      const piece: LootPiece = { kind: l.kind, ...(l.amount !== undefined ? { amount: l.amount } : {}), ...(l.rarity !== undefined ? { rarity: l.rarity } : {}) };
      (st.loot ??= []).push(piece);
    }
    // Cofre de la sala secreta: si el nivel a mano escribió su rareza/botín (HandLevel `sec`), los hereda (mismo acento
    // que los cofres autorados, userData.rarity y userData.loot). Sin dato, el cofre genérico queda como siempre.
    const sc = run.level.secretChest;
    if (sc && this.extras?.chest) {
      const accent = parseInt((RARITIES.find((x) => x.id === sc.rarity)?.color ?? "#ffd040").slice(1), 16);
      this.extras.setSecretChest(sc.rarity, accent, sc.loot);
    }
  }
  /** ¿Hay algún colisionador sólido a altura de suelo en (x, z) con el margen dado? (muros, muebles, consolas…) */
  private solidAt(x: number, z: number, half = 0.6, y0 = 0.2, y1 = 1.4): boolean {
    for (const b of this.hooks.colliders) {
      if (b.max.y <= y0 || b.min.y >= y1) continue;
      if (x > b.min.x - half && x < b.max.x + half && z > b.min.z - half && z < b.max.z + half) return true;
    }
    return false;
  }
  /** Núcleo de datos (retrieve): aparece al despejar la sala; se recoge al acercarse. */
  private makeCore(st: RoomState) {
    const O = RAID_ORIGIN, r = st.room;
    const spot = pickObjectiveSpot(r, { pad: 0.8, margin: 1.4, prefer: r.i * 0.7, avoid: (x, z) => this.solidAt(O.x + x, O.z + z, 0.7) });
    const g = new THREE.Group(); g.position.set(O.x + spot.x, 1.1, O.z + spot.z); g.userData.base = this.floorAt(g.position.x, g.position.z);
    g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), toned(new THREE.MeshStandardMaterial({ color: 0x062026, emissiveIntensity: 2 }), "ally", 0x7affc8, "emissive")));
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 24), toned(new THREE.MeshBasicMaterial(), "ally", 0x7affc8)));
    this.group.add(g); this.coreItem = g;
  }
  /** Suceso de nivel al entrar en su sala: refuerzos, emboscada, cofre secreto… y aviso en pantalla. */
  private fireCampaignEvent(st: RoomState, ev: LevelEvent, player: THREE.Vector3) {
    const run = this.campaign!;
    if (run.firedEvents.has(ev.kind)) return;
    run.firedEvents.add(ev.kind);
    // (apagón, refuerzos y mercader son los mismos eventos que en la incursión: avisan ellos cuando saltan)
    const same = ({ blackout: "blackout", merchant: "merchant", reinforcements: "squad" } as Partial<Record<LevelEventKind, RoomEventKind>>)[ev.kind];
    if (same) { this.beginEvent(st, same, player); return; }
    this.hooks.announce(`cp.ev.${ev.kind}`);
    const r = st.room, O = RAID_ORIGIN, extra = () => roomEnemies(rng((Math.random() * 1e9) | 0), 2, 6, this.opt.difficulty).slice(0, 3);
    switch (ev.kind) {
      case "ambush": {
        const n = 4 + this.opt.difficulty;
        for (let i = 0; i < n; i++) st.queue.push(extra()[0] ?? "cyberpistol");
        break;
      }
      case "secret": case "stash": {
        if (!st.chest) { st.chest = this.chest(new THREE.Vector3(O.x + r.cx, 0, O.z + r.cz), 0xffd040); st.chest.userData.campaign = true; }
        if (ev.kind === "stash") for (let i = 0; i < 4; i++) st.queue.push(extra()[0] ?? "cyberpistol");
        break;
      }
      case "lowgrav":
        this.hooks.onLevelEvent?.(ev.kind);
        break;
    }
    void player;
  }
  /** Lógica de campaña de la sala en curso; devuelve true si la sala NO debe darse por despejada aún. */
  private campaignTick(st: RoomState, dt: number, player: THREE.Vector3): boolean {
    const run = this.campaign!, o = st.obj;
    if (!o) return false;
    if (this.newObjectiveTick(st, o, dt, player)) return true;
    if (o.type === "destroy" && st.pylons) {
      for (const p of st.pylons) if (!p.alive && !p.group.userData.counted) { p.group.userData.counted = true; if (run.destroyedOne()) { this.hooks.onObjective?.(); this.hooks.announce("cp.done.destroy"); } }
      if (run.current?.type === "destroy") {
        st.reinforceT = (st.reinforceT ?? 6) - dt;
        if (st.reinforceT <= 0 && this.roomLiving(st) - st.pylons.filter((p) => p.alive).length < 3 + this.opt.difficulty) { st.reinforceT = 6; for (const k of roomEnemies(rng((Math.random() * 1e9) | 0), 2, 6, this.opt.difficulty).slice(0, 2)) st.queue.push(k); }
      }
    }
    return false;
  }

  // ---------- Objetivos nuevos (escolta, zona, sabotaje, recolectar, perseguir, energía, precisión, rescate) ----------
  /** Anillo emisivo en el suelo que marca la zona del objetivo. */
  private objRing(x: number, z: number, color: number, r = 3.2) {
    const m = aroSuelo(r, new THREE.MeshBasicMaterial({ color, opacity: 0.9 }));
    m.position.set(x, this.floorAt(x, z) + 0.04, z); m.userData.noMerge = true; m.userData.noBlock = true; this.group.add(m); return m;
  }
  /** Rombo que flota sobre el objetivo. Las paredes lo tapan, salvo que en Ajustes se pida el marcador flotante. */
  private objMark(x: number, z: number, color: number, y = 2.2) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(settings.objMarker ? 0.26 : 0.16, 0), new THREE.MeshBasicMaterial({ color, depthTest: !settings.objMarker, transparent: true, opacity: 0.9 }));
    m.renderOrder = 10; m.position.set(x, this.floorAt(x, z) + y, z); m.userData.noMerge = true; m.userData.noBlock = true; this.group.add(m); return m;
  }
  /** Punto del suelo de la sala lejos del centro y de las coberturas (para cargas, fragmentos, interruptores). */
  private spot(st: RoomState, i: number, n: number, radius = 0.3): THREE.Vector3 {
    const r = st.room, a = (i / Math.max(1, n)) * Math.PI * 2 + r.i * 0.7, rr = Math.min(r.w, r.d) * radius;
    const O = RAID_ORIGIN;
    const p = pickObjectiveSpot(r, {
      pad: 0.7, margin: 1.5, prefer: a,
      around: { x: r.cx + Math.cos(a) * rr, z: r.cz + Math.sin(a) * rr },
      avoid: (x, z) => this.solidAt(O.x + x, O.z + z, 0.55),
    });
    return new THREE.Vector3(O.x + p.x, 0, O.z + p.z);
  }
  /** Sitio de la zona: suelo al que se llega; al moverse, lejos de donde estaba. */
  private zoneSpot(st: RoomState, prev: THREE.Vector3 | null): THREE.Vector3 {
    const O = RAID_ORIGIN, r = st.room, g = this.grid(st, prev ?? this.playerPos), f = prev ? g.field(prev) : null;
    const p = g.pick(1.6, (x, z, n) => (f ? Math.abs(Math.min(f[n], 99) - 16) : Math.hypot(x - O.x - r.cx, z - O.z - r.cz)));
    return new THREE.Vector3(p?.x ?? O.x + r.cx, 0, p?.z ?? O.z + r.cz);
  }
  /** Construye los marcadores del objetivo nuevo al entrar en su sala. */
  private newObjectiveBegin(st: RoomState, o: Objective) {
    const O = RAID_ORIGIN, r = st.room;
    const free = (pad: number) => {
      const p = pickObjectiveSpot(r, { pad, margin: 1.6, prefer: r.i * 0.7, avoid: (x, z) => this.solidAt(O.x + x, O.z + z, pad) });
      return new THREE.Vector3(O.x + p.x, 0, O.z + p.z);
    };
    if (o.type === "zone") {
      const zp = this.zoneSpot(st, null);
      st.zoneG = new THREE.Group(); st.zoneG.position.set(zp.x, 0, zp.z);
      const ring = aroSuelo(3.6, new THREE.MeshBasicMaterial({ color: 0x3fd0d8, opacity: 0.9 })); ring.userData.noMerge = true; st.zoneG.add(ring);
      const mark = new THREE.Mesh(new THREE.OctahedronGeometry(settings.objMarker ? 0.26 : 0.16, 0), new THREE.MeshBasicMaterial({ color: 0x3fd0d8, depthTest: !settings.objMarker, transparent: true, opacity: 0.9 })); mark.position.y = 1.8; st.zoneG.add(mark);
      this.group.add(st.zoneG);
    }
    if (o.type === "sabotage") {
      const n = o.count ?? 2; st.chargeG = []; st.charges = 0;
      for (let i = 0; i < n; i++) {
        const p = this.spot(st, i, n, 0.32), g = new THREE.Group(); g.position.copy(p); g.position.y = this.floorAt(p.x, p.z);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.4), new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.6, roughness: 0.4 }));
        body.position.y = 0.35; g.add(body);
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff7a3a })); led.position.set(0, 0.8, 0); led.name = "led"; g.add(led);
        this.group.add(g); st.chargeG.push(g);
      }
    }
    if (o.type === "collect") {
      const n = o.count ?? 4; st.frags = [];
      for (let i = 0; i < n; i++) {
        const p = this.spot(st, i, n, 0.22 + (i % 2) * 0.18), g = new THREE.Group();
        // (la mitad en alto: encima de balcones o azoteas si la sala las tiene)
        const hi = i % 2 === 1 ? this.floorAt(p.x, p.z) : 0;
        g.position.set(p.x, hi + 1.1, p.z);
        g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), toned(new THREE.MeshStandardMaterial({ color: 0x062026, emissiveIntensity: 2 }), "ally", 0x7affc8, "emissive")));
        g.add(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 6, 22), toned(new THREE.MeshBasicMaterial(), "ally", 0x7affc8)));
        this.group.add(g); st.frags.push(g);
      }
    }
    if (o.type === "chase") {
      const cp = free(0.9);
      const d = this.hooks.mobs.spawnAt("drone", new THREE.Vector3(cp.x, 1.1, cp.z)); st.mobs.push(d); d.chase = null; st.courier = d;
      st.courierMark = this.objMark(cp.x, cp.z, toneOr("goal", 0xff7a3a), 3.2);
    }
    if (o.type === "power") {
      const n = o.count ?? 3; st.switches = []; st.switchOrder = o.order ?? Array.from({ length: n }, (_, i) => i + 1);
      const order = st.switchOrder;
      for (let i = 0; i < n; i++) {
        const p = this.spot(st, i, n, 0.34), g = new THREE.Group(); g.position.copy(p); g.position.y = this.floorAt(p.x, p.z);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.5, roughness: 0.4 })); post.position.y = 0.75; g.add(post);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshStandardMaterial({ color: 0x0a2233, emissive: 0x3fd0d8, emissiveIntensity: 1.2 })); lamp.position.y = 1.65; lamp.name = "lamp"; g.add(lamp);
        const ring = this.objRing(p.x, p.z, 0x3fd0d8, 1.3); this.group.remove(ring); g.add(ring); ring.position.set(0, 0.02, 0);
        g.userData.idx = order[i]; this.group.add(g); st.switches.push(g);
      }
    }
    if (o.type === "precision") {
      st.coreG = new THREE.Group(); st.coreT = 0; st.coreOpen = false;
      const at = this.spot(st, 0, 1, 0.3); st.coreG.position.set(at.x, this.floorAt(at.x, at.z) + 1.6, at.z);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0x2a0a10, emissive: 0xff3a2a, emissiveIntensity: 0.2 })); core.name = "core"; st.coreG.add(core);
      st.coreG.add(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 6, 28), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.5 })));
      this.group.add(st.coreG); st.coreMark = this.objMark(st.coreG.position.x, st.coreG.position.z, toneOr("goal", 0xff3a2a), 3.4);
    }
    if (o.type === "rescue") {
      st.captiveHp = st.captiveMax = 60;
      const rp = free(1.0), g = new THREE.Group(); g.position.set(rp.x, this.floorAt(rp.x, rp.z), rp.z);
      const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: 0x1a2a3a, emissive: 0x3fd0d8, emissiveIntensity: 0.35, transparent: true, opacity: 0.6, wireframe: true })); cage.position.y = 1.2; g.add(cage);
      g.add(this.objRing(rp.x, rp.z, toneOr("ally", 0x7affc8), 2.4)); g.children[1].position.set(0, 0.03, 0);
      this.group.add(g); st.captive = g;
    }
  }
  /** Tick de los objetivos nuevos de la sala en curso. Devuelve true si la sala NO debe darse por despejada aún. */
  private newObjectiveTick(st: RoomState, o: Objective, dt: number, player: THREE.Vector3): boolean {
    const run = this.campaign!, O = RAID_ORIGIN;
    const finish = (key: string) => { this.hooks.onObjective?.(); this.hooks.announce(key); this.clear(st); };
    if (o.type === "zone" && st.zoneG) {
      const ring = st.zoneG.children[0] as THREE.Mesh, at = st.zoneG.position;
      const inside = Math.hypot(player.x - at.x, player.z - at.z) < 3.6;
      (ring.material as THREE.MeshBasicMaterial).color.setHex(inside ? toneOr("ally", 0x7affc8) : 0x3fd0d8);
      if (inside) st.zoneIn = true;
      // (el tiempo fuera solo cuenta desde que se pisa: ir hasta ella no hace perder)
      const res = inside || st.zoneIn ? run.zoneTick(dt, inside) : false;
      if (res === "done") { finish("cp.done.zone"); return true; }
      // La zona cambia de sitio dentro de ESTA sala: antes se iba a otra, donde ya no contaba, y el nivel no se podía acabar
      if (res === "move") { st.zoneG.position.copy(this.zoneSpot(st, st.zoneG.position)); st.zoneIn = false; this.reinforce(st, 2 + this.opt.difficulty); this.hooks.announce("cp.zoneMove"); }
      if (run.failed) { this.failRun(); return true; }
      return true;
    }
    if (o.type === "sabotage" && st.chargeG) {
      st.chargeCd = (st.chargeCd ?? 0) - dt;
      for (const g of st.chargeG) {
        if (g.userData.placed) continue;
        if (st.chargeCd > 0 || Math.hypot(player.x - g.position.x, player.z - g.position.z) > 2.2) continue;
        st.chargeCd = 0.6; g.userData.placed = true; st.charges = (st.charges ?? 0) + 1;
        const led = g.getObjectByName("led") as THREE.Mesh; (led.material as THREE.MeshBasicMaterial).color.setHex(toneOr("ally", 0x7affc8));
        if (run.placeCharge()) finish("cp.done.sabotage");
      }
      return true;
    }
    if (o.type === "collect" && st.frags) {
      for (const g of st.frags) {
        if (g.userData.got) continue;
        if (g.position.distanceTo(player.clone().setY(g.position.y)) < 1.9) { g.userData.got = true; g.visible = false; if (run.collectOne()) { finish("cp.done.collect"); return true; } this.hooks.onObjective?.(); }
      }
      return true;
    }
    if (o.type === "chase" && st.courier) {
      const d = st.courier;
      // (abatirlo también vale: antes la sala se abría pero la cadena no avanzaba y la partida se quedaba sin nada que hacer)
      if (!d.alive) { run.complete("chase"); if (st.courierMark) this.group.remove(st.courierMark); st.courierMark = undefined; finish("cp.done.chase"); return true; }
      const away = d.group.position.clone().sub(player).setY(0); const dist = away.length();
      const res = run.chaseTick(dt, dist < 2.4);
      if (res === "done") { if (st.courierMark) this.group.remove(st.courierMark); st.courierMark = undefined; finish("cp.done.chase"); return true; }
      if (res === "fail") { this.failRun(); return true; }
      // (huye hacia la puerta: se aleja del jugador y se pega a una pared)
      if (away.lengthSq() > 0.01) d.group.position.addScaledVector(away.normalize(), dt * 4.2);
      const r = st.room, mx = r.w / 2 - 1.5, mz = r.d / 2 - 1.5, lx = O.x + r.cx, lz = O.z + r.cz;
      d.group.position.x = THREE.MathUtils.clamp(d.group.position.x, lx - mx, lx + mx);
      d.group.position.z = THREE.MathUtils.clamp(d.group.position.z, lz - mz, lz + mz);
      if (st.courierMark) st.courierMark.position.set(d.group.position.x, d.group.position.y + 2.2, d.group.position.z);
      return true;
    }
    if (o.type === "power" && st.switches) {
      // Cada interruptor pide quedarse medio segundo: antes saltaba al rozarlo y, si te quedabas en el que acababas de
      // accionar, contaba como error y borraba lo hecho. Los ya accionados no se repiten hasta que se reinicia el orden.
      const done = new Set(st.switchOrder!.slice(0, run.powerStep));
      for (const g of st.switches) {
        const lamp = g.getObjectByName("lamp") as THREE.Mesh, m = lamp.material as THREE.MeshStandardMaterial, mine = g.userData.idx as number;
        // las luces muestran el orden: parpadea el que toca y los accionados se quedan en verde
        const want = st.switchOrder![run.powerStep] === mine, on = done.has(mine);
        m.emissive.setHex(on ? 0x5cffb0 : 0x3fd0d8); m.emissiveIntensity = want ? 1.5 + Math.sin(st.t * 7) : on ? 1.4 : 0.35;
        if (Math.hypot(player.x - g.position.x, player.z - g.position.z) > 1.7) { g.userData.stay = 0; continue; }
        if (on || g.userData.stay < 0) continue; // (-1: ya ha contado en esta visita)
        g.userData.stay = (g.userData.stay ?? 0) + dt; if (g.userData.stay < (want ? 0.35 : 0.9)) continue;
        g.userData.stay = -1; const res = run.powerPull(mine);
        if (res === "win") { finish("cp.done.power"); return true; }
        if (res === "bad") { this.hooks.announce("cp.powerWrong"); break; }
        this.hooks.onTask?.("step", g.position); break;
      }
      return true;
    }
    if (o.type === "precision" && st.coreG) {
      // La ventana se abre cada ciclo; el núcleo solo se puede destruir mientras está abierto (sin destello de aviso).
      const window = o.hold ?? 4, cycle = window + 2.8; st.coreT = (st.coreT ?? 0) + dt;
      const open = (st.coreT % cycle) < window; st.coreOpen = open;
      const core = st.coreG.getObjectByName("core") as THREE.Mesh;
      (core.material as THREE.MeshStandardMaterial).emissiveIntensity = open ? 2.2 : 0.12;
      if (!st.coreMark) st.coreMark = this.objMark(st.coreG.position.x, st.coreG.position.z, toneOr("goal", 0xff3a2a), 3.4);
      if (open) {
        if (!st.target) { // (se reutiliza `target` como núcleo disparable)
          const d = this.hooks.mobs.spawnAt("pylon", st.coreG.position.clone().setY(this.floorAt(st.coreG.position.x, st.coreG.position.z))); st.mobs.push(d); d.chase = null; d.layers[0].max = d.layers[0].value = 40; st.target = d;
        } else { st.target.group.position.set(st.coreG.position.x, this.floorAt(st.coreG.position.x, st.coreG.position.z), st.coreG.position.z); st.target.group.visible = true; }
        if (!st.target.alive) { st.target = undefined; if (run.precisionHit()) { finish("cp.done.precision"); return true; } const nx = this.spot(st, run.precisionHits, o.count ?? 3, 0.3); st.coreG.position.set(nx.x, this.floorAt(nx.x, nx.z) + 1.6, nx.z); this.group.remove(st.coreMark!); st.coreMark = undefined; }
      } else if (st.target) { st.target.group.position.y = -100; st.target.group.visible = false; }
      if (st.coreMark) st.coreMark.position.set(st.coreG.position.x, st.coreG.position.y + 1.8, st.coreG.position.z);
      return true;
    }
    if (o.type === "rescue" && st.captive) {
      const near = Math.hypot(player.x - st.captive.position.x, player.z - st.captive.position.z) < 2.6;
      if (near) { const cage = st.captive.children[0]; cage.rotation.y += dt * 2; }
      // (los enemigos vivos de la sala castigan al rehén)
      const foes = st.mobs.filter((x) => x.alive).length;
      if (foes && !near) { st.captiveHp = Math.max(0, (st.captiveHp ?? 0) - dt * (1 + foes * 0.5)); if (st.captiveHp <= 0) { run.fail(); this.failRun(); return true; } }
      if (run.rescueTick(dt, near)) { this.group.remove(st.captive); st.captive = undefined; this.spawnAlly(st, player); finish("cp.done.rescue"); return true; }
      return true;
    }
    return false;
  }
  /** Falla la partida de campaña una sola vez (aviso al director; `main` la cierra). */
  private failRun() { if (this.failedSent) return; this.failedSent = true; this.hooks.onFail?.(); }
  /** El aliado rescatado: una esfera emisiva que dispara al enemigo más cercano mientras dure. */
  private spawnAlly(st: RoomState, player: THREE.Vector3) {
    const g = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), toned(new THREE.MeshStandardMaterial({ color: 0x0a2233, emissiveIntensity: 1.8 }), "ally", 0x7affc8, "emissive"));
    body.position.y = 1.1; g.add(body);
    g.position.copy(player); this.group.add(g); this.ally = { g, t: 45, cd: 0 };
    void st;
  }
  private updateAlly(dt: number) {
    const a = this.ally; if (!a) return;
    a.t -= dt; if (a.t <= 0) { this.group.remove(a.g); this.ally = null; return; }
    const t = performance.now() / 700;
    a.g.position.set(this.playerPos.x + Math.cos(t) * 1.4, this.playerPos.y, this.playerPos.z + Math.sin(t) * 1.4);
    a.cd -= dt;
    if (a.cd > 0) return; a.cd = 0.7;
    const foes = this.hooks.mobs.list.filter((d) => d.alive && !d.kind.boss && d.group.position.distanceTo(this.playerPos) < 34);
    if (foes.length) foes[0].damage(10, null, false, foes[0].center);
  }

  /** ¿Está este punto dentro del mapa de la incursión? */
  contains(p: THREE.Vector3) { return p.x > RAID_ORIGIN.x - CELL * 12; }

  /** Lo que el mapa pinta de cada sala: visitada o despejada, puertas cerradas, cofres sin abrir y adónde ir. */
  mapMarks(): PlanMarks {
    const O = RAID_ORIGIN, seen: PlanMarks["seen"] = {}, loot: PlanMarks["loot"] = [], g = this.guideTarget();
    for (const c of this.lugar?.cofres ?? []) if (!c.userData.open && this.lugar!.vistas.has(c.userData.zona)) loot.push({ x: c.position.x - O.x, z: c.position.z - O.z, kind: "chest" });
    for (const c of this.sueltos) if (!c.userData.open && this.states[c.userData.sala as number]?.seen) loot.push({ x: c.position.x - O.x, z: c.position.z - O.z, kind: "chest" });
    for (const st of this.states) {
      seen[st.room.i] = !st.seen ? "unseen" : st.cleared ? "clear" : "seen";
      if (st.seen && st.chest?.visible && !st.chest.userData.open) loot.push({ x: st.chest.position.x - O.x, z: st.chest.position.z - O.z, kind: "chest" });
    }
    return { seen, locked: !!this.current?.barriers.length, loot, goal: g && { x: g.pos.x - O.x, z: g.pos.z - O.z, exit: g.exit } };
  }
  /** Cofres sin abrir (el programa «Detector de cofres» del reloj). */
  cofresCerrados(): THREE.Vector3[] { return [...(this.lugar?.cofres ?? []), ...this.sueltos, ...this.states.flatMap((s) => (s.chest?.visible ? [s.chest] : []))].filter((c) => !c.userData.open).map((c) => c.position); }
  /** Punto guia del objetivo actual de campana (marcador discreto): terminal, nucleo, objetivo o salida. */
  guideTarget(): { pos: THREE.Vector3; exit: boolean; /** Texto de la marca, si no es la del objetivo. */ tag?: string } | null {
    if (this.lugar) return this.lugar.guia();
    // (objetivo de sala en marcha, también en la incursión: adonde diga él)
    const tk = this.current && !this.current.cleared && this.current.task?.status === "run" ? this.current.task.guide() : null;
    if (tk) return { pos: new THREE.Vector3(tk.x, 2.1, tk.z), exit: false };
    const eg = this.current?.ev?.guide(); if (eg) return { pos: new THREE.Vector3(eg.x, this.current!.ev!.kind === "merchant" ? 2.7 : 2.1, eg.z), exit: false, tag: `ev.mark.${this.current!.ev!.kind}` };
    const run = this.campaign, cur = run?.current; if (!run || !cur) return null;
    const O = RAID_ORIGIN;
    // (recuperar: la sala ya está despejada pero falta coger el núcleo; antes el marcador mandaba a la salida, cerrada)
    if (this.coreItem && cur.type === "retrieve") return { pos: this.coreItem.position.clone().setY(this.coreItem.position.y + 1.2), exit: false };
    if (cur.type === "extract" || !this.states.some((s) => s.obj === cur && !s.cleared)) {
      const ex = this.exit; if (!ex) return null;
      return { pos: ex.beacon.position.clone().setY(ex.beacon.position.y + 2.4), exit: true };
    }
    const st = this.states.find((s) => s.obj === cur && !s.cleared)!;
    let base: THREE.Vector3 | null = null;
    if (st.target?.alive) base = st.target.group.position.clone();
    else if (this.coreItem) base = this.coreItem.position.clone();
    else if (st.pylons) { const p = st.pylons.find((x) => x.alive) ?? st.pylons[0]; if (p) base = p.group.position.clone(); }
    else if (st.coreG) base = st.coreG.position.clone();
    else if (st.chargeG?.length) base = (st.chargeG.find((g) => !g.userData.placed) ?? st.chargeG[0]).position.clone();
    else if (st.frags?.length) base = (st.frags.find((g) => !g.userData.got) ?? st.frags[0]).position.clone();
    else if (st.zoneG) base = st.zoneG.position.clone();
    else if (st.courier) base = st.courier.group.position.clone();
    else if (st.captive) base = st.captive.position.clone();
    else if (st.switches) base = st.switches.find((g) => g.userData.idx === st.switchOrder?.[run.powerStep])?.position.clone() ?? null;
    if (!base) base = new THREE.Vector3(O.x + st.room.cx, 2.2, O.z + st.room.cz);
    base.y = Math.max(base.y + 1.2, 2.0);
    return { pos: base, exit: false };
  }

  private build(map: RaidMap) {
    setFoeTheme(map.theme); // (uniforme y chapa del sitio)
    const shot0 = this.hooks.shootables.length;
    this.buildMap(map);
    this.shot = this.hooks.shootables.slice(shot0);
    // Los materiales del mapa acaban de crearse (surfaceMat y kit): hay que vestirlos de PBR, porque la pasada
    // del arranque (applyPbrSurfaces) ya se ejecutó. Es idempotente y usa la caché de texturas.
    this.hooks.applyPbr?.();
    // Precarga las hojas de los anchos de este mapa (gatepreload-costes): la creación pasa al final
    // de la construcción y el primer cierre de cada ancho ya no paga ~10 ms de golpe.
    const anchos = new Set<number>();
    for (const gs of this.gates.values()) for (const g of gs) anchos.add(g.width);
    preloadGateLeaves(anchos);
  }
  private buildMap(map: RaidMap) {
    const pal = PALETTES[map.palette];
    const kit = kitFor(map.theme, pal);
    this.kit = kit;
    // Cielo, niebla y fondo propios de la etapa (se restauran en end()).
    this.prevBg = this.scene.background; this.prevFog = this.scene.fog;
    if (kit.background !== undefined) this.scene.background = new THREE.Color(kit.background);
    if (kit.fog) this.scene.fog = new THREE.FogExp2(kit.fog.color, kit.fog.density);
    if (kit.background !== undefined || kit.fog) skyOwner.on = true;
    if (kit.sky) this.sky = new Sky(this.scene, kit.sky, this.hooks.lowSky?.());
    const floorFor = (w: number, d: number, v = 0) => kit.floor(v % Math.max(1, kit.floorVariants), w, d);
    const core = new THREE.MeshStandardMaterial({ color: 0xffb060, emissive: 0xff9a40, emissiveIntensity: 1.6 }), shell = new THREE.MeshStandardMaterial({ color: 0x9ab0c0, transparent: true, opacity: 0.25, roughness: 0.2 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x401018, emissive: pal.trim, emissiveIntensity: 1.1 });
    const wallMat = surfaceMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.wall), roughness: 0.9 }), "concrete", 1.6);
    // Paredes y suelos del kit del tema (cada tema con su módulo y su relieve).
    const wallFor = (len: number, h: number, v = 0) => kit.wall(v % Math.max(1, kit.wallVariants), len, h);
    const crateMat = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x6a6450, roughness: 0.85 }), "crate", 1.0), crateDark = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x3a3830, roughness: 0.9 }), "wood", 1.2);
    const barrelMat = surfaceMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.trim).multiplyScalar(0.45), roughness: 0.6, metalness: 0.3 }), "painted", 1.0);
    const screenMat = new THREE.MeshBasicMaterial({ map: dataPanel(`#${new THREE.Color(pal.accent).getHexString()}`, map.seed % 97) });
    const beamMat = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x2a2e34, metalness: 0.6, roughness: 0.5 }), "steel", 1.6);
    const lineMat = new THREE.MeshBasicMaterial({ color: pal.trim, transparent: true, opacity: 0.55 });
    const ceilMat = kit.ceiling() as THREE.MeshStandardMaterial;
    // Techos de color liso y casi negro: placas con textura, un punto más claras (en laberinto y nexo el techo no se ve a propósito)
    if (kit.id !== "labyrinth" && kit.id !== "nexus" && !kit.openSky && ceilMat.isMeshStandardMaterial && !ceilMat.userData.up) {
      ceilMat.userData.up = true; if (!ceilMat.map) { ceilMat.color.multiplyScalar(2.2); surfaceMat(ceilMat, "ceiling", 2.4); }
      ceilMat.emissive.copy(ceilMat.color).multiplyScalar(ceilMat.map && ceilMat.color.r > 0.9 ? 0.16 : 0.3); ceilMat.emissiveMap = ceilMat.map; ceilMat.emissiveIntensity = 1;
    }
    const coverMat = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x5d636a, metalness: 0.4, roughness: 0.6 }), "painted", 1.4);
    /** Chapa antideslizante de tarimas, balcones y azoteas. */
    const treadMat = surfaceMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(0x565c64).lerp(new THREE.Color(pal.trim), 0.06), metalness: 0.35, roughness: 0.62 }), "steel", 1.2);
    tagPbr(treadMat, "rejilla", [1, 1]);
    const trimMat = new THREE.MeshStandardMaterial({ color: pal.trim, emissive: pal.trim, emissiveIntensity: 0.5 });
    // Pasillos: chapa pintada y perfiles, poco metálicos (con el metal oscuro de las vigas, jambas y columnas salían negras)
    const jambMat = surfaceMat(new THREE.MeshStandardMaterial({ color: new THREE.Color(0x7d8288).lerp(new THREE.Color(pal.trim), 0.07), metalness: 0.15, roughness: 0.62 }), "painted", 1.4);
    const frameMat = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x565c63, metalness: 0.3, roughness: 0.55 }), "steel", 1.0);
    // Luz del techo teñida según el tema (sin luces nuevas: los paneles son emisivos)
    const panel = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: kit.tint, emissiveIntensity: map.theme === "labyrinth" ? 0.8 : 1.1 });
    const theme = RAID_THEMES.find((x) => x.id === map.theme) ?? RAID_THEMES[0];
    const holoMat = new THREE.MeshBasicMaterial({ map: dataPanel(`#${new THREE.Color(pal.accent).getHexString()}`, map.seed % 53), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const pipeMat = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: 0.6, roughness: 0.5 }), "steel", 1.0);
    const accentMat = new THREE.MeshStandardMaterial({ color: pal.accent, emissive: pal.accent, emissiveIntensity: 0.9 });
    const rackMat = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x1e2228, metalness: 0.5, roughness: 0.5 }), "painted", 1.0);
    const beamDark = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.6, roughness: 0.5 }), "steel", 1.6);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x0a2a30, emissive: 0x5affe8, emissiveIntensity: 1.6 });
    // (foso: naranja de fundición/reactor; verde en el laboratorio)
    const hazCol = map.theme === "biolab" ? 0x7aff3a : map.theme === "archive" || map.theme === "nexus" ? 0x3ad8ff : 0xff5a1a;
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: hazCol, emissiveIntensity: 0.9, map: hazardTex(), emissiveMap: hazardTex(), roughness: 0.4 });
    const warnMat = new THREE.MeshStandardMaterial({ color: 0x2a2208, emissive: 0xffc83a, emissiveIntensity: 0.8 });
    const ledA = new THREE.MeshStandardMaterial({ color: 0x113322, emissive: 0x3aff8a, emissiveIntensity: 1.2 }), ledB = new THREE.MeshStandardMaterial({ color: 0x0a2233, emissive: pal.accent, emissiveIntensity: 1.2 });
    // Acento propio de cada sala temática (roomsets.ts): materiales emisivos, sin luces nuevas.
    const setAccent = new Map<number, THREE.MeshStandardMaterial>();
    const accentFor = (c: number) => { let m = setAccent.get(c); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.1 }); setAccent.set(c, m); } return m; };
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.26, roughness: 0.12, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, emissive: 0x1a4a20, emissiveIntensity: 0.5, roughness: 0.8 });
    const warmMat = new THREE.MeshStandardMaterial({ color: 0xb07a48, emissive: 0x5a2a10, emissiveIntensity: 0.5, roughness: 0.7 });
    const O = RAID_ORIGIN, g = this.group;
    this.breakables = new Breakables({ scene: g, colliders: this.hooks.colliders, shootables: this.hooks.shootables, onBreak: (...a) => this.hooks.onBreak?.(...a) });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, collide = true) => {
      // (15/12: las piezas tochas con colisión salen chaflanadas, 1 segmento y radio ≤ 6 cm. Se indexa con
      //  mergeVertices para que siga fusionando con las cajas planas del mismo material: 0 draw calls extra)
      const bv = collide ? propBevel(w, h, d) : 0;
      const geo = bv > 0 ? mergeVertices(new RoundedBoxGeometry(w, h, d, 1, bv)) : new THREE.BoxGeometry(w, h, d), surf = (mat as THREE.MeshStandardMaterial).userData?.surf;
      if (surf) projectUV(geo, surf.tile);
      const m = new THREE.Mesh(geo, mat); m.position.set(O.x + x, y, O.z + z); m.receiveShadow = true; g.add(m);
      if (collide) { const b = new THREE.Box3().setFromObject(m); this.boxes.push(b); this.hooks.colliders.push(b); }
      else if (Math.min(w, h, d) <= 0.12) m.userData.noBlock = true; // (02/12: molduras, franjas, LED y barandillas sin colisión no paran las balas: «paredes invisibles»)
      this.hooks.shootables.push(m); return m;
    };
    const plane = (w: number, d: number, x: number, y: number, z: number, mat: THREE.Material, up = true) => {
      const geo = new THREE.PlaneGeometry(w, d), surf = (mat as THREE.MeshStandardMaterial).userData?.surf;
      if (surf) projectUV(geo, surf.tile);
      const m = new THREE.Mesh(geo, mat); m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; m.position.set(O.x + x, y, O.z + z); m.receiveShadow = true; g.add(m); this.hooks.shootables.push(m); return m;
    };
    /** Canto luminoso de lo que se pisa: cuatro listones por el borde. (24/12: antes era una caja entera, que tapaba la superficie con el color liso de la tira.) */
    const canto = (c: RaidBox, top: number, t: number, solado = true) => {
      for (const s of [-1, 1]) { box(c.w + 0.05, t, 0.05, c.x, top - t / 2, c.z + s * c.d / 2, trimMat, false); box(0.05, t, c.d - 0.05, c.x + s * c.w / 2, top - t / 2, c.z, trimMat, false); }
      if (solado && c.w > 0.5 && c.d > 0.5) plane(c.w - 0.06, c.d - 0.06, c.x, top + 0.004, c.z, treadMat).userData.surface = "rejilla";
    };
    // Herramientas que el kit usa para construir su geometría (mismas piezas que el resto del mapa).
    const glowCache = new Map<number, THREE.MeshStandardMaterial>();
    /** Pieza con cuerpo (chapa, madera u hormigón con textura) para los colores apagados que los temas pedían como luz. */
    const bodyCache = new Map<number, THREE.MeshStandardMaterial>();
    const bodyMat = (color: number) => {
      let m = bodyCache.get(color);
      if (!m) {
        const c = new THREE.Color(color), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl); const woody = hsl.h > 0.04 && hsl.h < 0.14 && hsl.s > 0.2 && kit.id === "archive", stony = hsl.s < 0.12 && hsl.l > 0.3;
        c.setHSL(hsl.h, hsl.s * 0.9, Math.min(0.7, hsl.l * 1.25 + 0.05));
        m = surfaceMat(new THREE.MeshStandardMaterial({ color: c, emissive: color, emissiveIntensity: 0.12, metalness: woody || stony ? 0 : 0.3, roughness: woody || stony ? 0.85 : 0.6 }), woody ? "wood" : stony ? "concrete" : "steel", woody ? 1 : 1.4);
        m.userData.body = true; bodyCache.set(color, m);
      }
      return m;
    };
    /** Tapa encendida sobre un mueble (de 0,25 a 3,4 m): solo su filo. Entera era una placa plana que deslumbraba. */
    const trimBox: typeof box = (w, h, d, x, y, z, mat, collide = true) => {
      const m = mat as THREE.MeshStandardMaterial; if (collide || h > 0.12 || Math.min(w, d) < 0.5 || y < 0.25 || y > 3.4 || !m.isMeshStandardMaterial || m.transparent || !(m.emissiveIntensity >= 0.3 && m.emissive.getHex()) || m.userData.body || m.map) return box(w, h, d, x, y, z, mat, collide);
      const e = 0.06; box(w, h, e, x, y, z - d / 2 + e / 2, mat, false); box(e, h, d - 2 * e, x - w / 2 + e / 2, y, z, mat, false); box(e, h, d - 2 * e, x + w / 2 - e / 2, y, z, mat, false); return box(w, h, e, x, y, z + d / 2 - e / 2, mat, false);
    };
    const world: ThemeWorld = {
      O, g, box: trimBox, plane,
      solid: (w, h, d, x, y, z, mat) => {
        const mesh = box(w, h, d, x, y, z, mat, true);
        const collider = this.boxes[this.boxes.length - 1];
        mesh.userData.noMerge = true;
        return { mesh, box: collider };
      },
      tick: (fn) => { this.tickers.push(fn); },
      player: () => this.playerPos,
      launch: (vy, vx, vz) => this.hooks.launch?.(vy, vx, vz),
      toast: (m) => this.hooks.toast(m),
      glow: (color, intensity) => {
        // Solo brilla lo que pide intensidad o tiene color de luz. Postes, marcos, bancos y paneles grises salían planos y sin
        // sombra: los 109 usos sin intensidad de los temas eran colores apagados.
        if (Math.max(color >> 16 & 255, color >> 8 & 255, color & 255) < (intensity === undefined ? 0xc8 : 0x60)) return bodyMat(color);
        intensity ??= 1;
        const key = ((color & 0xffffff) * 16) + Math.round(intensity * 4);
        let m = glowCache.get(key);
        if (!m) { m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, metalness: 0.35, roughness: 0.55 }); glowCache.set(key, m); }
        return m;
      },
    };
    // Las coberturas de los temas pedían su cuerpo como material emisivo (bloques que brillan solos, de dibujo): aquí el color
    // sin intensidad es chapa, madera u hormigón con textura; solo brilla lo que pide intensidad (filos, pilotos).
    const coverWorld: ThemeWorld = { ...world, glow: (color, intensity) => {
      if (intensity !== undefined) return world.glow(color, intensity);
      return bodyMat(color);
    } };
    const lum = new LumBatch(), signs = new SignSheet(); // (luminarias de todo el mapa: tres mallas de luz y sus carcasas por material)
    world.lamp = (kind, opt, x, y, z, yaw, o, tilt) => lum.put(kind, opt, O.x + x, y, O.z + z, yaw, o, tilt).at;
    const hazardAt = (x0: number, z0: number, x1: number, z1: number) => this.hazards.push({ x0: O.x + x0, x1: O.x + x1, z0: O.z + z0, z1: O.z + z1 });
    for (const room of map.rooms) {
      const { cx, cz, w, d } = room, doors = doorsOf(map, room);
      // Lo que el kit construye alrededor de la sala se corta en las bocas de las puertas (doorclip.ts)
      const lanes = [...doorLanes(map, room), ...(this.extras?.lanes(room) ?? [])], host = this.extras?.notched(room) ?? room; // (host: la sala con la franja de la secreta como recorte)
      const skin: ThemeWorld = { ...world, box: (bw, bh, bd, x, y, z, m, col = true) => {
        const parts = clipToLanes({ x0: x - bw / 2, x1: x + bw / 2, y0: y - bh / 2, y1: y + bh / 2, z0: z - bd / 2, z1: z + bd / 2 }, lanes);
        const made = parts.map((q) => box(q.x1 - q.x0, bh, q.z1 - q.z0, (q.x0 + q.x1) / 2, y, (q.z0 + q.z1) / 2, m, col));
        return made[0] ?? new THREE.Mesh(); // (entera en la boca: no se construye)
      } };
      const H = room.h * kit.heightScale; // (cada sala con su altura; el kit puede hacerlas más altas)
      // Suelo y techo en paños con juntas, instalaciones y desgaste propios del tema (surfgear.ts)
      const nv = Math.max(1, kit.floorVariants), surf = surfPlan(kit.id, w, d, H, { variants: nv, variant: room.i % nv, sky: kit.openSky, low: settings.quality === "low", top: Math.max(0, ...room.covers.filter(isSurface).map(topOf)), solid: host.covers.filter((c) => (c.y ?? 0) < 0.2).map((c) => ({ x: c.x - cx, z: c.z - cz, w: c.w, d: c.d })) }, rng(room.i * 6151 + map.seed * 31 + 17));
      const paved = (list: readonly Patch[], y: number, mat: THREE.Material, up: boolean) => {
        const m = new THREE.Mesh(patchGeometry(list, w, d, up, (mat as THREE.MeshStandardMaterial).userData?.surf?.tile), mat);
        (m.geometry as { type: string }).type = "PlaneGeometry"; // (el acabado de abajo distingue suelo y techo por el tipo)
        m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; m.position.set(O.x + cx, y, O.z + cz); m.receiveShadow = true; g.add(m); this.hooks.shootables.push(m);
      };
      for (let v = 0; v < nv; v++) { const l = surf.floor.filter((p) => p.variant === v); if (l.length) paved(l, 0, floorFor(w, d, v), true); }
      const hung = coverMeshes(surf.hung, pal.accent); for (const m of hung) m.material = liftMat(m.material as THREE.MeshStandardMaterial);
      for (const m of [...coverMeshes(surf.parts, pal.accent), ...hung, decalMesh(surf.decals, H)]) if (m) { m.position.set(O.x + cx, 0, O.z + cz); g.add(m); }
      if (!kit.openSky) {
        paved(surf.ceil, H, ceilMat, false);
      }
      // Luminarias con carcasa y luz pintada (luminaires.ts), en las filas de los antiguos paneles; balizas en las salas que se sellan
      lightRoom(lum, signs, kit.id, O, { i: room.i, label: map.rooms.length > 2 ? roomName(map, room.i)[getLang() === "es" ? 0 : 1] : undefined, kind: room.kind, cx, cz, w, d, H, parapet: kit.openSky ? kit.parapet ?? 1.2 : undefined, doors: doors.map((s) => [s, doorWidth(map, room, s)] as const), covers: room.covers, tops: room.covers.filter(isSurface).map((c) => ({ x: c.x, z: c.z, w: c.w, d: c.d, top: topOf(c) })), sealed: room.kind === "boss" || room.goal !== "purge" || room.enemies.includes("core") || room.enemies.includes("warden"), low: settings.quality === "low", lowCeil: settings.quality !== "high", keep: kit.id === "citadel" ? (t, len) => { const k = (t + len / 2 - 3.5) / 7; return Math.abs(k - Math.round(k)) * 7 < 1.3; } : undefined }, rng(room.i * 977 + map.seed * 13 + 5));
      // Decoración genérica de paredes (los kits propios traen su propio relieve)
      if (kit.plain) for (const [s, alongX] of [[1, true], [-1, true], [1, false], [-1, false]] as const) {
        const len = alongX ? w : d, off = (alongX ? d : w) / 2 - 0.25;
        if (alongX) box(len - 1, 0.18, 0.18, cx, H - 0.9, cz + s * off, pipeMat, false); else box(0.18, 0.18, len - 1, cx + s * off, H - 0.9, cz, pipeMat, false);
        for (let t = -len / 2 + 3; t < len / 2 - 2; t += 7) { if (Math.abs(t) < Math.max(DOOR_W, doorWidth(map, room, alongX ? (s > 0 ? "n" : "s") : (s > 0 ? "e" : "w")) / 2 + 1)) continue; if (alongX) box(0.25, H - 2.2, 0.05, cx + t, (H - 2.2) / 2 + 0.6, cz + s * (off + 0.2), accentMat, false); else box(0.05, H - 2.2, 0.25, cx + s * (off + 0.2), (H - 2.2) / 2 + 0.6, cz + t, accentMat, false); }
      }
      // Paredes: con hueco de puerta donde llega un pasillo
      const side = (s: "n" | "s" | "e" | "w", si: number) => {
        const alongX = s === "n" || s === "s", len = alongX ? w : d, pos = s === "n" ? cz + d / 2 + 0.5 : s === "s" ? cz - d / 2 - 0.5 : s === "e" ? cx + w / 2 + 0.5 : cx - w / 2 - 0.5;
        const variant = si % Math.max(1, kit.wallVariants), wallH = kit.parapet ?? H;
        const hole = this.extras?.hole(room, s);
        const put = (a: number, b: number, y0: number, y1: number, collide = true) => {
          if (hole && a < hole[0] - 0.01 && b > hole[1] + 0.01 && y0 < hole[2]) { put(a, hole[0], y0, y1, collide); put(hole[1], b, y0, y1, collide); if (y1 > hole[2]) put(hole[0], hole[1], hole[2], y1, collide); return; } // (puerta secreta)
          const c = (a + b) / 2, l = b - a; if (l <= 0.01) return;
          const wm = wallFor(l, y1 - y0, variant);
          if (alongX) box(l, y1 - y0, 1, cx + c, (y0 + y1) / 2, pos, wm, collide); else box(1, y1 - y0, l, pos, (y0 + y1) / 2, cz + c, wm, collide);
        };
        const half = len / 2 + 1;
        const DW = doorWidth(map, room, s);
        if (doors.includes(s)) { put(-half, -DW / 2, 0, wallH); put(DW / 2, half, 0, wallH); put(-DW / 2, DW / 2, CH, wallH, false); }
        else put(-half, half, 0, wallH);
        // franja de color a media altura (04/12: cortada en la puerta; antes cruzaba el hueco como una línea suelta)
        if (kit.id !== "skyline") for (const [a0, b0] of doors.includes(s) ? [[-len / 2, -DW / 2], [DW / 2, len / 2]] : [[-len / 2, len / 2]]) for (const [a, b] of hole && hole[0] > a0 && hole[1] < b0 ? [[a0, hole[0]], [hole[1], b0]] : [[a0, b0]]) {
          const l = b - a, c = (a + b) / 2; if (l <= 0.01) continue;
          if (alongX) box(l, 0.2, 0.05, cx + c, 1.1, pos + (s === "n" ? -0.53 : 0.53), trimMat, false); else box(0.05, 0.2, l, pos + (s === "e" ? -0.53 : 0.53), 1.1, cz + c, trimMat, false);
        }
        // Relieve propio del kit (vigas, petos, hornos...) a lo largo de este lado
        const inward = s === "n" || s === "e" ? -1 : 1;
        const kid = g.children.length;
        kit.wallRelief?.(skin, { side: s, x: alongX ? cx : pos, z: alongX ? pos : cz, len, h: wallH, alongX, inward, fixed: pos, variant });
        if (hole) this.extras!.sweep(room, g, O, kid);
      };
      (["n", "s", "e", "w"] as const).forEach((s, si) => side(s, si));
      // Columnas de datos holográficas (más en los temas de datos) y marcos luminosos en las puertas
      if (kit.plain && (room.kind === "fight" || room.kind === "boss") && rng(room.i * 131 + map.seed)() < theme.columns) {
        for (const [sx, sz] of [[1, -1], [-1, 1]] as const) {
          const x = cx + sx * (w / 2 - 3.2), z = cz + sz * (d / 2 - 3.2);
          if (room.covers.some((c) => Math.abs(c.x - x) < c.w / 2 + 1.5 && Math.abs(c.z - z) < c.d / 2 + 1.5)) continue;
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, H - 0.4, 16, 1, true), holoMat); col.position.set(O.x + x, H / 2, O.z + z); g.add(col);
          box(2.2, 0.25, 2.2, x, 0.12, z, accentMat, false); box(2.2, 0.25, 2.2, x, H - 0.12, z, accentMat, false);
        }
      }
      // Transiciones y rincones (encargo «suelo rico»): umbral metálico en cada puerta, zócalo oscuro al pie de las
      // paredes y manchas de suciedad en las cuatro esquinas, para que el suelo no acabe plano contra el muro.
      const grimeTex = (() => {
        const c = document.createElement("canvas"); c.width = c.height = 64; const gg = c.getContext("2d")!;
        const q = gg.createRadialGradient(32, 32, 2, 32, 32, 32);
        if (q && typeof (q as CanvasGradient).addColorStop === "function") { q.addColorStop(0, "rgba(8,10,12,0.72)"); q.addColorStop(0.55, "rgba(8,10,12,0.32)"); q.addColorStop(1, "rgba(8,10,12,0)"); gg.fillStyle = q; }
        else gg.fillStyle = "rgba(8,10,12,0.4)";
        gg.fillRect(0, 0, 64, 64);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
      })();
      const grimeMat = new THREE.MeshBasicMaterial({ map: grimeTex, transparent: true, depthWrite: false, opacity: 0.85 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), grimeMat);
        m.rotation.x = -Math.PI / 2; m.position.set(O.x + cx + sx * (w / 2 - 1.5), 0.012, O.z + cz + sz * (d / 2 - 1.5));
        m.userData.noBlock = true; m.renderOrder = 1; g.add(m);
      }
      for (const [sx, sz, sw, sd] of [[0, -1, w, 0.7], [0, 1, w, 0.7], [-1, 0, 0.7, d], [1, 0, 0.7, d]] as const) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), grimeMat);
        m.rotation.x = -Math.PI / 2; m.position.set(O.x + cx + sx * (w / 2 - 0.3), 0.013, O.z + cz + sz * (d / 2 - 0.3));
        m.userData.noBlock = true; m.renderOrder = 1; g.add(m);
      }
      for (const sd of doors) {
        const alongX = sd === "n" || sd === "s", pos = sd === "n" ? cz + d / 2 : sd === "s" ? cz - d / 2 : sd === "e" ? cx + w / 2 : cx - w / 2;
        const DW = doorWidth(map, room, sd);
        // umbral de chapa gastada en la transición de la puerta (sin colisión)
        if (alongX) box(DW, 0.035, 0.8, cx, 0.02, pos, coverMat, false);
        else box(0.8, 0.035, DW, pos, 0.02, cz, coverMat, false);
        const th = alongX ? box(DW - 0.2, 0.04, 0.06, cx, 0.04, pos, accentMat, false) : box(0.06, 0.04, DW - 0.2, pos, 0.04, cz, accentMat, false);
        th.userData.noBlock = true;
      }
      for (const sd of doors) {
        const alongX = sd === "n" || sd === "s", pos = sd === "n" ? cz + d / 2 : sd === "s" ? cz - d / 2 : sd === "e" ? cx + w / 2 : cx - w / 2;
        const DW = doorWidth(map, room, sd);
        if (kit.doorFrame) kit.doorFrame(world, { side: sd, x: alongX ? cx : pos, z: alongX ? pos : cz, alongX, inward: sd === "n" || sd === "e" ? -1 : 1, width: DW, h: Math.min(H, CH) });
        else for (const t of [-1, 1]) { if (alongX) box(0.25, CH, 0.3, cx + t * (DW / 2 + 0.12), CH / 2, pos, accentMat, false); else box(0.3, CH, 0.25, pos, CH / 2, cz + t * (DW / 2 + 0.12), accentMat, false); }
        if (!kit.doorFrame) { if (alongX) box(DW + 0.5, 0.25, 0.3, cx, CH + 0.12, pos, accentMat, false); else box(0.3, 0.25, DW + 0.5, pos, CH + 0.12, cz, accentMat, false); }
      }
      // Compuerta de cada puerta, en el grueso del muro (en las azoteas no hay muro: las hojas suben del suelo)
      this.gates.set(room.i, doors.map((sd) => {
        const alongX = sd === "n" || sd === "s", pos = sd === "n" ? cz + d / 2 + 0.5 : sd === "s" ? cz - d / 2 - 0.5 : sd === "e" ? cx + w / 2 + 0.5 : cx - w / 2 - 0.5;
        const DW = doorWidth(map, room, sd), gate = new Gate(DW, kit.id === "skyline" || gateSinks(alongX ? w : d, DW));
        gate.group.position.set(O.x + (alongX ? cx : pos), 0, O.z + (alongX ? pos : cz)); if (!alongX) gate.group.rotation.y = Math.PI / 2;
        g.add(gate.group); return gate;
      }));
      if (kit.plain) this.dress(host, doors.map((s) => [s, doorWidth(map, room, s)] as const), H, { box, plane, crateMat, crateDark, barrelMat, screenMat, beamMat, lineMat, rackMat, trimMat, accentMat, g, O });
      // Columnas de luz en dos esquinas y un panel holográfico de datos en una pared (salas de combate y jefe)
      if (kit.plain && (room.kind === "fight" || room.kind === "boss")) {
        for (const [sx, sz] of [[-1, -1], [1, 1]] as const) {
          const x = cx + sx * (w / 2 - 1.3), z = cz + sz * (d / 2 - 1.3);
          if (host.covers.some((c) => bulky(c) && Math.abs(x - c.x) < c.w / 2 + 2 && Math.abs(z - c.z) < c.d / 2 + 2)) continue; // (no tapa la pasarela ni su escalera)
          const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, H - 1.6, 10), core); c1.position.set(O.x + x, H / 2, O.z + z); g.add(c1);
          const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, H - 1.6, 6), shell); c2.position.copy(c1.position); g.add(c2);
          for (const y of [0.4, H - 0.4]) box(1.1, 0.8, 1.1, x, y, z, capMat, false);
          const bx = new THREE.Box3(new THREE.Vector3(O.x + x - 0.6, 0, O.z + z - 0.6), new THREE.Vector3(O.x + x + 0.6, H, O.z + z + 0.6)); this.boxes.push(bx); this.hooks.colliders.push(bx);
        }
        const pn = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.4), new THREE.MeshBasicMaterial({ map: dataPanel(`#${new THREE.Color(pal.accent).getHexString()}`, room.i * 13 + 5), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
        pn.position.set(O.x + cx - w / 2 + 0.06, Math.min(H - 2, 3.4), O.z + cz + d / 4); pn.rotation.y = Math.PI / 2; g.add(pn);
      }
      // (lo que se rompe: se apunta lo que cada pieza añade a la sala, mallas y cajas, antes de fundirla con lo demás)
      let cut: { bk: BreakKind; c: RaidBox; k: number; b: number } | null = null;
      const closeCut = () => { if (cut) this.breakables!.add(cut.bk, cut.c, O, g.children.slice(cut.k), this.boxes.slice(cut.b)); cut = null; };
      for (const c of room.covers) {
        closeCut(); const y0 = c.y ?? 0, bk = breakKind(c, room.covers, this.propMode === "shaft"); if (bk) cut = { bk, c, k: g.children.length, b: this.boxes.length };
        if (isSurface(c)) this.surfaces.push(new THREE.Box3(new THREE.Vector3(O.x + c.x - c.w / 2, y0, O.z + c.z - c.d / 2), new THREE.Vector3(O.x + c.x + c.w / 2, topOf(c), O.z + c.z + c.d / 2)));
        if (kit.cover && c.kind !== "pad" && c.kind !== "hazard") {
          const n = this.boxes.length; kit.cover(coverWorld, c, y0, room); this.solidCover(c, y0, n, g);
          const st = COVER_STYLE[kit.id], kind = c.kind ?? "crate", tank = kit.id === "skyline" && Math.abs(Math.sin(c.x * 12.9 + c.z * 78.2)) % 1 >= 0.5; // (en las azoteas, la mitad de las cajas son depósitos cilíndricos)
          if (st && (kind === "barrier" || (kind === "crate" && !tank))) for (const m of coverMeshes(coverGear(st[kind], c.w, c.h, c.d, c.x * 3.1 + c.z * 7.7), pal.accent)) { m.position.set(O.x + c.x, y0, O.z + c.z); g.add(m); }
          continue;
        }
        if (c.kind === "deck") {
          // Losa flotante (balcón o puente): canto luminoso y vigas por debajo; se cruza por debajo de pie
          box(c.w, c.h, c.d, c.x, y0 + c.h / 2, c.z, coverMat); canto(c, y0 + c.h, 0.08);
          const along = c.w > c.d, L = along ? c.w : c.d;
          for (let t = -L / 2 + 1.5; t < L / 2 - 1; t += 3) box(along ? 0.2 : c.w - 0.2, 0.3, along ? c.d - 0.2 : 0.2, along ? c.x + t : c.x, y0 - 0.15, along ? c.z : c.z + t, beamDark, false);
          continue;
        }
        if (c.kind === "block") {
          // Edificio bajo / puente macizo: muro con paneles, cornisa luminosa en la azotea y franja a media altura
          const wm = wallFor(Math.max(c.w, c.d), c.h); box(c.w, c.h, c.d, c.x, y0 + c.h / 2, c.z, wm);
          canto(c, y0 + c.h, 0.12); box(c.w + 0.08, 0.18, c.d + 0.08, c.x, y0 + Math.min(1.1, c.h * 0.5), c.z, rackMat, false);
          continue;
        }
        if (c.kind === "pad") {
          // Impulsor: disco luminoso con aro y flecha hacia donde lanza
          box(c.w, c.h, c.d, c.x, c.h / 2, c.z, rackMat, false);
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 24), padMat); disc.position.set(O.x + c.x, c.h + 0.02, O.z + c.z); g.add(disc);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 6, 28), padMat); ring.rotation.x = -Math.PI / 2; ring.position.set(O.x + c.x, c.h + 0.25, O.z + c.z); ring.userData.noMerge = true; g.add(ring);
          const [ax, az] = c.aim ?? [0, 0]; box(Math.abs(ax) > 0 ? 0.9 : 0.16, 0.03, Math.abs(az) > 0 ? 0.9 : 0.16, c.x + ax * 0.35, c.h + 0.05, c.z + az * 0.35, trimMat, false);
          this.pads.push({ x: O.x + c.x, z: O.z + c.z, aim: [ax, az], cd: 0, ring });
          continue;
        }
        if (c.kind === "hazard") {
          // Suelo de energía (quema al pisarlo): plano emisivo con borde de aviso
          const m = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.d), hazardMat); m.rotation.x = -Math.PI / 2; m.position.set(O.x + c.x, 0.03, O.z + c.z); m.userData.noMerge = true; g.add(m);
          for (const [bw, bd, bx, bz] of [[c.w + 0.4, 0.2, 0, -c.d / 2], [c.w + 0.4, 0.2, 0, c.d / 2], [0.2, c.d, -c.w / 2, 0], [0.2, c.d, c.w / 2, 0]] as const) box(bw, 0.1, bd, c.x + bx, 0.05, c.z + bz, warnMat, false);
          this.hazards.push({ x0: O.x + c.x - c.w / 2, x1: O.x + c.x + c.w / 2, z0: O.z + c.z - c.d / 2, z1: O.z + c.z + c.d / 2 });
          continue;
        }
        if (c.kind === "pillar") {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(c.w / 2, c.w / 2 + 0.08, c.h, 14), wallMat); m.position.set(O.x + c.x, c.h / 2, O.z + c.z); m.receiveShadow = true; g.add(m); this.hooks.shootables.push(m);
          const b = new THREE.Box3().setFromObject(m); this.boxes.push(b); this.hooks.colliders.push(b);
          box(c.w + 0.25, 0.25, c.d + 0.25, c.x, 0.12, c.z, coverMat, false); box(c.w + 0.06, 0.12, c.d + 0.06, c.x, 1.1, c.z, trimMat, false);
        } else if (c.kind === "rack") {
          box(c.w, c.h, c.d, c.x, c.h / 2, c.z, rackMat);
          for (let y = 0.45; y < c.h - 0.2; y += 0.42) for (const s of [-1, 1]) box(c.w * 0.86, 0.04, 0.02, c.x, y, c.z + s * (c.d / 2 + 0.005), y % 0.84 < 0.42 ? ledA : ledB, false);
        } else if (c.kind === "platform" || c.kind === "step") {
          // Pasarela elevada (con borde luminoso y barandilla hacia la sala) y sus escalones
          box(c.w, c.h, c.d, c.x, c.h / 2, c.z, coverMat); canto(c, c.h, 0.06);
          if (c.kind === "platform") { const along = c.w > c.d, ez = c.z + Math.sign(cz - c.z) * c.d / 2, ex = c.x + Math.sign(cx - c.x) * c.w / 2; for (let t = -0.45; t <= 0.46; t += 0.15) box(0.06, 0.9, 0.06, along ? c.x + t * c.w : ex, c.h + 0.45, along ? ez : c.z + t * c.d, rackMat, false); if (along) box(c.w, 0.05, 0.05, c.x, c.h + 0.9, ez, trimMat, false); else box(0.05, 0.05, c.d, ex, c.h + 0.9, c.z, trimMat, false); }
        } else if (c.kind === "wall" || c.kind === "notch") {
          // Muro interior o bloque central, de suelo a techo, con zócalo y franja de color
          const wm = wallFor(Math.max(c.w, c.d), c.h); box(c.w, c.h, c.d, c.x, c.h / 2, c.z, wm);
          box(c.w + 0.06, 0.2, c.d + 0.06, c.x, 1.1, c.z, trimMat, false); box(c.w + 0.1, 0.25, c.d + 0.1, c.x, 0.12, c.z, rackMat, false);
        } else if (c.kind === "barrier") {
          box(c.w, c.h, c.d, c.x, y0 + c.h / 2, c.z, wallMat); box(c.w + 0.04, 0.08, c.d + 0.04, c.x, y0 + c.h + 0.02, c.z, trimMat, false);
        } else { box(c.w, c.h, c.d, c.x, y0 + c.h / 2, c.z, coverMat); box(c.w + 0.02, 0.1, c.d + 0.02, c.x, y0 + c.h * 0.7, c.z, trimMat, false); }
      }
      closeCut();
      // Decoración de la sala temática (sin colisión): silueta central, arcos, cubos, lámparas, mamparas…
      if (room.obra) for (const m of coverMeshes([...(room.deco ?? []) as PropPart[], ...viste({ ...room, h: H }, map.theme, map.seed + room.i * 977)], pal.accent)) { m.position.set(O.x, 0, O.z); g.add(m); }
      else if (room.deco?.length && kit.allowDeco !== false) {
        const roomAccent = accentFor(room.accent ?? pal.accent);
        const dmat: Record<DecoRole, THREE.Material> = { metal: coverMat, dark: rackMat, pipe: pipeMat, glass: glassMat, accent: roomAccent, screen: screenMat, glow: panel, green: greenMat, warm: warmMat };
        for (const s of room.deco) {
          let m: THREE.Mesh;
          if (s.shape === "plane") m = new THREE.Mesh(new THREE.PlaneGeometry(s.w ?? 1, s.d ?? 1), dmat[s.role]);
          else if (s.shape === "cyl") m = new THREE.Mesh(new THREE.CylinderGeometry(s.r ?? 0.2, s.r ?? 0.2, s.h ?? 1, 12), dmat[s.role]);
          else if (s.shape === "torus") m = new THREE.Mesh(new THREE.TorusGeometry(s.r ?? 0.5, s.r2 ?? 0.08, 6, 22), dmat[s.role]);
          else m = new THREE.Mesh(new THREE.BoxGeometry(s.w ?? 1, s.h ?? 1, s.d ?? 1), dmat[s.role]);
          if (s.shape === "plane" && !s.rot) m.rotation.x = -Math.PI / 2;
          if (s.rot) m.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
          m.position.set(O.x + s.x, s.y, O.z + s.z); m.receiveShadow = true; m.userData.noBlock = true;
          g.add(m); this.hooks.shootables.push(m);
        }
      }
      // Geometría propia del kit: cerchas de nave, torres lejanas, equipos de azotea...
      const kid = g.children.length;
      kit.shell?.(skin, room, H, doors);
      // Pieza emblema de la sala (visible desde la puerta) y peligro de firma (canal, rachas...)
      // (SHAFT//: en la sala de llegada va la cabina; una pieza central la atravesaba y podía tapar la puerta)
      const cabinHere = this.propMode === "shaft" && room.kind === "start";
      const libre = !cabinHere && !room.obra; // (las salas compuestas ya tienen su pieza)
      if (libre) kit.emblem?.(skin, room, doors, H);
      if (SIGNATURE_HAZARDS && libre) kit.signature?.(skin, room, doors, hazardAt);
      this.extras?.sweep(room, g, O, kid);
      // Atrezo de escenario por ambientación (encargo «mobiliario y decoración según el modo»): decoración sin colisión,
      // pegada a paredes y rincones, agrupada y con el centro y las puertas libres. Una pieza grande propia del modo.
      // En defensa, el puesto va fortificado alrededor del núcleo (anillo de generadores, cables y parapetos).
      if (room.kind !== "start") {
        const r = rng(map.seed * 53 + room.i * 7919);
        const props = this.propMode === "defense"
          ? layoutCoreProps(this.propMode, { x: room.cx, z: room.cz }, 5.5, r, room.kind === "loot" ? 10 : 20)
          : layoutRoomProps(this.propMode, map.theme, { cx: room.cx, cz: room.cz, w: room.w, d: room.d }, doors, r, host.covers, room.kind === "loot" ? 10 : 20);
        room.props = props;
        if (props.length) { const pg = propGroup(props, room.accent ?? pal.accent); pg.position.set(O.x, 0, O.z); g.add(pg); }
        // Atrezo sólido: la consola, las mesas, las estanterías… frenan al jugador, a los enemigos y a las balas
        // (antes se atravesaban; el usuario lo notó en el terminal). Ya se coloca fuera de puertas y del centro.
        for (const p of props) {
          const b = propSolidBox(p.id, p.x, p.z, p.rot);
          if (b) { const bx = new THREE.Box3(new THREE.Vector3(O.x + b.x0, b.y0, O.z + b.z0), new THREE.Vector3(O.x + b.x1, b.y1, O.z + b.z1)); this.boxes.push(bx); this.hooks.colliders.push(bx); }
        }
      }
      const st: RoomState = { room, started: false, cleared: room.kind === "start" || room.kind === "loot", queue: [], spawnT: 0, barriers: [], second: [], t: 0, mobs: [] };
      if (room.kind === "loot" && !room.sinCofre) {
        // (en el Shaft, de cara a la puerta y donde quepa: el tema puede tener su pieza grande justo en el centro)
        const e = doors[0], ini = { x: O.x + cx, z: O.z + cz, dx: e === "e" ? 1 : e === "w" ? -1 : 0, dz: e === "n" ? 1 : e === "e" || e === "w" ? 0 : -1 }, q = this.propMode === "shaft" ? sitioLibre(ini, COFRE, this.sueloDe(room), this.hooks.colliders) ?? ini : null;
        st.chest = this.chest(new THREE.Vector3(q?.x ?? O.x + cx, 0, q?.z ?? O.z + cz), pal.accent); if (q) st.chest.rotation.y = Math.atan2(q.dx, q.dz);
      }
      // Coleccionable de incursión (opt-in, como mucho 1 por mapa): flota sin collider ni balas, como el registro.
      if (this.pendingCollect?.roomI === room.i) { this.collectible = { id: this.pendingCollect.id, g: this.makeCollectible(this.pendingCollect) }; this.pendingCollect = null; }
      if (room.kind === "boss") { const m = aroSuelo(6.4, new THREE.MeshBasicMaterial({ color: 0xff4a3a, opacity: 0.6 })); m.position.set(O.x + cx, 0.02, O.z + cz); g.add(m); }
      this.states.push(st);
    }
    // Pasillos: suelo, paredes y techo entre los bordes de las dos salas
    const corridorPlan = planCorridors(map);
    for (const [ci, c] of map.corridors.entries()) {
      // Tramos y forma de cada uno (corridorplan.ts): las conexiones normales son un tramo; los codos (punto 31), dos hacia
      // el giro. En el codo se guarda la puerta (u0) y el giro (u1) SIN ordenar: la dirección de marcha desde la sala
      // hacia el giro decide qué pared (interior/exterior) llega al borde del cuadrado del giro y qué suelo lo cubre.
      const legs = corridorPlan[ci];
      for (const [li, leg] of legs.entries()) {
        // Ejes del tramo: u a lo largo, v de través (para escribirlo una vez para los dos sentidos)
        const { alongZ, v: v0 } = leg, W = c.width;
        // Codo: la dirección de marcha desde la puerta hasta el giro y los extremos del tramo. El primer tramo cubre el
        // cuadrado del giro (suelo y techo) y su pared exterior llega al borde exterior; el segundo arranca en ese borde.
        const bnd = leg.bend, dir = bnd ? Math.sign(leg.u1 - leg.u0) || 1 : 1;
        const uDoorEnd = bnd ? leg.u0 - dir : leg.u0 - 1;
        const uFar = bnd ? leg.u1 + (bnd.first ? dir : -dir) * (W / 2) : leg.u1 + 1;
        const u0 = Math.min(uDoorEnd, uFar), u1 = Math.max(uDoorEnd, uFar);
        const at = (u: number, v: number) => (alongZ ? [v, u] : [u, v]) as [number, number];
        const HC = kit.corridorH ?? CH, WV = kit.parapet ?? HC, wv = (ci + li) % Math.max(1, kit.wallVariants);
        const B = (lu: number, lv: number, h: number, u: number, v: number, y: number, m: THREE.Material, col = true) => { const [x, z] = at(u, v); return alongZ ? box(lv, h, lu, x, y, z, m, col) : box(lu, h, lv, x, y, z, m, col); };
        const PL = (lu: number, lv: number, u: number, y: number, m: THREE.Material, up = true) => { const [x, z] = at(u, v0); return alongZ ? plane(lv, lu, x, y, z, m, up) : plane(lu, lv, x, y, z, m, up); };
        // Zona central ensanchada (zigzag, columnas, isla, nichos y control): sus medidas salen del plan
        const { m, W2, mc } = leg, chic = m > 0;
        const segs: [number, number][] = chic ? [[u0, mc - m / 2], [mc + m / 2, u1]] : [[u0, u1]];
        // (el atrezo del codo no entra en el cuadrado del giro: se corta en la esquina del cuadrado más cercana a la
        // puerta, que es `u1 - dir*W/2` en los dos tramos y en los dos sentidos de marcha)
        const dEnd = bnd ? leg.u1 - dir * (W / 2) : u1;
        const dm: Record<DecorMat, THREE.Material> = { beam: beamMat, dark: rackMat, plate: coverMat, accent: accentMat, pipe: pipeMat };
        const decorate = (start: number, length: number, width: number) => {
          if (!kit.plain) return;
          for (const d of corridorDecor(length, width, HC)) {
            const [x, z] = at(start + d.u, v0 + d.v), mesh = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? d.lv : d.lu, d.h, alongZ ? d.lu : d.lv), dm[d.m]);
            mesh.position.set(O.x + x, d.y, O.z + z); mesh.receiveShadow = true; g.add(mesh); if (d.y > 0.02) this.hooks.shootables.push(mesh);
          }
        };
        for (const [s0, s1] of segs) {
          const len = s1 - s0, uc = (s0 + s1) / 2;
          PL(len, W, uc, 0, alongZ ? floorFor(W, len, ci + li) : floorFor(len, W, ci + li));
          if (!kit.openSky) PL(len, bnd ? W : W + 2, uc, HC, ceilMat, false);
          if (!bnd) for (const sv of [-1, 1]) {
            B(len, 1, WV, uc, v0 + sv * (W / 2 + 0.5), WV / 2, wallFor(len, WV, wv));
            const fixed = v0 + sv * (W / 2 + 0.5);
            kit.wallRelief?.(world, alongZ
              ? { side: "corridor", x: fixed, z: uc, len, h: WV, alongX: false, inward: -sv, fixed, variant: wv }
              : { side: "corridor", x: uc, z: fixed, len, h: WV, alongX: true, inward: -sv, fixed, variant: wv });
          }
          else {
            // En el giro la pared exterior (la del lado contrario al que tuerce el pasillo) sigue hasta el borde
            // exterior del cuadrado y cierra la esquina convexa; la interior acaba en la esquina cóncava, donde empieza
            // la del otro tramo (antes ambas se metían en el paso del tramo contrario y dejaban hueco el codo).
            const oth = legs[1 - li], dirOth = Math.sign(oth.u1 - oth.u0) || 1;
            const wall = (sign: number, far: number) => {
              const lo = Math.min(uDoorEnd, far), hi = Math.max(uDoorEnd, far), l = hi - lo;
              if (l > 0.01) {
                const c = (lo + hi) / 2, f = v0 + sign * (W / 2 + 0.5);
                B(l, 1, WV, c, f, WV / 2, wallFor(l, WV, wv));
                // Relieve del kit también en el codo (como en el tramo recto): sin él, el giro queda pelado
                kit.wallRelief?.(world, alongZ
                  ? { side: "corridor", x: f, z: c, len: l, h: WV, alongX: false, inward: -sign, fixed: f, variant: wv }
                  : { side: "corridor", x: c, z: f, len: l, h: WV, alongX: true, inward: -sign, fixed: f, variant: wv });
              }
            };
            wall(dirOth, leg.u1 + dir * (W / 2));
            wall(-dirOth, leg.u1 - dir * (W / 2));
          }
          // Relieve (13/12): pilares, zócalos, paneles y conductos; sin colisión y fuera de shootables (no paran balas)
          // (14/12: en el codo el atrezo va de la cara interior del muro de la sala a la esquina del cuadrado del giro.
          // Antes se medía desde s0, que según el sentido de marcha es la puerta… o el cuadrado: en dos de los cuatro
          // casos el atrezo caía sobre el cuadrado del giro o medía cero, y el tramo quedaba pelado)
          if (kit.plain) { const dA = bnd ? uDoorEnd : s0, dB = bnd ? dEnd : s1, d0 = Math.min(dA, dB), dl = Math.abs(dB - dA); decorate(d0, dl, W); for (let u = d0 + 2; u < d0 + dl - 1; u += 6) B(2.5, 1.2, 0.05, u, v0, HC - 0.04, panel, false); }
        }
        if (chic) {
          PL(m, W2, mc, 0, alongZ ? floorFor(W2, m, ci) : floorFor(m, W2, ci));
          if (!kit.openSky) PL(m, W2 + 2, mc, HC, ceilMat, false);
          for (const sv of [-1, 1]) {
            B(m, 1, WV, mc, v0 + sv * (W2 / 2 + 0.5), WV / 2, wallFor(m, WV, wv));                                  // paredes del tramo ancho
            for (const su of [-1, 1]) B(1, (W2 - W) / 2, WV, mc + su * (m / 2 - 0.5), v0 + sv * (W / 2 + (W2 - W) / 4), WV / 2, wallMat); // escalones de la boca
          }
          decorate(mc - m / 2, m, W2);
          // Relieve del tema también en la zona ancha (antes quedaba pelada)
          for (const sv of [-1, 1]) { const f = v0 + sv * (W2 / 2 + 0.5); kit.wallRelief?.(world, alongZ
            ? { side: "corridor", x: f, z: mc, len: m, h: WV, alongX: false, inward: -sv, fixed: f, variant: wv }
            : { side: "corridor", x: mc, z: f, len: m, h: WV, alongX: true, inward: -sv, fixed: f, variant: wv }); }
          if (kit.plain) for (let u = mc - m / 2 + 1.5; u < mc + m / 2 - 1; u += 4) B(1.2, 2.5, 0.05, u, v0, HC - 0.04, panel, false);
        }
        // Herrajes (corridorgear.ts): sin colisión ni sombra de bala; `mergeStatic` los funde con lo del mismo material
        const gm: Record<GearMat, THREE.Material> = { dark: rackMat, steel: frameMat, pipe: pipeMat, led: ledB }, gLo = Math.min(uDoorEnd, bnd ? dEnd : u1), gHi = Math.max(uDoorEnd, bnd ? dEnd : u1);
        for (const q of legGear(leg, W, kit.openSky ? Math.max(WV, 2.4) : HC, !!kit.openSky, !kit.plain, gLo + (bnd ? 0 : 1), gHi - (bnd ? 0 : 1), ci + li)) {
          const [x, z] = at(q.u, v0 + q.v), me = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? q.lv : q.lu, q.h, alongZ ? q.lu : q.lv), gm[q.m]), sf = gm[q.m].userData.surf;
          if (sf) projectUV(me.geometry, sf.tile);
          me.position.set(O.x + x, q.y, O.z + z); me.receiveShadow = true; me.userData.noBlock = true; g.add(me);
        }
        lightLeg(lum, kit.id, O, leg, { lo: gLo + 1, hi: gHi - 1, W, H: HC, parapet: kit.openSky ? WV : undefined, low: settings.quality === "low" || (settings.quality !== "high" && HC > 4.5) }, rng(ci * 389 + li * 53 + map.seed * 7 + 3));
        // Piezas de la forma: muros, columnas, arcos, barreras y tarimas
        for (const p of leg.pieces) {
          const top = kit.openSky ? Math.max(WV, 2.4) : HC, h = Math.min(p.h > 0 ? p.h : top, top - p.y);
          if (!p.solid && p.y >= (kit.openSky ? 2.3 : HC - 0.05)) continue; // (dintel por encima de un techo bajo, o en el aire si no hay techo)
          const mat = p.m === "wall" ? wallFor(Math.max(p.lu, p.lv), h, wv + 1) : p.m === "cover" || (p.m === "beam" && p.solid) ? jambMat : p.m === "trim" ? trimMat : p.m === "beam" ? frameMat : alongZ ? floorFor(p.lv, p.lu, ci + li + 1) : floorFor(p.lu, p.lv, ci + li + 1);
          const me = B(p.lu, p.lv, h, p.u, v0 + p.v, p.y + h / 2, mat, p.solid);
          if (p.m === "trim") me.userData.noBlock = true;
          if (p.m !== "step") continue;
          const [x, z] = at(p.u, v0), hx = (alongZ ? p.lv : p.lu) / 2, hz = (alongZ ? p.lu : p.lv) / 2;
          this.surfaces.push(new THREE.Box3(new THREE.Vector3(O.x + x - hx, 0, O.z + z - hz), new THREE.Vector3(O.x + x + hx, p.h, O.z + z + hz)));
          // (canto luminoso en el borde de cada peldaño, para que se vea el desnivel)
          B(0.05, p.lv, 0.05, p.u + (p.u < leg.mc ? -1 : 1) * p.lu / 2, v0, p.h - 0.03, trimMat, false).userData.noBlock = true;
        }
      }
    }
    this.extras?.build({ map, kit, world, accent: pal.accent, group: g, ceiling: ceilMat, boxes: this.boxes, colliders: this.hooks.colliders, shootables: this.hooks.shootables, chest: (at, c) => this.chest(at, c), say: (k, p) => this.hooks.announce(k, p), sound: (ev, at) => this.hooks.onTask?.(ev, at), prize: (at) => this.hooks.onDare?.(at) });
    // Materiales que trae el kit del tema (con su mapa de color y su repetición ya calculada por tamaño): se les añade
    // la variación de rugosidad y el mapa de normales con la MISMA repetición, así ninguna pared o suelo queda liso
    // como plástico. Los materiales propios de arriba ya van vestidos y las UV en metros.
    for (const m of [...lum.finish(), signs.finish(kit.tint)]) if (m) g.add(m);
    this.tickers.push((_, dt) => { for (const st of this.states) lum.seal(st.room.i, st.started && !st.cleared && st.barriers.length > 0); lum.update(dt); });
    const seen = new Set<THREE.Material>();
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material)) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat.isMeshStandardMaterial || seen.has(mat) || mat.userData.dressed || !mat.map || mat.transparent) return;
      seen.add(mat);
      const flat = (m.geometry as THREE.BufferGeometry).type === "PlaneGeometry" && Math.abs(m.rotation.x) > 1;
      const kind = flat ? (m.rotation.x < 0 ? "tile" : "ceiling") : "painted";
      // (E24) los dibujos de los kits traen su propio relieve y rugosidad; también los suelos con canal emisivo
      if (dressPainted(mat, flat && m.rotation.x < 0 ? ALBEDO_CAP.floor : ALBEDO_CAP.wall)) { mat.userData.dressed = true; return; }
      if (mat.emissive.getHex() !== 0) return;
      dress(mat, kind, mat.map.repeat.x || 1, mat.map.repeat.y || 1);
    });
    // Atrezo y coberturas de los kits (madera, piedra, chapa) que iban en color plano: también con rugosidad y
    // normales, con UV en metros. Los emisivos, cristales y pantallas no se tocan.
    g.traverse((o) => { const m = o as THREE.Mesh, mt = m.material as THREE.MeshStandardMaterial; if (m.isMesh && mt?.userData?.body && m.geometry.type !== "BufferGeometry") projectUV(m.geometry, mt.userData.surf?.tile ?? 1); }); // (las que no pasan por `box`)
    dressObject(g, 0.9);
    // Cartelería: se mide sobre las mallas sueltas, antes de fundirlas. (Las plantas del ascensor y la
    // defensa son una sola sala con su cabina: ahí no hay por dónde perderse)
    if (map.rooms.length > 2) this.signs = buildSigns(map, { O, group: g, accent: pal.accent, openSky: !!kit.openSky, wallH: (r) => kit.parapet ?? r.h * kit.heightScale, doorH: CH });
    // Rendimiento: lo estático se fusiona por material (más de mil piezas → unas decenas de llamadas de dibujo); los
    // cofres se quedan aparte (se abren y se animan)
    mergeStatic(g, new Set<THREE.Object3D>([...this.states.map((st) => st.chest).filter((c): c is THREE.Group => !!c), ...this.pads.map((p) => p.ring), ...(this.extras?.keep ?? [])]));
    // Aspecto de los temas que deslumbraban (encargo «suelo, cajas y aspecto plano»): reflejos de entorno y emisivos
    // contenidos (el suelo pulido devolvía el estudio en blanco y alimentaba el bloom) y, en datacore/ciudadela, un
    // leve emisivo sobre la propia textura para que muros y suelos se lean sin encender luces nuevas.
    const dim = DIMMED[map.theme] ?? 1, lift = !!LIFTED[map.theme];
    if (dim < 1) {
      const done = new Set<THREE.Material>();
      g.traverse((o) => {
        const me = o as THREE.Mesh; if (!me.isMesh) return;
        const isFloor = Math.abs(me.rotation.x) > 1 && (me.rotation.x < 0);
        for (const mm of ([] as THREE.Material[]).concat(me.material)) {
          if (done.has(mm)) continue; done.add(mm);
          if (mm.userData.shared) continue; // (atrezo: material compartido por todas las partidas; tocarlo aquí se acumulaba de una a otra)
          const sm = mm as THREE.MeshStandardMaterial;
          if (sm.isMeshStandardMaterial) {
            if (isFloor) { sm.userData.envBoost = 0.12; sm.roughness = Math.max(sm.roughness, 0.58); sm.metalness = Math.min(sm.metalness, 0.2); }
            else sm.userData.envBoost = Math.min((sm.userData.envBoost as number | undefined) ?? 0.7, 0.65);
            if (sm.emissiveIntensity > 0) sm.emissiveIntensity = Math.min(0.8, sm.emissiveIntensity * dim);
            if (lift && sm.map && sm.emissive.getHex() === 0 && !sm.transparent) {
              sm.emissive = new THREE.Color(0xffffff); sm.emissiveMap = sm.map; sm.emissiveIntensity = isFloor ? 0.14 : 0.2;
            }
          }
        }
      });
    }
    // Barrido holográfico de materialización de sala (07): plano aditivo que sube del suelo al techo al entrar por
    // primera vez (0,6 s, sin luces). Se crea tras mergeStatic y con noMerge para que no se fusione ni lo apague el
    // atenuado de temas; empieza oculto y update() lo enseña solo mientras dura el barrido.
    this.scan = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: scanTex(), color: pal.accent, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.scan.rotation.x = -Math.PI / 2; this.scan.visible = false; this.scan.userData.noMerge = true; this.scan.renderOrder = 2; this.scan.name = "roomScan";
    g.add(this.scan);
    this.hooks.onLook?.(map.theme);
    enemyGround.at = this.surfaces.length ? (x, z, y) => this.floorAt(x, z, y) : null;
    const climbBoxes = this.surfaces.map((b) => ({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, top: b.max.y }));
    enemyGround.climb = climbBoxes.length ? (from, to) => climbWaypoint(from, to, climbBoxes) : null;
    this.scene.add(g);
  }

  /**
   * Atrezo de una sala (sin tocar el centro, donde se combate): pilastras y vigas, zócalo, línea de señalización en el
   * suelo, y junto a las paredes cajas apiladas, bidones, consolas con pantalla y rejillas de ventilación. Todo sale de
   * la semilla de la sala; lo que se puede pisar o tocar tiene colisión.
   */
  private dress(room: RaidRoom, doors: readonly (readonly [string, number])[], H: number, k: { box: (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, collide?: boolean) => THREE.Mesh; plane: (w: number, d: number, x: number, y: number, z: number, m: THREE.Material, up?: boolean) => THREE.Mesh; crateMat: THREE.Material; crateDark: THREE.Material; barrelMat: THREE.Material; screenMat: THREE.Material; beamMat: THREE.Material; lineMat: THREE.Material; rackMat: THREE.Material; trimMat: THREE.Material; accentMat: THREE.Material; g: THREE.Group; O: THREE.Vector3 }) {
    const { cx, cz, w, d } = room, r = rng((room.i + 1) * 7919 + Math.round(cx * 13 + cz * 31));
    const { box } = k;
    // Vigas del techo y pilastras en las paredes (ritmo de nave industrial)
    for (let x = cx - w / 2 + 3; x < cx + w / 2 - 1; x += 6) box(0.35, 0.45, d, x, H - 0.22, cz, k.beamMat, false);
    const nearDoor = (s: string, t: number) => { const dd = doors.find((x) => x[0] === s); return !!dd && Math.abs(t) < dd[1] / 2 + 1.2; };
    for (const s of ["n", "s", "e", "w"] as const) {
      const alongX = s === "n" || s === "s", len = alongX ? w : d, sg = s === "n" || s === "e" ? 1 : -1, off = (alongX ? d : w) / 2 - 0.15;
      for (let t = -len / 2 + 2; t <= len / 2 - 2; t += 6) { if (nearDoor(s, t)) continue; if (alongX) box(0.5, H, 0.3, cx + t, H / 2, cz + sg * off, k.beamMat, false); else box(0.3, H, 0.5, cx + sg * off, H / 2, cz + t, k.beamMat, false); }
      // zócalo (cortado en la puerta)
      const dd = doors.find((x) => x[0] === s), gaps = dd ? [[-len / 2, -dd[1] / 2], [dd[1] / 2, len / 2]] : [[-len / 2, len / 2]];
      for (const [a, b] of gaps) { const l = b - a, c = (a + b) / 2; if (l <= 0.01) continue; if (alongX) box(l, 0.22, 0.12, cx + c, 0.11, cz + sg * (off + 0.05), k.rackMat, false); else box(0.12, 0.22, l, cx + sg * (off + 0.05), 0.11, cz + c, k.rackMat, false); }
    }
    // Relieve en las paredes: paneles que sobresalen, conductos verticales y escotillas (entre pilastras, sin puertas)
    for (const sd of ["n", "s", "e", "w"] as const) {
      const alongX = sd === "n" || sd === "s", len = alongX ? w : d, sg = sd === "n" || sd === "e" ? 1 : -1, off = (alongX ? d : w) / 2 - 0.3;
      for (let t = -len / 2 + 5; t <= len / 2 - 5; t += 6) {
        if (nearDoor(sd, t) || room.covers.some((c) => bulky(c) && Math.abs((alongX ? cx + t : cx + sg * off) - c.x) < c.w / 2 + 1.5 && Math.abs((alongX ? cz + sg * off : cz + t) - c.z) < c.d / 2 + 1.5)) continue;
        const kind = r(), at = (along: number, out: number) => alongX ? [cx + t + along, cz + sg * (off - out)] as const : [cx + sg * (off - out), cz + t + along] as const;
        const B = (la: number, h: number, lo: number, along: number, out: number, y: number, m: THREE.Material) => { const [x, z] = at(along, out); return alongX ? box(la, h, lo, x, y, z, m, false) : box(lo, h, la, x, y, z, m, false); };
        if (kind < 0.4) { B(3.6, H * 0.55, 0.3, 0, 0, H * 0.45, k.rackMat); B(3.2, 0.06, 0.32, 0, H * 0.72, 0.01, k.accentMat); }        // panel saliente con franja
        else if (kind < 0.7) { for (const o of [-0.5, 0, 0.5]) B(0.28, H, 0.28, o, 0.05, H / 2, k.beamMat); }                             // haz de conductos verticales
        else { B(2.2, 2.4, 0.18, 0, 0, 1.25, k.rackMat); B(1.6, 0.08, 0.2, 0, 0.01, 2.2, k.accentMat); B(0.12, 1.9, 0.2, -0.75, 0.01, 1.15, k.beamMat); B(0.12, 1.9, 0.2, 0.75, 0.01, 1.15, k.beamMat); } // escotilla
      }
    }
    // Línea de señalización en el suelo, a 1,6 m de las paredes
    const inset = 1.6;
    for (const [lx, lz, lw, ld] of [[cx, cz - d / 2 + inset, w - inset * 2, 0.12], [cx, cz + d / 2 - inset, w - inset * 2, 0.12], [cx - w / 2 + inset, cz, 0.12, d - inset * 2], [cx + w / 2 - inset, cz, 0.12, d - inset * 2]] as const) {
      // (04/12: más separada del suelo y con desplazamiento de profundidad de verdad: a 1,5 cm parpadeaba de lejos)
      const m = k.plane(lw, ld, lx, 0.03, lz, k.lineMat), lm = m.material as THREE.Material; lm.polygonOffset = true; lm.polygonOffsetFactor = -2; lm.polygonOffsetUnits = -2;
    }
    if (room.kind === "start") return;
    // Atrezo junto a las paredes: 4–7 grupos por sala, nunca delante de una puerta
    const n = 4 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const s = (["n", "s", "e", "w"] as const)[Math.floor(r() * 4)], alongX = s === "n" || s === "s", len = alongX ? w : d, sg = s === "n" || s === "e" ? 1 : -1;
      const t = (r() - 0.5) * (len - 5); if (nearDoor(s, t) || Math.abs(t) > len / 2 - 2) continue;
      const depth = (alongX ? d : w) / 2 - 0.9;
      const P = (along: number, out: number) => alongX ? [cx + t + along, cz + sg * (depth - out)] as const : [cx + sg * (depth - out), cz + t + along] as const;
      // (nada de atrezo sobre pasarelas, escaleras ni recortes de la planta)
      { const [px, pz] = P(0, 0); if (room.covers.some((c) => bulky(c) && Math.abs(px - c.x) < c.w / 2 + 1.6 && Math.abs(pz - c.z) < c.d / 2 + 1.6)) continue; }
      const kind = r();
      if (kind < 0.35) { // cajas apiladas
        const [x, z] = P(0, 0); const sz = 0.9 + r() * 0.3; box(sz, sz, sz, x, sz / 2, z, k.crateMat); box(sz + 0.02, 0.08, sz + 0.02, x, sz * 0.5, z, k.crateDark, false);
        if (r() < 0.6) { const [x2, z2] = P(sz * 0.9, 0); box(sz * 0.8, sz * 0.8, sz * 0.8, x2, sz * 0.4, z2, k.crateMat); }
        if (r() < 0.5) box(sz * 0.7, sz * 0.7, sz * 0.7, x + (r() - 0.5) * 0.15, sz + sz * 0.35, z, k.crateMat);
      } else if (kind < 0.6) { // bidones
        for (let j = 0; j < 2 + Math.floor(r() * 3); j++) { const [x, z] = P((j - 1) * 0.7, (j % 2) * 0.55); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), k.barrelMat); b.position.set(k.O.x + x, 0.45, k.O.z + z); k.g.add(b); const bb = new THREE.Box3().setFromObject(b); this.boxes.push(bb); this.hooks.colliders.push(bb); this.hooks.shootables.push(b); }
      } else if (kind < 0.82) { // consola con pantalla
        const [x, z] = P(0, -0.3); const c = box(alongX ? 1.4 : 0.7, 1.1, alongX ? 0.7 : 1.4, x, 0.55, z, k.rackMat);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), k.screenMat); scr.position.set(c.position.x - (alongX ? 0 : sg * 0.36), 1.45, c.position.z - (alongX ? sg * 0.36 : 0)); scr.rotation.y = alongX ? (sg > 0 ? Math.PI : 0) : (sg > 0 ? -Math.PI / 2 : Math.PI / 2); scr.name = "sign:screen"; k.g.add(scr);
        box(alongX ? 1.3 : 0.05, 0.04, alongX ? 0.05 : 1.3, x - (alongX ? 0 : sg * 0.36), 1.1, z - (alongX ? sg * 0.36 : 0), k.accentMat, false);
      } else { // rejilla de ventilación en la pared
        const [x, z] = P(0, -0.85); for (let y = 0; y < 5; y++) box(alongX ? 1.4 : 0.06, 0.06, alongX ? 0.06 : 1.4, x, 1.6 + y * 0.14, z, k.rackMat, false);
      }
    }
  }

  /**
   * Coleccionable de incursión: UNA malla procedural según la familia de la pieza del catálogo
   * (hallcollect.ts), emisiva y flotando a 1,1 m (como el registro de campaña), SIN collider ni
   * shootable: no bloquea el paso ni para balas. Nombre estable `collectible:<id>` para localizarlo.
   * Gira despacio (ticker); se recoge al acercarse en update() y llama a hooks.onCollect una vez.
   */
  private makeCollectible(spot: CollectibleSpot) {
    const def: Collectible = COLLECTIBLES.find((c) => c.id === spot.id) ?? COLLECTIBLES[0];
    const geo = def.kind === "cilindro" ? new THREE.CylinderGeometry(0.2, 0.24, 0.55, 18)
      : def.kind === "cono" ? new THREE.ConeGeometry(0.3, 0.65, 18)
      : def.kind === "disco" ? new THREE.CylinderGeometry(0.36, 0.36, 0.09, 24)
      : def.kind === "ico" ? new THREE.IcosahedronGeometry(0.34, 0)
      : def.kind === "aro" ? new THREE.TorusGeometry(0.3, 0.1, 10, 24)
      : new THREE.BoxGeometry(0.5, 0.38, 0.5);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.7, metalness: 0.2, roughness: 0.35 }));
    m.userData.noMerge = true;
    vistePieza(m, def.id, [0.8, 0.75, 0.8], { aviva: 0.35 });
    const g = new THREE.Group(); g.name = `collectible:${def.id}`; g.add(m);
    const wx = RAID_ORIGIN.x + spot.x, wz = RAID_ORIGIN.z + spot.z;
    g.position.set(wx, this.floorAt(wx, wz) + 1.1, wz);
    g.userData.base = g.position.y;
    this.group.add(g);
    this.tickers.push((_t, dt) => { if (!g.parent) return; g.rotation.y += dt * 1.5; g.position.y = (g.userData.base as number) + Math.sin(this.animT * 2) * 0.08; });
    return g;
  }

  /** Cofre de una sala de botín: se abre al pasar cerca. */
  private chest(at: THREE.Vector3, accent: number) {
    const c = new THREE.Group(); c.position.copy(at); c.position.y = Math.max(at.y, this.floorAt(at.x, at.z));
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3d4650, metalness: 0.65, roughness: 0.42 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a2027, metalness: 0.72, roughness: 0.35 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.0, roughness: 0.4 }); accentMat.userData.chestAccent = true;
    const innerMat = new THREE.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.9, metalness: 0.1 });
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent: THREE.Object3D = c) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = true; parent.add(b); return b;
    };
    // Base, caja hueca (fondo + cuatro paredes) y forro interior oscuro
    add(1.48, 0.1, 0.92, 0, 0.05, 0, trimMat);
    add(1.32, 0.08, 0.78, 0, 0.1, 0, bodyMat);
    add(1.36, 0.46, 0.07, 0, 0.36, 0.365, bodyMat);
    add(1.36, 0.46, 0.07, 0, 0.36, -0.365, bodyMat);
    add(0.07, 0.46, 0.76, -0.645, 0.36, 0, bodyMat);
    add(0.07, 0.46, 0.76, 0.645, 0.36, 0, bodyMat);
    add(1.2, 0.03, 0.66, 0, 0.155, 0, innerMat);
    // Herrajes en las cuatro esquinas: cantoneras, remaches y asas laterales
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add(0.12, 0.56, 0.12, sx * 0.67, 0.35, sz * 0.395, trimMat);
      add(0.15, 0.05, 0.15, sx * 0.67, 0.62, sz * 0.395, trimMat);
      add(0.04, 0.04, 0.04, sx * 0.67, 0.42, sz * 0.465, accentMat);
    }
    for (const sx of [-1, 1]) add(0.06, 0.07, 0.42, sx * 0.7, 0.42, 0, trimMat);
    // Panel frontal con rótulo, cerradura y piloto de estado
    add(0.56, 0.22, 0.025, 0, 0.36, 0.41, trimMat);
    add(0.4, 0.08, 0.028, 0, 0.36, 0.425, accentMat);
    add(0.16, 0.1, 0.06, 0, 0.54, 0.41, trimMat);
    const lamp = add(0.1, 0.1, 0.04, 0.52, 0.2, 0.405, accentMat); lamp.name = "lamp";
    // Contenido visible dentro: banda luminosa en el fondo y tres piezas de botín
    add(1.18, 0.015, 0.64, 0, 0.172, 0, accentMat);
    for (const [ix, iz] of [[-0.32, 0.02], [0, -0.06], [0.32, 0.04]] as const) {
      const it = add(0.2, 0.16, 0.2, ix, 0.25, iz, accentMat); it.rotation.y = ix * 1.4;
      add(0.24, 0.04, 0.24, ix, 0.185, iz, trimMat);
    }
    // Tapa abatible: bisagra detrás (pivote), chapa con nervios, cantoneras, asa y barra de luz de estado
    const pivot = new THREE.Group(); pivot.name = "lid"; pivot.position.set(0, 0.6, -0.42); c.add(pivot);
    add(1.44, 0.12, 0.86, 0, 0.07, 0.42, bodyMat, pivot);
    add(1.46, 0.05, 0.1, 0, 0.12, 0.05, trimMat, pivot);
    for (const rx of [-0.42, 0, 0.42]) add(0.14, 0.05, 0.68, rx, 0.155, 0.42, trimMat, pivot);
    for (const sx of [-1, 1]) for (const zz of [0.06, 0.78]) add(0.17, 0.09, 0.14, sx * 0.67, 0.11, zz, trimMat, pivot);
    add(0.46, 0.06, 0.1, 0, 0.2, 0.78, trimMat, pivot);
    const status = add(0.9, 0.06, 0.05, 0, 0.08, 0.86, accentMat, pivot); status.name = "status";
    c.userData.accent = accent;
    this.group.add(c); return c;
  }

  /** Medidas de una sala para la acústica (con la altura real que le da el kit del tema). */
  private spaceOf(r: RaidRoom): Space {
    return { w: r.w, d: r.d, h: r.h * (this.kit?.heightScale ?? 1), finish: AMBIENCES[ambOfTheme(this.map!.theme)].finish, ...(this.kit?.openSky ? { open: true } : {}) };
  }
  /** Pasillo tipo del mapa: se oye estrecho y con corriente (alto como sus paredes, largo como el hueco entre salas). */
  private hallSpace(): Space {
    const c = this.map!.corridors[0], open = !!this.kit?.openSky;
    return { w: c?.width ?? 6, d: 14, h: open ? this.kit?.parapet ?? 2.8 : this.kit?.corridorH ?? CH, finish: AMBIENCES[ambOfTheme(this.map!.theme)].finish, ...(open ? { open: true } : {}) };
  }
  /** Todos los espacios del mapa (el ambiente calcula sus reverberaciones durante la carga). */
  acoustics(): Space[] { return this.map ? [...this.map.rooms.map((r) => this.spaceOf(r)), this.hallSpace()] : []; }
  /** Qué hay alrededor de un punto, para el ambiente sonoro: sala o pasillo, medidas, atrezo y si está despejada. */
  acousticAt(p: { x: number; y: number; z: number }): RaidPlace | null {
    if (!this.active || !this.map) return null; if (this.lugar) return this.lugar.acustica();
    const x = p.x - RAID_ORIGIN.x, z = p.z - RAID_ORIGIN.z, st = this.states.find((s) => Math.abs(x - s.room.cx) < s.room.w / 2 && Math.abs(z - s.room.cz) < s.room.d / 2);
    const s = st ? this.spaceOf(st.room) : this.hallSpace(), r = st?.room, theme = this.map.theme;
    return { theme, w: s.w, d: s.d, h: s.h, open: !!s.open, type: !r ? "pasillo" : r.kind === "loot" ? "botin" : r.kind === "boss" ? "jefe" : "sala",
      center: r ? { x: RAID_ORIGIN.x + r.cx, y: 0, z: RAID_ORIGIN.z + r.cz } : { x: p.x, y: p.y, z: p.z }, styles: r ? [r.style, r.shape] : [],
      props: (r?.props ?? []).map((q) => ({ id: q.id, x: RAID_ORIGIN.x + q.x, z: RAID_ORIGIN.z + q.z })), started: !!st?.started, cleared: !!st?.cleared };
  }
  /** Barreras de energía cerradas ahora en la sala actual: dónde están (el ambiente oye cómo se cierran y se abren). */
  get doorSpots(): THREE.Vector3[] { return this.current?.barriers.map((b) => b.mesh.position) ?? []; }

  /** Sala en la que está el jugador (por dentro de sus paredes). */
  /** Altura del techo de la sala en ese punto; null: a cielo abierto o fuera de las salas. */
  techo(p: THREE.Vector3): number | null { const r = this.kit?.openSky ? null : this.roomAt(p)?.room; return r ? r.h * (this.kit?.heightScale ?? 1) : null; }
  private roomAt(p: THREE.Vector3): RoomState | null {
    const x = p.x - RAID_ORIGIN.x, z = p.z - RAID_ORIGIN.z;
    return this.states.find((s) => Math.abs(x - s.room.cx) < s.room.w / 2 - 1.2 && Math.abs(z - s.room.cz) < s.room.d / 2 - 1.2) ?? null;
  }

  /** Cofres: se abren al pasar cerca. */
  /** Cofres puestos a mano en un mapa del generador (bóveda del Descenso). `locked` no se abre al pasar. */
  private sueltos: THREE.Group[] = [];
  ponCofre(at: THREE.Vector3, accent: number, yaw: number, locked: boolean) { const c = this.chest(at, accent); c.rotation.y = yaw; c.userData.locked = locked; this.sueltos.push(c); c.userData.caja = this.cajaCofre(c)[0]; this.hooks.colliders.push(c.userData.caja as THREE.Box3); return c; }
  /** Suelo de una sala en metros del mundo. */
  sueloDe(r: RaidRoom) { const O = RAID_ORIGIN; return { x0: O.x + r.cx - r.w / 2, x1: O.x + r.cx + r.w / 2, z0: O.z + r.cz - r.d / 2, z1: O.z + r.cz + r.d / 2 }; }
  /** Hace desaparecer un cofre puesto a mano (el cebo del Descenso). */
  quitaCofre(c: THREE.Group) { c.visible = false; for (const l of [this.hooks.colliders, this.boxes]) { const i = l.indexOf(c.userData.caja as THREE.Box3); if (i >= 0) l.splice(i, 1); } }
  private cajaCofre(c: THREE.Group) { const g = Math.abs(Math.sin(c.rotation.y)) > 0.7, b = new THREE.Box3(new THREE.Vector3(c.position.x - (g ? 0.42 : 0.7), c.position.y, c.position.z - (g ? 0.7 : 0.42)), new THREE.Vector3(c.position.x + (g ? 0.42 : 0.7), c.position.y + 0.7, c.position.z + (g ? 0.7 : 0.42))); this.boxes.push(b); return [b]; }
  private cofresTick(dt: number, player: THREE.Vector3, l: readonly THREE.Object3D[]) {
    for (const c of l) {
      const lamp = c.getObjectByName("lamp") as THREE.Mesh | undefined;
      if (lamp) (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = c.userData.open ? 0.4 : 0.9 + Math.sin(this.animT * 4 + c.position.x) * 0.5;
      if (!c.userData.open && !c.userData.locked && c.position.distanceTo(player) < 2.2) {
        c.userData.open = true; c.userData.openT = 0; c.userData.soundT = 0;
        this.hooks.onChest((c.userData.sale as THREE.Vector3 | undefined)?.clone() ?? c.position.clone().setY(c.position.y + 1), c.userData.rarity as RarityId | undefined, c.userData.loot as readonly LootPiece[] | undefined); // (arriba, el botín se queda arriba)
      }
      if (c.userData.open && (c.userData.openT ?? 1) < 1) {
        c.userData.openT = Math.min(1, (c.userData.openT ?? 0) + dt * 4.5);
        const k = 1 - Math.pow(1 - c.userData.openT, 3);
        const lid = c.getObjectByName("lid"); if (lid) lid.rotation.x = -1.8 * k;
      }
    }
  }

  update(dt: number, player: THREE.Vector3) {
    if (!this.active || !this.map) return;
    if (this.lugar) { this.playerPos.copy(player); this.animT += dt; this.breakables?.update(dt); this.sky?.update(dt); this.lugar.update(dt, player); this.cofresTick(dt, player, this.lugar.cofres); if (this.campaign && !this.campaign.chest && this.lugar.cofres.some((c) => c.userData.open)) { this.campaign.chest = true; this.hooks.announce("cp.done.chest"); } if (this.campaign) this.campaignWorld(dt, player); return; }
    this.playerPos.copy(player); this.breakables?.update(dt, player);
    this.sky?.update(dt);
    if (this.tickers.length) { this.animT += dt; for (const f of this.tickers) f(this.animT, dt); }
    this.updateGates(dt, player);
    this.terrain(dt, player);
    const here = this.roomAt(player);
    if (here) { this.current = here; here.seen = true; }
    // Barrido de materialización (07): al entrar por primera vez en una sala; en calidad Baja no se activa.
    {
      const f = materializeStep(this.scanState, here ? here.room.i : null, dt, this.hooks.low?.() ?? false);
      const scan = this.scan;
      if (scan) {
        const rs = f.active ? this.states.find((s) => s.room.i === f.room) : null;
        const mat = scan.material as THREE.MeshBasicMaterial;
        if (rs) {
          const r = rs.room, H = r.h * (this.kit?.heightScale ?? 1);
          scan.visible = true;
          scan.position.set(RAID_ORIGIN.x + r.cx, 0.06 + (H - 0.12) * f.progress, RAID_ORIGIN.z + r.cz);
          scan.scale.set(Math.max(1, r.w - 0.4), Math.max(1, r.d - 0.4), 1);
          mat.opacity = f.opacity;
        } else { scan.visible = false; mat.opacity = 0; }
      }
    }
    const st = this.current;
    // Cofres: se abren al acercarse (la tapa gira con muelle y el piloto late mientras está cerrado)
    this.extras?.update(dt, player, here ? here.room.i : null, this.roomClear);
    this.cofresTick(dt, player, (this.extras?.chest ? [...this.states, this.extras] : this.states).flatMap((s) => (s.chest ? [s.chest] : []))); if (this.sueltos.length) this.cofresTick(dt, player, this.sueltos);
    // Coleccionable de incursión: al acercarse se recoge una vez (retira la prop y avisa por el hook).
    if (this.collectible && this.collectible.g.position.distanceTo(player.clone().setY(player.y + 1.1)) < 1.8) {
      const col = this.collectible; this.collectible = null;
      this.group.remove(col.g); disposeObject3D(col.g);
      this.hooks.onCollect?.(col.id);
    }
    if (this.campaign) this.campaignWorld(dt, player);
    for (const s of this.states) if (s.ev) this.eventTick(s, dt, player, here);
    { const k = here?.ev?.dark ?? 0; if (k !== this.lastDark) { this.lastDark = k; this.hooks.onDark?.(k); } }
    if (!this.populated && !this.holdBegin) this.populate(player);
    if (this.sleepers.size) this.wake(player, here);
    if (!st || st.cleared) return;
    if (!st.started && here === st && !this.holdBegin) this.begin(st, player);
    if (!st.started) return;
    st.t += dt;
    if (st.queue.length) { st.spawnT -= dt; if (st.spawnT <= 0) { st.spawnT = 0.5; this.spawnIn(st, player, this.hooks.mobs.tropa(st.queue.shift()!)); } }
    // (el núcleo lleva sus propias fases: no se le aplican las del guardián)
    if (st.coreFight) st.coreFight.update(dt);
    else if (st.stageBoss) st.stageBoss.update(dt);
    else if (st.room.kind === "boss" || st.room.enemies.includes("warden")) this.bossPhases(st, player);
    // Sala sellada con los enemigos fuera: se abre en vez de encerrar al jugador para siempre.
    this.releaseEscaped(st, dt);
    if (here === st) this.recall(st, dt);
    this.releaseOutside(st, dt, player);
    if (st.task && this.taskTick(st, dt, player)) return;
    if (this.campaign && this.campaignTick(st, dt, player)) return;
    if (!st.queue.length && this.roomLiving(st) === 0) {
      // Campaña, sobrevivir: cada oleada superada cuenta; la siguiente llega tras un respiro
      if (st.more?.length) { this.campaign?.waveDone(); st.queue = st.more.shift()!; st.spawnT = 2.5; this.hooks.announce("cp.nextWave", { n: (this.campaign?.waves ?? 0) + 1 }); return; }
      // Dos oleadas: al acabar la primera, respiro corto y llega la segunda
      if (st.second.length) { st.queue = st.second; st.second = []; st.spawnT = 2; this.hooks.announce("rd.wave2"); return; }
      this.clear(st);
    }
  }

  /** Impulsores (lanzan al pisarlos) y foso (quema a quien pise su suelo; los escalones y el puente salvan). */
  private terrain(dt: number, p: THREE.Vector3) {
    for (const pad of this.pads) {
      pad.cd = Math.max(0, pad.cd - dt); pad.ring.position.y = 0.25 + Math.sin(performance.now() / 260) * 0.08 + (pad.cd > 0 ? 0.6 * pad.cd : 0);
      if (pad.cd > 0 || p.y > 0.35 || Math.hypot(p.x - pad.x, p.z - pad.z) > 0.95) continue;
      // (sube ~4,5 m: llega de sobra a un balcón o una azotea con el empuje hacia ellos)
      pad.cd = 0.8; this.hooks.launch?.(12, pad.aim[0] * 5.5, pad.aim[1] * 5.5);
    }
    const inHaz = p.y < 0.15 && this.hazards.some((h) => p.x > h.x0 && p.x < h.x1 && p.z > h.z0 && p.z < h.z1);
    if (!inHaz) { this.burnT = 0; return; }
    // (golpes cortos cada 0,25 s, no uno por fotograma: 16–24 de daño por segundo según la dificultad)
    this.burnT -= dt; if (this.burnT <= 0) { this.burnT = 0.25; this.hooks.mobs.hitPlayer(4 + this.opt.difficulty, "orb", undefined, "fire"); } // (foso que quema: fuego, con la categoría orb de siempre)
  }

  private begin(st: RoomState, player: THREE.Vector3) {
    // Campaña: una sala con objetivo solo se activa cuando su objetivo es el que toca en la cadena. Así entrar antes
    // de tiempo (mapas abiertos, atajos) o salir de una sala sin resolverla no deja el objetivo desincronizado y mudo.
    if (this.campaign && st.obj && st.obj !== this.campaign.current) return;
    st.started = true; st.queue = st.pre ? [] : [...st.room.enemies]; st.spawnT = 0.6; st.t = 0;
    if (this.campaign && st.cpEv) this.fireCampaignEvent(st, st.cpEv, player);
    // Jefe final de la campaña «El Núcleo»: aparece en el centro de la sala y monta su pelea (fases en coreboss.ts)
    if (st.room.enemies.includes("core")) {
      st.queue = st.queue.filter((k) => k !== "core");
      const r = st.room, O = RAID_ORIGIN, at = new THREE.Vector3(O.x + r.cx, 0, O.z + r.cz);
      const core = this.hooks.mobs.spawnAt("core", at); st.mobs.push(core);
      // Vida del núcleo según la dificultad del nivel (1 + 0,15 × dificultad): solo él lleva este ajuste
      const hp = Math.round(core.layers[0].max * (1 + 0.15 * this.opt.difficulty));
      core.layers[0].max = core.layers[0].value = hp;
      core.chase = null; st.core = core;
      st.coreFight = new CoreBossFight(this.scene, core, {
        player: () => this.playerPos,
        hit: (dmg, kind) => this.hooks.mobs.hitPlayer(dmg, kind),
        spawnModule: (hp) => {
          const m = this.hooks.mobs.spawnAt("coremod", at); st.mobs.push(m);
          m.chase = null; m.layers[0].max = m.layers[0].value = hp;
          return m;
        },
        summon: (n) => { for (let i = 0; i < n; i++) st.queue.push("swarmling"); },
        wipeAdds: () => { st.queue = []; for (const d of this.hooks.mobs.list) if (!d.kind.boss) d.damage(1e9, null, false, d.center); },
        announce: (k) => this.hooks.announce(k),
        phaseBlow: (n) => this.hooks.onBossPhase?.(n),
        radius: Math.min(r.w, r.d) / 2 - 1.5,
      }, (this.map?.seed ?? 1) ^ (r.i * 7919));
    } else {
      // Jefes propios de etapa (e3/e4/e7/e9): uno solo en la sala, con su mecánica y su barra
      const key = st.room.enemies.find((k) => (STAGE_BOSS_KINDS as readonly string[]).includes(k));
      if (key) {
        st.queue = st.queue.filter((k) => k !== key);
        const r = st.room, O = RAID_ORIGIN, at = new THREE.Vector3(O.x + r.cx, 0, O.z + r.cz);
        const d = this.hooks.mobs.spawnAt(key as keyof typeof KINDS, at); st.mobs.push(d);
        const hp = Math.round(d.layers[0].max * (1 + 0.15 * this.opt.difficulty));
        d.layers[0].max = d.layers[0].value = hp;
        d.chase = null;
        st.stageBoss = new StageBossFight(this.scene, d, key as import("./stageboss").StageBossKind, {
          player: () => this.playerPos,
          centre: () => new THREE.Vector3(at.x, 0, at.z),
          hit: (dmg, kind) => this.hooks.mobs.hitPlayer(dmg, kind),
          spawnPart: (part, php) => {
            const m = this.hooks.mobs.spawnAt(part, at); st.mobs.push(m);
            m.chase = null; m.layers[0].max = m.layers[0].value = php;
            return m;
          },
          announce: (k) => this.hooks.announce(k),
          phaseBlow: (n) => this.hooks.onBossPhase?.(n),
          radius: Math.min(r.w, r.d) / 2 - 1.5,
        }, (this.map?.seed ?? 1) ^ (r.i * 7919));
      }
    }
    // Objetivo de sala (incursión o campaña): se monta antes que los enemigos, para que sepan a qué van
    const mine: TaskKind | null = st.obj ? (st.obj.type === "eliminate" ? null : isTask(st.obj.type) ? st.obj.type : null) : isTask(st.room.goal) ? st.room.goal : null;
    if (mine && !this.beginTask(st, mine, player, st.obj ?? null)) st.room.goal = "purge";
    if (!this.campaign && !st.task && !st.ev && st.room.goal === "purge" && st.room.event) this.beginEvent(st, st.room.event, player);
    // (la mayoría ya está en la sala al entrar; el resto llega como refuerzos)
    for (let k = Math.ceil(st.queue.length * 0.7); k > 0 && st.queue.length; k--) this.spawnIn(st, player, this.hooks.mobs.tropa(st.queue.shift()!));
    st.spawnT = 2.5;
    const g = st.room.goal;
    if (g === "waves") { const k = Math.ceil(st.queue.length * 0.55); st.second = st.queue.slice(k); st.queue = st.queue.slice(0, k); }
    const o = st.obj;
    if (o) {
      // Campaña: lo propio de cada objetivo al entrar en su sala
      if (o.type === "survive") { const n = Math.max(1, o.waves ?? 1); st.more = Array.from({ length: n - 1 }, () => roomEnemies(rng((Math.random() * 1e9) | 0), 3, 6, this.opt.difficulty)); }
      if (o.type === "destroy") {
        st.pylons = [];
        const r = st.room, n = o.count ?? 3, g0 = this.grid(st, player);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + 0.4, rr = Math.min(r.w, r.d) * 0.3, want = { x: RAID_ORIGIN.x + r.cx + Math.cos(a) * rr, z: RAID_ORIGIN.z + r.cz + Math.sin(a) * rr };
          const q = g0.pick(1.2, (x, z) => (st.pylons!.some((e) => Math.hypot(e.group.position.x - x, e.group.position.z - z) < 4) ? 60 : 0) + Math.hypot(x - want.x, z - want.z)), p = new THREE.Vector3(q?.x ?? want.x, 0, q?.z ?? want.z); // (en suelo al que se llega: antes caía dentro de cajas)
          const d = this.hooks.mobs.spawnAt("pylon", p); st.mobs.push(d); d.chase = null; d.layers[0].max = d.layers[0].value = o.hp ?? 900; st.pylons.push(d);
        }
      }
      if (o.type === "eliminate") {
        // El objetivo puede haber caído antes de entrar (cuenta) o no estar (los niveles cambian élites por otros): entonces llega uno
        const key = o.target ?? "commander", own = st.mobs.filter((d) => d.kind.key === key), up = own.find((d) => d.alive);
        if (!up && own.length) { if (this.campaign!.complete("eliminate")) this.hooks.onObjective?.(); this.hooks.announce("cp.done.eliminate"); this.clear(st); return; }
        st.prey = up ?? this.spawnIn(st, player, key); this.beginTask(st, "hunt", player, o);
      }
      this.newObjectiveBegin(st, o);
      this.hooks.announce(`cp.goal.${o.type}`, { s: o.hold ?? 0, n: st.task instanceof ReactorTask ? st.task.valves.length : o.count ?? 0, w: o.waves ?? 0 });
    } else if (st.room.kind === "boss") {
      const kb = st.room.enemies.find((k) => (STAGE_BOSS_KINDS as readonly string[]).includes(k));
      this.hooks.announce(kb ? `sb.${kb}.goal` : st.room.enemies.includes("core") ? "core.goal" : "rd.goal.boss");
    }
    else if (st.task) this.hooks.announce(`ob.goal.${st.task.kind}`);
    else this.hooks.announce(roomGoalSay(st.room.goal), { s: st.room.limit });
    if (st.pre) return; // (ya poblada: ni barreras ni refuerzos)
    // Las compuertas se cierran (no se sale hasta acabar). La caja que corta el paso y la que para las balas, desde ya.
    const r = st.room, O = RAID_ORIGIN;
    for (const gate of this.gates.get(r.i) ?? []) gate.set("closed");
    for (const s of doorsOf(this.map!, r)) {
      const alongX = s === "n" || s === "s", pos = s === "n" ? r.cz + r.d / 2 + 0.5 : s === "s" ? r.cz - r.d / 2 - 0.5 : s === "e" ? r.cx + r.w / 2 + 0.5 : r.cx - r.w / 2 - 0.5;
      const DW = doorWidth(this.map!, r, s), m = new THREE.Mesh(new THREE.BoxGeometry(DW, CH, 0.16), GATE_STOP);
      m.position.set(O.x + (alongX ? r.cx : pos), CH / 2, O.z + (alongX ? pos : r.cz)); if (!alongX) m.rotation.y = Math.PI / 2;
      m.updateMatrixWorld(true); this.group.add(m); this.hooks.shootables.push(m);
      const box = new THREE.Box3().setFromCenterAndSize(m.position, alongX ? new THREE.Vector3(DW, CH, 1.2) : new THREE.Vector3(1.2, CH, DW));
      this.hooks.colliders.push(box); st.barriers.push({ mesh: m, box });
    }
    void player;
  }

  /** Aparece un enemigo dentro de la sala, lejos del jugador y fuera de las coberturas (spawnpoint.ts: si el azar falla, repliegue por rejilla; nunca en el origen). */
  private spawnIn(st: RoomState, player: THREE.Vector3, kind: string): Dummy {
    // union-2: punto puro de aparicion-justa (pickSpawnPoint) + recorte de destinos de escuadra (clamp).
    const r = st.room;
    const role = kind === "warden" || kind === "core" || kind.startsWith("jefe_") ? "boss" : PERCHERS.includes(kind) ? "percher" : "normal";
    const s = pickSpawnPoint(r, { x: player.x - RAID_ORIGIN.x, z: player.z - RAID_ORIGIN.z }, role, rng((Math.random() * 1e9) | 0));
    const wx = RAID_ORIGIN.x + s.x, wz = RAID_ORIGIN.z + s.z;
    const best = new THREE.Vector3(wx, s.y ?? this.floorAt(wx, wz, 0.5), wz);
    const d = this.hooks.mobs.spawnAt(kind as keyof typeof KINDS, best); st.mobs.push(d);
    // (destinos de escuadra recortados a la sala, como en populate(): waves.ts solo recorta si hay clamp)
    if (d.chase) { const mx = r.w / 2 - 1, mz = r.d / 2 - 1; d.chase.clamp = (p) => { p.x = THREE.MathUtils.clamp(p.x, RAID_ORIGIN.x + r.cx - mx, RAID_ORIGIN.x + r.cx + mx); p.z = THREE.MathUtils.clamp(p.z, RAID_ORIGIN.z + r.cz - mz, RAID_ORIGIN.z + r.cz + mz); }; }
    return d;
  }

  /** Jefe: al bajar al 66 % y al 33 % de vida entra en una fase nueva con refuerzos (más en dificultades altas). */
  private bossPhases(st: RoomState, player: THREE.Vector3) {
    if (st.coreFight) return; // (el núcleo tiene sus fases en coreboss.ts)
    const w = this.hooks.mobs.list.find((d) => d.alive && d.kind.boss); if (!w || w.kind.key.startsWith("jefe_")) return; // (los del Shaft llevan las suyas en shaftjefes.ts)
    const max = w.layers.reduce((a, l) => a + l.max, 0), cur = w.layers.reduce((a, l) => a + l.value, 0), f = cur / Math.max(1, max);
    const want = f < 0.33 ? 3 : f < 0.66 ? 2 : 1;
    if (want <= this.bossPhase) return;
    this.bossPhase = want; this.hooks.onBossPhase?.(want); this.hooks.announce(`rd.phase${want}`);
    const adds = ["guardian", "cybergrenadier", "drone", "spider", "caster", "cyberelite"], n = 2 + this.opt.difficulty + (want === 3 ? 2 : 0);
    for (let i = 0; i < n; i++) st.queue.push(adds[Math.floor(Math.random() * adds.length)]);
    void player;
  }

  /** Campaña, en todo el mapa: recoger el núcleo, llegar a la salida, cofre oculto, tiempo y animaciones. */
  private campaignWorld(dt: number, player: THREE.Vector3) {
    const run = this.campaign!; run.tick(dt);
    this.updateAlly(dt);
    // Sigilo: si algún enemigo vivo te ve cerca, la alarma sube; al llenarse llegan refuerzos.
    if (run.kind === "stealth") {
      const seen = this.hooks.mobs.list.some((d) => d.alive && !d.kind.boss && d.group.position.distanceTo(player) < 18);
      if (run.stealthTick(dt, seen)) {
        this.hooks.announce("cp.alarmFull");
        const st = this.current; if (st) for (let i = 0; i < 4 + this.opt.difficulty; i++) st.queue.push(roomEnemies(rng((Math.random() * 1e9) | 0), 2, 6, this.opt.difficulty)[0] ?? "cyberpistol");
      }
    }
    // Convoy: el dron aliado sigue al jugador y encaja daño de los enemigos cercanos; si cae, el nivel se pierde.
    if (run.kind === "convoy" && this.convoy) {
      const d = this.convoy;
      if (!d.alive) { run.fail(); } else {
        if (d.group.position.distanceTo(player) > 7) d.group.position.lerp(player.clone().setY(d.group.position.y), Math.min(1, dt * 0.9));
        // (solo cuentan los despiertos que lo ven, y hasta tres: antes le pegaban los que dormían al otro lado del muro y caía
        //  al empezar; sin nadie cerca se repara, y mientras se escolta el carro los enemigos van a por el carro)
        const foes = this.current?.task instanceof EscortTask && !this.current.cleared ? 0 : Math.min(3, this.hooks.mobs.list.filter((m) => m.alive && m !== d && m.chase && m.group.position.distanceTo(d.group.position) < 9 && !segmentBlocked(m.center, d.center, this.hooks.colliders)).length);
        if (foes) d.damage(foes * 3 * dt, null, false, d.center); else d.layers[0].value = Math.min(d.layers[0].max, d.layers[0].value + 6 * dt);
      }
    }
    if (run.failed) this.failRun();
    const c = this.coreItem;
    if (c) { c.rotation.y += dt * 1.5; c.position.y = (c.userData.base ?? 0) + 1.1 + Math.sin(run.t * 2) * 0.12; if (c.position.distanceTo(player.clone().setY(player.y + 1.1)) < 1.8 && run.complete("retrieve")) { this.group.remove(c); this.coreItem = null; this.hooks.onObjective?.(); this.hooks.announce("cp.done.retrieve"); } }
    const ex = this.exit;
    if (ex) {
      ex.beacon.visible = true;
      if (run.canExtract && Math.hypot(player.x - ex.beacon.position.x, player.z - ex.beacon.position.z) < 3 && run.complete("extract")) { this.hooks.onObjective?.(); if (!this.won) { this.won = true; this.hooks.onWin(); } }
    }
    for (const s of this.states) if (s.chest?.userData.campaign && s.chest.userData.open && !run.chest) { run.chest = true; this.hooks.announce("cp.done.chest"); }
    // (campaña acabada por jefe: la victoria la da clear() de la sala del jefe)
  }
  /** Abre las compuertas de una sala (sin darla por despejada). El paso se libera cuando las hojas van por la mitad. */
  private openBarriers(st: RoomState) {
    if (st.barriers.length) for (const gate of this.gates.get(st.room.i) ?? []) gate.set("open");
    for (const b of st.barriers) this.releasing.push({ ...b, t: GATE_T.unlock + GATE_T.open * 0.45 });
    st.barriers = [];
  }
  private dropBarrier(b: { mesh: THREE.Mesh; box: THREE.Box3 }) {
    this.group.remove(b.mesh); b.mesh.geometry.dispose();
    for (const [list, x] of [[this.hooks.colliders, b.box], [this.hooks.shootables, b.mesh]] as [unknown[], unknown][]) { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1); }
  }
  /** Guía sin marcador (camino.ts): puertas del camino al objetivo encendidas y las demás a media luz. Apagada en el Descenso, donde hay que buscar la bajada. */
  guiaPuertas = true; private guiaT = 0; private guiaSala = 0; private guiaClave = "";
  private salaMeta(): number {
    const run = this.campaign, cur = run?.current, last = salaFinal(this.map!);
    if (!cur || cur.type === "extract") return this.exit?.state.room.i ?? last;
    return this.states.find((s) => s.obj === cur && !s.cleared)?.room.i ?? this.exit?.state.room.i ?? last;
  }
  private updateGuia(dt: number, player: THREE.Vector3) {
    if ((this.guiaT -= dt) > 0 || !this.map || !this.gates.size) return; this.guiaT = 0.5;
    const x = player.x - RAID_ORIGIN.x, z = player.z - RAID_ORIGIN.z, r = this.map.rooms.find((q) => Math.abs(x - q.cx) < q.w / 2 && Math.abs(z - q.cz) < q.d / 2); if (r) this.guiaSala = r.i;
    const meta = this.guiaPuertas ? this.salaMeta() : -1, clave = `${this.guiaSala}|${meta}`; if (clave === this.guiaClave) return; this.guiaClave = clave;
    const on = meta >= 0 ? puertasGuia(this.map, this.guiaSala, meta) : null;
    for (const [i, list] of this.gates) { const lados = doorsOf(this.map, this.map.rooms[i]); list.forEach((g, k) => g.guia(on?.size ? (on.has(`${i}|${lados[k]}`) ? "si" : "no") : null)); }
  }
  /** Compuertas en marcha, su sonido (según la distancia) y el paso que se libera. */
  private updateGates(dt: number, player: THREE.Vector3) {
    this.updateGuia(dt, player);
    for (const list of this.gates.values()) for (const gate of list) { const s = gate.update(dt); if (s) gateSound(s, gate.group.position.distanceTo(player)); }
    this.releasing = this.releasing.filter((b) => { if ((b.t -= dt) > 0) return true; this.dropBarrier(b); return false; });
  }
  /**
   * Una sala cerrada se puede completar siempre: si sus enemigos vivos se han ido de ella (atravesaron un muro o
   * cayeron al vacío) y no llega nadie más, se abren las barreras. Sin esto el jugador quedaba encerrado en una sala
   * «sin enemigos» (notas-bugs). Se llama durante unos segundos seguidos para no abrir por un enemigo que solo pasó
   * el borde un instante.
   */
  /** Segundos que lleva cada enemigo al otro lado del muro de su sala. */
  private strayT = new WeakMap<Dummy, number>();
  /**
   * Con el jugador dentro, el enemigo que ha acabado al otro lado del muro (en la Arena y la azotea mide menos de 1,7 m y
   * se salta desde la pasarela) vuelve a los 2 s al sitio de dentro más cercano: fuera no se le alcanza y la sala no se
   * podía terminar. Los que salen por una puerta no cuentan: vienen por el pasillo.
   */
  private recall(st: RoomState, dt: number) {
    const r = st.room, O = RAID_ORIGIN, hx = r.w / 2, hz = r.d / 2, doors = doorsOf(this.map!, r).map((s) => [s, doorWidth(this.map!, r, s) / 2 + 0.6] as const);
    for (const d of st.mobs) {
      if (!d.alive) continue; const p = d.group.position, x = p.x - O.x - r.cx, z = p.z - O.z - r.cz, ox = Math.abs(x) - hx, oz = Math.abs(z) - hz;
      const viaDoor = doors.some(([s, w]) => (s === "n" ? z > 0 && Math.abs(x) < w && ox < 0 : s === "s" ? z < 0 && Math.abs(x) < w && ox < 0 : s === "e" ? x > 0 && Math.abs(z) < w && oz < 0 : x < 0 && Math.abs(z) < w && oz < 0));
      if ((ox < 0.1 && oz < 0.1) || viaDoor || ox > 12 || oz > 12) { this.strayT.delete(d); continue; } // (más lejos no ha saltado el muro: de esos se ocupa la retirada de los escapados)
      const t = (this.strayT.get(d) ?? 0) + dt; this.strayT.set(d, t); if (t < 2) continue;
      const k = d.kind.scale ?? 1; p.x = O.x + r.cx + Math.max(1.2 - hx, Math.min(hx - 1.2, x)); p.z = O.z + r.cz + Math.max(1.2 - hz, Math.min(hz - 1.2, z)); unstickPoint(p, 0.32 * k, 1.5 * k, this.hooks.colliders); this.strayT.delete(d);
    }
  }
  private releaseEscaped(st: RoomState, dt: number) {
    if (st.cleared || !st.started || st.queue.length) { st.escT = 0; return; }
    const r = st.room, O = RAID_ORIGIN, alive = st.mobs.filter((d) => d.alive);
    if (!alive.length) { st.escT = 0; return; } // (sin vivos, lo resuelve clear())
    const inside = alive.some((d) => {
      const x = d.group.position.x - O.x, z = d.group.position.z - O.z;
      return Math.abs(x - r.cx) < r.w / 2 + 3 && Math.abs(z - r.cz) < r.d / 2 + 3;
    });
    if (inside) { st.escT = 0; return; }
    st.escT = (st.escT ?? 0) + dt;
    if (st.escT > 2.5) {
      st.escT = 0;
      // Los enemigos que se han ido de la sala se retiran (mueren de verdad): si solo se abrían las barreras, la
      // sala quedaba sin despejar y su objetivo colgado (hack/destroy no avanzaban). No son «escapados» el
      // mensajero, los generadores ni el objetivo prioritario.
      const keep = (d: Dummy) => d === st.prey || d === st.courier || d === st.target || !!st.pylons?.includes(d);
      for (const d of alive) if (!keep(d) && d.alive) d.damage(1e9, null, false, d.center);
      this.openBarriers(st);
    }
  }
  /** El jugador se ha quedado fuera de una sala cerrada (retroceso, impulsor, teletransporte): se abre para que vuelva. */
  private releaseOutside(st: RoomState, dt: number, p: THREE.Vector3) {
    if (!st.barriers.length || this.opt.rooms === 2) return;
    const r = st.room, out = Math.abs(p.x - RAID_ORIGIN.x - r.cx) > r.w / 2 + 1 || Math.abs(p.z - RAID_ORIGIN.z - r.cz) > r.d / 2 + 1;
    st.outT = out ? (st.outT ?? 0) + dt : 0; if (st.outT > 2.5) this.openBarriers(st);
  }
  private clear(st: RoomState) {
    if (st.cleared) return;
    st.cleared = true; this.fightsDone++;
    const run = this.campaign, o = st.obj;
    if (run && o) {
      if (o.type === "clear" && run.complete("clear")) this.hooks.onObjective?.();
      // (objetivo abatido desde fuera, antes de entrar en su sala: `begin` ya no lo encontraba, la sala se despejaba y el
      //  nivel se quedaba sin poder terminar)
      if (o.type === "eliminate" && run.current === o && run.complete("eliminate")) { this.hooks.onObjective?.(); this.hooks.announce("cp.done.eliminate"); }
      if (o.type === "survive" && run.waveDone()) this.hooks.onObjective?.();
      if (o.type === "retrieve") { this.makeCore(st); this.hooks.announce("cp.goal.pickCore"); }
      if (o.type === "boss" && run.complete("boss")) this.hooks.onObjective?.();
      if (this.terminal?.state === st) this.terminal = null; // (la consola se queda donde está, con su colisión)
    }
    this.openBarriers(st);
    if (st.room.kind === "boss") { if (!this.won) { this.won = true; this.hooks.onWin(); } return; }
    this.hooks.onClear(this.fightsDone, this.fights);
    // Contrarreloj superado: cofre de premio en el centro de la sala
    if (st.room.goal === "timed") {
      this.lastTimedOk = st.t <= st.room.limit;
      if (this.lastTimedOk && this.opt.rooms !== 2) { st.chest = this.chest(new THREE.Vector3(RAID_ORIGIN.x + st.room.cx, 0, RAID_ORIGIN.z + st.room.cz), 0xffd040); this.hooks.announce("rd.timedOk", { s: Math.round(st.t) }); }
      else if (!this.lastTimedOk) this.hooks.announce("rd.timedFail");
    }
  }
}
