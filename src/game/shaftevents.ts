// SHAFT// 81d: mecánicas propias de los eventos de planta (1.ª tanda: 1, 2, 6, 8, 9, 13, 15 y 17; 2.ª: 3, 4, 5, 7, 10, 11 y 16; 14, Tu propio hall).
// La planta ya está montada (sala de nodo de la incursión) cuando llega la cabina; aquí se añade lo que hace distinto
// a cada evento: enemigos que entran por la cabina, el armero, la cápsula, el gas, el eco, las dos puertas y el contrato.
// Todo lo que toca el resto del juego (enemigos, armas del suelo, vida, créditos, avisos) pasa por los ganchos de main.ts.
import { settings } from "./settings";
import type { DamageElement } from "./armor";
import * as THREE from "three";
import { canExit, type ShaftEventDef, type ShaftEventId } from "./shaft";
import { pickSpawnPoint } from "./spawnpoint";
import type { RaidBox } from "./raidgen";

/** Parámetros de los eventos (a mano, para ajustar sin buscar por el código). */
export const SHAFT_EV = {
  breachDelay: 1.2, // s hasta que caen por la trampilla y entran por las puertas
  breachOutside: 2, // enemigos que entran por las puertas
  gasDps: 14, gasLeakDps: 4, gasReach: 0.85, // el gas llega a la cabina al 85 % del tiempo del evento
  echoWhisperEvery: 6,
  safeFrac: 0.5, riskyExtra: 2, riskyLoot: 3, riskyCredits: 60, riskyCreditsPerFloor: 8,
  contractKills: 15, contractTime: 30, contractBatch: 5, contractCredits: 80, contractCreditsPerFloor: 10, contractLoot: 2,
  longHallSnipers: 3,
  sentryPhases: [2, 3, 4], sentryPhaseTime: 15, hackTime: 1.5, hackRange: 2.4,
  fireStrips: 5, firePeriod: 5, fireOffset: 0.9, fireWarn: 1.2, fireBurn: 2.2, fireDps: 22,
  lasers: 4, laserDmg: 22, laserCd: 0.7, laserLow: 0.35, laserHigh: 1.3,
  blackoutExposure: 0.06,
  mirrorGlitches: 3, mirrorProps: 10, mirrorGhosts: 3, mirrorReach: 2.6,
  proxyCost: 40, proxyCostPerFloor: 6, proxyDmg: 0.2, proxyRegen: 2.5, proxySpeed: 0.15,
} as const;

/** Ventaja comprada al proxy (hasta la siguiente planta de salida). */
export type ProxyBuff = "dmg" | "regen" | "speed";

/** Eventos que se montan sin los enemigos del sorteo (los ponen ellos). */
export const SHAFT_EMPTY: ShaftEventId[] = ["lostArmory", "supplyPod", "simEcho", "twoDoors", "flashContract", "sentryWake", "laserGrid", "proxyDeal", "mirrorHall"];
/** Eventos de peligro: la mitad de enemigos (el peligro es otro). */
export const SHAFT_HALF: ShaftEventId[] = ["gasLeak", "longHall"];
/** Salas sin coberturas (sin combate o con láseres que barren el suelo). */
export const SHAFT_CLEAR: ShaftEventId[] = ["lostArmory", "supplyPod", "simEcho", "laserGrid", "proxyDeal", "mirrorHall"];
/** Mezcla de enemigos propia del evento (en vez del sorteo de la planta) y cuántos por cada uno de la oleada. */
export const SHAFT_MIX: Partial<Record<ShaftEventId, { keys: string[]; k: number }>> = {
  swarm: { keys: ["drone", "roller", "swarmling", "swarmling", "bomber", "roller"], k: 1.6 },
  longHall: { keys: ["cybergrenadier", "cyberpistol", "cybershotgun"], k: 1 },
};

