// Cargas colgadas sobre un hueco (etapa 3, nivel 7). Se sueltan con su torno o cortando el cable de un tiro: caen a plomo, se llevan por
// delante a quien pillen y se quedan abajo como cobertura. `Plomo` es la cuenta pura.
import * as THREE from "three";
import type { Caida, Nivel } from "../../data/niveles/tipos";
import { gateSound, secretSound } from "../audio";
import type { Dummy } from "../dummies";
import { B, C, range, T, W, X90 } from "../props/detail";
import { choquesDe, piezasDe, type Solido } from "./cajas";
import { castiga } from "./castigo";
import type { Montaje } from "./obra";
import type { Caja } from "./planta";
export const PLOMO = { g: 16, /** Radio que barre al caer y el que alcanza al estrellarse. */ barre: 1.7, golpe: 3, /** Caída (m) desde la que se hace daño quien juega, y cuánto por metro de más. */ aguanta: 6, porMetro: 7 };
export class Plomo {
  fase: "cuelga" | "cae" | "puesta" = "cuelga"; v = 0; constructor(public y: number, readonly suelo: number) {}
  tick(dt: number, suelta: boolean): "suelta" | "golpe" | null {
    if (this.fase === "cuelga") { if (!suelta) return null; this.fase = "cae"; return "suelta"; }
    if (this.fase !== "cae") return null; this.v += PLOMO.g * dt; this.y -= this.v * dt; if (this.y > this.suelo) return null; this.y = this.suelo; this.fase = "puesta"; return "golpe";
  }
}
/** Lo que duele caerse desde `h` metros. */
export const batacazo = (h: number) => (h <= PLOMO.aguanta ? 0 : Math.round((h - PLOMO.aguanta) * PLOMO.porMetro));
export interface MundoCaida { n: Nivel; O: THREE.Vector3; m: Montaje; zg(z: string): THREE.Group; tiene(m: string): boolean; marca(m: string): void; caja(c: Caja): THREE.Box3; molde(g: THREE.BufferGeometry, s: string): THREE.Mesh; geo(c: Caja): THREE.BufferGeometry; shootables: THREE.Object3D[]; gente(): Dummy[]; dana(n: number): void; revienta(x: number, y: number, z: number): void; cambia(): void }
const LEJOS = -900;
export class CaidaMontada {
  readonly k: Plomo; private readonly g = new THREE.Group(); private readonly cable: THREE.Mesh; private readonly diana: THREE.Mesh; private readonly sol: Solido[]; private readonly cajas: { b: THREE.Box3; c: Caja; puesta: boolean }[] = []; private readonly moldes: THREE.Mesh[] = []; private readonly dados = new Set<Dummy>(); private yoDado = false; private t: number;
  constructor(readonly c: Caida, private readonly s: MundoCaida) {
    this.k = new Plomo(c.y, c.suelo); this.t = c.x * 1.7 + c.z; const abajo = { id: c.pieza, x: c.x, z: c.z, y: c.suelo, giro: c.giro ?? 0, variante: c.variante, zona: c.zona }, l = piezasDe({ ...s.n, muebles: [abajo] }, s.m.obra); this.sol = choquesDe(l);
    const b = l[0].bultos[0], u = s.m.suelta([...l[0].partes, ...[-1, 1].flatMap((q) => [B("dark", 0.07, b.h + 0.05, b.d + 0.06, q * b.w * 0.3, b.h / 2, 0, undefined, 0), W("steel", 0.016, [q * b.w * 0.3, b.h, 0], [q * b.w * 0.15, b.h + 0.42, 0], [0, b.h + 0.8, 0])]), T("steel", 0.09, 0.022, 0, b.h + 0.86, 0), C("yellow", 0.09, 0.2, 0, b.h + 1.02, 0, undefined, 0.7, 12)], c.x, c.y, c.z, c.giro ?? 0, true); u.position.set(0, 0, 0); this.g.add(u); this.g.position.set(c.x, c.y, c.z); this.g.userData.noMerge = this.g.userData.noBlock = true; s.zg(c.zona).add(this.g);
    const y0 = c.y + b.h + 1.1, L = c.cable - y0; this.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, L, 8), new THREE.MeshStandardMaterial({ color: 0x3a3f42, metalness: 0.7, roughness: 0.5 })); this.cable.position.set(c.x, y0 + L / 2, c.z); this.cable.userData.noMerge = this.cable.userData.noBlock = true; s.zg(c.zona).add(this.cable);
    const t = c.torno, polea = [B("dark", 0.5, 0.1, 0.3, 0, -0.05, 0, undefined, 0.01), ...[-1, 1].map((q) => B("metal", 0.03, 0.34, 0.24, q * 0.08, -0.24, 0, undefined, 0)), C("steel", 0.15, 0.09, 0, -0.32, 0, [0, 0, Math.PI / 2], 1, 20)]; s.zg(c.zona).add(s.m.suelta(polea, c.x, c.cable + 0.25, c.z, 0));
    s.zg(c.zona).add(s.m.suelta([B("dark", 0.5, 0.05, 0.42, 0, 0.025, 0, undefined, 0.01), ...[-1, 1].map((q) => B("yellow", 0.05, 0.95, 0.34, q * 0.2, 0.5, 0, undefined, 0.01)), C("rubber", 0.13, 0.32, 0, 0.72, 0, [0, 0, Math.PI / 2], 1, 20), ...range(5).map((i) => T("steel", 0.135, 0.012, -0.12 + i * 0.06, 0.72, 0, [0, Math.PI / 2, 0])), C("steel", 0.03, 0.56, 0.05, 0.72, 0, [0, 0, Math.PI / 2], 1, 10), W("steel", 0.02, [0.32, 0.72, 0], [0.33, 0.84, 0.08], [0.33, 0.94, 0.16]), C("red", 0.035, 0.14, 0.4, 0.94, 0.16, [0, 0, Math.PI / 2], 1, 10), B("red", 0.2, 0.12, 0.03, 0, 1.0, 0.16, undefined, 0.01), C("steel", 0.02, 0.05, 0, 1.0, 0.18, X90, 1, 8)], t.x, t.y, t.z, t.giro)); // (el torno, con su tambor y su manivela)
    this.diana = new THREE.Mesh(new THREE.BoxGeometry(0.34, Math.min(5, L), 0.34)); this.diana.position.set(c.x, y0 + Math.min(5, L) / 2, c.z).add(s.O); this.diana.userData = { surface: "metal", sinFisica: true, onShot: () => { if (this.k.fase === "cuelga") s.marca(c.con); } }; this.diana.raycast = function (this: THREE.Mesh, r, h) { const n = h.length; THREE.Mesh.prototype.raycast.call(this, r, h); for (let i = n; i < h.length; i++) h[i].face = null; }; this.diana.updateMatrixWorld(true); s.shootables.push(this.diana);
    for (const q of this.sol) { const b2 = s.caja(q.c); b2.min.y += LEJOS; b2.max.y += LEJOS; this.cajas.push({ b: b2, c: q.c, puesta: false }); const m = s.molde(s.geo(q.c), q.suena); m.position.y = s.O.y + LEJOS; m.updateMatrixWorld(); this.moldes.push(m); }
  }
  tapa(x: number, y: number, z: number) { return this.k.fase === "puesta" && this.sol.some(({ c }) => y < c.y1 - 0.3 && y + 1.6 > c.y0 && x > c.x0 - 0.35 && x < c.x1 + 0.35 && z > c.z0 - 0.35 && z < c.z1 + 0.35); }
  update(dt: number, p: THREE.Vector3) {
    const { s, c, k } = this, O = s.O, f = k.tick(dt, s.tiene(c.con)), d = Math.hypot(p.x - O.x - c.x, p.z - O.z - c.z); this.t += dt;
    if (f === "suelta") { this.cable.visible = false; this.diana.position.y = LEJOS; this.diana.updateMatrixWorld(); gateSound("unlock", 1.5 + d * 0.3); secretSound("trigger", 2 + d * 0.3); }
    if (k.fase === "cuelga") { this.g.rotation.set(Math.sin(this.t * 0.7) * 0.012, Math.sin(this.t * 0.31) * 0.05, Math.sin(this.t * 0.9) * 0.012); return; }
    this.g.position.y = k.y;
    if (k.fase === "cae" || f === "golpe") {
      const r = f ? PLOMO.golpe : PLOMO.barre, alto = (y: number) => y + 1.7 > k.y - 0.4 && y < k.y + 2.6;
      for (const q of s.gente()) { const a = q.group.position; if (!this.dados.has(q) && alto(a.y) && Math.hypot(a.x - O.x - c.x, a.z - O.z - c.z) < r) { this.dados.add(q); castiga(q, q.maxHp * 1.4); } }
      if (!this.yoDado && alto(p.y) && d < (f ? 2.4 : 1.5)) { this.yoDado = true; s.dana(f ? 45 : 60); }
      this.g.rotation.x += dt * 0.05;
    }
    if (f === "golpe") { this.g.rotation.set(0, (c.x % 1) * 0.1, 0.03); gateSound("slam", 1 + Math.hypot(d, p.y - k.y) * 0.18); s.revienta(c.x, c.suelo, c.z); for (const m of this.moldes) { m.position.y = O.y; m.updateMatrixWorld(); } s.cambia(); }
    if (k.fase === "puesta") for (const q of this.cajas) if (!q.puesta) { const e = q.c, x = p.x - O.x, z = p.z - O.z; if (x > e.x0 - 0.36 && x < e.x1 + 0.36 && z > e.z0 - 0.36 && z < e.z1 + 0.36 && p.y < e.y1 - 0.02 && p.y + 1.75 > e.y0) continue; q.puesta = true; q.b.min.y -= LEJOS; q.b.max.y -= LEJOS; } // (a quien pille debajo no lo encierra)
  }
}
