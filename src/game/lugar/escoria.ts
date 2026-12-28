// Escoria que se vuelca (2-8): cae de un caldero o de una tolva, llena un hueco y se enfría a la vista. Recién caída quema; luego hace
// costra, que aguanta a quien pasa deprisa y se abre bajo quien se para; al final es suelo firme, o un parapeto si cayó en llano. A los
// enemigos les hace lo mismo. `Vertido` es la cuenta pura (se prueba sin pantalla); `EscoriaMontada` la enseña.
import * as THREE from "three";
import type { Escoria } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { gateSound } from "../audio";
import type { Dummy } from "../dummies";
import { costra } from "./cadena";
import { caldoQueCae } from "./grua";
import { castiga } from "./castigo";
import type { Montaje } from "./obra";
import type { Caja } from "./planta";
import * as F from "./piezasfundicion";

/** Segundos de cada fase: sirena, caída, al rojo y con costra. */
export const VERTIDO = { aviso: 2.4, cae: 4.2, quema: 6, costra: 8 };
/** Lo que aguanta la costra a quien se queda quieto, y a qué velocidad vuelve a cuajar. */
export const AGUANTE = 1.7;
export type FaseEscoria = "nada" | "aviso" | "cae" | "quema" | "costra" | "firme";
const ORDEN = ["aviso", "cae", "quema", "costra"] as const;
export class Vertido {
  fase: FaseEscoria = "nada"; t = 0; /** Cuánto lleva cediendo la costra (0..1). */ cede = 0;
  constructor(readonly e: Escoria) {}
  /** Avanza; devuelve la fase en la que acaba de entrar. `peso`: hay alguien encima. */
  tick(dt: number, tiene: (m: string) => boolean, peso = false): FaseEscoria | null {
    if (this.fase === "nada") { if (!tiene(this.e.con)) return null; this.fase = "aviso"; this.t = 0; return "aviso"; }
    if (this.fase === "firme" || (this.e.eterna && this.fase === "quema")) { this.t += dt; return null; } this.t += dt; this.cede = this.fase === "costra" ? Math.max(0, Math.min(1, this.cede + (peso ? dt / AGUANTE : -dt / 0.8))) : 0;
    if (this.t < VERTIDO[this.fase]) return null; this.t -= VERTIDO[this.fase]; const i = ORDEN.indexOf(this.fase); this.fase = ORDEN[i + 1] ?? "firme"; this.cede = 0; return this.fase;
  }
  /** Parte del hueco que ya está llena (0..1). */
  get lleno() { return this.fase === "nada" || this.fase === "aviso" ? 0 : this.fase === "cae" ? this.t / VERTIDO.cae : 1; }
  /** Altura de la cara de arriba. */
  get y() { return this.e.fondo + (this.e.y - this.e.fondo) * this.lleno; }
  /** Lo que brilla (1 = recién caída, 0 = fría). */
  get calor() { switch (this.fase) { case "cae": return 1; case "quema": return this.e.eterna ? 0.74 + 0.05 * Math.sin(this.t * 1.7) : 1 - 0.55 * (this.t / VERTIDO.quema) ** 2; case "costra": return Math.max(0.24 * (1 - this.t / VERTIDO.costra), this.cede * 0.8); default: return 0; } }
  dentro(x: number, z: number, m = 0) { const e = this.e; return x > e.x0 - m && x < e.x1 + m && z > e.z0 - m && z < e.z1 + m; }
  /** ¿Quema estar de pie ahí? (la costra, solo cuando ha cedido) */
  quema(x: number, y: number, z: number): boolean { return this.dentro(x, z) && y > this.e.fondo - 0.4 && y < this.y + 0.35 && (this.fase === "cae" || this.fase === "quema" || (this.fase === "costra" && this.cede >= 1)); }
  /** ¿Es un sitio por el que los enemigos no deben ir ahora? Lo de abajo, en cuanto se llena; lo de arriba, hasta que es firme. */
  cierra(x: number, y: number, z: number): boolean {
    if (!this.dentro(x, z, 0.3)) return false; const e = this.e; if (e.eterna) return this.fase !== "nada" && y > e.fondo - 0.1 && y < e.y + 0.05; if (Math.abs(y - e.y) < 0.05) return this.dentro(x, z) && this.fase !== "firme"; return this.lleno > 0 && y > e.fondo - 0.1 && y < e.y - 0.05;
  }
}

