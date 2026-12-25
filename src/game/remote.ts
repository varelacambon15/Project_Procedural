// Equipamiento que se maneja a distancia (24/12): mini torreta remota, dron de reconocimiento y coche explosivo. Mientras se
// maneja, la vista y los mandos pasan al aparato y el cuerpo se queda agachado donde estaba: si le hacen daño de verdad, el
// enlace se corta. La física de cada uno es pura (sin escena) para poder probarla; `Remote` la lleva al mundo y a la cámara.
import * as THREE from "three";
import type { Dummy } from "./dummies";
import { animeFx } from "./animefx";
import { holoSoldado, quitaHolo } from "./energiamat";
import { coverBetween } from "./foespace";
import { gadgetModelNow, preloadGadgetModel } from "./gadgetmodel";
import { isRemote, type GadgetSpec, type RemoteKind } from "./gadgets";
import type { Frame } from "./input";
import { RemoteHud } from "./remotehud";
import { createTurretTarget, type TurretTarget } from "./turrets";

/** Reglas comunes: segundos hasta coger el mando, daño que recibe el cuerpo y parte de la vida que puede perder antes de soltarlo. */
export const REMOTE = { link: 0.45, guard: 0.6, cut: 0.25, end: 0.3, /** Mantener el botón para romper la torreta. */ hold: 0.75 } as const;
export const TURRET = { every: 0.11, heat: 0.036, cool: 0.42, vent: 1.5, up: 0.7, down: -0.55, head: 1.5, spread: 0.008, auto: 0.3, autoDmg: 0.5, eye: 0.62 } as const;
export const RECON = { speed: 9, climb: 5, accel: 4.2, lock: 0.35, cone: 0.62, pulse: 14, pulseCd: 6, r: 0.26 } as const;
export const CAR = { speed: 13.5, back: 5, accel: 15, brake: 26, turn: 3.4, hop: 5.2, r: 0.26, h: 0.4, step: 0.36, g: 19 } as const;

