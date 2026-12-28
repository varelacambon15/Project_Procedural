// Puente grúa de los niveles a mano: lleva cargas de un sitio a otro según las marcas del guion. `Puente` es la cuenta pura (se prueba
// sin pantalla); `GruaMontada` la enseña: carriles aparte (obra.ts), viga, carro, cables, imán y las cargas con sus choques.
// Regla de la etapa: nada baja sin avisar. Suena, gira el ámbar y se pinta en el suelo el sitio exacto donde va a caer.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Carga, Efecto, Grua, Nivel } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { castiga } from "./castigo";
import type { Dummy } from "../dummies";
import { gateSound } from "../audio";
import { choquesDe, piezasDe } from "./cajas";
import type { Montaje } from "./obra";
import type { Caja } from "./planta";
import * as F from "./piezasfundicion";

export type Fase = "quieta" | "aviso" | "va" | "baja" | "coge" | "sube" | "lleva" | "posa" | "suelta" | "alza";
/** Lo que mide el imán por debajo del gancho. */
const IMAN = 0.55, ACEL = 5, ICE = 4.2;
export class Puente {
  x: number; z: number; /** Altura de la cara de abajo del imán. */ y: number; v = 0; fase: Fase = "quieta"; t = 0; /** La carga que toca y adónde va. */ i = -1; sitio = 0;
  /** Dónde está cada carga (centro y base) y en qué sitio de los suyos. */ readonly donde: [number, number, number][]; readonly en: number[];
  constructor(readonly g: Grua) { this.x = (g.x0 + g.x1) / 2; this.z = (g.z0 + g.z1) / 2; this.y = this.alto; this.donde = g.cargas.map((c) => [...c.sitios[0].en]); this.en = g.cargas.map(() => 0); }
  /** Altura del imán para viajar. */ get alto() { return this.g.y - 1.9; }
  get lleva() { return this.fase === "sube" || this.fase === "lleva" || this.fase === "posa" ? this.i : -1; }
  get mueve() { return this.fase !== "quieta"; }
  /** Sitio que le toca a una carga: el último que se cumpla. */
  toca(i: number, tiene: (m: string) => boolean): number { let k = 0; this.g.cargas[i].sitios.forEach((s, j) => { if (!s.con || tiene(s.con)) k = j; }); return k; }
  /** Carga que se ha quedado colgada del gancho en su sitio, o −1. */
  get colgando() { return this.fase === "quieta" ? this.g.cargas.findIndex((c, i) => !!c.sitios[this.en[i]].cuelga) : -1; }
  private hacia(x: number, z: number, dt: number): boolean {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); if (d < 0.01) { this.x = x; this.z = z; this.v = 0; return true; }
    this.v = Math.min(this.g.v ?? 8, this.v + ACEL * dt, Math.sqrt(2 * ACEL * d) + 0.05); const p = Math.min(d, this.v * dt); this.x += (dx / d) * p; this.z += (dz / d) * p; return false;
  }
  private iza(y: number, dt: number): boolean { const d = y - this.y; if (Math.abs(d) < 0.005) { this.y = y; return true; } this.y += Math.sign(d) * Math.min(Math.abs(d), Math.min(this.g.iza ?? ICE, 0.35 + Math.abs(d) * 2.4) * dt); return false; }
  /** Avanza. `tapa`: hay alguien justo debajo y espera a que salga. Devuelve la fase en la que acaba de entrar. */
  tick(dt: number, tiene: (m: string) => boolean, tapa = false): Fase | null {
    const g = this.g, antes = this.fase, pasa = (f: Fase) => { this.fase = f; this.t = 0; }; this.t += dt;
    if (this.fase === "quieta") {
      if ((g.con && !tiene(g.con)) || (g.para && tiene(g.para))) return null;
      const i = g.cargas.findIndex((_, k) => this.toca(k, tiene) !== this.en[k]); if (i < 0) return null; this.i = i; this.sitio = this.toca(i, tiene); pasa("aviso"); return this.fase;
    }
    const c = g.cargas[this.i], d = this.donde[this.i], a = c.sitios[this.sitio].en;
    switch (this.fase) {
      case "aviso": if (this.t > 0.8) pasa("va"); break;
      case "va": if (this.hacia(d[0], d[2], dt)) pasa("baja"); break;
      case "baja": if (this.iza(d[1] + c.h, dt)) pasa("coge"); break;
      case "coge": if (this.t > 0.45) pasa("sube"); break;
      case "sube": if (this.iza(this.alto, dt)) pasa("lleva"); break;
      case "lleva": this.sitio = this.toca(this.i, tiene); if (this.hacia(c.sitios[this.sitio].en[0], c.sitios[this.sitio].en[2], dt) && this.t > 1) pasa("posa"); break;
      case "posa": if ((!tapa || c.sitios[this.sitio].cuelga) && this.iza(a[1] + c.h, dt)) { this.en[this.i] = this.sitio; if (c.sitios[this.sitio].cuelga) { const q = this.donde[this.i]; q[0] = this.x; q[1] = a[1]; q[2] = this.z; pasa("quieta"); this.i = -1; } else pasa("suelta"); } break;
      case "suelta": if (this.t > 0.5) pasa("alza"); break;
      case "alza": if (this.iza(this.alto, dt)) { pasa("quieta"); this.i = -1; } break;
    }
    if (this.lleva >= 0 || this.fase === "suelta") { const q = this.donde[this.i]; q[0] = this.x; q[2] = this.z; q[1] = this.fase === "suelta" ? c.sitios[this.en[this.i]].en[1] : this.y - c.h; }
    return this.fase !== antes ? this.fase : null;
  }
  /** ¿Está este punto del suelo cerrado al paso por una carga posada, o es un puente que ahora no está? */
  cierra(x: number, y: number, z: number): boolean {
    return this.g.cargas.some((c, i) => {
      const cae = (e: readonly number[], m: number) => Math.abs(x - e[0]) < c.w / 2 + m && Math.abs(z - e[2]) < c.d / 2 + m, aqui = this.donde[i], posada = this.lleva !== i;
      if (posada && cae(aqui, 0.35) && y > aqui[1] - 0.3 && y < aqui[1] + c.h - 0.05 && !(c.pisa && c.h < 0.45)) return true;
      return !!c.pisa && c.sitios.some((s, k) => k > 0 && cae(s.en, 0) && Math.abs(y - s.en[1] - c.h) < 0.05 && !(posada && this.en[i] === k));
    });
  }
}

