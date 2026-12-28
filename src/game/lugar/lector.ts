// Brazo lector de cintas (etapa 3, nivel 6): recorre un pasillo colgado de su raíl con una lámina de luz que lo cruza de lado a lado. Lo que
// toca, lo lee. Si acaba de leer a quien juega, todos saben dónde está y llega una guardia; si lee a otro (o un maniquí), pierde el tiempo.
// `Lectura` es la cuenta pura.
import * as THREE from "three";
import type { Efecto, Lector } from "../../data/niveles/tipos";
import { gateSound, secretSound } from "../audio";
import type { Dummy } from "../dummies";
import { B, C, range, X90 } from "../props/detail";
import type { Montaje } from "./obra";
import { maniqui } from "./piezasarchivo";

export const LECTOR = { /** Segundos para leerte. */ te: 1.15, /** Segundos que pierde con otro cuerpo. */ otro: 4, /** Segundos que se queda parado tras dar la alarma. */ alarma: 7, /** Lo que corre detrás de ti mientras te lee, y a cuánto te suelta. */ sigue: 5.5, suelta: 4, /** Medio grueso de la lámina. */ medio: 0.4, /** Cuánto se tarda en olvidar a quien ya ha leído. */ olvida: 9 };
export type FaseLector = "barre" | "te" | "otro" | "alarma" | "apagado";
export class Lectura {
  fase: FaseLector = "barre"; /** Dónde va, en metros desde el principio del pasillo. */ s: number; t = 0; dir = 1; private leido = 0;
  constructor(readonly largo: number, readonly v: number, s = 0) { this.s = s; }
  /** `yo` y `otro`: dónde están a lo largo del pasillo (null si no están en él). */
  tick(dt: number, yo: number | null, otro: number | null, apaga = false): "te lee" | "leido" | "escapa" | "otro" | null {
    if (apaga) { this.fase = "apagado"; return null; } this.t += dt; this.leido -= dt; const toca = (q: number | null, m = LECTOR.medio) => q !== null && Math.abs(q - this.s) < m;
    if (this.fase === "barre") {
      this.s += this.dir * this.v * dt; if (this.s >= this.largo) { this.s = this.largo; this.dir = -1; } else if (this.s <= 0) { this.s = 0; this.dir = 1; }
      if (this.leido <= 0 && toca(otro)) { this.fase = "otro"; this.t = 0; return "otro"; } if (toca(yo)) { this.fase = "te"; this.t = 0; return "te lee"; } return null; // (entre dos cuerpos, se queda con el otro)
    }
    if (this.fase === "te") { if (!toca(yo, LECTOR.suelta)) { this.fase = "barre"; this.t = 0; return "escapa"; } this.s += Math.max(-LECTOR.sigue * dt, Math.min(LECTOR.sigue * dt, yo! - this.s)); if (this.t < LECTOR.te) return null; this.fase = "alarma"; this.t = 0; return "leido"; }
    if (this.fase === "otro") { if (this.t >= LECTOR.otro) { this.fase = "barre"; this.leido = LECTOR.olvida; this.t = 0; } return null; }
    if (this.fase === "alarma" && this.t >= LECTOR.alarma) { this.fase = "barre"; this.t = 0; } return null;
  }
}
export interface MundoLector { O: THREE.Vector3; m: Montaje; zg(z: string): THREE.Group; tiene(m: string): boolean; haz(e: Efecto[]): void; gente(): Dummy[]; /** Todos saben dónde estás. */ alerta(): void; aviso(k: "leido" | "otro"): void }
const CIAN = 0x5fd0e8, AMBAR = 0xffa22e, ROJO = 0xff3420;
export class LectorMontado {
  readonly k: Lectura; private readonly g = new THREE.Group(); private readonly lamina: THREE.Mesh; private readonly raya: THREE.Mesh; private readonly piloto: THREE.Mesh; private readonly alX: boolean; private n = 0; private dicho = false; private zumba = 0; private cebo: THREE.Group | null = null; private va = 0;
  constructor(readonly l: Lector, private readonly s: MundoLector) {
    this.alX = l.eje === "x"; const a0 = this.alX ? l.x0 : l.z0, L = (this.alX ? l.x1 : l.z1) - a0, w = this.alX ? l.z1 - l.z0 : l.x1 - l.x0, cx = (l.x0 + l.x1) / 2, cz = (l.z0 + l.z1) / 2, giro = this.alX ? Math.PI / 2 : 0; this.k = new Lectura(L, l.v ?? 2.4, L * (l.desde ?? 0)); void a0;
    const n = Math.max(2, Math.round(L / 3)), rail = s.m.suelta([B("dark", 0.16, 0.05, L, 0, 0.1, 0, undefined, 0), B("steel", 0.09, 0.14, L, 0, 0, 0, undefined, 0), ...range(n + 1).map((i) => B("metal", 0.06, l.techo - l.alto - 0.1, 0.06, 0, 0.1 + (l.techo - l.alto - 0.1) / 2, -L / 2 + (i * L) / n, undefined, 0)), ...[-1, 1].map((q) => B("yellow", 0.26, 0.24, 0.08, 0, 0, (q * L) / 2, undefined, 0.01))], cx, l.y + l.alto, cz, giro); s.zg(l.zona).add(rail);
    const brazo = s.m.suelta([B("metal", 0.5, 0.2, 0.62, 0, -0.17, 0, undefined, 0.03), ...[-1, 1].flatMap((q) => [C("rubber", 0.075, 0.05, q * 0.08, -0.02, 0.2, [0, 0, Math.PI / 2], 1, 14), C("rubber", 0.075, 0.05, q * 0.08, -0.02, -0.2, [0, 0, Math.PI / 2], 1, 14)]), B("yellow", 0.52, 0.05, 0.64, 0, -0.27, 0, undefined, 0.01), C("steel", 0.06, 0.4, 0, -0.48, 0, undefined, 1, 14), C("dark", 0.1, 0.1, 0, -0.68, 0, undefined, 1, 16), B("dark", Math.min(1.7, w * 0.4), 0.14, 0.24, 0, -0.78, 0, undefined, 0.03), ...[-1, 1].map((q) => C("dark", 0.12, 0.09, q * Math.min(0.72, w * 0.17), -0.78, 0.13, X90, 1.1, 18)), B("steel", Math.min(1.6, w * 0.38), 0.03, 0.27, 0, -0.86, 0, undefined, 0), ...range(4).map((i) => B("rubber", 0.05, 0.05, 0.05, -0.18 + i * 0.12, -0.32, -0.33, undefined, 0))], cx, l.y + l.alto, cz, giro, true); brazo.position.set(0, 0, 0); this.g.add(brazo);
    const h = l.alto - 0.86, mat = (o: number) => new THREE.MeshBasicMaterial({ color: CIAN, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), forma = new THREE.BufferGeometry(); { const a = Math.min(0.8, w * 0.19); forma.setAttribute("position", new THREE.Float32BufferAttribute([-a, 0, 0, a, 0, 0, w / 2, -h * 0.55, 0, w / 2, -h, 0, -w / 2, -h, 0, -w / 2, -h * 0.55, 0], 3)); forma.setIndex([0, 1, 2, 0, 2, 5, 5, 2, 3, 5, 3, 4]); }
    this.lamina = new THREE.Mesh(forma, mat(0.16)); this.lamina.position.y = -0.86; this.raya = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.18).rotateX(-Math.PI / 2), mat(0.9)); this.raya.position.y = -l.alto + 0.025; this.piloto = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: CIAN })); this.piloto.position.set(0, -0.36, 0.33);
    const luces = new THREE.Group(); luces.add(this.lamina, this.raya, this.piloto); luces.rotation.y = giro; this.g.add(luces); for (const o of [this.lamina, this.raya, this.piloto]) { o.userData.noMerge = o.userData.noBlock = true; o.renderOrder = 5; }
    this.g.userData.noMerge = this.g.userData.noBlock = true; s.zg(l.zona).add(this.g); if (l.cebo) { const { desde: a, en: b } = l.cebo; this.cebo = s.m.suelta(maniqui(), a[0], a[1], a[2], Math.atan2(b[0] - a[0], b[2] - a[2])); this.cebo.userData.noMerge = this.cebo.userData.noBlock = true; s.zg(l.zona).add(this.cebo); } this.pinta();
  }
  private pinta() { const { l, k } = this; this.g.position.set(this.alX ? l.x0 + k.s : (l.x0 + l.x1) / 2, l.y + l.alto, this.alX ? (l.z0 + l.z1) / 2 : l.z0 + k.s); }
  /** Sitio de alguien a lo largo del pasillo (null si está fuera de lo que barre). */
  private en(x: number, y: number, z: number): number | null { const { l } = this; return x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1 && Math.abs(y - l.y) < 1.2 ? (this.alX ? x - l.x0 : z - l.z0) : null; }
  update(dt: number, p: THREE.Vector3) {
    const { s, l, k } = this, O = s.O, yo = this.en(p.x - O.x, p.y, p.z - O.z); let otro: number | null = null, d = 1e9;
    for (const q of s.gente()) { if (q.kind.fly) continue; const a = q.group.position, e = this.en(a.x - O.x, a.y, a.z - O.z); if (e !== null && Math.abs(e - k.s) < d) { d = Math.abs(e - k.s); otro = e; } }
    if (l.cebo && this.cebo && s.tiene(l.cebo.con)) { this.va = Math.min(1, this.va + dt / 1.3); const { desde: a, en: b } = l.cebo, t = 1 - (1 - this.va) ** 2; this.cebo.position.set(a[0] + (b[0] - a[0]) * t, a[1], a[2] + (b[2] - a[2]) * t); } if (l.cebo && this.va >= 1) { const e = this.en(l.cebo.en[0], l.cebo.en[1], l.cebo.en[2]); if (e !== null && Math.abs(e - k.s) < d) otro = e; }
    const f = k.tick(dt, yo, otro, !!l.sin && s.tiene(l.sin)), lejos = 1.5 + Math.hypot(p.x - O.x - this.g.position.x, p.z - O.z - this.g.position.z) * 0.5;
    if (f === "te lee") gateSound("unlock", 2); else if (f === "otro") { gateSound("unlock", lejos + 3); if (yo !== null && !this.dicho) { this.dicho = true; s.aviso("otro"); } } else if (f === "leido") { gateSound("slam", 1.5); s.aviso("leido"); s.alerta(); const e = l.acude?.[this.n++]; s.haz([{ hacer: "marca", id: `leido:${l.id}` }, { hacer: "tras", s: LECTOR.alarma, al: [{ hacer: "quita", ids: [`leido:${l.id}`] }] }, ...(e ? [{ hacer: "encuentro" as const, id: e }] : [])]); }
    if (k.fase === "barre" && (this.zumba -= dt) <= 0) { this.zumba = 2.6; if (lejos < 9) secretSound("move", lejos + 5); }
    const c = k.fase === "te" || k.fase === "otro" ? AMBAR : k.fase === "alarma" ? ROJO : CIAN, on = k.fase !== "apagado", late = k.fase === "alarma" ? 0.5 + 0.5 * Math.sin(k.t * 14) : k.fase === "te" ? 0.7 + 0.3 * Math.sin(k.t * 40) : 1;
    for (const [m, o] of [[this.lamina, k.fase === "barre" ? 0.36 : 0.55], [this.raya, 1]] as const) { m.visible = on; const q = m.material as THREE.MeshBasicMaterial; q.color.setHex(c); q.opacity = o * late; } (this.piloto.material as THREE.MeshBasicMaterial).color.setHex(on ? c : 0x101010).multiplyScalar(on ? 1.6 * late : 1); this.pinta();
  }
}
