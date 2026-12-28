// Invocación y efectos de los súperes. Un único flujo para todos: `cast(id)` reproduce la línea de tiempo de supers.json
// (manos, cámara, arma baja) y en el instante "hit" dispara el efecto del súper. Sin luces nuevas (el número de luces es
// fijo). Desde el 24/12 lo que se ve (energía, fuego, rayos, ondas, humo, cristales) sale del motor común, animefx.ts;
// aquí solo quedan las marcas de zona que se leen como aviso y los objetos (torreta, señuelo, esquirlas, misiles).
import * as THREE from "three";
import type { Dummy, Element } from "./dummies";
import type { HandPose } from "./arms";
import { cupula } from "./energiamat";
import { HoloTirador } from "./holotirador";
import { SUPERS, coreWaves, sampleHand, seekerSalvos, track, type HandKey, type SuperId } from "./supers";
import { falloff } from "./grenades";
import { segmentBlocked } from "./projblock";
import { buildSentryFallback, loadSentryModel, preloadSentryModel, sentryModelNow } from "./sentrymodel";
import { settings } from "./settings";
import { animeFx, sueloBajo } from "./animefx";
import { PLUS_COLOR, SuperPlus, esPlus } from "./superplus";
import { createTurretTarget, type TurretTarget } from "./turrets";

export interface SuperHooks {
  dummies(): Dummy[];
  onHit(d: Dummy, point: THREE.Vector3, dmg: number, element: Element): void;
  shake(n: number): void;
  sound(kind: "cast" | "boom" | "zap" | "shot"): void;
  /** Punto desde el que salen los cables de la Sanguijuela (la mano). */
  hand?(at?: THREE.Vector3): THREE.Vector3;
  /** Punto del suelo al que mira el jugador (hasta `max` m). */
  aim?(max: number): THREE.Vector3;
  /** Cura al jugador: por completo sin cantidad (Égida) o esa cantidad (Sanguijuela). */
  heal?(n?: number): void;
  /** Sonido propio de cada súper en el instante en que se desata. */
  sig?(id: SuperId): void;
  /** Hace flotar al jugador (Gravedad cero). */
  levitate?(sec: number, h: number): void;
  /** Destello de pantalla al desatarse un impacto grande (intensidad 0..1 y color); respeta «Reducir destellos». */
  flash?(strength: number, color?: number): void;
  /** Ojo y dirección de la vista (rayo del cañón de riel, abanico de cristal, lanzamiento de la bomba). */
  view?(): { o: THREE.Vector3; dir: THREE.Vector3 };
  /** Impulso: lanza al jugador `dist` m en la dirección pulsada; da el tramo recorrido. */
  dash?(dist: number): { from: THREE.Vector3; to: THREE.Vector3 };
  /** Permuta: pone al jugador en ese punto. */ teleport?(p: THREE.Vector3): void;
  /** Corte plano de lo rompible a la altura de `at` (disco). */ sierra?(at: THREE.Vector3, r: number): void;
  /** Devuelve carga al medidor (0–1): el disco que vuelve, o una súper que no encontró a quién. `nada` = no hizo efecto. */ refund?(n: number, nada?: SuperId): void;
  /** Arma en holograma para las copias (clon ligero del arma de un soldado). */ arma?(): Promise<{ group: THREE.Group; grip: THREE.Vector3; muzzle?: THREE.Vector3; support?: THREE.Vector3; mag?: THREE.Vector3 } | null>;
  /** Parte en dos a un enemigo abatido. */ slice?(d: Dummy, at: THREE.Vector3, normal: THREE.Vector3, push: THREE.Vector3): void;
  /** Cámara de la vista (el Coloso cuelga de ella) y cuánto se crece dentro. */ camara?(): THREE.PerspectiveCamera; crece?(h: number): void;
  /** Balazo del cañón del Coloso en lo rompible. */ pica?(at: THREE.Vector3): void;
  /** Rompe las coberturas cercanas. */ rompe?(at: THREE.Vector3, r: number): void;
}
type VfxKind = "ring" | "flash" | "bolt" | "mark" | "beam" | "spin";
interface Vfx { mesh: THREE.Mesh; t: number; dur: number; r: number; kind: VfxKind }
interface Missile { mesh: THREE.Mesh; v: THREE.Vector3; target: Dummy | null; t: number; delay: number }
/** Estado de animación de la torreta centinela (vive en `sentry.userData.sentry`). */
interface SentryState {
  /** Segundos desde que se plantó (despliegue de ~0,4 s). */ deploy: number;
  /** Altura del suelo donde se plantó (para la elevación breve del despliegue). */ groundY: number;
  barrels: THREE.Object3D[]; barrelBase: THREE.Vector3[]; barrelNext: number;
  antenna: THREE.Object3D | null; legs: THREE.Object3D | null; legsBase: number;
}

const add = (color: number, side: THREE.Side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side });
const ringGeo = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), sphereGeo = new THREE.SphereGeometry(1, 20, 14), boltGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
const discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), missileGeo = new THREE.SphereGeometry(0.12, 8, 6);
const shardGeo = new THREE.OctahedronGeometry(0.09, 0);
const COLOR: Record<SuperId, number> = {
  core: 0xffe070, torrent: 0xa8ecff,
  overload: 0xffd070, shockwave: 0xff9a50, storm: 0x8fd8ff, inferno: 0xff5a1e, stasis: 0x9fe8ff, orbital: 0xffe2a0,
  seekers: 0xff7ad0, aegis: 0x7affc8, deadeye: 0xff4050, vortex: 0xa070ff,
  sentry: 0x6ad8ff, zerog: 0xc0a0ff, timestop: 0xffe08a, leech: 0xd03060, decoy: 0x50f0ff,
  spirit: 0x8fe6ff, railgun: 0x7ab8ff, dash: 0x5affd8, dome: 0x7ad8ff, shards: 0xb8f4ff, ...PLUS_COLOR,
};
/** Súperes con efecto que dura (el medidor no carga y no se puede volver a invocar mientras). */
const LASTING = new Set<SuperId>(["overload", "storm", "stasis", "orbital", "aegis", "deadeye", "vortex", "sentry", "zerog", "timestop", "leech", "decoy", "dash", "dome", "disc", "swap", "mutiny", "echoes", "titan", "leviathan", "rift", "ascend", "mech"]);
/** Las que no se alargan con el árbol de habilidades (su duración es la del propio golpe). */
const FIJAS = new Set<SuperId>(["orbital", "vortex", "zerog", "timestop", "disc", "titan", "rift"]);

export class SuperFx {
  private vfx: Vfx[] = [];
  private missiles: Missile[] = [];
  /** Torreta centinela y holograma señuelo (mientras dura su efecto). */ private sentry: THREE.Group | null = null; private sentryTarget: TurretTarget | null = null; private holo: HoloTirador | null = null;
  /** Tiros que lleva el señuelo (para las ráfagas). */ private decoyShots = 0;
  /** Bomba espiritual: la esfera que crece sobre el jugador durante la invocación y, al lanzarla, su vuelo. */
  private orb: { core: THREE.Mesh; halo: THREE.Mesh; shell: THREE.Mesh; v: THREE.Vector3 | null; to: THREE.Vector3 | null; t: number } | null = null;
  /** Rastro del Impulso (tramo que quema). */ private trail: { from: THREE.Vector3; to: THREE.Vector3 } | null = null;
  /** Oleadas de choque de la Detonación de núcleo pendientes (cada una con su cuenta atrás, daño y radio). */
  private coreWaves_: { in: number; dmg: number; r: number; first: boolean }[] = [];
  /** Punto donde se invocó el núcleo (las oleadas se abren desde ahí, no desde donde estés después). */
  private coreAt = new THREE.Vector3();

  /** Esquirlas de cristal en vuelo (atraviesan: cada una golpea una vez a cada enemigo). */
  private shardsFly: { m: THREE.Mesh; v: THREE.Vector3; left: number; hit: Set<Dummy>; dmg: number; src: THREE.Vector3 }[] = [];
  /** Invocación en curso (animación de manos) y efecto activo. */
  private cast_: { id: SuperId; t: number; hit: boolean } | null = null;
  private active: { id: SuperId; t: number; next: number; at: THREE.Vector3 } | null = null;
  /** Cine de impacto: ralentí breve del mundo (`k` = fracción de velocidad que queda) y puntapiés de cámara
   *  (fov y alabeo) que decaen solos. Estilo lucha de anime: el golpe se ve en cámara lenta y luego todo vuelve. */
  private slow_: { t: number; dur: number; k: number } | null = null;
  private cinFov = 0; private cinRoll = 0;
  /** Multiplicadores del árbol de habilidades: daño de los súperes y duración de los efectos. */
  power = 1; span = 1;
  constructor(private scene: THREE.Scene, private hooks: SuperHooks) {
    // La torreta de la super se carga en segundo plano al arrancar (si falla, queda la de cajas).
    preloadSentryModel();
    this.plus = new SuperPlus({ scene, hooks, power: () => this.power, dur: (id) => this.dur(id), fx: () => this.fx, alive: () => this.alive(), pie: (o) => this.pie(o), blast: (...a) => this.blast(...a), punch: (f, r) => this.punch(f, r), slowmo: (s, k) => this.slowmo(s, k) });
  }
  /** Las ocho últimas (superplus.ts). */ readonly plus: SuperPlus;
  /** ¿Las manos están ocupadas con energía? (invocando, o en Ascensión: el arma se guarda). */
  get handsBusy() { return this.cast_ != null || this.plus.ascendido || this.plus.blindado; }
  /** Un golpe de un enemigo que iba al señuelo o al cebo. */
  cobraCebo(dmg: number) { if (this.active?.id === "swap") this.plus.cobra(dmg); }

  private get fx() { return animeFx(this.scene); }
  /** El suelo bajo un punto (los efectos se apoyan ahí aunque estés en el aire o en una plataforma). */
  private pie(o: THREE.Vector3) { return new THREE.Vector3(o.x, sueloBajo(o) + 0.02, o.z); }
  /** Color de la energía de cada súper al dibujarla (la Onda y el Infierno, fuego). */
  private hue(id: SuperId) { return id === "shockwave" ? 0xff8a30 : id === "core" ? 0xffb030 : id === "deadeye" ? 0xff2a3a : COLOR[id]; }

