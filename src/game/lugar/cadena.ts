// Cadenas de moldes (2-3): el suelo son moldes que avanzan, dan la vuelta al final y vuelven por debajo. Los que llevan caldo queman
// hasta que se enfrían por el camino; los vacíos se pisan y llevan a quien esté encima; los de lingotes tapan. A los enemigos les pasa
// lo mismo. La cuenta (`Cadenas`) es pura y se prueba sin pantalla; `CadenaMontada` la enseña y mueve a la gente.
import * as THREE from "three";
import type { Cadena } from "../../data/niveles/tipos";
import { gateSound } from "../audio";
import { castiga } from "./castigo";
import type { Dummy } from "../dummies";
import type { Caja } from "./planta";
import { NORMAL } from "./planta";
import type { Montaje } from "./obra";
import * as F from "./piezasfundicion";

/** Largo de cada molde y radio de la vuelta. */
export const PASO_MOLDE = 1.6, RADIO = 0.8;
/** Parte del recorrido en la que el caldo todavía quema. */
export const CUAJA = 0.74;
/** Bloque de lingotes que tapa: medio largo, alto. */
export const LINGOTES = { r: 0.62, h: 1.05 };
const AVISO = 2.4;
/** Lo que lleva un molde: caldo, nada o lingotes. */
export type Lleva = "C" | "f" | "l";
export class CintaMoldes {
  des = 0; v = 0; /** Segundos de sirena antes de arrancar (0 = no está avisando). */ aviso = 0; readonly largo: number; readonly total: number; readonly n: number; readonly paso: number; /** Cuánto se ha enfriado lo que había parado encima (0..1). */ frio = 0;
  constructor(readonly c: Cadena) { const [dx] = NORMAL[c.hacia]; this.largo = dx ? c.x1 - c.x0 : c.z1 - c.z0; this.total = 2 * this.largo + 2 * Math.PI * RADIO; this.n = Math.floor(this.total / PASO_MOLDE); this.paso = this.total / this.n; }
  anda(tiene: (m: string) => boolean) { return !this.c.con || tiene(this.c.con); }
  /** Avanza; devuelve lo que acaba de pasar. */
  tick(dt: number, tiene: (m: string) => boolean): "aviso" | "arranca" | null {
    const si = this.anda(tiene); let q: "aviso" | "arranca" | null = null; if (!si) this.aviso = 0; else if (this.c.con && this.v === 0 && this.aviso === 0) { this.aviso = AVISO; q = "aviso"; } else if (this.aviso > 0 && this.v === 0 && (this.aviso -= dt) <= 0) { this.aviso = -1; q = "arranca"; }
    const tira = si && (!this.c.con || this.aviso < 0); this.v = Math.max(0, Math.min(this.c.v, this.v + (tira ? dt : -dt) * 0.9)); this.des = (this.des + this.v * dt) % this.total; if (si && this.c.antes) this.frio = Math.min(1, this.frio + dt / 3); return q;
  }
  /** Recorrido de un punto desde el principio de la cadena (0 = donde empieza la cara de arriba) y a cuánto cae del eje. */
  private local(x: number, z: number): [number, number] { const { c } = this, [dx, dz] = NORMAL[c.hacia]; return [dx > 0 ? x - c.x0 : dx < 0 ? c.x1 - x : dz > 0 ? z - c.z0 : c.z1 - z, dx ? z - (c.z0 + c.z1) / 2 : x - (c.x0 + c.x1) / 2]; }
  private get ancho() { const [dx] = NORMAL[this.c.hacia]; return dx ? this.c.z1 - this.c.z0 : this.c.x1 - this.c.x0; }
  /** Molde que hay bajo un punto de la cara de arriba, o −1. */
  molde(x: number, y: number, z: number, m = 0.15): number { const [u, w] = this.local(x, z); if (u < 0 || u > this.largo || Math.abs(w) > this.ancho / 2 || Math.abs(y - this.c.y) > m) return -1; return Math.floor((((u - this.des) % this.total) + this.total) % this.total / this.paso) % this.n; }
  lleva(i: number): Lleva { const p = this.c.antes && this.frio < 1 ? this.c.antes : this.c.patron; return p[i % p.length] as Lleva; }
  /** Lo que brilla el molde `i` (0 = frío): recién lleno, uno; se va apagando según avanza. */
  brillo(i: number): number { if (this.lleva(i) !== "C") return 0; const u = (i * this.paso + this.paso / 2 + this.des) % this.total; if (u > this.largo) return 0; const k = this.c.antes ? 0.75 * (1 - this.frio) : 1 - u / this.largo; return this.c.antes ? k : u / this.largo < CUAJA ? 0.35 + 0.65 * k : 0.09; }
  /** ¿Quema estar de pie ahí? */
  quema(x: number, y: number, z: number): boolean { const i = this.molde(x, y, z); return i >= 0 && this.lleva(i) === "C" && this.brillo(i) > 0.2; }
  /** Metros por segundo que lleva a quien está encima (también subido a los lingotes). */
  arrastra(x: number, y: number, z: number): [number, number] | null { if (!this.v || (this.molde(x, y, z) < 0 && this.molde(x, y - LINGOTES.h, z) < 0)) return null; const [dx, dz] = NORMAL[this.c.hacia]; return [dx * this.v, dz * this.v]; }
  /** Dónde está el centro de cada molde: metros a lo largo, altura desde la cara de arriba y giro. */
  sitio(i: number): { u: number; y: number; a: number } {
    const s = (i * this.paso + this.paso / 2 + this.des) % this.total, L = this.largo, V = Math.PI * RADIO; if (s < L) return { u: s, y: 0, a: 0 };
    if (s < L + V) { const a = (s - L) / RADIO; return { u: L + RADIO * Math.sin(a), y: RADIO * (Math.cos(a) - 1), a: -a }; } if (s < 2 * L + V) return { u: L - (s - L - V), y: -2 * RADIO, a: -Math.PI };
    const a = (s - 2 * L - V) / RADIO; return { u: -RADIO * Math.sin(a), y: -RADIO * (1 + Math.cos(a)), a: -Math.PI - a };
  }
  /** Centros [x, z] de los bloques de lingotes que van por arriba. */
  bloques(): [number, number][] { const { c } = this, [dx, dz] = NORMAL[c.hacia], out: [number, number][] = []; for (let i = 0; i < this.n; i++) if (this.lleva(i) === "l") { const { u, y, a } = this.sitio(i); if (y === 0 && a === 0 && u > 0.7 && u < this.largo - 0.7) { const w = ((i * 7) % 3) - 1, lado = w * (this.ancho / 2 - 1.3); out.push(dx ? [dx > 0 ? c.x0 + u : c.x1 - u, (c.z0 + c.z1) / 2 + lado] : [(c.x0 + c.x1) / 2 + lado, dz > 0 ? c.z0 + u : c.z1 - u]); } } return out; }
}

