// Botín en el suelo: caída con peso (la misma para armas, granadas, armaduras y equipamiento) y marca de rareza.
// La pieza cae girando, bota una vez y se queda TUMBADA sobre su cara más estable, en el suelo que tenga debajo (también
// balcones y puentes). La marca se lee por color, por forma (número de muescas y rombos = nivel) y por altura del haz.
import * as THREE from "three";
import { disposeLoose, share } from "./dispose";
import { groundY } from "./ground";
import { settings } from "./settings";

export const LOOT_LEVEL: Record<string, number> = { comun: 0, poco: 1, rara: 2, epica: 3, legendaria: 4 };
/** Altura del haz (m) y opacidad por nivel: discretos; de cerca se apagan para no tapar la pieza. */
export const BEAM_H = [0.55, 0.95, 1.4, 1.95, 2.6], BEAM_A = [0.3, 0.42, 0.52, 0.6, 0.7];

// ---------- Caída ----------
export interface Fall { vel: THREE.Vector3; spin: THREE.Vector3; resting: boolean; bounces: number; settle: number; from: THREE.Quaternion }
export const newFall = (vel: THREE.Vector3, rand = Math.random): Fall => ({
  vel: vel.clone(), spin: new THREE.Vector3((rand() - 0.5) * 9, (rand() - 0.5) * 5, (rand() - 0.5) * 9), resting: false, bounces: 0, settle: -1, from: new THREE.Quaternion(),
});
const GRAVITY = 16, R = 0.18, SETTLE = 0.16;

/** Suelo bajo el punto: lo más alto entre el piso, las losas de la incursión y las cajas bajas que se puedan pisar. */
export function lootFloor(x: number, z: number, y: number, boxes: readonly THREE.Box3[]): number {
  let f = groundY(x, z, y + 0.25);
  for (const b of boxes) if (b.max.y <= y + 0.25 && b.max.y > f && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) f = b.max.y;
  return f;
}

/** Un paso de la caída. `pos` es el punto de apoyo (suelo de la pieza). Devuelve la fuerza del golpe si acaba de tocar. */
export function stepFall(f: Fall, pos: THREE.Vector3, rot: THREE.Quaternion, rest: THREE.Quaternion, dt: number, boxes: readonly THREE.Box3[]): number {
  let hit = 0;
  if (!f.resting) {
    f.vel.y -= GRAVITY * dt;
    for (const ax of ["x", "z"] as const) { // paredes: por ejes, con el radio de la pieza (no se mete en el muro)
      const n = pos[ax] + f.vel[ax] * dt, x = ax === "x" ? n : pos.x, z = ax === "z" ? n : pos.z;
      const wall = boxes.some((b) => b.max.y > pos.y + 0.25 && b.min.y < pos.y + 0.5 && x > b.min.x - R && x < b.max.x + R && z > b.min.z - R && z < b.max.z + R);
      if (wall) f.vel[ax] *= -0.3; else pos[ax] = n;
    }
    const fl = lootFloor(pos.x, pos.z, pos.y, boxes), ny = pos.y + f.vel.y * dt;
    if (ny <= fl) {
      hit = -f.vel.y; pos.y = fl; f.bounces++;
      f.vel.set(f.vel.x * 0.45, hit * 0.22, f.vel.z * 0.45); f.spin.multiplyScalar(0.35);
      if (f.bounces >= 2 || f.vel.y < 0.7) { f.resting = true; f.settle = 0; f.from.copy(rot); }
    } else pos.y = ny;
    rot.multiply(q.setFromEuler(e.set(f.spin.x * dt, f.spin.y * dt, f.spin.z * dt)));
  }
  // Se tumba sobre su cara estable con un vencimiento corto (acelera al caer, no flota)
  if (f.settle >= 0) { f.settle += dt; const k = Math.min(1, f.settle / SETTLE); rot.slerpQuaternions(f.from, rest, k * k); if (k >= 1) f.settle = -1; }
  return hit;
}
const q = new THREE.Quaternion(), e = new THREE.Euler();

/**
 * Postura de reposo: la dimensión más corta hacia arriba (un fusil, de lado; una coraza, de espaldas). Lo que es casi
 * igual de ancho que de alto (casco, torreta) se queda de pie.
 */
export function restPose(size: THREE.Vector3, yaw = 0): THREE.Quaternion {
  const out = new THREE.Quaternion().setFromAxisAngle(UP, yaw), min = Math.min(size.x, size.y, size.z);
  if (size.y <= min * 1.45) return out;
  return out.multiply(size.x <= size.z ? new THREE.Quaternion().setFromAxisAngle(FWD, Math.PI / 2) : new THREE.Quaternion().setFromAxisAngle(SIDE, -Math.PI / 2));
}
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1), SIDE = new THREE.Vector3(1, 0, 0);