export interface ShaftEvHooks {
  /** Sala del evento en el mundo: centro y medidas (x = w, z = d). */
  room(): { center: THREE.Vector3; w: number; d: number } | null;
  /** Coberturas de la sala en coords. del mundo (el mismo espacio que `room().center`); sin gancho, sala despejada. */
  covers?(): RaidBox[];
  /** Punto del mundo desde coordenadas locales de la cabina. */
  cabin(x: number, y: number, z: number): THREE.Vector3;
  /** Claves de enemigo para esta planta (`elite`: los más duros del sorteo). */
  pool(n: number, elite: boolean): string[];
  /** Hace aparecer un enemigo y devuelve un asa para saber si sigue vivo. */
  spawn(kind: string, at: THREE.Vector3): unknown;
  alive(h: unknown): boolean;
  living(): number;
  /** Arma en el suelo (sin caducidad). Devuelve un asa para saber si se ha cogido y para quitarla. */
  weapon(at: THREE.Vector3, minRarity: "rara" | "epica"): unknown;
  taken(h: unknown): boolean;
  discard(h: unknown): void;
  /** Cápsula: vida, munición y granadas. */
  supply(): void;
  /** Daño al jugador; `element` (opcional) si el peligro tiene elemento conocido (el fuego de las franjas). */
  hurt(dmg: number, element?: DamageElement): void;
  /** Créditos extra de la partida (se pierden si mueres, como los de cada planta). */
  bonus(credits: number): void;
  loot(at: THREE.Vector3, n: number): void;
  /** Fallo visual (0 = nada … 1 = fuerte). */
  glitch(k: number): void;
  hatch(open: boolean): void;
  say(key: string, p?: Record<string, string | number>): void;
  /** Gasta créditos de la partida; false si no llegan. */
  spend(c: number): boolean;
  /** Apagón (0 = luz normal … 1 = oscuro). */
  dark(k: number): void;
  /** Cabezas de los enemigos vivos cercanos (visores en el apagón). */
  heads(): THREE.Vector3[];
  /** Altura de los pies y si va agachado o deslizándose (láseres). */
  stance(): { feetY: number; crouched: boolean };
  /** Destruye un enemigo (torreta hackeada). */
  destroy(h: unknown): void;
  /** Ventaja del proxy activa (null = ninguna). */
  buff(b: ProxyBuff | null): void;
  /** Tu propio hall: copias de los muebles del hall (comparten geometría: no se liberan). */
  hallProps(n: number): THREE.Object3D[];
  /** Tu propio hall: mete el modelo de tu arma `i` (equipadas y mochila) en `into`; false si no hay tantas. */
  ghostWeapon(i: number, into: THREE.Object3D): boolean;
}

type Panel = { m: THREE.Mesh; id: "safe" | "risky" | "contract" | ProxyBuff };

export class ShaftEvents {
  ev: ShaftEventDef | null = null;
  private floor = 0; private t = 0;
  private group = new THREE.Group();
  private handles: unknown[] = []; private picked = false;
  private gas: { box: THREE.Mesh; front: THREE.Mesh; door: THREE.Vector3; dir: THREE.Vector3; perp: THREE.Vector3; L: number; W: number; hurtT: number } | null = null;
  private panels: Panel[] = [];
  private choice: Panel["id"] | null = null;
  private toSpawn: string[] = []; private spawnT = 0; private breachDone = false;
  /** Última posición conocida del jugador (la pasa update(); en begin() se usa la puerta de la cabina). */
  private nearPlayer: THREE.Vector3 | null = null;
  private contract: { kills: number; t: number; over: boolean; won: boolean; mobs: unknown[] } | null = null;
  private echo = { whisper: 0, n: 0, glitch: 0 };
  private rewarded = false;
  private sentry: { phase: number; t: number; mobs: unknown[]; hack: { h: unknown; t: number } | null; over: boolean } | null = null;
  private strips: { m: THREE.Mesh; s0: number; s1: number; on: boolean }[] = []; private stripGeo: { door: THREE.Vector3; dir: THREE.Vector3; perp: THREE.Vector3; W: number } | null = null;
  private lasers: { m: THREE.Mesh; base: number; amp: number; w: number; ph: number; y: number; s: number }[] = []; private laserCd = 0;
  private visors: THREE.Sprite[] = []; private darkK = 0;
  private mirror: { props: { o: THREE.Object3D; y: number; float: boolean; ph: number }[]; ghosts: THREE.Object3D[]; at: THREE.Vector3; given: boolean } | null = null;
  /** Ventaja del proxy: dura entre plantas hasta la siguiente de salida. */ proxy: ProxyBuff | null = null;
  /** Texto del aviso de interacción (clave i18n) cuando estás junto a un panel. */ prompt: string | null = null;
  promptP: Record<string, string | number> | undefined;
  constructor(scene: THREE.Scene, private hooks: ShaftEvHooks) { scene.add(this.group); }