export interface MundoGrua { n: Nivel; O: THREE.Vector3; m: Montaje; tiene(m: string): boolean; zg(z: string): THREE.Group; caja(c: Caja, hueca?: boolean): THREE.Box3; molde(g: THREE.BufferGeometry, s: string): THREE.Mesh; geo(c: Caja): THREE.BufferGeometry; gente(): Dummy[]; escena(): THREE.Scene | null; dana(k: number): void; golpe(at: THREE.Vector3): void; cabe(p: THREE.Vector3, dx: number, dz: number): boolean; /** Han cambiado los sitios por los que se pasa. */ cambia(): void; haz(l: Efecto[]): void; /** Altura de lo primero que hay debajo de un punto. */ suelo(x: number, y: number, z: number): number; prende(zona: string, x: number, y: number, z: number, r: number, s: number): void; arde(x: number, y: number, z: number): boolean }
/** Altura del eje por el que cuelga y se vuelca una cuchara, y lo que gira. */
export const EJE = 2.45; const VUELCO = 1.95;
/** Lo volcada que va a `t` segundos de `s` (0..1): arranca despacio y se acelera. */
export const vuelco = (t: number, s: number) => { const k = Math.max(0, Math.min(1, t / s)); return k * k * (3 - 2 * k); };
const AMBAR = 0xffa21e;
/** Caldo que cae: núcleo casi blanco, bordes rojos, vetas de costra que bajan y un perfil que tiembla más cuanto más abajo. */
export const caldoQueCae = (uT: { value: number }) => new THREE.ShaderMaterial({ uniforms: { uT }, transparent: true, side: THREE.FrontSide,
  vertexShader: `uniform float uT; varying vec2 vU; varying float vF; void main() { vU = uv; float b = 1.0 - uv.y, a = uv.x * 6.2832; vec3 p = position; float k = 1.0 + b * (0.10 * sin(a * 3.0 + b * 16.0 - uT * 19.0) + 0.09 * sin(a * 2.0 - b * 27.0 + uT * 27.0)) + 0.55 * smoothstep(0.9, 1.0, b); p.xz *= k; p.x += b * 0.10 * sin(b * 9.0 - uT * 11.0);
    vec4 m = modelViewMatrix * vec4(p, 1.0); vec3 n = normalize(mat3(modelViewMatrix) * vec3(normalize(position.xz).x, 0.0, normalize(position.xz).y)); vF = abs(dot(normalize(n), normalize(-m.xyz))); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `uniform float uT; varying vec2 vU; varying float vF;
    float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float r(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float w = 9.0; return mix(mix(h(vec2(mod(i.x, w), i.y)), h(vec2(mod(i.x + 1.0, w), i.y)), f.x), mix(h(vec2(mod(i.x, w), i.y + 1.0)), h(vec2(mod(i.x + 1.0, w), i.y + 1.0)), f.x), f.y); }
    void main() { float y = 1.0 - vU.y; vec2 q = vec2(vU.x * 9.0, y * 3.2 - uT * 3.4); float n = r(q) * 0.6 + r(q * vec2(1.0, 3.1) + 7.0) * 0.4, c = smoothstep(0.12, 0.95, vF) * (0.62 + 0.62 * n) - 0.18 * y;
      vec3 k = mix(vec3(0.85, 0.07, 0.01), vec3(2.6, 0.62, 0.07), smoothstep(0.08, 0.5, c)); k = mix(k, vec3(3.6, 2.2, 0.8), smoothstep(0.62, 1.0, c)); float a = smoothstep(0.0, 0.3, vF + 0.25 * n) * (1.0 - smoothstep(0.93, 1.0, y) * 0.5); gl_FragColor = vec4(k, a); }` });
export class GruaMontada {
  readonly k: Puente; private readonly viga: THREE.Group; private readonly carro: THREE.Group; private readonly iman: THREE.Group; private readonly cables: THREE.Mesh[] = []; private readonly giro: THREE.Mesh; private readonly marca: THREE.Group; private readonly luzIman: THREE.MeshBasicMaterial;
  private readonly cargas: { c: Carga; g: THREE.Group; cajas: { b: THREE.Box3; o: Caja }[]; molde: THREE.Mesh; p: [number, number, number] }[] = []; private readonly chorro: THREE.Mesh | null = null; private readonly uT = { value: 0 }; private readonly hechos = new Set<string>(); private tVuelca = 0; private gotea = 0; private quema = 0; private t = 0; private balX = 0; private balZ = 0; private vx = 0; private vz = 0; private ax = 0; private az = 0; private sirena = 0; private dado = false;
  constructor(readonly g: Grua, private readonly s: MundoGrua) {
    const k = (this.k = new Puente(g)), L = g.x1 - g.x0, z = s.zg(g.zona), pon = (p: ReturnType<typeof F.vigaGrua>, x: number, y: number, zz: number) => { const q = s.m.suelta(p, x, y, zz, 0, true); z.add(q); return q; };
    this.viga = pon(F.vigaGrua(L), (g.x0 + g.x1) / 2, g.y, k.z); this.carro = pon(F.carroGrua(), k.x, g.y, k.z); this.iman = pon(F.iman(), k.x, k.y, k.z);
    const suelto = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const m = new THREE.Mesh(geo, mat); m.userData.noMerge = m.userData.noBlock = true; return m; }, negro = new THREE.MeshBasicMaterial({ color: 0x0b0c0d }), cil = new THREE.CylinderGeometry(0.022, 0.022, 1, 6).translate(0, -0.5, 0);
    for (const [x, zz] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) { const m = suelto(cil, negro); m.position.set(x, 0, zz); m.userData.pie = [x, zz]; this.cables.push(m); z.add(m); }
    this.giro = suelto(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshBasicMaterial({ color: AMBAR })); this.giro.position.set(0.9, 1.25, 0); this.carro.add(this.giro);
    this.luzIman = new THREE.MeshBasicMaterial({ color: 0x201008 }); const aro = suelto(new THREE.TorusGeometry(0.98, 0.035, 8, 40).rotateX(Math.PI / 2).translate(0, 0.12, 0), this.luzIman); this.iman.add(aro);
    if (g.cargas.some((c) => c.caldo)) { // (percha con dos garfios para el eje de la cuchara, y el hilo de caldo)
      const h = g.cargas.find((c) => c.caldo)!.h; this.iman.add(s.m.suelta(F.percha(h - EJE), k.x, k.y, k.z, 0, true)); this.iman.children[this.iman.children.length - 1].position.set(0, 0, 0);
      this.chorro = suelto(new THREE.CylinderGeometry(1, 0.62, 1, 20, 28, true).translate(0, -0.5, 0), caldoQueCae(this.uT)); this.chorro.visible = false; z.add(this.chorro);
    }
    // La raya del suelo: marco a franjas y relleno que crece según baja
    const tono = (o: number) => new THREE.MeshBasicMaterial({ color: AMBAR, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), marco = mergeGeometries([[0, -0.5, 1, 0.05], [0, 0.5, 1, 0.05], [-0.5, 0, 0.05, 1], [0.5, 0, 0.05, 1]].map(([x, y, w, h]) => new THREE.PlaneGeometry(w, h).translate(x, y, 0)))!.rotateX(-Math.PI / 2);
    this.marca = new THREE.Group(); this.marca.add(suelto(marco, tono(0.95)), suelto(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), tono(0.2))); this.marca.visible = false; for (const m of this.marca.children) m.renderOrder = 3; z.add(this.marca);
    for (const c of g.cargas) {
      const [x, y, zz] = c.sitios[0].en, q = piezasDe({ ...s.n, muebles: c.piezas }, s.m.obra), gr = new THREE.Group(); gr.position.set(x, y, zz); gr.userData.noMerge = true;
      for (const p of q) { const u = s.m.suelta(p.partes, x + p.m.x, y + (p.m.y ?? 0), zz + p.m.z, p.m.giro ?? 0, false, p.m.accent); u.position.set(p.m.x, p.m.y ?? 0, p.m.z); gr.add(u); } z.add(gr);
      const l = choquesDe(q).map((r) => r.c), cajas = l.map((o) => ({ o, b: s.caja({ x0: o.x0 + x, x1: o.x1 + x, y0: o.y0 + y, y1: o.y1 + y, z0: o.z0 + zz, z1: o.z1 + zz }) })); this.cargas.push({ c, g: gr, cajas, molde: s.molde(mergeGeometries(l.map((o) => s.geo(o)))!, "metal"), p: [NaN, 0, 0] });
    }
    this.pinta(0);
  }
  /** Centro de la carga que va colgada, para quien quiera seguirla. */ get colgada(): THREE.Vector3 | null { const i = this.k.lleva; return i < 0 ? null : new THREE.Vector3(...this.k.donde[i]).add(this.s.O); }
  private pinta(dt: number) {
    const { k, g } = this, O = this.s.O; this.viga.position.z = k.z; this.carro.position.set(k.x, g.y, k.z);
    // (la carga se queda atrás al arrancar y se adelanta al frenar)
    const largo = Math.max(1, g.y - k.y); if (dt) { const w = 9.8 / largo; this.vx += (-w * this.balX - 0.9 * this.vx - this.ax / largo) * dt; this.vz += (-w * this.balZ - 0.9 * this.vz - this.az / largo) * dt; const m = 0.16; this.balX = Math.max(-m, Math.min(m, this.balX + this.vx * dt)); this.balZ = Math.max(-m, Math.min(m, this.balZ + this.vz * dt)); }
    const suelto = k.fase === "posa" || k.fase === "baja" || k.fase === "coge" || k.fase === "suelta" ? Math.min(1, Math.max(0, (k.y - (k.i >= 0 ? k.donde[k.i][1] : 0)) / 9)) : 1, bx = this.balX * suelto, bz = this.balZ * suelto, dx = Math.sin(bx) * largo, dz = Math.sin(bz) * largo;
    this.iman.position.set(k.x + dx, k.y, k.z + dz); this.iman.rotation.set(-bz, 0, bx);
    for (const m of this.cables) { const [x, z] = m.userData.pie as [number, number]; m.position.set(k.x + x, g.y - 0.15, k.z + z); m.scale.y = Math.max(0.1, g.y - 0.15 - k.y - IMAN); m.rotation.set(-bz, 0, bx); }
    this.cargas.forEach((q, i) => {
      const d = k.donde[i], cuelga = k.lleva === i; q.g.position.set(d[0] + (cuelga ? dx : 0), d[1], d[2] + (cuelga ? dz : 0)); q.g.rotation.set(cuelga ? -bz : 0, 0, cuelga ? bx : 0);
      if (d[0] === q.p[0] && d[1] === q.p[1] && d[2] === q.p[2]) return; q.p = [d[0], d[1], d[2]]; for (const { b, o } of q.cajas) { b.min.set(o.x0 + d[0], o.y0 + d[1], o.z0 + d[2]).add(O); b.max.set(o.x1 + d[0], o.y1 + d[1], o.z1 + d[2]).add(O); } q.molde.position.set(d[0], d[1], d[2]).add(O); q.molde.updateMatrixWorld();
    });
    this.vuelca();
    const va = k.mueve, on = va && Math.sin(this.t * 11) > -0.2; (this.giro.material as THREE.MeshBasicMaterial).color.setHex(AMBAR).multiplyScalar(on ? 3.2 : 0.18); this.luzIman.color.setHex(0xff5a1a).multiplyScalar(k.lleva >= 0 || k.fase === "coge" ? 2.6 : 0.12);
    const cae = k.fase === "sube" || k.fase === "lleva" || k.fase === "posa"; this.marca.visible = cae;
    if (cae) { const c = g.cargas[k.i], q = c.sitios[k.sitio], a = q.cuelga ? [q.en[0], this.s.suelo(q.en[0], q.en[1], q.en[2]), q.en[2]] : q.en; this.marca.position.set(a[0], a[1] + 0.05, a[2]); this.marca.children[0].scale.set(c.w + 0.5, 1, c.d + 0.5); const f = k.fase === "posa" ? 1 - Math.max(0, Math.min(1, (k.y - c.h - a[1]) / Math.max(1, k.alto - c.h - a[1]))) : 0.15; this.marca.children[1].scale.set((c.w + 0.5) * Math.max(0.15, f), 1, (c.d + 0.5) * Math.max(0.15, f)); ((this.marca.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(this.t * 9)); }
  }
  /** Cuchara colgada que se vuelca: gira sobre su eje y el caldo sale por el labio. */
  private vuelca() {
    const { k, g } = this, i = k.colgando, c = i >= 0 ? g.cargas[i] : null; if (!c?.vuelca || !this.tVuelca || !this.chorro) return; const d = k.donde[i], v = vuelco(this.tVuelca, c.vuelca.s), a = VUELCO * v * (c.vuelca.hacia === "n" ? -1 : 1), q = this.cargas[i].g;
    q.rotation.set(a, 0, 0); q.position.set(d[0], d[1] + EJE - EJE * Math.cos(a), d[2] - EJE * Math.sin(a));
    const l = 0.97, r = 1.5 * Math.sign(a), y = d[1] + EJE + l * Math.cos(a) - r * Math.sin(a), z = d[2] + l * Math.sin(a) + r * Math.cos(a), cae = Math.min(1, Math.max(0, (Math.abs(a) - 0.75) / 0.35)) * Math.min(1, Math.max(0, (c.vuelca.s + 1.6 - this.tVuelca) / 1.2)), b = this.s.suelo(d[0], y, z); this.chorro.visible = cae > 0.02; const w = 0.42 * cae * (1 + 0.08 * Math.sin(this.t * 31)); this.chorro.position.set(d[0], y, z); this.chorro.scale.set(w * 1.5, y - b, w);
  }
  /** Lo que chorrea por el camino, lo que se vuelca y a quien pilla. */
  private arde(dt: number) {
    const { k, g, s } = this, i = k.lleva, c = i >= 0 ? g.cargas[i] : null; if (!this.chorro || !dt) return; const O = s.O, fx = (x: number, y: number, z: number, n: number, r: number) => { const e = s.escena(); if (e) animeFx(e).lineas(new THREE.Vector3(x, y, z).add(O), 0xffa040, r, n, 0.7); };
    if (c?.caldo && (k.fase === "lleva" || k.fase === "posa")) {
      const [x, y, z] = k.donde[i], b = s.suelo(x, y + 0.5, z), w = 0.05 + 0.035 * Math.sin(this.t * 17) + 0.02 * Math.sin(this.t * 41); this.chorro.visible = y - b > 0.8; this.chorro.position.set(x + 0.2, y + 0.55, z + 0.6); this.chorro.scale.set(w, Math.max(0.1, y + 0.55 - b), w);
      if ((this.gotea -= dt) <= 0) { this.gotea = 0.2; s.prende(g.zona, x + 0.2, b, z + 0.6, c.caldo, 7); fx(x + 0.2, b + 0.1, z + 0.6, 4, 0.9); }
    } else if (!this.tVuelca) this.chorro.visible = false;
    const j = k.colgando, q = j >= 0 ? g.cargas[j] : null; if (q?.vuelca && s.tiene(q.vuelca.con)) {
      const t0 = this.tVuelca, v = q.vuelca, d = k.donde[j]; this.tVuelca += dt; if (!t0) gateSound("unlock", 1); if (this.chorro.visible && (this.gotea -= dt) <= 0) { this.gotea = 0.16; const z = this.chorro.position.z, b = this.chorro.position.y - this.chorro.scale.y; for (const m of [-1.6, 0, 1.6]) s.prende(g.zona, d[0] + m, b, z + (v.hacia === "n" ? -1 : 1) * Math.min(2.4, Math.max(0, this.tVuelca - v.s * 0.5)), 1.2, 9); fx(d[0], b + 0.2, z, 8, 1.6); }
      if (t0 < v.s && this.tVuelca >= v.s) s.haz(v.al);
    }
    if ((this.quema -= dt) <= 0) { this.quema = 0.4; for (const e of s.gente()) { const a = e.group.position; if (!e.kind.fly && s.arde(a.x - O.x, a.y, a.z - O.z)) castiga(e, Math.max(6, e.maxHp * 0.16)); } }
  }
  update(dt: number, p: THREE.Vector3) {
    const { k, s } = this, O = s.O, x = p.x - O.x, z = p.z - O.z; this.t += dt; this.uT.value = this.t % 600; if (!k.mueve && (this.g.con && !s.tiene(this.g.con))) return;
    const i0 = k.lleva, c0 = i0 >= 0 ? this.g.cargas[i0] : null, d0 = i0 >= 0 ? [...k.donde[i0]] : null, dentro = (q: { x: number; z: number }, m: number) => !!c0 && Math.abs(q.x - d0![0]) < c0.w / 2 + m && Math.abs(q.z - d0![2]) < c0.d / 2 + m;
    const encima = !!c0 && dentro({ x, z }, 0) && p.y > d0![1] + 0.3 && p.y < d0![1] + c0.h + 2, debajo = !encima && !!c0 && k.fase === "posa" && dentro({ x, z }, 0.3) && p.y < d0![1] + 0.2 && d0![1] - p.y < 2.1;
    if (debajo) { // (avisado estaba: golpe, y se le saca por el lado más corto mientras la carga espera)
      if (!this.dado) { this.dado = true; s.dana(40); } const v = 3.4 * dt, a = d0![0], b = d0![2], w = c0!.w / 2, d = c0!.d / 2;
      for (const [, mx, mz] of ([[x - a + w, -v, 0], [a + w - x, v, 0], [z - b + d, 0, -v], [b + d - z, 0, v]] as [number, number, number][]).sort((q, r) => q[0] - r[0])) if (s.cabe(p, mx * 6, mz * 6)) { p.x += mx; p.z += mz; break; }
    }
    const x0 = k.x, z0 = k.z, v0 = this.ultX, w0 = this.ultZ, gente = c0 ? s.gente() : [], suben = gente.filter((q) => dentro({ x: q.group.position.x - O.x, z: q.group.position.z - O.z }, 0) && q.group.position.y > d0![1] + c0!.h - 0.3 && q.group.position.y < d0![1] + c0!.h + 1);
    const f = k.tick(dt, (m) => s.tiene(m), debajo); if (dt) { this.ultX = (k.x - x0) / dt; this.ultZ = (k.z - z0) / dt; this.ax = Math.max(-6, Math.min(6, (this.ultX - v0) / dt)); this.az = Math.max(-6, Math.min(6, (this.ultZ - w0) / dt)); }
    if (d0) { const d = k.donde[i0], mx = d[0] - d0[0], my = d[1] - d0[1], mz = d[2] - d0[2]; if (encima) { p.x += mx; p.z += mz; p.y = Math.max(p.y + my, d[1] + c0!.h); } for (const q of suben) { q.group.position.x += mx; q.group.position.y += my; q.group.position.z += mz; }
      if (k.fase === "posa" || f === "suelta") for (const q of gente) { const a = q.group.position; if (q.chase && !suben.includes(q) && dentro({ x: a.x - O.x, z: a.z - O.z }, 0.2) && a.y < d[1] + 0.2 && d[1] - a.y < 1.8) { castiga(q, q.maxHp * 1.2); a.x += Math.sign(a.x - O.x - d[0] || 1) * 0.4; } } }
    const lejos = Math.hypot(x - k.x, z - k.z) * 0.35; if (k.mueve && k.fase !== "alza" && (this.sirena -= dt) <= 0) { this.sirena = k.fase === "posa" ? 0.55 : 1.1; gateSound("unlock", 3 + lejos); }
    if (f) { if (f === "coge") gateSound("slam", 3 + lejos); else if (f === "va" || f === "lleva") gateSound("bolt", 4 + lejos); else if (f === "aviso") this.dado = false; if (f === "suelta") { gateSound("slam", 1 + lejos * 0.7); const d = k.donde[k.i]; if (Math.hypot(x - d[0], z - d[2]) < 14) s.golpe(new THREE.Vector3(d[0], d[1], d[2]).add(O)); } if (f === "sube" || f === "suelta") s.cambia(); }
    if (f === "suelta" || f === "quieta") this.g.cargas.forEach((c, i) => { const q = c.sitios[k.en[i]], id = `${i}:${k.en[i]}`; if (q.al && !this.hechos.has(id) && !(q.con && !s.tiene(q.con))) { this.hechos.add(id); s.haz(q.al); } }); if (f === "quieta" && k.colgando >= 0) gateSound("slam", 3 + lejos);
    this.pinta(dt); this.arde(dt);
  }
  private ultX = 0; private ultZ = 0;
}
