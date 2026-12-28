// Correo neumático (etapa 3, nivel 4): cápsulas que viajan por tubos de cristal de una boca a otra. Una sale al cumplirse su marca, se la
// ve pasar por encima y al llegar hace lo suyo: abrir, dejar una tarjeta o reventar. Las que mandan ellos esperan unos segundos en la
// bandeja: quien juega puede devolverlas, y entonces revientan en la mesa del que las mandó. `Viaje` es la cuenta pura.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Correo, Efecto, Envio, V3 } from "../../data/niveles/tipos";
import { gateSound, secretSound } from "../audio";
import type { Dummy } from "../dummies";
import type { PropPart, PropRole } from "../props/catalog";
import { B, C, range, T, W, X90, type V3 as P3 } from "../props/detail";
import { castiga } from "./castigo";
import type { Montaje } from "./obra";

export type FaseViaje = "casa" | "va" | "espera" | "vuelve";
export class Viaje {
  fase: FaseViaje = "casa"; /** Metros recorridos desde la salida. */ s = 0; t = 0; readonly largo: number; private readonly d: number[];
  constructor(readonly e: Envio) { this.d = e.via.slice(1).map((p, i) => Math.hypot(p[0] - e.via[i][0], p[1] - e.via[i][1], p[2] - e.via[i][2])); this.largo = this.d.reduce((a, b) => a + b, 0); }
  /** Avanza. Devuelve lo que acaba de pasar. */
  tick(dt: number, sale: boolean, devuelta: boolean): "sale" | "llega" | "vuelve" | "revienta" | "devuelta" | null {
    const v = this.e.v ?? 9; this.t += dt;
    if (this.fase === "casa") { if (!sale) return null; this.fase = "va"; this.s = this.t = 0; return "sale"; }
    if (this.fase === "va") { this.s = Math.min(this.largo, this.s + v * dt); if (this.s < this.largo) return null; this.t = 0; if (this.e.espera) { this.fase = "espera"; return "llega"; } this.fase = "casa"; return "llega"; }
    if (this.fase === "espera") { if (devuelta) { this.fase = "vuelve"; this.t = 0; return "vuelve"; } if (this.t < this.e.espera!) return null; this.fase = "casa"; return "revienta"; }
    this.s = Math.max(0, this.s - v * 1.4 * dt); if (this.s > 0) return null; this.fase = "casa"; return "devuelta";
  }
  /** Dónde está la cápsula, y hacia dónde mira. */
  en(): { p: V3; d: V3 } {
    let s = this.s, i = 0; while (i < this.d.length - 1 && s > this.d[i]) s -= this.d[i++]; const a = this.e.via[i], b = this.e.via[i + 1], k = Math.min(1, s / (this.d[i] || 1)), n = this.d[i] || 1;
    return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], d: [(b[0] - a[0]) / n, (b[1] - a[1]) / n, (b[2] - a[2]) / n] };
  }
}

const LATON = "laton" as unknown as PropRole, R = 0.15;
/** Tubo de cristal con sus manguitos de latón cada dos metros, un codo en cada quiebro y sus tirantes al techo. */
export function tuboCorreo(via: readonly P3[], techo?: number): PropPart[] {
  const out: PropPart[] = [];
  for (let i = 1; i < via.length; i++) {
    const a = via[i - 1], b = via[i], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / 2)), eje = Math.abs(b[1] - a[1]) > 0.5 * L ? undefined : Math.abs(b[2] - a[2]) > 0.5 * L ? X90 : ([0, 0, Math.PI / 2] as P3);
    const l: P3[] = eje === X90 ? [[R, 0, 0], [-R, 0, 0], [0, -R, 0]] : eje ? [[0, 0, R], [0, 0, -R], [0, -R, 0]] : [[R, 0, 0], [-R, 0, 0], [0, 0, -R]]; for (const o of l) out.push(W(LATON, 0.02, [a[0] + o[0], a[1] + o[1], a[2] + o[2]], [b[0] + o[0], b[1] + o[1], b[2] + o[2]])); // (tres varillas: sin ellas el cristal no se lee)
    for (const k of range(n + 1)) { const f = k / n, p: P3 = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; out.push(C(LATON, R + 0.022, k === 0 || k === n ? 0.2 : 0.09, ...p, eje, 1, 14)); if (techo && eje && techo - p[1] < 2.5 && k % 2) out.push(B("dark", 0.025, techo - p[1], 0.025, p[0], (techo + p[1]) / 2, p[2], undefined, 0)); }
  }
  return out;
}
/** El cristal de un tubo, en una malla. */
function cristal(via: readonly V3[]) {
  const l: THREE.BufferGeometry[] = []; for (let i = 1; i < via.length; i++) { const a = new THREE.Vector3(...via[i - 1]), b = new THREE.Vector3(...via[i]), d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(R, R, L, 14, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); l.push(g); }
  return mergeGeometries(l)!;
}
/** Cápsula de 34 cm a lo largo de y: cuerpo, casquillos, fieltros y la banda del color de lo que lleva. */
const capsula = (banda: PropRole): PropPart[] => [C("steel", 0.075, 0.26, 0, 0, 0, undefined, 1, 14), ...[-1, 1].flatMap((s) => [C(LATON, 0.095, 0.05, 0, s * 0.15, 0, undefined, 1, 14), T("rubber", 0.09, 0.016, 0, s * 0.115, 0, X90)]), C(banda, 0.08, 0.1, 0, 0, 0, undefined, 1, 14)];