export interface MundoCadena { O: THREE.Vector3; m: Montaje; tiene(m: string): boolean; zg(z: string): THREE.Group; caja(c: Caja): THREE.Box3; molde(g: THREE.BufferGeometry, s: string): THREE.Mesh; geo(c: Caja): THREE.BufferGeometry; gente(): Dummy[]; dana(k: number): void; cabe(p: THREE.Vector3, dx: number, dz: number): boolean; cambia(): void }
let COSTRA: THREE.DataTexture | null = null;
/** Caldo con costra: placas más apagadas y grietas que brillan. */
export function costra() {
  if (COSTRA) return COSTRA; const n = 96, d = new Uint8Array(n * n * 4), P = Array.from({ length: 26 }, (_, i) => [(i * 37.7) % n, (i * i * 13.3 + i * 5) % n, 0.45 + ((i * 7) % 10) / 24]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 1e9, b = 1e9, t = 1; for (const [px, py, k] of P) { const u = Math.min(Math.abs(x - px), n - Math.abs(x - px)), v = Math.min(Math.abs(y - py), n - Math.abs(y - py)), q = Math.hypot(u, v) + Math.sin(x * 0.7 + y * 0.4) * 0.6; if (q < a) { b = a; a = q; t = k; } else if (q < b) b = q; } const g = Math.max(0, 1 - (b - a) / 2.6), k = 255 * Math.min(1, t * (0.8 + 0.2 * Math.sin(x * 1.3) * Math.cos(y * 1.7)) + g * 0.6), o = (y * n + x) * 4; d[o] = k; d[o + 1] = k * (0.72 + 0.28 * g); d[o + 2] = k * (0.5 + 0.5 * g); d[o + 3] = 255; }
  COSTRA = new THREE.DataTexture(d, n, n); COSTRA.wrapS = COSTRA.wrapT = THREE.RepeatWrapping; COSTRA.repeat.set(1, 3); COSTRA.magFilter = THREE.LinearFilter; COSTRA.minFilter = THREE.LinearMipmapLinearFilter; COSTRA.generateMipmaps = true; COSTRA.colorSpace = THREE.SRGBColorSpace; COSTRA.needsUpdate = true; return COSTRA;
}
const M = new THREE.Matrix4(), G = new THREE.Matrix4(), CO = new THREE.Color(), BLOQUE: Caja = { x0: -LINGOTES.r, x1: LINGOTES.r, y0: 0, y1: LINGOTES.h, z0: -1.05, z1: 1.05 };
export class CadenaMontada {
  readonly k: CintaMoldes; private readonly tiras: THREE.InstancedMesh[]; private readonly caldo: THREE.InstancedMesh; private readonly lingotes: THREE.InstancedMesh[] = []; private readonly cajas: { b: THREE.Box3; m: THREE.Mesh }[] = []; private readonly giro: THREE.MeshBasicMaterial; private readonly yaw: number; private suena = 0; private quemo = 0; private t = 0; private hechas = false;
  constructor(readonly c: Cadena, private readonly s: MundoCadena) {
    const k = (this.k = new CintaMoldes(c)), [dx, dz] = NORMAL[c.hacia], w = dx ? c.z1 - c.z0 : c.x1 - c.x0, cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, z = s.zg(c.zona); this.yaw = Math.atan2(-dz, dx);
    const varios = (g: THREE.Group, n: number) => g.children.map((q) => { const o = q as THREE.Mesh, i = new THREE.InstancedMesh(o.geometry, o.material, n); i.frustumCulled = false; i.userData.noMerge = i.userData.noBlock = true; z.add(i); return i; });
    this.tiras = varios(s.m.suelta(F.moldeColada(w), cx, c.y + 0.4, cz, this.yaw, true), k.n); this.caldo = new THREE.InstancedMesh(new THREE.BoxGeometry(1.24, 0.03, w - 0.62).translate(0, -0.035, 0), new THREE.MeshBasicMaterial({ toneMapped: false, map: costra() }), k.n); this.caldo.frustumCulled = false; this.caldo.userData.noMerge = this.caldo.userData.noBlock = true; for (let i = 0; i < k.n; i++) this.caldo.setColorAt(i, CO.setRGB(0, 0, 0)); z.add(this.caldo);
    if (c.patron.includes("l")) { const n = Math.ceil(k.n / c.patron.length) * [...c.patron].filter((q) => q === "l").length; this.lingotes = varios(s.m.suelta(F.lingotes(), cx, c.y + 0.4, cz, this.yaw, true), n); const b = dx ? BLOQUE : { ...BLOQUE, x0: BLOQUE.z0, x1: BLOQUE.z1, z0: BLOQUE.x0, z1: BLOQUE.x1 }; for (let i = 0; i < n; i++) this.cajas.push({ b: s.caja({ ...b, y0: -99, y1: -98 }), m: s.molde(s.geo(b), "metal") }); }
    // Bastidor: largueros a los lados, ruedas motrices en las puntas y sus luces ámbar
    const L = k.largo, pon = (p: ReturnType<typeof F.bastidorCadena>) => { const g = s.m.suelta(p, cx, c.y, cz, this.yaw, true); z.add(g); return g; }; const g = pon(F.bastidorCadena(L, w)); this.giro = new THREE.MeshBasicMaterial({ color: 0 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8).translate(a * (L / 2 - 0.4), 0.02, b * (w / 2 + 0.16)), this.giro); q.userData.noMerge = q.userData.noBlock = true; g.add(q); }
    this.pinta();
  }
  private pinta() {
    const { k, c } = this, [dx, dz] = NORMAL[c.hacia], x0 = dx > 0 ? c.x0 : dx < 0 ? c.x1 : (c.x0 + c.x1) / 2, z0 = dz > 0 ? c.z0 : dz < 0 ? c.z1 : (c.z0 + c.z1) / 2;
    for (let i = 0; i < k.n; i++) { const p = k.sitio(i); M.makeRotationY(this.yaw).multiply(G.makeRotationZ(p.a)).setPosition(x0 + dx * p.u, c.y + p.y, z0 + dz * p.u); for (const t of this.tiras) t.setMatrixAt(i, M); this.caldo.setMatrixAt(i, M); const b = k.brillo(i); this.caldo.setColorAt(i, b > 0 ? CO.setRGB(0.25 + b * 3.6, 0.03 + b * b * 1.5, 0.012 + b * b * b * 0.5) : CO.setRGB(0.018, 0.017, 0.017)); }
    for (const t of [...this.tiras, this.caldo]) t.instanceMatrix.needsUpdate = true; if (this.caldo.instanceColor) this.caldo.instanceColor.needsUpdate = true;
    if (this.lingotes.length) { const l = k.bloques(); for (const t of this.lingotes) { t.count = Math.min(l.length, t.instanceMatrix.count); l.forEach(([x, z], i) => { if (i < t.instanceMatrix.count) t.setMatrixAt(i, M.makeRotationY(this.yaw).setPosition(x, c.y, z)); }); t.instanceMatrix.needsUpdate = true; } }
    this.giro.color.setHex(0xffa21e).multiplyScalar((k.aviso > 0 || k.v > 0) && Math.sin(this.t * 11) > -0.2 ? 3 : 0.15);
  }
  update(dt: number, p: THREE.Vector3) {
    const { k, s, c } = this, O = s.O, x = p.x - O.x, z = p.z - O.z, d = Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1)); this.t += dt; const frio = k.frio, f = k.tick(dt, (m) => s.tiene(m)); if (frio < 1 && k.frio >= 1) s.cambia();
    if (f === "aviso") this.suena = 0; if (k.aviso > 0 && (this.suena -= dt) <= 0) { this.suena = 0.6; gateSound("unlock", 3 + d * 0.4); } if (f === "arranca") { gateSound("slam", 2 + d * 0.4); }
    if (dt && k.v > 0 && (this.suena -= dt) <= 0) { this.suena = this.k.paso / k.v; if (d < 24) gateSound("bolt", 7 + d); }
    if (k.v > 0 || k.aviso > 0 || !this.hechas || (c.antes && k.frio > 0 && k.frio < 1)) { this.hechas = true; this.pinta(); }
    // Bloques que tapan (si pillan a alguien, lo atraviesan: que nadie se quede encajado)
    if (this.cajas.length) { const l = k.bloques(); this.cajas.forEach((q, i) => { const e = l[i], [dx] = NORMAL[c.hacia], a = (dx ? LINGOTES.r : 1.05) - 0.02, b = (dx ? 1.05 : LINGOTES.r) - 0.02; if (!e) { q.b.min.y = -99; q.b.max.y = -98; q.m.position.set(0, -99, 0); q.m.updateMatrixWorld(); return; }
      const pilla = Math.abs(x - e[0]) < a + 0.3 && Math.abs(z - e[1]) < b + 0.3 && p.y < c.y + LINGOTES.h - 0.3 && p.y > c.y - 1.6; q.b.min.set(e[0] - a + O.x, pilla ? -99 : c.y, e[1] - b + O.z); q.b.max.set(e[0] + a + O.x, pilla ? -98 : c.y + LINGOTES.h, e[1] + b + O.z); q.m.position.set(e[0] + O.x, c.y + O.y, e[1] + O.z); q.m.updateMatrixWorld(); }); }
    if (!dt) return; const w = k.arrastra(x, p.y, z); if (w && s.cabe(p, w[0] * dt, w[1] * dt)) { p.x += w[0] * dt; p.z += w[1] * dt; }
    if ((this.quemo -= dt) <= 0) { this.quemo = 0.4; if (k.quema(x, p.y, z)) s.dana(8); for (const q of s.gente()) { const a = q.group.position; if (!q.kind.fly && k.quema(a.x - O.x, a.y, a.z - O.z)) castiga(q, Math.max(4, q.maxHp * 0.09)); } }
    if (k.v > 0) for (const q of s.gente()) { const a = q.group.position; if (q.kind.fly) continue; const v = k.arrastra(a.x - O.x, a.y, a.z - O.z); if (v) { a.x += v[0] * dt; a.z += v[1] * dt; } }
  }
  /** ¿Es un sitio por el que los enemigos no deben ir? (con caldo encima) */
  cierra(x: number, y: number, z: number): boolean { return (this.c.patron.includes("C") || (!!this.c.antes && this.k.frio < 1)) && this.k.molde(x, y, z, 0.3) >= 0; }
}
