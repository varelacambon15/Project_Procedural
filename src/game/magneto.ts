// Escudo magnético (28/12, petición del usuario; como el campo de vórtice de Titanfall): con el botón de equipamiento
// mantenido, la palma abre un campo delante que para los proyectiles y los deja flotando; al soltar, salen todos hacia
// donde se mira. No lleva cargas: gasta un medidor. Solo cubre el frente y no para los golpes cuerpo a cuerpo.
import * as THREE from "three";
import { animeFx } from "./animefx";
import type { Dummy } from "./dummies";
import { GADGET_KINDS, type GadgetSpec } from "./gadgets";
import { CampoMagnetico } from "./ondafx";
import { segmentBlocked } from "./projblock";

/** Un proyectil enemigo que se puede atrapar. */
export interface Atrapable { mesh: THREE.Object3D; dmg: number; boom?: number }
/** Pregunta a quien lleva proyectiles si atrapa cada uno (posición y velocidad); los atrapados dejan de ser suyos. */
export type Redada = (toca: (p: THREE.Vector3, v: THREE.Vector3) => boolean) => Atrapable[];
export const CAMPO = { delante: 1.15, r: 0.92, alcance: 2.3, cono: 0.35, abre: 0.16, tope: 60, vel: 75, vida: 1.6, boom: 2.4 } as const;

/** ¿Entra en el campo? Tiene que venir hacia ti, por delante y estar a punto de llegar. */
export function entra(eye: THREE.Vector3, dir: THREE.Vector3, p: THREE.Vector3, v: THREE.Vector3): boolean {
  const q = p.clone().sub(eye), l = q.length(); if (l > CAMPO.alcance + v.length() * 0.05) return false; return v.dot(dir) < 0 && (l < 0.4 || q.dot(dir) / l > CAMPO.cono);
}
export interface MagnetoHooks {
  enemies(): Dummy[]; redadas(): Redada[];
  view(): { eye: THREE.Vector3; dir: THREE.Vector3; quat: THREE.Quaternion };
  mano(): THREE.Vector3;
  onHit(d: Dummy, at: THREE.Vector3, dmg: number, element: "explosive" | null): void;
  tiembla?(k: number): void; suena?(que: "abre" | "para" | "suelta", n: number): void;
}
interface Preso extends Atrapable { x: number; y: number; giro: number; t: number; desde: THREE.Vector3 }
interface Vuelta extends Atrapable { v: THREE.Vector3; t: number; espera: number }