type Box = THREE.Box3; interface V3 { x: number; y: number; z: number }
/** Mueve un cuerpo de radio `r` y altura `h` por ejes: si choca en uno, sigue por el otro. Lo que sobresale menos de `step` se sube. Devuelve si ha chocado. */
export function slide(p: V3, dx: number, dz: number, r: number, h: number, step: number, boxes: readonly Box[]): boolean {
  const hit = (x: number, z: number) => { for (const b of boxes) if (p.y + h > b.min.y && p.y < b.max.y - 0.02 && b.max.y - p.y > step && x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z) return true; return false; };
  // (a trozos más cortos que el cuerpo: a 13 m/s no se salta una pared fina)
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * 0.8))); let hx = false, hz = false;
  for (let i = 0; i < n; i++) { if (!hx) { if (hit(p.x + dx / n, p.z)) hx = true; else p.x += dx / n; } if (!hz) { if (hit(p.x, p.z + dz / n)) hz = true; else p.z += dz / n; } } return hx || hz;
}
export function floorUnder(p: V3, r: number, step: number, boxes: readonly Box[], base = 0): number { let g = base; const k = r * 0.6; for (const b of boxes) if (b.max.y <= p.y + step && b.max.y > g && p.x + k > b.min.x && p.x - k < b.max.x && p.z + k > b.min.z && p.z - k < b.max.z) g = b.max.y; return g; }
/** Lo más bajo que hay encima (techos y voladizos). */
export function ceilOver(p: V3, r: number, boxes: readonly Box[], top: number): number { let c = top; for (const b of boxes) if (b.min.y >= p.y && b.min.y < c && p.x + r > b.min.x && p.x - r < b.max.x && p.z + r > b.min.z && p.z - r < b.max.z) c = b.min.y; return c; }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface CarState extends V3 { yaw: number; v: number; vy: number; ground: boolean; steer: number; bump: number }
/** Coche: acelera y frena, gira más despacio cuanto más corre y sigue a la mirada; en el aire no hay volante. */
export function driveCar(c: CarState, dt: number, i: { gas: number; steer: number; look: number; hop: boolean }, boxes: readonly Box[], base = 0): void {
  const want = i.gas > 0 ? i.gas * CAR.speed : i.gas * CAR.back, rate = Math.sign(want) !== Math.sign(c.v) && Math.abs(c.v) > 0.5 ? CAR.brake : i.gas ? CAR.accel : 9;
  c.v += clamp(want - c.v, -rate * dt, rate * dt); const grip = c.ground ? Math.min(1, Math.abs(c.v) / 2.5) : 0.12, ask = i.steer ? -i.steer : clamp(wrap(i.look - c.yaw) * 3.2, -1, 1);
  c.steer += (ask - c.steer) * Math.min(1, dt * 12); c.yaw += c.steer * CAR.turn * (1 - 0.35 * Math.abs(c.v) / CAR.speed) * grip * (c.v < -0.2 && i.steer ? -1 : 1) * dt;
  if (i.hop && c.ground) { c.vy = CAR.hop; c.ground = false; }
  const v0 = Math.abs(c.v), hit = slide(c, -Math.sin(c.yaw) * c.v * dt, -Math.cos(c.yaw) * c.v * dt, CAR.r, CAR.h, CAR.step, boxes); if (hit) { if (v0 > 6) c.bump = Math.max(c.bump, v0 / CAR.speed); c.v *= Math.exp(-dt * 7); }
  const f = floorUnder(c, CAR.r, CAR.step, boxes, base); c.vy -= CAR.g * dt; c.y += c.vy * dt;
  if (c.y <= f) { if (!c.ground && c.vy < -4) c.bump = Math.max(c.bump, -c.vy / 10); c.y = f; c.vy = 0; c.ground = true; } else if (c.ground && c.y - f < CAR.step && c.vy <= 0) { c.y = f; c.vy = 0; } else c.ground = false;
  c.bump = Math.max(0, c.bump - dt * 3);
}
export interface DroneState extends V3 { vx: number; vy: number; vz: number; yaw: number }
/** Dron: vuela hacia donde se le pide con inercia, sin atravesar paredes, suelo ni techo. `home` y `range`: la señal lo frena en el borde. */
export function flyDrone(d: DroneState, dt: number, i: { fwd: number; side: number; up: number; pitch: number; fast: boolean }, boxes: readonly Box[], top: number, home: V3, range: number, base = 0): void {
  const s = Math.sin(d.yaw), c = Math.cos(d.yaw), sp = RECON.speed * (i.fast ? 1.45 : 1), k = 1 - Math.exp(-RECON.accel * dt), ty = i.up * RECON.climb + i.fwd * Math.sin(i.pitch) * sp * 0.6;
  let tx = (-s * i.fwd + c * i.side) * sp, tz = (-c * i.fwd - s * i.side) * sp; const ox = d.x - home.x, oz = d.z - home.z, far = Math.hypot(ox, oz), out = (tx * ox + tz * oz) / Math.max(far, 1e-3);
  if (far > range * 0.9 && out > 0) { const q = 1 - clamp((far - range * 0.9) / (range * 0.1), 0, 1); tx -= (ox / far) * out * (1 - q); tz -= (oz / far) * out * (1 - q); }
  d.vx += (tx - d.vx) * k; d.vz += (tz - d.vz) * k; d.vy += (ty - d.vy) * k; if (far > range * 0.97) { const w = (d.vx * ox + d.vz * oz) / far; if (w > 0) { d.vx -= (ox / far) * w; d.vz -= (oz / far) * w; } } // (al límite de la señal no se cuela por inercia)
  const px = d.x, pz = d.z; if (slide(d, d.vx * dt, d.vz * dt, RECON.r, RECON.r, 0, boxes)) { d.vx = (d.x - px) / Math.max(dt, 1e-4); d.vz = (d.z - pz) / Math.max(dt, 1e-4); }
  const lo = floorUnder(d, RECON.r, 0.02, boxes, base) + 0.35, hi = ceilOver(d, RECON.r, boxes, top) - RECON.r - 0.12; d.y += d.vy * dt; if (d.y < lo) { d.y = Math.min(lo, Math.max(hi, lo - 0.2)); d.vy = Math.max(0, d.vy); } if (d.y > hi) { d.y = Math.max(hi, lo - 0.25); d.vy = Math.min(0, d.vy); }
}
/** Cañón de la torreta: se calienta al disparar; al llegar al tope purga y no dispara hasta enfriarse. */
export class Heat { k = 0; vent = 0; private cd = 0;
  /** Disparos que salen en este paso. */ step(dt: number, fire: boolean): number { this.cd -= dt; if (this.vent > 0) { this.vent -= dt; this.k = Math.max(0, this.vent / TURRET.vent); this.cd = 0; return 0; } let n = 0; if (fire) while (this.cd <= 0) { n++; this.cd += TURRET.every; this.k += TURRET.heat; if (this.k >= 1) { this.k = 1; this.vent = TURRET.vent; break; } } else { this.cd = Math.max(0, this.cd); this.k = Math.max(0, this.k - TURRET.cool * dt); } return n; }
}
/** Primer enemigo que toca un disparo (cápsula de pies a cabeza) a menos de `max` m, y si es en la cabeza. */
export function rayFoe(eye: V3, dir: V3, foes: readonly { alive: boolean; center: V3; group: { position: V3 }; kind: { scale?: number; shape?: string; cy?: number } }[], max: number): { i: number; d: number; head: boolean } | null {
  let best: { i: number; d: number; head: boolean } | null = null;
  foes.forEach((f, i) => {
    if (!f.alive) return; const k = f.kind.scale ?? 1, robot = !!f.kind.shape && f.kind.shape !== "humanoid", c = f.center, lo = robot ? c.y - 0.45 * k : f.group.position.y + 0.1, hi = robot ? c.y + 0.45 * k : f.group.position.y + 1.8 * k, R = (robot ? 0.55 : 0.36) * k;
    const t = (c.x - eye.x) * dir.x + (c.z - eye.z) * dir.z, h = dir.x * dir.x + dir.z * dir.z, d = h > 1e-6 ? t / h : 0; if (d <= 0.2 || d > max || (best && d >= best.d)) return;
    const y = eye.y + dir.y * d; if (Math.hypot(eye.x + dir.x * d - c.x, eye.z + dir.z * d - c.z) < R && y > lo - 0.1 && y < hi + 0.1) best = { i, d, head: !robot && y > f.group.position.y + 1.5 * k };
  }); return best;
}