  get casting() { return this.cast_ != null; }
  /** Id de la invocación en curso (o null). */
  get castingId(): SuperId | null { return this.cast_?.id ?? null; }
  /** ¿Ya se ha desatado la invocación en curso? */
  get castHit() { return !!this.cast_?.hit; }
  private dur(id: SuperId) { const a = SUPERS[id].active ?? 0; return FIJAS.has(id) ? a : a * this.span; }
  /** Velocidad del resto del mundo (Dilatación temporal: todo va más lento menos tú; el ralentí de impacto, a medias). */
  get timeScale() {
    if (this.active?.id === "timestop") return 0;
    const s = this.slow_;
    return s && s.t < s.dur ? s.k : 1;
  }
  /** Puntapié de cámara acumulado este fotograma (grados de fov extra y de alabeo; el main los suma a la cámara). */
  get cinemaFov() { return this.cinFov; }
  get cinemaRoll() { return this.cinRoll; }
  /** Ralentí breve del mundo (el jugador sigue a su velocidad): `k` = fracción de velocidad que queda. */
  private slowmo(sec: number, k = 0.28) { this.slow_ = { t: 0, dur: sec, k }; }
  /** Puntapié de cámara: positivo aleja (estallido), negativo acerca (carga/golpe); el alabeo da tirón lateral. */
  /** Parón de una fracción de segundo al dar un golpe muy fuerte. */ golpeSeco() { this.slowmo(0.06); }
  /** Tirón breve de cámara para efectos de fuera (rayos de energía). */ tiron(fov: number) { this.cinFov += fov; }
  private punch(fov: number, roll = 0) { this.cinFov += fov; this.cinRoll += roll; }
  /** Dónde está el señuelo (los enemigos van a por él), o null. */
  get decoyPos(): THREE.Vector3 | null { return this.active?.id === "decoy" && this.holo ? this.holo.p : this.active?.id === "swap" ? this.plus.ceboPos : null; }
  /** La torreta de la súper conserva sus 20 s, pero también puede ser destruida. */
  get turretTargets(): TurretTarget[] { return this.sentryTarget && this.sentryTarget.hp > 0 ? [this.sentryTarget] : []; }
  /** Segundos que quedan de efecto activo (0 si no hay). */
  get activeLeft() { return this.active ? Math.max(0, this.dur(this.active.id) - this.active.t) : 0; }
  get activeTotal() { return this.active ? this.dur(this.active.id) : 1; }
  get activeId(): SuperId | null { return this.active?.id ?? null; }
  /** ¿Hay misiles en vuelo? (no se puede volver a invocar hasta que acaben). */
  get busy() { return this.active != null || this.missiles.length > 0 || this.orb != null || this.shardsFly.length > 0 || this.coreWaves_.length > 0; }
  /** Modificadores del arma (Sobrecarga, Ojo letal). */
  get buff() {
    const id = this.active?.id;
    if (id === "overload") return { dmg: SUPERS.overload.damage ?? 1, rate: SUPERS.overload.rate ?? 1, freeAmmo: true, crit: false, critMult: 1 };
    if (id === "deadeye") return { dmg: SUPERS.deadeye.damage ?? 1, rate: 1, freeAmmo: false, crit: true, critMult: SUPERS.deadeye.crit ?? 1 };
    return { dmg: 1, rate: 1, freeAmmo: false, crit: false, critMult: 1 };
  }
  /** Fracción del daño que recibe el jugador (Égida). */
  get guard() { if (this.cast_?.id === "core" && !this.cast_.hit) return SUPERS.core.guard ?? 1; const id = this.active?.id; return id === "aegis" || id === "ascend" || id === "mech" ? SUPERS[id].guard ?? 1 : 1; }

  cast(id: SuperId) {
    if (this.cast_ || this.busy) return false; this.cast_ = { id, t: 0, hit: false }; if (id === "echoes") void this.hooks.arma?.(); // (se monta mientras dura el gesto)
    this.hooks.sound("cast"); return true; }
  /** Corta la invocación (muerte, cambio de pantalla). */
  cancel() {
    this.beamTick(-1); if (this.cast_?.id === "spirit" && this.orb && !this.orb.v) this.dropOrb(); if (!this.active) this.plus.corta(); this.cast_ = null;
    // (al pausar o cambiar de pantalla no quedan vivos oleadas, esquirlas ni misiles, igual que en reset)
    for (const m of this.missiles) this.scene.remove(m.mesh);
    this.missiles = [];
    for (const x of this.shardsFly) this.scene.remove(x.m); this.shardsFly = [];
    this.coreWaves_ = [];
  }
  /** Quita todo lo que haya activo (torreta, señuelo, misiles…): al volver de una incursión o cargar partida. */
  reset() {
    if (this.active && esPlus(this.active.id)) this.plus.acaba(this.active.id, this.active.at, true); else this.plus.corta();
    this.cast_ = null; this.active = null; this.beamTick(-1);
    this.slow_ = null; this.cinFov = 0; this.cinRoll = 0;
    this.removeSentry(false); this.holo?.quita();
    this.holo = null;
    for (const m of this.missiles) this.scene.remove(m.mesh);
    this.missiles = [];
    this.dropOrb();
    for (const x of this.shardsFly) this.scene.remove(x.m); this.shardsFly = [];
    this.coreWaves_ = [];
    // (marcas, anillos y destellos de `vfx`: se retiran como al caducar en update, sin dejar restos de la zona anterior)
    for (const v of this.vfx) { this.scene.remove(v.mesh); (v.mesh.material as THREE.Material).dispose(); }
    this.vfx = [];
  }

  /** Manos, cámara y arma de este fotograma, o null si no se está invocando. */
  pose(): { right: HandPose; left: HandPose; lower: number; fov: number; roll: number; pitch: number } | null {
    const c = this.cast_; if (!c) return this.plus.manos(); const tl = SUPERS[c.id];
    // Temblor del esfuerzo (tres senos que no cuadran entre sí, en mm) y dedos en cascada: el meñique llega un pelín tarde
    const tr = track(tl.tremble, c.t) / 1000, end = Math.min(1, (tl.duration - c.t) / 0.12);
    const hp = (keys: HandKey[], f: number): HandPose => {
      const k = sampleHand(keys, c.t), puño = (x: number) => x * (1 + 0.45 * x ** 4), late = (s: number) => puño(sampleHand(keys, c.t - s * end).curl), w = (a: number, b: number) => tr * (Math.sin(c.t * a + f) + 0.6 * Math.sin(c.t * b + f * 2.3)); k.pos[0] += w(71, 113); k.pos[1] += w(83, 127); k.pos[2] += w(67, 101) * 0.6; k.rot[0] += w(77, 119) * 260; k.rot[2] += w(61, 97) * 300;
      const e = new THREE.Euler(THREE.MathUtils.degToRad(k.rot[0]), THREE.MathUtils.degToRad(k.rot[1]), THREE.MathUtils.degToRad(k.rot[2]), "YXZ");
      return { pos: new THREE.Vector3(...k.pos), orient: new THREE.Quaternion().setFromEuler(e), curl: { fingers: [puño(k.index ?? k.curl), late(0.012), late(0.024) * 1.03, late(0.036) * 1.08], thumb: k.thumb } };
    };
    return { right: hp(tl.right, 0), left: hp(tl.left, 1.7), lower: track(tl.lower, c.t), fov: track(tl.fov, c.t), roll: track(tl.roll, c.t), pitch: track(tl.pitch, c.t) };
  }
  /** Punto del mundo donde se junta la energía: delante de la palma de la mano que toca o entre las dos (null si esa súper no lleva bola). */
  private focus(id: SuperId): THREE.Vector3 | null {
    const p = this.pose(), b = SUPERS[id].ball; if (!p || !b || !this.hooks.hand) return null;
    const palm = (h: HandPose) => new THREE.Vector3(0, -0.075, -0.02).applyQuaternion(h.orient).add(h.pos);
    return this.hooks.hand(b === "both" ? palm(p.right).add(palm(p.left)).multiplyScalar(0.5) : palm(p[b]));
  }

