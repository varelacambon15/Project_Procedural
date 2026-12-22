// Ragdoll de los humanoides al morir (tarea 1). Con la física activa, las partes visuales del muñeco (torso, cabeza,
// brazos, antebrazos, muslos y espinillas) pasan a cuerpos rígidos unidos por articulaciones: cuello, hombros y
// caderas esféricas con límite cónico; codos y rodillas, bisagras con límites. Heredan el impulso del impacto o de la
// explosión, caen y se funden (el fundido es el de siempre de `Dummy`, retrasado unos segundos).
// Las zonas arrancadas con el desmembramiento pixelado NO pasan a ragdoll (ni lo que cuelga de ellas).
import * as THREE from "three";
import { Physics as PhysicsClass, coneExcess, type Body, type Physics, type V3 } from "./physics";

export type SegId = "torso" | "head" | "armL" | "foreL" | "armR" | "foreR" | "thighL" | "shinL" | "thighR" | "shinR";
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
}

interface Seg { id: SegId; pivot: THREE.Group; body: Body; nodes: { o: THREE.Object3D; parent: THREE.Object3D; pos: THREE.Vector3; quat: THREE.Quaternion; scale: THREE.Vector3 }[]; axis: THREE.Vector3; /** Extensión del colisionador hacia abajo desde su centro, según su orientación. */ low: (q: THREE.Quaternion) => number }

/** Frenado por paso de física mientras está retenido (con 0,8 se para en ~0,3 s: apenas se desplaza del sitio). */
const HOLD_DAMP = 0.8;
/** Al soltarse, el torso sale con al menos esta velocidad horizontal (m/s) en la dirección que llevaba: si no, un muerto
 *  sin empuje se quedaba en pie. */
const RELEASE_MIN = 1.2;
const v = (p: { x: number; y: number; z: number }) => new THREE.Vector3(p.x, p.y, p.z);
const plain = (p: THREE.Vector3): V3 => ({ x: p.x, y: p.y, z: p.z });

/** Cambio de velocidad (m/s) máximo que hereda el ragdoll del impacto o la explosión que lo mató. */
const KICK_MAX = 4;

