// SHAFT//, el Descenso: lo que pasa en una planta y hay que resolver peleando o corriendo (28/12): tormenta, asalto por el
// techo, ladrón de datos, carrera por un cofre, y las dos salas de reto (nido: tres oleadas; dianas: cinco blancos repartidos
// por alto y por bajo contra el reloj). Quién y cuándo lo deciden torreeventos.ts y torresalas.ts; aquí, lo que se ve.
import * as THREE from "three";
import type { Dummy } from "./dummies";
import { coverMeshes } from "./props/mesh";
import type { PropPart } from "./props/catalog";
import type { RetoId } from "./torresalas";

export const RETO = {
  tormenta: { cada: 1.35, aviso: 1.15, radio: 2.5, dano: 24 }, asalto: { tandas: [3, 3, 4], cada: 5, fg: 70 }, ladron: { vida: 1.6, saltos: 4, fg: 130 }, carrera: { s: 34 },
  nido: { olas: [4, 5, 7], pausa: 2.2 }, dianas: { n: 5, s: 16, intentos: 2 },
  /** Caja fuerte: segundos dentro del círculo; fuera se para. */ caja: { s: 22, radio: 4.2, tanda: 3, cada: 5.5 }, /** Piñata: cristales de datos (los grandes aguantan tres tiros y pagan más). */ pinata: { n: 12, grandes: 3, s: 22, fg: 14, fgGrande: 45 },
  /** Estampida: rodantes bomba por tandas. */ estampida: { olas: [3, 4, 5, 6], cada: 4.2 }, /** Lluvia de botín entre descargas. */ lluvia: { s: 20, cada: 0.85, vida: 6, fg: 12 },
  /** Bomba: tres detonadores repartidos; si no caen a tiempo, revienta junto a la máquina. */ bomba: { n: 3, vida: 6, s: 38, tanda: 3, cada: 9, radio: 11, dano: 85 }, /** Luz que se va y vuelve, y sala con poca gravedad: oleadas con esa regla puesta. */ parpadeo: { olas: [4, 5], cada: 4 }, ingravida: { olas: [4, 5, 5] }, /** Duelo: un solo élite, que salta cada vez que pierde un cuarto de vida. */ duelo: { vida: 1.7, saltos: 3 },
  /** Lejos de la máquina, el reto se corta. */ lejos: 30,
} as const;
/** Gente de cada tanda: más élite cuanto más abajo. */
export function tanda(n: number, estrato: number, r: () => number): string[] { const l = ["cyberpistol", "cyberpistol", "spider", "cyberrifle", "cybersmg", "drone"], e = ["cyberelite", "hound", "stalker"]; return Array.from({ length: n }, (_, i) => (i === 0 && estrato >= 2 && r() < 0.35 + estrato * 0.08 ? e[Math.floor(r() * e.length)] : l[Math.floor(r() * Math.min(l.length, 3 + estrato))])); }

