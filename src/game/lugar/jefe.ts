// El jefe de un nivel a mano: vive de los circuitos que has encendido. Con uno conectado no le entra nada (se ve el arco que lo
// alimenta, y de dónde sale); al cortarlo a mano se queda aturdido y vulnerable hasta que tira del siguiente. No sale de su sala.
import * as THREE from "three";
import type { JefeSala } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { gateSound } from "../audio";
import type { Dummy } from "../dummies";
import type { Guion } from "./guion";

export interface Trono { O: THREE.Vector3; guion: Guion; yo: THREE.Vector3; escena(): THREE.Scene | null; vivos(): Dummy[] }
const AZUL = 0x7fd0ff, A = new THREE.Vector3(), B = new THREE.Vector3();
/** Qué circuito lo alimenta con esa vida y esos cortes, y si está protegido. `i` = el último que ha pedido. */
export function turno(c: JefeSala["circuitos"], i: number, f: number, cortado: (k: number) => boolean): { i: number; protegido: boolean } {
  if (i < 0) return { i: 0, protegido: true }; if (!cortado(i)) return { i, protegido: true };
  return i + 1 < c.length && f <= c[i].hasta ? { i: i + 1, protegido: true } : { i, protegido: false };
}
export class Jefe {
  private i = -1; private d: Dummy | null = null; private tArco = 0; private pide = 0; private readonly zonas = new Map<THREE.Object3D, unknown>(); private protegido = false; private readonly meta = new THREE.Vector3();
  constructor(readonly j: JefeSala, private readonly s: Trono) {}
  private dentro(x: number, z: number, r: number, out: THREE.Vector3) { const { O } = this.s, cx = this.j.x + O.x, cz = this.j.z + O.z, dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz), k = l > r ? r / l : 1; out.x = cx + dx * k; out.z = cz + dz * k; return l > r; }
  /** Va a por ti dentro de su sala. Si te sales, vuelve hacia la columna y te espera de cara (no se planta en la puerta ni pega al aire). */
  private manda(d: Dummy, c: NonNullable<Dummy["chase"]>) {
    const { range, speed } = c, { j } = this, yo = new THREE.Vector3(), p = d.group.position;
    c.target = () => {
      const { O } = this.s; yo.copy(this.s.yo).add(O).setY(0); const fuera = Math.hypot(yo.x - j.x - O.x, yo.z - j.z - O.z) > j.r + 2; c.range = fuera ? -1 : range; c.speed = speed; if (!fuera) return yo;
      this.meta.copy(p).setY(0); if (!this.dentro(yo.x, yo.z, j.r * 0.55, this.meta) || Math.hypot(this.meta.x - p.x, this.meta.z - p.z) < 0.5) { c.speed = 0; return yo; } return this.meta;
    };
  }
  private escuda(d: Dummy, si: boolean) { d.invulnerable = si; for (const h of d.hitboxes) { if (!this.zonas.has(h)) this.zonas.set(h, h.userData.zone); h.userData.zone = si ? "shield" : this.zonas.get(h); } }
  update(dt: number) {
    const { guion: g, O } = this.s, j = this.j, d = (this.d ??= this.s.vivos()[0] ?? null); if (!d || !d.alive) return;
    if (this.i < 0) { d.needsLos = false; if (j.vida) for (const l of d.layers) { l.max = Math.round(l.max * j.vida); l.value = l.max; } if (d.chase) this.manda(d, d.chase); }
    let v = 0, m = 0; for (const l of d.layers) { v += l.value; m += l.max; }
    const t = turno(j.circuitos, this.i, v / Math.max(1, m), (k) => g.tiene(j.circuitos[k].corte));
    if (t.i !== this.i) { this.i = t.i; const c = j.circuitos[t.i]; this.pide = 1.2; g.haz([{ hacer: "marca", id: c.vivo }, ...(c.al ?? [])]); }
    if (t.protegido !== this.protegido || this.zonas.size === 0) {
      this.protegido = t.protegido; this.escuda(d, t.protegido); const e = this.s.escena(), p = d.group.position; if (!t.protegido) { (d as unknown as { stunT: number }).stunT = 4; gateSound("slam", 2); if (e) { const fx = animeFx(e); fx.descarga(A.copy(p).setY(p.y + 2.4), AZUL, 2.2, 16); fx.escombro(p, 2, 10, 0.02); } }
    }
    const p = d.group.position; if (this.dentro(p.x, p.z, j.r + 0.4, B)) { p.x = B.x; p.z = B.z; }
    // El arco que lo alimenta: del borne de esa pared a su espalda
    if (this.pide > 0) this.pide -= dt; const e = this.s.escena(); if (!t.protegido || !e || (this.tArco -= dt) > 0) return; this.tArco = 0.07 + Math.random() * 0.06; const c = j.circuitos[t.i];
    animeFx(e).rayo(A.set(c.en[0], c.en[1], c.en[2]).add(O), B.copy(p).setY(p.y + 3.1), AZUL, { ancho: this.pide > 0 ? 0.13 : 0.06, vida: 0.14, ramas: 2, golpe: Math.random() < 0.12 });
  }
}
