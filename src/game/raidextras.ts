// Sala secreta, atajo y reto de un mapa (secretplan.ts decide dónde): los construye, los mueve y atiende al jugador. raid.ts
// solo abre el hueco en la pared, aparta el atrezo de la franja y llama a update(). Sin luces reales: la luz que se cuela
// por las juntas es emisiva.
import * as THREE from "three";
import { secretSound } from "./audio";
import { Dare, setupDare, type DareEvent } from "./dares";
import type { DoorLane } from "./doorclip";
import { Gate } from "./gates";
import { segmentBlocked } from "./projblock";
import { PROP_DEFS } from "./props/catalog";
import { mergeStatic } from "./merge";
import { coverMeshes, propGroup } from "./props/mesh";
import { propSolidBox, type PropInstance } from "./props/place";
import { dareParts, flankParts, plateParts, secretLook, type SecretLook } from "./props/secretparts";
import { breakerParts, leverParts } from "./props/taskparts";
import { rng, type DoorSide, type RaidMap, type RaidRoom } from "./raidgen";
import { RoomGrid } from "./roomgrid";
import { SECRET_H, SECRET_ROOM_H, SECRET_W, secretAt, secretChest, secretLane, secretOuter, type MapExtras, type Rect } from "./secretplan";
import type { ThemeKit, ThemeWorld } from "./themes/kit";

export interface ExtrasHost {
  map: RaidMap; kit: ThemeKit; world: ThemeWorld; accent: number; group: THREE.Group; ceiling: THREE.Material;
  boxes: THREE.Box3[]; colliders: THREE.Box3[]; shootables: THREE.Object3D[]; chest(at: THREE.Vector3, accent: number): THREE.Group;
  say(key: string, p?: Record<string, string | number>): void; sound(ev: "step" | "alarm" | "burst" | "done" | "fail", at: THREE.Vector3): void; prize(at: THREE.Vector3): void;
}
/** Lo que el juego enseña junto al punto de mira: `use` = con la tecla de usar; si no, es solo un aviso. */
export interface ExtraPrompt { key: string; use: boolean }
/** Segundos: mecanismo, sacudida, pausa y recorrido de la puerta secreta. */
export const SECRET_T = { trigger: 0.45, shake: 0.4, rest: 0.25, move: 1.9 } as const;
const T_START = SECRET_T.trigger + SECRET_T.shake + SECRET_T.rest, T_END = T_START + SECRET_T.move;
/** Recorrido 0→1: arranca con esfuerzo, coge velocidad, frena y da un golpe corto contra el tope. */
export function secretTravel(t: number): number {
  const u = (t - T_START) / SECRET_T.move; if (u <= 0) return 0;
  if (u >= 1) return 1 - 0.012 * Math.exp(-(u - 1) * 18) * Math.abs(Math.sin((u - 1) * 40));
  return u * u * (3 - 2 * u) * (0.82 + 0.18 * u);
}
const NOBLOCK = new THREE.MeshBasicMaterial({ visible: false }); NOBLOCK.userData.shared = true;
const still = <T extends THREE.Object3D>(o: T): T => { o.traverse((m) => { m.userData.noMerge = true; }); return o; };
const COLORS = [0xff5a4a, 0xffc83a, 0x4ad8ff, 0x8aff7a];

/** Sonda de la fase de extras de buildMap (solo medición, tools/extras-costes.ts): apagada por defecto;
 *  encendida separa buildSecret/buildShortcut/buildDare dentro de build(), sin tocar el resultado. */
export const extrasProbe = {
  on: false,
  secretMs: 0, shortcutMs: 0, dareMs: 0, extrasMs: 0,
  secretCalls: 0, shortcutCalls: 0, dareCalls: 0,
  secretChildren: 0, shortcutChildren: 0, dareChildren: 0,
  reset() { this.secretMs = this.shortcutMs = this.dareMs = this.extrasMs = 0; this.secretCalls = this.shortcutCalls = this.dareCalls = this.secretChildren = this.shortcutChildren = this.dareChildren = 0; },
};

export class RaidExtras {
  /** Cofre de la secreta (raid.ts lo abre como a los demás, pero solo con la puerta abierta). */ chest?: THREE.Group;
  /** Grupos con movimiento: no se funden con lo estático. */ readonly keep: THREE.Object3D[] = [];
  private h!: ExtrasHost;
  private look!: SecretLook; private leaf = new THREE.Group(); private move = new THREE.Group(); private leafBox: THREE.Box3 | null = null; private leafHit: THREE.Mesh | null = null; private trigHit: THREE.Mesh | null = null;
  private seam: THREE.MeshBasicMaterial | null = null; private spill: THREE.MeshBasicMaterial | null = null; private dust: THREE.Points | null = null; private trigAt = new THREE.Vector3(); private doorAt = new THREE.Vector3();
  private t = 0; private openT = -1; private knock = 4; private hinted = false; private slammed = false;
  private gate: Gate | null = null; private gateBox: THREE.Box3 | null = null; private gateHit: THREE.Mesh | null = null; private lever: THREE.Group | null = null; private leverAt = new THREE.Vector3(); private gateT = -1;
  dare: Dare | null = null; private dareAt = new THREE.Vector3(); private plates: { g: THREE.Group; hit: THREE.Mesh; lamp: THREE.MeshBasicMaterial; flash: number }[] = []; private beacon: THREE.Group | null = null; private arrow: THREE.Mesh | null = null; private inner: THREE.Group | null = null; private view = new THREE.Vector3(0, 0, -1); private dareLamp: THREE.MeshBasicMaterial | null = null; private dareSaid = false;
  constructor(readonly plan: MapExtras) {}

