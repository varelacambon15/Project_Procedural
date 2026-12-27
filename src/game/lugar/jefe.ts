// El jefe de un nivel a mano: se le mata a tiros, siempre le entra el daño. Según pierde vida tira de los circuitos que has encendido
// (se ve el arco que lo alimenta, y de dónde sale); cortar uno a mano es una ayuda: lo aturde y le hace el doble unos segundos.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { JefeSala } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { audio, cueOut, gateSound } from "../audio";
import type { Dummy } from "../dummies";
import { resuena } from "../materia";
import type { Guion } from "./guion";

export interface Trono { O: THREE.Vector3; guion: Guion; yo: THREE.Vector3; escena(): THREE.Scene | null; vivos(): Dummy[]; dana(n: number): void; golpe(en: THREE.Vector3): void }
/** La descarga: cada cuánto, cuánto avisa, hasta dónde llega y qué quita. */
export const ONDA = { cada: 9, avisa: 1.4, r: 5.2, dano: 26 };
const AZUL = 0x7fd0ff, FLOJO = 0xffb14a, ROJO = 0xff4a32, A = new THREE.Vector3(), B = new THREE.Vector3();
/** Al cortarle un circuito: cuánto se queda parado, cuánto dura abierto y por cuánto se multiplica el daño. */
export const CORTE = { aturde: 4, abierto: 8, dano: 2 };
/** Por qué circuito va con esa vida: pide el siguiente al bajar de `hasta`, los hayas cortado o no. `i` = el último que ha pedido. */
export function turno(c: JefeSala["circuitos"], i: number, f: number): number { return i < 0 ? 0 : i + 1 < c.length && f <= c[i].hasta ? i + 1 : i; }
export class Jefe {
  private carga = -1; private tCarga = 5; private aro: THREE.Group | null = null; private nodo: THREE.Mesh | null = null; private latido = 0; private base = new THREE.Vector3(1, 1, 1);
  private i = -1; private d: Dummy | null = null; private tArco = 0; private pide = 0; private cortes = 0; private zona: unknown = null; private readonly meta = new THREE.Vector3();
  constructor(readonly j: JefeSala, private readonly s: Trono) {}
  private dentro(x: number, z: number, r: number, out: THREE.Vector3) { const { O } = this.s, cx = this.j.x + O.x, cz = this.j.z + O.z, dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz), k = l > r ? r / l : 1; out.x = cx + dx * k; out.z = cz + dz * k; return l > r; }
  /** Va a por ti dentro de su sala. Si te sales, vuelve hacia la columna y te espera de cara (no se planta en la puerta ni pega al aire). */
  private manda(d: Dummy, c: NonNullable<Dummy["chase"]>) {
    const { range, speed } = c, { j } = this, yo = new THREE.Vector3(), p = d.group.position;
    c.target = () => {
      const { O } = this.s; yo.copy(this.s.yo).add(O).setY(0); const fuera = Math.hypot(yo.x - j.x - O.x, yo.z - j.z - O.z) > j.r + 2; c.range = fuera ? -1 : range; c.speed = this.carga >= 0 ? 0 : speed; if (this.carga >= 0) c.range = -1; if (!fuera) return yo;
      this.meta.copy(p).setY(0); if (!this.dentro(yo.x, yo.z, j.r * 0.55, this.meta) || Math.hypot(this.meta.x - p.x, this.meta.z - p.z) < 0.5) { c.speed = 0; return yo; } return this.meta;
    };
  }
  /** El nodo del pecho: su punto débil. Azul y cerrado (daño de cuerpo) mientras lo alimentan; ámbar, abierto y con daño de cabeza al cortar. */
  private monta(d: Dummy) {
    const torso = d.hitboxes.map((h) => { let o: THREE.Object3D | null = h; while (o && o.name !== "mov_torso") o = o.parent; return o; }).find((o) => o); if (!torso) return;
    const caja = new THREE.Box3(), una = new THREE.Box3(), inv = d.group.matrixWorld.clone().invert(); d.group.updateMatrixWorld(true); inv.copy(d.group.matrixWorld).invert();
    for (const h of d.hitboxes) if (h.parent === torso) { h.geometry.computeBoundingBox(); caja.union(una.copy(h.geometry.boundingBox!).applyMatrix4(h.matrixWorld).applyMatrix4(inv)); } if (caja.isEmpty()) return;
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: AZUL, toneMapped: false })), hierro = new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.55, metalness: 0.6 });
    const marco = new THREE.Mesh(mergeGeometries([new THREE.CylinderGeometry(0.2, 0.235, 0.1, 8, 1, true).rotateX(Math.PI / 2), new THREE.RingGeometry(0.125, 0.2, 8).translate(0, 0, 0.05), ...[0, 1, 2].map((i) => new THREE.BoxGeometry(0.045, 0.13, 0.07).translate(0, 0.15, 0.065).rotateZ((i * Math.PI * 2) / 3))].map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute("uv"); return q; })), hierro); hierro.side = THREE.DoubleSide;
    n.scale.z = 0.5; const cx = (caja.min.x + caja.max.x) / 2, cy = caja.min.y + (caja.max.y - caja.min.y) * 0.58, M = d.group.matrixWorld, ray = new THREE.Raycaster(new THREE.Vector3(cx, cy, caja.max.z + 1).applyMatrix4(M), new THREE.Vector3(0, 0, -1).transformDirection(M)), toca = ray.intersectObjects(d.hitboxes.filter((h) => h.parent === torso), false)[0];
    n.position.set(cx, cy, toca ? caja.max.z + 1 - toca.distance : caja.max.z); // (apoyado en la coraza)
    marco.position.copy(n.position); marco.userData.noHit = true; d.group.add(n, marco); d.group.updateMatrixWorld(true); torso.attach(n); torso.attach(marco);  this.base = n.scale.clone();
    this.zona = d.hitboxes.find((h) => h.parent === torso)?.userData.zone; n.userData = { dummy: d, zone: this.zona }; d.hitboxes.push(n); this.nodo = n;
  }
  /** La descarga: se planta, el suelo se marca y se llena, y al acabar suelta la onda. Se esquiva saliéndose del círculo. */
  private onda(d: Dummy, dt: number, e: THREE.Scene | null) {
    const p = d.group.position, yo = A.copy(this.s.yo).add(this.s.O), D = Math.hypot(yo.x - p.x, yo.z - p.z);
    if (this.carga < 0) { if ((this.tCarga -= dt) > 0 || D > ONDA.r + 1.5 || (d as unknown as { stunT: number }).stunT > 0) return; this.carga = 0; try { const a = audio(); resuena(a, cueOut(), 90, 420, a.currentTime, ONDA.avisa, 0.3, 1.1); } catch { /* sin audio */ } }
    this.carga += dt; const k = Math.min(1, this.carga / ONDA.avisa);
    if (e && !this.aro) { const m = (op: number) => new THREE.MeshBasicMaterial({ color: ROJO, transparent: true, opacity: op, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.RingGeometry(ONDA.r - 0.12, ONDA.r, 48).rotateX(-Math.PI / 2), m(0.85)), new THREE.Mesh(new THREE.CircleGeometry(ONDA.r, 48).rotateX(-Math.PI / 2), m(0.2))); g.traverse((o) => { o.userData.noMerge = o.userData.noBlock = true; o.renderOrder = 3; }); e.add(g); this.aro = g; }
    if (this.aro) { this.aro.visible = true; this.aro.position.set(p.x, p.y + 0.04, p.z); this.aro.children[1].scale.setScalar(Math.max(0.02, k)); } if (e) animeFx(e).carga(B.copy(p).setY(p.y + 2), AZUL, k, dt, 1.3);
    if (k < 1) return; this.carga = -1; this.tCarga = ONDA.cada; if (this.aro) this.aro.visible = false; this.s.golpe(p); gateSound("slam", 2); if (e) { const fx = animeFx(e); fx.onda(p.clone().setY(p.y + 0.1), AZUL, ONDA.r, "energia"); fx.descarga(B.copy(p).setY(p.y + 0.4), AZUL, ONDA.r * 0.6, 14); }
    if (D < ONDA.r && Math.abs(yo.y - p.y) < 1.2) this.s.dana(ONDA.dano);
  }
  /** Al morir él o al salir del nivel. */
  apaga() { if (this.aro) this.aro.visible = false; }
  update(dt: number) {
    const { guion: g, O } = this.s, j = this.j, d = (this.d ??= this.s.vivos()[0] ?? null); if (!d || !d.alive) { this.apaga(); return; }
    if (this.i < 0) { d.needsLos = false; if (j.vida) for (const l of d.layers) { l.max = Math.round(l.max * j.vida); l.value = l.max; } if (d.chase) this.manda(d, d.chase); this.monta(d); }
    let v = 0, m = 0; for (const l of d.layers) { v += l.value; m += l.max; }
    const i = turno(j.circuitos, this.i, v / Math.max(1, m)); if (i !== this.i) { this.i = i; const c = j.circuitos[i]; this.pide = 1.2; g.haz([{ hacer: "marca", id: c.vivo }, ...(c.al ?? [])]); }
    const n = j.circuitos.filter((c) => g.tiene(c.corte)).length, vivo = j.circuitos.findIndex((c, k) => k <= this.i && !g.tiene(c.corte));
    if (n > this.cortes) {
      const e = this.s.escena(), p = d.group.position; d.aturde(CORTE.aturde); d.vulnT = CORTE.abierto; d.vuln = CORTE.dano; this.carga = -1; this.tCarga = ONDA.cada; if (this.aro) this.aro.visible = false;
      gateSound("slam", 2); if (e) { const fx = animeFx(e); fx.descarga(A.copy(p).setY(p.y + 2.4), AZUL, 2.2, 16); fx.escombro(p, 2, 10, 0.02); }
    }
    this.cortes = n; const abierto = d.vulnT > 0 || n === j.circuitos.length;
    const p = d.group.position; if (this.dentro(p.x, p.z, j.r + 0.4, B)) { p.x = B.x; p.z = B.z; }
    this.onda(d, dt, this.s.escena()); if (this.nodo) { this.nodo.userData.zone = abierto ? "head" : this.zona; this.latido += dt; const f = !abierto ? 0.75 : 1 + 0.35 * Math.sin(this.latido * 9); (this.nodo.material as THREE.MeshBasicMaterial).color.setHex(abierto ? FLOJO : AZUL).multiplyScalar(f); this.nodo.scale.copy(this.base).multiplyScalar(abierto ? 1.2 : 0.72); }
    // El arco que lo alimenta: del borne de esa pared a su espalda
    if (this.pide > 0) this.pide -= dt; const e = this.s.escena(); if (vivo < 0 || !e || (this.tArco -= dt) > 0) return; this.tArco = 0.07 + Math.random() * 0.06; const c = j.circuitos[vivo];
    animeFx(e).rayo(A.set(c.en[0], c.en[1], c.en[2]).add(O), B.copy(p).setY(p.y + 3.1), AZUL, { ancho: this.pide > 0 ? 0.13 : 0.06, vida: 0.14, ramas: 2, golpe: Math.random() < 0.12 });
  }
}