  /** Llega la cabina a la planta: monta lo propio del evento. */
  begin(ev: ShaftEventDef, floor: number) {
    this.end();
    this.ev = ev; this.floor = floor; this.t = 0;
    if (this.proxy && canExit(floor)) { this.proxy = null; this.hooks.buff(null); this.hooks.say("sh.proxyOff"); }
    const room = this.hooks.room(); if (!room) return;
    const c = room.center, H = this.hooks;
    const door = H.cabin(2.1, 0, 0); door.y = 0;
    const dir = c.clone().sub(door).setY(0).normalize(), perp = new THREE.Vector3(-dir.z, 0, dir.x);
    if (ev.id === "lostArmory") {
      // Armero: tres armas en fila al fondo de la sala; coges una y las otras se desvanecen
      const at = c.clone().addScaledVector(dir, 2);
      for (let i = -1; i <= 1; i++) this.handles.push(H.weapon(at.clone().addScaledVector(perp, i * 1.6).setY(0.6), floor >= 8 && i === 0 ? "epica" : "rara"));
      H.say("sh.armory");
    } else if (ev.id === "supplyPod") {
      const pod = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 1.5, 12), new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.6, roughness: 0.45 }));
      shell.position.y = 0.75;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.6, 0.18, 12), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
      band.position.y = 1.05; band.name = "band";
      pod.add(shell, band); pod.position.copy(c).setY(0); this.group.add(pod);
      this.handles.push(pod);
    } else if (ev.id === "gasLeak") {
      const ext = Math.abs(dir.x) * room.w / 2 + Math.abs(dir.z) * room.d / 2, W = Math.abs(perp.x) * room.w + Math.abs(perp.z) * room.d + 1;
      const L = c.distanceTo(door) + ext;
      const mat = new THREE.MeshBasicMaterial({ color: 0x8cff5a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
      const box = new THREE.Mesh(new THREE.BoxGeometry(1, 3.4, W), mat);
      const front = new THREE.Mesh(new THREE.PlaneGeometry(W, 3.4), new THREE.MeshBasicMaterial({ color: 0xb6ff7a, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
      const yaw = Math.atan2(-dir.z, dir.x); box.rotation.y = yaw; front.rotation.y = yaw + Math.PI / 2;
      box.renderOrder = front.renderOrder = 5;
      this.group.add(box, front);
      this.gas = { box, front, door, dir, perp, L, W, hurtT: 0 };
      this.placeGas(L);
      H.say("sh.gas");
    } else if (ev.id === "simEcho") {
      // Un objeto raro escondido en una esquina; la sala está vacía y la simulación falla
      const sx = Math.random() < 0.5 ? 1 : -1;
      const at = c.clone().addScaledVector(dir, Math.max(1, (Math.abs(dir.x) * room.w + Math.abs(dir.z) * room.d) / 2 - 1.6)).addScaledVector(perp, sx * ((Math.abs(perp.x) * room.w + Math.abs(perp.z) * room.d) / 2 - 1.6)).setY(0.6);
      this.handles.push(H.weapon(at, "rara"));
    } else if (ev.id === "twoDoors") {
      this.panel("safe", 0x5ce08a, -1.25); this.panel("risky", 0xff4a3a, 1.25);
      H.say("sh.twoDoors");
    } else if (ev.id === "flashContract") {
      this.panel("contract", 0xffb347, 0);
      H.say("sh.contractOffer", { n: SHAFT_EV.contractKills, s: SHAFT_EV.contractTime });
    } else if (ev.id === "cabinBreach") {
      this.breachDone = false; H.hatch(true);
    } else if (ev.id === "longHall") {
      // Tiradores al fondo, repartidos a lo ancho; el resto (la mitad de la oleada) va por la sala como siempre
      const ext = this.extent(room, dir), wide = this.extent(room, perp);
      for (let i = 0; i < SHAFT_EV.longHallSnipers; i++) H.spawn("sniper", c.clone().addScaledVector(dir, ext - 1.5).addScaledVector(perp, (i - (SHAFT_EV.longHallSnipers - 1) / 2) * Math.min(4, wide / 2)));
      H.say("sh.longHall");
    } else if (ev.id === "sentryWake") {
      this.sentry = { phase: -1, t: 0, mobs: [], hack: null, over: false };
      this.nextSentryPhase(door);
    } else if (ev.id === "burningCache") {
      // El suelo en franjas de lado a lado; se encienden en ola (aviso naranja y luego fuego)
      const ext = this.extent(room, dir), W = this.extent(room, perp) * 2, n = SHAFT_EV.fireStrips;
      const sNear = c.distanceTo(door) - ext, len = (ext * 2) / n;
      this.stripGeo = { door, dir, perp, W };
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.94, W - 0.4), new THREE.MeshBasicMaterial({ color: 0xff6a1e, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
        const s0 = sNear + i * len; m.rotation.set(-Math.PI / 2, 0, Math.atan2(-dir.z, dir.x));
        m.position.copy(door.clone().addScaledVector(dir, s0 + len / 2)).setY(0.04); m.renderOrder = 4;
        this.group.add(m); this.strips.push({ m, s0, s1: s0 + len, on: false });
      }
      H.say("sh.fire");
    } else if (ev.id === "laserGrid") {
      const ext = this.extent(room, dir), W = this.extent(room, perp) * 2, sNear = c.distanceTo(door) - ext;
      this.stripGeo = { door, dir, perp, W };
      this.handles.push(H.weapon(c.clone().addScaledVector(dir, ext - 1.6).setY(0.6), floor >= 8 ? "epica" : "rara"));
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false });
      for (let i = 0; i < SHAFT_EV.lasers; i++) {
        const y = i % 2 ? SHAFT_EV.laserHigh : SHAFT_EV.laserLow;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, W - 0.3), mat.clone());
        m.rotation.y = Math.atan2(-dir.z, dir.x);
        const base = sNear + ((i + 1) / (SHAFT_EV.lasers + 1)) * ext * 2;
        this.group.add(m); this.lasers.push({ m, base, amp: Math.min(3, ext / SHAFT_EV.lasers), w: 0.7 + i * 0.23, ph: i * 1.7, y, s: base });
      }
      H.say("sh.lasers");
    } else if (ev.id === "mirrorHall") {
      // Una copia rota del hall: sus muebles en corro, torcidos, hundidos o flotando; en el centro, tus armas deformadas
      const R = Math.max(4, Math.min(room.w, room.d) / 2 - 2.5), props = H.hallProps(SHAFT_EV.mirrorProps), list: { o: THREE.Object3D; y: number; float: boolean; ph: number }[] = [];
      props.forEach((o, i) => {
        const a = (i / Math.max(1, props.length)) * Math.PI * 2 + 0.3, holder = new THREE.Group();
        holder.userData.keep = true; holder.add(o);
        holder.position.set(c.x + Math.cos(a) * R, 0, c.z + Math.sin(a) * R);
        holder.lookAt(c.x, 0, c.z);
        const r = Math.random(), float = r < 0.3, y = float ? 0.4 + Math.random() * 0.8 : r < 0.55 ? -0.25 - Math.random() * 0.3 : 0;
        holder.rotation.z = (Math.random() - 0.5) * 0.5; holder.rotation.x = (Math.random() - 0.5) * 0.3;
        if (Math.random() < 0.35) holder.scale.set(1, 0.7 + Math.random() * 0.7, 1);
        holder.position.y = y; this.group.add(holder); list.push({ o: holder, y, float, ph: Math.random() * 6 });
      });
      const ghosts: THREE.Object3D[] = [];
      for (let i = 0; i < SHAFT_EV.mirrorGhosts; i++) {
        const gh = new THREE.Group(); gh.userData.keep = true;
        if (!H.ghostWeapon(i, gh)) break;
        gh.position.copy(c).addScaledVector(perp, (i - 1) * 1.1).setY(1.3);
        gh.scale.set(1 + Math.random() * 0.8, 0.5 + Math.random() * 1.6, 0.6 + Math.random() * 0.8); // (deformadas)
        this.group.add(gh); ghosts.push(gh);
      }
      this.mirror = { props: list, ghosts, at: c.clone(), given: false };
      for (let i = 0; i < SHAFT_EV.mirrorGlitches; i++) H.spawn("glitch", this.roomPoint(door));
      H.say("sh.mirror");
    } else if (ev.id === "blackout") {
      H.say("sh.blackout");
    } else if (ev.id === "proxyDeal") {
      const cost = this.proxyCost();
      this.panel("dmg", 0xff4a3a, -1.4); this.panel("regen", 0x5ce08a, 0); this.panel("speed", 0x4aa8ff, 1.4);
      H.say("sh.proxy", { c: cost });
    }
  }
  /** Media medida de la sala en la dirección `d` (horizontal). */
  private extent(room: { w: number; d: number }, d: THREE.Vector3) { return Math.abs(d.x) * room.w / 2 + Math.abs(d.z) * room.d / 2; }
  private proxyCost() { return SHAFT_EV.proxyCost + SHAFT_EV.proxyCostPerFloor * this.floor; }
  private nextSentryPhase(near?: THREE.Vector3) {
    const s = this.sentry!; s.phase++; s.t = 0;
    if (s.phase >= SHAFT_EV.sentryPhases.length) { s.over = true; return; }
    for (let i = 0; i < SHAFT_EV.sentryPhases[s.phase]; i++) s.mobs.push(this.hooks.spawn("turret", this.roomPoint(near)));
    this.hooks.say(s.phase === 0 ? "sh.sentry" : "sh.sentryPhase", { n: s.phase + 1, of: SHAFT_EV.sentryPhases.length });
  }
  /** Ponerse sobre una franja o tocar un láser: posición del jugador a lo largo de la sala y a lo ancho. */
  private along(p: THREE.Vector3) { const g = this.stripGeo!, r = p.clone().sub(g.door); return { s: r.dot(g.dir), lat: Math.abs(r.dot(g.perp)) }; }

  /** Panel holográfico justo fuera de las puertas (lado `side` en z local). */
  private panel(id: Panel["id"], color: number, side: number) {
    const geo = new THREE.BoxGeometry(0.04, 0.8, 0.6);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }));
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })));
    m.position.copy(this.hooks.cabin(3.1, 1.25, side));
    m.lookAt(this.hooks.cabin(0, 1.25, side)); m.rotateY(Math.PI / 2);
    this.group.add(m); this.panels.push({ m, id });
  }

  private placeGas(front: number) {
    const g = this.gas!; const len = Math.max(0.01, g.L - front);
    const mid = g.door.clone().addScaledVector(g.dir, front + len / 2).setY(1.7);
    g.box.scale.x = len; g.box.position.copy(mid);
    g.front.position.copy(g.door.clone().addScaledVector(g.dir, front).setY(1.7));
  }


  update(dt: number, player: THREE.Vector3, interact: boolean, inside: boolean, doorsOpen: boolean) {
    const ev = this.ev; this.prompt = null; this.promptP = undefined; if (!ev) return;
    this.t += dt; const H = this.hooks; this.nearPlayer = player;
    // Enemigos que van saliendo poco a poco (dos puertas, contrato)
    if (this.toSpawn.length) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 0.45; const m = H.spawn(this.toSpawn.shift()!, this.roomPoint(player)); this.contract?.mobs.push(m); } }
    switch (ev.id) {
      case "cabinBreach":
        if (!this.breachDone && this.t > SHAFT_EV.breachDelay) {
          this.breachDone = true;
          const [a, ...rest] = H.pool(1 + SHAFT_EV.breachOutside, false);
          H.spawn(a, H.cabin(-1.3, 0, player.distanceTo(H.cabin(-1.3, 0, 1.3)) < 1.2 ? -1.3 : 1.3)); // (por la trampilla, en la esquina libre)
          rest.forEach((k, i) => H.spawn(k, H.cabin(4.2, 0, i % 2 ? 1.6 : -1.6)));
          H.say("sh.breach");
        }
        break;
      case "lostArmory": {
        const got = this.handles.find((h) => H.taken(h));
        if (got && !this.picked) { this.picked = true; for (const h of this.handles) if (h !== got) H.discard(h); }
        break;
      }
      case "supplyPod": {
        const pod = this.handles[0] as THREE.Group | undefined;
        if (pod && !this.picked) {
          pod.rotation.y += dt * 0.6;
          if (pod.position.distanceTo(player.clone().setY(0)) < 2.2) { this.picked = true; H.supply(); H.loot(pod.position.clone().setY(1), 1); ((pod.getObjectByName("band") as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(0x3a3a3a); H.say("sh.supply"); }
        }
        break;
      }
      case "gasLeak": {
        const g = this.gas; if (!g) break;
        const k = Math.min(1, this.t / (ev.time * SHAFT_EV.gasReach)), front = g.L * (1 - k);
        this.placeGas(front);
        const rel = player.clone().sub(g.door), s = rel.dot(g.dir), lat = Math.abs(rel.dot(g.perp));
        let dps = 0;
        if (!inside && s > front && lat < g.W / 2) dps = SHAFT_EV.gasDps;
        else if (inside && front < 1.5 && doorsOpen) dps = SHAFT_EV.gasLeakDps; // (se filtra en la cabina mientras las puertas siguen abiertas)
        g.hurtT += dt;
        if (g.hurtT >= 0.5) { if (dps) H.hurt(dps * g.hurtT); g.hurtT = 0; }
        break;
      }
      case "simEcho": {
        // Fallos visuales a ráfagas y voces lejanas mientras estás fuera de la cabina
        const e = this.echo;
        if (!inside) {
          e.whisper -= dt;
          if (e.whisper <= 0) { e.whisper = SHAFT_EV.echoWhisperEvery; H.say(`sh.echo.${e.n % 4}`); e.n++; e.glitch = 0.5; }
          if (Math.random() < dt * 0.8) e.glitch = 0.25 + Math.random() * 0.35;
        }
        e.glitch = Math.max(0, e.glitch - dt);
        H.glitch(e.glitch > 0 ? Math.min(1, e.glitch * 2.5) : 0);
        if (!this.picked && this.handles[0] && H.taken(this.handles[0])) { this.picked = true; H.say("sh.echoFound"); }
        break;
      }
      case "longHall": break;
      case "sentryWake": {
        const s = this.sentry; if (!s) break;
        s.t += dt;
        const live = s.mobs.filter((m) => H.alive(m));
        if (!s.over && (live.length === 0 || s.t > SHAFT_EV.sentryPhaseTime)) this.nextSentryPhase(player);
        // Hackear una torreta: E cerca de ella y quedarse al lado 1,5 s
        if (s.hack) {
          const d = s.hack.h as { center?: THREE.Vector3 }, at = this.posOf(d);
          if (!H.alive(s.hack.h) || !at || at.distanceTo(player) > SHAFT_EV.hackRange + 0.4) s.hack = null;
          else { s.hack.t += dt; this.prompt = "sh.hacking"; this.promptP = { p: Math.min(100, Math.round((s.hack.t / SHAFT_EV.hackTime) * 100)) }; if (s.hack.t >= SHAFT_EV.hackTime) { H.destroy(s.hack.h); s.hack = null; H.say("sh.hacked"); } }
        } else {
          const near = live.find((m) => { const at = this.posOf(m); return !!at && at.distanceTo(player) < SHAFT_EV.hackRange; });
          if (near) { this.prompt = "sh.hack"; if (interact) s.hack = { h: near, t: 0 }; }
        }
        break;
      }
      case "burningCache": {
        if (!this.stripGeo) break;
        const { s, lat } = this.along(player); let burning = false;
        this.strips.forEach((st, i) => {
          const k = (((this.t - i * SHAFT_EV.fireOffset) % SHAFT_EV.firePeriod) + SHAFT_EV.firePeriod) % SHAFT_EV.firePeriod;
          const warn = k < SHAFT_EV.fireWarn, on = !warn && k < SHAFT_EV.fireWarn + SHAFT_EV.fireBurn;
          const mat = st.m.material as THREE.MeshBasicMaterial;
          mat.opacity = warn ? 0.12 + 0.18 * Math.abs(Math.sin(k * 9)) : on ? 0.55 + Math.random() * 0.15 : 0;
          mat.color.set(on ? 0xff4a14 : 0xffa040); st.on = on;
          if (on && !inside && s >= st.s0 && s < st.s1 && lat < this.stripGeo!.W / 2) burning = true;
        });
        if (burning) H.hurt(SHAFT_EV.fireDps * dt, "fire");
        break;
      }
      case "laserGrid": {
        if (!this.stripGeo) break;
        const g = this.stripGeo, me = this.along(player), st = H.stance();
        this.laserCd = Math.max(0, this.laserCd - dt);
        for (const l of this.lasers) {
          l.s = l.base + Math.sin(this.t * l.w + l.ph) * l.amp;
          l.m.position.copy(g.door.clone().addScaledVector(g.dir, l.s)).setY(l.y);
          const hit = Math.abs(me.s - l.s) < 0.3 && me.lat < g.W / 2 - 0.15 && (l.y < 1 ? st.feetY < l.y + 0.05 : !st.crouched);
          if (hit && this.laserCd <= 0 && !inside) { this.laserCd = SHAFT_EV.laserCd; H.hurt(SHAFT_EV.laserDmg); }
        }
        if (!this.picked && this.handles[0] && H.taken(this.handles[0])) { this.picked = true; H.say("sh.prizeTaken"); }
        break;
      }
      case "mirrorHall": {
        const m = this.mirror; if (!m) break;
        for (const p of m.props) {
          if (p.float) p.o.position.y = p.y + Math.sin(this.t * 1.3 + p.ph) * 0.15;
          p.o.visible = settings.reduceFlash || Math.random() > 0.015; // (parpadeo de datos corruptos)
        }
        m.ghosts.forEach((g, i) => { g.rotation.y += dt * (0.6 + i * 0.4); g.position.y = 1.3 + Math.sin(this.t * 2 + i) * 0.08; });
        // Al llegar al armero deformado, una de tus armas se estabiliza en un arma de verdad
        if (!m.given && Math.hypot(player.x - m.at.x, player.z - m.at.z) < SHAFT_EV.mirrorReach) {
          m.given = true; this.handles.push(H.weapon(m.at.clone().setY(0.6), this.floor >= 10 ? "epica" : "rara")); H.say("sh.mirrorTake");
        }
        if (m.given && !this.picked && this.handles[0] && H.taken(this.handles[0])) this.picked = true;
        const e = this.echo;
        if (!inside) { if (Math.random() < dt * 0.5) e.glitch = 0.2 + Math.random() * 0.25; }
        e.glitch = Math.max(0, e.glitch - dt); H.glitch(e.glitch > 0 ? Math.min(1, e.glitch * 2) : 0);
        break;
      }
      case "blackout": {
        this.darkK = Math.min(1, this.darkK + dt * 1.5); H.dark(this.darkK);
        // Visores: un punto rojo en la cabeza de cada enemigo (se ven en la oscuridad; la linterna y el láser ayudan)
        const heads = H.heads();
        while (this.visors.length < heads.length) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff3030, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })); sp.scale.setScalar(0.22); this.group.add(sp); this.visors.push(sp); }
        this.visors.forEach((sp, i) => { sp.visible = i < heads.length; if (sp.visible) sp.position.copy(heads[i]); });
        break;
      }
      case "proxyDeal": {
        const p = this.nearPanel(player);
        if (p) {
          this.prompt = `sh.pick.${p.id}`; this.promptP = { c: this.proxyCost() };
          if (interact) {
            if (!H.spend(this.proxyCost())) { H.say("sh.noCredits", { c: this.proxyCost() }); break; } // (break: sale del case)
            this.proxy = p.id as ProxyBuff; this.choice = p.id; H.buff(this.proxy);
            for (const q of this.panels) q.m.visible = false;
            H.say("sh.proxyOn", { e: `sh.buff.${p.id}` });
          }
        }
        break;
      }
      case "twoDoors": case "flashContract": {
        for (const p of this.panels) (p.m.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(this.t * 4) * 0.2;
        const near = this.choice ? null : this.nearPanel(player);
        if (near) { this.prompt = `sh.pick.${near.id}`; if (interact) this.choose(near.id); }
        const k = this.contract;
        if (k && !k.over) {
          k.t -= dt; k.kills = k.mobs.filter((m) => !H.alive(m)).length; // (cuenta cualquier baja: arma, granada, súper…)
          // Siempre hay unos cuantos a la vista hasta cumplir el cupo
          if (!this.toSpawn.length && H.living() < SHAFT_EV.contractBatch && k.kills + H.living() < SHAFT_EV.contractKills + 3) this.toSpawn.push(...H.pool(SHAFT_EV.contractBatch - H.living(), false));
          if (k.kills >= SHAFT_EV.contractKills) { k.over = true; k.won = true; this.toSpawn = []; this.reward(SHAFT_EV.contractCredits + SHAFT_EV.contractCreditsPerFloor * this.floor, SHAFT_EV.contractLoot, player); H.say("sh.contractWon"); }
          else if (k.t <= 0) { k.over = true; this.toSpawn = []; H.say("sh.contractLost", { n: k.kills, of: SHAFT_EV.contractKills }); }
        }
        if (this.choice === "risky" && !this.toSpawn.length && H.living() === 0 && !this.rewarded) this.reward(SHAFT_EV.riskyCredits + SHAFT_EV.riskyCreditsPerFloor * this.floor, SHAFT_EV.riskyLoot, player);
        break;
      }
    }
  }

  private choose(id: Panel["id"]) {
    const H = this.hooks; this.choice = id;
    for (const p of this.panels) p.m.visible = false;
    if (id === "contract") { this.contract = { kills: 0, t: SHAFT_EV.contractTime, over: false, won: false, mobs: [] }; H.say("sh.contractGo", { n: SHAFT_EV.contractKills, s: SHAFT_EV.contractTime }); return; }
    const n = id === "safe" ? Math.max(2, Math.round(this.baseWave() * SHAFT_EV.safeFrac)) : this.baseWave() + SHAFT_EV.riskyExtra;
    this.toSpawn = H.pool(n, id === "risky"); this.spawnT = 1;
    H.say(id === "safe" ? "sh.chose.safe" : "sh.chose.risky");
  }
  /** Tamaño de oleada normal de la planta (el mismo +1 cada 3 plantas del sorteo). */
  private baseWave() { return 4 + Math.floor(this.floor / 3); }

  private reward(credits: number, loot: number, player: THREE.Vector3) {
    if (this.rewarded) return; this.rewarded = true;
    this.hooks.bonus(credits); this.hooks.loot(player.clone().setY(1), loot); this.hooks.say("sh.bonus", { c: credits });
  }

  /** Panel visible más cercano (a menos de 1,7 m en horizontal). */
  private nearPanel(player: THREE.Vector3) {
    let best: Panel | null = null, bd = 1.7;
    for (const p of this.panels) { if (!p.m.visible) continue; const d = Math.hypot(p.m.position.x - player.x, p.m.position.z - player.z); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  /** Posición de un enemigo (asa con `group`). */
  private posOf(h: unknown): THREE.Vector3 | null { const g = (h as { group?: THREE.Object3D }).group; return g ? g.position : null; }

  /**
   * Punto de aparición dentro de la sala del evento: `pickSpawnPoint` (spawnpoint.ts) con el mínimo del
   * jugador (6 m normalmente; si la sala no da tanto, el máximo alcanzable), margen radio+holgura a
   * paredes y a las coberturas que dé el gancho `covers()` (sin gancho, sala despejada: ver Petición en
   * el informe). Nunca el origen del mundo; sin sala (no ocurre tras begin()), un vector en el origen.
   */
  private roomPoint(near?: THREE.Vector3) {
    const r = this.hooks.room(); if (!r) return new THREE.Vector3();
    const room = { cx: r.center.x, cz: r.center.z, w: r.w, d: r.d, covers: this.hooks.covers?.() ?? [] };
    const p = near ?? this.nearPlayer ?? r.center;
    const s = pickSpawnPoint(room, p, "normal", Math.random);
    return new THREE.Vector3(s.x, 0, s.z);
  }

  /** ¿Objetivo cumplido? null = el de siempre (sala despejada y cofre abierto). */
  done(): boolean | null {
    const ev = this.ev, H = this.hooks; if (!ev) return null;
    switch (ev.id) {
      case "lostArmory": case "supplyPod": case "simEcho": return this.picked;
      case "twoDoors": return !!this.choice && !this.toSpawn.length && H.living() === 0;
      case "flashContract": return !!this.contract?.over && !this.toSpawn.length && H.living() === 0;
      case "cabinBreach": return null; // (y además sin enemigos vivos: lo añade main)
      case "laserGrid": return this.picked;
      case "sentryWake": return !!this.sentry?.over && this.sentry.mobs.every((m) => !H.alive(m)) && H.living() === 0;
      case "proxyDeal": return !!this.choice;
      case "mirrorHall": return this.picked && H.living() === 0;
      default: return null;
    }
  }
  /** Línea extra del HUD (contrato en marcha). */
  get hud(): string | null {
    const k = this.contract, s = this.sentry;
    if (k && !k.over) return `${k.kills}/${SHAFT_EV.contractKills} · ⏱${Math.ceil(k.t)}`;
    if (s && !s.over) return `⌖ ${s.phase + 1}/${SHAFT_EV.sentryPhases.length}`;
    return null;
  }

  /** Se cierran las puertas o acaba la partida: quita lo del evento. */
  end() {
    if (this.ev?.id === "simEcho" || this.ev?.id === "mirrorHall") this.hooks.glitch(0);
    if (this.ev?.id === "cabinBreach") this.hooks.hatch(false);
    if (this.ev?.id === "blackout") this.hooks.dark(0);
    // (las armas que no se cogieron se quedan en la planta, que se desmonta al viajar; el armero se lleva las que sobran)
    if (this.ev?.id === "lostArmory" && !this.picked) for (const h of this.handles) this.hooks.discard(h);
    // (lo marcado `keep` comparte geometría y materiales con el hall o con las armas: solo se quita, no se libera)
    const free = (o: THREE.Object3D) => {
      if (o.userData.keep) return;
      const m = o as THREE.Mesh;
      if (m.isMesh || (o as THREE.LineSegments).isLineSegments) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } else if ((o as THREE.Sprite).isSprite) (o as THREE.Sprite).material.dispose();
      o.children.forEach(free);
    };
    free(this.group);
    this.group.clear();
    this.ev = null; this.handles = []; this.picked = false; this.gas = null; this.panels = []; this.choice = null;
    this.sentry = null; this.mirror = null; this.strips = []; this.stripGeo = null; this.lasers = []; this.laserCd = 0; this.visors = []; this.darkK = 0;
    this.toSpawn = []; this.contract = null; this.echo = { whisper: 0, n: 0, glitch: 0 }; this.rewarded = false; this.prompt = null; this.breachDone = false;
  }

  /** Partida nueva o fin de partida: sin ventaja del proxy. */
  reset() { this.end(); this.nearPlayer = null; if (this.proxy) { this.proxy = null; this.hooks.buff(null); } }
}