  // ---------- Mientras raid.ts levanta las salas ----------
  /** Hueco en una pared: de dónde a dónde (respecto al centro de la sala) y alto. */
  hole(room: RaidRoom, side: DoorSide): [number, number, number] | null {
    const s = this.plan.secret; if (!s || s.host !== room.i || s.side !== side) return null;
    const t = s.ox ? s.z - room.cz : s.x - room.cx; return [t - SECRET_W / 2, t + SECRET_W / 2, SECRET_H];
  }
  /** Franjas que el kit del tema no puede ocupar: delante de la puerta y el cajón de fuera. */
  lanes(room: RaidRoom): DoorLane[] {
    const s = this.plan.secret; if (!s || s.host !== room.i) return [];
    const alongX = !s.ox, l = secretLane(s), o = secretOuter(s); return [{ ...l, alongX }, { ...o, alongX }];
  }
  /** La sala con la franja marcada como recorte, para que atrezo y columnas la dejen libre. */
  notched(room: RaidRoom): RaidRoom {
    const s = this.plan.secret; if (!s || s.host !== room.i) return room;
    const l = secretLane(s); return { ...room, covers: [...room.covers, { x: (l.x0 + l.x1) / 2, z: (l.z0 + l.z1) / 2, w: l.x1 - l.x0, d: l.z1 - l.z0, h: 0.02, kind: "notch" }] };
  }
  /** Quita lo que el kit haya puesto a mano (sin pasar por el recorte de cajas) en la franja. `from` = primer hijo que mirar. */
  sweep(room: RaidRoom, g: THREE.Group, O: THREE.Vector3, from: number) {
    const s = this.plan.secret; if (!s || s.host !== room.i) return;
    const l = secretLane(s), o = secretOuter(s), b = new THREE.Box3(), size = new THREE.Vector3(), zones = [l, o].map((q) => new THREE.Box3(new THREE.Vector3(O.x + q.x0 + 0.06, 0.13, O.z + q.z0 + 0.06), new THREE.Vector3(O.x + q.x1 - 0.06, SECRET_H - 0.06, O.z + q.z1 - 0.06)));
    const ax = s.ox ? "z" : "x", lo = zones[0].min[ax], hi = zones[0].max[ax];
    for (const c of g.children.slice(from)) {
      if ((c as THREE.InstancedMesh).isInstancedMesh) continue;
      c.updateMatrixWorld(true); b.setFromObject(c); if (b.isEmpty() || !zones.some((z) => z.intersectsBox(b))) continue;
      const len = b.getSize(size)[ax], m = c as THREE.Mesh; g.remove(c);
      // Tuberías y bandejas a lo largo de toda la pared: se parten en dos en vez de quitarse
      if (m.isMesh && len > 6 && Math.abs((b.min[ax] + b.max[ax]) / 2 - c.position[ax]) < 0.05) {
        const dir = new THREE.Vector3(ax === "x" ? 1 : 0, 0, ax === "z" ? 1 : 0).applyQuaternion(c.quaternion.clone().invert()), k = (["x", "y", "z"] as const).reduce((p, q) => (Math.abs(dir[q]) > Math.abs(dir[p]) ? q : p));
        for (const [u0, u1] of [[b.min[ax], lo], [hi, b.max[ax]]]) if (u1 - u0 > 0.1) { const q = m.clone(); q.scale[k] *= (u1 - u0) / len; q.position[ax] = (u0 + u1) / 2; g.add(q); }
      } else c.traverse((q) => (q as THREE.Mesh).geometry?.dispose());
    }
  }