export interface MundoEscoria { O: THREE.Vector3; m: Montaje; tiene(m: string): boolean; zg(z: string): THREE.Group; caja(c: Caja): THREE.Box3; molde(g: THREE.BufferGeometry, s: string): THREE.Mesh; geo(c: Caja): THREE.BufferGeometry; gente(): Dummy[]; escena(): THREE.Scene | null; dana(k: number): void; cambia(): void }
/** Escoria fría, para multiplicar sobre la piedra: placas de distinto tono, picadas, con la grieta en negro. */
let FRIA: THREE.DataTexture | null = null;
function fria() {
  if (FRIA) return FRIA; const n = 256, d = new Uint8Array(n * n * 4), P = Array.from({ length: 30 }, (_, i) => [(i * 97.3 + i * i * 3.1) % n, (i * i * 41.7 + i * 23) % n, 0.4 + ((i * 7) % 11) / 32]), ru = (x: number, y: number) => { const q = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return q - Math.floor(q); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 1e9, b = 1e9, t = 1; const wx = x + 5 * Math.sin(y * 0.0982) + 2.5 * Math.sin(y * 0.2945 + 1), wy = y + 5 * Math.sin(x * 0.0982 + 2) + 2.5 * Math.sin(x * 0.2945); for (const [px, py, k] of P) { const u = Math.abs(((wx - px + n * 1.5) % n) - n / 2), v = Math.abs(((wy - py + n * 1.5) % n) - n / 2), q = Math.hypot(u, v); if (q < a) { b = a; a = q; t = k; } else if (q < b) b = q; }
    const g = Math.max(0, 1 - (b - a) / 5), poro = ru(x >> 1, y >> 1) > 0.955 ? 0.55 : 1, k = 255 * Math.max(0.05, t * (0.86 + 0.28 * ru(x, y)) * poro * (1 - g * 0.85) + (b - a > 5 && b - a < 8 ? 0.06 : 0)), o = (y * n + x) * 4; d[o] = k; d[o + 1] = k * 0.96; d[o + 2] = k * 0.92; d[o + 3] = 255; }
  FRIA = new THREE.DataTexture(d, n, n); FRIA.wrapS = FRIA.wrapT = THREE.RepeatWrapping; FRIA.magFilter = THREE.LinearFilter; FRIA.minFilter = THREE.LinearMipmapLinearFilter; FRIA.generateMipmaps = true; FRIA.anisotropy = 4; FRIA.needsUpdate = true; return FRIA;
}
const AMBAR = 0xffa21e, CO = new THREE.Color();
export class EscoriaMontada {
  readonly k: Vertido; private readonly bloque: THREE.Group; private readonly piel: THREE.Mesh; private readonly piedra: THREE.Mesh; private readonly matPiel: THREE.MeshBasicMaterial; private readonly caja: THREE.Box3; private readonly molde: THREE.Mesh; private readonly marca: THREE.Mesh; private readonly chorro: THREE.Mesh; private readonly uT = { value: 0 }; private readonly giro: THREE.Mesh;
  private readonly tren: THREE.Group | null = null; private readonly cuba: THREE.Group | null = null; private llega = 0; private readonly boca: [number, number, number]; private t = 0; private suena = 0; private quemo = 0; private chispa = 0; private hecho = false;
  constructor(readonly e: Escoria, private readonly s: MundoEscoria) {
    const k = (this.k = new Vertido(e)), z = s.zg(e.zona), w = e.x1 - e.x0, d = e.z1 - e.z0, h = e.y - e.fondo, cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2, suelta = (g: THREE.BufferGeometry, mat: THREE.Material) => { const m = new THREE.Mesh(g, mat); m.userData.noMerge = m.userData.noBlock = true; return m; };
    this.bloque = s.m.suelta(F.losaEscoria(w, h, d), cx, e.y, cz, 0, true); this.bloque.visible = false; z.add(this.bloque);
    // Lo que brilla: la cara de arriba y los costados, un dedo por fuera de la piedra
    const map = costra().clone(); map.needsUpdate = true; map.repeat.set(1, 1); this.matPiel = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    const g = new THREE.BoxGeometry(w + 0.03, h, d + 0.03).translate(0, -h / 2 + 0.05, 0), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const [a, b] = Math.abs(n.getY(i)) > 0.5 ? [p.getX(i), p.getZ(i)] : Math.abs(n.getX(i)) > 0.5 ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)]; uv.setXY(i, a / 3.2, b / 3.2); }
    this.piedra = suelta(g, new THREE.MeshBasicMaterial({ map: fria(), blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false })); this.piedra.renderOrder = 1; this.piedra.visible = false; z.add(this.piedra); this.piel = suelta(g, this.matPiel); this.piel.renderOrder = 2; this.piel.visible = false; z.add(this.piel);
    // Raya de aviso en el suelo, chorro y giratorio
    this.marca = suelta(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: AMBAR, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.marca.position.set(cx, e.fondo + 0.06, cz); this.marca.visible = false; z.add(this.marca);
    this.chorro = suelta(new THREE.CylinderGeometry(1, 0.62, 1, 20, 28, true).translate(0, -0.5, 0), caldoQueCae(this.uT)); this.chorro.visible = false; z.add(this.chorro);
    this.giro = suelta(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshBasicMaterial({ color: AMBAR })); const [bx, by, bz] = e.boca;
    if (e.caldero) { // (vagón con la cuba en su cuna: vuelca de lado, hacia `caldero`)
      const q = e.caldero === "n" ? -1 : 1; this.tren = new THREE.Group(); this.tren.userData.noMerge = true; this.tren.position.set(bx, by, bz); const pon = (l: ReturnType<typeof F.vagonEscoria>, y: number) => { const o = s.m.suelta(l, bx, by, bz, 0, true); o.position.set(0, y, 0); this.tren!.add(o); return o; }; pon(F.vagonEscoria(), 0); this.cuba = pon(F.cubaEscoria(), EJE_CUBA); this.giro.position.set(1.75, 2.2, 0); this.tren.add(this.giro); z.add(this.tren); this.boca = [bx, by + 0.7, bz + q * 1.3];
    } else { this.boca = [bx, by, bz]; this.giro.position.set(bx + 0.9, by - 0.15, bz); z.add(this.giro); }
    const c: Caja = { x0: e.x0, x1: e.x1, y0: 0, y1: h, z0: e.z0, z1: e.z1 }; this.caja = s.caja({ ...c, y0: -99, y1: -98 }); this.molde = s.molde(s.geo({ ...c, y0: -h, y1: 0 }), "hormigon"); this.molde.position.set(s.O.x, -99, s.O.z); this.molde.updateMatrixWorld(); this.llega = !e.llega || s.tiene(e.llega) ? 1 : 0; this.pinta(); k.t = 0;
  }
  private pinta() {
    const { k, e, s } = this, y = k.y, hay = k.lleno > 0.01, calor = k.calor; this.bloque.visible = this.piedra.visible = hay; if (hay) { const cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2; this.bloque.position.set(cx, y - (k.cede > 0 ? k.cede * 0.1 : 0), cz); this.piel.position.copy(this.bloque.position); this.piedra.position.copy(this.bloque.position); }
    const late = 1 + 0.08 * Math.sin(this.t * 3.1); this.piel.visible = hay && calor > 0.01; this.matPiel.color.copy(CO.setRGB((0.3 + calor * 3.4) * late, 0.04 + calor * calor * 1.5, 0.01 + calor * calor * calor * 0.45)).multiplyScalar(Math.min(1, calor * 5)); if (k.fase === "cae") this.matPiel.map!.offset.y = (this.t * 0.35) % 1;
    const av = k.fase === "aviso"; this.marca.visible = av; (this.marca.material as THREE.MeshBasicMaterial).opacity = av ? 0.22 + 0.22 * Math.sin(this.t * 9) : 0; (this.giro.material as THREE.MeshBasicMaterial).color.setHex(AMBAR).multiplyScalar((av || k.fase === "cae" || k.fase === "quema") && Math.sin(this.t * 11) > -0.2 ? 3.2 : 0.16);
    // El caldero se vuelca durante el aviso y vuelve a su sitio cuando acaba de caer
    const v = av ? suave(k.t / VERTIDO.aviso) : k.fase === "cae" ? 1 : k.fase === "quema" ? 1 - suave(k.t / 4) : 0; if (this.cuba) this.cuba.rotation.x = (e.caldero === "n" ? -1 : 1) * 1.42 * v; if (this.tren) { this.tren.visible = this.llega > 0; this.tren.position.x = e.boca[0] + (1 - suave(this.llega)) * 46; }
    const cae = k.fase === "cae" ? Math.min(1, k.t / 0.35) * Math.min(1, (VERTIDO.cae - k.t) / 0.7) : 0, [bx, by, bz] = this.boca; this.chorro.visible = cae > 0.02; const r = (e.caldero ? 0.46 : 0.55) * cae * (1 + 0.08 * Math.sin(this.t * 31)); this.chorro.position.set(bx, by, bz); this.chorro.scale.set(r * 1.4, Math.max(0.1, by - y), r);
    const tope = hay ? y : -99; this.caja.min.y = hay ? e.fondo : -99; this.caja.max.y = hay ? y : -98; this.molde.position.y = tope + s.O.y; this.molde.updateMatrixWorld();
  }
  update(dt: number, p: THREE.Vector3) {
    const { k, e, s } = this, O = s.O, x = p.x - O.x, z = p.z - O.z, d = Math.hypot(Math.max(e.x0 - x, 0, x - e.x1), Math.max(e.z0 - z, 0, z - e.z1)); if (!dt) return; this.t += dt; this.uT.value = this.t % 600;
    if (this.llega < 1 && s.tiene(e.llega!)) { if (!this.llega) gateSound("bolt", 4); const a = this.llega; this.llega = Math.min(1, this.llega + dt / 5.5); if ((this.suena -= dt) <= 0) { this.suena = 0.45; gateSound("bolt", 8 + d * 0.3); } if (a < 1 && this.llega >= 1) gateSound("slam", 5 + d * 0.3); this.pinta(); }
    if (k.fase === "firme" && this.hecho) return; const encima = k.dentro(x, z) && Math.abs(p.y - k.y) < 0.3, y0 = k.y, f = k.tick(dt, (m) => s.tiene(m), encima);
    if (f === "aviso") this.suena = 0; if (k.fase === "nada") return; if ((k.fase === "aviso" || k.fase === "cae") && (this.suena -= dt) <= 0) { this.suena = 0.6; gateSound("unlock", 3 + d * 0.4); } if (f === "cae") gateSound("slam", 2 + d * 0.4); if (f === "cae" || f === "firme") s.cambia();
    // (a quien pille debajo lo levanta con ella: que nadie se quede encajado)
    if (k.fase === "cae" && k.dentro(x, z, 0.3) && p.y > e.fondo - 0.4 && p.y < k.y + 0.05 && k.y > y0) p.y = k.y + 0.02;
    const fx = (n: number, r: number) => { const c = s.escena(); if (c) animeFx(c).lineas(new THREE.Vector3(this.boca[0], k.y + 0.15, this.boca[2]).add(O), 0xffa040, r, n, 0.7); }; if (k.fase === "cae" && (this.chispa -= dt) <= 0) { this.chispa = 0.12; fx(6, 1.7); } if (f === null && k.cede >= 1 && this.chispa < -0.5) { this.chispa = 0; }
    if ((this.quemo -= dt) <= 0) { this.quemo = 0.4; if (k.quema(x, p.y, z)) s.dana(k.fase === "costra" ? 7 : 11); for (const q of s.gente()) { const a = q.group.position; if (!q.kind.fly && k.quema(a.x - O.x, a.y, a.z - O.z)) { if (e.eterna && q.kind.boss) continue; castiga(q, Math.max(8, q.maxHp * 0.3)); if (k.fase === "cae") a.y = Math.max(a.y, k.y); } } }
    this.pinta(); this.hecho = k.fase === "firme";
  }
}
/** Altura del eje de la cuba sobre el carril. */
const EJE_CUBA = 2.05;
const suave = (v: number) => { const k = Math.max(0, Math.min(1, v)); return k * k * (3 - 2 * k); };
