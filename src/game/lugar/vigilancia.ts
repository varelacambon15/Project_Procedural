// Cámaras de vigilancia que se rompen a tiros. Barren su sitio con un cono que se ve; si te tienen dentro un par de segundos, dan
// la alarma y llegan refuerzos una sola vez. Rotas todas las de un grupo, se abre su armario de reserva.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Lado, Vigilancia as Grupo } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { audio, cueOut, gateSound } from "../audio";
import { materia, type Materia } from "../materia";
import { mezcla } from "../mezclas";
import type { Guion } from "./guion";
import type { Montaje } from "./obra";
import * as P from "./piezas";
import { NORMAL } from "./planta";
import { tx } from "./texto";

export interface Puesto {
  O: THREE.Vector3; guion: Guion; yo: THREE.Vector3; shootables: THREE.Object3D[]; suelta: Montaje["suelta"]; zg(z: string): THREE.Group; escena(): THREE.Scene | null; toast(s: string): void;
  libre(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean; /** Apaga el monitor que daba su imagen. */ sinSenal(monitor: number): void;
}
/** Segundos dentro del cono para que dé la alarma, medio ángulo del cono (rad), giro que hace al barrer (rad) y cuánto tarda en ir y volver. */
export const VIGILA = { tarda: 2.2, medio: 0.3, barre: 0.55, cada: 9 };
const CIAN = new THREE.Color(0x4fc4f0), AMBAR = new THREE.Color(0xffa22e), ROJO = new THREE.Color(0xff3a26);
/** Por dónde sale la imagen: de la pared al objetivo, a `y` del suelo. */
export function apunta(c: { x: number; y: number; z: number; mira: Lado; hacia: readonly number[] }) {
  const [nx, nz] = NORMAL[c.mira], x = c.x + nx * 0.34, y = c.y - 0.12, z = c.z + nz * 0.34, dx = c.hacia[0] - x, dy = c.hacia[1] - y, dz = c.hacia[2] - z;
  return { x, y, z, rumbo: Math.atan2(dx, dz), baja: Math.atan2(-dy, Math.hypot(dx, dz)), largo: Math.hypot(dx, dy, dz) };
}
/** ¿Está este punto dentro del cono? Lo que se ve es lo que hay: ni más ángulo ni más alcance que la luz. */
export function dentroDe(o: { x: number; y: number; z: number; baja: number; largo: number }, rumbo: number, x: number, y: number, z: number): boolean {
  const dx = x - o.x, dy = y - o.y, dz = z - o.z, d = Math.hypot(dx, dy, dz); if (d < 0.05 || d > o.largo * 1.12) return false;
  const c = Math.cos(o.baja); return (dx * Math.sin(rumbo) * c - dy * Math.sin(o.baja) + dz * Math.cos(rumbo) * c) / d > Math.cos(VIGILA.medio);
}
/** El haz y su mancha en el suelo, en una malla: el color baja con la distancia. */
function haz(baja: number, largo: number, alto: number): THREE.BufferGeometry {
  const pinta = (g: THREE.BufferGeometry, f: (v: THREE.Vector3) => number) => { const q = g.index ? g.toNonIndexed() : g, p = q.getAttribute("position"), l = new Float32Array(p.count * 3), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) l.fill(f(v.fromBufferAttribute(p, i)), i * 3, i * 3 + 3); q.setAttribute("color", new THREE.BufferAttribute(l, 3)); q.deleteAttribute("uv"); q.deleteAttribute("normal"); return q; };
  const r = largo * Math.tan(VIGILA.medio), cono = pinta(new THREE.CylinderGeometry(0.03, r, largo, 28, 6, true), (v) => 0.075 * (1 - 0.7 * (0.5 - v.y / largo))).rotateX(-Math.PI / 2).translate(0, 0, largo / 2).rotateX(baja), l = [cono];
  const piloto = pinta(new THREE.SphereGeometry(0.03, 8, 6), () => 1.6).translate(0.075, 0.075, 0.2).rotateX(baja); l.push(piloto);
  const s = Math.sin(baja); if (s > 0.2) { const d = alto / Math.tan(baja), a = Math.min(r / s, d * 0.75); l.push(pinta(new THREE.RingGeometry(0.01, 1, 32, 5), (v) => { const k = Math.hypot(v.x, v.y); return k > 0.95 ? 0.24 : 0.03 + 0.06 * k; }).rotateX(-Math.PI / 2).scale(r, 1, a).translate(0, 0.03 - alto, d)); }
  return mergeGeometries(l)!;
}
const suena = (k: Materia, vol: number, dist: number) => { if (dist < 45) try { materia(audio(), cueOut(), k, vol * Math.min(1, 6 / Math.max(1, dist))); } catch { /* sin audio */ } };
interface Ojo { c: Grupo["camaras"][number]; o: ReturnType<typeof apunta>; cabeza: THREE.Group; luz: THREE.Mesh; caja: THREE.Mesh; rumbo: number; t: number; ve: number; viva: boolean; cae: number }
/** Cámaras que no dejan marca de bala (la caja con la que se acierta es algo mayor que lo que se ve). */
const sinMarca = function (this: THREE.Mesh, r: THREE.Raycaster, l: THREE.Intersection[]) { const n = l.length; THREE.Mesh.prototype.raycast.call(this, r, l); for (let i = n; i < l.length; i++) l[i].face = null; };