  /** Duración del fotograma en curso (para los efectos que se emiten cada vez). */ private dt = 1 / 60;
  update(dt: number, origin: THREE.Vector3) {
    this.dt = dt;
    // Cine: los puntapiés de cámara decaen solos y el ralentí breve avanza con el tiempo real
    this.cinFov += (0 - this.cinFov) * Math.min(1, dt * 6); this.cinRoll += (0 - this.cinRoll) * Math.min(1, dt * 6);
    if (this.slow_ && (this.slow_.t += dt) >= this.slow_.dur) this.slow_ = null;
    const c = this.cast_;
    if (c) {
      c.t += dt; const tl = SUPERS[c.id];
      // Carga: motes de energía que suben por el cuerpo y anillos en los pies mientras se acumula (core y Spirit
      // tienen su carga propia; el torrente no espera: sale a los 0,45 s)
      if (!c.hit && c.t > 0.1 && c.id !== "core" && c.id !== "spirit" && c.id !== "torrent") {
        const k = Math.min(1, c.t / tl.hit), col = this.hue(c.id), hand = this.focus(c.id);
        this.fx.carga(this.pie(origin), col, k, dt, 1.25);
        if (hand) { this.fx.esfera(hand, col, (0.012 + 0.05 * k) * (tl.ballSize ?? 1), dt, 1 + k); this.fx.converge(hand, col, 0.42, k * 0.7, dt); } // (la energía se junta en la mano)
        this.cinFov = Math.min(this.cinFov, -3.5 * k); // (zoom de acumulación suave)
      }
      if (c.id === "spirit" && !c.hit) this.chargeOrb(c.t, tl, origin);
      // Torrente de cristal: chorro continuo desde la palma; cristales finos que atraviesan, con dispersión del ancho de un rayo
      if (c.id === "torrent" && c.hit && c.t < tl.hit + (tl.active ?? 3)) { this.torrentAcc += dt * (tl.rate ?? 70); while (this.torrentAcc >= 1) { this.torrentAcc--; this.torrentShard(tl); } this.hooks.shake(0.05); }
      // Detonación de núcleo: la energía del entorno converge en ti mientras el traje se sobrecarga
      if (c.id === "core" && !c.hit && c.t > 0.3) {
        const k = Math.min(1, (c.t - 0.3) / (tl.hit - 0.3)), p = this.pie(origin), chest = origin.clone().setY(p.y + 1.1);
        this.fx.carga(p, this.hue("core"), k, dt, 1.4); this.fx.converge(chest, this.hue("core"), 6 - 2 * k, k, dt); const h = this.focus("core"); if (h) this.fx.esfera(h, this.hue("core"), 0.02 + 0.075 * k, dt, 1 + k);
        if (Math.random() < dt * (3 + 9 * k)) { const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 3; this.fx.rayo(new THREE.Vector3(p.x + Math.cos(a) * r, p.y + 0.05, p.z + Math.sin(a) * r), new THREE.Vector3(p.x + Math.cos(a) * 0.9, p.y + 0.8, p.z + Math.sin(a) * 0.9), this.hue("core"), { ancho: 0.03 + 0.03 * k, vida: 0.16, ramas: 2, golpe: false }); }
        this.cinFov = Math.min(this.cinFov, -6 * k); // (la carga acerca la cámara: zoom de acumulación)
        this.hooks.shake(0.04 + 0.1 * k);
      }
      if (!c.hit && esPlus(c.id) && c.t > 0.22) this.plus.carga(c.id, Math.min(1, (c.t - 0.22) / (tl.hit - 0.34)), dt, origin, c.t);
      if (!c.hit && c.t >= tl.hit) { c.hit = true; this.trigger(c.id, origin); }
      if (c.id === "torrent") this.beamTick(c.hit && c.t < tl.hit + (tl.active ?? 3) ? c.t - tl.hit : -1);
      if (c.t >= tl.duration) { this.cast_ = null; this.beamTick(-1); }
    }
    const a = this.active;
    if (a) {
      a.t += dt; const tl = SUPERS[a.id];
      this.aura(a, dt, origin);
      if (esPlus(a.id)) { this.plus.tick(a.id, a.t, dt, origin); if (this.plus.fin) a.t = Math.max(a.t, this.dur(a.id)); }
      if (a.id === "storm" && a.t >= a.next) { a.next += tl.interval ?? 0.3; this.strike(origin, (tl.damage ?? 150) * this.power, tl.range ?? 40); }
      if (a.id === "vortex") this.vortexTick(a, dt);
      if (a.id === "aegis" && a.t >= a.next) { a.next += 0.9; this.fx.anillo(this.pie(origin).setY(this.pie(origin).y + 0.05), COLOR.aegis, 2.2, 0.6, 0.6); }
      if (a.id === "sentry") this.sentryTick(a, dt);
      if (a.id === "dome") this.domeTick(a, dt);
      if (a.id === "dash" && a.t >= a.next && this.trail) { a.next += tl.interval ?? 0.25; this.trailTick(); }
      if (a.id === "leech" && a.t >= a.next) { a.next += tl.interval ?? 0.25; this.drain(origin); }
      if (a.id === "decoy") this.decoyTick(a, dt);
      if (a.t >= this.dur(a.id)) {
        if (esPlus(a.id)) this.plus.acaba(a.id, origin);
        if (a.id === "orbital") this.orbitalBlast(a.at);
        if (a.id === "vortex") this.vortexCollapse(a.at);
        if (a.id === "zerog") this.slam();
        if (a.id === "dash") this.trail = null;
        if (a.id === "sentry") this.removeSentry(true);
        if (a.id === "decoy" && this.holo) {
          const p = this.holo.p.clone(), r = SUPERS.decoy.radius ?? 6;
          this.fx.explosion(p.clone().setY(p.y + 0.9), COLOR.decoy, r * 0.6, { rayos: true }); this.fx.onda(p.clone().setY(p.y + 0.02), COLOR.decoy, r, "energia");
          this.blast(p, (SUPERS.decoy.damage ?? 400) * this.power, r, "electrico", 1); this.holo.quita(); this.holo = null; this.hooks.sound("boom"); this.hooks.shake(0.3);
          this.punch(5, 1); this.slowmo(0.22); this.hooks.flash?.(0.4, COLOR.decoy);
        }
        this.active = null;
      }
    }
    this.plus.cola(dt); this.updateMissiles(dt); this.updateOrb(dt); this.updateShards(dt);
    for (const w of [...this.coreWaves_]) { // (oleadas de la Detonación de núcleo: cada una con su cuenta atrás)
      w.in -= dt;
      if (w.in <= 0) { this.coreWave(this.coreAt, w); this.coreWaves_.splice(this.coreWaves_.indexOf(w), 1); }
    }
    for (const v of [...this.vfx]) {
      v.t += dt; const k = v.t / v.dur;
      if (v.kind === "ring") v.mesh.scale.setScalar(v.r * Math.min(1, k * 1.6));
      else if (v.kind === "flash") v.mesh.scale.setScalar(v.r * (0.4 + 0.6 * Math.min(1, k * 2)));
      else if (v.kind === "spin") { v.mesh.rotation.y += dt * 5; v.mesh.scale.setScalar(v.r * (0.85 + 0.15 * Math.sin(v.t * 9))); }
      else if (v.kind === "beam") v.mesh.scale.x = v.mesh.scale.z = v.r * (1 - k * 0.7);
      const fade = v.kind === "mark" || v.kind === "spin" ? Math.min(1, (1 - k) * 5) : 1 - k;
      // Opacidad aditiva con tope y sin parpadeo aleatorio por fotograma
      const cap = settings.reduceFlash ? 0.35 : 0.5;
      (v.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(cap, (v.mesh.userData.op ?? 0.5) * fade);
      if (k >= 1) { this.scene.remove(v.mesh); (v.mesh.material as THREE.Material).dispose(); this.vfx.splice(this.vfx.indexOf(v), 1); }
    }
  }

  /** Lo que se ve cada fotograma mientras dura un efecto: aura del jugador, zona sin gravedad, rastro de fuego, cúpula, vórtice. */
  private aura(a: NonNullable<SuperFx["active"]>, dt: number, o: THREE.Vector3) {
    const f = this.fx, col = this.hue(a.id), p = this.pie(o), r = SUPERS[a.id].radius ?? 8;
    if (a.id === "overload") { f.carga(p, col, 0.45, dt, 1.5); const h = this.hooks.hand?.(); if (h && Math.random() < dt * 7) f.descarga(h, col, 0.16, 1); }
    else if (a.id === "deadeye" || a.id === "leech" || a.id === "aegis" || a.id === "storm") f.carga(p, col, 0.12, dt, 1.7);
    else if (a.id === "zerog") { // todo sube: polvo y esquirlas por el suelo, anillos que ascienden y chispazos en el borde
      const y = this.pie(a.at).y, b = a.at.clone().setY(y); f.carga(b, col, 0.9, dt, r / 1.9);
      if (Math.random() < dt * 2.2) { const q = b.clone().setY(y + 0.1); for (let i = 0; i < 4; i++) f.luego(i * 0.16, () => f.anillo(q.clone().setY(y + 0.1 + i * 1.1), col, r * (1 - i * 0.06), 0.7, 0.5)); }
      if (Math.random() < dt * 7) { const u = Math.random() * Math.PI * 2, e = b.clone().add(new THREE.Vector3(Math.cos(u) * r, 0.05, Math.sin(u) * r)); f.rayo(e, e.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 2.2 + Math.random() * 2.5, (Math.random() - 0.5) * 1.2)), col, { ancho: 0.04, vida: 0.2, ramas: 1, golpe: false }); }
      if (Math.random() < dt * 5) { const u = Math.random() * Math.PI * 2, w = Math.sqrt(Math.random()) * r * 0.9; f.escombro(b.clone().add(new THREE.Vector3(Math.cos(u) * w, 0.1, Math.sin(u) * w)), 0.4, 2, 0); }
    }
    else if (a.id === "timestop") { if (Math.random() < dt * 3) f.anillo(p.clone().setY(p.y + 0.05), col, 7, 1.4, 0.35); }
    else if (a.id === "orbital") { const k = Math.min(1, a.t / this.dur(a.id)); f.hazVivo(a.at, a.at.clone().setY(a.at.y + 60), col, 0.05 + 0.3 * k * k, 0.5 + 0.5 * k); f.converge(a.at.clone().setY(a.at.y + 1), col, r, k, dt); f.carga(a.at.clone(), col, k, dt, r / 2.4); }
    else if (a.id === "dash" && this.trail) { for (let i = 0; i < 3; i++) f.llamas(this.trail.from.clone().lerp(this.trail.to, Math.random()), col, 0.55, dt, 2.2); }
    else if (a.id === "dome") { if (Math.random() < dt * 7) { const u = Math.random() * Math.PI * 2, w = u + 0.3 + Math.random() * 0.5, h = Math.random() * 0.9, g = Math.min(1.35, h + (Math.random() - 0.3) * 0.5), at = (t: number, e: number) => new THREE.Vector3(a.at.x + Math.cos(t) * Math.cos(e) * r, a.at.y + Math.sin(e) * r, a.at.z + Math.sin(t) * Math.cos(e) * r); f.rayo(at(u, h), at(w, Math.max(0.02, g)), col, { ancho: 0.03, vida: 0.22, ramas: 2, quiebro: 0.16, golpe: false }); } }
    else if (a.id === "vortex") { const e = Math.min(1, a.t * 3); f.vortice(a.at, col, (SUPERS.vortex.pull ?? 16) * 0.6 * e, dt); f.vortice(a.at.clone().setY(this.pie(a.at).y + 0.12), col, 9 * e, dt); f.vortice(a.at, col, 3.8 * e, dt); if (Math.random() < dt * 16) f.descarga(a.at, col, 2, 1); }
  }

  private spawn(mesh: THREE.Mesh, at: THREE.Vector3, dur: number, r: number, kind: VfxKind) {
    mesh.position.copy(at); if (kind === "mark" || kind === "spin") mesh.scale.setScalar(r);
    this.scene.add(mesh); this.vfx.push({ mesh, t: 0, dur, r, kind }); return mesh;
  }
  private alive() { return this.hooks.dummies().filter((d) => d.alive); }
  /** Explosión en el suelo: daño con caída por distancia y empuje hacia fuera. */
  private blast(o: THREE.Vector3, dmg: number, r: number, element: Element, push = 1) {
    for (const d of this.alive()) {
      const c = d.center, dist = Math.max(0, Math.hypot(c.x - o.x, c.z - o.z) - 0.3 * (d.kind.scale ?? 1)), hit = segmentBlocked(o, c) ? 0 : falloff({ damage: dmg, radius: r }, dist);
      if (hit > 0) { this.hooks.onHit(d, c, hit, element); if (push) d.push(c.clone().sub(o).setY(0).normalize(), (2.2 * (1 - dist / r) + 0.6) * push); }
    }
  }
  private aimAt(max: number, o: THREE.Vector3) { return this.hooks.aim?.(max) ?? o.clone(); }

  private trigger(id: SuperId, o: THREE.Vector3) {
    this.hooks.sig?.(id);
    const tl = SUPERS[id], at = this.pie(o).add(new THREE.Vector3(0, 0.03, 0)), col = COLOR[id], F = this.fx, pie = this.pie(o), hue = this.hue(id), pecho = pie.clone().setY(pie.y + 1.1);
    // Onda de choque del desatarse: doble anillo desde los pies, común a todos (cada súper suma encima lo suyo)
    F.anillo(pie.clone().setY(pie.y + 0.05), hue, 5, 0.5); F.lineas(pecho, hue, 1.6, 14, 1); F.escombro(pie, 1.6, 8, pie.y);
    if (LASTING.has(id)) this.active = { id, t: 0, next: 0, at: at.clone() };
    if (esPlus(id)) { if (!this.plus.trigger(id, o)) { this.active = null; this.hooks.refund?.(1, id); } return; }
    switch (id) {
      case "shockwave": {
        const r = tl.radius ?? 14;
        F.onda(pie, hue, r, "polvo"); F.luego(0.1, () => F.onda(pie, hue, r * 0.55, "energia"));
        this.blast(o, (tl.damage ?? 400) * this.power, r, "explosive", 1);
        this.punch(7, 1.2); this.slowmo(0.22); this.hooks.flash?.(0.45, col);
        this.hooks.shake(0.5); this.hooks.sound("boom"); break;
      }
      case "overload":
        F.onda(pie, hue, 6, "energia"); F.pulso(pecho, hue, 3.4, 0.45);
        this.punch(3, 0.6); this.hooks.flash?.(0.25, col);
        this.hooks.shake(0.25); this.hooks.sound("boom"); break;
      case "storm": F.onda(pie, hue, 7, "energia"); for (let i = 0; i < 5; i++) F.luego(i * 0.05, () => { const a = (i / 5) * Math.PI * 2 + Math.random(), q = 3 + Math.random() * 3; F.rayo(new THREE.Vector3(pie.x + Math.cos(a) * q, pie.y + 16, pie.z + Math.sin(a) * q), new THREE.Vector3(pie.x + Math.cos(a) * q, pie.y, pie.z + Math.sin(a) * q), hue, { ancho: 0.1, vida: 0.26, ramas: 4, quiebro: 0.08 }); });
        this.punch(2.5, 0.5); this.hooks.flash?.(0.2, col); this.hooks.shake(0.2); break;
      case "inferno": {
        // Anillo de fuego que se abre desde el jugador: daño de fuego (las víctimas arden unos segundos)
        const r = tl.radius ?? 12;
        F.onda(pie, 0xff6a14, r, "fuego"); F.luego(0.16, () => F.onda(pie, 0xff6a14, r * 0.7, "fuego"));
        this.blast(o, (tl.damage ?? 350) * this.power, r, "fuego", 0.5);
        this.punch(5, 1); this.slowmo(0.2); this.hooks.flash?.(0.35, col);
        this.hooks.shake(0.35); this.hooks.sound("boom"); break;
      }
      case "stasis": {
        // Onda helada: congela a los enemigos cercanos y los deja vulnerables
        const r = tl.radius ?? 22, sec = this.dur(id);
        F.onda(pie, 0x7ad0ff, r, "energia"); F.cristales(pie, 0x9fe8ff, 5, 26, 1.6, 1); F.humo(pie.clone().setY(pie.y + 0.3), 2.2, 8, 0x9fdcff, 1.6, 0.5);
        for (const d of this.alive()) {
          if (d.center.distanceTo(o) > r) continue;
          d.freeze(sec, tl.vuln ?? 1.3);
          this.spawn(new THREE.Mesh(discGeo, add(col)), this.pie(d.group.position), sec, 0.9 * (d.kind.scale ?? 1), "mark");
          { const s = d.kind.scale ?? 1; F.cristales(this.pie(d.group.position), 0x9fe8ff, 0.62 * s, 13, sec, 1.15 * s); F.impacto(d.center, 0x7ad0ff, 0.9 * s, 0.14); F.humo(d.center, 0.6 * s, 2, 0x9fdcff, 1.2, 0.5); }
        }
        this.hooks.shake(0.2); this.hooks.sound("zap"); this.punch(4, -1); this.hooks.flash?.(0.3, col); break;
      }
      case "orbital": {
        // Marca en el suelo donde se mira; al acabar la cuenta atrás cae el rayo
        const p = this.aimAt(tl.range ?? 60, o); p.y += 0.05; this.active!.at = p;
        const r = tl.radius ?? 7;
        this.spawn(new THREE.Mesh(discGeo, add(col)), p, this.dur(id), r, "mark");
        this.spawn(new THREE.Mesh(ringGeo, add(0xff6040)), p.clone().setY(p.y + 0.02), this.dur(id), r, "mark");
        break;
      }
      case "seekers": {
        // Enjambre: los blancos se marcan (anillos de fijación) y los misiles salen en dos salvas espirales,
        // con estela y orientados a su dirección de vuelo; cada impacto deja anillo, columna y fogonazo
        const list = this.alive().filter((d) => d.center.distanceTo(o) < (tl.range ?? 60) && !segmentBlocked(o, d.center)).sort((x, y) => x.center.distanceTo(o) - y.center.distanceTo(o)).slice(0, 6);
        for (const d of list) { // (fijación: anillo giratorio sobre cada blanco y disco en sus pies)
          this.spawn(new THREE.Mesh(ringGeo, add(col)), d.center.clone().add(new THREE.Vector3(0, 0.9 * (d.kind.scale ?? 1), 0)), 0.9, 0.75 * (d.kind.scale ?? 1), "spin");
          this.spawn(new THREE.Mesh(discGeo, add(0xffffff)), this.pie(d.group.position), 0.9, 0.6 * (d.kind.scale ?? 1), "mark");
        }
        const salvos = seekerSalvos(tl); let i = 0;
        for (const salvo of salvos) for (let j = 0; j < salvo.count; j++, i++) {
          const m = new THREE.Mesh(missileGeo, add(col)); m.scale.set(1, 2.2, 1); m.add(new THREE.Mesh(missileGeo, add(0xffffff))); m.children[0].scale.set(0.5, 1.6, 0.5);
          { const f = this.hooks.view?.().dir.clone().setY(0) ?? new THREE.Vector3(0, 0, -1), l = i % 2 ? 1 : -1, w = 0.75 + Math.random() * 0.4; if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize(); // (salen de detrás de los hombros: delante de los ojos taparían la pantalla)
            m.position.copy(o).add(new THREE.Vector3(-f.z * l * w - f.x * 0.5, 1.45, f.x * l * w - f.z * 0.5)); m.visible = false; this.scene.add(m); }
          const a = (i / Math.max(1, salvos.reduce((x, s) => x + s.count, 0))) * Math.PI * 2;
          this.missiles.push({ mesh: m, v: new THREE.Vector3(Math.cos(a) * 4.5, 9 + Math.random() * 3, Math.sin(a) * 4.5), target: list.length ? list[i % list.length] : null, t: 0, delay: salvo.delay + j * 0.05 });
        }
        F.pulso(pecho, hue, 2.6, 0.35); this.punch(-5, 1.2); this.hooks.flash?.(0.3, col);
        this.hooks.shake(0.3); this.hooks.sound("cast"); break;
      }
      case "aegis":
        this.hooks.heal?.();
        F.onda(pie, 0x3affa8, 6, "energia"); F.pulso(pecho, 0x3affa8, 3, 0.5); for (let i = 0; i < 6; i++) F.luego(i * 0.035, () => { const a = (i / 6) * Math.PI * 2, q = new THREE.Vector3(pie.x + Math.cos(a) * 2.6, pie.y, pie.z + Math.sin(a) * 2.6); F.haz(q, q.clone().setY(q.y + 9), 0x3affa8, 0.22, 0.55, 0.8); }); // (empalizada de luz a tu alrededor)
        this.punch(3, 0.8); this.hooks.flash?.(0.3, col);
        this.hooks.shake(0.15); this.hooks.sound("zap"); break;
      case "deadeye":
        F.pulso(pecho, hue, 4, 0.4); F.converge(this.hooks.hand?.() ?? pecho, hue, 0.7, 1, 0.3);
        this.punch(-6, -1); this.hooks.flash?.(0.2, col);
        this.hooks.sound("zap"); break;
      case "sentry": {
        // Torreta centinela: se planta delante y dispara sola al enemigo más cercano (GLB si está; si no, cajas)
        const p = this.aimAt(6, o); const g = new THREE.Group(); g.position.copy(p);
        this.plantSentry(g, col);
        this.scene.add(g); this.sentry = g;
        this.sentryTarget = createTurretTarget("sentry", g.position, "comun", (_applied, hp) => {
          this.fx.impacto(g.position.clone().setY(g.position.y + 0.95), hp > 0 ? COLOR.sentry : 0xff7a3a, hp > 0 ? 0.28 : 0.7, 0.1);
          if (hp <= 0) { this.fx.humo(g.position.clone().setY(g.position.y + 0.5), 0.5, 5, 0x4a4e54, 0.9, 0.7); this.removeSentry(true); if (this.active?.id === "sentry") this.active = null; }
        });
        { const q = this.pie(p); F.haz(q, q.clone().setY(q.y + 14), hue, 0.5, 0.45); F.anillo(q.clone().setY(q.y + 0.05), hue, 3, 0.5); F.escombro(q, 1.4, 8, q.y); F.descarga(q.clone().setY(q.y + 0.6), hue, 0.9, 5); }
        this.hooks.sound("zap"); break;
      }
      case "zerog": {
        // Gravedad cero: tú flotas, eliges la zona donde miras y todos los enemigos de dentro suben indefensos;
        // al acabar se estrellan contra el suelo (daño según su vida máxima)
        const r = tl.radius ?? 8, sec = this.dur(id), p = this.aimAt(tl.range ?? 32, o); p.y += 0.05; this.active!.at = p;
        { const m = cupula(hue); m.userData.op = 0.42; this.spawn(m, p.clone(), sec, r, "mark"); }
        this.spawn(new THREE.Mesh(ringGeo, add(col)), p.clone().setY(p.y + 0.01), sec, r, "mark");
        F.onda(this.pie(p), hue, r, "energia"); F.escombro(this.pie(p), r * 0.5, 24, 0); for (let i = 0; i < 3; i++) F.luego(i * 0.12, () => F.anillo(p.clone().setY(0.3 + i * 1.4), hue, r * (1.1 - i * 0.2), 0.8));
        for (const d of this.alive()) if (Math.hypot(d.group.position.x - p.x, d.group.position.z - p.z) < r + 0.4 * (d.kind.scale ?? 1)) {
          d.lift(sec, (tl.lift ?? 4) * (d.kind.boss ? 0.5 : 1)); F.descarga(d.center, hue, 0.7 * (d.kind.scale ?? 1), 3); F.impacto(d.center, hue, 0.7);
        }
        this.hooks.shake(0.25); this.hooks.sound("zap"); break;
      }
      case "timestop": { // esfera que se expande desde ti y se recoge: el mundo se detiene
        // (la esfera de colores invertidos y el mundo en gris los pone post.ts; aquí, solo el empujón y un pulso en el suelo)
        F.anillo(pie.clone().setY(pie.y + 0.05), 0xffc860, 26, 0.8, 0.8); this.hooks.shake(0.35); this.punch(16, -3); this.hooks.flash?.(0.12, col); break;
      }
      case "leech": F.onda(pie, hue, 7, "energia"); this.hooks.sound("zap"); break;
      case "decoy": {
        const p = this.pie(this.aimAt(tl.range ?? 12, o)), H = this.hooks, h = new HoloTirador(this.scene, 0x2ad8f0, p, 1.8, H.arma && (() => H.arma!())), g = h.g;
        g.rotation.y = Math.atan2(o.x - p.x, o.z - p.z) + Math.PI; this.active!.next = 0.55; // (de espaldas a ti: les planta cara; el primer tiro, cuando ya lo has visto aparecer)
        const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x2ad8f0, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); ring.scale.setScalar(0.8); ring.position.y = 0.03; ring.userData.compartida = true; g.add(ring);
        this.holo = h; F.haz(p.clone(), p.clone().setY(p.y + 6), hue, 0.7, 0.4, 0.7); F.descarga(p.clone().setY(p.y + 1), hue, 0.9, 5);
        this.hooks.sound("zap"); break;
      }
      case "spirit": this.launchOrb(o); break;
      case "railgun": this.railShot(o); break;
      case "dash": this.doDash(at); break;
      case "dome": {
        const r = tl.radius ?? 8; this.active!.at = this.pie(o);
        const m = cupula(hue); m.userData.op = 0.5;
        this.spawn(m, this.active!.at.clone(), this.dur(id), r, "mark");
        this.spawn(new THREE.Mesh(ringGeo, add(col)), at, this.dur(id), r, "mark");
        F.pulso(pecho, hue, r, 0.5); F.onda(pie, hue, r, "energia");
        this.hooks.sound("zap"); break;
      }
      case "shards": this.fireShards(); break;
      case "torrent": this.torrentAcc = 0; this.punch(-4, 0.8); this.hooks.flash?.(0.2, COLOR.torrent); this.hooks.sound("zap"); break;
      case "core": { // el núcleo detona en oleadas de choque que se abren desde el cuerpo, una cada waveDelay
        this.coreAt = o.clone(); this.coreWaves_ = coreWaves(tl).map((w, i) => ({ in: w.t, dmg: w.dmg, r: w.r, first: i === 0 }));
        this.hooks.shake(0.8); this.hooks.sound("boom");
        this.punch(9, 1.6); this.slowmo(0.4, 0.22); this.hooks.flash?.(0.6, col); break;
      }
      case "vortex": {
        const p = this.aimAt(tl.range ?? 24, o); p.y += 1.2; this.active!.at = p;
        this.spawn(new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: 0x080210, transparent: true, opacity: 0.9 })), p, this.dur(id), 1.1, "spin");
        this.spawn(new THREE.Mesh(sphereGeo, add(col, THREE.BackSide)), p, this.dur(id), 1.25, "spin"); F.explosion(p, hue, 1.6, { rayos: true, humo: false });
        this.spawn(new THREE.Mesh(discGeo, add(col)), p.clone().setY(p.y - 1.15), this.dur(id), tl.pull ?? 16, "mark").userData.op = 0.1; // (el alcance, solo insinuado: lo que manda es el remolino)
        this.hooks.sound("zap"); break;
      }
    }
  }

  /** Oleada de choque de la Detonación de núcleo: muro de fuego que se abre, cúpula y corona de columnas de energía. */
  private coreWave(o: THREE.Vector3, w: { dmg: number; r: number; first: boolean }) {
    const p = this.pie(o), F = this.fx, c = this.hue("core");
    F.onda(p, c, w.r, "fuego"); F.pulso(p.clone().setY(p.y + 1), c, w.r, 0.6);
    // (corona de columnas de energía alrededor: si saliera una en el centro, te taparía la vista)
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.random() * 0.5, q = w.r * (0.5 + Math.random() * 0.25); F.luego(0.05 + i * 0.03, () => { const b = new THREE.Vector3(p.x + Math.cos(a) * q, p.y, p.z + Math.sin(a) * q); F.haz(b, b.clone().setY(b.y + 18), c, 0.8, 0.6); F.explosion(b.clone().setY(b.y + 0.4), c, w.first ? 2.2 : 1.6, { suelo: p.y }); }); }
    this.blast(o, w.dmg * this.power, w.r, "explosive", 1);
    this.hooks.shake(w.first ? 0.8 : 0.45); this.hooks.sound("boom");
    if (!w.first) this.punch(3, 0.8); // (las oleadas siguientes dan tirón de cámara, más suaves que la primera)
  }

  // ---------- Bomba espiritual ----------
  /** Mientras se invoca (10 s): la esfera crece sobre la cabeza y la energía del entorno llega hasta ella en hilos. */
  private chargeOrb(t: number, tl: (typeof SUPERS)["spirit"], o: THREE.Vector3) {
    if (!this.orb) {
      const core = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: 0xf2fcff, transparent: true, opacity: 0.95, toneMapped: false }));
      const halo = new THREE.Mesh(sphereGeo, add(COLOR.spirit, THREE.BackSide)), shell = new THREE.Mesh(sphereGeo, add(0x4aa8ff));
      for (const m of [core, halo, shell]) { m.visible = false; this.scene.add(m); } // (se dibuja con animefx; estas llevan la posición y el tamaño)
      this.orb = { core, halo, shell, v: null, to: null, t: 0 };
    }
    const k = Math.min(1, t / tl.hit), size = 0.15 + 3.2 * Math.pow(k, 0.8), ob = this.orb;
    // Delante y por encima del jugador (se ve crecer en la parte alta de la pantalla, sobre las manos alzadas)
    const v = this.hooks.view?.(), fwd = v ? v.dir.clone().setY(0).normalize() : new THREE.Vector3(0, 0, -1);
    const at = o.clone().addScaledVector(fwd, 5 + size * 0.8).setY(o.y + 3.2 + size * 0.75);
    ob.core.position.copy(at); ob.halo.position.copy(at); ob.shell.position.copy(at);
    ob.core.scale.setScalar(size * 0.72); ob.halo.scale.setScalar(size * (1.25 + 0.06 * Math.sin(t * 9))); ob.shell.scale.setScalar(size);
    (ob.shell.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.15 * Math.sin(t * 5);
    // Energía que llega de todo el entorno: líneas, píxeles y rayos, más cuanto más crece
    this.fx.esfera(at, COLOR.spirit, size * 0.8, this.dt, 1.5); this.fx.converge(at, COLOR.spirit, 12 + size * 2, k, this.dt); this.fx.carga(this.pie(o), COLOR.spirit, k, this.dt, 1.6);
    if (Math.random() < 0.05 + k * 0.1) this.hooks.shake(0.02 + k * 0.05);
  }
  /** Lanza la bomba hacia donde se mira: vuela despacio, dejando estela, y estalla al llegar. */
  private launchOrb(o: THREE.Vector3) {
    const tl = SUPERS.spirit; if (!this.orb) this.chargeOrb(tl.hit, tl, o);
    const ob = this.orb!, to = this.aimAt(tl.range ?? 60, o), from = ob.core.position.clone();
    to.y += 0.3; ob.to = to; ob.v = to.clone().sub(from).normalize().multiplyScalar(tl.rate ?? 16); ob.t = 0;
    this.hooks.shake(0.4); this.hooks.sound("boom");
  }
  private updateOrb(dt: number) {
    const ob = this.orb; if (!ob || !ob.v || !ob.to) return;
    ob.t += dt; const prev = ob.core.position.clone(), p = ob.core.position.addScaledVector(ob.v, dt), stop = segmentBlocked(prev, p);
    if (stop) p.copy(stop); // (la bomba no atraviesa muros: estalla al tocarlos)
    ob.halo.position.copy(p); ob.shell.position.copy(p);
    ob.halo.scale.setScalar(ob.shell.scale.x * (1.25 + 0.1 * Math.sin(ob.t * 20)));
    this.fx.bola(p, ob.v, COLOR.spirit, ob.shell.scale.x * 0.8, dt); if (Math.random() < dt * 30) this.fx.rayo(p.clone(), this.pie(p).add(new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6)), COLOR.spirit, { ancho: 0.09, vida: 0.16, ramas: 3 });
    const near = this.alive().some((d) => d.center.distanceTo(p) < ob.shell.scale.x * 0.8 && !segmentBlocked(p, d.center));
    if (p.y - this.pie(p).y <= ob.shell.scale.x * 0.6 || p.distanceTo(ob.to) < 1 || near || stop || ob.t > 6) {
      const tl = SUPERS.spirit, r = tl.radius ?? 22, sy = this.pie(p).y + 0.03, g = p.clone().setY(sy);
      // Origen del estallido 5 cm atrás por la dirección de llegada si nace sobre la cara del muro (el contacto cuenta
      // como bloqueo y dejaba sin splash al lado propio); si el retroceso no basta (rasante), se alarga hasta salir.
      if (stop) {
        const inDir = stop.clone().sub(prev); if (inDir.lengthSq() < 1e-10) inDir.copy(ob.v); // (prev ya pisaba la cara: dirección de vuelo)
        if (inDir.lengthSq() > 1e-12) {
          inDir.normalize(); g.addScaledVector(inDir, -0.05); g.y = sy;
          for (let k = 0.1; segmentBlocked(g, g) && k <= 1; k += 0.05) { g.copy(p).addScaledVector(inDir, -k); g.y = sy; }
        }
      }
      const F = this.fx, c = COLOR.spirit, q = this.pie(p);
      F.explosion(p.clone(), c, r * 0.42, { rayos: true, suelo: q.y }); F.haz(q, q.clone().setY(q.y + 50), c, r * 0.16, 1.5); F.onda(q, c, r, "polvo"); F.onda(q, c, r * 0.8, "energia");
      for (let i = 1; i < 4; i++) F.luego(i * 0.14, () => { F.pulso(p.clone(), c, r * (0.5 + i * 0.22), 0.8); F.explosion(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * r * 0.6, 0.5, (Math.random() - 0.5) * r * 0.6)), c, r * 0.18, { rayos: true, suelo: q.y }); for (let j = 0; j < 3; j++) { const a = Math.random() * Math.PI * 2, d = r * (0.3 + Math.random() * 0.5); F.rayo(q.clone().setY(q.y + 9 + Math.random() * 6), new THREE.Vector3(q.x + Math.cos(a) * d, q.y, q.z + Math.sin(a) * d), c, { ancho: 0.16, vida: 0.28, ramas: 5 }); } });
      this.blast(g, (tl.damage ?? 3000) * this.power, r, "explosive", 2.2);
      this.hooks.shake(0.8); this.hooks.sound("boom"); this.hooks.sound("boom");
      this.punch(10, 2); this.slowmo(0.5, 0.2); this.hooks.flash?.(0.85, COLOR.spirit);
      this.dropOrb();
    }
  }
  private dropOrb() { if (!this.orb) return; for (const m of [this.orb.core, this.orb.halo, this.orb.shell]) this.scene.remove(m); this.orb = null; }

  // ---------- Cañón de riel ----------
  /** Haz que atraviesa todo lo que hay en la línea de la vista (daño completo a cada uno). */
  private railShot(o: THREE.Vector3) {
    const tl = SUPERS.railgun, v = this.hooks.view?.() ?? { o: o.clone().setY(1.6), dir: new THREE.Vector3(0, 0, -1) };
    const range = tl.range ?? 90, w = tl.radius ?? 1.3, from = (this.hooks.hand?.() ?? v.o.clone().addScaledVector(v.dir, 0.6)), to = v.o.clone().addScaledVector(v.dir, range);
    // (sale de las manos, algo abajo a la derecha, hacia el centro: desde la cámara se ve como un haz y no como un punto)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    const F = this.fx, wall = segmentBlocked(v.o, to), end = wall ?? to, c0 = 0x4a90ff; F.haz(from, end, c0, 0.42, 0.75); F.haz(from, end, c0, 0.14, 1.1);
    for (let i = 0; i < 3; i++) F.luego(i * 0.07, () => F.rayo(from, end, c0, { ancho: 0.05, vida: 0.3, ramas: 6, quiebro: 0.035, golpe: false }));
    for (let i = 1; i < 10; i++) { const ring = this.spawn(new THREE.Mesh(ringGeo, add(COLOR.railgun)), from.clone().lerp(end, i / 10), 0.5, 0.7 + i * 0.09, "ring"); ring.quaternion.copy(q); }
    if (wall) F.explosion(wall, c0, 2, { rayos: true });
    const wallAt = wall ? wall.clone().sub(v.o).dot(v.dir) : Infinity; // (más allá del muro el haz no daña)
    for (const d of this.alive()) {
      const c = d.center, t = c.clone().sub(v.o).dot(v.dir); if (t < 0 || t > range || t > wallAt) continue;
      if (v.o.clone().addScaledVector(v.dir, t).distanceTo(c) < w + 0.3 * (d.kind.scale ?? 1)) { this.hooks.onHit(d, c, (tl.damage ?? 1500) * this.power, "electrico"); d.push(v.dir.clone().setY(0).normalize(), 2.5); F.explosion(c, c0, 1.1, { rayos: true, humo: false }); }
    }
    this.hooks.shake(0.5); this.hooks.sound("zap"); this.hooks.sound("boom");
    this.punch(8, 2); this.slowmo(0.3); this.hooks.flash?.(0.55, COLOR.railgun);
  }

  // ---------- Impulso de fase ----------
  private segDist(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) { const ab = b.clone().sub(a).setY(0), ap = p.clone().sub(a).setY(0), t = Math.max(0, Math.min(1, ap.dot(ab) / Math.max(1e-6, ab.lengthSq()))); return ap.sub(ab.multiplyScalar(t)).length(); }
  /** ¿Hay línea de visión desde el punto más cercano del tramo a→b hasta `p`? (el rastro quema solo lo que ve) */
  private segClear(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) { const ab = b.clone().sub(a).setY(0), ap = p.clone().sub(a).setY(0), t = Math.max(0, Math.min(1, ap.dot(ab) / Math.max(1e-6, ab.lengthSq()))); return !segmentBlocked(a.clone().addScaledVector(ab, t), p); }
  private doDash(at: THREE.Vector3) {
    const tl = SUPERS.dash, seg = this.hooks.dash?.(tl.range ?? 10); if (!seg) return;
    const { from, to } = seg; this.trail = { from: this.pie(from), to: this.pie(to) }; void at;
    const w = tl.radius ?? 1.6, n = 12, life = this.dur("dash");
    const F = this.fx;
    for (let i = 0; i <= n; i++) { const p = from.clone().lerp(to, i / n), q = this.pie(p); if (i % 2 === 0) { F.quemado(q, COLOR.dash, 0.7, life); F.estela(p.clone().setY(p.y + 0.9), COLOR.dash, 0.4, 0.05); } if (i % 3 === 0) F.descarga(p.clone().setY(p.y + 0.9), COLOR.dash, 0.8, 2); }
    F.pulso(from.clone().setY(from.y + 0.9), COLOR.dash, 2.4, 0.35); F.haz(from.clone().setY(from.y + 0.9), to.clone().setY(to.y + 0.9), COLOR.dash, 0.35, 0.4);
    for (const d of this.alive()) if (this.segDist(d.group.position, from, to) < w + 0.3 * (d.kind.scale ?? 1) && this.segClear(d.center, from, to)) { F.explosion(d.center, COLOR.dash, 1, { rayos: true, humo: false }); this.hooks.onHit(d, d.center, (tl.damage ?? 650) * this.power, "electrico"); d.push(to.clone().sub(from).setY(0).normalize(), 2); }
    this.punch(6, 2.5); this.hooks.flash?.(0.3, COLOR.dash);
    this.hooks.shake(0.25); this.hooks.sound("zap");
  }
  private trailTick() {
    const t = this.trail!, tl = SUPERS.dash;
    for (const d of this.alive()) if (this.segDist(d.group.position, t.from, t.to) < 0.9 + 0.3 * (d.kind.scale ?? 1) && this.segClear(d.center, t.from, t.to)) this.hooks.onHit(d, d.center, (tl.tick ?? 70) * this.power, "fuego");
  }

  // ---------- Cúpula de contención ----------
  /** ¿El jugador está dentro de la cúpula activa? (los golpes de fuera no le llegan) */
  shieldsPlayer(p: THREE.Vector3) { const a = this.active; return a?.id === "dome" && Math.hypot(p.x - a.at.x, p.z - a.at.z) < (SUPERS.dome.radius ?? 8); }
  private domeTick(a: NonNullable<SuperFx["active"]>, dt: number) {
    const r = SUPERS.dome.radius ?? 8, slow = SUPERS.dome.slow ?? 0.45;
    for (const d of this.alive()) { const dist = Math.hypot(d.group.position.x - a.at.x, d.group.position.z - a.at.z); if (Math.abs(dist - r) < 1.2) d.drag(d.group.position.clone().add(d.group.position.clone().sub(a.at).setY(0).normalize()), dt * (1 - slow) * 3); }
  }

  // ---------- Torrente de cristal ----------
  private torrentAcc = 0;
  /** Rayo amarillo que envuelve el chorro: un cono abierto que se ensancha desde la palma, con núcleo blanco y bola en la mano. */
  private beam: THREE.Group | null = null;
  private beamTick(t: number) {
    if (t < 0) { if (this.beam) { this.scene.remove(this.beam); this.beam.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.beam = null; } return; }
    const v = this.hooks.view?.(); if (!v) return; const tl = SUPERS.torrent, len = tl.range ?? 40, rad = (tl.radius ?? 1.6) * 1.9;
    if (!this.beam) {
      const g = new THREE.Group(), cone = (r0: number, r1: number) => new THREE.CylinderGeometry(r1, r0, len, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0, len / 2);
      const shell = new THREE.Mesh(cone(0.28, rad), add(0xffd23a, THREE.DoubleSide)); shell.name = "shell";
      const rim = new THREE.Mesh(cone(0.34, rad * 1.12), add(0xffb000, THREE.BackSide)); rim.name = "rim";
      const core = new THREE.Mesh(cone(0.1, rad * 0.35), add(0xfff6c0)); core.name = "core";
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), add(0xfff0a0)); ball.name = "ball";
      g.add(shell, rim, core, ball); g.renderOrder = 5; this.scene.add(g); this.beam = g;
    }
    const right = new THREE.Vector3().crossVectors(v.dir, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, v.dir);
    const from = v.o.clone().addScaledVector(v.dir, 0.72).addScaledVector(right, 0.13).addScaledVector(up, -0.1);
    this.beam.position.copy(from); this.beam.lookAt(from.clone().add(v.dir));
    const grow = Math.min(1, t / 0.18), fade = Math.min(1, ((tl.active ?? 3) - t) / 0.3), k = grow * fade, pulse = 0.85 + 0.15 * Math.sin(t * 40);
    this.beam.scale.set(k * pulse, k * pulse, grow);
    const op = (n: string, o: number) => (((this.beam!.getObjectByName(n) as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = o * k);
    op("shell", 0.03); op("rim", 0.05 * pulse); op("core", 0); op("ball", 0);
    // Haz de energía por dentro del cono, bola en la palma, arcos a lo largo y chispazo donde pega
    const F = this.fx, far = v.o.clone().addScaledVector(v.dir, len), wall = segmentBlocked(v.o, far), end = from.clone().lerp(wall ?? far, grow), c0 = 0xffb62a;
    F.hazVivo(from, end, c0, 0.34 * k, 0.8); F.hazVivo(from, end, 0x7ad8ff, 0.6 * k, 0.22); F.esfera(from, c0, 0.07 * k, this.dt, 2.5);
    if (Math.random() < 0.3) F.rayo(from, from.clone().lerp(end, 0.35 + Math.random() * 0.6), Math.random() < 0.5 ? c0 : 0x7ad8ff, { ancho: 0.03, vida: 0.12, ramas: 3, quiebro: 0.05, golpe: false });
    if (Math.random() < 0.4) { F.impacto(end, c0, 0.9, 0.1); F.lineas(end, c0, 0.8, 4); if (wall && Math.random() < 0.4) F.explosion(end, c0, 0.9, { humo: false }); }
  }
  private torrentShard(tl: (typeof SUPERS)["torrent"]) {
    const v = this.hooks.view?.(); if (!v) return; const range = tl.range ?? 40, rad = tl.radius ?? 1.6, sp = 46;
    const right = new THREE.Vector3().crossVectors(v.dir, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, v.dir);
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * rad; // punto al azar del disco de dispersión al final del alcance
    const from = v.o.clone().addScaledVector(v.dir, 0.75).addScaledVector(right, 0.13).addScaledVector(up, -0.1);
    const to = v.o.clone().addScaledVector(v.dir, range * 0.6).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
    const dir = to.sub(from).normalize();
    const m = new THREE.Mesh(shardGeo, add(Math.random() < 0.7 ? COLOR.torrent : 0xffffff)); m.scale.set(0.5, 0.5, 2.6 + Math.random());
    m.position.copy(from); m.lookAt(from.clone().add(dir));
    this.scene.add(m); this.shardsFly.push({ m, v: dir.multiplyScalar(sp), left: range / sp, hit: new Set(), dmg: tl.damage ?? 24, src: from.clone() });
  }

  // ---------- Abanico de cristal ----------
  private fireShards() {
    const tl = SUPERS.shards, v = this.hooks.view?.(); if (!v) return; const n = tl.count ?? 26;
    const right = new THREE.Vector3().crossVectors(v.dir, new THREE.Vector3(0, 1, 0)).normalize();
    { const F = this.fx, m = this.hooks.hand?.() ?? v.o.clone().addScaledVector(v.dir, 0.7); F.impacto(m, 0x7ad8ff, 0.5, 0.14); const p = this.pie(v.o); for (let i = -2; i <= 2; i++) F.luego(0.03 * Math.abs(i), () => { const d = v.dir.clone().setY(0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.2); for (let j = 1; j < 4; j++) F.cristales(p.clone().addScaledVector(d, 1.5 + j * 1.7), COLOR.shards, 0.5, 4, 1.2, 0.5 + j * 0.22); }); } // (los cristales brotan también del suelo, en abanico)
    for (let i = 0; i < n; i++) {
      const spread = ((i / (n - 1)) - 0.5) * 0.9, dir = v.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -spread).addScaledVector(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.12).normalize();
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), add(i % 3 ? COLOR.shards : 0xffffff)); m.scale.set(0.6, 0.6, 2.6);
      m.position.copy(v.o).addScaledVector(v.dir, 0.7).addScaledVector(right, spread * 0.4).add(new THREE.Vector3(0, -0.15, 0)); m.lookAt(m.position.clone().add(dir));
      this.scene.add(m); this.shardsFly.push({ m, v: dir.multiplyScalar(tl.rate ?? 50), left: (tl.range ?? 38) / (tl.rate ?? 50), hit: new Set(), dmg: tl.damage ?? 130, src: m.position.clone() });
    }
    this.punch(4, -1.5); this.hooks.flash?.(0.25, COLOR.shards);
    this.hooks.shake(0.2); this.hooks.sound("zap");
  }
  private updateShards(dt: number) {
    for (const s of [...this.shardsFly]) {
      s.left -= dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.z += dt * 12;
      for (const d of this.alive()) if (!s.hit.has(d) && d.center.distanceTo(s.m.position) < 0.7 * (d.kind.scale ?? 1) && !segmentBlocked(s.src, d.center)) {
        s.hit.add(d); this.hooks.onHit(d, s.m.position.clone(), s.dmg * this.power, null); this.fx.impacto(s.m.position, 0x7ad8ff, s.dmg < 60 ? 0.28 : 0.6, 0.11); if (s.dmg >= 60) { this.fx.cristales(this.pie(d.group.position), COLOR.shards, 0.5, 5, 0.9, 0.6); this.fx.lineas(s.m.position, 0x7ad8ff, 0.5, 5); }
      }
      if (s.left <= 0 || s.m.position.y < 0) { this.scene.remove(s.m); this.shardsFly.splice(this.shardsFly.indexOf(s), 1); }
    }
  }

  private plantSentry(g: THREE.Group, col: number) {
    const model = sentryModelNow();
    if (model) { g.add(model); this.armSentry(g, true); return; }
    g.add(buildSentryFallback(col));
    this.armSentry(g, false);
    // El GLB puede llegar un poco tarde: se cambia la primitiva sin mover la torreta ni reiniciar el despliegue.
    void loadSentryModel().then((m) => { if (!m || this.sentry !== g) return; g.clear(); g.add(m); this.armSentry(g, true); });
  }
  /** Guarda las anclas y el estado de animación de la torreta (head, tip, cañones, antena y patas). */
  private removeSentry(explode: boolean) {
    const g = this.sentry;
    if (g) { if (explode) this.fx.explosion(g.position.clone().setY(g.position.y + 0.8), COLOR.sentry, 1.3, { rayos: true }); this.scene.remove(g); }
    if (this.sentryTarget) this.sentryTarget.hp = 0; this.sentry = null; this.sentryTarget = null;
  }
  private armSentry(g: THREE.Group, glb: boolean) {
    const barrels = [g.getObjectByName("mov_cañon_l"), g.getObjectByName("mov_cañon_r")].filter((b): b is THREE.Object3D => !!b);
    const antenna = g.getObjectByName("mov_antena") ?? null, legs = g.getObjectByName("mov_patas") ?? null;
    const prev = g.userData.sentry as SentryState | undefined;
    g.userData.pitchAxis = glb ? "z" : "x";
    g.userData.sentry = { deploy: prev?.deploy ?? 0, groundY: g.position.y, barrels, barrelBase: barrels.map((b) => b.position.clone()), barrelNext: prev?.barrelNext ?? 0, antenna, legs, legsBase: legs?.position.y ?? 0 } satisfies SentryState;
  }
  /**
   * El señuelo se defiende: se gira hacia el enemigo más cercano que tenga a tiro y le suelta ráfagas cortas. Pega menos que
   * la torreta (lo suyo es atraer y estallar) y no se mueve: sigue siendo un blanco.
   */
  private decoyTick(a: NonNullable<SuperFx["active"]>, dt: number) {
    const h = this.holo; if (!h) return; const tl = SUPERS.decoy, hue = this.hue("decoy"), F = this.fx, max = tl.shotRange ?? 30, n = tl.burst ?? 4;
    if (Math.random() < dt * 4) F.descarga(h.p.clone().setY(h.p.y + 0.4 + Math.random() * 1.2), hue, 0.45, 1); // (la señal salta: el holograma llama la atención)
    if (!h.blanco?.alive || h.blanco.center.distanceTo(h.pecho) > max || segmentBlocked(h.pecho, h.blanco.center)) h.blanco = h.aTiro(this.alive(), max)[0] ?? null;
    const at = h.blanco ? h.blanco.center : h.pecho.add(new THREE.Vector3(Math.sin(h.g.rotation.y), 0, Math.cos(h.g.rotation.y)).multiplyScalar(10));
    const falta = h.encara(at, dt, dt * 7); if (!h.blanco || a.t < a.next || falta > 0.15) return;
    const fin = ++this.decoyShots % n === 0; a.next = a.t + (fin ? tl.pause ?? 0.75 : tl.interval ?? 0.11); h.kick = 1;
    const m = h.boca(), c = h.blanco.center.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.3)), v = c.clone().sub(m).normalize();
    F.haz(m, c, hue, 0.05, 0.11); F.impacto(m, hue, 0.34, 0.07); F.lineas(m.clone().addScaledVector(v, 0.25), hue, 0.35, 3); F.impacto(c, hue, 0.4, 0.1); if (fin) F.descarga(c, hue, 0.5, 2);
    this.hooks.onHit(h.blanco, h.blanco.center, (tl.shot ?? 34) * this.power, null); this.hooks.sound("shot");
  }
  private sentryTick(a: NonNullable<SuperFx["active"]>, dt: number) {
    const g = this.sentry; if (!g) return;
    const tl = SUPERS.sentry, head = g.getObjectByName("head"), tip = g.getObjectByName("tip");
    const st = g.userData.sentry as SentryState | undefined;
    if (!head || !tip || !st) return;
    // Despliegue (~0,4 s): la torreta se estira desde el suelo y las patas se asientan.
    if (st.deploy < 0.4) {
      st.deploy = Math.min(0.4, st.deploy + dt);
      const k = st.deploy / 0.4, e = 1 - Math.pow(1 - k, 3);
      g.scale.set(1, 0.78 + 0.22 * e, 1);
      g.position.y = st.groundY + 0.1 * (1 - e);
      if (st.legs) st.legs.position.y = st.legsBase + 0.08 * (1 - e);
    } else if (g.scale.y !== 1) { g.scale.set(1, 1, 1); g.position.y = st.groundY; if (st.legs) st.legs.position.y = st.legsBase; }
    // Antena: vaivén leve.
    if (st.antenna) st.antenna.rotation.z = 0.06 * Math.sin(a.t * 2.1) + 0.025 * Math.sin(a.t * 5.3);
    // Retroceso de los cañones: se alternan y vuelven solos a su sitio.
    for (let i = 0; i < st.barrels.length; i++) {
      const b = st.barrels[i], r = (b.userData.recoil as number) ?? 0;
      if (r <= 0) continue;
      const n = Math.max(0, r - dt * 9);
      b.userData.recoil = n; b.position.x = st.barrelBase[i].x - 0.055 * n;
    }
    const from = g.position.clone().setY(g.position.y + 0.95);
    const target = this.alive().filter((d) => d.center.distanceTo(from) < (tl.range ?? 35) && !segmentBlocked(from, d.center)).sort((x, y) => x.center.distanceToSquared(from) - y.center.distanceToSquared(from))[0];
    const pitchAxis = g.userData.pitchAxis === "z" ? "z" : "x";
    if (!target) {
      head.rotation.y += dt * 0.8;
      head.rotation[pitchAxis] += (0 - head.rotation[pitchAxis]) * Math.min(1, dt * 6);
      return;
    }
    const to = target.center.clone().sub(from), want = Math.atan2(-to.x, -to.z);
    let dy = want - head.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); head.rotation.y += dy * Math.min(1, dt * 10);
    // Inclinación suave hacia el objetivo (el eje depende de si el modelo está girado: GLB Z, cajas X).
    const pitch = THREE.MathUtils.clamp(Math.atan2(to.y, Math.max(0.001, Math.hypot(to.x, to.z))), -0.35, 0.45);
    head.rotation[pitchAxis] += (pitch - head.rotation[pitchAxis]) * Math.min(1, dt * 6);
    if (a.t >= a.next && st.deploy >= 0.4 && Math.abs(dy) < 0.25 && !segmentBlocked(from, target.center)) {
      a.next = a.t + (tl.interval ?? 0.14);
      if (st.barrels.length) st.barrels[st.barrelNext++ % st.barrels.length].userData.recoil = 1;
      const m0 = tip.getWorldPosition(new THREE.Vector3()), c = target.center, len = m0.distanceTo(c);
      const b = new THREE.Mesh(boltGeo, add(COLOR.sentry)); b.scale.set(0.025, len, 0.025); b.position.copy(m0).lerp(c, 0.5); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(m0).normalize());
      this.scene.add(b); this.vfx.push({ mesh: b, t: 0, dur: 0.06, r: 1, kind: "bolt" });
      this.fx.impacto(m0, COLOR.sentry, 0.26, 0.07); this.fx.impacto(c, COLOR.sentry, 0.26, 0.1);
      this.hooks.onHit(target, target.center, (tl.damage ?? 40) * this.power, null); this.hooks.sound("shot");
    }
  }
  /** Sanguijuela: cables de energía a los enemigos más cercanos; les quitan vida y te curan. */
  private drain(o: THREE.Vector3) {
    const tl = SUPERS.leech, from = this.hooks.hand?.() ?? o.clone().setY(1.3);
    const list = this.alive().filter((d) => d.center.distanceTo(from) < (tl.range ?? 16) && !segmentBlocked(from, d.center)).sort((x, y) => x.center.distanceToSquared(from) - y.center.distanceToSquared(from)).slice(0, tl.count ?? 5);
    let got = 0;
    for (const d of list) { const dmg = (tl.tick ?? 30) * this.power; this.fx.rayo(from, d.center, 0xff2a5a, { ancho: 0.045, vida: 0.26, ramas: 2, quiebro: 0.09 }); this.fx.haz(d.center, from, 0xff2a5a, 0.05, 0.26, 0.6); this.hooks.onHit(d, d.center, dmg, null); got += dmg; }
    if (got) this.fx.converge(from, 0xff2a5a, 0.6, 1, 0.12);
    if (got) this.hooks.heal?.(got * (tl.heal ?? 0.3));
  }
  /** Fin de la gravedad cero: todos los que flotaban caen y se estrellan (daño según su vida máxima). */
  private slam() {
    const tl = SUPERS.zerog, at = this.active?.at;
    for (const d of this.alive()) { // (altura sobre el suelo que pisa: en un piso alto, de pie y sin levantar, también daba más de 0,5)
      const p = d.group.position.clone(); p.y = this.pie(p).y + 0.05; if (d.group.position.y < p.y + 0.45) continue;
      d.liftT = 0; const max = d.layers.reduce((a, l) => a + l.max, 0);
      { const F = this.fx, y = this.pie(p).y; F.anillo(p.clone().setY(y + 0.05), COLOR.zerog, 2.8, 0.5); F.quemado(p.clone().setY(y), COLOR.zerog, 1.1); F.escombro(p.clone().setY(y + 0.1), 2, 7, y); F.humo(p.clone().setY(y + 0.3), 0.9, 4, 0x908880, 1.2, 0.26); F.impacto(p.clone().setY(y + 0.4), COLOR.zerog, 1.2); }
      this.hooks.onHit(d, d.center, Math.max((tl.damage ?? 350) * this.power, max * (d.kind.boss ? tl.bossFrac ?? 0.12 : tl.frac ?? 0.5)), "explosive");
    }
    if (at) { const p = this.pie(at); this.fx.onda(p, COLOR.zerog, (tl.radius ?? 8) * 1.2, "polvo"); for (let i = 0; i < 4; i++) { const a = Math.random() * Math.PI * 2, q = (tl.radius ?? 8) * Math.random() * 0.7, b = new THREE.Vector3(p.x + Math.cos(a) * q, p.y, p.z + Math.sin(a) * q); this.fx.rayo(b.clone().setY(b.y + 9), b, COLOR.zerog, { ancho: 0.1, vida: 0.28, ramas: 4 }); } }
    this.punch(6, 1.2); this.slowmo(0.22); this.hooks.flash?.(0.4, COLOR.zerog);
    this.hooks.shake(0.45); this.hooks.sound("boom");
  }
  private vortexTick(a: NonNullable<SuperFx["active"]>, dt: number) {
    const tl = SUPERS.vortex, pull = tl.pull ?? 16;
    for (const d of this.alive()) {
      const dist = Math.hypot(d.group.position.x - a.at.x, d.group.position.z - a.at.z);
      if (dist < pull) d.drag(a.at, dt * (2 + 8 * (1 - dist / pull)) * (d.kind.boss ? 0.3 : 1));
    }
    if (a.t >= a.next) {
      a.next += tl.interval ?? 0.25;
      for (const d of this.alive()) if (d.center.distanceTo(a.at) < 5) this.hooks.onHit(d, d.center, (tl.tick ?? 40) * this.power, null);
    }
  }
  private vortexCollapse(p: THREE.Vector3) {
    const tl = SUPERS.vortex, r = tl.radius ?? 8;
    { const F = this.fx, q = this.pie(p); F.explosion(p.clone(), 0x8a4aff, r * 0.62, { rayos: true, suelo: q.y }); F.onda(q, 0x8a4aff, r, "energia"); F.haz(q, q.clone().setY(q.y + 20), 0x8a4aff, 0.8, 0.6); }
    this.blast(p, (tl.damage ?? 700) * this.power, r, "explosive", 1.2);
    this.punch(7, 1.5); this.slowmo(0.24); this.hooks.flash?.(0.5, COLOR.vortex);
    this.hooks.shake(0.4); this.hooks.sound("boom");
  }
  private orbitalBlast(p: THREE.Vector3) {
    const tl = SUPERS.orbital, r = tl.radius ?? 7;
    const F = this.fx, q = this.pie(p), c = 0xffb040;
    F.haz(q, q.clone().setY(q.y + 60), c, r * 0.4, 1.3); F.explosion(q.clone().setY(q.y + 0.5), c, r * 0.8, { rayos: true, suelo: q.y }); F.onda(q, c, r * 1.4, "fuego");
    for (let i = 0; i < 5; i++) F.luego(0.05 + i * 0.09, () => { const a = Math.random() * Math.PI * 2, d = r * (0.4 + Math.random() * 0.6); F.rayo(q.clone().setY(q.y + 12), new THREE.Vector3(q.x + Math.cos(a) * d, q.y, q.z + Math.sin(a) * d), c, { ancho: 0.11, vida: 0.24, ramas: 4 }); });
    this.blast(p, (tl.damage ?? 1100) * this.power, r, "explosive", 1.5);
    this.punch(8, 1.5); this.slowmo(0.28); this.hooks.flash?.(0.65, COLOR.orbital);
    this.hooks.shake(0.7); this.hooks.sound("boom");
  }
  private updateMissiles(dt: number) {
    const tl = SUPERS.seekers;
    for (const m of [...this.missiles]) {
      if (m.delay > 0) { m.delay -= dt; continue; }
      m.t += dt; m.mesh.visible = true;
      if (!m.target?.alive || segmentBlocked(m.mesh.position, m.target.center)) m.target = this.alive().filter((d) => !segmentBlocked(m.mesh.position, d.center)).sort((x, y) => x.center.distanceToSquared(m.mesh.position) - y.center.distanceToSquared(m.mesh.position))[0] ?? null;
      if (m.t > 0.35 && m.target) { const want = m.target.center.clone().sub(m.mesh.position).normalize().multiplyScalar(26); m.v.lerp(want, Math.min(1, dt * 5)); }
      else m.v.y -= 6 * dt;
      const prev = m.mesh.position.clone(); m.mesh.position.addScaledVector(m.v, dt);
      const stop = segmentBlocked(prev, m.mesh.position); if (stop) m.mesh.position.copy(stop); // (el misil estalla en el muro, no lo cruza)
      m.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), m.v.clone().normalize()); // (la ojiva mira a donde va)
      this.fx.estela(m.mesh.position, COLOR.seekers, 0.13, dt);
      const hit = m.target && !segmentBlocked(m.mesh.position, m.target.center) && m.target.center.distanceTo(m.mesh.position) < 0.7 * (m.target.kind.scale ?? 1);
      if (hit || stop || m.mesh.position.y < 0.05 || m.t > 4) {
        const p = m.mesh.position.clone(), r = tl.radius ?? 3;
        this.fx.explosion(p, 0xff4ab8, r * 0.72, { rayos: true });
        // Si estalla sobre la cara del muro, el origen del blast retrocede 5 cm hacia `prev` (lado de llegada) para
        // que el splash alcance al enemigo pegado a ese lado; si el retroceso no sale de la caja (rasante), se alarga.
        let from = p;
        if (stop) {
          const inDir = stop.clone().sub(prev); if (inDir.lengthSq() < 1e-10) inDir.copy(m.v); // (prev ya pisaba la cara: dirección de vuelo)
          if (inDir.lengthSq() > 1e-12) {
            inDir.normalize(); from = stop.clone().addScaledVector(inDir, -0.05);
            for (let k = 0.1; segmentBlocked(from, from) && k <= 1; k += 0.05) from.copy(stop).addScaledVector(inDir, -k);
          }
        }
        this.blast(from, (tl.damage ?? 240) * this.power, r, "explosive", 0.4);
        this.scene.remove(m.mesh); this.missiles.splice(this.missiles.indexOf(m), 1);
        this.hooks.shake(0.12); this.hooks.sound("boom"); this.punch(1.2, 0.3);
        if (!this.missiles.length) this.hooks.flash?.(0.35, COLOR.seekers); // (al estallar el último: destello de cierre)
      }
    }
  }

  /** Rayo del cielo sobre un enemigo al azar (de los cercanos); daño eléctrico. */
  private strike(o: THREE.Vector3, dmg: number, range: number) {
    const list = this.alive().filter((d) => d.center.distanceTo(o) < range && !segmentBlocked(o, d.center));
    if (!list.length) return;
    const d = list[Math.floor(Math.random() * list.length)], p = d.group.position.clone(), top = p.clone().setY(34);
    { const F = this.fx, q = this.pie(p), c = 0x5ab8ff; F.rayo(top.add(new THREE.Vector3((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8)), q, c, { ancho: 0.2, vida: 0.34, ramas: 7, quiebro: 0.07 }); F.luego(0.07, () => F.rayo(q.clone().setY(q.y + 20), q, c, { ancho: 0.09, vida: 0.2, ramas: 3, quiebro: 0.08, golpe: false })); F.explosion(q.clone().setY(q.y + 0.5), c, 1.5, { rayos: true, suelo: q.y }); F.descarga(d.center, c, 0.8, 4); }
    this.hooks.onHit(d, d.center, dmg, "electrico"); this.hooks.sound("zap");
    for (const e of this.alive()) if (e !== d && e.center.distanceTo(d.center) < 3.5 && !segmentBlocked(d.center, e.center)) { this.fx.rayo(d.center, e.center, 0x5ab8ff, { ancho: 0.06, vida: 0.26 }); this.hooks.onHit(e, e.center, dmg * 0.5, "electrico"); } // salta a los vecinos
  }
}
