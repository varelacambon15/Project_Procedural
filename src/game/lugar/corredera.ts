// Muebles que corren por su raíl según las marcas del guion: cajones que se sacan (etapa 3, ficheros) y armarios compactos (depósito).
// `Corre` es la cuenta pura; `CorrederaMontada` la enseña, mueve sus choques, empuja a quien pilla y, si `aplasta`, acaba con quien
// se quede entre él y lo de al lado. A quien juega no lo aplasta: le pega y se queda parado hasta que sale.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Corredizo, Nivel, V3 } from "../../data/niveles/tipos";
import { gateSound } from "../audio";
import { put } from "../props/detail";
import type { Dummy } from "../dummies";
import { choquesDe, piezasDe } from "./cajas";
import { castiga } from "./castigo";
import { rueda } from "./piezas";
import type { Montaje } from "./obra";
import type { Caja } from "./planta";

const AVISO = 0.7, ACEL = 3.2;
export type FaseCorre = "quieta" | "aviso" | "va";
export class Corre {
  readonly p: [number, number, number]; /** Sitio en el que está, o al que va. */ en = 0; fase: FaseCorre = "quieta"; v = 0; t = 0;
  constructor(readonly c: Corredizo) { this.p = [...c.sitios[0].en]; }
  /** El último sitio cuya marca se cumple. */
  toca(tiene: (m: string) => boolean): number { let k = 0; this.c.sitios.forEach((s, j) => { if (!s.con || tiene(s.con)) k = j; }); return k; }
  /** Lo que falta por andar, en x y en z. */
  falta(): [number, number] { const a = this.c.sitios[this.en].en; return [a[0] - this.p[0], a[2] - this.p[2]]; }
  /** Avanza. `traba`: hay alguien que no cabe y se para. Devuelve la fase en la que acaba de entrar. */
  tick(dt: number, tiene: (m: string) => boolean, traba = false): FaseCorre | null {
    const k = this.toca(tiene), antes = this.fase; this.t += dt; const mismo = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[2] - b[2]) < 1e-3;
    if (k !== this.en) { const igual = mismo(this.c.sitios[k].en, this.c.sitios[this.en].en); this.en = k; if (!igual && this.fase === "quieta" && Math.hypot(...this.falta()) > 1e-3) { this.fase = this.c.aplasta ? "aviso" : "va"; this.t = 0; } }
    if (this.fase === "aviso" && this.t >= AVISO) { this.fase = "va"; this.t = 0; }
    if (this.fase === "va") { const [x, z] = this.falta(), d = Math.hypot(x, z); if (d < 1e-3) { this.fase = "quieta"; this.v = 0; } else if (traba) this.v = 0; else { this.v = Math.min(this.c.v ?? 1.6, this.v + ACEL * dt, Math.sqrt(2 * ACEL * d) + 0.04); const s = Math.min(d, this.v * dt); this.p[0] += (x / d) * s; this.p[2] += (z / d) * s; if (d - s < 1e-3) { const a = this.c.sitios[this.en].en; this.p[0] = a[0]; this.p[2] = a[2]; this.fase = "quieta"; this.v = 0; } } }
    return this.fase !== antes ? this.fase : null;
  }
  dentro(x: number, z: number, m = 0) { return Math.abs(x - this.p[0]) < this.c.w / 2 + m && Math.abs(z - this.p[2]) < this.c.d / 2 + m; }
  /** Suelo por el que ahora no se pasa. */
  cierra(x: number, y: number, z: number) { return y > this.p[1] - 0.5 && y < this.p[1] + this.c.h - 0.05 && this.dentro(x, z, 0.3); }
}