export class Magneto {
  private campo: CampoMagnetico | null = null; private presos: Preso[] = []; private vueltas: Vuelta[] = []; private k = 0; private g: GadgetSpec | null = null; private t = 0;
  constructor(private scene: THREE.Scene, private hooks: MagnetoHooks) {}
  get activo() { return !!this.g; }
  get atrapados() { return this.presos.length; }
  get devueltos() { return this.vueltas.length; }
  abre(g: GadgetSpec) { if (this.g) return false; this.g = g; this.t = 0; this.campo ??= new CampoMagnetico(this.scene, GADGET_KINDS.magshield.color, CAMPO.r); this.hooks.suena?.("abre", 0); return true; }
  /** ¿Para un golpe a distancia que viene de `from`? (los que no son un proyectil con cuerpo) */
  para(from: THREE.Vector3 | undefined): boolean { if (!this.g || this.k < 0.5 || !from) return false; const { eye, dir } = this.hooks.view(), q = from.clone().sub(eye); return q.dot(dir) / Math.max(0.01, q.length()) > CAMPO.cono; }
  /** `sigue`: botón pulsado; `queda`: medidor; `consume`: gasta parte de él. */
  update(dt: number, sigue = false, queda = 0, consume: (n: number) => void = () => {}) {
    if (dt <= 0) return; const F = animeFx(this.scene), H = this.hooks, c = GADGET_KINDS.magshield.color, { eye, dir, quat } = H.view(), centro = eye.clone().addScaledVector(dir, CAMPO.delante);
    if (this.g) {
      this.t += dt; consume(dt / Math.max(0.5, this.g.duration)); if ((!sigue && this.t > 0.2) || queda <= 0) { this.suelta(); } else {
        const m = H.mano(); F.esfera(m, c, 0.035, dt, 2); if (Math.random() < dt * 10) { const a = Math.random() * 6.283; F.rayo(m, centro.clone().add(new THREE.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(CAMPO.r * 0.92).applyQuaternion(quat)), c, { ancho: 0.012, vida: 0.12, ramas: 1, golpe: false }); }
        if (this.k > 0.4) for (const red of H.redadas()) for (const p of red((q, v) => this.presos.length < CAMPO.tope && entra(eye, dir, q, v))) this.atrapa(p, centro, quat);
      }
    }
    this.k += ((this.g ? 1 : 0) - this.k) * Math.min(1, dt / CAMPO.abre * 2.2); this.campo?.pon(centro, quat, this.k, dt);
    for (const p of this.presos) { p.t += dt; p.giro += dt * 1.4; const e = Math.min(1, p.t / 0.18), w = new THREE.Vector3(p.x + Math.sin(p.giro * 2) * 0.012, p.y + Math.cos(p.giro * 2.6) * 0.012, 0).applyQuaternion(quat).add(centro); p.mesh.position.lerpVectors(p.desde, w, 1 - (1 - e) * (1 - e)); p.mesh.rotation.z += dt * 6; if (Math.random() < dt * 0.8) F.descarga(p.mesh.position, c, 0.07, 1); }
    this.vuelve(dt);
  }
  private atrapa(p: Atrapable, centro: THREE.Vector3, quat: THREE.Quaternion) {
    const q = p.mesh.position.clone().sub(centro).applyQuaternion(quat.clone().invert()), l = Math.hypot(q.x, q.y), m = CAMPO.r * 0.8, s = l > m ? m / l : 1; this.scene.add(p.mesh);
    this.presos.push({ ...p, x: q.x * s, y: q.y * s, giro: Math.random() * 6, t: 0, desde: p.mesh.position.clone() }); this.campo?.golpe(q.x * s, q.y * s); this.hooks.tiembla?.(0.04); this.hooks.suena?.("para", this.presos.length);
  }
  /** Cierra el campo y devuelve lo atrapado, en una ráfaga muy corta, a lo que hay en la mira. */
  suelta() {
    const g = this.g; this.g = null; if (!g) return; const n = this.presos.length; if (!n) return; const { eye, dir } = this.hooks.view(), F = animeFx(this.scene), c = GADGET_KINDS.magshield.color;
    const lejos = eye.clone().addScaledVector(dir, 60), pared = segmentBlocked(eye, lejos), foe = this.hooks.enemies().filter((d) => d.alive).map((d) => { const v = d.center.sub(eye), a = v.dot(dir); return { a, l: v.addScaledVector(dir, -a).length(), s: d.kind.scale ?? 1 }; }).filter((x) => x.a > 1 && x.l < 0.9 * x.s && (!pared || x.a < pared.distanceTo(eye))).sort((x, y) => x.a - y.a)[0];
    const meta = eye.clone().addScaledVector(dir, foe ? foe.a : pared ? pared.distanceTo(eye) : 40);
    this.presos.forEach((p, i) => { const v = meta.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.012 * meta.distanceTo(eye))).sub(p.mesh.position).normalize(); p.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v); this.vueltas.push({ mesh: p.mesh, boom: p.boom, dmg: p.dmg * g.power, v: v.multiplyScalar(CAMPO.vel), t: CAMPO.vida, espera: Math.min(0.22, i * 0.012) }); });
    this.presos = []; const p = eye.clone().addScaledVector(dir, CAMPO.delante); F.pulso(p, c, 1.3, 0.25); F.lineas(p, c, 1.4, Math.min(24, 8 + n)); F.impacto(p, c, 0.5 + Math.min(0.6, n * 0.03)); this.hooks.tiembla?.(0.15 + Math.min(0.3, n * 0.015)); this.hooks.suena?.("suelta", n);
  }
  private vuelve(dt: number) {
    const F = animeFx(this.scene), c = GADGET_KINDS.magshield.color;
    this.vueltas = this.vueltas.filter((q) => {
      if ((q.espera -= dt) > 0) return true; q.t -= dt; const a = q.mesh.position.clone(); q.mesh.position.addScaledVector(q.v, dt); const b = q.mesh.position, u = q.v.clone().normalize(), l = q.v.length() * dt, pared = segmentBlocked(a, b); let dado: Dummy | null = null, mejor = pared ? pared.distanceTo(a) : l + 0.2;
      for (const d of this.hooks.enemies()) { if (!d.alive) continue; const v = d.center.sub(a), av = v.dot(u); if (av < -0.3 || av > mejor + 0.4) continue; if (v.addScaledVector(u, -av).length() < 0.62 * (d.kind.scale ?? 1)) { dado = d; mejor = av; } }
      const at = dado ? dado.center : pared; if (!at) { F.dardo(b, u, c, 1.2, 0.05); if (q.t > 0) return true; }
      this.scene.remove(q.mesh); if (!at) return false;
      if (q.boom) { F.explosion(at.clone(), c, CAMPO.boom, { rayos: true }); for (const d of this.hooks.enemies()) { const s = d.center.distanceTo(at); if (d.alive && s < CAMPO.boom + 0.5) this.hooks.onHit(d, d.center, q.dmg * (1 - 0.5 * Math.min(1, s / CAMPO.boom)), "explosive"); } }
      else { F.impacto(at.clone(), c, 0.35); if (dado) { this.hooks.onHit(dado, dado.center, q.dmg, null); dado.push(u.clone().setY(0).normalize(), 0.4); } }
      return false;
    });
  }
  clear() { this.g = null; this.k = 0; for (const p of [...this.presos, ...this.vueltas]) this.scene.remove(p.mesh); this.presos = []; this.vueltas = []; this.campo?.dispose(); this.campo = null; }
}
