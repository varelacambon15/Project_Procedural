// Ragdoll de los humanoides al morir (tarea 1). Con la física activa, las partes visuales del muñeco (torso, cabeza,
// brazos, antebrazos, muslos y espinillas) pasan a cuerpos rígidos unidos por articulaciones: cuello, hombros y
// caderas esféricas con límite cónico; codos y rodillas, bisagras con límites. Heredan el impulso del impacto o de la
// explosión, caen y se funden (el fundido es el de siempre de `Dummy`, retrasado unos segundos).
// Las zonas arrancadas con el desmembramiento pixelado NO pasan a ragdoll (ni lo que cuelga de ellas).
import * as THREE from "three";
import { Physics as PhysicsClass, coneExcess, type Body, type Physics, type V3 } from "./physics";
import { deathVelocity, type BodyBit, type DeathHit } from "./deathstyle";

/** `gun` = el arma que llevaba: suelta, sin articulación (cae de las manos). */
export type SegId = "gun" | "torso" | "head" | "armL" | "foreL" | "armR" | "foreR" | "thighL" | "shinL" | "thighR" | "shinR";
export interface JointPlan { child: SegId; parent: SegId; kind: "sphere" | "hinge"; /** cono (rad) o [min, max] de la bisagra */ cone?: number; limits?: [number, number] }
/** Esqueleto del humanoide: padre, tipo de articulación y límites. */
// (conos: un cadáver es blando y sus extremidades se abren donde las deja la gravedad; con conos de postureo
//  humano la corrección blanda peleaba contra el suelo y las posturas finales salían peor)
export const SKELETON: JointPlan[] = [
  { child: "head", parent: "torso", kind: "sphere", cone: 0.8 },
  { child: "armL", parent: "torso", kind: "sphere", cone: 2.1 },
  { child: "armR", parent: "torso", kind: "sphere", cone: 2.1 },
  { child: "foreL", parent: "armL", kind: "hinge", limits: [-2.4, 0] },
  { child: "foreR", parent: "armR", kind: "hinge", limits: [-2.4, 0] },
  { child: "thighL", parent: "torso", kind: "sphere", cone: 1.5 },
  { child: "thighR", parent: "torso", kind: "sphere", cone: 1.5 },
  { child: "shinL", parent: "thighL", kind: "hinge", limits: [0, 2.3] },
  { child: "shinR", parent: "thighR", kind: "hinge", limits: [0, 2.3] },
];

/**
 * Qué segmentos y articulaciones entran en el ragdoll: los presentes y no arrancados; un segmento arrancado se queda
 * fuera, y también lo que cuelga de él (un antebrazo sin brazo no puede quedar flotando). Sin torso, no hay ragdoll.
 */
export function planRagdoll(present: ReadonlySet<SegId>, severed: ReadonlySet<SegId>): { segs: SegId[]; joints: JointPlan[]; dropped: SegId[] } {
  if (!present.has("torso") || severed.has("torso")) return { segs: [], joints: [], dropped: [...present] };
  const keep = new Set<SegId>(["torso"]);
  // (el esqueleto está en orden de padres a hijos)
  for (const j of SKELETON) if (present.has(j.child) && !severed.has(j.child) && keep.has(j.parent)) keep.add(j.child);
  return { segs: [...keep], joints: SKELETON.filter((j) => keep.has(j.child)), dropped: [...present].filter((s) => !keep.has(s)) };
}

/** Partes visuales de un humanoide (las expone `Dummy.ragdollParts`). */
export interface HumanoidParts {
  body: THREE.Object3D; head: THREE.Object3D[];
  arms: [THREE.Object3D, THREE.Object3D][]; // [hombro, codo] izquierdo y derecho
  legs: ([THREE.Object3D, THREE.Object3D] | [THREE.Object3D])[]; // [cadera, rodilla]… o una sola pieza (muñeco de peana)
  isSevered: (o: THREE.Object3D) => boolean;
  /** Eje local de codos y rodillas (el de la animación), por defecto X. Los humanoides de GLB (encargo 72) doblan
   *  en su eje Z (hacia el frente del modelo) y el signo elegido casa con los límites de `SKELETON`. */
  hingeAxis?: THREE.Vector3;
  /** Arma en la mano: se suelta y cae aparte (si va dentro del antebrazo, su caja mide un metro y atraviesa la pared). */
  gun?: THREE.Object3D | null;
  /** Golpe que lo mató (zona y arma): decide cómo arranca la caída. Sin él, el vuelco de siempre. */
  hit?: DeathHit | null;
}
/** Caja sólida del nivel (suelo, pared o cobertura) cerca del muerto. */
export interface Solid { x0: number; x1: number; z0: number; z1: number; y0: number; top: number }

interface Seg { id: SegId; pivot: THREE.Group; body: Body; nodes: { o: THREE.Object3D; parent: THREE.Object3D; pos: THREE.Vector3; quat: THREE.Quaternion; scale: THREE.Vector3; mat: THREE.Matrix4 | null }[]; axis: THREE.Vector3; /** Extensión del colisionador hacia abajo desde su centro, según su orientación. */ low: (q: THREE.Quaternion) => number;
  /** Semiejes de la caja envolvente al nacer. */ ext: THREE.Vector3; /** Pose dibujada al morir y pose del paso anterior (para interpolar entre pasos). */ born: THREE.Vector3; p0: THREE.Vector3; q0: THREE.Quaternion }

/** Frenado por paso de física mientras está retenido (con 0,8 se para en ~0,3 s: apenas se desplaza del sitio). */
const HOLD_DAMP = 0.8;
/** Al soltarse, el torso sale con al menos esta velocidad horizontal (m/s) en la dirección que llevaba: si no, un muerto
 *  sin empuje se quedaba en pie. */
const RELEASE_MIN = 1.2;
const v = (p: { x: number; y: number; z: number }) => new THREE.Vector3(p.x, p.y, p.z);
const _p = new THREE.Vector3(), _q = new THREE.Quaternion();
const BIT: Record<SegId, BodyBit> = { gun: "torso", torso: "torso", head: "head", armL: "armL", foreL: "armL", armR: "armR", foreR: "armR", thighL: "legL", shinL: "legL", thighR: "legR", shinR: "legR" };
/** Lo más que se aparta un cuerpo al nacer metido en una pared (m), y lo que tarda en verse ese ajuste (s). */
const PUSH_OUT = 0.6, BLEND = 0.14;
const plain = (p: THREE.Vector3): V3 => ({ x: p.x, y: p.y, z: p.z });

/** Cambio de velocidad (m/s) máximo que hereda el ragdoll del impacto o la explosión que lo mató. */
const KICK_MAX = 4;

