// SHAFT// en escena (81c): la cabina del ascensor (GLB de 81b), sus puertas, colisiones y pantallas, y la partida
// conducida por la lógica pura de shaft.ts. Cada planta es una sala de nodo de la incursión (raid.startNode) que
// main.ts monta por el gancho `build`; la cabina se coloca en la sala de entrada con la puerta hacia la del evento.
// Mientras se viaja (puertas cerradas) se desmonta la planta anterior y se monta la siguiente: no hay pantalla de carga.
import * as THREE from "three";
import { gateSound } from "./audio";
import { liftEase, liftGear, liftHanger, signMat, type GateState } from "./gates";
import { coverMeshes } from "./props/mesh";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { SHAFT, canExit, dieInShaft, drawShaftEvent, exitShaft, newShaft, shaftEvent, shaftRng, stepShaft, type ShaftCue, type ShaftEventDef, type ShaftEventId, type ShaftState } from "./shaft";

export interface ShaftHooks {
  /** Monta la planta (sala de nodo) para el evento y devuelve el centro de la sala de entrada y hacia dónde mira. */
  build(seed: number, ev: ShaftEventDef, floor: number): { pos: THREE.Vector3; yaw: number };
  /** ¿Se ha cumplido el objetivo de la planta (sala despejada y cofre abierto)? */
  done(): boolean;
  /** Fuera de la cabina en una planta de botín al cerrar: oleada de castigo. */
  lockedOutWave(): void;
  /** Respiro del viaje: vida y granadas. */
  restock(): void;
  /** Aviso en pantalla (clave de texto y parámetros). */
  say(key: string, p?: Record<string, string | number>): void;
  /** Temblor de cámara (0..1). */
  shake(k: number): void;
  /** Llegada a la planta (81d: lo propio de cada evento) y cierre de puertas. */
  arrive?(ev: ShaftEventDef, floor: number): void;
  closed?(): void;
}

/** Cajas locales de la cabina (x frente, y arriba, z lateral = −Y de Blender), en metros: [min, max]. */
export const WALLS: [number, number, number, number, number, number][] = [
  [-2.12, 0, -2.12, -2.0, 3.3, 2.12], // trasera
  [-2.0, 0, -2.12, 2.0, 3.3, -2.0], // lateral
  [-2.0, 0, 2.0, 2.0, 3.3, 2.12], // lateral
  [2.0, 0, -2.12, 2.12, 3.3, -1.0], // frontal izquierda
  [2.0, 0, 1.0, 2.12, 3.3, 2.12], // frontal derecha
];
export const DOORS: [number, number, number, number, number, number] = [2.0, 0, -1.0, 2.12, 2.4, 1.0];