/** Pieza con su centro en el origen y su postura: `pivot` gira y se apoya; `lift` es la altura del centro en reposo. */
export function layable(model: THREE.Object3D, yaw: number): { pivot: THREE.Group; rest: THREE.Quaternion; lift: number; size: THREE.Vector3 } {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const pivot = new THREE.Group(), rest = restPose(size, yaw); model.position.sub(c); pivot.add(model);
  const h = new THREE.Vector3(size.x, size.y, size.z).multiplyScalar(0.5), m = new THREE.Matrix4().makeRotationFromQuaternion(rest).elements;
  return { pivot, rest, size, lift: Math.abs(m[1]) * h.x + Math.abs(m[5]) * h.y + Math.abs(m[9]) * h.z + 0.012 };
}

// ---------- Marca de rareza ----------
const RING = 1.0; // lado del disco del suelo (m)
const texCache = new Map<string, THREE.Texture>();
function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture {
  let t = texCache.get(key); if (t) return t;
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t); return t;
}
/** Disco del suelo: charco de luz suave + aro partido en tantos arcos como el nivel, con una cuña hacia fuera por muesca. */
const discTex = (lvl: number) => canvasTex(`d${lvl}`, 256, 256, (g) => {
  const pool = g.createRadialGradient(128, 128, 8, 128, 128, 120);
  pool.addColorStop(0, `rgba(255,255,255,${0.34 + lvl * 0.03})`); pool.addColorStop(0.55, `rgba(255,255,255,${0.16 + lvl * 0.015})`); pool.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = pool; g.fillRect(0, 0, 256, 256); g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 7 + lvl;
  const n = lvl + 1, gap = lvl ? 0.2 : 0;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.arc(128, 128, 88, a0 + gap, a0 + (Math.PI * 2) / n - gap); g.stroke();
    if (!lvl) continue;
    g.save(); g.translate(128, 128); g.rotate(a0 + Math.PI / 2); g.beginPath(); g.moveTo(0, -112); g.lineTo(11, -92); g.lineTo(0, -78); g.lineTo(-11, -92); g.closePath(); g.fill(); g.restore();
  }
});
/** Haz: columna fina que se apaga hacia arriba, con un rombo por nivel en la parte alta (se cuentan de lejos). */
const beamTex = (lvl: number) => canvasTex(`b${lvl}`, 64, 256, (g) => {
  const px = 256 / BEAM_H[lvl];
  for (let x = 0; x < 64; x++) { const a = Math.exp(-(((x - 31.5) / 7) ** 2)), v = g.createLinearGradient(0, 256, 0, 0); v.addColorStop(0, `rgba(255,255,255,${0.75 * a})`); v.addColorStop(0.7, `rgba(255,255,255,${0.4 * a})`); v.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = v; g.fillRect(x, 0, 1, 256); }
  g.fillStyle = "#fff";
  for (let i = 0; i < lvl; i++) { const y = 0.12 * 256 + (0.05 + i * 0.13) * px, ry = 0.05 * px; g.beginPath(); g.moveTo(32, y - ry); g.lineTo(54, y); g.lineTo(32, y + ry); g.lineTo(10, y); g.closePath(); g.fill(); }
});
const discGeo = share(new THREE.PlaneGeometry(RING, RING).rotateX(-Math.PI / 2)), beamGeo = share(new THREE.PlaneGeometry(0.15, 1).translate(0, 0.5, 0)); // (de módulo, compartidas por todas las marcas: ningún `disposeLoose` las toca)