/** ¿Se ve (él y todos sus padres)? */
const shown = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };
/** Devuelve un nodo a su padre y a su pose (o lo suelta, si no tenía). */
const back = (n: Seg["nodes"][number]) => {
  if (n.parent) n.parent.add(n.o); else n.o.removeFromParent();
  n.o.position.copy(n.pos); n.o.quaternion.copy(n.quat); n.o.scale.copy(n.scale); if (n.mat) { n.o.matrix.copy(n.mat); n.o.matrixWorldNeedsUpdate = true; }
};

/** Un ragdoll vivo: crea los cuerpos, copia su pose a las mallas cada fotograma y lo deshace al acabar. */
export class Ragdoll {
  private segs = new Map<SegId, Seg>();
  private joints: JointPlan[] = [];
  private coneOver = 0;
  private settled = false;
  /** Eje local de codos y rodillas (X en los muñecos; Z en los humanoides de GLB). */
  private hingeAxis = new THREE.Vector3(1, 0, 0);
  age = 0;
  /** Segundos de actividad desde que nació o lo despertó algo, y pasos seguidos sin moverse. */
  private act = 0; private quiet = 0; private wakes = 0;
  private hit: DeathHit | null = null;
  /**
   * `kick` es el cambio de velocidad heredado de la muerte (m/s; se reparte en impulsos según la masa de cada pieza)
   * y `groundAt(x, z, maxY)` da la altura del suelo bajo un punto, para que el ragdoll nazca sin clavarlo.
   */
  constructor(private ph: Physics, private scene: THREE.Scene, parts: HumanoidParts, kick: THREE.Vector3, hitPoint: THREE.Vector3 | null, groundAt?: (x: number, z: number, maxY: number) => number, launch: THREE.Vector3 | null = null, solids?: Solid[]) {
    if (parts.hingeAxis) this.hingeAxis.copy(parts.hingeAxis);
    const objs = new Map<SegId, THREE.Object3D[]>();
    objs.set("torso", [parts.body]);
    if (parts.head.length) objs.set("head", parts.head);
    const [aL, aR] = parts.arms, [lL, lR] = parts.legs;
    // (un mismo objeto no puede estar en dos segmentos: las piernas de una sola pieza solo llevan muslo)
    const pair = (a: THREE.Object3D | undefined, b: THREE.Object3D | undefined, ka: SegId, kb: SegId) => {
      if (a) objs.set(ka, [a]);
      if (a && b && b !== a) objs.set(kb, [b]);
    };
    pair(aL?.[0], aL?.[1], "armL", "foreL");
    pair(aR?.[0], aR?.[1], "armR", "foreR");
    pair(lL?.[0], (lL as THREE.Object3D[] | undefined)?.[1], "thighL", "shinL");
    pair(lR?.[0], (lR as THREE.Object3D[] | undefined)?.[1], "thighR", "shinR");
    for (const os of objs.values()) for (const o of os) this.roots.add(o);
    if (parts.gun) this.roots.add(parts.gun);
    // Arrancado = todas sus mallas propias ocultas (recorrido completo del subárbol sin los segmentos hijos: los
    // humanoides de GLB llevan las mallas de cada nodo anidadas en grupos de primitivas y piezas `pieza_*`)
    const sev = new Set<SegId>();
    for (const [id, os] of objs) {
      const meshes: THREE.Mesh[] = [];
      for (const o of os) { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); else this.ownMeshes(o, os, meshes); }
      if (meshes.length && meshes.every((m) => parts.isSevered(m))) sev.add(id);
    }
    const plan = planRagdoll(new Set(objs.keys()), sev);
    this.joints = plan.joints;
    for (const id of plan.dropped) for (const o of objs.get(id) ?? []) o.visible = false;
    // Orden: hijos antes que el torso (se sacan de su padre antes de mover el cuerpo entero)
    const order = [...plan.segs].sort((a, b) => (a === "torso" ? 1 : 0) - (b === "torso" ? 1 : 0));
    parts.body.updateMatrixWorld(true);
    for (const id of order) this.makeSeg(id, objs.get(id)!);
    // Masas más parejas (con el torso ~40 veces más pesado que un antebrazo, las articulaciones bombeaban energía:
    // las extremidades azotaban como látigos y el cadáver nunca reposaba). Se conserva la masa total del muñeco.
    {
      const segs = [...this.segs.values()];
      const raw = segs.map((s) => s.body.mass());
      const mean = raw.reduce((a, b) => a + b, 0) / (raw.length || 1);
      segs.forEach((s, i) => {
        const target = Math.min(Math.max(raw[i], mean * 0.5), mean * 1.6);
        s.body.collider(0).setDensity(985 * target / raw[i]);
      });
    }
    if (parts.gun && shown(parts.gun)) {
      this.makeSeg("gun", [parts.gun]);
      const b = this.segs.get("gun")!.body; b.collider(0).setDensity(985 * 4 / Math.max(0.01, b.mass())); b.setAngularDamping(1); // (4 kg)
    }
    // Nacer sin clavar el suelo: si la pieza más baja queda por debajo del terreno (plataforma a otra altura, pose
    // girada…), el conjunto entero sube lo justo antes de unirlo (mover solo una pieza rompería las articulaciones)
    if (groundAt) {
      let lift = 0;
      for (const s of this.segs.values()) {
        const t = s.body.translation();
        const qr = s.body.rotation();
        lift = Math.max(lift, groundAt(t.x, t.z, t.y + 0.2) - (t.y - s.low(new THREE.Quaternion(qr.x, qr.y, qr.z, qr.w))));
      }
      if (lift > 0.001) for (const s of this.segs.values()) {
        const t = s.body.translation();
        s.body.setTranslation({ x: t.x, y: t.y + lift, z: t.z }, true);
        s.pivot.position.y += lift;
      }
    }
    this.talla = Math.max(1, parts.body.getWorldScale(_p).y);
    if (solids?.length) this.pushOut(solids);
    for (const s of this.segs.values()) { const p = s.body.translation(); s.born.sub(_p.set(p.x, p.y, p.z)); s.p0.set(p.x, p.y, p.z); } // (lo que se ha movido al colocarlo)
    for (const s of this.segs.values()) s.pivot.updateMatrixWorld(true); // (solo sus piezas: la escena entera costaba ~1 ms por muerto)
    // (si una articulación falla —cuerpo no válido en el motor—, se deshace todo: las piezas vuelven a su sitio y el enemigo no
  // queda a medio desmontar ni desaparece; quien lo creó cae al método de siempre)
  try { for (const j of plan.joints) this.join(j); } catch (e) { this.dispose(); throw e; }
    // (E21) Caída hacia atrás: el muerto vuelca como un cuerpo rígido alrededor del punto de apoyo en el suelo, en
    // la dirección del disparo. Con solo empujar el torso, los pesados se desplomaban de culo y se quedaban
    // sentados tambaleándose hasta que el ragdoll se dormía. La velocidad angular no depende de la masa.
    const v0 = kick.clone(); if (launch) v0.setScalar(0); if (v0.length() > KICK_MAX) v0.setLength(KICK_MAX);
    const t = this.segs.get("torso");
    void hitPoint;
    const lows = (["shinL", "shinR"] as const).filter((id) => this.segs.has(id));
    const feet = lows.length ? lows : (["thighL", "thighR"] as const).filter((id) => this.segs.has(id));
    const flat = v0.clone().setY(0), sp = v0.length();
    this.hit = parts.hit ?? null; parts.body.getWorldQuaternion(this.face0);
    if (t) { this.base = Infinity; for (const s of this.segs.values()) if (s.id !== "gun") this.base = Math.min(this.base, s.body.translation().y - s.ext.y); this.stand = t.body.translation().y - this.base; const p = t.body.translation(), r = this.stand;
      this.hip0 = Math.max(...(["thighL", "thighR"] as const).map((id) => (this.segs.get(id)?.body.translation().y ?? 9) - this.base));
      this.ledge = !!solids?.some((b) => b.top > this.base + 0.3 * r && b.top < this.base + 1.15 * r && b.x0 < p.x + r && b.x1 > p.x - r && b.z0 < p.z + r && b.z1 > p.z - r); }
    if (t && this.hit && !launch) this.kill(this.hit, parts.body);
    else if (t && flat.lengthSq() > 1e-6 && !launch) {
      const dir = flat.normalize();
      // Pivote: bajo los pies (o el torso si no hay piernas), a la altura del punto más bajo del ragdoll
      let base = Infinity;
      for (const s of this.segs.values()) {
        const p = s.body.translation(), q = s.body.rotation();
        base = Math.min(base, p.y - s.low(new THREE.Quaternion(q.x, q.y, q.z, q.w)));
      }
      const pivSegs = feet.map((id) => this.segs.get(id)).filter((s): s is Seg => !!s);
      const src = pivSegs.length ? pivSegs : [t];
      let px = 0, pz = 0;
      for (const s of src) { const p = s.body.translation(); px += p.x; pz += p.z; }
      const pivot = new THREE.Vector3(px / src.length, base, pz / src.length);
      const w = Math.min(2.4, Math.max(1.4, sp * 0.8));
      const omega = new THREE.Vector3(0, 1, 0).cross(dir).multiplyScalar(w);
      for (const s of this.segs.values()) {
        const p = v(s.body.translation()), vel = omega.clone().cross(p.sub(pivot));
        // (el tope de velocidad heredada, KICK_MAX, también vale para el vuelco: sin él una escala 2,4 salía disparada)
        const spd = vel.length(), k = spd > KICK_MAX ? KICK_MAX / spd : 1;
        this.ph.applyImpulse(s.body, plain(vel.multiplyScalar(s.body.mass() * k)));
        s.body.setAngvel(plain(omega), true);
      }
    } else if (t && v0.length() > 1e-3) {
      const c = t.body.translation(), k = v0.length() * t.body.mass();
      this.ph.applyImpulse(t.body, plain(v0.clone().normalize().multiplyScalar(k)), { x: c.x, y: c.y + 0.03, z: c.z });
    }
    // (abarrotado por explosión, lanzamiento o empuje: el vector de salida ya trae su dirección e inclinación)
    // a los pies), con cada extremidad algo a su aire; empujar solo el torso lo frenarían las demás piezas
    if (launch && t) {
      const sp = launch.length(), w = new THREE.Vector3(0, 1, 0).cross(launch).setLength(Math.min(4.5, 1.8 + sp * 0.35)), c = v(t.body.translation());
      for (const [id, s] of this.segs) {
        if (id === "gun") { const g = launch.clone().multiplyScalar(0.8).add(new THREE.Vector3(Math.random() - 0.5, 0.6, Math.random() - 0.5)); s.body.setLinvel(plain(g), true); s.body.setAngvel({ x: 3, y: 4, z: 2 }, true); continue; }
        const k = id === "torso" ? 0 : 0.22 * sp, j = () => (Math.random() - 0.5) * k;
        const vel = w.clone().cross(v(s.body.translation()).sub(c)).add(launch).add(new THREE.Vector3(j(), j(), j()));
        this.ph.applyImpulse(s.body, plain(vel.multiplyScalar(s.body.mass()))); s.body.setAngvel(plain(w), true);
      }
    }
    // Red de seguridad: ninguna pieza debe nacer girando como una peonza
    for (const s of this.segs.values()) {
      const av = s.body.angvel(), w = Math.hypot(av.x, av.y, av.z);
      if (w > 5) s.body.setAngvel({ x: av.x * 5 / w, y: av.y * 5 / w, z: av.z * 5 / w }, false);
    }
  }

  /** Arranque de la caída según la zona y el arma (deathstyle.ts): cada pieza con su velocidad. */
  private kill(h: DeathHit, body: THREE.Object3D) {
    const t = v(this.segs.get("torso")!.body.translation()), sc = Math.max(0.3, body.getWorldScale(_p).y);
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(body.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
    const feet = (["shinL", "shinR"] as const).map((id) => this.segs.get(id)).filter((s): s is Seg => !!s), piv = t.clone();
    if (feet.length) { piv.set(0, 0, 0); for (const f of feet) piv.add(v(f.body.translation())); piv.multiplyScalar(1 / feet.length); }
    piv.y = Infinity; for (const s of this.segs.values()) if (s.id !== "gun") piv.y = Math.min(piv.y, s.body.translation().y - s.ext.y);
    const S = h.style, fall = new THREE.Vector3(h.dir.z, 0, -h.dir.x).multiplyScalar(S.topple), lat = new THREE.Vector3(face.z, 0, -face.x); // (arriba × rumbo; lat: adelanta la rodilla con giro negativo)
    for (const [id, s] of this.segs) {
      const p = v(s.body.translation()), leg = BIT[id] === "legL" || BIT[id] === "legR";
      const vel = v(deathVelocity(h, p.clone().sub(piv).multiplyScalar(1 / sc), p.clone().sub(t).multiplyScalar(1 / sc), id === "gun" ? "torso" : BIT[id], face, leg ? 0.55 : 0));
      if (vel.length() > KICK_MAX + 1) vel.setLength(KICK_MAX + 1);
      const w = fall.clone(); w.y += Math.max(-3, Math.min(3, S.twist * h.side * Math.sign(face.x * h.dir.x + face.z * h.dir.z || 1)));
      if (leg) w.addScaledVector(lat, (id.startsWith("thigh") ? -3.4 : 2.6) * S.buckle);
      if (id === "gun") w.set((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
      s.body.setLinvel(plain(vel), true); s.body.setAngvel(plain(w), true);
    }
  }
  /**
   * Saca el cuerpo de las paredes y coberturas en las que nace metido (brazos y equipo asoman del radio con el que camina
   * el enemigo): todo él, hacia el lado en el que está el torso. Sin esto el motor podía empujar un brazo por la cara de
   * atrás de una pared fina y arrastrar el resto detrás.
   */
  /** Escala del cuerpo (≥ 1): un jefe de 2,4 veces el tamaño, pegado a un muro, entra en él más de lo que se apartaba uno normal, y el motor lo escupía al techo. */
  private talla = 1;
  private pushOut(solids: Solid[]) {
    const t = this.segs.get("torso"); if (!t) return;
    const c = t.body.translation(), all = [...this.segs.values()], sh = { x: 0, z: 0 }, tope = PUSH_OUT * this.talla;
    let feet = Infinity; for (const s of all) if (s.id !== "gun") feet = Math.min(feet, s.body.translation().y - s.ext.y);
    for (const b of solids) {
      if (b.top < feet + 0.25) continue; // (suelo o escalón bajo: se cae encima)
      const dx = Math.max(b.x0 - c.x, c.x - b.x1), dz = Math.max(b.z0 - c.z, c.z - b.z1), ax = dx > dz ? "x" as const : "z" as const, o = ax === "x" ? "z" as const : "x" as const;
      const lo = ax === "x" ? b.x0 : b.z0, hi = ax === "x" ? b.x1 : b.z1, ol = ax === "x" ? b.z0 : b.x0, oh = ax === "x" ? b.z1 : b.x1, before = c[ax] < (lo + hi) / 2;
      for (const s of all) {
        const p = s.body.translation(); if (p.y - s.ext.y > b.top - 0.02 || p.y + s.ext.y < b.y0 || p[o] - s.ext[o] > oh || p[o] + s.ext[o] < ol) continue;
        const need = before ? lo - 0.01 - (p[ax] + s.ext[ax]) : hi + 0.01 - (p[ax] - s.ext[ax]);
        if (before ? need >= 0 : need <= 0) continue;
        // (el arma, suelta, se aparta ella sola: no arrastra al muerto)
        if (s.id === "gun") { if (Math.abs(need) < 1.6) { s.body.setTranslation({ x: p.x + (ax === "x" ? need : 0), y: p.y, z: p.z + (ax === "z" ? need : 0) }, true); s.pivot.position[ax] += need; } }
        else if (Math.abs(need) > Math.abs(sh[ax])) sh[ax] = Math.max(-tope, Math.min(tope, need));
      }
    }
    if (sh.x || sh.z) for (const s of all) if (s.id !== "gun") { const p = s.body.translation(); s.body.setTranslation({ x: p.x + sh.x, y: p.y, z: p.z + sh.z }, true); s.pivot.position.x += sh.x; s.pivot.position.z += sh.z; }
  }

  private makeSeg(id: SegId, os: THREE.Object3D[]) {
    // Caja de sus mallas propias (sin los segmentos hijos) alineada con el HUESO: con la caja alineada al mundo, un brazo
    // doblado o un enemigo girado 45° llevaban un colisionador mucho mayor que la pieza (quedaban flotando y a trompicones)
    // (normalizado: con una escala distinta en cada eje —los jefes—, three devuelve un giro de longitud ≠ 1; su «inverso» ya no lo
    //  deshace y el error, multiplicado por la distancia al origen —las salas están a 650 m—, mandaba el antebrazo 9 m bajo tierra)
    const cq = os[0].getWorldQuaternion(new THREE.Quaternion()).normalize(), inv = new THREE.Matrix4().makeRotationFromQuaternion(cq.clone().invert()), M = new THREE.Matrix4();
    const box = new THREE.Box3();
    const grow = (m: THREE.Mesh) => {
      const P = m.geometry?.attributes.position; if (!P) return; m.updateWorldMatrix(true, false); M.multiplyMatrices(inv, m.matrixWorld);
      for (let i = 0, k = P.count > 900 ? 2 : 1; i < P.count; i += k) box.expandByPoint(_p.fromBufferAttribute(P as THREE.BufferAttribute, i).applyMatrix4(M));
    };
    for (const o of os) o.traverse((m) => { if ((m as THREE.Mesh).isMesh && m.visible && this.ownerOf(m, os)) grow(m as THREE.Mesh); });
    if (box.isEmpty()) for (const o of os) o.traverse((m) => { if ((m as THREE.Mesh).isMesh) grow(m as THREE.Mesh); });
    if (box.isEmpty()) { const w = os[0].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv); box.setFromCenterAndSize(w, new THREE.Vector3(0.1, 0.1, 0.1)); }
    const c = box.getCenter(new THREE.Vector3()).applyQuaternion(cq), size = box.getSize(new THREE.Vector3());
    const pivot = new THREE.Group(); pivot.position.copy(c); this.scene.add(pivot);
    // (el arma empuñada lleva su matriz puesta a mano: se guarda también)
    const nodes = os.map((o) => ({ o, parent: o.parent!, pos: o.position.clone(), quat: o.quaternion.clone(), scale: o.scale.clone(), mat: o.matrixAutoUpdate ? null : o.matrix.clone() }));
    for (const o of os) pivot.attach(o);
    // (densidad del cuerpo humano, ~985 kg/m³: con 1 kg/m³ cada pieza pesaba gramos y cualquier impulso la lanzaba lejos)
    // (todas las piezas, caja de su AABB exacto: con cápsulas, las botas y los guantes sobresalían del colisionador
    //  y sus esquinas se clavaban en el suelo aunque el colisionador no lo hiciera)
    const half = { x: Math.max(0.02, size.x / 2), y: Math.max(0.02, size.y / 2), z: Math.max(0.02, size.z / 2) };
    const body = this.ph.box(plain(c), half, 985, undefined, { x: cq.x, y: cq.y, z: cq.z, w: cq.w });
    // (las piezas se solapan al empezar: si chocaran entre sí, el muñeco estallaba)
    this.ph.setGroups(body, PhysicsClass.RAGDOLL_GROUPS);
    // (amortiguación angular alta: las extremidades ligeras azotaban como látigos al caer y el cadáver no reposaba;
    //  la cabeza, más todavía: es la que más se zarandea en las caídas)
    body.setAngularDamping(id === "head" ? 3.5 : 2.2);
    // Extensión hacia abajo del colisionador según su orientación (para no nacer clavado en el suelo ni medir mal)
    const low = (q0: THREE.Quaternion) => {
      const q = q0.clone().multiply(cq), ax = v({ x: 1, y: 0, z: 0 }).applyQuaternion(q), ay = v({ x: 0, y: 1, z: 0 }).applyQuaternion(q), az = v({ x: 0, y: 0, z: 1 }).applyQuaternion(q);
      return half.x * Math.abs(ax.y) + half.y * Math.abs(ay.y) + half.z * Math.abs(az.y);
    };
    const ex = v({ x: half.x, y: 0, z: 0 }).applyQuaternion(cq), ey = v({ x: 0, y: half.y, z: 0 }).applyQuaternion(cq), ez = v({ x: 0, y: 0, z: half.z }).applyQuaternion(cq);
    const ext = new THREE.Vector3(Math.abs(ex.x) + Math.abs(ey.x) + Math.abs(ez.x), Math.abs(ex.y) + Math.abs(ey.y) + Math.abs(ez.y), Math.abs(ex.z) + Math.abs(ey.z) + Math.abs(ez.z));
    this.segs.set(id, { id, pivot, body, nodes, axis: new THREE.Vector3(0, 1, 0), low, ext, born: c.clone(), p0: c.clone(), q0: new THREE.Quaternion() });
  }
  /** ¿Pertenece la malla a este segmento y no a uno hijo (los grupos de codo y rodilla cuelgan del de hombro y cadera)? */
  private ownerOf(m: THREE.Object3D, os: THREE.Object3D[]) {
    for (let p: THREE.Object3D | null = m; p; p = p.parent) { if (os.includes(p)) return true; if (p !== m && this.isSegRoot(p)) return false; }
    return false;
  }
  /** Mallas propias de un segmento: las de su subárbol, sin las de los segmentos hijos que cuelgan de él. */
  private ownMeshes(o: THREE.Object3D, os: THREE.Object3D[], out: THREE.Mesh[]) {
    for (const c of o.children) {
      if (this.isSegRoot(c) && !os.includes(c)) continue;
      if ((c as THREE.Mesh).isMesh) out.push(c as THREE.Mesh); else this.ownMeshes(c, os, out);
    }
  }
  private roots = new Set<THREE.Object3D>();
  private isSegRoot(o: THREE.Object3D) { return this.roots.has(o); }

  private join(j: JointPlan) {
    const a = this.segs.get(j.parent), b = this.segs.get(j.child);
    if (!a || !b) throw new Error(`ragdoll: falta el segmento ${!a ? j.parent : j.child} de la articulación ${j.parent}>${j.child}`);
    // Ancla: el origen del grupo hijo (hombro, codo, cadera, rodilla) en el mundo; la cabeza, en su centro de masas
    // (si la masa cuelga por encima del pivote es un péndulo invertido que se voltea y el cuello acaba doblado 180°)
    const anchorW = b.nodes[0].o.getWorldPosition(new THREE.Vector3());
    if (j.child === "head") anchorW.copy(b.pivot.position);
    const local = (s: Seg) => plain(anchorW.clone().sub(s.pivot.position).applyQuaternion(s.pivot.quaternion.clone().invert()));
    if (j.kind === "sphere") this.ph.spherical(a.body, b.body, local(a), local(b));
    else {
      // Eje de la bisagra: el eje de codo/rodilla del grupo hijo al nacer (X en los muñecos, Z en los humanoides de
      // GLB). Con el eje fijo del mundo, los muñecos girados doblaban codos y rodillas hacia el lado equivocado
      const qb = b.nodes[0].o.getWorldQuaternion(new THREE.Quaternion()), qa = a.nodes[0].o.getWorldQuaternion(new THREE.Quaternion());
      const flexes = -j.limits![0] > j.limits![1] ? -1 : 1, max = Math.max(-j.limits![0], j.limits![1]);
      const axisW = this.hingeAxis.clone().applyQuaternion(qb).multiplyScalar(flexes);
      // (el motor cuenta el ángulo desde la pose en la que nace: a un codo que ya empuña a 90° le quedaba doblar otros
      //  137° y atravesarse el brazo. Se mide lo que ya está doblado —y sobre qué eje— y se descuenta del límite)
      const da = new THREE.Vector3(0, -1, 0).applyQuaternion(qa), db = new THREE.Vector3(0, -1, 0).applyQuaternion(qb), cr = da.clone().cross(db), sin = cr.length();
      if (sin > 0.3 && cr.dot(axisW) > 0) axisW.copy(cr).normalize();
      const cur = Math.max(-0.1, Math.min(max, Math.atan2(cr.dot(axisW), da.dot(db))));
      this.ph.hinge(a.body, b.body, local(a), local(b), plain(axisW), Math.min(0, -cur), max - cur);
    }
  }

  /** Antes de cada paso: límite cónico de las esféricas (Rapier 0.21 no lo trae), con un impulso angular suave. */
  limitCones() {
    // (pasados 2 s se acepta la pose final: si no, una pose que no puede satisfacer el cono la mantendría en
    //  movimiento para siempre y el cadáver nunca reposaría; las bisagras siguen limitadas por el motor)
    if (this.settled) return;
    const T = this.segs.get("torso");
    // (recién muerto el cuerpo aún está tenso: las extremidades siguen al torso y se van soltando)
    const st = this.hit?.style.stiff ?? 0;
    if (T && this.age < st) {
      const k = 0.4 * (1 - this.age / st), w = T.body.angvel();
      for (const s of this.segs.values()) if (s !== T && s.id !== "gun") { const a = s.body.angvel(); s.body.setAngvel({ x: a.x + (w.x - a.x) * k, y: a.y + (w.y - a.y) * k, z: a.z + (w.z - a.z) * k }, false); }
    }
    if (this.age > 2) return;
    this.coneOver = 0;
    for (const j of this.joints) {
      if (j.kind !== "sphere" || j.cone === undefined) continue;
      const sa = this.segs.get(j.parent), sb = this.segs.get(j.child); if (!sa || !sb) continue;
      const a = sa.body, b = sb.body;
      const qa = a.rotation(), qb = b.rotation();
      const pa = v({ x: 0, y: 1, z: 0 }).applyQuaternion(new THREE.Quaternion(qa.x, qa.y, qa.z, qa.w));
      const pb = v({ x: 0, y: 1, z: 0 }).applyQuaternion(new THREE.Quaternion(qb.x, qb.y, qb.z, qb.w));
      const c = coneExcess(plain(pa), plain(pb), j.cone);
      this.coneOver = Math.max(this.coneOver, c.excess);
      // (corrección como velocidad angular con tope, sin despertar los cuerpos: con un impulso fijo, las piezas
      //  ligeras giraban de golpe, el muñeco temblaba en el suelo y nunca se dormía)
      if (c.excess > 0) {
        const w = Math.min(1.2, c.excess * 4);
        const fix = (b: Body, sign: number) => {
          const av = b.angvel();
          const d = av.x * c.axis.x + av.y * c.axis.y + av.z * c.axis.z;
          const nd = sign * w - d;
          b.setAngvel({ x: av.x + c.axis.x * nd, y: av.y + c.axis.y * nd, z: av.z + c.axis.z * nd }, false);
        };
        fix(b, 1); fix(a, -1);
      }
    }
  }
  /** Red de seguridad: ninguna pieza acelera hasta el estallido (nacer dentro de una cobertura la expulsaba a 40 m/s). */
  guard() {
    if (this.settled) return;
    // (al nacer, mucho más exigente: si el solver expulsa una pieza de una cobertura, que sea despacio)
    const lim = this.age < 0.5 ? 6 : 18;
    for (const s of this.segs.values()) {
      const l = s.body.linvel(), sp = Math.hypot(l.x, l.y, l.z);
      if (sp > lim) s.body.setLinvel({ x: l.x * lim / sp, y: l.y * lim / sp, z: l.z * lim / sp }, false);
      const a = s.body.angvel(), w = Math.hypot(a.x, a.y, a.z);
      if (w > 25) s.body.setAngvel({ x: a.x * 25 / w, y: a.y * 25 / w, z: a.z * 25 / w }, false);
    }
  }
  /** Altura de la cadera al morir y del suelo bajo los pies. */
  private stand = 0; private base = 0; private folds = 0; private stuck = 0; private hip0 = 9;
  /** ¿Hay al lado algo bajo sobre lo que pueda quedar echado? */
  private ledge = false;
  /** ¿Se ha quedado de pie, apoyado en algo? (un muerto no se tiene en pie: ver `fold`) */
  private upright() {
    const T = this.segs.get("torso"); if (!T || this.folds > 150 || this.age > 2.9 || !(this.segs.has("thighL") || this.segs.has("thighR"))) return false;
    const q = T.body.rotation(), up = 1 - 2 * (q.x * q.x + q.z * q.z), h = T.body.translation().y - this.base; if (up > 0.5 && h > this.stand * 0.68) return true;
    // (doblado, pero aún sobre las piernas y contra una pared; echado sobre una cobertura baja sí puede quedarse)
    let hip = 0; for (const id of ["thighL", "thighR"] as const) hip = Math.max(hip, (this.segs.get(id)?.body.translation().y ?? 0) - this.base);
    return !this.ledge && h > this.stand * 0.28 && hip > this.hip0 * 0.68;
  }
  /**
   * Le fallan las piernas: los pies se le van hacia el lado libre y el tronco baja resbalando por lo que lo sujetaba. (El
   * tobillo no dobla —pie y espinilla son una pieza—: adelantar solo la rodilla lo dejaba trabado sobre la puntera.)
   */
  private fold() {
    const T = this.segs.get("torso")!, q = T.body.rotation(), f = _p.set(0, 0, 1).applyQuaternion(this.face0), bent = 1 - 2 * (q.x * q.x + q.z * q.z) < 0.3, k = this.folds++ > 50 ? 1.6 : 1;
    if (!bent) f.applyQuaternion(_q.set(q.x, q.y, q.z, q.w)); f.setY(0).normalize(); const lat = { x: f.z, z: -f.x };
    for (const s of this.segs.values()) {
      const thigh = s.id.startsWith("thigh"), shin = s.id.startsWith("shin"); if (s.id === "gun") continue;
      if (shin && this.folds === 1) this.ph.slippery(s.body);
      if (thigh) s.body.setAngvel({ x: lat.x * -2.6 * k, y: 0, z: lat.z * -2.6 * k }, true);
      const l = s.body.linvel(), to = shin ? 1.3 * k : thigh ? 0.6 * k : 0, now = l.x * f.x + l.z * f.z, add = to ? Math.max(0, to - now) : 0;
      s.body.setLinvel({ x: l.x + f.x * add, y: shin ? l.y : Math.min(l.y, -0.8 * k), z: l.z + f.z * add }, true);
    }
  }
  private sits = 0;
  /**
   * Sentado en el suelo con el tronco derecho y sin nada detrás: nadie se queda así, se termina de vencer hacia donde ya se
   * inclina (o a favor del disparo). Con una pared a la espalda no se mueve y sigue recostado en ella.
   */
  private sitting() {
    const T = this.segs.get("torso"); if (!T || this.sits > 45 || this.age > 2.9 || !(this.segs.has("shinL") || this.segs.has("shinR"))) return false;
    const q = T.body.rotation(), up = _p.set(0, 1, 0).applyQuaternion(_q.set(q.x, q.y, q.z, q.w)); if (up.y < 0.5) return false;
    const a = T.body.angvel(); if (Math.hypot(a.x, a.y, a.z) > 1.4) return true;
    this.sits++; const h = this.hit?.dir, l = Math.hypot(up.x, up.z), dx = l > 0.2 || !h ? up.x / (l || 1) : h.x, dz = l > 0.2 || !h ? up.z / (l || 1) : h.z;
    for (const id of ["torso", "head", "armL", "armR"] as const) this.segs.get(id)?.body.setAngvel({ x: dz * 1.8, y: 0, z: -dx * 1.8 }, true);
    return true;
  }
  private face0 = new THREE.Quaternion();
  /**
   * Cuando el conjunto se ha aquietado lo duerme. El cadáver pierde energía poco a poco desde el segundo y pico —como un
   * cuerpo de verdad, que no rebota—, así llega al reposo solo; antes se congelaba de golpe a los 2 s con piezas aún a
   * 0,8 m/s, y hasta entonces temblaba.
   */
  settle() {
    if (this.releaseT > 0) return; // (recién soltado de la estasis: que caiga antes de dormirlo)
    if (this.settled) {
      // (si algo despierta UNA pieza —un contacto nuevo, una explosión—, se despiertan todas: medio dormido, el motor les
      //  seguía aplicando la gravedad sin sus contactos y el cadáver caía a través del suelo)
      let woke = false, fast = 0; for (const s of this.segs.values()) if (!s.body.isSleeping()) { woke = true; const l = s.body.linvel(); fast = Math.max(fast, Math.hypot(l.x, l.y, l.z)); }
      if (!woke) return;
      // (apoyado en un canto, el mismo contacto lo despierta una y otra vez: a la cuarta se queda como estaba)
      if (fast <= 1.5 && ++this.wakes > 3) { for (const s of this.segs.values()) { s.body.setTranslation(plain(s.p0), false); s.body.setRotation(s.q0, false); s.body.setLinvel({ x: 0, y: 0, z: 0 }, false); s.body.setAngvel({ x: 0, y: 0, z: 0 }, false); s.body.sleep(); } return; }
      this.settled = false; this.quiet = 0; if (fast > 1.5) { this.act = 0.4; this.wakes = 0; }
      for (const s of this.segs.values()) { if (fast <= 0.6) { s.body.setLinvel({ x: 0, y: 0, z: 0 }, true); s.body.setAngvel({ x: 0, y: 0, z: 0 }, true); } s.body.wakeUp(); }
    }
    if (this.act < 0.5) return;
    const T = this.segs.get("torso"), falling = !!T && Math.abs(T.body.linvel().y) > 1.2; // (cayendo por un borde: que caiga)
    // (mientras el tronco sigue alto —venciéndose contra una pared— no se frena: si no, caía como dentro de miel)
    const high = !!T && this.act < 2.6 && T.body.translation().y - this.base > this.stand * 0.5, k = falling || high ? 0 : Math.min(0.3, Math.max(0, (this.act - 0.9) * 0.22)) + (this.act > 2.8 && !falling ? 0.25 : 0), hard = this.act > 2.2;
    let still = true;
    for (const s of this.segs.values()) {
      const l = s.body.linvel(), a = s.body.angvel(), sl = Math.hypot(l.x, l.y, l.z), sa = Math.hypot(a.x, a.y, a.z);
      if (sl > (hard ? 0.4 : 0.1) || sa > (hard ? 1 : 0.45)) still = false;
      // (frena más lo que casi no se mueve: el temblor muere sin que una caída larga parezca bajo el agua)
      if (k > 0) { const q = 1 - k / (1 + sl * 2), w = 1 - k / (1 + sa * 0.4); s.body.setLinvel({ x: l.x * q, y: l.y < 0 ? l.y : l.y * q, z: l.z * q }, false); s.body.setAngvel({ x: a.x * w, y: a.y * w, z: a.z * w }, false); }
    }
    // (sostenido de pie por una pared a la que se ha arrimado: se escurre por ella hasta sentarse)
    if (this.upright()) {
      still = false; const l = T!.body.linvel(), a = T!.body.angvel(); if (Math.hypot(l.x, l.y, l.z) < 0.5 && Math.hypot(a.x, a.y, a.z) < 0.6) this.stuck++;
      if (this.stuck > 4 && l.y > -1) this.fold(); // (parado de pie, no a medio volcar)
    }
    else if (this.sitting()) still = false;
    this.quiet = still ? this.quiet + 1 : 0;
    if (this.quiet < 5) return;
    for (const s of this.segs.values()) { const t = s.body.translation(), q = s.body.rotation(); s.p0.set(t.x, t.y, t.z); s.q0.set(q.x, q.y, q.z, q.w); s.body.setLinvel({ x: 0, y: 0, z: 0 }, false); s.body.setAngvel({ x: 0, y: 0, z: 0 }, false); s.body.sleep(); }
    this.settled = true; this.drawn = false;
  }
  /** Retenido por una cúpula de estasis (granada de tiempo): sin gravedad y frenado hasta quedarse quieto. */
  held = false; private frozenV = new Map<SegId, number[]>(); private releaseT = 0;
  /**
   * Estasis (04/12, como la granada de tiempo de Garry's Mod): quien muere dentro de la cúpula se queda suspendido en el
   * aire en la postura en la que estaba; al soltarse, la gravedad vuelve y cae. Se llama antes de cada paso de la física.
   */
  hold(on: boolean) {
    if (on) {
      for (const s of this.segs.values()) {
        // (al congelarse se guarda el impulso que llevaba: al reanudarse el tiempo lo recupera y sigue su caída —si no,
        //  frenado del todo quedaba de pie, en equilibrio sobre las piernas—)
        if (!this.held) { s.body.setGravityScale(0, true); const l = s.body.linvel(), a = s.body.angvel(); this.frozenV.set(s.id, [l.x, l.y, l.z, a.x, a.y, a.z]); }
        const l = s.body.linvel(), a = s.body.angvel(), k = HOLD_DAMP;
        s.body.setLinvel({ x: l.x * k, y: l.y * k, z: l.z * k }, false); s.body.setAngvel({ x: a.x * k, y: a.y * k, z: a.z * k }, false);
      }
    } else if (this.held) {
      // (lo que le falte al torso para salir a RELEASE_MIN, en su dirección o, si no llevaba ninguna, al azar)
      const t = this.frozenV.get("torso") ?? [0, 0, 0], hv = Math.hypot(t[0], t[2]), ang = hv > 0.05 ? Math.atan2(t[2], t[0]) : Math.random() * Math.PI * 2;
      const extra = Math.max(0, RELEASE_MIN - hv), push = { x: Math.cos(ang) * extra, z: Math.sin(ang) * extra };
      for (const s of this.segs.values()) {
        s.body.setGravityScale(1, true);
        const f = this.frozenV.get(s.id) ?? [0, 0, 0, 0, 0, 0];
        s.body.setLinvel({ x: f[0] + push.x, y: f[1], z: f[2] + push.z }, true); s.body.setAngvel({ x: f[3], y: f[4], z: f[5] }, true);
        s.body.wakeUp();
      }
      this.frozenV.clear(); this.releaseT = 0.8;
      this.settled = false; this.act = 0;
    }
    this.held = on;
  }
  /** Posición del torso (o null si ya no hay cuerpos). */
  torso(): V3 | null { const s = this.segs.get("torso"); return s ? s.body.translation() : null; }
  /** Antes de cada paso: apunta la pose, para dibujar entre dos pasos (a más de 60 imágenes por segundo iba a tirones). */
  capture() {
    if (this.settled) return;
    for (const s of this.segs.values()) { const t = s.body.translation(), q = s.body.rotation(); s.p0.set(t.x, t.y, t.z); s.q0.set(q.x, q.y, q.z, q.w); }
  }
  /** Ya se ha dibujado la pose de reposo (dormido: no hay nada que copiar). */
  private drawn = false;
  /** Copia la pose de los cuerpos a las mallas; `alpha` = fracción del paso siguiente ya transcurrida. */
  sync(dt: number, alpha = 1) {
    this.age += dt; this.act += dt; this.releaseT = Math.max(0, this.releaseT - dt);
    if (this.settled && this.drawn) return;
    const b = this.age < BLEND ? this.age / BLEND : 1;
    for (const s of this.segs.values()) {
      const t = s.body.translation(), q = s.body.rotation();
      s.pivot.position.set(t.x, t.y, t.z); s.pivot.quaternion.set(q.x, q.y, q.z, q.w);
      if (alpha < 1 && !this.settled) { s.pivot.position.lerpVectors(s.p0, _p.set(t.x, t.y, t.z), alpha); s.pivot.quaternion.slerpQuaternions(s.q0, _q.set(q.x, q.y, q.z, q.w), alpha); }
      // (el apartarse de la pared o subir al suelo se reparte en los primeros fotogramas: sin salto)
      if (b < 1) s.pivot.position.addScaledVector(s.born, (1 - b) * (1 - b));
    }
    this.drawn = this.settled;
  }
  /** Segmentos que siguen en el ragdoll. */
  ids(): SegId[] { return [...this.segs.keys()]; }
  /** Pivotes visibles (raíces de las mallas del ragdoll en la escena), para cortar por plano. */
  pivots(): THREE.Object3D[] { return [...this.segs.values()].map((s) => s.pivot); }
  /** Segmento dueño de una malla o nodo (subiendo hasta su pivote), o null si no es de este ragdoll. */
  segAt(o: THREE.Object3D | null): SegId | null {
    if (!o) return null;
    // (una pieza ocultada o desprendida ya no pertenece a ningún segmento vivo, aunque cuelgue de su pivote)
    for (let p: THREE.Object3D | null = o; p; p = p.parent) { if (!p.visible) return null; for (const s of this.segs.values()) if (s.pivot === p) return s.id; }
    return null;
  }
  /** Rama más alta de un segmento sin contar el torso (brazo→antebrazo, pierna→espinilla): al arrancar se lleva sus hijos. */
  limbRoot(id: SegId): SegId {
    let cur = id;
    for (let i = 0; i < SKELETON.length; i++) { // (acotado: el esqueleto es un árbol)
      const p = SKELETON.find((j) => j.child === cur)?.parent;
      if (!p || p === "torso" || !this.segs.has(p)) return cur;
      cur = p;
    }
    return cur;
  }
  /** Segmento y todos sus descendientes vivos (p. ej. brazo → antebrazo), para arrancar la extremidad entera. */
  treeOf(id: SegId): SegId[] {
    if (!this.segs.has(id)) return [];
    const out = new Set<SegId>([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const j of this.joints) if (out.has(j.parent) && !out.has(j.child) && this.segs.has(j.child)) { out.add(j.child); grew = true; }
    }
    return [...out];
  }
  /** Punto de unión del segmento (su nodo raíz) en el mundo, para colgar ahí el muñón. */
  anchorPos(id: SegId): THREE.Vector3 {
    const s = this.segs.get(id);
    if (!s) return new THREE.Vector3();
    s.pivot.updateMatrixWorld(true);
    return s.nodes[0]?.o.getWorldPosition(new THREE.Vector3()) ?? s.pivot.position.clone();
  }
  /** Pivote del segmento padre (donde se une la pieza y cuelga el muñón), o null si no queda ninguno. */
  holderPivot(id: SegId): THREE.Object3D | null {
    let p: SegId | undefined = SKELETON.find((j) => j.child === id)?.parent;
    while (p && !this.segs.has(p)) p = SKELETON.find((j) => j.child === p)?.parent;
    return p ? this.segs.get(p)!.pivot : null;
  }
  /** ¿Le queda alguna malla propia visible a este segmento? (tras cortar por plano, para retirar cuerpos fantasma). */
  hasVisibleOwn(id: SegId): boolean {
    const s = this.segs.get(id); if (!s) return false;
    let seen = false;
    for (const n of s.nodes) n.o.traverse((o) => {
      if (seen) return;
      const m = o as THREE.Mesh; if (!m.isMesh || !m.visible || m.userData?.sliceCap) return;
      for (let p: THREE.Object3D | null = o; p && p !== s.pivot; p = p.parent) if (!p.visible) return;
      seen = true;
    });
    return seen;
  }
  /**
   * Rehace en un grupo suelto las mallas visibles del segmento (y de sus descendientes si se pide) en su pose actual,
   * con materiales propios: es la pieza que sale volando al desmembrar un cadáver en ragdoll.
   */
  chunkOf(ids: SegId[]): THREE.Group {
    const chunk = new THREE.Group();
    for (const id of ids) {
      const s = this.segs.get(id); if (!s) continue;
      s.pivot.updateMatrixWorld(true);
      for (const n of s.nodes) n.o.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh || !m.visible || m.userData?.sliceCap) return;
        for (let p: THREE.Object3D | null = o; p && p !== s.pivot; p = p.parent) if (!p.visible) return;
        const mat = ([] as THREE.Material[]).concat(m.material).map((x) => { const cl = x.clone(); cl.clippingPlanes = null; return cl; });
        const c = new THREE.Mesh(m.geometry, mat.length === 1 ? mat[0] : mat);
        c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; c.renderOrder = m.renderOrder;
        m.matrixWorld.decompose(c.position, c.quaternion, c.scale);
        chunk.add(c);
      });
    }
    chunk.updateMatrixWorld(true);
    return chunk;
  }
  /**
   * Desprende del ragdoll el segmento (y por defecto los que cuelgan de él): quita sus cuerpos y articulaciones,
   * retira los pivotes y devuelve los nodos originales a su jerarquía y pose de antes del ragdoll (ocultos para
   * reaparecer bien; el llamador decide la visibilidad). Así `dispose()` ya no los resucita ni quedan cuerpos
   * fantasma empujando.
   */
  detach(id: SegId, withChildren = true): THREE.Object3D[] {
    const ids = withChildren ? this.treeOf(id) : (this.segs.has(id) ? [id] : []);
    if (!ids.length) return [];
    const roots: THREE.Object3D[] = [];
    for (const sid of ids) {
      const s = this.segs.get(sid)!;
      this.ph.remove(s.body);
      this.scene.remove(s.pivot);
      for (const n of s.nodes) {
        back(n);
        n.o.visible = false; roots.push(n.o);
      }
      this.segs.delete(sid);
      this.frozenV.delete(sid);
    }
    this.joints = this.joints.filter((j) => !ids.includes(j.parent) && !ids.includes(j.child));
    return roots;
  }
  /** Deshace el ragdoll: quita los cuerpos y devuelve cada malla a su padre con su transformación original. */
  dispose() {
    for (const s of this.segs.values()) {
      for (const n of [...s.nodes].reverse()) { back(n); n.o.visible = true; }
      this.scene.remove(s.pivot); this.ph.remove(s.body);
    }
    this.segs.clear();
  }
  get bodies() { return [...this.segs.values()].map((s) => s.body); }
  /** Altura del punto más bajo de cada pieza, según su colisionador (para pruebas: nadie bajo el suelo). */
  bottoms(): { id: SegId; y: number }[] {
    return [...this.segs.values()].map((s) => {
      const t = s.body.translation(), q = s.body.rotation();
      return { id: s.id, y: t.y - s.low(new THREE.Quaternion(q.x, q.y, q.z, q.w)) };
    });
  }
}
