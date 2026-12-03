// SHAFT// 81d: mecánicas propias de los eventos de planta (1.ª tanda: 1, 2, 6, 8, 9, 13, 15 y 17).
// La planta ya está montada (sala de nodo de la incursión) cuando llega la cabina; aquí se añade lo que hace distinto
// a cada evento: enemigos que entran por la cabina, el armero, la cápsula, el gas, el eco, las dos puertas y el contrato.
// Todo lo que toca el resto del juego (enemigos, armas del suelo, vida, créditos, avisos) pasa por los ganchos de main.ts.
import * as THREE from "three";
import type { ShaftEventDef, ShaftEventId } from "./shaft";

/** Parámetros de los eventos (a mano, para ajustar sin buscar por el código). */
export const SHAFT_EV = {
  breachDelay: 1.2, // s hasta que caen por la trampilla y entran por las puertas
  breachOutside: 2, // enemigos que entran por las puertas
  gasDps: 14, gasLeakDps: 4, gasReach: 0.85, // el gas llega a la cabina al 85 % del tiempo del evento
  echoWhisperEvery: 6,
  safeFrac: 0.5, riskyExtra: 2, riskyLoot: 3, riskyCredits: 60, riskyCreditsPerFloor: 8,
  contractKills: 15, contractTime: 30, contractBatch: 5, contractCredits: 80, contractCreditsPerFloor: 10, contractLoot: 2,
} as const;

/** Eventos que se montan sin los enemigos del sorteo (los ponen ellos). */
export const SHAFT_EMPTY: ShaftEventId[] = ["lostArmory", "supplyPod", "simEcho", "twoDoors", "flashContract"];
/** Eventos de peligro: la mitad de enemigos (el peligro es el gas, no la oleada). */
export const SHAFT_HALF: ShaftEventId[] = ["gasLeak"];

export interface ShaftEvHooks {
  /** Sala del evento en el mundo: centro y medidas (x = w, z = d). */
  room(): { center: THREE.Vector3; w: number; d: number } | null;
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
  hurt(dmg: number): void;
  /** Créditos extra de la partida (se pierden si mueres, como los de cada planta). */
  bonus(credits: number): void;
  loot(at: THREE.Vector3, n: number): void;
  /** Fallo visual (0 = nada … 1 = fuerte). */
  glitch(k: number): void;
  hatch(open: boolean): void;
  say(key: string, p?: Record<string, string | number>): void;
}

type Panel = { m: THREE.Mesh; id: "safe" | "risky" | "contract" };

export class ShaftEvents {
  ev: ShaftEventDef | null = null;
  private floor = 0; private t = 0;
  private group = new THREE.Group();
  private handles: unknown[] = []; private picked = false;
  private gas: { box: THREE.Mesh; front: THREE.Mesh; door: THREE.Vector3; dir: THREE.Vector3; perp: THREE.Vector3; L: number; W: number; hurtT: number } | null = null;
  private panels: Panel[] = [];
  private choice: Panel["id"] | null = null;
  private toSpawn: string[] = []; private spawnT = 0; private breachDone = false;
  private contract: { kills: number; t: number; over: boolean; won: boolean; mobs: unknown[] } | null = null;
  private echo = { whisper: 0, n: 0, glitch: 0 };
  private rewarded = false;
  /** Texto del aviso de interacción (clave i18n) cuando estás junto a un panel. */ prompt: string | null = null;
  constructor(scene: THREE.Scene, private hooks: ShaftEvHooks) { scene.add(this.group); }

  /** Llega la cabina a la planta: monta lo propio del evento. */
  begin(ev: ShaftEventDef, floor: number) {
    this.end();
    this.ev = ev; this.floor = floor; this.t = 0;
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
    }
  }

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
    const ev = this.ev; this.prompt = null; if (!ev) return;
    this.t += dt; const H = this.hooks;
    // Enemigos que van saliendo poco a poco (dos puertas, contrato)
    if (this.toSpawn.length) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 0.45; const m = H.spawn(this.toSpawn.shift()!, this.roomPoint()); this.contract?.mobs.push(m); } }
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
      case "twoDoors": case "flashContract": {
        for (const p of this.panels) {
          (p.m.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(this.t * 4) * 0.2;
          if (this.choice || p.m.position.distanceTo(player.clone().setY(1.25)) > 1.7) continue;
          this.prompt = `sh.pick.${p.id}`;
          if (interact) this.choose(p.id);
        }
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

  /** Punto al azar dentro de la sala del evento (lejos de las paredes). */
  private roomPoint() {
    const r = this.hooks.room()!; return r.center.clone().add(new THREE.Vector3((Math.random() - 0.5) * (r.w - 4), 0, (Math.random() - 0.5) * (r.d - 4)));
  }

  /** ¿Objetivo cumplido? null = el de siempre (sala despejada y cofre abierto). */
  done(): boolean | null {
    const ev = this.ev, H = this.hooks; if (!ev) return null;
    switch (ev.id) {
      case "lostArmory": case "supplyPod": case "simEcho": return this.picked;
      case "twoDoors": return !!this.choice && !this.toSpawn.length && H.living() === 0;
      case "flashContract": return !!this.contract?.over && !this.toSpawn.length && H.living() === 0;
      case "cabinBreach": return null; // (y además sin enemigos vivos: lo añade main)
      default: return null;
    }
  }
  /** Línea extra del HUD (contrato en marcha). */
  get hud(): string | null { const k = this.contract; return k && !k.over ? `${k.kills}/${SHAFT_EV.contractKills} · ⏱${Math.ceil(k.t)}` : null; }

  /** Se cierran las puertas o acaba la partida: quita lo del evento. */
  end() {
    if (this.ev?.id === "simEcho") this.hooks.glitch(0);
    if (this.ev?.id === "cabinBreach") this.hooks.hatch(false);
    // (las armas que no se cogieron se quedan en la planta, que se desmonta al viajar; el armero se lleva las que sobran)
    if (this.ev?.id === "lostArmory" && !this.picked) for (const h of this.handles) this.hooks.discard(h);
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.LineSegments).isLineSegments) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    this.group.clear();
    this.ev = null; this.handles = []; this.picked = false; this.gas = null; this.panels = []; this.choice = null;
    this.toSpawn = []; this.contract = null; this.echo = { whisper: 0, n: 0, glitch: 0 }; this.rewarded = false; this.prompt = null; this.breachDone = false;
  }
}
