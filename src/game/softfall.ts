// Caída ligera de los humanoides cuando NO hay Rapier (física apagada, tope de ragdolls en táctil, o las muertes por fuego
// y descarga, que nunca pasan a ragdoll): el cuerpo son 19 puntos unidos por distancias (Verlet) que chocan con el suelo y
// con las cajas del nivel, y al aquietarse se duerme. Sustituye al vuelco rígido de antes, que atravesaba paredes y suelo.
// Posa los nodos `mov_*` del GLB en su propia jerarquía: el desmembramiento, el carbonizado y los cortes siguen igual.
// Arranca con las mismas velocidades por zona y arma que el ragdoll (deathstyle.ts). Sin mallas, luces ni dependencias.
import * as THREE from "three";
import { deathVelocity, type BodyBit, type DeathHit } from "./deathstyle";

const STEP = 1 / 60, G = 9.8, ITER = 7;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
interface Pt { p: THREE.Vector3; q: THREE.Vector3; /** radio */ r: number; /** peso (1/masa) */ w: number; bit: BodyBit; low: number; ground: number; touch: boolean }
/** Distancia entre dos puntos: fija (min = max) o con margen; `k` = firmeza. `brace` = solo mientras el cuerpo está tenso. */
interface Link { a: number; b: number; min: number; max: number; k: number; brace: boolean }

// Índices de los puntos
const SL = 0, SR = 1, HL = 2, HR = 3, NB = 4, CF = 5, CB = 6, HT = 7, EL = 8, ER = 9, WL = 10, WR = 11, KL = 12, KR = 13, AL = 14, AR = 15, TL = 16, TR = 17, GG = 18, GM = 19, GD = 20;
const _a = V(), _b = V(), _c = V(), _d = V(), _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = Q(), _q2 = Q();

interface Bone { o: THREE.Object3D; q: THREE.Quaternion; dir: THREE.Vector3; a: number; b: number }
/** Pieza con volumen: las 8 esquinas de su caja real (con su equipo) respecto al punto `a`, que giran con el hueso. */
interface Hull { a: number; b: number; /** corrección de giro desde el arranque */ dq: () => THREE.Quaternion; pts: { off: THREE.Vector3; u: number; w?: number[] }[] }

export interface SoftOptions {
  hit: DeathHit | null; launch: THREE.Vector3 | null; /** escala del cuerpo */ scale: number;
  /** cajas del nivel cerca de un punto */ boxes: THREE.Box3[]; ground: (x: number, z: number, maxY: number) => number;
  /** arma en la mano (se suelta) */ gun?: THREE.Object3D | null; /** cae tieso, sin aflojarse (descarga) */ rigid?: boolean;
}

export class SoftFall {
  /** Lo pone la capa de física al cargar: con ella, los muertos esperan a que los recoja. */
  static rapier = false;
  readonly pts: Pt[] = []; private links: Link[] = []; private boxes: THREE.Box3[] = [];
  private acc = 0; private t = 0; private quiet = 0; asleep = false; private stiff: number;
  private saved: { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion }[] = [];
  private torso0 = Q(); private c0 = V(); private rigid: { o: THREE.Object3D; q: THREE.Quaternion; off: THREE.Vector3 }[] = [];
  private bones: Bone[] = []; private shins: { o: THREE.Object3D; q: THREE.Quaternion; b0: THREE.Quaternion; k: number }[] = [];
  private head: { o: THREE.Object3D; q: THREE.Quaternion; dir: THREE.Vector3 } | null = null;
  private gun: { o: THREE.Object3D; q: THREE.Quaternion; b0: THREE.Quaternion; s: THREE.Vector3; auto: boolean; m: THREE.Matrix4 } | null = null;
  private qw = new Map<THREE.Object3D, THREE.Quaternion>(); private flat = { hw: 0.2, hd: 0.15 };