export interface MundoCorre { n: Nivel; O: THREE.Vector3; m: Montaje; tiene(m: string): boolean; zg(z: string): THREE.Group; caja(c: Caja): THREE.Box3; choques: readonly THREE.Box3[]; molde(g: THREE.BufferGeometry, s: string): THREE.Mesh; geo(c: Caja): THREE.BufferGeometry; gente(): Dummy[]; dana(k: number): void; cambia(): void }
const AMBAR = 0xffa21e;
export class CorrederaMontada {
  readonly k: Corre; private readonly g = new THREE.Group(); private readonly cajas: { b: THREE.Box3; o: Caja }[]; private readonly molde: THREE.Mesh; private readonly luz: THREE.Mesh | null = null; private readonly volantes: THREE.Object3D[] = []; private pega = 0; private t = 0; private ruge = 0; private ultimo: [number, number] = [NaN, 0];
  constructor(readonly c: Corredizo, private readonly s: MundoCorre) {
    this.k = new Corre(c); const [x, y, z] = c.sitios[0].en, q = piezasDe({ ...s.n, muebles: c.piezas }, s.m.obra), g = this.g; g.position.set(x, y, z); g.userData.noMerge = true;
    { const u = s.m.suelta(q.flatMap((p) => put([...p.partes], p.m.x, p.m.y ?? 0, p.m.z, p.m.giro ?? 0)), x, y, z, 0); u.position.set(0, 0, 0); g.add(u); } // (todo junto: una malla por textura)
    if (c.aplasta) { this.luz = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: AMBAR })); this.luz.position.set(0, c.h + 0.06, c.d / 2 - 0.2); this.luz.userData.noMerge = this.luz.userData.noBlock = true; g.add(this.luz); }
    for (const [vx, vy, vz, giro] of c.volantes ?? []) { const v = s.m.suelta(rueda(), x + vx, y + vy, z + vz, 0, true), e = new THREE.Group(); e.position.set(vx, vy, vz); e.rotation.set(Math.PI / 2, giro, 0, "YXZ"); v.position.set(0, 0, 0); e.add(v); g.add(e); this.volantes.push(v); }
    s.zg(c.zona).add(g); const l = choquesDe(q).map((r) => r.c); this.cajas = l.map((o) => ({ o, b: s.caja({ x0: o.x0 + x, x1: o.x1 + x, y0: o.y0 + y, y1: o.y1 + y, z0: o.z0 + z, z1: o.z1 + z }) })); this.molde = s.molde(mergeGeometries(l.map((o) => s.geo(o)))!, "madera"); this.pinta();
  }
  private pinta() {
    const [x, y, z] = this.k.p, O = this.s.O, on = this.k.fase !== "quieta" && Math.sin(this.t * 13) > -0.2; if (this.luz) (this.luz.material as THREE.MeshBasicMaterial).color.setHex(AMBAR).multiplyScalar(on ? 3 : 0.16);
    if (x === this.ultimo[0] && z === this.ultimo[1]) return; const a = this.c.sitios[0].en, d = x - a[0] + (z - a[2]); for (const v of this.volantes) v.rotation.y = d * 2.6; this.ultimo = [x, z]; this.g.position.set(x, y, z); for (const { b, o } of this.cajas) { b.min.set(o.x0 + x, o.y0 + y, o.z0 + z).add(O); b.max.set(o.x1 + x, o.y1 + y, o.z1 + z).add(O); } this.molde.position.set(x, y, z).add(O); this.molde.updateMatrixWorld();
  }
  /** ¿Cabe alguien en `x`, `z` (del mundo) sin contar este mueble? */
  private cabe(x: number, y: number, z: number, r: number) { return !this.s.choques.some((b) => !this.cajas.some((q) => q.b === b) && b.max.y > y + 0.43 && b.min.y < y + 1.6 && x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z); }
  update(dt: number, p: THREE.Vector3) {
    const { k, s, c } = this, O = s.O; this.t += dt; this.pega -= dt; const [vx, vz] = k.falta(), d = Math.hypot(vx, vz) || 1, ux = vx / d, uz = vz / d, alto = (y: number) => y < k.p[1] + c.h - 0.1 && y + 1.7 > k.p[1], va = k.fase === "va", x0 = k.p[0], z0 = k.p[2];
    // Lo que tiene delante: se empuja, y si no cabe se para
    let traba = false; const paso = Math.min(0.09, (k.v + ACEL * dt) * dt + 0.005), delante = va && alto(p.y) && k.dentro(p.x - O.x - ux * paso, p.z - O.z - uz * paso, 0.36);
    if (delante && !this.cabe(p.x + ux * (paso + 0.02), p.y, p.z + uz * (paso + 0.02), 0.34)) { traba = true; if (this.pega <= 0) { this.pega = 0.9; s.dana(c.aplasta ? 14 : 4); gateSound("slam", 2); } }
    const encima = va && k.dentro(p.x - O.x, p.z - O.z, 0.1) && Math.abs(p.y - k.p[1] - c.h) < 0.15, f = k.tick(dt, (m) => s.tiene(m), traba), mx = k.p[0] - x0, mz = k.p[2] - z0; if (encima || (delante && !traba)) { p.x += mx; p.z += mz; }
    if (va && (mx || mz)) for (const q of s.gente()) { const a = q.group.position; if (q.kind.fly || !alto(a.y) || !k.dentro(a.x - O.x, a.z - O.z, 0.3)) continue; if (this.cabe(a.x + ux * 0.1, a.y, a.z + uz * 0.1, 0.22)) { a.x += mx; a.z += mz; } else if (c.aplasta) castiga(q, q.maxHp * 1.3); }
    if (f) { const lejos = 1 + Math.hypot(p.x - O.x - k.p[0], p.z - O.z - k.p[2]) * 0.5; if (f === "aviso") gateSound("unlock", lejos + 1); else if (f === "va") gateSound("bolt", lejos + 2); else gateSound(c.aplasta ? "slam" : "bolt", lejos + (c.aplasta ? 0 : 1)); this.ruge = 0.8; s.cambia(); }
    if (va && c.aplasta && (this.ruge -= dt) <= 0) { this.ruge = 0.95; gateSound("unlock", 5 + Math.hypot(p.x - O.x - k.p[0], p.z - O.z - k.p[2]) * 0.6); }
    this.pinta();
  }
}