export class ShaftRun {
  active = false;
  s: ShaftState | null = null;
  ev: ShaftEventDef | null = null;
  /** Pruebas: fuerza el evento de las plantas siguientes. */ debugEvent: ShaftEventId | null = null;
  readonly cabin = new THREE.Group();
  private doorL: THREE.Object3D | null = null; private doorR: THREE.Object3D | null = null;
  private hatchObj: THREE.Object3D | null = null; private hatchRx = 0; private hatchK = 0; private hatchGoal = 0;
  private doorLz = 0; private doorRz = 0;
  /** 0 cerradas … 1 abiertas, y hacia dónde van. */ private door = 0; private doorGoal = 0;
  private boxes: THREE.Box3[] = []; private doorBox = new THREE.Box3();
  private screen: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } | null = null;
  private screenText = "";
  /** Carros de las hojas y carteles de estado (gates.ts). */ private hangers: THREE.Group[] = []; private signs: THREE.Mesh[] = []; private shown: GateState | "" = "";
  private rebuilt = false; private shakeT = 0;
  /** Botonera (local) para el botón de salida. */ static readonly PANEL = new THREE.Vector3(1.85, 1.0, -1.45);

  constructor(scene: THREE.Scene, private colliders: THREE.Box3[], private hooks: ShaftHooks, baseUrl = "./shaft/") {
    this.cabin.name = "shaft_cabina"; this.cabin.visible = false; scene.add(this.cabin);
    const gear = new THREE.Group(); gear.position.x = 2.0; gear.add(...coverMeshes(liftGear(), 0)); this.cabin.add(gear);
    for (let i = 0; i < 2; i++) { const h = new THREE.Group(); h.position.set(2.0, 0, (i ? 1 : -1) * 0.5); h.add(...coverMeshes(liftHanger(), 0)); this.hangers.push(h); this.cabin.add(h); }
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.26), signMat("closed")); m.position.set(s < 0 ? 1.93 : 2.16, s < 0 ? 2.98 : 2.62, s < 0 ? 1.2 : 0); m.rotation.y = s * Math.PI / 2; this.signs.push(m); this.cabin.add(m); }
    new GLTFLoader().loadAsync(baseUrl + "shaft_cabina.glb").then((g) => {
      const root = g.scene; this.cabin.add(root);
      this.doorL = root.getObjectByName("mov_puerta_L") ?? null; this.doorR = root.getObjectByName("mov_puerta_R") ?? null;
      this.hatchObj = root.getObjectByName("mov_trampilla") ?? null; this.hatchRx = this.hatchObj?.rotation.x ?? 0;
      this.doorLz = this.doorL?.position.z ?? 0; this.doorRz = this.doorR?.position.z ?? 0;
      root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
      const scr = root.getObjectByName("pantalla_planta") as THREE.Mesh | undefined;
      if (scr) {
        const c = document.createElement("canvas"); c.width = 256; c.height = 64;
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
        scr.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
        // (la caja sale de Blender con el desplegado en cruz: la cara que se ve, la de −X, cogería un trozo del lienzo)
        const g = scr.geometry; g.computeBoundingBox(); const bb = g.boundingBox!, P = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getZ(i) - bb.min.z) / (bb.max.z - bb.min.z || 1), (P.getY(i) - bb.min.y) / (bb.max.y - bb.min.y || 1));
        uv.needsUpdate = true;
        this.screen = { ctx: c.getContext("2d")!, tex };
      }
    }, () => { /* sin modelo: la cabina queda vacía, el modo sigue funcionando */ });
  }

  /** Trampilla del techo (Asalto a la cabina). */
  hatch(open: boolean) { this.hatchGoal = open ? 1 : 0; }
  get doorsOpen() { return this.door > 0.5; }
  get inside() { return this.active && this.local(this.playerPos).x > -2.0 && this.local(this.playerPos).x < 2.05 && Math.abs(this.local(this.playerPos).z) < 2.0; }
  private playerPos = new THREE.Vector3();
  private local(p: THREE.Vector3) { return this.cabin.worldToLocal(p.clone()); }
  /** Punto del mundo a partir de uno local de la cabina. */
  world(x: number, y: number, z: number) { return this.cabin.localToWorld(new THREE.Vector3(x, y, z)); }
  /** ¿Se puede salir ahora (planta de salida y cabina parada) y está el jugador junto a la botonera? */
  get canLeave() { return !!this.s && canExit(this.s.floor) && this.s.phase !== "travel" && this.inside && this.local(this.playerPos).distanceTo(ShaftRun.PANEL) < 1.6; }

  /** Empieza una partida: monta la planta 1 y deja al jugador en la cabina con las puertas cerradas. Devuelve dónde ponerlo. */
  start(seed: number) {
    // (el GLB se carga al arrancar el juego; si aún no ha llegado, la cabina aparece en cuanto llegue)
    this.s = newShaft(seed); this.active = true; this.cabin.visible = true;
    this.door = this.doorGoal = 0; this.rebuilt = true;
    this.buildNext();
    return { pos: this.world(-0.6, 0, 0), yaw: this.cabin.rotation.y - Math.PI / 2 };
  }

  /** Monta la planta a la que se llega al acabar el viaje y mueve la cabina (y al jugador, si está dentro) con ella. */
  private buildNext(player?: THREE.Vector3) {
    const s = this.s!, floor = s.floor + 1;
    // Mismo sorteo que hará stepShaft al llegar (misma semilla): así la planta ya está montada para ese evento
    const id = this.debugEvent ?? drawShaftEvent(shaftRng(s.seed * 7919 + floor * 104729), floor, s.recent);
    this.ev = shaftEvent(id);
    const rel = player ? this.local(player) : null;
    const at = this.hooks.build((s.seed * 31 + floor * 977) >>> 0, this.ev, floor);
    // La puerta (+X local) mira hacia la sala del evento: el frente del jugador al aparecer es −Z rotado `yaw`
    const fx = -Math.sin(at.yaw), fz = -Math.cos(at.yaw);
    this.cabin.rotation.set(0, Math.atan2(-fz, fx), 0);
    this.cabin.position.set(at.pos.x - fx * 1.2, 0, at.pos.z - fz * 1.2);
    this.cabin.updateMatrixWorld(true);
    this.setColliders();
    if (player && rel) {
      // (red de seguridad: quien no esté en la cabina viaja en su centro; antes aparecía a la misma distancia de la
      // cabina nueva, dentro de un muro o de una escalera)
      if (Math.abs(rel.x) > 2.1 || Math.abs(rel.z) > 2.1) rel.set(0, 0, 0);
      rel.x = Math.max(-1.6, Math.min(1.6, rel.x)); rel.z = Math.max(-1.6, Math.min(1.6, rel.z)); // (en el umbral: hacia dentro)
      player.copy(this.cabin.localToWorld(rel));
    }
    this.paint(`-${floor}`);
  }

  /** ¿La puerta cierra el paso? A medio cerrar y, con el viaje en marcha, desde el primer instante (si no, se podía salir
   *  corriendo en ese medio segundo y la planta siguiente se montaba con el jugador fuera). */
  private get shut() { return this.door < 0.5 || (this.s?.phase === "travel" && this.doorGoal === 0); }

  private setColliders() {
    this.clearColliders();
    const mk = (b: number[]) => {
      const box = new THREE.Box3(); const v = new THREE.Vector3();
      for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) box.expandByPoint(this.cabin.localToWorld(v.set(x, y, z)));
      return box;
    };
    this.boxes = WALLS.map(mk); this.doorBox = mk(DOORS);
    this.colliders.push(...this.boxes);
    if (this.shut) this.colliders.push(this.doorBox);
  }
  private clearColliders() {
    for (const b of [...this.boxes, this.doorBox]) { const i = this.colliders.indexOf(b); if (i >= 0) this.colliders.splice(i, 1); }
    this.boxes = [];
  }

  private paint(text: string) {
    if (!this.screen || text === this.screenText) return;
    this.screenText = text;
    const g = this.screen.ctx; g.fillStyle = "#1a0a02"; g.fillRect(0, 0, 256, 64);
    g.fillStyle = "#ffb070"; g.font = "bold 60px monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 128, 34);
    this.screen.tex.needsUpdate = true;
  }

  /** Un paso de la partida. `interact` = E este fotograma. Devuelve el resultado al salir por el botón o null. */
  update(dt: number, player: THREE.Vector3, interact: boolean): ReturnType<typeof exitShaft> | null {
    if (!this.active || !this.s) return null;
    const s = this.s; this.playerPos.copy(player);
    const inside = this.inside;
    // El evento acaba antes de tiempo cuando el objetivo está cumplido y el jugador ha vuelto a la cabina; si no, por tiempo.
    // Fuera de la cabina en una planta de combate: las puertas esperan (solo en las de botín te quedas encerrado)
    if (s.phase === "closing" && !inside && this.ev?.kind !== "loot") s.t = Math.max(s.t, 0.5);
    for (const c of stepShaft(s, dt, { done: s.phase === "open" && inside && this.hooks.done(), playerInside: inside })) this.cue(c, player);
    // Viaje: se desmonta y monta la planta con las puertas ya cerradas, y la cabina vibra
    if (s.phase === "travel") {
      this.shakeT += dt;
      if (!this.rebuilt && this.door <= 0.001) { this.rebuilt = true; this.buildNext(player); this.hooks.restock(); }
      if (Math.random() < dt * 2) this.hooks.shake(0.08);
      this.paint(`-${s.floor + 1}`);
    } else this.paint(s.phase === "lockedOut" ? "LOCK" : `-${s.floor}`);
    // Puertas: se deslizan a los lados (eje z local) en ~0,9 s
    const was = this.door; this.door = THREE.MathUtils.clamp(this.door + Math.sign(this.doorGoal - this.door) * dt / 0.9, 0, 1);
    const go = liftEase(this.door) * 0.98;
    if (this.doorL) this.doorL.position.z = this.doorLz + (this.doorLz >= 0 ? 1 : -1) * go;
    if (this.doorR) this.doorR.position.z = this.doorRz + (this.doorRz >= 0 ? 1 : -1) * go;
    this.hangers.forEach((h, i) => { h.position.z = (i ? 1 : -1) * (0.5 + go); });
    if (was !== this.door) { if (was === 0) gateSound("unlock", player.distanceTo(this.cabin.position)); else if (this.door === 0) gateSound("bolt", player.distanceTo(this.cabin.position)); }
    const st: GateState = this.door >= 1 ? "open" : this.door <= 0 ? "closed" : "moving";
    if (st !== this.shown) { this.shown = st; for (const m of this.signs) m.material = signMat(st); }
    if (this.shut !== this.colliders.includes(this.doorBox)) this.setColliders();
    this.hatchK = THREE.MathUtils.clamp(this.hatchK + Math.sign(this.hatchGoal - this.hatchK) * dt / 0.4, 0, 1);
    if (this.hatchObj) this.hatchObj.rotation.x = this.hatchRx - this.hatchK * 1.3;
    if (interact && this.canLeave) return this.leave();
    return null;
  }

  private cue(c: ShaftCue, player: THREE.Vector3) {
    void player;
    if (c.kind === "arrive") { this.doorGoal = 1; this.hooks.say("sh.arrive", { n: c.floor, e: `sh.ev.${c.event}` }); if (canExit(c.floor)) this.hooks.say("sh.exitReady"); if (this.ev) this.hooks.arrive?.(this.ev, c.floor); }
    else if (c.kind === "warnClose") this.hooks.say("sh.closing", { s: SHAFT.closeWarn });
    else if (c.kind === "close") { this.hooks.closed?.(); this.doorGoal = 0; this.rebuilt = false; this.hooks.say("sh.floorDone", { c: c.reward.credits }); }
    else if (c.kind === "lockedOut") { this.doorGoal = 0; this.hooks.say("sh.lockedOut", { s: SHAFT.lockedOut }); this.hooks.lockedOutWave(); }
    else if (c.kind === "reopen") { this.doorGoal = 1; this.hooks.say("sh.reopen"); }
  }

  /** Salir por el botón: lo ganado y el cofre. */
  leave() { const r = this.s ? exitShaft(this.s) : null; if (r) this.stop(); return r; }
  /** Morir dentro: se pierde lo ganado en la partida (el récord se queda). */
  die() { const r = this.s ? dieInShaft(this.s) : null; this.stop(); return r; }
  stop() { this.hooks.closed?.(); this.hatchGoal = this.hatchK = 0; this.active = false; this.cabin.visible = false; this.clearColliders(); this.door = this.doorGoal = 0; }
}
