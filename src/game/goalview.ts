// Dibujo de los objetivos de sala (roomtask.ts): monta las máquinas de props/taskparts.ts, mueve lo que se mueve (carro,
// volantes, palanca, barras) y enseña el estado con pilotos, aros de avance en el suelo y el aviso de la descarga. Todo es
// emisivo o aditivo: ninguna luz nueva.
import { toneOr } from "./colorblind";
import { settings } from "./settings";
import * as THREE from "three";
import { aroSuelo } from "./arosuelo";
import type { PropPart } from "./props/catalog";
import { coverMeshes } from "./props/mesh";
import { kioskParts, leakParts } from "./props/eventparts";
import { antennaParts, breakerParts, cartParts, consoleParts, dockParts, leverParts, reactorParts, relayParts, rodParts, valveParts, wheelParts } from "./props/taskparts";
import { DefendTask, EscortTask, HackTask, HuntTask, ReactorTask, type RoomTask, type TaskSpot } from "./roomtask";

const GO = 0x4fd6ff;
// (con un modo de daltonismo, el color de su significado: colorblind.ts)
const ok = () => toneOr("safe", 0x5cffb0), warn = () => toneOr("goal", 0xffa63a), bad = () => toneOr("danger", 0xff4a3a);
export const PARTS = { cart: cartParts, dock: dockParts, antenna: antennaParts, reactor: reactorParts, valve: valveParts, console: consoleParts, breaker: breakerParts, relay: relayParts, kiosk: kioskParts, leak: leakParts, wheel: wheelParts, lever: leverParts, rods: rodParts };
const cache = new Map<string, [THREE.BufferGeometry, THREE.Material][]>();
export const own = <T extends THREE.Object3D>(o: T): T => { o.traverse((m) => { m.userData.noMerge = m.userData.noBlock = true; }); return o; };
/** Máquina montada; la geometría se calcula una vez por tipo y acento. */
export function model(kind: keyof typeof PARTS, accent: number): THREE.Group {
  const key = `${kind}|${accent}`; let l = cache.get(key);
  if (!l) { l = coverMeshes(PARTS[kind]() as PropPart[], accent).map((m) => [m.geometry, m.material as THREE.Material]); cache.set(key, l); }
  const g = new THREE.Group(); for (const [geo, m] of l) { const o = new THREE.Mesh(geo, m); o.receiveShadow = true; o.castShadow = true; g.add(o); }
  g.name = `obj-${kind}`; return own(g);
}
export const glow = (color: number, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
export const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
/** Piloto: tapa emisiva con su aro. */
export function lamp(r: number, x: number, y: number, z: number, sideways = false): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, r * 0.7, 14), glow(GO)); m.position.set(x, y, z); if (sideways) m.rotation.x = Math.PI / 2; return own(m);
}
const SEG = 48;
/** Aro del suelo: fino para la zona y grueso para el avance (se llena girando). */
export class Ring {
  readonly g = new THREE.Group(); private base: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; private arc: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  constructor(r: number, x: number, z: number) {
    this.base = aroSuelo(r, flat(GO, 0.8)); this.base.position.y = 0; this.arc = new THREE.Mesh(new THREE.RingGeometry(r - 0.3, r - 0.12, SEG), flat(ok(), 0.85));
    for (const m of [this.base, this.arc]) { m.rotation.x = -Math.PI / 2; this.g.add(m); }
    this.g.position.set(x, 0.05, z); own(this.g); this.set(0, GO);
  }
  set(k: number, color: number, on = true) { this.g.visible = on; this.arc.geometry.setDrawRange(0, Math.round(Math.max(0, Math.min(1, k)) * SEG) * 6); this.base.material.color.setHex(color); this.arc.material.color.setHex(color === GO ? ok() : color); }
}