/** Un ragdoll vivo: crea los cuerpos, copia su pose a las mallas cada fotograma y lo deshace al acabar. */
export class Ragdoll {
  private segs = new Map<SegId, Seg>();
  private joints: JointPlan[] = [];
  private coneOver = 0;
  private settled = false;
  /** Eje local de codos y rodillas (X en los muñecos; Z en los humanoides de GLB). */
  private hingeAxis = new THREE.Vector3(1, 0, 0);
  age = 0;
  /**
   * `kick` es el cambio de velocidad heredado de la muerte (m/s; se reparte en impulsos según la masa de cada pieza)
   * y `groundAt(x, z, maxY)` da la altura del suelo bajo un punto, para que el ragdoll nazca sin clavarlo.
   */
  constructor(private ph: Physics, private scene: THREE.Scene, parts: HumanoidParts, kick: THREE.Vector3, hitPoint: THREE.Vector3 | null, groundAt?: (x: number, z: number, maxY: number) => number, launch: THREE.Vector3 | null = null) {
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
    if (t && flat.lengthSq() > 1e-6 && !launch) {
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

  private makeSeg(id: SegId, os: THREE.Object3D[]) {
    // Caja de sus mallas propias (sin los segmentos hijos) en el mundo: da la posición, el tamaño y el eje del cuerpo
    const box = new THREE.Box3();
    for (const o of os) o.traverse((m) => { if ((m as THREE.Mesh).isMesh && m.visible && this.ownerOf(m, os)) box.expandByObject(m, true); });
    if (box.isEmpty()) for (const o of os) box.expandByObject(o);
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const pivot = new THREE.Group(); pivot.position.copy(c); this.scene.add(pivot);
    const nodes = os.map((o) => ({ o, parent: o.parent!, pos: o.position.clone(), quat: o.quaternion.clone(), scale: o.scale.clone() }));
    for (const o of os) pivot.attach(o);
    // (densidad del cuerpo humano, ~985 kg/m³: con 1 kg/m³ cada pieza pesaba gramos y cualquier impulso la lanzaba lejos)
    // (todas las piezas, caja de su AABB exacto: con cápsulas, las botas y los guantes sobresalían del colisionador
    //  y sus esquinas se clavaban en el suelo aunque el colisionador no lo hiciera)
    const half = { x: Math.max(0.02, size.x / 2), y: Math.max(0.02, size.y / 2), z: Math.max(0.02, size.z / 2) };
    const body = this.ph.box(plain(c), half, 985);
    // (las piezas se solapan al empezar: si chocaran entre sí, el muñeco estallaba)
    this.ph.setGroups(body, PhysicsClass.RAGDOLL_GROUPS);
    // (amortiguación angular alta: las extremidades ligeras azotaban como látigos al caer y el cadáver no reposaba;
    //  la cabeza, más todavía: es la que más se zarandea en las caídas)
    body.setAngularDamping(id === "head" ? 3.5 : 2.2);
    // Extensión hacia abajo del colisionador según su orientación (para no nacer clavado en el suelo ni medir mal)
    const low = (q: THREE.Quaternion) => {
      const ax = v({ x: 1, y: 0, z: 0 }).applyQuaternion(q), ay = v({ x: 0, y: 1, z: 0 }).applyQuaternion(q), az = v({ x: 0, y: 0, z: 1 }).applyQuaternion(q);
      return half.x * Math.abs(ax.y) + half.y * Math.abs(ay.y) + half.z * Math.abs(az.y);
    };
    this.segs.set(id, { id, pivot, body, nodes, axis: new THREE.Vector3(0, 1, 0), low });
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
      const axisW = this.hingeAxis.clone().applyQuaternion(b.nodes[0].o.getWorldQuaternion(new THREE.Quaternion()));
      this.ph.hinge(a.body, b.body, local(a), local(b), plain(axisW), j.limits![0], j.limits![1]);
    }
  }

  /** Antes de cada paso: límite cónico de las esféricas (Rapier 0.21 no lo trae), con un impulso angular suave. */
  limitCones() {
    // (pasados 2 s se acepta la pose final: si no, una pose que no puede satisfacer el cono la mantendría en
    //  movimiento para siempre y el cadáver nunca reposaría; las bisagras siguen limitadas por el motor)
    if (this.settled || this.age > 2) return;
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
    // (al nacer, mucho más exigente: si el solver expulsa una pieza de una cobertura, que sea despacio)
    const lim = this.age < 0.5 ? 6 : 18;
    for (const s of this.segs.values()) {
      const l = s.body.linvel(), sp = Math.hypot(l.x, l.y, l.z);
      if (sp > lim) s.body.setLinvel({ x: l.x * lim / sp, y: l.y * lim / sp, z: l.z * lim / sp }, false);
      const a = s.body.angvel(), w = Math.hypot(a.x, a.y, a.z);
      if (w > 25) s.body.setAngvel({ x: a.x * 25 / w, y: a.y * 25 / w, z: a.z * 25 / w }, false);
    }
  }
  /** Cuando el conjunto se ha aquietado lo duerme; sin esto, los límites blandos lo retienen despierto para siempre. */
  settle() {
    if (this.releaseT > 0) return; // (recién soltado de la estasis: que caiga antes de dormirlo)
    if (this.settled) {
      for (const s of this.segs.values()) if (!s.body.isSleeping()) { this.settled = false; break; }
      if (this.settled) return;
    }
    if (this.age < 0.6) return;
    // (pasado un segundo y medio se acepta la pose final aunque un cono blando siga algo exigido: si no, la
    //  corrección lo mantiene en movimiento para siempre y el cadáver nunca reposa)
    if (this.coneOver > 0.25 && this.age < 1.5) return;
    // (a partir de 2 s se asienta del todo: se perdona algo de balanceo para que el cadáver repose de una vez)
    const hard = this.age > 2, limLin = hard ? 0.8 : 0.15, limAng = hard ? 1.5 : 0.35;
    for (const s of this.segs.values()) {
      const l = s.body.linvel(), a = s.body.angvel();
      if (Math.hypot(l.x, l.y, l.z) > limLin || Math.hypot(a.x, a.y, a.z) > limAng) return;
    }
    for (const s of this.segs.values()) { s.body.setLinvel({ x: 0, y: 0, z: 0 }, false); s.body.setAngvel({ x: 0, y: 0, z: 0 }, false); s.body.sleep(); }
    this.settled = true;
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
      this.settled = false;
    }
    this.held = on;
  }
  /** Posición del torso (o null si ya no hay cuerpos). */
  torso(): V3 | null { const s = this.segs.get("torso"); return s ? s.body.translation() : null; }
  /** Copia la pose de los cuerpos a las mallas. */
  sync(dt: number) {
    this.age += dt; this.releaseT = Math.max(0, this.releaseT - dt);
    for (const s of this.segs.values()) {
      const t = s.body.translation(), q = s.body.rotation();
      s.pivot.position.set(t.x, t.y, t.z); s.pivot.quaternion.set(q.x, q.y, q.z, q.w);
    }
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
        n.parent.add(n.o);
        n.o.position.copy(n.pos); n.o.quaternion.copy(n.quat); n.o.scale.copy(n.scale);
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
      for (const n of [...s.nodes].reverse()) { n.parent.add(n.o); n.o.position.copy(n.pos); n.o.quaternion.copy(n.quat); n.o.scale.copy(n.scale); n.o.visible = true; }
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