export interface MundoCorreo { O: THREE.Vector3; m: Montaje; zg(z: string): THREE.Group; raiz: THREE.Object3D; tiene(m: string): boolean; haz(e: Efecto[]): void; gente(): Dummy[]; aviso(k: "llega" | "devuelta"): void }
let vidrio: THREE.MeshBasicMaterial | null = null; const VIDRIO = () => (vidrio ??= new THREE.MeshBasicMaterial({ color: 0xa8d0bc, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
const ROJO = 0xff3a1e, V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
export class CorreoMontado {
  readonly l: { v: Viaje; g: THREE.Group; luz: THREE.Mesh; pita: number }[]; private readonly turnos: { t: number; i: number }[]; private avisos = 0;
  constructor(private readonly c: Correo, private readonly s: MundoCorreo) {
    for (const t of c.tubos) { const [x, y, z] = t.via[0], u = s.m.suelta(tuboCorreo(t.via.map((p): [number, number, number] => [p[0] - x, p[1] - y, p[2] - z]), t.techo === undefined ? undefined : t.techo - y), x, y, z, 0); s.zg(t.zona).add(u); const v = new THREE.Mesh(cristal(t.via), VIDRIO()); v.userData.noMerge = v.userData.noBlock = true; v.renderOrder = 3; s.zg(t.zona).add(v); }
    this.l = c.envios.map((e) => { const [x, y, z] = e.via[0], g = new THREE.Group(), u = s.m.suelta(capsula(e.carga === "bomba" ? "red" : "green"), x, y, z, 0, true); u.position.set(0, 0, 0); g.add(u); const luz = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: ROJO })); luz.position.y = 0.2; luz.visible = e.carga === "bomba"; g.add(luz); g.visible = false; g.userData.noMerge = g.userData.noBlock = true; s.raiz.add(g); return { v: new Viaje(e), g, luz, pita: 0 }; });
    this.turnos = (c.ataques ?? []).map((a) => ({ t: a.primero ?? 2, i: 0 }));
  }
  private vivo(e: Envio) { const { O } = this.s; return this.s.gente().some((q) => Math.hypot(q.group.position.x - O.x - e.via[0][0], q.group.position.z - O.z - e.via[0][2]) < 3 && Math.abs(q.group.position.y - e.via[0][1]) < 3.5); }
  /** Revienta en un sitio: se ve, hiere a quien juega y acaba con la tropa. */
  private estalla(en: V3, r: number, dano: number) {
    const { O } = this.s; this.s.haz([{ hacer: "revienta", en: [en[0], en[1] + 0.4, en[2]], r: r * 0.62, dano }]);
    for (const q of this.s.gente()) { const p = q.group.position; if (Math.hypot(p.x - O.x - en[0], p.z - O.z - en[2]) < r && Math.abs(p.y - en[1]) < 3) castiga(q, q.maxHp * 1.3); }
  }
  update(dt: number, p: THREE.Vector3) {
    const { s, c } = this, O = s.O, lejos = (q: V3) => Math.hypot(p.x - O.x - q[0], p.z - O.z - q[2]) * 0.6 + 1.5;
    (c.ataques ?? []).forEach((a, k) => { // (cada poco mandan la siguiente, mientras quede quien la mande)
      if (!s.tiene(a.con) || (a.sin && s.tiene(a.sin))) return; const q = this.turnos[k]; if ((q.t -= dt) > 0) return; q.t = a.cada;
      for (let n = 0; n < a.envios.length; n++) { const id = a.envios[q.i++ % a.envios.length], e = c.envios.find((v) => v.id === id)!; if (this.l.find((v) => v.v.e === e)!.v.fase === "casa" && this.vivo(e)) { s.haz([{ hacer: "marca", id: e.con }]); break; } }
    });
    for (const q of this.l) {
      const { v } = q, e = v.e, fin = e.via[e.via.length - 1], f = v.tick(dt, s.tiene(e.con), !!e.devuelve && s.tiene(e.devuelve));
      if (f === "sale") { s.haz([{ hacer: "quita", ids: [e.con] }]); secretSound("move", lejos(e.via[0])); }
      else if (f === "llega") { secretSound("stop", lejos(fin)); if (e.espera) { s.haz([{ hacer: "marca", id: `en:${e.id}` }]); if (this.avisos++ < 2) s.aviso("llega"); } else { if (e.carga === "bomba") this.estalla(e.golpe ?? fin, e.r ?? 4, 40); s.haz(e.al ?? []); } }
      else if (f === "revienta") { s.haz([{ hacer: "quita", ids: [`en:${e.id}`] }]); this.estalla(fin, e.r ?? 4, 70); }
      else if (f === "vuelve") { s.haz([{ hacer: "quita", ids: [`en:${e.id}`, e.devuelve!] }]); secretSound("move", lejos(fin)); }
      else if (f === "devuelta") { this.estalla(e.golpe ?? e.via[0], e.r ?? 4, 40); s.haz(e.al ?? []); s.aviso("devuelta"); }
      q.g.visible = v.fase !== "casa"; if (!q.g.visible) continue;
      const { p: a, d } = v.en(); q.g.position.set(a[0], a[1], a[2]); q.g.quaternion.setFromUnitVectors(Y, V.set(d[0], d[1], d[2])); if (v.fase === "espera") q.g.quaternion.identity();
      if (e.carga === "bomba") { const cada = v.fase === "espera" ? Math.max(0.12, 0.55 * (1 - v.t / e.espera!)) : 0.5, on = (q.pita += dt) % cada < cada * 0.45; (q.luz.material as THREE.MeshBasicMaterial).color.setHex(ROJO).multiplyScalar(on ? 4 : 0.2); if (q.pita >= cada) { q.pita = 0; if (v.fase === "espera") gateSound("unlock", lejos(fin) + 2); } }
    }
  }
}