export interface Zona { x: number; z: number; w: number; d: number }
export interface RetoHooks {
  scene: THREE.Scene; jugador(): THREE.Vector3; suelo(x: number, z: number, y: number): number; /** Sitio libre de una sala. */ hueco(s: Zona, p: THREE.Vector3): THREE.Vector3; crea(k: string, at: THREE.Vector3): Dummy; llega(at: THREE.Vector3): void;
  rayo(at: THREE.Vector3): void; explota(at: THREE.Vector3, radio: number, dano: number): void; nombre(d: Dummy, afijos: string[]): void; tirable(o: THREE.Object3D, on: boolean): void; /** Regla del nivel mientras dura el reto. */ regla?(id: "gravedad" | "sinluz", on: boolean): void; /** Estallido de un cristal. */ rompe?(at: THREE.Vector3, grande: boolean): void; suena(que: "llave" | "santuario" | "aviso", at: THREE.Vector3): void;
  di(k: string, p?: Record<string, string | number>): void; fg(n: number): number; cofre(id: "verde" | "azul" | "morado", at: THREE.Vector3, yaw: number): THREE.Group; quitaCofre(g: THREE.Group): void; nivel(): number; estrato(): number;
}
/** Retos de aguantar oleadas. */
const olasDe = (id: RetoId): readonly number[] | null => (id === "nido" || id === "parpadeo" || id === "ingravida" ? RETO[id].olas : null);
const vidaDe = (d?: Dummy | null) => (!d || !d.alive ? 0 : d.layers.reduce((a, l) => a + l.value, 0) / Math.max(1, d.layers.reduce((a, l) => a + l.max, 0)));
const UNO = new THREE.Vector3(1, 1, 1);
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
interface Cristal { g: THREE.Group; vida: number; grande: boolean; viva: boolean; t: number; y: number }
interface Bulto { g: THREE.Group; y: number; t: number; suelo: number }
/** Cristal de datos: racimo de prismas tallados que nacen de una base rota. */
const baseCristal = (k: number): PropPart[] => [P("cyl", "dark", 0, 0.05, 0, { r: 0.34 * k, h: 0.1, seg: 9 }), P("cyl", "metal", 0, 0.12, 0, { r: 0.27 * k, h: 0.06, seg: 9 }), ...[0, 1, 2, 3].map((i) => P("box", "steel", Math.cos(i * 1.57) * 0.3 * k, 0.14, Math.sin(i * 1.57) * 0.3 * k, { w: 0.07, h: 0.2 * k, d: 0.1, rot: [0, -i * 1.57, 0.35] }))];
const AGUJAS: [number, number, number, number][] = [[0, 0, 1.35, 0.17], [0.17, 0.06, 0.95, 0.11], [-0.16, 0.1, 0.85, 0.105], [0.05, -0.18, 0.7, 0.095], [-0.09, 0.2, 0.58, 0.08], [-0.15, -0.13, 0.5, 0.075], [0.2, -0.1, 0.42, 0.06]];
const MAT_CRISTAL = [0x1f9c94, 0xc47a1c].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.28, roughness: 0.16, metalness: 0.25, flatShading: true }));
function agujas(k: number, grande: boolean): THREE.Mesh[] {
  return AGUJAS.map(([x, z, h, r], i) => { const H = h * k, R = r * k, g = new THREE.LatheGeometry([new THREE.Vector2(R * 0.72, 0), new THREE.Vector2(R, H * 0.3), new THREE.Vector2(R * 0.82, H * 0.74), new THREE.Vector2(0.001, H)], 6), m = new THREE.Mesh(g, MAT_CRISTAL[grande ? 1 : 0]); m.position.set(x * k, 0.08, z * k); m.rotation.set(z * 2.1, i * 0.9, -x * 2.1); return m; });
}
/** Detonador: maletín abierto sobre trípode, con carga, cables y antena. */
const detonadorParts: PropPart[] = [...[0, 1, 2].map((i) => P("cyl", "dark", Math.cos(i * 2.094) * 0.2, 0.3, Math.sin(i * 2.094) * 0.2, { r: 0.022, h: 0.66, rot: [-Math.sin(i * 2.094) * 0.42, 0, Math.cos(i * 2.094) * 0.42] })), P("box", "metal", 0, 0.7, 0, { w: 0.62, h: 0.2, d: 0.44 }), P("box", "dark", 0, 0.81, 0, { w: 0.56, h: 0.02, d: 0.38 }), P("box", "steel", 0, 1.0, -0.22, { w: 0.62, h: 0.4, d: 0.05, rot: [-0.18, 0, 0] }), P("box", "dark", 0, 1.0, -0.188, { w: 0.54, h: 0.32, d: 0.02, rot: [-0.18, 0, 0] }), P("box", "glow", 0, 1.05, -0.168, { w: 0.3, h: 0.1, d: 0.012, rot: [-0.18, 0, 0] }), ...[0, 1, 2].map((i) => P("cyl", "accent", -0.16 + i * 0.13, 0.875, 0.02, { r: 0.05, h: 0.3, rot: [Math.PI / 2, 0, 0], seg: 12 })), ...[0, 1].map((i) => P("box", "dark", -0.03, 0.88, -0.07 + i * 0.17, { w: 0.42, h: 0.115, d: 0.03 })), P("cyl", "steel", 0.25, 1.35, -0.2, { r: 0.008, h: 0.7 }), P("cyl", "accent", 0.25, 1.71, -0.2, { r: 0.02, h: 0.04 }), P("box", "dark", 0.24, 0.85, 0.1, { w: 0.08, h: 0.07, d: 0.16 }), ...[-1, 1].map((s) => P("box", "steel", s * 0.27, 0.7, 0.225, { w: 0.05, h: 0.08, d: 0.02 }))];
/** Paquete de fragmentos que cae. */
const bultoParts: PropPart[] = [P("box", "accent", 0, 0.3, 0, { w: 0.52, h: 0.44, d: 0.38 }), P("box", "dark", 0, 0.3, 0, { w: 0.56, h: 0.09, d: 0.42 }), ...[-1, 1].flatMap((s) => [P("box", "steel", s * 0.2, 0.3, 0, { w: 0.05, h: 0.48, d: 0.42 }), P("box", "dark", s * 0.24, 0.07, 0, { w: 0.09, h: 0.06, d: 0.42 })]), P("box", "glow", 0, 0.3, 0.215, { w: 0.14, h: 0.05, d: 0.01 }), P("torus", "metal", 0, 0.55, 0, { r: 0.09, r2: 0.016 })];
export class Retos {
  private rayos: Rayo[] = []; private tT = -1; private asaltoN = -1; private asaltoT = 0; private zona: Zona | null = null; private gente: Dummy[] = [];
  private ladrones: { d: Dummy; v: number; saltos: number; t: number; z: Zona }[] = []; private regalo: { g: THREE.Group; luz: THREE.Mesh; t: number } | null = null;
  /** Reto de sala en marcha. */ reto: { id: RetoId; z: Zona; ola: number; t: number; at: THREE.Vector3; yaw: number; acaba(ok: boolean): void } | null = null; private dianas: Diana[] = []; private cristales: Cristal[] = []; private bultos: Bulto[] = []; private deton: Cristal[] = []; private duelista: { d: Dummy; v: number; saltos: number } | null = null; private pita = 0; private luzT = 0; private reglas = new Set<"gravedad" | "sinluz">(); private aro: THREE.Mesh | null = null; private olaT = 0; private ganado = 0; private r = Math.random;
  constructor(private h: RetoHooks) {}
  tormenta(on: boolean) { this.tT = on ? 0.6 : -1; }
  asalto(z: Zona) { this.zona = z; this.asaltoN = 0; this.asaltoT = 0.4; this.gente = []; }
  ladron(z: Zona) { const p = this.h.jugador(), at = this.h.hueco(z, p), d = this.h.crea("drone", at); for (const l of d.layers) l.max = l.value = l.max * RETO.ladron.vida; this.h.llega(at); this.h.nombre(d, ["ladron"]); this.ladrones.push({ d, v: 1, saltos: RETO.ladron.saltos, t: 1.5, z }); }
  carrera(z: Zona) {
    const p = this.h.jugador(), at = this.h.hueco(z, new THREE.Vector3(z.x, p.y, z.z)), g = this.h.cofre("azul", at, Math.atan2(p.x - at.x, p.z - at.z)), luz = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 7, 20, 1, true), nuevo(0x5ab4ff, 0.22)); luz.position.copy(at).setY(at.y + 3.5); luz.userData.noBlock = true; this.h.scene.add(luz); this.regalo = { g, luz, t: RETO.carrera.s };
  }
  acabaCarrera() { const q = this.regalo; if (!q) return; quita(q.luz); if (!q.g.userData.open) { this.h.quitaCofre(q.g); this.h.di("to.ev.carrera.f"); } this.regalo = null; }
  /** Segundos o blancos que le quedan al reto de sala (para el cartel). */
  get cuenta() { const q = this.reto; return !q ? null : q.id === "caja" ? { k: "caja" as const, n: Math.round((1 - q.t / RETO.caja.s) * 100), s: Math.ceil(q.t) } : q.id === "pinata" ? { k: "pinata" as const, n: this.cristales.filter((d) => d.viva).length, s: Math.ceil(q.t) } : q.id === "lluvia" ? { k: "lluvia" as const, n: this.ganado, s: Math.ceil(q.t) } : q.id === "estampida" ? { k: "estampida" as const, n: q.ola, s: this.gente.filter((d) => d.alive).length } : q.id === "bomba" ? { k: "bomba" as const, n: this.deton.filter((d) => d.viva).length, s: Math.ceil(q.t) } : q.id === "duelo" ? { k: "duelo" as const, n: Math.round(vidaDe(this.duelista?.d) * 100), s: 0 } : q.id === "dianas" ? { k: "dianas" as const, n: this.dianas.filter((d) => d.viva).length, s: Math.ceil(q.t) } : { k: q.id as "nido" | "parpadeo" | "ingravida", n: q.ola, s: this.gente.filter((d) => d.alive).length }; }
  empieza(id: RetoId, z: Zona, at: THREE.Vector3, yaw: number, acaba: (ok: boolean) => void) { if (this.reto) return; this.reto = { id, z, ola: 0, t: id === "nido" || id === "estampida" || id === "duelo" || id === "parpadeo" || id === "ingravida" ? 1 : RETO[id].s, at, yaw, acaba }; this.gente = []; this.h.suena("aviso", at); if (id === "dianas") this.ponDianas(z); this.ganado = 0; this.olaT = 1.2; if (id === "pinata") this.ponCristales(z); if (id === "ingravida") this.pon("gravedad", true); if (id === "parpadeo") this.luzT = RETO.parpadeo.cada; if (id === "bomba") { this.pita = 0; this.ponDetonadores(z); } if (id === "duelo") { const p = this.h.jugador(), a = this.lejos(z, p), d = this.h.crea("cyberelite", a); for (const l of d.layers) l.max = l.value = l.max * RETO.duelo.vida; this.h.llega(a); this.h.nombre(d, ["duelista"]); this.duelista = { d, v: 1, saltos: RETO.duelo.saltos }; this.gente = [d]; } if (id === "caja") { const R = RETO.caja.radio, m = new THREE.Mesh(new THREE.RingGeometry(R - 0.16, R, 64), nuevo(0x5ab4ff, 0.8)); m.rotation.x = -Math.PI / 2; m.position.copy(at).setY(this.h.suelo(at.x, at.z, at.y + 0.6) + 0.07); m.userData.noBlock = true; this.h.scene.add(m); this.aro = m; } }
  /** Sitios separados entre sí, unos en alto y otros en el suelo. */
  private reparte(z: Zona, n: number, bajos: number, sep0: number) { const l: THREE.Vector3[] = []; for (let i = 0; i < 400 && l.length < n; i++) { const x = z.x + (this.r() - 0.5) * (z.w - 4), c = z.z + (this.r() - 0.5) * (z.d - 4), y = this.h.suelo(x, c, 9), sep = sep0 - i * sep0 / 420; if (y > 7 || (l.length < n - bajos && i < 170 && y < 1) || l.some((q) => Math.hypot(q.x - x, q.z - c) < sep)) continue; l.push(new THREE.Vector3(x, y, c)); } return l; }
  private ponCristales(z: Zona) {
    const C = RETO.pinata; this.cristales = this.reparte(z, C.n, C.n - 3, 4.5).map((at, i) => { const grande = i < C.grandes, g = new THREE.Group(); g.position.copy(at); g.rotation.y = this.r() * 6.28; g.add(...coverMeshes(baseCristal(grande ? 1.5 : 1), 0x6fe0d0), ...agujas(grande ? 1.5 : 1, grande)); const D: Cristal = { g, vida: grande ? 3 : 1, grande, viva: true, t: 0, y: at.y }; for (const o of g.children) { o.userData.noBlock = true; o.userData.onShot = () => this.pica(D); this.h.tirable(o, true); } this.h.scene.add(g); this.h.llega(at); return D; });
  }
  private pica(d: Cristal) { if (!d.viva) return; d.g.scale.setScalar(0.94); if (--d.vida > 0) return; d.viva = false; for (const o of d.g.children) this.h.tirable(o, false); d.g.visible = false; this.ganado += this.h.fg(d.grande ? RETO.pinata.fgGrande : RETO.pinata.fg); this.h.rompe?.(d.g.position.clone().setY(d.y + 0.6), d.grande); this.h.suena("santuario", d.g.position); if (this.cristales.every((x) => !x.viva)) this.fin(true); }
  private ponDetonadores(z: Zona) {
    const p = this.h.jugador(); this.deton = this.reparte(z, RETO.bomba.n, 1, 11).map((at) => { const g = new THREE.Group(); g.position.copy(at); g.rotation.y = Math.atan2(p.x - at.x, p.z - at.z); const luz = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 5, 12, 1, true), nuevo(0xff4030, 0.22)); luz.position.y = 3.6; luz.userData.noBlock = true; g.add(...coverMeshes(detonadorParts, 0xd8402c)); const D: Cristal = { g, vida: RETO.bomba.vida, grande: true, viva: true, t: 0, y: at.y }; for (const o of g.children) { o.userData.noBlock = true; o.userData.onShot = () => this.pincha(D); this.h.tirable(o, true); } g.add(luz); this.h.scene.add(g); this.h.llega(at); return D; });
  }
  private pincha(d: Cristal) { if (!d.viva) return; d.g.scale.setScalar(0.95); if (--d.vida > 0) return; d.viva = false; for (const o of d.g.children) this.h.tirable(o, false); d.g.visible = false; this.h.rompe?.(d.g.position.clone().setY(d.y + 0.8), true); this.h.suena("santuario", d.g.position); if (this.deton.every((x) => !x.viva)) this.fin(true); }
  private pon(id: "gravedad" | "sinluz", on: boolean) { if (this.reglas.has(id) === on) return; if (on) this.reglas.add(id); else this.reglas.delete(id); this.h.regla?.(id, on); }
  private limpiaSala() { this.pon("gravedad", false); this.pon("sinluz", false); for (const d of this.deton) { for (const o of d.g.children) this.h.tirable(o, false); tira(d.g); } this.deton = []; this.duelista = null; if (this.aro) quita(this.aro); this.aro = null; for (const d of this.cristales) { for (const o of d.g.children) this.h.tirable(o, false); tira(d.g); } this.cristales = []; for (const b of this.bultos) tira(b.g); this.bultos = []; }
  /** Cinco blancos separados entre sí: los que se puedan, encima de algo. */
  private ponDianas(z: Zona) {
    const l: THREE.Vector3[] = []; for (let i = 0; i < 260 && l.length < RETO.dianas.n; i++) { const x = z.x + (this.r() - 0.5) * (z.w - 4), c = z.z + (this.r() - 0.5) * (z.d - 4), y = this.h.suelo(x, c, 9), sep = 7 - i * 0.02; if (l.length < 3 && i < 170 ? y < 1 : y > 7) continue; if (l.some((q) => Math.hypot(q.x - x, q.z - c) < sep)) continue; l.push(new THREE.Vector3(x, y, c)); }
    const p = this.h.jugador(); this.dianas = l.map((at) => { const g = new THREE.Group(); g.position.copy(at); g.rotation.y = Math.atan2(p.x - at.x, p.z - at.z); g.add(...coverMeshes(dianaParts(1.5), 0xffa63a)); const D: Diana = { g, viva: true, t: 0 }; for (const o of g.children) { o.userData.noBlock = true; o.userData.onShot = () => this.cae(D); this.h.tirable(o, true); } this.h.scene.add(g); this.h.rayo(at); return D; });
  }
  private cae(d: Diana) { if (!d.viva) return; d.viva = false; this.h.suena("santuario", d.g.position); for (const o of d.g.children) this.h.tirable(o, false); if (this.dianas.every((x) => !x.viva)) this.fin(true); }
  private fin(ok: boolean) { const q = this.reto; if (!q) return; this.reto = null; for (const d of this.dianas) if (d.viva) { d.viva = false; for (const o of d.g.children) this.h.tirable(o, false); } if (q.id === "lluvia" || q.id === "pinata") { this.limpiaSala(); this.h.suena("llave", q.at); this.h.di(`to.sl.${q.id}.${ok || this.ganado > 0 ? "si" : "no"}`, { n: this.ganado }); q.acaba(true); return; } this.limpiaSala();
    if (ok) { const g = this.h.cofre(q.id === "nido" || q.id === "caja" || q.id === "bomba" || q.id === "duelo" || q.id === "parpadeo" || q.id === "ingravida" ? "morado" : "azul", q.at.clone(), q.yaw); g.userData.locked = false; this.h.suena("llave", q.at); this.h.di(`to.sl.${q.id}.si`); } else this.h.di(`to.sl.${q.id}.no`); q.acaba(ok); }
  /** El punto más lejano del jugador de unos cuantos. */
  private lejos(z: Zona, p: THREE.Vector3) { let a = this.h.hueco(z, p); for (let i = 0; i < 6; i++) { const b = this.h.hueco(z, p); if (b.distanceToSquared(p) > a.distanceToSquared(p)) a = b; } return a; }
  private suelta(n: number, z: Zona) { const p = this.h.jugador(); for (const k of tanda(n, this.h.estrato(), this.r)) { const at = this.h.hueco(z, p); this.h.llega(at); this.gente.push(this.h.crea(k, at)); } }
  /** Una descarga que avisa en el suelo, cerca del jugador. */
  private cae2(p: THREE.Vector3) { const T = RETO.tormenta; const a = this.r() * 6.28, k = this.r() * 3.2, x = p.x + Math.cos(a) * k, z = p.z + Math.sin(a) * k, at = new THREE.Vector3(x, this.h.suelo(x, z, p.y + 1), z), g = new THREE.Mesh(new THREE.RingGeometry(T.radio * 0.9, T.radio, 40), nuevo(0x86b8ff)); g.rotation.x = -Math.PI / 2; g.position.copy(at).setY(at.y + 0.06); this.h.scene.add(g); this.rayos.push({ at, t: T.aviso, g }); this.h.suena("aviso", at); }
  update(dt: number) {
    const p = this.h.jugador(), T = RETO.tormenta;
    if (this.tT >= 0 && (this.tT -= dt) <= 0) { this.tT = T.cada; this.cae2(p); }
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
      else if (R.id === "pinata") { for (const d of this.cristales) d.g.scale.lerp(UNO, Math.min(1, dt * 9)); if ((R.t -= dt) <= 0) this.fin(this.ganado > 0); }
      else if (R.id === "bomba") {
        const B = RETO.bomba; for (const d of this.deton) d.g.scale.lerp(UNO, Math.min(1, dt * 9)); if ((this.pita -= dt) <= 0) { this.pita = Math.max(0.22, R.t / 14); this.h.suena("aviso", R.at); }
        if ((R.t -= dt) <= 0) { const a = R.at.clone().setY(R.at.y + 0.8); this.fin(false); this.h.rayo(R.at); this.h.explota(a, B.radio, B.dano * this.h.nivel()); } else if ((this.olaT -= dt) <= 0) { this.olaT = B.cada; if (this.gente.filter((x) => x.alive).length < 7) this.suelta(B.tanda, R.z); }
      } else if (R.id === "duelo") {
        const q = this.duelista; if (!q || !q.d.alive) this.fin(true); else { const v = vidaDe(q.d), pos = q.d.group.position; if (q.saltos > 0 && q.v - v >= 0.25) { q.v = v; q.saltos--; this.h.llega(pos.clone()); const at = this.lejos(R.z, p); pos.x = at.x; pos.z = at.z; this.h.llega(pos.clone()); this.h.suena("aviso", pos); } }
      } else if (R.id === "caja") {
        const C = RETO.caja, d = Math.hypot(p.x - R.at.x, p.z - R.at.z) < C.radio, a = this.aro!; if (d) R.t -= dt; (a.material as THREE.MeshBasicMaterial).color.setHex(d ? 0x57e08a : 0xff5a48); a.rotation.z += dt * (d ? 0.9 : 0.1); if (R.t <= 0) this.fin(true); else if ((this.olaT -= dt) <= 0) { this.olaT = C.cada; if (this.gente.filter((x) => x.alive).length < 7) this.suelta(C.tanda, R.z); }
      } else if (R.id === "estampida") { const E = RETO.estampida.olas; if (R.ola >= E.length) { if (this.gente.every((d) => !d.alive)) this.fin(true); } else if ((R.t -= dt) <= 0 || (R.ola > 0 && R.t < RETO.estampida.cada - 1 && this.gente.every((d) => !d.alive))) { const n = E[R.ola++]; R.t = RETO.estampida.cada; for (let i = 0; i < n; i++) { const at = this.lejos(R.z, p); this.h.llega(at); this.gente.push(this.h.crea("roller", at)); } this.h.di("to.sl.nido.ola", { n: R.ola, m: E.length }); } }
      else if (R.id === "lluvia") {
        const L = RETO.lluvia; if (R.t > 0 && (this.olaT -= dt) <= 0) { this.olaT = L.cada; const at = this.h.hueco(R.z, p), g = new THREE.Group(); const luz = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.3, 4.5, 14, 1, true), nuevo(0xffc24a, 0.2)); luz.position.y = 2.4; luz.userData.noBlock = true; g.add(...coverMeshes(bultoParts, 0xd9962a), luz); g.position.copy(at).setY(at.y + 9); this.h.scene.add(g); this.bultos.push({ g, y: 9, t: 0, suelo: at.y }); if (this.r() < 0.6) this.cae2(p); }
        for (const b of this.bultos) { if (b.y > 0) { b.y = Math.max(0, b.y - dt * 8); if (b.y === 0) this.h.suena("aviso", b.g.position); } else b.t += dt; b.g.position.y = b.suelo + b.y + 0.12 * Math.abs(Math.sin(b.t * 3)); b.g.rotation.y += dt * 1.6; b.g.visible = b.t < L.vida - 1.5 || Math.sin(b.t * 22) > 0; if (b.y < 1.4 && Math.hypot(b.g.position.x - p.x, b.g.position.z - p.z) < 1.35 && Math.abs(p.y - b.suelo) < 2) { b.t = 99; this.ganado += this.h.fg(L.fg); this.h.suena("santuario", b.g.position); } if (b.t > L.vida) tira(b.g); }
        this.bultos = this.bultos.filter((b) => b.t <= L.vida); if ((R.t -= dt) <= 0 && !this.bultos.length) this.fin(this.ganado > 0);
      }
      else { const O = olasDe(R.id)!; if (R.id === "parpadeo" && (this.luzT -= dt) <= 0) { this.luzT = RETO.parpadeo.cada; this.pon("sinluz", !this.reglas.has("sinluz")); this.h.suena("aviso", R.at); } if (this.gente.every((d) => !d.alive)) { if (R.ola >= O.length) this.fin(true); else if ((R.t -= dt) <= 0) { this.suelta(O[R.ola++], R.z); R.t = RETO.nido.pausa; this.h.di("to.sl.nido.ola", { n: R.ola, m: O.length }); } } }
    }
    // (el blanco abatido se dobla hacia atrás y se recoge en el suelo)
    for (const d of this.dianas) if (!d.viva) { d.t += dt; d.g.rotation.x = -Math.min(1.45, d.t * d.t * 14); if (d.t > 0.9) d.g.position.y -= dt * 0.8; if (d.t > 1.6) tira(d.g); } this.dianas = this.dianas.filter((d) => d.t <= 1.6);
  }
  quita() { this.limpiaSala(); for (const q of this.rayos) quita(q.g); this.rayos = []; this.tT = this.asaltoN = -1; if (this.regalo) quita(this.regalo.luz); this.regalo = null; for (const d of this.dianas) { for (const o of d.g.children) this.h.tirable(o, false); tira(d.g); } this.dianas = []; this.ladrones = []; this.gente = []; this.reto = null; }
}
function quita(m: THREE.Mesh) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
function tira(g: THREE.Group) { g.removeFromParent(); for (const o of g.children) (o as THREE.Mesh).geometry.dispose(); }