  // ---------- Construcción ----------
  build(h: ExtrasHost) {
    this.h = h;
    const ex0 = extrasProbe.on ? performance.now() : 0; let exL = ex0;
    const exMark = (k: "secretMs" | "shortcutMs" | "dareMs") => { if (extrasProbe.on) { const t = performance.now(); extrasProbe[k] += t - exL; exL = t; } };
    let kids = h.group.children.length;
    if (this.plan.secret) this.buildSecret();
    if (extrasProbe.on) { extrasProbe.secretChildren += h.group.children.length - kids; kids = h.group.children.length; if (this.plan.secret) extrasProbe.secretCalls++; }
    exMark("secretMs");
    if (this.plan.shortcut) this.buildShortcut();
    if (extrasProbe.on) { extrasProbe.shortcutChildren += h.group.children.length - kids; kids = h.group.children.length; if (this.plan.shortcut) extrasProbe.shortcutCalls++; }
    exMark("shortcutMs");
    if (this.plan.dare) this.buildDare();
    exMark("dareMs");
    if (extrasProbe.on) { extrasProbe.dareChildren += h.group.children.length - kids; if (this.plan.dare) extrasProbe.dareCalls++; extrasProbe.extrasMs += performance.now() - ex0; }
  }
  private box(r: Rect, y0: number, y1: number) { const O = this.h.world.O, b = new THREE.Box3(new THREE.Vector3(O.x + r.x0, y0, O.z + r.z0), new THREE.Vector3(O.x + r.x1, y1, O.z + r.z1)); this.h.boxes.push(b); this.h.colliders.push(b); return b; }
  private hitMesh(w: number, hh: number, d: number, parent: THREE.Object3D, x: number, y: number, z: number, shot?: () => void) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), NOBLOCK); m.position.set(x, y, z); m.userData.noMerge = true; if (shot) m.userData.onShot = shot; parent.add(m); this.h.shootables.push(m); return m; }
  private drop(b: THREE.Box3 | null, m: THREE.Object3D | null) { const { colliders, shootables } = this.h; if (b) { const i = colliders.indexOf(b); if (i >= 0) colliders.splice(i, 1); } if (m) { const i = shootables.indexOf(m); if (i >= 0) shootables.splice(i, 1); } }

  private buildSecret() {
    const s = this.plan.secret!, { world, kit, group, map } = this.h, O = world.O, L = (this.look = secretLook(map.theme)), host = map.rooms[s.host], sky = !!kit.openSky;
    const H = SECRET_ROOM_H, u0 = s.shift - s.w / 2, u1 = s.shift + s.w / 2, v1 = 1 + s.d, variants = Math.max(1, kit.wallVariants), wv = host.i % variants;
    const wall = (ua: number, ub: number, va: number, vb: number, y0: number, y1: number, v = wv, solid = true) => { const a = secretAt(s, ua, va), b = secretAt(s, ub, vb), wx = Math.abs(a.x - b.x), wz = Math.abs(a.z - b.z); return world.box(wx, y1 - y0, wz, (a.x + b.x) / 2, (y0 + y1) / 2, (a.z + b.z) / 2, kit.wall(v, Math.max(wx, wz), y1 - y0), solid); };
    // Cajón: laterales, fondo, suelo y techo. En los temas de petos, además, la fachada y la cubierta
    const top = sky ? H + 0.35 : H + 0.1;
    wall(u0 - 1, u0, 1, v1 + 1, 0, top); wall(u1, u1 + 1, 1, v1 + 1, 0, top); wall(u0, u1, v1, v1 + 1, 0, top);
    const c = secretAt(s, s.shift, 1 + s.d / 2), door = secretAt(s, 0, 0.5), along = !s.ox, W = along ? s.w : s.d, D = along ? s.d : s.w;
    world.plane(W, D, c.x, 0.004, c.z, kit.floor(0, W, D)); world.plane(along ? SECRET_W : 1, along ? 1 : SECRET_W, door.x, 0.004, door.z, kit.floor(0, along ? SECRET_W : 1, along ? 1 : SECRET_W));
    if (sky) {
      const p = kit.parapet ?? 0; wall(u0 - 1, -SECRET_W / 2, 0, 1, p, top); wall(SECRET_W / 2, u1 + 1, 0, 1, p, top); wall(-SECRET_W / 2, SECRET_W / 2, 0, 1, SECRET_H, top);
      const r = secretOuter(s); world.box(r.x1 - r.x0 + 0.16, 0.14, r.z1 - r.z0 + 0.16, (r.x0 + r.x1) / 2, top + 0.07, (r.z0 + r.z1) / 2, kit.wall(wv, W, 0.4)); // (albardilla: la cubierta)
      world.plane(W, D, c.x, H, c.z, kit.wall(wv, W, D), false);
    } else world.plane(W + 0.02, D + 0.02, c.x, H, c.z, this.h.ceiling, false);
    // Marco local: +Z hacia la sala, X a lo largo de la pared
    const g = new THREE.Group(); g.position.set(O.x + s.x, 0, O.z + s.z); g.rotation.y = Math.atan2(-s.ox, -s.oz); group.add(g);
    const k = s.side === "s" || s.side === "e" ? 1 : -1, tx = k * s.hand * 1.55, local = (x: number, y: number, z: number) => { const p = secretAt(s, k * x, -z); return new THREE.Vector3(O.x + p.x, y, O.z + p.z); };
    const put = (parts: Parameters<typeof coverMeshes>[0], x = 0, y = 0, z = 0, parent: THREE.Object3D = g) => { const q = new THREE.Group(); q.position.set(x, y, z); q.add(...coverMeshes(parts, this.h.accent)); parent.add(q); return q; };
    put(L.frame); put(flankParts(), -tx * 1.02); put(L.trigger, tx, L.y); put(L.link(-Math.sign(tx) * (Math.abs(tx) - 0.92)), tx, L.y);
    this.move = still(put(L.move, tx + L.at[0], L.y + L.at[1], L.at[2])); this.leaf = still(put(L.leaf)); this.keep.push(this.move, this.leaf);
    this.trigAt = local(tx, L.y, 0.2); this.doorAt = local(0, 1.2, 0);
    // Colisión: la hoja cerrada (colisionador y tope de balas) y el mecanismo si se dispara
    const jamb = secretAt(s, -SECRET_W / 2, 0), jam2 = secretAt(s, SECRET_W / 2, 0.35);
    this.leafBox = this.box({ x0: Math.min(jamb.x, jam2.x), x1: Math.max(jamb.x, jam2.x), z0: Math.min(jamb.z, jam2.z), z1: Math.max(jamb.z, jam2.z) }, 0, SECRET_H);
    this.leafHit = this.hitMesh(SECRET_W, SECRET_H, 0.2, g, 0, SECRET_H / 2, -0.12);
    if (s.act === "shoot") this.trigHit = this.hitMesh(0.62, 0.7, 0.4, g, tx + L.at[0] * 0.5, L.y + (L.anim === "tilt" ? 0 : L.at[1]), L.at[2] - 0.05, () => this.fire());
    // La luz de dentro se cuela por las juntas y por debajo
    const seam = (this.seam = new THREE.MeshBasicMaterial({ color: L.glow, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })), bars: THREE.Mesh[] = [];
    for (const [w, hh, x, y] of [[0.022, 2.46, -0.846, 1.25], [0.022, 2.46, 0.846, 1.25], [1.69, 0.02, 0, 2.49], [1.69, 0.03, 0, 0.02]] as const) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, 0.02), seam); m.position.set(x, y, 0.028); bars.push(m); }
    const fan = document.createElement("canvas"); fan.width = fan.height = 32; const cx = fan.getContext("2d")!; const gr = cx.createLinearGradient(0, 0, 0, 32);
    if (gr && typeof gr.addColorStop === "function") { gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.3, "#5a5a5a"); gr.addColorStop(1, "#000000"); cx.fillStyle = gr; } cx.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(fan); this.spill = new THREE.MeshBasicMaterial({ map: tex, color: L.glow, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1), this.spill); sp.rotation.x = -Math.PI / 2; sp.position.set(0, 0.018, 0.5); sp.renderOrder = 2; bars.push(sp);
    for (const m of bars) { m.userData.noMerge = m.userData.noBlock = true; g.add(m); }
    // Polvo que suelta al moverse
    const n = 46, pos = new Float32Array(n * 3), r = rng(map.seed ^ 0x51ab); for (let i = 0; i < n; i++) pos.set([(r() - 0.5) * 1.8, i % 3 ? r() * 0.3 : 2.3 + r() * 0.3, 0.05 + r() * 0.35], i * 3);
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); this.dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xcfc6b4, size: 0.05, transparent: true, opacity: 0, depthWrite: false })); this.dust.visible = false; g.add(this.dust);
    // Dentro: una tira de luz, el cofre al fondo y el escondite de alguien pegado a los lados
    // (con la puerta cerrada no se pinta: nadie lo ve)
    const inner = (this.inner = new THREE.Group()); g.add(inner); this.keep.push(inner);
    const cm = s.shift * k, strip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(L.glow).multiplyScalar(0.85) })); strip.position.set(cm, H - 0.04, -1 - s.d / 2); strip.userData.noMerge = true; inner.add(strip);
    put([{ shape: "box", role: "dark", w: 2.0, h: 0.05, d: 0.34, x: 0, y: 0, z: 0, c: 0.01 }], cm, H - 0.02, -1 - s.d / 2, inner);
    put([-1, 1].flatMap((q) => [{ shape: "box" as const, role: "dark" as const, w: 0.05, h: 0.14, d: s.d - 0.1, x: q * (s.w / 2 - 0.03), y: 0.07, z: 0, c: 0.008 }, { shape: "box" as const, role: "metal" as const, w: 0.12, h: H - 0.1, d: 0.16, x: q * (s.w / 2 - 0.06), y: H / 2, z: s.d / 2 - 0.12, c: 0.02 }, { shape: "cyl" as const, role: "pipe" as const, r: 0.05, h: s.d - 0.2, x: q * (s.w / 2 - 0.1), y: H - 0.24, z: 0, rot: [Math.PI / 2, 0, 0] as [number, number, number], seg: 10 }]), cm, 0, -1 - s.d / 2, inner);
    put([0, 1, 2, 3, 4, 5].map((i) => ({ shape: "box" as const, role: i % 2 ? "paper" as const : "cloth" as const, w: 0.3 + (i % 3) * 0.08, h: 0.24 + (i % 2) * 0.12, d: 0.008, x: -1.35 + i * 0.52, y: 1.75 + ((i * 7) % 3) * 0.16, z: 0.01, c: 0, rot: [0, 0, ((i * 5) % 7 - 3) * 0.03] as [number, number, number] })), cm, 0, -0.985 - s.d + 0.004, inner);
    const inst: PropInstance[] = []; for (const [i, id] of L.inside.entries()) {
      const q = i ? 1 : -1, def = PROP_DEFS[id], p = secretAt(s, s.shift + q * (s.w / 2 - def.d / 2 - 0.12), 1 + s.d * 0.62), yaw = Math.atan2(along ? -q : 0, along ? 0 : -q); // (de espaldas a la pared lateral)
      inst.push({ id, variant: 0, x: p.x, z: p.z, rot: yaw });
      const b = propSolidBox(id, p.x, p.z, yaw); if (b) this.box(b, b.y0, b.y1);
    }
    const pg2 = propGroup(inst, this.h.accent); pg2.position.set(O.x, 0, O.z); g.updateMatrixWorld(true); group.updateMatrixWorld(true); inner.attach(pg2); mergeStatic(inner); inner.visible = false;
    const at = secretChest(s); this.chest = this.h.chest(new THREE.Vector3(O.x + at.x, 0, O.z + at.z), 0xffd040); this.chest.rotation.y = g.rotation.y; this.chest.userData.locked = true; this.chest.visible = false; this.keep.push(this.chest);
  }

  private buildShortcut() {
    const c = this.plan.shortcut!, { world, kit, group } = this.h, O = world.O, x = O.x + c.x, z = O.z + c.z, W = c.corridor.width;
    const gate = (this.gate = new Gate(W, true)); gate.group.position.set(x, 0, z); if (!c.alongZ) gate.group.rotation.y = Math.PI / 2;
    gate.set("closed"); for (let i = 0; i < 12; i++) gate.update(0.1); group.add(gate.group);
    const half = W / 2 + (kit.openSky ? 1.2 : 0), r = c.alongZ ? { x0: c.x - half, x1: c.x + half, z0: c.z - 0.2, z1: c.z + 0.2 } : { x0: c.x - 0.2, x1: c.x + 0.2, z0: c.z - half, z1: c.z + half };
    this.gateBox = this.box(r, 0, 4.2); this.gateHit = this.hitMesh(r.x1 - r.x0, 4.2, r.z1 - r.z0, group, x, 2.1, z);
    if (kit.openSky) for (const s of [-1, 1]) world.box(c.alongZ ? 1.2 : 0.5, 4.2, c.alongZ ? 0.5 : 1.2, c.x + (c.alongZ ? s * (W / 2 + 0.6) : 0), 2.1, c.z + (c.alongZ ? 0 : s * (W / 2 + 0.6)), kit.wall(0, 1.2, 4.2)); // (con petos bajos: el muro que la sujeta)
    // Cuadro con palanca en la pared, del lado de dentro
    const g = new THREE.Group(), u = 1.5 * c.dir, v = -W / 2 + 0.3; g.position.set(x + (c.alongZ ? v : u), 0, z + (c.alongZ ? u : v)); g.rotation.y = c.alongZ ? Math.PI / 2 : 0;
    g.add(...coverMeshes(breakerParts(), this.h.accent)); const l = (this.lever = still(new THREE.Group())); l.add(...coverMeshes(leverParts(), this.h.accent)); still(l); l.position.set(0.3, 1.18, 0.23); l.rotation.x = 0.25; g.add(l); this.keep.push(l); group.add(g);
    const q = { x: c.x + (c.alongZ ? v : u), z: c.z + (c.alongZ ? u : v) }, hw = c.alongZ ? 0.24 : 0.42, hd = c.alongZ ? 0.42 : 0.24; this.box({ x0: q.x - hw, x1: q.x + hw, z0: q.z - hd, z1: q.z + hd }, 0, 1.85);
    this.leverAt.set(O.x + q.x + (c.alongZ ? 0.3 : 0), 1.2, O.z + q.z + (c.alongZ ? 0 : 0.3));
  }

  private buildDare() {
    const p = this.plan.dare!, { map, colliders, world, group } = this.h, O = world.O, r = map.rooms[p.room], rnd = rng((map.seed ^ 0x77d1c3) >>> 0), hx = r.w / 2 - 0.8, hz = r.d / 2 - 0.8, cx = O.x + r.cx, cz = O.z + r.cz;
    const flat = (c: { x: number; z: number; w: number; d: number }, m = 0) => ({ x0: O.x + c.x - c.w / 2 - m, x1: O.x + c.x + c.w / 2 + m, z0: O.z + c.z - c.d / 2 - m, z1: O.z + c.z + c.d / 2 + m });
    // (pilares y estantes que el tema dibuja sin colisión también cuentan; fosos e impulsores no se pisan)
    const avoid = r.covers.filter((c) => (c.y ?? 0) < 1.9 && c.kind !== "notch" || c.kind === "hazard" || c.kind === "pad").map((c) => flat(c, c.kind === "pillar" || c.kind === "rack" ? 0.35 : 0)), secret = this.plan.secret?.host === r.i ? [secretLane(this.plan.secret)].map((q) => ({ x0: O.x + q.x0, x1: O.x + q.x1, z0: O.z + q.z0, z1: O.z + q.z1 })) : [];
    const lanes = map.corridors.filter((c) => c.a === r.i || c.b === r.i).length ? [{ x0: cx - 2.2, x1: cx + 2.2, z0: cz - r.d, z1: cz + r.d }, { x0: cx - r.w, x1: cx + r.w, z0: cz - 2.2, z1: cz + 2.2 }] : [];
    const grid = new RoomGrid({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz }, colliders, this.doorSeeds(r), { avoid }), near = colliders.filter((b) => b.max.x > cx - hx && b.min.x < cx + hx && b.max.z > cz - hz && b.min.z < cz + hz), A = new THREE.Vector3(), B = new THREE.Vector3();
    const sees = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => !segmentBlocked(A.set(a.x, a.y, a.z), B.set(b.x, b.y, b.z), near);
    const set = setupDare(p.kind, grid, { x: cx, z: cz }, rnd, sees, [...lanes, ...secret]) ?? setupDare(p.kind, grid, { x: cx, z: cz }, rnd, sees, secret);
    if (!set) { this.plan.dare = null; return; }
    p.kind = set.kind; this.dare = new Dare(set, rnd); this.dareAt.set(set.x, 1, set.z);
    const post = new THREE.Group(); post.position.set(set.x, 0, set.z); post.rotation.y = Math.atan2(set.x - cx, set.z - cz); // (la pantalla da la espalda al centro: al usarla tienes la prueba delante)
    post.add(...coverMeshes(dareParts(), this.h.accent));
    this.dareLamp = new THREE.MeshBasicMaterial({ color: 0x5a6a74 }); const lamp = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 6, 28), this.dareLamp); lamp.rotation.x = Math.PI / 2; lamp.position.y = 0.095; lamp.userData.noMerge = true; post.add(lamp); group.add(post);
    const b = new THREE.Box3(new THREE.Vector3(set.x - 0.3, 0, set.z - 0.3), new THREE.Vector3(set.x + 0.3, 1.3, set.z + 0.3)); this.h.boxes.push(b); colliders.push(b);
    if (set.kind === "run") {
      const g = (this.beacon = new THREE.Group()), m = new THREE.MeshBasicMaterial({ color: this.h.accent, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }), a = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.95, 32), m); a.rotation.x = -Math.PI / 2; a.position.y = 0.04;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.9, 1.8, 24, 1, true), new THREE.MeshBasicMaterial({ color: this.h.accent, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); col.position.y = 0.9;
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0xffffff })); tip.position.y = 1.7; g.add(a, col, tip); still(g); g.visible = false; group.add(g); this.keep.push(g);
      // Flecha en el suelo, delante de ti, que apunta a la baliza que toca (la dirección de la vista la da la propia cámara al pintarla)
      const sh = new THREE.Shape([[0, 0.42], [0.3, 0.02], [0.12, 0.02], [0.12, -0.36], [-0.12, -0.36], [-0.12, 0.02], [-0.3, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
      const ar = (this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false, depthWrite: false })));
      ar.userData.noMerge = true; ar.renderOrder = 5; ar.frustumCulled = false; ar.visible = false; ar.raycast = () => {}; ar.onBeforeRender = (_r, _s, cam) => { cam.getWorldDirection(this.view); }; group.add(ar); this.keep.push(ar);
    } else for (const [i, sp] of set.spots.entries()) {
      const g = new THREE.Group(); g.position.set(sp.x, sp.y, sp.z); g.rotation.y = Math.atan2(set.x - sp.x, set.z - sp.z); g.add(...coverMeshes(plateParts(), this.h.accent));
      const lampM = new THREE.MeshBasicMaterial({ color: 0x222a30 }), face = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 6).rotateX(Math.PI / 2), lampM); face.position.z = 0.03; g.add(face);
      // (memoria: además del color, cada placa lleva de una a cuatro muescas)
      if (set.kind === "echo") for (let n = 0; n <= i; n++) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.012), new THREE.MeshBasicMaterial({ color: 0x05080a })); q.position.set((n - i / 2) * 0.065, 0, 0.046); g.add(q); }
      still(g); g.visible = false; group.add(g); this.keep.push(g);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.16), NOBLOCK); hit.userData.noMerge = true; hit.userData.onShot = () => this.play(this.dare!.shoot(i), i); g.add(hit); this.plates.push({ g, hit, lamp: lampM, flash: 0 });
    }
  }
  private doorSeeds(r: RaidRoom) { const O = this.h.world.O; return this.h.map.corridors.flatMap((c) => { if (c.a !== r.i && c.b !== r.i) return []; const o = this.h.map.rooms[c.a === r.i ? c.b : c.a], s = c.bend && c.sides ? c.sides[c.a === r.i ? 0 : 1] : null, dx = o.cx - r.cx, dz = o.cz - r.cz, x = s ? (s === "e" ? 1 : s === "w" ? -1 : 0) : Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : 0, z = s ? (s === "n" ? 1 : s === "s" ? -1 : 0) : x ? 0 : Math.sign(dz); return [{ x: O.x + r.cx + x * (r.w / 2 - 1.6), z: O.z + r.cz + z * (r.d / 2 - 1.6) }]; }); }

  // ---------- En marcha ----------
  /** Acciona el mecanismo de la secreta. */
  fire() { if (this.openT >= 0 || !this.plan.secret) return; this.openT = 0; this.inner!.visible = this.chest!.visible = true; this.drop(null, this.trigHit); secretSound("trigger", 0); }
  get secretOpen() { return !!this.plan.secret?.open; }
  get gateOpen() { return !!this.plan.shortcut?.corridor.open; }
  private pull() { if (this.gateT >= 0) return; this.gateT = 0; }
  private play(ev: DareEvent[], i = -1) {
    for (const e of ev) {
      if (e === "go") { this.h.say(`da.${this.dare!.set.kind}.start`); this.h.sound("alarm", this.dareAt); for (const p of this.plates) if (!this.h.shootables.includes(p.hit)) this.h.shootables.push(p.hit); }
      else if (e === "hit") { if (this.plates[i]) this.plates[i].flash = 0.25; this.h.sound("step", this.dareAt); }
      else if (e === "light") secretSound("knock", 6);
      else if (e === "miss") { secretSound("dull", 3); if (this.dare!.set.kind === "echo") this.h.say("da.echo.again"); }
      else if (e === "win") { this.h.say("da.win"); this.h.sound("done", this.dareAt); this.h.prize(this.dareAt.clone().setY(1.2)); this.clearPlates(); }
      else { this.h.say("da.lose"); secretSound("dull", 1); this.clearPlates(); }
    }
  }
  private clearPlates() { for (const p of this.plates) this.drop(null, p.hit); }

  /** `clear(i)` = la sala ya está despejada (el reto solo se ofrece entonces); `here` = sala en la que está el jugador. */
  update(dt: number, p: THREE.Vector3, here: number | null, clear: (i: number) => boolean) {
    this.t += dt; if (this.plan.secret) this.tickSecret(dt, p, here); if (this.gate) this.tickGate(dt, p); if (this.dare) this.tickDare(dt, p, here, clear);
  }
  private tickSecret(dt: number, p: THREE.Vector3, here: number | null) {
    const s = this.plan.secret!, L = this.look, dist = Math.hypot(p.x - this.doorAt.x, p.z - this.doorAt.z), pulse = 0.5 + 0.5 * Math.sin(this.t * 1.7);
    if (this.openT < 0) {
      this.seam!.opacity = 0.42 + 0.3 * pulse; this.spill!.opacity = 0.2 + 0.16 * pulse; this.idle(L, pulse);
      if (here === s.host) {
        if (!this.hinted && dist < 9) { this.hinted = true; this.h.say(`se.hint.${this.h.map.theme}`); }
        if ((this.knock -= dt) <= 0) { this.knock = 7 + ((this.t * 3.7) % 4); if (dist < 16) secretSound("knock", dist); }
      }
      return;
    }
    const a = this.openT, b = (this.openT += dt), k = Math.min(1, b / SECRET_T.trigger), at = (t: number) => a < t && b >= t; this.trigger(L, k, b);
    if (at(SECRET_T.trigger)) { secretSound("groan", dist); if (this.dust) this.dust.visible = true; }
    if (at(T_START)) secretSound("move", dist);
    const shake = b > SECRET_T.trigger && b < SECRET_T.trigger + SECRET_T.shake ? 0.006 : 0, u = secretTravel(b), jx = shake * Math.sin(b * 95), jz = shake * Math.cos(b * 71);
    if (s.motion === "slide") this.leaf.position.set(jx - Math.sign(this.move.position.x || 1) * u * (SECRET_W + 0.04), 0, jz - Math.min(1, u * 14) * 0.03); // (hacia el lado contrario al mecanismo)
    else if (s.motion === "swing") { this.leaf.position.set(-0.85 + jx, 0, jz); this.leaf.rotation.y = -u * 1.75; this.leaf.children.forEach((m) => m.position.setX(0.85)); }
    else this.leaf.position.set(jx, (s.motion === "lift" ? 1 : -1) * u * (SECRET_H - 0.03), jz - Math.min(1, u * 14) * 0.03);
    this.seam!.opacity = 0.75 * Math.max(0, 1 - u * 3); this.spill!.opacity = 0.36 + 0.14 * u;
    if (this.dust) { const m = this.dust.material as THREE.PointsMaterial, q = b - SECRET_T.trigger; m.opacity = Math.max(0, 0.55 * Math.min(1, q * 4) * (1 - q / 3)); const P = this.dust.geometry.attributes.position as THREE.BufferAttribute; if (q > 0 && q < 3) { for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setXYZ(i, P.getX(i) * (1 + dt * 0.25), i % 3 ? Math.min(0.9, y + dt * 0.12) : Math.max(0.02, y - dt * (0.9 + (i % 5) * 0.2)), P.getZ(i) + dt * 0.18); } P.needsUpdate = true; } else if (q >= 3) this.dust.visible = false; }
    if (!s.open && u > 0.55) { s.open = true; this.drop(this.leafBox, this.leafHit); if (this.chest) this.chest.userData.locked = false; this.h.say("se.found"); this.h.sound("done", this.doorAt); }
    if (!this.slammed && b >= T_END) { this.slammed = true; secretSound("stop", dist); if (s.motion === "sink" || s.motion === "lift") this.leaf.visible = s.motion === "lift" && !this.h.kit.openSky; }
  }
  /** En reposo, lo que llama la atención sin gritar: el piloto que late, el nodo que gira, el volante que tiembla. */
  private idle(L: SecretLook, pulse: number) {
    const m = this.move; if (L.anim === "burst") { m.rotation.set(this.t * 0.7, this.t * 1.1, 0); m.position.y = L.y + L.at[1] + 0.03 * Math.sin(this.t * 1.6); }
    else if (L.anim === "spin") m.rotation.z = 0.05 * Math.sin(this.t * 31) * (pulse > 0.8 ? 1 : 0.15); else if (L.anim === "fall") m.rotation.z = 0.05 * Math.sin(this.t * 1.9);
  }
  private trigger(L: SecretLook, k: number, t: number) {
    const m = this.move, e = 1 - (1 - k) ** 3;
    if (L.anim === "pull") m.position.z = L.at[2] + 0.17 * e; else if (L.anim === "push") m.position.z = L.at[2] - 0.075 * e;
    else if (L.anim === "turn") m.rotation.z = -Math.PI * 1.6 * Math.min(1, t / 0.7); else if (L.anim === "spin") m.rotation.z = -14 * (1 - Math.exp(-t * 1.6));
    else if (L.anim === "tilt") m.rotation.x = -1.45 * k * k * (1 + 0.06 * Math.sin(k * 20) * (1 - k)); else if (L.anim === "book") { m.rotation.x = 0.55 * e; m.position.z = L.at[2] + 0.05 * e; }
    else if (L.anim === "flip") m.rotation.x = 2.5 * e; else if (L.anim === "burst") { const q = 1 + k * 0.7; m.scale.setScalar(k < 0.5 ? q : Math.max(0.001, q * (2 - 2 * k))); m.rotation.y += 0.4; }
    else { const y0 = L.y + L.at[1], low = this.h.map.theme === "citadel" ? 0.42 : 0.06, fall = Math.min(1, t / 0.55); m.position.y = y0 - (y0 - low) * fall * fall; m.rotation.z = (this.h.map.theme === "citadel" ? 0 : 1.4) * fall; }
  }
  private tickGate(dt: number, p: THREE.Vector3) {
    const c = this.plan.shortcut!, d = Math.hypot(p.x - this.gate!.group.position.x, p.z - this.gate!.group.position.z);
    const s = this.gate!.update(dt); if (s) secretSound("stop", d);
    if (this.gateT < 0) return; const a = this.gateT, b = (this.gateT += dt); if (this.lever) this.lever.rotation.x = 0.25 + Math.min(1, b / 0.35) * 2.4;
    if (a < 0.4 && b >= 0.4) { this.gate!.set("open"); secretSound("move", d); this.h.say("sc.open"); this.h.sound("done", this.leverAt); }
    if (!c.corridor.open && b >= 0.95) { c.corridor.open = true; this.drop(this.gateBox, this.gateHit); }
  }
  private tickDare(dt: number, p: THREE.Vector3, here: number | null, clear: (i: number) => boolean) {
    const d = this.dare!, room = this.plan.dare!.room, ready = clear(room);
    this.play(d.update(dt, p, here === room));
    this.dareLamp!.color.setHex(d.status === "done" ? 0x4aff8a : !ready ? 0x5a3030 : d.status === "run" ? 0xffc83a : 0x4ad8ff).multiplyScalar(d.status === "idle" && ready ? 0.7 + 0.3 * Math.sin(this.t * 3) : 0.9);
    if (ready && d.status === "idle" && !this.dareSaid && here === room) { this.dareSaid = true; this.h.say("da.ready"); }
    const run = d.status === "run";
    if (this.beacon) { this.beacon.visible = run && d.at >= 0; const s = d.set.spots[Math.max(0, d.at)]; if (s) this.beacon.position.set(s.x, 0, s.z); this.beacon.children[2].position.y = 1.7 + 0.12 * Math.sin(this.t * 4); this.beacon.children[2].rotation.y = this.t * 2;
      const dx = s ? s.x - p.x : 0, dz = s ? s.z - p.z : 0, l = Math.hypot(this.view.x, this.view.z) || 1, ar = this.arrow!; ar.visible = this.beacon.visible && Math.hypot(dx, dz) > 2.6;
      ar.position.set(p.x + (this.view.x / l) * 2.9, Math.max(0, p.y) + 0.06, p.z + (this.view.z / l) * 2.9); ar.rotation.y = Math.atan2(dx, dz); }
    for (const [i, q] of this.plates.entries()) {
      q.flash = Math.max(0, q.flash - dt); const aim = d.set.kind === "aim", lit = run && (d.at === i || (!aim && d.playing)), up = run && (aim ? d.at === i || q.flash > 0 : true), sc = q.g.scale.x, to = up ? 1.4 : 0.001;
      q.g.scale.setScalar(sc + (to - sc) * Math.min(1, dt * 14)); q.g.visible = q.g.scale.x > 0.02; q.g.position.y = d.set.spots[i].y + 0.03 * Math.sin(this.t * 2 + i);
      q.lamp.color.setHex(q.flash > 0 ? 0xffffff : aim ? 0xffb03a : COLORS[i]).multiplyScalar(q.flash > 0 ? 1 : lit ? (!aim && d.playing ? 0.55 : 1) : 0.12);
    }
  }

  // ---------- Usar y panel ----------
  /** Qué se puede hacer donde está el jugador (`fx`, `fz` = hacia dónde mira). */
  prompt(p: THREE.Vector3, fx: number, fz: number, clear: (i: number) => boolean): ExtraPrompt | null {
    const sees = (a: THREE.Vector3, r: number) => { const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz); return p.y < 1.2 && d < r && (d < 0.8 || (dx * fx + dz * fz) / d > 0.45); };
    const s = this.plan.secret, d = this.dare;
    if (s && this.openT < 0) { if (s.act === "use" ? sees(this.trigAt, 2.3) : sees(this.trigAt, 5) || sees(this.doorAt, 3)) return { key: `se.${s.act}.${this.h.map.theme}`, use: s.act === "use" }; }
    if (this.gate && this.gateT < 0) { const c = this.plan.shortcut!, g = this.gate.group.position, side = (c.alongZ ? p.z - g.z : p.x - g.x) * c.dir; if (side > 0 && sees(this.leverAt, 2.2)) return { key: "sc.use", use: true }; if (side < 0 && Math.abs(c.alongZ ? p.x - g.x : p.z - g.z) < 3 && sees(g, 4.5)) return { key: "sc.far", use: false }; }
    if (d && d.status === "idle" && sees(this.dareAt, 2.2)) return clear(this.plan.dare!.room) ? { key: `da.${d.set.kind}.use`, use: true } : { key: "da.wait", use: false };
    return null;
  }
  /** Usa lo que tenga delante. */
  use(p: THREE.Vector3, fx: number, fz: number, clear: (i: number) => boolean): boolean {
    const q = this.prompt(p, fx, fz, clear); if (!q?.use) return false;
    if (q.key.startsWith("se.")) this.fire(); else if (q.key.startsWith("sc.")) this.pull(); else this.play(this.dare!.begin()); return true;
  }
  hud() { return this.dare?.hud() ?? null; }
}