export interface RemoteHooks {
  enemies(): Dummy[]; colliders: Box[]; shootables: THREE.Object3D[];
  hit(d: Dummy, point: THREE.Vector3, dmg: number, element: "explosive" | null): void;
  explode(at: THREE.Vector3, dmg: number, r: number): void;
  /** Bala que da en el escenario (coberturas que se rompen). */ chip(at: THREE.Vector3): void;
  tracer(a: THREE.Vector3, b: THREE.Vector3): void; mark(d: Dummy, sec: number): void; name(d: Dummy): string;
  sound(k: "shot" | "vent" | "mark" | "pulse" | "link" | "lost" | "bump", at: THREE.Vector3): void; loop(k: "rotor" | "motor" | "servo", at: THREE.Vector3, vol: number, tone: number): void;
  shake(k: number): void; low(): boolean;
}
interface Unit { g: GadgetSpec; kind: RemoteKind; root: THREE.Group; model: THREE.Object3D; target: TurretTarget | null; /** Desde que se puso (la batería corre siempre). */ t: number; /** Desde que se cogió el mando. */ on: number; s: CarState & DroneState; look: number; pitch: number; /** Hacia dónde se plantó (las patas no giran). */ base: number; home: THREE.Vector3; heat: Heat; cd: number; top: number; topT: number; spin: number; auto: boolean; /** Botón de equipamiento de la torreta: segundos pulsado (-1: suelto). */ held: number; lock: Map<Dummy, number>; tilt: { x: number; z: number }; recoil: number }

export class Remote {
  private u: Unit | null = null; private body: THREE.Group | null = null; private lost = 0; private out = 0; private ray = new THREE.Raycaster(); private hud = new RemoteHud();
  constructor(private scene: THREE.Scene, private h: RemoteHooks) { for (const k of ["rturret", "recon", "rccar"] as const) preloadGadgetModel(k); }
  /** Con el mando cogido o cogiéndolo. */ get active() { return !!this.u && !this.u.auto; }
  /** La vista ya es la del aparato. */ get linked() { return this.active && this.u!.on >= REMOTE.link; }
  /** Torreta suelta que sigue disparando sola: se puede volver a coger. */ get idle() { return !!this.u?.auto; }
  get kind() { return this.u?.kind ?? null; }
  get pos() { return this.u ? new THREE.Vector3(this.u.s.x, this.u.s.y, this.u.s.z) : null; }
  /** La remota tiene vida; reconocimiento y coche no se convierten en blancos por este cambio. */
  get turretTargets(): TurretTarget[] { return this.u?.kind === "rturret" && this.u.target && this.u.target.hp > 0 ? [this.u.target] : []; }