  /** `null` si al muñeco le faltan huesos (los de primitivas siguen con la caída de siempre). */
  static make(rig: Map<string, THREE.Object3D>, o: SoftOptions): SoftFall | null {
    for (const n of ["mov_torso", "mov_cabeza", "mov_brazo_izq", "mov_brazo_der", "mov_antebrazo_izq", "mov_antebrazo_der", "mov_muslo_izq", "mov_muslo_der", "mov_espinilla_izq", "mov_espinilla_der"]) if (!rig.get(n)?.parent) return null;
    return new SoftFall(rig, o);
  }
  private constructor(rig: Map<string, THREE.Object3D>, private o: SoftOptions) {
    const n = (k: string) => rig.get(k)!, torso = n("mov_torso"), inner = torso.parent!, sc = o.scale; inner.updateWorldMatrix(true, true);
    this.stiff = o.rigid ? 99 : o.hit?.style.stiff ?? 0.08;
    const at = (k: string, x = 0, y = 0, z = 0) => n(k).localToWorld(V(x, y, z));
    const add = (p: THREE.Vector3, r: number, w: number, bit: BodyBit, low = 0) => { this.pts.push({ p, q: p.clone(), r: r * sc, w, bit, low, ground: 0, touch: false }); };
    // Grosor real del pecho y de la espalda, con su equipo
    const box = new THREE.Box3(), inv = torso.matrixWorld.clone().invert(), arms = new Set([n("mov_brazo_izq"), n("mov_brazo_der")]);
    const grow = (x: THREE.Object3D) => { if (arms.has(x) || x.name === "mov_capa") return; const m = x as THREE.Mesh; if (m.isMesh && m.visible && m.geometry.attributes.position) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(_box.copy(m.geometry.boundingBox!).applyMatrix4(_m.multiplyMatrices(inv, m.matrixWorld))); } for (const c of x.children) grow(c); };
    grow(torso); if (box.isEmpty()) box.set(V(-0.15, 0, -0.2), V(0.15, 0.5, 0.2)); this.flat = { hw: 0.2 * sc, hd: Math.max(0.1, (box.max.x - box.min.x) / 2) * sc };
    const mid = 0.27;
    add(at("mov_brazo_izq"), 0.1, 0.5, "torso"); add(at("mov_brazo_der"), 0.1, 0.5, "torso"); add(at("mov_muslo_izq"), 0.11, 0.5, "torso"); add(at("mov_muslo_der"), 0.11, 0.5, "torso");
    add(at("mov_cabeza"), 0.06, 0.6, "torso"); add(at("mov_torso", Math.max(0.06, box.max.x - 0.06), mid, 0), 0.06, 0.6, "torso"); add(at("mov_torso", Math.min(-0.06, box.min.x + 0.06), mid, 0), 0.06, 0.6, "torso");
    add(at("mov_cabeza", 0, 0.17, 0), 0.13, 0.9, "head");
    add(at("mov_antebrazo_izq"), 0.06, 1.4, "armL"); add(at("mov_antebrazo_der"), 0.06, 1.4, "armR"); add(at("mov_antebrazo_izq", 0.08, -0.32, 0), 0.06, 1.8, "armL"); add(at("mov_antebrazo_der", 0.08, -0.32, 0), 0.06, 1.8, "armR");
    add(at("mov_espinilla_izq"), 0.08, 1, "legL", 1); add(at("mov_espinilla_der"), 0.08, 1, "legR", 1);
    for (const [k, bit] of [["mov_espinilla_izq", "legL"], ["mov_espinilla_der", "legR"]] as const) add(at(k, -0.05, -((n(k).userData.shin as number | undefined) ?? 0.55) + 0.06, 0), 0.055, 1.1, bit);
    for (const [k, bit] of [["mov_espinilla_izq", "legL"], ["mov_espinilla_der", "legR"]] as const) add(at(k, 0.15, -((n(k).userData.shin as number | undefined) ?? 0.55) + 0.05, 0), 0.045, 1.6, bit);
    const D = (a: number, b: number) => this.pts[a].p.distanceTo(this.pts[b].p);
    const fix = (a: number, b: number, k = 1) => { const d = D(a, b); this.links.push({ a, b, min: d, max: d, k, brace: false }); };
    const range = (a: number, b: number, min: number, max: number, k = 0.6) => this.links.push({ a, b, min, max, k, brace: false });
    const T = [SL, SR, HL, HR, NB, CF, CB]; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) fix(T[i], T[j]);
    fix(NB, HT); for (const k of [SL, SR, CF, CB]) { const d = D(HT, k); range(HT, k, d * 0.74, d * 1.2, 0.5); }
    for (const [a, b, c] of [[SL, EL, WL], [SR, ER, WR]]) { fix(a, b); fix(b, c); range(a, c, (D(a, b) + D(b, c)) * 0.42, 9); }
    for (const [h, k, a, t] of [[HL, KL, AL, TL], [HR, KR, AR, TR]]) { fix(h, k); fix(k, a); fix(a, t); fix(k, t); range(h, a, (D(h, k) + D(k, a)) * 0.4, 9); }
    range(KL, KR, 0.17 * sc, 1.15 * sc); range(AL, AR, 0.15 * sc, 9); range(TL, TR, 0.12 * sc, 9); range(WL, WR, 0.12 * sc, 9); range(EL, HL, 0.16 * sc, 9); range(ER, HR, 0.16 * sc, 9);
    // Tensión: mientras dura, el cuerpo conserva la postura en la que estaba
    if (this.stiff > 0) for (const [a, b] of [[WL, HL], [WR, HR], [WL, SR], [WR, SL], [EL, HR], [ER, HL], [KL, SL], [KR, SR], [KL, SR], [KR, SL], [AL, SL], [AR, SR], [AL, HR], [AR, HL], [HT, HL], [HT, HR]]) { const d = D(a, b); this.links.push({ a, b, min: d, max: d, k: 0.55, brace: true }); }
    // Arma suelta: tres puntos (empuñadura, cañón y cargador)
    if (o.gun && o.gun.parent) {
      o.gun.updateWorldMatrix(true, false); const p = V(), q = Q(), s = V(); o.gun.matrixWorld.decompose(p, q, s); const f = V(1, 0, 0).applyQuaternion(q), d = V(0, -1, 0).applyQuaternion(q);
      add(p.clone(), 0.035, 1, "torso"); add(p.clone().addScaledVector(f, 0.45 * sc), 0.03, 1, "torso"); add(p.clone().addScaledVector(d, 0.1 * sc), 0.03, 1, "torso"); fix(GG, GM); fix(GG, GD); fix(GM, GD);
      this.gun = { o: o.gun, q, b0: this.tri(GG, GM, GD).clone(), s, auto: o.gun.matrixAutoUpdate, m: o.gun.matrix.clone() };
    }
    // Pose de partida de cada nodo (mundo)
    const save = (x: THREE.Object3D) => this.saved.push({ o: x, p: x.position.clone(), q: x.quaternion.clone() });
    this.torso0.copy(this.torsoBasis()); this.center(this.c0);
    const legsHead = new Set(["mov_muslo_izq", "mov_muslo_der", "mov_cabeza"].map(n));
    const hold = (x: THREE.Object3D) => { save(x); this.rigid.push({ o: x, q: x.getWorldQuaternion(Q()), off: x.getWorldPosition(V()).sub(this.c0) }); };
    for (const c of inner.children) hold(c); // (torso, pelvis, cabeza y muslos: su sitio va con el tronco; el giro de estos dos, aparte)
    for (const c of inner.parent?.children ?? []) if (c !== inner && !(c as THREE.Light).isLight) hold(c); // (escudo del guardián)
    this.head = { o: n("mov_cabeza"), q: n("mov_cabeza").getWorldQuaternion(Q()), dir: V().subVectors(this.pts[HT].p, this.pts[NB].p).normalize() };
    for (const [k, a, b] of [["mov_muslo_izq", HL, KL], ["mov_muslo_der", HR, KR], ["mov_brazo_izq", SL, EL], ["mov_brazo_der", SR, ER], ["mov_antebrazo_izq", EL, WL], ["mov_antebrazo_der", ER, WR]] as const) {
      const x = n(k); if (!legsHead.has(x)) save(x); this.bones.push({ o: x, q: x.getWorldQuaternion(Q()), dir: V().subVectors(this.pts[b].p, this.pts[a].p).normalize(), a, b });
    }
    for (const [k, i] of [["mov_espinilla_izq", KL], ["mov_espinilla_der", KR]] as const) { save(n(k)); this.shins.push({ o: n(k), q: n(k).getWorldQuaternion(Q()), b0: this.tri(i, i + 2, i + 4).clone(), k: i }); }
    // Volumen de cada pieza
    const own = new Set([...rig].filter(([k]) => /^(mov_|pie_|pelvis$)/.test(k)).map(([, x]) => x)); if (o.gun) own.add(o.gun);
    const hull = (x: THREE.Object3D, a: number, b: number, dq: () => THREE.Quaternion) => {
      const bx = new THREE.Box3(), iv = x.matrixWorld.clone().invert();
      const walk = (y: THREE.Object3D) => { const m = y as THREE.Mesh; if (!y.visible || y.name === "mov_capa") return; if (m.isMesh && m.geometry.attributes.position) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bx.union(_box.copy(m.geometry.boundingBox!).applyMatrix4(_m.multiplyMatrices(iv, m.matrixWorld))); } for (const c of y.children) if (!own.has(c)) walk(c); };
      walk(x); if (bx.isEmpty()) return;
      const A = a < 0 ? this.c0 : this.pts[a].p, ax = a < 0 ? V() : V().subVectors(this.pts[b].p, A), L2 = ax.lengthSq() || 1, out: Hull["pts"] = [], up = V(0, 1, 0).applyQuaternion(this.torso0), rt = V(0, 0, 1).applyQuaternion(this.torso0);
      for (let i = 0; i < 8; i++) {
        const off = V(i & 1 ? bx.max.x : bx.min.x, i & 2 ? bx.max.y : bx.min.y, i & 4 ? bx.max.z : bx.min.z).applyMatrix4(x.matrixWorld).sub(A), e: Hull["pts"][number] = { off, u: Math.max(0, Math.min(1, off.dot(ax) / L2)) };
        if (a < 0) { const hy = Math.max(0.05, Math.abs(V().subVectors(this.pts[SL].p, this.pts[HL].p).dot(up)) / 2), v = Math.max(0, Math.min(1, 0.5 + off.dot(up) / hy / 2)), h = Math.max(0, Math.min(1, 0.5 + off.dot(rt) / (0.36 * sc))); e.w = [v * (1 - h), v * h, (1 - v) * (1 - h), (1 - v) * h]; }
        out.push(e);
      }
      this.hulls.push({ a, b, dq, pts: out });
    };
    const tq = () => this.dT; hull(torso, -1, -1, tq); if (rig.get("pelvis")) hull(n("pelvis"), -1, -1, tq);
    hull(n("mov_cabeza"), NB, HT, () => _hq.setFromUnitVectors(_a.copy(this.head!.dir).applyQuaternion(this.dT), _b.subVectors(this.pts[HT].p, this.pts[NB].p).normalize()).multiply(this.dT));
    for (const b of this.bones) { const i0 = b.q.clone().invert(); hull(b.o, b.a, b.b, () => { this.turn(b); return _hq.copy(b.q).multiply(i0); }); }
    for (const [i, s] of this.shins.entries()) { const i0 = s.b0.clone().invert(), dq = () => _hq.copy(this.tri(s.k, s.k + 2, s.k + 4)).multiply(i0); hull(s.o, s.k, s.k + 2, dq); const pie = rig.get(i ? "pie_der" : "pie_izq"); if (pie) hull(pie, s.k + 2, s.k + 4, dq); }
    if (this.gun) { const i0 = this.gun.b0.clone().invert(); own.delete(this.gun.o); hull(this.gun.o, GG, GM, () => _hq.copy(this.tri(GG, GM, GD)).multiply(i0)); }
    this.push(); this.near();
  }
  /** ¿Hay alguna caja al alcance del cuerpo ahora mismo? */
  private walls = false; private bridge = false;
  private hulls: Hull[] = []; private dT = Q();
  /** Lleva la orientación de un hueso a su dirección actual con el giro mínimo (nunca da un vuelco sobre su eje). */
  private turn(b: Bone) { _b.subVectors(this.pts[b.b].p, this.pts[b.a].p).normalize(); b.q.premultiply(_q.setFromUnitVectors(b.dir, _b)).normalize(); b.dir.copy(_b); }
  /** Choque del volumen de cada pieza con suelo y paredes; `k` = parte de la corrección que se aplica. */
  private solid(c: THREE.Vector3, k: number) {
    const P = this.pts, near = this.walls; this.dT.copy(this.torsoBasis()).multiply(_q2.copy(this.torso0).invert());
    for (const h of this.hulls) {
      const q = h.dq(), T = h.a < 0; _hc.copy(T ? c : P[h.a].p);
      for (const e of h.pts) {
        _span.p.copy(e.off).applyQuaternion(q).add(_hc); _span.q.copy(_span.p); _span.r = 0; _span.touch = false; _hd.copy(_span.p);
        const g = T ? Math.max(P[SL].ground, P[HR].ground) : e.u < 0.5 ? P[h.a].ground : P[h.b].ground;
        if (_span.p.y < g + 0.004) { _span.p.y = g + 0.004; _span.touch = true; }
        if (near) this.collide(_span, c); if (!_span.touch) continue;
        _hd.subVectors(_span.p, _hd).multiplyScalar(k);
        if (T) { const w = e.w!, n = 1 / Math.max(0.25, w[0] * w[0] + w[1] * w[1] + w[2] * w[2] + w[3] * w[3]); for (let i = 0; i < 4; i++) { P[i].p.addScaledVector(_hd, Math.min(1, w[i] * n)); P[i].touch = true; } for (const i of [NB, CF, CB]) P[i].p.addScaledVector(_hd, 0.5); c.addScaledVector(_hd, 0.25 * n); _hc.copy(c); }
        else { const u = e.u, n = 1 / ((1 - u) * (1 - u) + u * u); P[h.a].p.addScaledVector(_hd, (1 - u) * n); P[h.b].p.addScaledVector(_hd, u * n); P[h.a].touch = P[h.b].touch = true; _hc.copy(P[h.a].p); }
      }
    }
  }

  /** Velocidades de arranque: las del golpe (o las del empujón de la explosión). */
  private push() {
    const { hit, launch, scale: sc } = this.o, P = this.pts, c = this.center(V()), piv = V().addVectors(P[AL].p, P[AR].p).multiplyScalar(0.5); piv.y = Math.min(P[AL].p.y - P[AL].r, P[AR].p.y - P[AR].r);
    const f = V(1, 0, 0).applyQuaternion(this.torso0).setY(0).normalize(), axis = launch ? V(0, 1, 0).cross(launch) : V(); if (launch && axis.lengthSq() > 1e-6) axis.setLength(Math.min(4.5, 1.8 + launch.length() * 0.35));
    P.forEach((p, i) => {
      const v = V();
      if (launch) v.copy(axis).cross(_a.subVectors(p.p, c)).add(launch).add(_b.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.2 * launch.length()));
      else if (hit) v.copy(deathVelocity(hit, _a.subVectors(p.p, piv).multiplyScalar(1 / sc), _b.subVectors(p.p, c).multiplyScalar(1 / sc), p.bit, f, p.low) as THREE.Vector3);
      if (i >= GG) v.add(_a.set(Math.random() - 0.5, 0.3, Math.random() - 0.5));
      if (v.length() > 9) v.setLength(9); p.q.copy(p.p).addScaledVector(v, -STEP);
    });
  }
  private center(out: THREE.Vector3) { const P = this.pts; return out.copy(P[SL].p).add(P[SR].p).add(P[HL].p).add(P[HR].p).multiplyScalar(0.25); }
  /** Orientación del tronco: x al frente, y arriba, z a la derecha. */
  private torsoBasis() {
    const P = this.pts; _y.addVectors(P[SL].p, P[SR].p).sub(P[HL].p).sub(P[HR].p).normalize(); _z.subVectors(P[SR].p, P[SL].p).add(P[HR].p).sub(P[HL].p); _z.addScaledVector(_y, -_z.dot(_y)).normalize(); _x.crossVectors(_y, _z);
    return _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  }
  /** Orientación de un triángulo (eje a→b, con c dando el giro). */
  private tri(a: number, b: number, c: number) {
    const P = this.pts; _y.subVectors(P[a].p, P[b].p).normalize(); _x.subVectors(P[c].p, P[b].p); _x.addScaledVector(_y, -_x.dot(_y)); if (_x.lengthSq() < 1e-9) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y);
    return _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  }
  /** Cajas que puede tocar y altura del suelo bajo cada punto (se revisa cada pocas décimas: son cientos de cajas). */
  private near() {
    const c = this.center(_c), r = 2.4 * this.o.scale; this.boxes = this.o.boxes.filter((b) => b.min.x < c.x + r && b.max.x > c.x - r && b.min.z < c.z + r && b.max.z > c.z - r && b.min.y < c.y + r && b.max.y > c.y - r);
  }

  /** Saca un punto (con su radio) de las cajas: por la cara del lado del tronco, nunca por la de enfrente. */
  private collide(p: { p: THREE.Vector3; q: THREE.Vector3; r: number; touch: boolean }, c: THREE.Vector3) {
    for (const b of this.boxes) {
      const v = p.p, r = p.r, tall = b.max.y > c.y + 0.5 * this.o.scale ? 0.45 : 0; // (en una pared entera, lo que ya asome por detrás también vuelve)
      if (v.y > b.max.y + r || v.y < b.min.y - r) continue;
      const dx = Math.max(b.min.x - c.x, c.x - b.max.x), dy = c.y - b.max.y, dz = Math.max(b.min.z - c.z, c.z - b.max.z), alongX = dx >= dz, ex = r + (alongX ? tall : 0), ez = r + (alongX ? 0 : tall);
      if (v.x < b.min.x - ex || v.x > b.max.x + ex || v.z < b.min.z - ez || v.z > b.max.z + ez) continue;
      const top = b.max.y + r - v.y, side = Math.max(dx, dz);
      // (por arriba si venía de arriba, si apenas se hunde o si el tronco está encima; si no, por el costado)
      if (dy > -0.1 && (side <= 0 || top < 0.1 || p.q.y >= b.max.y + r - 0.02) || (side <= 0 && !tall && top < 0.6)) { v.y += top; p.touch = true; continue; }
      const ax = alongX ? "x" as const : "z" as const, lo = b.min[ax] - r, hi = b.max[ax] + r, mid = (lo + hi) / 2;
      const to = c[ax] < mid ? lo : hi; if (c[ax] < mid ? v[ax] > to : v[ax] < to) { v[ax] = to; p.touch = true; }
    }
  }
  private step() {
    const P = this.pts, L = this.links, sc = this.o.scale; this.t += STEP; this.act += STEP; this.n++;
    const loose = this.o.rigid ? 1 : Math.max(0, 1 - this.t / Math.max(0.01, this.stiff));
    const damp = 1 - Math.min(0.16, Math.max(0, (this.act - 0.8) * 0.12)) - 0.004;
    if (Math.floor(this.t * 5) !== Math.floor((this.t - STEP) * 5)) this.near();
    P.forEach((p, i) => {
      _a.subVectors(p.p, p.q); this.v0[i] = _a.length(); const fall = _a.y; _a.multiplyScalar(damp); if (fall < -0.03) _a.y = fall;
      if (p.touch) { const k = this.bridge && i >= AL ? 0.97 : 0.7; _a.x *= k; _a.z *= k; } // (rozamiento con el suelo y las paredes)
      p.q.copy(p.p); p.p.add(_a); p.p.y -= G * STEP * STEP; p.touch = false;
      if ((i + this.n) % 4 === 0 || this.n < 2) p.ground = this.o.ground(p.p.x, p.p.z, p.p.y + 0.35 * sc); // (por turnos: mira todas las cajas del nivel)
    });
    const c = _c; this.center(c); { const r = 1.25 * sc; this.walls = this.boxes.some((b) => b.min.x < c.x + r && b.max.x > c.x - r && b.min.z < c.z + r && b.max.z > c.z - r); }
    for (let it = 0; it < ITER; it++) {
      for (const l of L) {
        if (l.brace && loose <= 0) continue;
        const A = P[l.a], B = P[l.b]; _d.subVectors(B.p, A.p); const d = _d.length() || 1e-6, want = d < l.min ? l.min : d > l.max ? l.max : d; if (want === d) continue;
        const k = (l.brace ? l.k * loose : l.k) * (d - want) / d / (A.w + B.w); A.p.addScaledVector(_d, k * A.w); B.p.addScaledVector(_d, -k * B.w);
      }
      this.joints();
      this.center(c);
      if (it === ITER - 3 || it === ITER - 1 || (this.walls && it === ITER - 2)) this.solid(c, Math.min(0.85, 0.1 + this.t * 4)); // (al nacer, sin salto: brazos y equipo pueden estar ya metidos en la pared)
      for (const p of P) { if (this.boxes.length) this.collide(p, c); const g = p.ground + p.r; if (p.p.y < g) { p.p.y = g; if (p.q.y > g) p.q.y = g; p.touch = true; } }
    }
    if (this.act > 0.5) for (let i = this.walls ? 0 : 1; i < 3; i++) this.solid(this.center(c), 0.9); // (ya en el suelo manda no hundirse)
    // Las correcciones colocan, no lanzan: ningún punto sale más rápido de lo que venía (más un poco)
    let vm = 0; P.forEach((p, i) => { _a.subVectors(p.p, p.q); const l = _a.length(), top = this.v0[i] + 0.9 * STEP; if (l > top) p.q.copy(p.p).addScaledVector(_a, -top / l); vm = Math.max(vm, Math.min(l, top)); });
    // (en puente, con la cadera en alto y pies y pecho en el suelo: los pies ceden y termina de tenderse)
    this.bridge = !(this.walls && this.boxes.some((b) => b.max.y > P[HL].ground + 0.25 && b.max.y < P[HL].ground + 1.5 * sc)) && !this.o.rigid && this.act > 0.7 && Math.min(P[HL].p.y - P[HL].ground, P[HR].p.y - P[HR].ground) > 0.32 * sc;
    // Reposo: pierde energía hasta pararse del todo (a partir de 1,3 s en el suelo) y se duerme
    const T = this.center(_a), drop = (P[SL].p.y - P[SL].q.y + P[HR].p.y - P[HR].q.y) / 2 / STEP;
    if (T.y - Math.max(P[HL].ground, P[HR].ground) > 0.75 * sc && drop < -0.8 && this.t < 2) this.act = Math.min(this.act, 0.9); // (aún cae)
    if (this.act > 1.3) { const f = Math.max(0, 1 - (this.act - 1.3) * 1.3); P.forEach((p, i) => {
      // (un brazo que aún está en el aire sigue bajando: apartándose del tronco: congelado o en equilibrio se quedaba saludando)
      const up = (i >= EL && i <= WR || (this.bridge && i < GG)) && this.t < 2.7 && p.p.y - p.ground > p.r + 0.18 * sc, k = up ? Math.max(f, 0.9) : f; p.p.lerpVectors(p.q, p.p, k); if (!up) return; if (i < EL || i > WR) { if (i >= KL) p.p.y -= 0.5 * STEP; vm = Math.max(vm, 1); return; } _b.subVectors(p.p, c).setY(0).normalize(); p.p.addScaledVector(_b, 1.1 * STEP); p.p.y -= 0.5 * STEP; vm = Math.max(vm, p.p.distanceTo(p.q) / Math.max(f, 0.01));
    }); vm *= f; if (f < 0.5) { P.forEach((p, i) => { (_keep[i] ??= V()).copy(p.p); }); this.solid(this.center(c), 0.3); P.forEach((p, i) => { _a.subVectors(p.p, _keep[i]); p.q.add(_a); }); } }
    const lim = 0.02 * STEP; this.quiet = this.act > 0.6 && vm < lim ? this.quiet + 1 : 0; if (this.quiet >= 4) this.asleep = true;
  }
  private act = 0; private n = 0; private v0: number[] = [];
  /** Mueve un punto sin darle velocidad: los topes corrigen la postura, no empujan (si no, el cuerpo reptaba por el suelo). */
  private shift(i: number, d: THREE.Vector3, k: number) { const p = this.pts[i]; p.p.addScaledVector(d, k); p.q.addScaledVector(d, k); }
  /** Topes de las articulaciones: rodillas hacia delante, caderas que no se abren de más, manos fuera del tronco. */
  private joints() {
    const P = this.pts, q = _q2.copy(this.torsoBasis()), f = _x.set(1, 0, 0).applyQuaternion(q), r = _z.set(0, 0, 1).applyQuaternion(q), up = _y.set(0, 1, 0).applyQuaternion(q);
    const pull = (i: number, j: number, d: THREE.Vector3, k: number) => { this.shift(i, d, k * 0.7); this.shift(j, d, -k * 0.3); };
    for (const [h, k, a, s] of LEGS) {
      _a.subVectors(P[k].p, P[h].p); const len = _a.length() || 1, fr = _a.dot(f) / len, sd = _a.dot(r) / len * s, u = _a.dot(up) / len;
      if (fr < -0.35) pull(k, h, f, (-0.35 - fr) * len * 0.5); if (sd > 0.72) pull(k, h, r, -s * (sd - 0.72) * len * 0.5); else if (sd < -0.3) pull(k, h, r, s * (-0.3 - sd) * len * 0.5);
      if (u > 0.35) pull(k, h, up, (0.35 - u) * len * 0.4);
      _b.addVectors(P[h].p, P[a].p).multiplyScalar(0.5).sub(P[k].p).negate(); const b = _b.dot(f); if (b < -0.01) pull(k, a, f, -b * 0.7);
      // (la punta del pie, por delante de la tibia)
      _b.subVectors(P[a + 2].p, P[a].p); const tf = _b.dot(f); if (tf < 0) pull(a + 2, a, f, -tf * 0.4);
    }
    const c = this.center(_a);
    for (const i of [EL, ER, WL, WR]) {
      _b.subVectors(P[i].p, c); const x = _b.dot(f), z = _b.dot(r), y = _b.dot(up), hw = this.flat.hw + P[i].r * 0.7, hd = this.flat.hd + P[i].r * 0.7; if (Math.abs(y) > 0.3 * this.o.scale || Math.abs(x) > hd || Math.abs(z) > hw) continue;
      const dx = hd - Math.abs(x), dz = hw - Math.abs(z); if (dx < dz) this.shift(i, f, Math.sign(x || 1) * dx * 0.4); else this.shift(i, r, Math.sign(z || 1) * dz * 0.4);
    }
  }

  /** Avanza y posa el cuerpo. Dormido no cuesta nada. */
  update(dt: number) {
    if (this.asleep || dt <= 0) return;
    this.acc = Math.min(this.acc + dt, STEP * 4); let n = 0; while (this.acc >= STEP - 1e-6 && !this.asleep) { this.acc -= STEP; this.step(); n++; }
    this.pose(this.asleep ? 1 : Math.max(0, Math.min(1, this.acc / STEP)));
  }
  /** Coloca los nodos en la postura de los puntos (entre los dos últimos pasos, para que no vaya a tirones). */
  private pose(alpha: number) {
    const P = this.pts, keep: THREE.Vector3[] = _keep;
    if (alpha < 1) P.forEach((p, i) => { (keep[i] ??= V()).copy(p.p); p.p.lerpVectors(p.q, p.p, alpha); });
    const dq = Q().copy(this.torsoBasis()).multiply(_q2.copy(this.torso0).invert()), c = this.center(V()), W = this.qw; W.clear();
    const set = (o: THREE.Object3D, world: THREE.Quaternion) => { const par = o.parent; if (!par) return; const pq = W.get(par) ?? par.getWorldQuaternion(Q()); W.set(par, pq); W.set(o, world.clone()); o.quaternion.copy(pq).invert().multiply(world); };
    // (una pieza puede soltarse a media caída —placa arrancada, cabeza cortada— y quedarse sin padre: se salta; el 24/12 esto fallaba en cada fotograma y dejaba la imagen quieta)
    for (const r of this.rigid) { const par = r.o.parent; if (!par) continue; r.o.position.copy(par.worldToLocal(_b.copy(r.off).applyQuaternion(dq).add(c))); set(r.o, _q.copy(dq).multiply(r.q)); }
    if (this.head) { _a.copy(this.head.dir).applyQuaternion(dq); _b.subVectors(P[HT].p, P[NB].p).normalize(); set(this.head.o, _q.setFromUnitVectors(_a, _b).multiply(dq).multiply(this.head.q)); }
    // (brazos y muslos: giro mínimo desde la pose anterior, así nunca dan un vuelco sobre su eje)
    for (const b of this.bones) { this.turn(b); set(b.o, b.q); }
    for (const s of this.shins) set(s.o, Q().copy(this.tri(s.k, s.k + 2, s.k + 4)).multiply(_q2.copy(s.b0).invert()).multiply(s.q));
    if (this.gun?.o.parent) {
      const g = this.gun, q = Q().copy(this.tri(GG, GM, GD)).multiply(_q2.copy(g.b0).invert()).multiply(g.q); g.o.parent!.updateWorldMatrix(true, false);
      g.o.matrixAutoUpdate = false; g.o.matrix.compose(P[GG].p, q, g.s).premultiply(_m.copy(g.o.parent!.matrixWorld).invert()); g.o.matrixWorldNeedsUpdate = true;
    }
    if (alpha < 1) P.forEach((p, i) => p.p.copy(keep[i]));
  }
  /** Devuelve los nodos a la postura de antes (blancos que reaparecen). */
  restore() {
    for (const s of this.saved) { s.o.position.copy(s.p); s.o.quaternion.copy(s.q); }
    if (this.gun) { this.gun.o.matrix.copy(this.gun.m); this.gun.o.matrixAutoUpdate = this.gun.auto; this.gun.o.matrixWorldNeedsUpdate = true; }
  }
  /** Centro del tronco (para apuntar al cadáver). */
  get torso() { return this.center(V()); }
}
const _hq = Q(), _hc = V(), _hd = V();
const _box = new THREE.Box3(), _keep: THREE.Vector3[] = [], _span: Pt = { p: V(), q: V(), r: 0.05, w: 1, bit: "torso", low: 0, ground: 0, touch: false };
const LEGS = [[HL, KL, AL, -1], [HR, KR, AR, 1]] as const;
