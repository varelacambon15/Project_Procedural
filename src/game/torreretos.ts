// SHAFT//, el Descenso: lo que pasa en una planta y hay que resolver peleando o corriendo (28/12): tormenta, asalto por el
// techo, ladrón de datos, carrera por un cofre, y las dos salas de reto (nido: tres oleadas; dianas: cinco blancos repartidos
// por alto y por bajo contra el reloj). Quién y cuándo lo deciden torreeventos.ts y torresalas.ts; aquí, lo que se ve.
import * as THREE from "three";
import type { Dummy } from "./dummies";
import { coverMeshes } from "./props/mesh";
import type { PropPart } from "./props/catalog";

export const RETO = {
  tormenta: { cada: 1.35, aviso: 1.15, radio: 2.5, dano: 24 }, asalto: { tandas: [3, 3, 4], cada: 5, fg: 70 }, ladron: { vida: 1.6, saltos: 4, fg: 130 }, carrera: { s: 34 },
  nido: { olas: [4, 5, 7], pausa: 2.2 }, dianas: { n: 5, s: 16, intentos: 2 }, /** Lejos de la máquina, el reto se corta. */ lejos: 30,
} as const;
/** Gente de cada tanda: más élite cuanto más abajo. */
export function tanda(n: number, estrato: number, r: () => number): string[] { const l = ["cyberpistol", "cyberpistol", "spider", "cyberrifle", "cybersmg", "drone"], e = ["cyberelite", "hound", "stalker"]; return Array.from({ length: n }, (_, i) => (i === 0 && estrato >= 2 && r() < 0.35 + estrato * 0.08 ? e[Math.floor(r() * e.length)] : l[Math.floor(r() * Math.min(l.length, 3 + estrato))])); }

export interface Zona { x: number; z: number; w: number; d: number }
export interface RetoHooks {
  scene: THREE.Scene; jugador(): THREE.Vector3; suelo(x: number, z: number, y: number): number; /** Sitio libre de una sala. */ hueco(s: Zona, p: THREE.Vector3): THREE.Vector3; crea(k: string, at: THREE.Vector3): Dummy; llega(at: THREE.Vector3): void;
  rayo(at: THREE.Vector3): void; explota(at: THREE.Vector3, radio: number, dano: number): void; nombre(d: Dummy, afijos: string[]): void; tirable(o: THREE.Object3D, on: boolean): void; suena(que: "llave" | "santuario" | "aviso", at: THREE.Vector3): void;
  di(k: string, p?: Record<string, string | number>): void; fg(n: number): number; cofre(id: "verde" | "azul" | "morado", at: THREE.Vector3, yaw: number): THREE.Group; quitaCofre(g: THREE.Group): void; nivel(): number; estrato(): number;
}
const nuevo = (color: number, op = 0.8) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const P = (shape: PropPart["shape"], role: PropPart["role"], x: number, y: number, z: number, q: Partial<PropPart>): PropPart => ({ shape, role, x, y, z, ...q });
/** Blanco: disco con aro, cruz y pinzas, sobre un brazo telescópico. */
const dianaParts = (alto: number): PropPart[] => [
  P("cyl", "dark", 0, 0.05, 0, { r: 0.26, h: 0.1, seg: 12 }), P("cyl", "metal", 0, 0.13, 0, { r: 0.17, h: 0.07, seg: 12 }), P("cyl", "steel", 0, alto * 0.3, 0, { r: 0.055, h: alto * 0.6 }), P("cyl", "dark", 0, alto * 0.72, 0, { r: 0.038, h: alto * 0.4 }), P("box", "metal", 0, alto - 0.3, -0.05, { w: 0.14, h: 0.12, d: 0.12 }),
  P("cyl", "dark", 0, alto, 0, { r: 0.31, h: 0.07, rot: [Math.PI / 2, 0, 0], seg: 20 }), P("torus", "accent", 0, alto, 0.04, { r: 0.27, r2: 0.018 }), P("torus", "accent", 0, alto, 0.045, { r: 0.16, r2: 0.012 }), P("cyl", "glow", 0, alto, 0.045, { r: 0.07, h: 0.03, rot: [Math.PI / 2, 0, 0], seg: 14 }),
  ...[0, 1, 2].map((i) => { const a = i * 2.094 + 0.52; return P("box", "steel", Math.cos(a) * 0.3, alto + Math.sin(a) * 0.3, 0, { w: 0.1, h: 0.07, d: 0.12, rot: [0, 0, a] }); }),
];