export class Vigilancia {
  readonly grupos: { g: Grupo; ojos: Ojo[]; alarma: boolean; persiana: THREE.Group | null; sube: number }[];
  constructor(l: readonly Grupo[], private readonly s: Puesto) {
    for (const k of ["suceso.vidrio", "suceso.chispas"] as const) mezcla(k); // (que estén cargados cuando hagan falta)
    this.grupos = l.map((g) => {
      const r = g.reserva, persiana = r ? s.suelta(P.persiana(), r.x, r.y ?? 0, r.z, Math.atan2(...NORMAL[r.mira]), true) : null; if (persiana) s.zg(r!.zona).add(persiana);
      return { g, alarma: false, persiana, sube: 0, ojos: g.camaras.map((c, i): Ojo => {
        const o = apunta(c), zona = s.zg(c.zona), base = s.suelta(P.camaraBase(), c.x, c.y, c.z, Math.atan2(...NORMAL[c.mira])), cabeza = s.suelta(P.camaraCabeza(), o.x, o.y, o.z, o.rumbo); cabeza.rotation.set(o.baja, o.rumbo, 0, "YXZ"); zona.add(base, cabeza);
        const suelo = c.suelo ?? 0, luz = new THREE.Mesh(haz(o.baja, o.largo, o.y - suelo), new THREE.MeshBasicMaterial({ color: CIAN.clone(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); luz.position.set(o.x, o.y, o.z); luz.userData.noMerge = luz.userData.noBlock = luz.userData.noHit = true; luz.renderOrder = 5; zona.add(luz);
        const caja = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.56)); caja.position.set(o.x, o.y, o.z).add(s.O); caja.rotation.y = o.rumbo; caja.userData = { surface: "metal", sinFisica: true, onShot: () => this.rompe(l.indexOf(g), i) }; caja.raycast = sinMarca; caja.updateMatrixWorld(true); s.shootables.push(caja);
        return { c, o, cabeza, luz, caja, rumbo: o.rumbo, t: i * 2.3, ve: 0, viva: true, cae: 0 };
      }) };
    });
  }
  private lejos(q: Ojo) { return Math.hypot(q.o.x - this.s.yo.x, q.o.y - this.s.yo.y - 1.6, q.o.z - this.s.yo.z); }
  rompe(ig: number, i: number) {
    const g = this.grupos[ig], q = g.ojos[i]; if (!q.viva) return; q.viva = false; q.luz.visible = false; const k = this.s.shootables.indexOf(q.caja); if (k >= 0) this.s.shootables.splice(k, 1); const d = this.lejos(q); suena("suceso.vidrio", 0.5, d); suena("suceso.chispas", 0.4, d);
    const e = this.s.escena(), at = new THREE.Vector3(q.o.x, q.o.y, q.o.z).add(this.s.O); if (e) { const fx = animeFx(e); fx.descarga(at, 0xffc98a, 0.5, 5); fx.escombro(at, 0.35, 7, this.s.O.y + (q.c.suelo ?? 0) + 0.02); } if (q.c.monitor !== undefined) this.s.sinSenal(q.c.monitor);
    const quedan = g.ojos.filter((o) => o.viva).length; if (quedan) { this.s.toast(tx({ es: `Cámara rota · ${quedan === 1 ? "queda" : "quedan"} ${quedan}`, en: `Camera down · ${quedan} left` })); return; }
    this.s.guion.haz([{ hacer: "marca", id: g.g.id }]); this.s.toast(tx({ es: "Sin cámaras: armario de reserva abierto", en: "No cameras left: reserve locker open" })); gateSound("unlock", 4);
  }
  update(dt: number) {
    const { yo } = this.s;
    for (const g of this.grupos) {
      if (g.persiana && g.sube < 1 && this.s.guion.tiene(g.g.id)) { g.sube = Math.min(1, g.sube + dt / 0.9); const k = g.sube; g.persiana.scale.y = 1 - 0.9 * k; g.persiana.position.y = (g.g.reserva!.y ?? 0) + P.RESERVA.alto * 0.9 * k; }
      for (const q of g.ojos) {
        if (!q.viva) { if (q.cae < 1) { q.cae = Math.min(1, q.cae + dt * 3); q.cabeza.rotation.x = q.o.baja + (1.25 - q.o.baja) * q.cae; q.cabeza.rotation.z = 0.35 * q.cae; } continue; }
        const cerca = Math.hypot(yo.x - q.o.x, yo.z - q.o.z) < q.o.largo * 1.2 && Math.abs(yo.y - (q.c.suelo ?? 0)) < 2.6, da = (h: number) => dentroDe(q.o, q.rumbo, yo.x, yo.y + h, yo.z) && this.s.libre(q.o.x, q.o.y, q.o.z, yo.x, yo.y + h, yo.z), ve = cerca && (da(1.3) || da(0.7));
        const antes = q.ve; q.ve = ve ? Math.min(VIGILA.tarda, q.ve + dt) : Math.max(0, q.ve - dt * 0.6);
        if (ve) { const a = Math.atan2(yo.x - q.o.x, yo.z - q.o.z) - q.o.rumbo, m = VIGILA.barre + 0.2, quiere = q.o.rumbo + Math.max(-m, Math.min(m, Math.atan2(Math.sin(a), Math.cos(a)))); q.rumbo += Math.max(-dt * 0.7, Math.min(dt * 0.7, quiere - q.rumbo)); }
        else if (q.ve <= 0 || g.alarma) { q.t += dt; const quiere = q.o.rumbo + (q.c.barre ?? VIGILA.barre) * Math.max(-1, Math.min(1, 1.35 * Math.sin((q.t * Math.PI * 2) / VIGILA.cada))); q.rumbo += Math.max(-dt * 0.8, Math.min(dt * 0.8, quiere - q.rumbo)); }
        if (!g.alarma) { if (ve && antes <= 0) suena("detecta", 0.4, this.lejos(q)); if (q.ve >= VIGILA.tarda) { g.alarma = true; suena("alarma", 0.55, Math.min(10, this.lejos(q))); this.s.toast(tx({ es: "Te ha visto una cámara: llegan refuerzos", en: "A camera spotted you: reinforcements inbound" })); this.s.guion.haz([{ hacer: "encuentro", id: g.g.refuerzo }]); } }
        q.cabeza.rotation.y = q.luz.rotation.y = q.rumbo; q.caja.rotation.y = q.rumbo; q.caja.updateMatrixWorld(true);
        const m = q.luz.material as THREE.MeshBasicMaterial, k = q.ve / VIGILA.tarda; if (g.alarma) m.color.copy(ROJO); else { m.color.copy(CIAN); if (k > 0) m.color.copy(AMBAR).lerp(ROJO, Math.max(0, k * 1.4 - 0.4)).multiplyScalar(1 + 0.35 * Math.sin(k * k * 60)); }
      }
    }
  }
  quita() { for (const g of this.grupos) for (const q of g.ojos) { const k = this.s.shootables.indexOf(q.caja); if (k >= 0) this.s.shootables.splice(k, 1); q.caja.geometry.dispose(); } }
}