export class LootMark {
  readonly group = new THREE.Group();
  private disc: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private t = 0; private on = 0; readonly level: number;
  constructor(rarity: string, color: string, private seed = Math.random() * 6) {
    const lvl = (this.level = LOOT_LEVEL[rarity] ?? 0), mat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    this.disc = new THREE.Mesh(discGeo, mat(discTex(lvl))); this.disc.position.y = 0.02; this.disc.name = "ring";
    this.beam = new THREE.Mesh(beamGeo, mat(beamTex(lvl))); this.beam.name = "beam"; this.beam.renderOrder = 2;
    this.group.add(this.disc, this.beam);
  }
  /** `landed`: la marca solo se enciende al tocar el suelo (se abre como una onda). */
  update(dt: number, landed: boolean, eye: THREE.Vector3 | null) {
    this.t += dt; if (landed) this.on = Math.min(1, this.on + dt / 0.35);
    const k = 1 - (1 - this.on) ** 3, l = this.level, d = eye ? Math.hypot(eye.x - this.group.position.x, eye.z - this.group.position.z) : 8;
    const breathe = 1 + Math.sin(this.t * 2.2 + this.seed) * 0.05 * (l > 1 ? 1 : 0.4);
    this.disc.scale.setScalar((0.35 + 0.65 * k) * (0.85 + l * 0.07) * breathe); this.disc.material.opacity = k * (0.95 - l * 0.02); this.disc.rotation.y = l >= 3 ? this.t * 0.35 : 0;
    // De lejos el haz se ensancha para no bajar de un par de píxeles; de cerca se retira
    const far = THREE.MathUtils.clamp((d - 1.6) / 2.4, 0.12, 1), wide = THREE.MathUtils.clamp(d / 11, 1, 3.2);
    this.beam.scale.set(wide * (0.9 + l * 0.08), BEAM_H[l] * k, 1); this.beam.material.opacity = BEAM_A[l] * far * k * breathe;
    if (eye) this.beam.rotation.y = Math.atan2(eye.x - this.group.position.x, eye.z - this.group.position.z);
  }
  dispose() { this.disc.material.dispose(); this.beam.material.dispose(); this.group.removeFromParent(); }
}

/** Objeto del suelo que no es un arma: cae, se tumba y lleva su marca. `mesh` es lo que se mira y vuela a la mano. */
export class GroundItem {
  readonly mesh = new THREE.Group(); readonly mark: LootMark;
  private body: ReturnType<typeof layable> | null = null; private fall: Fall; private rot = new THREE.Quaternion(); private yaw = Math.random() * Math.PI * 2; private landed = false;
  constructor(private scene: THREE.Scene, private boxes: readonly THREE.Box3[], at: THREE.Vector3, vel: THREE.Vector3, rarity: string, color: string, private onLand?: (force: number) => void) {
    this.mesh.position.copy(at); this.mark = new LootMark(rarity, color); this.fall = newFall(vel); scene.add(this.mesh, this.mark.group);
  }
  setModel(o: THREE.Object3D) {
    if (this.body) this.disposeBody();
    o.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = true; });
    this.mesh.userData.owned = !!o.userData.owned; // (recursos propios de la instancia: los libera remove(); los del GLB van marcados como compartidos en dispose)
    this.body = layable(o, this.yaw); this.mesh.add(this.body.pivot); this.pose();
  }
  /** Retira el modelo actual liberando sus recursos propios; los compartidos del GLB no se tocan. */
  private disposeBody() { if (!this.body) return; const p = this.body.pivot; this.body = null; if (this.mesh.userData.owned) disposeLoose(p); else this.mesh.remove(p); }
  private pose() { if (!this.body) return; this.body.pivot.quaternion.copy(this.rot); this.body.pivot.position.y = this.body.lift; }
  update(dt: number, eye: THREE.Vector3 | null) {
    if (!this.fall.resting || this.fall.settle >= 0) {
      const hit = stepFall(this.fall, this.mesh.position, this.rot, this.body?.rest ?? IDENT, dt, this.boxes); if (hit) { if (!this.landed) this.onLand?.(hit); this.landed = true; } this.pose();
    } else if (this.body && this.rot.angleTo(this.body.rest) > 0.01) { this.rot.copy(this.body.rest); this.pose(); }
    this.mark.group.position.copy(this.mesh.position); this.mark.update(dt, this.landed, eye);
  }
  /** Parpadeo antes de caducar (los últimos 10 s, cada vez más rápido). */
  blink(left: number, t: number) { this.mesh.visible = this.mark.group.visible = left > 10 || Math.sin(t * (settings.reduceFlash ? 3 : 6 + (10 - left) * 1.6)) > -0.6; }
  /** Quita la marca (la pieza puede seguir viva volando a la mano). */
  unmark() { this.mark.dispose(); this.mesh.visible = true; }
  remove() {
    this.mark.dispose();
    const aura = this.mesh.getObjectByName("aura"); if (aura) disposeLoose(aura); // (el aura es propia de la instancia; su textura es de caché y no se libera)
    if (this.mesh.userData.owned) disposeLoose(this.mesh); else this.scene.remove(this.mesh);
    this.body = null;
  }
  /** Calcado de remove() sin la marca: la usa el vuelo a la mano al aterrizar (la marca ya la quitó unmark al despegar). */
  release() {
    const aura = this.mesh.getObjectByName("aura"); if (aura) disposeLoose(aura); // (el aura es propia de la instancia; su textura es de caché y no se libera)
    if (this.mesh.userData.owned) disposeLoose(this.mesh); else this.scene.remove(this.mesh);
    this.body = null;
  }
}
const IDENT = new THREE.Quaternion();