interface Rayo { at: THREE.Vector3; t: number; g: THREE.Mesh }
interface Diana { g: THREE.Group; viva: boolean; t: number }
export class Retos {
  private rayos: Rayo[] = []; private tT = -1; private asaltoN = -1; private asaltoT = 0; private zona: Zona | null = null; private gente: Dummy[] = [];
  private ladrones: { d: Dummy; v: number; saltos: number; t: number; z: Zona }[] = []; private regalo: { g: THREE.Group; luz: THREE.Mesh; t: number } | null = null;
  /** Reto de sala en marcha. */ reto: { id: "nido" | "dianas"; z: Zona; ola: number; t: number; at: THREE.Vector3; yaw: number; acaba(ok: boolean): void } | null = null; private dianas: Diana[] = []; private r = Math.random;
  constructor(private h: RetoHooks) {}
  tormenta(on: boolean) { this.tT = on ? 0.6 : -1; }
  asalto(z: Zona) { this.zona = z; this.asaltoN = 0; this.asaltoT = 0.4; this.gente = []; }
  ladron(z: Zona) { const p = this.h.jugador(), at = this.h.hueco(z, p), d = this.h.crea("drone", at); for (const l of d.layers) l.max = l.value = l.max * RETO.ladron.vida; this.h.llega(at); this.h.nombre(d, ["ladron"]); this.ladrones.push({ d, v: 1, saltos: RETO.ladron.saltos, t: 1.5, z }); }
  carrera(z: Zona) {
    const p = this.h.jugador(), at = this.h.hueco(z, new THREE.Vector3(z.x, p.y, z.z)), g = this.h.cofre("azul", at, Math.atan2(p.x - at.x, p.z - at.z)), luz = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 7, 20, 1, true), nuevo(0x5ab4ff, 0.22)); luz.position.copy(at).setY(at.y + 3.5); luz.userData.noBlock = true; this.h.scene.add(luz); this.regalo = { g, luz, t: RETO.carrera.s };
  }
  acabaCarrera() { const q = this.regalo; if (!q) return; quita(q.luz); if (!q.g.userData.open) { this.h.quitaCofre(q.g); this.h.di("to.ev.carrera.f"); } this.regalo = null; }
  /** Segundos o blancos que le quedan al reto de sala (para el cartel). */
  get cuenta() { const q = this.reto; return !q ? null : q.id === "dianas" ? { k: "dianas" as const, n: this.dianas.filter((d) => d.viva).length, s: Math.ceil(q.t) } : { k: "nido" as const, n: q.ola, s: this.gente.filter((d) => d.alive).length }; }
  empieza(id: "nido" | "dianas", z: Zona, at: THREE.Vector3, yaw: number, acaba: (ok: boolean) => void) { if (this.reto) return; this.reto = { id, z, ola: 0, t: id === "nido" ? 1 : RETO.dianas.s, at, yaw, acaba }; this.gente = []; this.h.suena("aviso", at); if (id === "dianas") this.ponDianas(z); }
  /** Cinco blancos separados entre sí: los que se puedan, encima de algo. */
  private ponDianas(z: Zona) {
    const l: THREE.Vector3[] = []; for (let i = 0; i < 260 && l.length < RETO.dianas.n; i++) { const x = z.x + (this.r() - 0.5) * (z.w - 4), c = z.z + (this.r() - 0.5) * (z.d - 4), y = this.h.suelo(x, c, 9), sep = 7 - i * 0.02; if (l.length < 3 && i < 170 ? y < 1 : y > 7) continue; if (l.some((q) => Math.hypot(q.x - x, q.z - c) < sep)) continue; l.push(new THREE.Vector3(x, y, c)); }
    const p = this.h.jugador(); this.dianas = l.map((at) => { const g = new THREE.Group(); g.position.copy(at); g.rotation.y = Math.atan2(p.x - at.x, p.z - at.z); g.add(...coverMeshes(dianaParts(1.5), 0xffa63a)); const D: Diana = { g, viva: true, t: 0 }; for (const o of g.children) { o.userData.noBlock = true; o.userData.onShot = () => this.cae(D); this.h.tirable(o, true); } this.h.scene.add(g); this.h.rayo(at); return D; });
  }
  private cae(d: Diana) { if (!d.viva) return; d.viva = false; this.h.suena("santuario", d.g.position); for (const o of d.g.children) this.h.tirable(o, false); if (this.dianas.every((x) => !x.viva)) this.fin(true); }
  private fin(ok: boolean) { const q = this.reto; if (!q) return; this.reto = null; for (const d of this.dianas) if (d.viva) { d.viva = false; for (const o of d.g.children) this.h.tirable(o, false); } if (ok) { const g = this.h.cofre(q.id === "nido" ? "morado" : "azul", q.at.clone(), q.yaw); g.userData.locked = false; this.h.suena("llave", q.at); this.h.di(`to.sl.${q.id}.si`); } else this.h.di(`to.sl.${q.id}.no`); q.acaba(ok); }
  private suelta(n: number, z: Zona) { const p = this.h.jugador(); for (const k of tanda(n, this.h.estrato(), this.r)) { const at = this.h.hueco(z, p); this.h.llega(at); this.gente.push(this.h.crea(k, at)); } }
  update(dt: number) {
    const p = this.h.jugador(), T = RETO.tormenta;
    if (this.tT >= 0 && (this.tT -= dt) <= 0) { this.tT = T.cada; const a = this.r() * 6.28, k = this.r() * 3.2, x = p.x + Math.cos(a) * k, z = p.z + Math.sin(a) * k, at = new THREE.Vector3(x, this.h.suelo(x, z, p.y + 1), z), g = new THREE.Mesh(new THREE.RingGeometry(T.radio * 0.9, T.radio, 40), nuevo(0x86b8ff)); g.rotation.x = -Math.PI / 2; g.position.copy(at).setY(at.y + 0.06); this.h.scene.add(g); this.rayos.push({ at, t: T.aviso, g }); this.h.suena("aviso", at); }
    for (const q of this.rayos) { q.t -= dt; const k = 1 - Math.max(0, q.t) / T.aviso; q.g.scale.setScalar(1.25 - 0.25 * k); (q.g.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.65 * k * (0.6 + 0.4 * Math.sin(k * k * 40)); if (q.t <= 0) { quita(q.g); this.h.rayo(q.at); this.h.explota(q.at.clone().setY(q.at.y + 0.5), T.radio, T.dano * this.h.nivel()); } } this.rayos = this.rayos.filter((q) => q.t > 0);
    if (this.asaltoN >= 0 && this.zona) { const A = RETO.asalto; if (this.asaltoN < A.tandas.length) { if ((this.asaltoT -= dt) <= 0) { this.suelta(A.tandas[this.asaltoN++], this.zona); this.asaltoT = A.cada; } } else if (this.gente.every((d) => !d.alive)) { this.asaltoN = -1; this.h.di("to.ev.asalto.si", { n: this.h.fg(A.fg) }); this.h.suena("llave", p); } }
    for (const q of this.ladrones) {
      if (!q.d.alive) { q.t = -9; this.h.di("to.ev.ladron.si", { n: this.h.fg(RETO.ladron.fg) }); this.h.suena("llave", q.d.group.position); continue; }
      const max = q.d.layers.reduce((a, l) => a + l.max, 0), v = q.d.layers.reduce((a, l) => a + l.value, 0) / max, pos = q.d.group.position; q.t -= dt; // (a cada buen golpe, o si te le echas encima, salta a otro sitio de la sala)
      if (q.saltos > 0 && q.t <= 0 && (q.v - v > 0.2 || Math.hypot(pos.x - p.x, pos.z - p.z) < 4)) { q.v = v; q.t = 1.3; q.saltos--; this.h.llega(pos.clone()); const at = this.h.hueco(q.z, p.clone().add(new THREE.Vector3(this.r() - 0.5, 0, this.r() - 0.5).multiplyScalar(14))); pos.x = at.x; pos.z = at.z; this.h.llega(pos.clone()); }
    } this.ladrones = this.ladrones.filter((q) => q.t > -9 || q.d.alive);
    if (this.regalo) { const q = this.regalo; q.t -= dt; (q.luz.material as THREE.MeshBasicMaterial).opacity = q.g.userData.open ? 0 : 0.14 + 0.1 * Math.abs(Math.sin(q.t * (q.t < 8 ? 6 : 2.4))); if (q.g.userData.open || q.t <= 0) this.acabaCarrera(); }
    const R = this.reto; if (R) {
      if (Math.hypot(p.x - R.z.x, p.z - R.z.z) > RETO.lejos) this.fin(false);
      else if (R.id === "dianas") { if ((R.t -= dt) <= 0) this.fin(false); }
      else if (this.gente.every((d) => !d.alive)) { if (R.ola >= RETO.nido.olas.length) this.fin(true); else if ((R.t -= dt) <= 0) { this.suelta(RETO.nido.olas[R.ola++], R.z); R.t = RETO.nido.pausa; this.h.di("to.sl.nido.ola", { n: R.ola, m: RETO.nido.olas.length }); } }
    }
    // (el blanco abatido se dobla hacia atrás y se recoge en el suelo)
    for (const d of this.dianas) if (!d.viva) { d.t += dt; d.g.rotation.x = -Math.min(1.45, d.t * d.t * 14); if (d.t > 0.9) d.g.position.y -= dt * 0.8; if (d.t > 1.6) tira(d.g); } this.dianas = this.dianas.filter((d) => d.t <= 1.6);
  }
  quita() { for (const q of this.rayos) quita(q.g); this.rayos = []; this.tT = this.asaltoN = -1; if (this.regalo) quita(this.regalo.luz); this.regalo = null; for (const d of this.dianas) { for (const o of d.g.children) this.h.tirable(o, false); tira(d.g); } this.dianas = []; this.ladrones = []; this.gente = []; this.reto = null; }
}
function quita(m: THREE.Mesh) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
function tira(g: THREE.Group) { g.removeFromParent(); for (const o of g.children) (o as THREE.Mesh).geometry.dispose(); }