  /** Saca el aparato delante del jugador. */
  start(g: GadgetSpec, feet: THREE.Vector3, yaw: number): boolean {
    if (!isRemote(g.kind) || this.active) return false; this.clear(); const kind = g.kind, f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), p: V3 = { x: feet.x, y: feet.y + (kind === "recon" ? 1.3 : 0.02), z: feet.z };
    slide(p, f.x * 1.1, f.z * 1.1, 0.3, 0.6, CAR.step, this.h.colliders); if (kind !== "recon") p.y = Math.max(floorUnder(p, 0.3, CAR.step, this.h.colliders, Math.min(0, feet.y)), feet.y - 0.6);
    const root = new THREE.Group(), model = gadgetModelNow(kind) ?? plain(kind); root.add(model); root.traverse((o) => { o.userData.noHook = true; o.userData.noBlock = true; }); this.scene.add(root); preloadGadgetModel(kind);
    this.u = { g, kind, root, model, target: null, t: 0, on: 0, s: { ...p, yaw, v: 0, vy: 0, vx: 0, vz: 0, ground: true, steer: 0, bump: 0 }, look: yaw, base: yaw, pitch: kind === "rccar" ? -0.12 : -0.05, home: feet.clone(), heat: new Heat(), cd: 0, top: 99, topT: 0, spin: 0, auto: false, held: -1, lock: new Map(), tilt: { x: 0, z: 0 }, recoil: 0 };
    const unit = this.u;
    if (kind === "rturret") unit.target = createTurretTarget(kind, new THREE.Vector3(p.x, p.y, p.z), g.rarity, (_applied, hp) => {
      const at = new THREE.Vector3(unit.s.x, unit.s.y + 0.65, unit.s.z); animeFx(this.scene).impacto(at, hp > 0 ? 0xffc060 : 0xff7a3a, hp > 0 ? 0.22 : 0.6, 0.1);
      if (hp <= 0 && this.u === unit) this.scrap();
    });
    this.lost = 0; animeFx(this.scene).pulso(new THREE.Vector3(p.x, p.y + 0.2, p.z), 0x7fd8ff, 0.8, 0.3); this.place(0); return true;
  }
  /** Vuelve a coger la torreta suelta. */
  retake(feet: THREE.Vector3) { const u = this.u; if (!u?.auto) return false; u.auto = false; u.home.copy(feet); u.on = 0; u.look = u.s.yaw; this.lost = 0; return true; }
  /** Suelta el mando: la torreta sigue sola, el coche estalla y el dron se recoge. */
  release(cut = false) {
    const u = this.u; if (!u || u.auto) return; this.h.sound(cut ? "lost" : "link", u.home); this.out = REMOTE.end; this.hud.off(cut); this.dropBody();
    if (u.kind === "rturret" && u.t < u.g.duration) { u.auto = true; return; } if (u.kind === "rccar") { this.boom(); return; } this.remove();
  }
  /** Botón de equipamiento con la torreta puesta (la lleves tú o vaya sola): un toque suelta o retoma el mando y mantenerlo la rompe. */
  button(dt: number, pressed: boolean, held: boolean, feet: THREE.Vector3): "suelta" | "coge" | "rompe" | null {
    const u = this.u; if (!u || u.kind !== "rturret") return null; if (pressed) u.held = 0; if (u.held < 0) return null; if (held) u.held += dt;
    if (u.held >= REMOTE.hold) { this.scrap(); return "rompe"; } if (held) return null; u.held = -1; if (u.auto) { this.retake(feet); return "coge"; } this.release(); return "suelta";
  }
  /** Cuánto llevas de mantener para romperla (0–1; el primer instante no cuenta: es un toque). */ get breaking() { return clamp(((this.u?.held ?? 0) - 0.15) / (REMOTE.hold - 0.15), 0, 1); }
  /** Segundos que le quedan al aparato puesto. */ get left() { return this.u ? Math.max(0, this.u.g.duration - this.u.t) : 0; }
  /** La rompe quien la puso: chispas, humo y fuera, sin daño a nadie. */
  private scrap() { const u = this.u; if (!u) return; const at = new THREE.Vector3(u.s.x, u.s.y + 0.45, u.s.z), F = animeFx(this.scene); F.impacto(at, 0xffb060, 0.7, 0.12); F.humo(at, 0.5, 5, 0x4a4e54, 0.9, 0.7); this.h.sound("lost", at); if (!u.auto) { this.out = REMOTE.end; this.hud.off(true); this.dropBody(); } this.remove(); }
  /** Daño al cuerpo mientras se maneja (en partes de la vida total): demasiado y se corta. */
  bodyHurt(part: number) { if (!this.active || part <= 0) return; this.lost += part; this.hud.hurt(); if (this.lost > REMOTE.cut) this.release(true); }
  clear() { this.dropBody(); if (this.u) this.remove(); this.hud.hide(); this.out = 0; }
  private dropBody() { if (this.body) { quitaHolo(this.body); this.body = null; } }
  private remove() { const u = this.u; if (!u) return; this.u = null; if (u.target) u.target.hp = 0; u.root.removeFromParent(); }
  private boom() { const u = this.u; if (!u) return; const at = new THREE.Vector3(u.s.x, u.s.y + 0.35, u.s.z); this.remove(); this.h.explode(at, u.g.power, u.g.radius); }

  update(dt: number, f: Frame | null, look: number) {
    this.out = Math.max(0, this.out - dt); const u = this.u; if (!u) { if (this.out <= 0) this.hud.hide(); return; }
    const was = u.on; u.t += dt; u.on += dt; const left = u.g.duration - u.t, B = this.h.colliders;
    if (u.auto) { if (left <= 0) { animeFx(this.scene).humo(new THREE.Vector3(u.s.x, u.s.y + 0.4, u.s.z), 0.5, 3); this.remove(); return; } this.guard(u, dt); this.place(dt); return; }
    if (was < REMOTE.link && u.on >= REMOTE.link) { this.h.sound("link", u.home); this.hud.show(u.kind, this.h.low()); this.body = holoSoldado(0x66e0ff); this.body.position.copy(u.home); this.body.rotation.y = u.s.yaw + Math.PI; this.body.scale.y = 0.72; this.scene.add(this.body); }
    if (left <= 0) { this.release(); return; }
    const on = this.linked && !!f, i = on ? f! : null; if (i) { u.look -= i.lookX * look; u.pitch = clamp(u.pitch - i.lookY * look, u.kind === "rturret" ? TURRET.down : u.kind === "rccar" ? -0.7 : -1.45, u.kind === "rturret" ? TURRET.up : u.kind === "rccar" ? 0.5 : 0.9); }
    if (u.kind === "rturret" && i) { if (this.button(dt, !!i.gadget, !!i.gadgetHeld, u.home)) return; this.hud.hold(this.breaking); if (i.interact) { this.release(); return; } } else if (i && (i.gadget || i.interact)) { this.release(); return; }
    if ((u.topT -= dt) <= 0) { u.topT = 0.15; this.ray.set(new THREE.Vector3(u.s.x, u.s.y, u.s.z), new THREE.Vector3(0, 1, 0)); this.ray.far = 30; u.top = u.kind === "recon" ? this.ray.intersectObjects(this.h.shootables, false).find((x) => !x.object.userData.noBlock)?.point.y ?? u.home.y + 9 : 99; }
    const base = Math.min(0, u.home.y);
    if (u.kind === "rccar") {
      const v = u.s.v; driveCar(u.s, dt, { gas: i?.moveZ ?? 0, steer: Math.abs(i?.moveX ?? 0) > 0.2 ? i!.moveX : 0, look: u.look, hop: !!i?.jump }, B, base); if (i && Math.abs(i.moveX) > 0.2) u.look += wrap(u.s.yaw - u.look) * Math.min(1, dt * 5);
      if (u.s.bump > 0.95) { this.h.sound("bump", new THREE.Vector3(u.s.x, u.s.y, u.s.z)); this.h.shake(0.18); u.s.bump = 0.9; } u.tilt.x += ((u.s.v - v) / Math.max(dt, 1e-3) * -0.006 - u.tilt.x) * Math.min(1, dt * 8); u.tilt.z += (u.s.steer * Math.abs(u.s.v) * 0.011 - u.tilt.z) * Math.min(1, dt * 8);
      this.h.loop("motor", this.pos!, 0.3 + 0.7 * Math.abs(u.s.v) / CAR.speed, 0.7 + 0.9 * Math.abs(u.s.v) / CAR.speed); if (Math.abs(u.s.v) > 5 && u.s.ground && Math.random() < dt * 14) animeFx(this.scene).humo(new THREE.Vector3(u.s.x + Math.sin(u.s.yaw) * 0.35, u.s.y + 0.06, u.s.z + Math.cos(u.s.yaw) * 0.35), 0.12, 1, 0xa8a298, 0.5, 0.35);
      if (i?.fire) { this.hud.off(false); this.out = REMOTE.end; this.dropBody(); this.boom(); return; }
    } else if (u.kind === "recon") {
      u.s.yaw = u.look; const p0 = new THREE.Vector3(u.s.x, u.s.y, u.s.z); flyDrone(u.s, dt, { fwd: i?.moveZ ?? 0, side: i?.moveX ?? 0, up: (i?.jump || i?.aim ? 1 : 0) - (i?.crouch ? 1 : 0), pitch: u.pitch, fast: !!i?.sprint }, B, u.top, u.home, u.g.radius, base); this.solid(u, p0);
      const s = Math.sin(u.look), c = Math.cos(u.look), side = u.s.vx * c - u.s.vz * s, fwd = -u.s.vx * s - u.s.vz * c, k = Math.min(1, dt * 6); u.tilt.z += (-side * 0.028 - u.tilt.z) * k; u.tilt.x += (-fwd * 0.018 - u.tilt.x) * k; if (i) this.scan(u, dt); u.cd -= dt;
      if (i?.fire && u.cd <= 0) { u.cd = RECON.pulseCd; const at = this.pos!; animeFx(this.scene).pulso(at, 0x7fe0ff, RECON.pulse * 0.5, 0.7); this.h.sound("pulse", at); for (const d of this.h.enemies()) if (d.alive && d.center.distanceTo(at) < RECON.pulse) this.h.mark(d, u.g.power); }
      this.h.loop("rotor", this.pos!, 0.5 + 0.05 * Math.hypot(u.s.vx, u.s.vz), 0.9 + 0.035 * Math.hypot(u.s.vx, u.s.vy, u.s.vz));
    } else {
      const d = wrap(u.look - u.s.yaw); u.s.yaw += d; if (Math.abs(d) > 0.002) this.h.loop("servo", this.pos!, Math.min(0.8, Math.abs(d) * 14), 1); const n = u.heat.step(dt, !!i?.fire), v0 = u.heat.vent; for (let k = 0; k < n; k++) this.shoot(u, u.g.power, TURRET.spread * (1 + 2 * u.heat.k));
      if (n && v0 > 0) { this.h.sound("vent", this.pos!); animeFx(this.scene).humo(this.muzzle(u), 0.35, 4, 0xd8dde2, 0.6, 0.9); }
    }
    this.place(dt); this.hudTick(u, left);
  }
  /** El dron tampoco atraviesa lo que solo es decorado (dinteles, falsos techos): si lo que se ve corta el paso, resbala por ello. */
  private solid(u: Unit, p0: THREE.Vector3) {
    const d = new THREE.Vector3(u.s.x, u.s.y, u.s.z).sub(p0), n = new THREE.Vector3(), v = new THREE.Vector3(u.s.vx, u.s.vy, u.s.vz);
    for (let k = 0; k < 2; k++) { const len = d.length(); if (len < 1e-5) break; this.ray.set(p0, d.clone().divideScalar(len)); this.ray.far = len + RECON.r + 0.1; const h = this.ray.intersectObjects(this.h.shootables, false).find((x) => !x.object.userData.noBlock && !x.object.userData.dummy && x.face); if (!h) break; n.copy(h.face!.normal).transformDirection(h.object.matrixWorld); const q = d.dot(n); if (q >= 0) n.negate(); d.addScaledVector(n, -Math.min(0, d.dot(n))); v.addScaledVector(n, -Math.min(0, v.dot(n))); }
    u.s.x = p0.x + d.x; u.s.y = p0.y + d.y; u.s.z = p0.z + d.z; u.s.vx = v.x; u.s.vy = v.y; u.s.vz = v.z;
  }
  /** Ojo de la torreta y boca del cañón. */
  private eye(u: Unit) { return new THREE.Vector3(u.s.x, u.s.y + TURRET.eye + 0.17, u.s.z); }
  private dir(u: Unit, pitch = u.pitch, yaw = u.look) { return new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); }
  private muzzle(u: Unit) { const y = u.s.yaw; return new THREE.Vector3(u.s.x + Math.cos(y) * 0.155, u.s.y + 0.655, u.s.z - Math.sin(y) * 0.155).addScaledVector(this.dir(u, u.pitch, y), 0.5); }
  private shoot(u: Unit, dmg: number, spread: number) {
    const from = this.eye(u), dir = this.dir(u, u.pitch, u.auto ? u.s.yaw : u.look); dir.x += (Math.random() - 0.5) * 2 * spread; dir.y += (Math.random() - 0.5) * 2 * spread; dir.z += (Math.random() - 0.5) * 2 * spread; dir.normalize();
    this.ray.set(from, dir); this.ray.far = u.g.radius * 1.5; const wall = this.ray.intersectObjects(this.h.shootables, false).find((x) => !x.object.userData.noBlock && !x.object.userData.dummy), E = this.h.enemies(), foe = rayFoe(from, dir, E, wall?.distance ?? u.g.radius * 1.5), m = this.muzzle(u);
    const end = foe ? from.clone().addScaledVector(dir, foe.d) : wall ? wall.point.clone() : from.clone().addScaledVector(dir, 40); u.recoil = 1; this.h.tracer(m, end); animeFx(this.scene).impacto(m, 0xffc878, 0.26, 0.05); this.h.sound("shot", m);
    if (foe) this.h.hit(E[foe.i], end, dmg * (foe.head ? TURRET.head : 1), null); else if (wall) { animeFx(this.scene).impacto(end, 0xffb060, 0.14, 0.06); this.h.chip(end); }
  }
  /** Torreta suelta: apunta y dispara sola al más cercano que vea, con menos daño. */
  private guard(u: Unit, dt: number) {
    const from = this.eye(u); let b: Dummy | null = null, bd = u.g.radius * 0.6; for (const d of this.h.enemies()) { if (!d.alive) continue; const q = d.center.distanceTo(from); if (q < bd && coverBetween(from, d.center, this.h.colliders) < 0.5) { bd = q; b = d; } } u.cd -= dt; if (!b) return;
    const c = b.center, yaw = Math.atan2(-(c.x - from.x), -(c.z - from.z)), e = wrap(yaw - u.s.yaw); u.s.yaw += clamp(e, -3.5 * dt, 3.5 * dt); u.look = u.s.yaw; u.pitch += (clamp(Math.atan2(c.y - from.y, Math.hypot(c.x - from.x, c.z - from.z)), TURRET.down, TURRET.up) - u.pitch) * Math.min(1, dt * 8); if (Math.abs(e) < 0.08 && u.cd <= 0) { u.cd = TURRET.auto; this.shoot(u, u.g.power * TURRET.autoDmg, 0.012); }
  }
  /** Dron: lo que se tiene en pantalla y a la vista un instante queda marcado. */
  private scan(u: Unit, dt: number) {
    const from = this.pos!, dir = this.dir(u);
    for (const d of this.h.enemies()) { if (!d.alive) { u.lock.delete(d); continue; } const to = d.center.clone().sub(from), dist = to.length(); if (dist > u.g.radius || to.normalize().dot(dir) < Math.cos(RECON.cone) || coverBetween(from, d.center, this.h.colliders) >= 1) { const k = (u.lock.get(d) ?? 0) - dt; if (k <= 0) u.lock.delete(d); else if (k < RECON.lock) u.lock.set(d, k); continue; }
      const k = (u.lock.get(d) ?? 0) + dt; if (k >= RECON.lock) { if ((u.lock.get(d) ?? 0) < RECON.lock) this.h.sound("mark", from); this.h.mark(d, u.g.power); } u.lock.set(d, Math.min(k, RECON.lock + 0.4)); }
  }
  private place(dt: number) {
    const u = this.u; if (!u) return; const g = Math.min(1, u.t / 0.3), M = u.model, s = u.s; u.root.position.set(s.x, s.y, s.z); u.root.rotation.set(0, (u.kind === "rturret" ? u.base : s.yaw) + Math.PI / 2, 0); u.root.scale.setScalar(u.auto ? 1 : u.home ? Math.max(0.05, 1 - (1 - g) ** 3) : 1);
    if (u.kind === "rccar") { M.rotation.set(-u.tilt.z, 0, u.tilt.x + (s.ground ? 0 : clamp(s.vy * 0.03, -0.25, 0.25))); u.spin -= (s.v / 0.13) * dt; M.traverse((o) => { if (o.name.startsWith("mov_rueda")) o.rotation.set(0, o.name.includes("_d") ? s.steer * 0.42 : 0, u.spin, "YZX"); }); }
    else if (u.kind === "recon") { M.rotation.set(-u.tilt.z, 0, u.tilt.x); M.position.y = Math.sin(u.t * 2.2) * 0.015; u.spin += dt * 46; M.traverse((o) => { if (o.name.startsWith("mov_rotor")) o.rotation.y = o.name.includes("_l") ? u.spin : -u.spin; else if (o.name === "mov_camara") o.rotation.z = u.pitch - u.tilt.x; }); }
    else { const head = M.getObjectByName("mov_torreta"); u.recoil = Math.max(0, u.recoil - dt * 14); if (head) { const a = s.yaw - u.base; head.rotation.set(0, a, u.pitch + 0.01 * u.recoil, "YZX"); const x0 = (head.userData.x0 ??= head.position.x) as number, z0 = (head.userData.z0 ??= head.position.z) as number; head.position.x = x0 - Math.cos(a) * 0.022 * u.recoil; head.position.z = z0 + Math.sin(a) * 0.022 * u.recoil; }  }
  }
  /** Pone la cámara en el aparato. Devuelve su campo de visión, o null si no manda. */
  camera(cam: THREE.PerspectiveCamera, fov: number): number | null { const f = this.view(cam, fov); if (this.body) this.body.visible = cam.position.distanceTo(this.body.position) > 2.8; return f; } // (de cerca, tu holograma taparía la vista)
  private view(cam: THREE.PerspectiveCamera, fov: number): number | null {
    const u = this.u; if (!u || !this.linked) return null; const s = u.s;
    if (u.kind === "recon") { cam.position.set(s.x, s.y - 0.1, s.z).addScaledVector(this.dir(u, 0), 0.2); cam.rotation.set(u.pitch + u.tilt.x * 0.4, u.look, u.tilt.z * 0.9, "YXZ"); return Math.max(78, fov); }
    if (u.kind === "rturret") { const e = this.eye(u); cam.position.copy(e).addScaledVector(this.dir(u), -0.36 - 0.03 * u.recoil); cam.position.y += 0.14; cam.rotation.set(u.pitch + 0.004 * u.recoil, u.look, 0, "YXZ"); return fov * 0.9; }
    // Coche: por detrás y algo por encima; si hay pared en medio, se acerca
    const at = new THREE.Vector3(s.x, s.y + 0.42, s.z), back = this.dir(u, u.pitch - 0.2).multiplyScalar(-1); let d = 1.55; this.ray.set(at, back); this.ray.far = d + 0.2; const w = this.ray.intersectObjects(this.h.shootables, false).find((x) => !x.object.userData.noBlock && !x.object.userData.dummy); if (w) d = Math.max(0.35, w.distance - 0.15);
    const j = u.s.bump * 0.02; cam.position.copy(at).addScaledVector(back, d); cam.position.y = Math.max(cam.position.y, s.y + 0.16) + (Math.random() - 0.5) * j; cam.rotation.set(u.pitch, u.look, u.tilt.z * 0.35, "YXZ"); return fov + 14 * Math.abs(s.v) / CAR.speed;
  }
  private hudTick(u: Unit, left: number) {
    if (!this.linked) return; const p = this.pos!, dist = p.distanceTo(u.home); let near = 99; if (u.kind === "rccar") for (const d of this.h.enemies()) if (d.alive) near = Math.min(near, Math.hypot(d.center.x - p.x, d.center.z - p.z));
    this.hud.tick({ left, total: u.g.duration, signal: u.kind === "recon" ? clamp(1 - Math.max(0, dist / u.g.radius - 0.55) / 0.45, 0, 1) : 1, dist, speed: u.kind === "rccar" ? Math.abs(u.s.v) * 3.6 : u.kind === "recon" ? Math.hypot(u.s.vx, u.s.vy, u.s.vz) * 3.6 : 0, heat: u.heat.k, vent: u.heat.vent > 0, marked: [...u.lock.values()].filter((k) => k >= RECON.lock).length, pulse: clamp(1 - u.cd / RECON.pulseCd, 0, 1), ready: near < u.g.radius * 0.8, body: 1 - this.lost / REMOTE.cut });
  }
}
/** Figura de reserva mientras no haya modelo cargado (+X al frente, como los GLB). */
function plain(kind: RemoteKind): THREE.Group {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.6, metalness: 0.4 }), e = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff9a40, emissiveIntensity: 1.6 }), box = (x: number, y: number, z: number, w: number, h: number, d: number, q = m, p: THREE.Object3D = g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), q); b.position.set(x, y, z); p.add(b); return b; };
  if (kind === "rccar") { box(0, 0.17, 0, 0.5, 0.12, 0.24); box(-0.12, 0.27, 0, 0.22, 0.1, 0.18); box(0.24, 0.24, 0, 0.04, 0.04, 0.06, e); for (const [n, x, z] of [["mov_rueda_dl", 0.19, -0.17], ["mov_rueda_dr", 0.19, 0.17], ["mov_rueda_tl", -0.19, -0.17], ["mov_rueda_tr", -0.19, 0.17]] as const) { const w = new THREE.Group(); w.name = n; w.position.set(x, 0.12, z); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 14), m); c.rotation.x = Math.PI / 2; w.add(c); g.add(w); } }
  else if (kind === "recon") { box(0, 0, 0, 0.3, 0.07, 0.14); box(0.16, -0.05, 0, 0.05, 0.05, 0.05, e); for (const [n, x, z] of [["mov_rotor_l", 0.18, -0.2], ["mov_rotor_r", 0.18, 0.2], ["mov_rotor_l2", -0.18, 0.2], ["mov_rotor_r2", -0.18, -0.2]] as const) { box(x / 2, 0, z / 2, 0.05, 0.02, 0.05); const r = new THREE.Group(); r.name = n; r.position.set(x, 0.05, z); box(0, 0, 0, 0.24, 0.006, 0.02, m, r); g.add(r); } }
  else { for (const a of [0, 2.1, 4.2]) { const l = box(Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17, 0.04, 0.42, 0.04); l.rotation.z = Math.cos(a) * 0.5; l.rotation.x = -Math.sin(a) * 0.5; } const h = new THREE.Group(); h.name = "mov_torreta"; h.position.y = TURRET.eye - 0.08; g.add(h); box(0, 0.05, 0, 0.3, 0.16, 0.16, m, h); box(0.3, 0.07, 0, 0.36, 0.05, 0.05, m, h); box(0.1, 0.16, 0.06, 0.05, 0.05, 0.05, e, h); }
  return g;
}
