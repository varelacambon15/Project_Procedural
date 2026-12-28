// El torno del taller (2-6): se le cargan materiales en el orden que se quiera y los va labrando de uno en uno; el último tarda más y es
// cuando vienen a por ti. `Labor` es la cuenta pura (se prueba sin pantalla); `TornoMontado` lo enseña: plato, carro, viruta y pilotos.
import * as THREE from "three";
import type { Efecto, Torno } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { gateSound } from "../audio";
import type { Montaje } from "./obra";
import * as F from "./piezasfundicion";

export class Labor {
  /** Los que faltan por labrar, en el orden en que llegaron. */ readonly cola: number[] = []; hechas = 0; /** Segundos que lleva la de ahora. */ t = 0; private readonly vistos = new Set<number>();
  constructor(readonly d: Torno) {}
  get anda() { return this.cola.length > 0; } get ultima() { return this.anda && this.hechas === this.d.trabajos.length - 1; }
  get dura() { return this.ultima ? this.d.ultima : this.d.dura; } /** 0–1 de la de ahora. */ get va() { return this.anda ? Math.min(1, this.t / this.dura) : 0; }
  /** Avanza; devuelve lo que toca que pase. */
  tick(dt: number, tiene: (m: string) => boolean): { empieza?: number; acaba?: number; al: Efecto[] } {
    const antes = this.anda; let empieza: number | undefined, acaba: number | undefined; const al: Efecto[] = [];
    this.d.trabajos.forEach((m, i) => { if (!this.vistos.has(i) && tiene(m)) { this.vistos.add(i); this.cola.push(i); } });
    if (!antes && this.anda) { this.t = 0; empieza = this.cola[0]; al.push(...(this.d.al[this.hechas] ?? [])); }
    if (this.anda && (this.t += dt) >= this.dura) { acaba = this.cola.shift(); this.hechas++; this.t = 0; if (this.hechas === this.d.trabajos.length) al.push(...this.d.fin); else if (this.anda) { empieza = this.cola[0]; al.push(...(this.d.al[this.hechas] ?? [])); } }
    return { empieza, acaba, al };
  }
}
export interface MundoTorno { O: THREE.Vector3; m: Montaje; tiene(m: string): boolean; zg(z: string): THREE.Group; escena(): THREE.Scene | null; haz(l: Efecto[]): void }
const LARGO = 1.7, TROZOS = 12;
export class TornoMontado {
  readonly k: Labor; private readonly raiz = new THREE.Group(); private readonly plato: THREE.Object3D; private readonly carro: THREE.Object3D; private readonly tocho: THREE.Group; private readonly discos: THREE.Mesh[]; private readonly mat: THREE.MeshStandardMaterial; private readonly luz: THREE.MeshBasicMaterial; private v = 0; private giro = 0; private humea = 0; private suena = 0; private t = 0;
  constructor(readonly d: Torno, private readonly s: MundoTorno) {
    this.k = new Labor(d); const pon = (p: ReturnType<typeof F.aspas>) => { const g = s.m.suelta(p, d.x, d.y, d.z, d.giro, true, 0xffa030); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); return g; }; this.raiz.position.set(d.x, d.y, d.z); this.raiz.rotation.y = d.giro; s.zg(d.zona).add(this.raiz);
    this.plato = new THREE.Group(); this.plato.add(pon(F.platoTorno())); this.plato.position.set(-1.12, 1.2, 0); this.carro = new THREE.Group(); this.carro.add(pon(F.carroTorno())); this.carro.position.set(0.9, 0, 0); this.raiz.add(this.plato, this.carro);
    this.mat = new THREE.MeshStandardMaterial({ color: 0x9a948a, metalness: 0.85, roughness: 0.35 }); this.tocho = new THREE.Group(); this.tocho.position.set(-1.02, 1.2, 0); const g = new THREE.CylinderGeometry(0.17, 0.17, LARGO / TROZOS, 28).rotateZ(Math.PI / 2); this.discos = Array.from({ length: TROZOS }, (_, i) => { const m = new THREE.Mesh(g, this.mat); m.position.x = ((i + 0.5) * LARGO) / TROZOS; m.userData.noMerge = m.userData.noBlock = true; this.tocho.add(m); return m; }); this.tocho.visible = false; this.raiz.add(this.tocho);
    this.luz = new THREE.MeshBasicMaterial({ color: 0x0c2a14 }); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 14), this.luz); b.position.set(-2, 2.02, -0.1); b.userData.noMerge = b.userData.noBlock = true; this.raiz.add(b);
  }
  update(dt: number, p: THREE.Vector3) {
    const { k, d, s } = this, D = Math.hypot(p.x - s.O.x - d.x, p.z - s.O.z - d.z, p.y - d.y), f = k.tick(dt, (m) => s.tiene(m)); this.t += dt;
    if (f.acaba !== undefined) { gateSound("slam", 4 + D * 0.4); gateSound("unlock", 2 + D * 0.4); } if (f.empieza !== undefined) { this.mat.color.setHex(d.colores[f.empieza] ?? 0x9a948a); gateSound("bolt", 2 + D * 0.4); } if (f.al.length) s.haz(f.al);
    this.v += ((k.anda ? 1 : 0) - this.v) * Math.min(1, dt * 2.5); this.giro = (this.giro + this.v * dt * 21) % 6.2832; this.plato.rotation.x = this.tocho.rotation.x = this.giro; this.tocho.visible = k.anda; this.luz.color.setHex(k.anda ? 0xff8a18 : 0x59ffb0).multiplyScalar(k.anda ? 1.3 + 0.7 * Math.sin(this.t * 7) : k.hechas === d.trabajos.length ? 1.6 : 0.5);
    // Tres pasadas: el carro va y vuelve y el diámetro baja por donde ya ha pasado
    const u = k.va * 3, n = Math.min(2, Math.floor(u)), q = u - n, x = 0.1 + (LARGO - 0.2) * (1 - q); this.carro.position.x += ((k.anda ? x - 1.02 : 0.9) - this.carro.position.x) * Math.min(1, dt * 5);
    this.discos.forEach((m, i) => { const c = n + (((i + 0.5) * LARGO) / TROZOS > x ? 1 : 0), r = 1 - c * 0.12 * (i > 7 ? 1.7 : i > 3 ? 1.1 : 0.5); m.scale.set(1, r, r); });
    if (!k.anda || !dt) return; if ((this.suena -= dt) <= 0) { this.suena = 0.17; if (D < 22) gateSound("bolt", 9 + D * 0.9); }
    const e = s.escena(); if (e && D < 24 && (this.humea -= dt) <= 0) { this.humea = 0.11; const w = V.set(this.carro.position.x, 1.22, 0.17).applyMatrix4(this.raiz.matrixWorld); animeFx(e).lineas(w, 0xffc070, 0.5, 2, 0.5); if (Math.random() < 0.25) animeFx(e).humo(w, 0.35, 1, 0xc9ced0, 0.8, 0.3); }
  }
}
const V = new THREE.Vector3();