export class TaskView {
  readonly g = new THREE.Group(); private t = 0;
  private lamps = new Map<unknown, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>(); private rings = new Map<unknown, Ring>();
  private wheels: THREE.Group[] = []; private lever: THREE.Group | null = null; private rods: THREE.Group | null = null; private cart: THREE.Group | null = null;
  private window: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null; private blast: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | null = null; private zone: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial> | null = null; private blastT = 0;
  private waves: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = []; private dome: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null; private mark: THREE.Mesh | null = null; private arrows: THREE.Object3D | null = null;
  constructor(readonly task: RoomTask, accent = GO) {
    this.g.name = "objetivo"; const at = new Map<TaskSpot, THREE.Group>();
    for (const s of task.spots) { const m = model(s.kind, accent); m.position.set(s.x, 0, s.z); m.rotation.y = (s.q * Math.PI) / 2; this.g.add(m); at.set(s, m); }
    const put = (s: TaskSpot, l: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, r: number) => { at.get(s)!.add(l); this.lamps.set(s, l); this.ring(s, r, s.x, s.z); };
    if (task instanceof EscortTask) {
      const c = model("cart", accent), l = lamp(0.06, -0.4, 1.58, -0.55); c.add(l); this.cart = c; this.lamps.set("cart", l); this.g.add(c);
      const d = task.spots[0]; for (const s of [-1, 1]) { const p = lamp(0.05, s * 1.08, 1.55, -1.0); at.get(d)!.add(p); this.lamps.set(`d${s}`, p); }
      const e = task.route[task.route.length - 2] ?? d; at.get(d)!.rotation.y = Math.atan2(d.x - e.x, d.z - e.z); this.ring("cart", 2.8, 0, 0); this.route(task);
    }
    if (task instanceof DefendTask) { const s = task.spots[0]; put(s, lamp(0.06, 0, 3.55, 0), 2.8); this.ring("zone", DefendTask.R, s.x, s.z); for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 40), flat(ok(), 0)); w.rotation.x = -Math.PI / 2; w.position.set(s.x, 2.9, s.z); this.waves.push(own(w)); this.g.add(w); } }
    if (task instanceof ReactorTask) {
      const r = at.get(task.at)!; this.window = own(new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.69, 0.76, 24, 1, true), glow(warn()))); this.window.position.y = 1.335; r.add(this.window);
      this.rods = model("rods", accent); this.rods.position.y = 2.95; r.add(this.rods);
      for (const v of task.valves) { const w = model("wheel", accent); w.position.set(0, 1.02, 0.29); at.get(v.at)!.add(w); this.wheels.push(w); put(v.at, lamp(0.045, -0.12, 0.62, 0.09, true), 1.9); }
      put(task.console, lamp(0.05, -0.36, 1.49, -0.18), 2.1); put(task.breaker, lamp(0.05, 0.3, 1.66, 0.2, true), 2);
      this.lever = model("lever", accent); this.lever.position.set(0.3, 1.18, 0.23); this.lever.rotation.x = 0.25; at.get(task.breaker)!.add(this.lever);
      this.zone = own(new THREE.Mesh(new THREE.CircleGeometry(ReactorTask.BLAST, 56), flat(bad(), 0))); this.blast = own(new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 56), flat(0xffd08a, 0)));
      for (const m of [this.zone, this.blast]) { m.rotation.x = -Math.PI / 2; m.position.set(task.at.x, m === this.zone ? 0.045 : 0.6, task.at.z); this.g.add(m); }
    }
    if (task instanceof HackTask) { put(task.at, lamp(0.05, -0.36, 1.49, -0.18), HackTask.R); for (const r of task.relays) put(r, lamp(0.05, 0.12, 1.37, -0.05), 1.9); }
    if (task instanceof HuntTask) {
      this.dome = own(new THREE.Mesh(new THREE.SphereGeometry(1.35, 24, 14), new THREE.MeshBasicMaterial({ color: 0xff7a4a, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
      this.mark = own(new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshBasicMaterial({ color: bad(), depthTest: false, transparent: true, opacity: 0.9 }))); this.mark.renderOrder = 10; this.g.add(this.dome, this.mark);
    }
  }
  private ring(key: unknown, r: number, x: number, z: number) { const q = new Ring(r, x, z); this.rings.set(key, q); this.g.add(q.g); }
  /** Flechas pintadas en el suelo por donde pasará el carro. */
  private route(task: EscortTask) {
    const n = Math.min(80, Math.floor(task.len / 1.6)); if (n < 1) return;
    const s = new THREE.Shape([new THREE.Vector2(-0.28, -0.12), new THREE.Vector2(0, 0.16), new THREE.Vector2(0.28, -0.12), new THREE.Vector2(0.28, 0.04), new THREE.Vector2(0, 0.32), new THREE.Vector2(-0.28, 0.04)]);
    const im = new THREE.InstancedMesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI), flat(ok(), 0.5), n), o = new THREE.Object3D(), was = task.s;
    for (let i = 0; i < n; i++) { task.s = 1.6 * (i + 0.5); const p = task.at; o.position.set(p.x, 0.035, p.z); o.rotation.y = p.yaw; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    task.s = was; im.frustumCulled = false; this.g.add((this.arrows = own(im)));
  }
  private light(key: unknown, color: number, blink = 0) { const l = this.lamps.get(key); if (l) l.material.color.setHex(color).multiplyScalar(blink && settings.reduceFlash ? 0.75 + 0.25 * Math.sin(this.t * 3) : blink && Math.sin(this.t * blink) < 0 ? 0.25 : 1); }
  /** `target`: posición del objetivo de la caza y su altura. */
  update(dt: number, target?: { x: number; y: number; z: number; top: number } | null) {
    this.t += dt; const k = this.task;
    if (k instanceof EscortTask && this.cart) {
      const p = k.at, c = this.cart; c.position.set(p.x, k.moving ? Math.sin(this.t * 31) * 0.006 : 0, p.z);
      const d = Math.atan2(Math.sin(p.yaw - c.rotation.y), Math.cos(p.yaw - c.rotation.y)); c.rotation.y += this.t < 0.1 ? d : d * Math.min(1, dt * 6); c.rotation.z = k.down ? 0.07 : 0;
      this.light("cart", k.down ? bad() : k.moving ? ok() : warn(), k.down ? 9 : k.moving ? 0 : 4); for (const s of [-1, 1]) this.light(`d${s}`, GO, 3);
      const r = this.rings.get("cart")!; r.g.position.set(p.x, 0.05, p.z); r.set(k.down ? k.fix / EscortTask.FIX : k.body.hp / k.body.max, k.down ? bad() : k.body.hp < k.body.max * 0.35 ? warn() : GO);
    }
    if (k instanceof DefendTask) {
      const s = k.spots[0]; this.light(s, k.down ? bad() : k.inside ? ok() : warn(), k.down ? 9 : k.inside ? 0 : 4);
      this.rings.get(s)!.set(k.down ? k.fix / DefendTask.FIX : k.body.hp / k.body.max, k.down ? bad() : k.body.hp < k.body.max * 0.35 ? warn() : GO); this.rings.get("zone")!.set(0, k.inside ? ok() : warn());
      this.waves.forEach((w, i) => { const a = (this.t * 0.6 + i / 3) % 1; w.scale.setScalar(0.3 + a * 3.2); w.material.opacity = k.down || !k.inside ? 0 : (1 - a) * 0.5; });
    }
    if (k instanceof ReactorTask) {
      k.valves.forEach((v, i) => { this.wheels[i].rotation.z = -v.k * Math.PI * 3; this.light(v.at, v.k >= 1 ? ok() : warn(), v.k >= 1 ? 0 : 5); this.rings.get(v.at)!.set(v.k, GO, v.k < 1); });
      const ph = k.phase; this.light(k.console, k.rods >= 1 ? ok() : ph === "rods" ? warn() : 0x35505a, ph === "rods" ? 5 : 0); this.rings.get(k.console)!.set(k.rods, GO, ph === "rods");
      this.light(k.breaker, ph === "trip" ? warn() : 0x35505a, ph === "trip" ? 7 : 0); this.rings.get(k.breaker)!.set(k.trip, GO, ph === "trip" && k.status === "run");
      if (this.lever) this.lever.rotation.x = 0.25 + Math.min(1, k.trip) * 2.4; if (this.rods) this.rods.position.y = 2.95 - 0.42 * k.rods;
      const off = k.status === "done", hot = k.warn > 0 ? 0.7 + 0.3 * Math.sin(this.t * 24) : k.heat;
      this.window!.material.color.setRGB(0.25 + 0.95 * hot, 0.42 + 0.3 * Math.sin(Math.min(1, hot * 1.3) * Math.PI), 0.55 * (1 - hot)).multiplyScalar(off ? 0.12 : 0.75 + 0.12 * Math.sin(this.t * (3 + hot * 9)));
      this.zone!.material.opacity = k.warn > 0 ? 0.1 + 0.16 * (Math.sin(this.t * 16) > 0 ? 1 : 0.4) : 0;
      if (this.blastT > 0) { this.blastT = Math.max(0, this.blastT - dt * 1.7); this.blast!.scale.setScalar(0.5 + (1 - this.blastT) * ReactorTask.BLAST); }
      this.blast!.material.opacity = this.blastT * 0.9;
    }
    if (k instanceof HackTask) {
      this.light(k.at, k.cut >= 0 ? bad() : k.on ? ok() : warn(), k.on ? 0 : 5); this.rings.get(k.at)!.set(k.prog / k.hold, k.cut >= 0 ? bad() : k.inside ? GO : warn());
      k.relays.forEach((r, i) => { const cut = k.cut === i; this.light(r, cut ? bad() : ok(), cut ? 8 : 0); this.rings.get(r)!.set(k.fix / HackTask.FIX, warn(), cut); });
    }
    if (k instanceof HuntTask) {
      const on = !!target && k.status === "run"; this.mark!.visible = on; this.dome!.visible = on && k.shielded; if (!target) return;
      this.mark!.position.set(target.x, target.y + target.top + 0.65 + Math.sin(this.t * 3) * 0.06, target.z); this.mark!.rotation.y = this.t * 2;
      this.dome!.position.set(target.x, target.y + target.top * 0.52, target.z); this.dome!.scale.setScalar(target.top / 2); this.dome!.material.opacity = 0.16 + 0.05 * Math.sin(this.t * 5);
    }
  }
  burst() { this.blastT = 1; }
  /** Objetivo resuelto: la máquina se queda, con sus pilotos en el estado final, y se van aros, flechas y marcas. */
  settle() {
    this.update(0, null); for (const r of this.rings.values()) r.g.visible = false; for (const w of this.waves) w.visible = false;
    for (const m of [this.zone, this.blast, this.dome, this.mark, this.arrows]) if (m) m.visible = false;
  }
}
