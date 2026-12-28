// Brazos en primera persona (V1): manga de chaqueta con puño, codo y pliegues; guante táctico con nudillera y
// dedos articulados (3 falanges + pulgar) que se cierran según el agarre; reloj en la muñeca izquierda.
// Todo generado por código con texturas pixeladas (mismo estilo que las armas). IK analítico de dos huesos.
// Si el GLB del brazo (armmodel.ts) está disponible, la mano y las mallas de brazo/antebrazo son las del modelo y
// este código procedural queda como respaldo (el GLB puede no cargar: nada se borra).
// La interfaz es de manos: posición, orientación y cierre de cada mano, en el espacio de la cámara
// (-Z hacia delante, +Y arriba). Marco local de la mano: dedos hacia -Z, dorso hacia +Y, muñeca hacia +Z.
import * as THREE from "three";
import { ajustarDedos, bestPoses, type ChainJob, type ChainPose, type GripSolid } from "./gripclear";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ARM_MODEL_LENGTHS, type ArmRig, armModelNow, armModelReady, preloadArmModel } from "./armmodel";
import { VM_FOV } from "./anim";
import { VM_BACK } from "./vmfit";
import { dress } from "./surfmaps";
import { screenMat } from "./watch";

/** Falange redondeada: cápsula a lo largo de -Z que empieza en el nudillo y mide `len` en total. */
function phalanx(r: number, len: number, mat: THREE.Material, flat = 0.9) {
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 3, 8); g.rotateX(Math.PI / 2); g.scale(1, flat, 1);
  const m = new THREE.Mesh(g, mat); m.position.z = -len / 2; return m;
}

/** Medidas del brazo (datos, no código): cambiar de modelo no obliga a rehacer el IK. */
export const ARM_DATA = {
  // (brazo de unos 70 cm hasta la palma y hombro izquierdo algo más cerca del centro: con armas largas la mano de apoyo
  // no llegaba al guardamanos y el brazo quedaba recto, con el arma «sostenida» desde abajo)
  upper: 0.37, fore: 0.35,
  shoulderR: new THREE.Vector3(0.22, -0.38, 0.08),
  shoulderL: new THREE.Vector3(-0.2, -0.4, 0.04),
  poleR: new THREE.Vector3(0.7, -1, 0.1),   // el codo derecho apunta hacia abajo y afuera
  poleL: new THREE.Vector3(-0.6, -1, 0.2),
  /** 0 = el antebrazo va hacia el hombro (muñeca doblada); 1 = sigue la mano (muñeca recta). */
  wristStraight: 0.5,
};

/** Cierre de la mano: índice, corazón, anular, meñique (0 abierta … 1 puño) y pulgar.
 *  `phal`/`thumbPhal` (encargo 68): ángulos por falange (rad, positivo = hacia la palma) cuando el agarre por
 *  geometría los fija uno a uno; sin ellos se reparte el cierre con la tabla de siempre. `phal[0]` puede faltar
 *  (el índice de la mano del gatillo se manda con su cierre normal). */
export interface Curl {
  fingers: [number, number, number, number]; thumb: number;
  phal?: (number[] | undefined)[];
  thumbPhal?: number[];
  /** Giro completo de la base del pulgar sobre su reposo (x, y, z, w); con el, thumbPhal[0] solo suma oposicion. */
  thumbBase?: readonly [number, number, number, number];
  /** Desplazamiento de la base del pulgar sobre su reposo (m, marco del hueso `hand`; solo v2, puños): la saca hacia
   *  fuera y hacia la palma para que el pulgar llegue a cruzar por delante de índice y corazón. */
  thumbShift?: readonly [number, number, number];
}
export interface HandPose { /** Mano anclada: hacia dónde debería ir el antebrazo (codo→muñeca, espacio de la cámara) y cuánto manda (0..1) sobre el del IK; la muñeca lo recorta, con algo más de desviación (`FORE_WANT_DEV`). */ foreWant?: THREE.Vector3; foreWantK?: number; pos: THREE.Vector3; orient: THREE.Quaternion; curl: Curl; /** Codo abierto hacia fuera, 0..1 (recarga de pistola: el antebrazo no tapa el brocal). */ open?: number; /** Mano anclada al arma (encargo 90: agarre por geometría en reposo): su posición y orientación son EXACTAS; cede el antebrazo (su dirección se recorta a los límites de muñeca respecto a la mano) y el hombro se desplaza hasta conservar el largo del brazo. Sin él, el de siempre (muñeca recortada, hombro fijo): recargas, gestos. */ anchored?: boolean; /** Muñeca recta: el antebrazo sigue el eje de la mano (0 = no, 1 = del todo; pistolas). */ straight?: number; /** Abre el codo de la mano de apoyo hacia fuera (0 = el de siempre): el antebrazo sale en diagonal por el borde inferior, sin quedar como un poste vertical (cerrojos, ametralladoras y bullpup). */ flare?: number; /** Grosor del antebrazo (1 = el de siempre; <1 lo afina): el francotirador lo lleva más fino para que el tubo de la manga no domine la vista. */ girth?: number; /** Giro del pulgar en el plano de la palma (rad; 0 = el del modelo): los puños lo cruzan sobre los dedos. */ thumbTurn?: number; /** Giro del pulgar hacia la palma (rad, eje Y de su base en el GLB): lo pliega sobre los dedos del puño. */ thumbSwing?: number; /** Escala de la mano (1 = la de siempre): los puños la llevan algo mayor. */ handScale?: number; /** Dirección del antebrazo desde la muñeca hacia el codo (cámara), si la pose la fija (puños en guardia: hacia la esquina de su lado). */ fore?: THREE.Vector3; /** Apoyo anclado por geometría (88): polo abajo-afuera y sin la retirada vertical 68e. */ support?: boolean; /** Pendiente mínima del antebrazo derecho anclado (codo bajo la muñeca); sin él, `ELBOW_DROP`. Pistolas y revólveres la llevan baja: el brazo se eleva y la muñeca no se tuerce de lado (notas 04/12). */ elbowDrop?: number; /** Dirección pedida del antebrazo (codo→muñeca, cámara) y su peso 0..1: el golpe de puños lo estira en diagonal desde su esquina. */ foreDir?: THREE.Vector3; foreMix?: number }
export interface HandTargets { right: HandPose; left: HandPose | null; dt?: number; /** Desplazamiento de los hombros (movimientos rápidos del arma). */ shoulder?: THREE.Vector3; /** Factor de apuntado 0..1 (1 = ADS cerrado): los brazos v2 bajan y abren el hombro y sacan el codo hacia abajo. */ ads?: number }

/** IK de dos huesos: devuelve la posición del codo. */
export function solveTwoBone(shoulder: THREE.Vector3, target: THREE.Vector3, a: number, b: number, pole: THREE.Vector3): THREE.Vector3 {
  const toT = target.clone().sub(shoulder);
  const d = THREE.MathUtils.clamp(toT.length(), Math.abs(a - b) + 1e-4, (a + b) * 0.999);
  const dir = toT.normalize();
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  return shoulder.clone().addScaledVector(dir, cosA * a).addScaledVector(p, sinA * a);
}

/** Orientación de una mano a partir de hacia dónde apuntan los dedos y hacia dónde mira el dorso. */
export function handBasis(fingers: THREE.Vector3, back: THREE.Vector3): THREE.Quaternion {
  const z = fingers.clone().normalize().negate();
  const y = back.clone().sub(z.clone().multiplyScalar(back.dot(z))).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

// ============================ Agarre por geometría (encargo 68) ============================
// La mano RODEA lo que coge: para cada anclaje (empuñadura, guardamanos, empuñadura vertical, cargador, bomba de
// escopeta, corredera…) se mide UNA vez la sección real de la malla (rodaja de ±1,5 cm sobre su eje de agarre) y con
// ella se construye el marco de la mano (palma a ras de la cara correcta) y se cierra cada falange hasta apoyarla en
// la superficie. Funciona con cualquier arma futura: `GRIPS` queda como estilo, no como posición fija por arma.

/** Sección real de la malla alrededor de un anclaje de mano (metros, en el espacio de los puntos de entrada). */
export interface GripSection {
  /** Centro de la rodaja (media de sus vértices). */
  center: THREE.Vector3;
  /** Eje de agarre, normalizado y orientado HACIA EL ÍNDICE: eje inclinado de la empuñadura o eje del cañón. */
  axis: THREE.Vector3;
  /** Eje principal de la sección (el de mayor ancho, ⊥ al eje de agarre) y su perpendicular en el plano. */
  major: THREE.Vector3; minor: THREE.Vector3;
  /** Ancho (a lo largo de `major`) y fondo (grosor) de la sección. */
  width: number; depth: number;
  /** Normal de la cara donde apoya la palma (de la malla hacia la palma), ⊥ al eje de agarre. */
  palm: THREE.Vector3;
  /** Centro de esa cara: la palma queda a ras aquí (ni hundida ni flotando). */
  contact: THREE.Vector3;
  /** Contorno convexo de la rodaja: pares (u,v) en la base `major`/`minor` sobre `center`. */
  hull: [number, number][];
  /** Media anchura de la rodaja sobre el eje de agarre. */
  half: number;
}

/** Grosor de la palma desde el centro de la mano hasta su superficie (m): la palma queda a ras de la malla. */
export const PALM_HALF = 0.0115;
/** Holgura entre palma y malla (m): ni hundida ni flotando (el tope del encargo son 5 mm). */
export const PALM_GAP = 0.001;
/** Topes de flexión por falange (rad): proximal, media y distal. */
export const GRIP_MAX_ANG = [1.6, 1.75, 1.2];
/** Topes de flexión del pulgar por tramo (rad). */
export const GRIP_THUMB_MAX = [1.0, 1.15, 0.9];

/** Contorno convexo (cadena monótona) de puntos 2D, en sentido antihorario. */
function convexHull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], hi: [number, number][] = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  lo.pop(); hi.pop();
  return lo.concat(hi);
}

/**
 * Mide la sección real de la malla alrededor de un anclaje: rodaja de ±`half` sobre el eje de agarre (para una
 * empuñadura, su eje inclinado; para un guardamanos, el del cañón), y de ahí eje principal, ancho, fondo y centro.
 * `palmHint` apunta a la cara donde apoya la palma (empuñadura: la trasera; guardamanos: la inferior/lateral
 * izquierda). `radius` recorta la rodaja en el plano (una mano no abarca más): sin él, la rodaja de un cargador
 * incluía el cajón entero y la sección salía de 20 cm. Devuelve null si la rodaja casi no tiene malla (la mano
 * usará su estilo de siempre).
 */
export function measureGripSection(pts: readonly THREE.Vector3[], anchor: THREE.Vector3, axis: THREE.Vector3, palmHint: THREE.Vector3, half = 0.015, radius = 0.06, boundsCenter = false): GripSection | null {
  const ax = axis.clone().normalize();
  const slice: THREE.Vector3[] = [];
  for (const p of pts) {
    const d = p.clone().sub(anchor);
    const along = d.dot(ax);
    if (Math.abs(along) > half) continue;
    if (d.addScaledVector(ax, -along).length() > radius) continue; // (lo que una mano no abarca no es su sección)
    slice.push(p);
  }
  if (slice.length < 6) return null;
  let center = slice.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(slice.length);
  // PCA 2D en el plano perpendicular al eje: el eje principal es el de mayor ancho
  let minor = new THREE.Vector3().crossVectors(ax, Y);
  if (minor.lengthSq() < 1e-8) minor = new THREE.Vector3(1, 0, 0).cross(ax);
  minor.normalize();
  const major = new THREE.Vector3().crossVectors(minor, ax).normalize();
  let sxx = 0, syy = 0, sxy = 0;
  for (const p of slice) {
    const d = p.clone().sub(center);
    const u = d.dot(major), v = d.dot(minor);
    sxx += u * u; syy += v * v; sxy += u * v;
  }
  const n = slice.length;
  major.applyAxisAngle(ax, 0.5 * Math.atan2(2 * sxy / n, (sxx - syy) / n)).normalize();
  minor.crossVectors(ax, major).normalize();
  if (boundsCenter) {
    // En la empuñadura (90) manda el centro geométrico de la rodaja, no la densidad de triángulos: una pieza anexa
    // muy teselada no desplaza la palma fuera de la empuñadura.
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, a0 = Infinity, a1 = -Infinity;
    for (const p of slice) {
      const d = p.clone().sub(center), u = d.dot(major), v = d.dot(minor), a = d.dot(ax);
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); a0 = Math.min(a0, a); a1 = Math.max(a1, a);
    }
    center = center.clone().addScaledVector(major, (u0 + u1) / 2).addScaledVector(minor, (v0 + v1) / 2).addScaledVector(ax, (a0 + a1) / 2);
  }
  const hull: [number, number][] = [];
  let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
  for (const p of slice) {
    const d = p.clone().sub(center);
    const u = d.dot(major), v = d.dot(minor);
    hull.push([u, v]);
    uMin = Math.min(uMin, u); uMax = Math.max(uMax, u); vMin = Math.min(vMin, v); vMax = Math.max(vMax, v);
  }
  // Cara de la palma: la normal que indica el anclaje, dentro del plano de la sección
  const palm = palmHint.clone().addScaledVector(ax, -palmHint.dot(ax));
  if (palm.lengthSq() < 1e-8) palm.copy(minor); else palm.normalize();
  // Apoyo de la palma: el centro de esa cara (media de su mitad exterior), no su esquina
  let proj = -Infinity;
  for (const p of slice) proj = Math.max(proj, p.clone().sub(center).dot(palm));
  const contact = new THREE.Vector3();
  let cnt = 0;
  for (const p of slice) if (p.clone().sub(center).dot(palm) >= proj * 0.5) { contact.add(p); cnt++; }
  if (cnt) contact.divideScalar(cnt); else contact.copy(center).addScaledVector(palm, proj);
  // (una sección que una mano no puede abarcar —un cajón entero— no es un agarre: la mano usa su estilo)
  const width = uMax - uMin, depth = vMax - vMin;
  if (width > 0.14 || depth > 0.14 || width < 0.006 || depth < 0.006) return null;
  return { center, axis: ax, major, minor, width, depth, palm, contact, hull: convexHull(hull), half };
}

/**
 * Distancia firmada de un punto a la sección (negativa = dentro de la malla; la sección se extruye como un prisma
 * sobre su eje de agarre, que es como la rodean los dedos).
 */
export function sectionDist(s: GripSection, p: THREE.Vector3): number {
  const d = p.clone().sub(s.center);
  const u = d.dot(s.major), v = d.dot(s.minor);
  const h = s.hull;
  let best = Infinity, inside = false;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length];
    const ex = b[0] - a[0], ey = b[1] - a[1];
    const t = THREE.MathUtils.clamp(((u - a[0]) * ex + (v - a[1]) * ey) / (ex * ex + ey * ey || 1e-12), 0, 1);
    const dx = u - (a[0] + ex * t), dy = v - (a[1] + ey * t);
    best = Math.min(best, Math.hypot(dx, dy));
    if ((a[1] > v) !== (b[1] > v) && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside ? -best : best;
}

/** Distancia de un punto a la sección trasladada (un anclaje que se mueve con su pieza, como el cargador). */
export function sectionDistAt(s: GripSection, delta: THREE.Vector3, p: THREE.Vector3): number {
  return sectionDist(s, p.clone().sub(delta));
}

/** Marco de la mano para una sección: palma a ras de su cara, muñeca sobre el eje de agarre y dedos rodeándola.
 *  `side` = 1 derecha, -1 izquierda. `pos` es el centro de la palma y `orient` el marco de la mano (dedos −Z,
 *  dorso +Y, muñeca +Z), en el espacio de la sección.
 *  `fingersUp` (encargo 68d): manos de apoyo sobre agarres horizontales (guardamanos, bomba, armadura). En el espacio
 *  del arma (+Y arriba) la muñeca nunca apunta hacia arriba: los dedos suben por encima del agarre y el antebrazo llega
 *  desde abajo. Colgando de la muñeca (dedos hacia abajo), con el arma pegada a la cara el antebrazo cruzaba la mira.
 *  `turn` (rad, 0..π/2): la mano gira sobre el eje de agarre hacia ABAJO, y la palma pasa de la cara medida a la
 *  inferior (el apoyo se calcula sobre la misma rodaja): con π/2 la mano coge el arma por debajo y sale del cono de la
 *  mira al apuntar. El giro es rígido (sin saltos): `x` y `y` giran juntos. */
export function buildGripFrame(s: GripSection, side: 1 | -1, palmHalf = PALM_HALF, fingersUp = false, turn = 0): { pos: THREE.Vector3; orient: THREE.Quaternion } {
  const y0 = s.palm.clone().normalize();                   // dorso = normal de la cara de la palma
  const x = s.axis.clone().multiplyScalar(-side);          // +X local = lado del meñique (índice en −X·side)
  x.addScaledVector(y0, -x.dot(y0));
  if (x.lengthSq() < 1e-8) x.set(0, 1, 0).cross(y0);
  x.normalize();
  if (fingersUp && new THREE.Vector3().crossVectors(x, y0).y > 0) x.negate(); // (la muñeca (+Z local) miraba arriba: la mano gira sobre la normal de la palma)
  let y = y0, palm = s.palm, contact = s.contact;
  if (turn > 0) {
    // Hacia abajo: de los dos sentidos de giro sobre el eje, el que baja la normal de la palma (−Y del arma)
    const a = s.axis.clone().normalize();
    const yP = y0.clone().applyAxisAngle(a, turn), yM = y0.clone().applyAxisAngle(a, -turn);
    const yT = yP.y < yM.y ? yP : yM;
    x.applyAxisAngle(a, yT === yP ? turn : -turn);
    y = yT;
    // Apoyo de la palma en la cara girada: centro de la mitad exterior de la rodaja (misma regla que `measureGripSection`)
    const pts = s.hull.map(([u, v]) => s.center.clone().addScaledVector(s.major, u).addScaledVector(s.minor, v));
    let proj = -Infinity;
    for (const p of pts) proj = Math.max(proj, p.clone().sub(s.center).dot(y));
    contact = new THREE.Vector3(); let cnt = 0;
    for (const p of pts) if (p.clone().sub(s.center).dot(y) >= proj * 0.5) { contact.add(p); cnt++; }
    if (cnt) contact.divideScalar(cnt); else contact.copy(s.center).addScaledVector(y, proj);
    palm = y;
  }
  const z = new THREE.Vector3().crossVectors(x, y);        // +Z local = hacia la muñeca
  return {
    pos: contact.clone().addScaledVector(palm, palmHalf + PALM_GAP),
    orient: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)),
  };
}

/** Mano de disparo asentada en su empuñadura (91): la base de los dedos dobla justo en la cara delantera y la horquilla
 *  del pulgar queda detrás; centrada en la sección iba ~3 cm adelantada y la espalda de la empuñadura se veía vacía. */
export function seatGripHand(s: GripSection, frame: { pos: THREE.Vector3; orient: THREE.Quaternion }) {
  const a = new THREE.Vector3(0, 0, -1).applyQuaternion(frame.orient);
  let front = -Infinity, back = Infinity;
  for (const [u, v] of s.hull) {
    const d = new THREE.Vector3().addScaledVector(s.major, u).addScaledVector(s.minor, v).dot(a);
    front = Math.max(front, d); back = Math.min(back, d);
  }
  // (cachas finas de revólver: retrocede menos, o el índice no llega al gatillo)
  const want = front - Math.min(SEAT_BACK, 0.012 + 0.6 * (front - back)), now = frame.pos.clone().sub(s.center).dot(a);
  if (want < now) frame.pos.addScaledVector(a, Math.max(-0.045, want - now));
}
/**
 * Altura del guardamonte sobre el eje de la empuñadura (22/12): el dedo medio va JUSTO debajo de él, como en un agarre
 * real; con la palma colgada del cajón (2 cm) el medio chocaba con el guardamonte y los dedos se quedaban estirados por el
 * costado. Recorre la empuñadura de abajo arriba y busca lo primero que ocupa el sitio del dedo (de 5 a 20 mm por delante
 * de la cara delantera). `tris`, arma entera en el espacio de la sección. Devuelve la altura (m) sobre el eje desde el
 * centro de la sección y el pie de la empuñadura, o null si no hay nada delante (culata de tablón, arma sin guardamonte).
 */
export function guardHeight(s: GripSection, tris: readonly (readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3])[]): { guard: number; foot: number } | null {
  const ax = s.axis.clone().normalize(), d = new THREE.Vector3(1, 0, 0).addScaledVector(ax, -ax.x);
  if (d.lengthSq() < 0.05) return null;
  d.normalize();
  const w = new THREE.Vector3().crossVectors(ax, d), T0 = -0.09, T1 = 0.07, ST = 0.0015, N = Math.round((T1 - T0) / ST) + 1;
  const rows: number[][] = Array.from({ length: N }, () => []);
  const q = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const tr of tris) {
    let lo = Infinity, hi = -Infinity, near = false;
    for (let k = 0; k < 3; k++) { const v = q[k].copy(tr[k]).sub(s.center), t = v.dot(ax), a = v.dot(d), b = v.dot(w); q[k].set(t, a, b); lo = Math.min(lo, t); hi = Math.max(hi, t); if (Math.abs(a) < 0.12) near = true; }
    if (!near || hi < T0 || lo > T1) continue;
    for (let i = Math.max(0, Math.ceil((lo - T0) / ST)); i < N && T0 + i * ST <= hi; i++) {
      const t = T0 + i * ST; const cut: [number, number][] = [];
      for (let e = 0; e < 3; e++) { const A = q[e], B = q[(e + 1) % 3]; if ((A.x < t) !== (B.x < t)) { const f = (t - A.x) / (B.x - A.x); cut.push([A.y + (B.y - A.y) * f, A.z + (B.z - A.z) * f]); } }
      if (cut.length < 2) continue;
      // (segmento del corte: se muestrea y se queda lo que pasa por el plano medio del arma, que es donde está el guardamonte)
      const n = Math.max(1, Math.ceil(Math.hypot(cut[1][0] - cut[0][0], cut[1][1] - cut[0][1]) / 0.004));
      for (let j = 0; j <= n; j++) { const a = cut[0][0] + (cut[1][0] - cut[0][0]) * j / n, b = cut[0][1] + (cut[1][1] - cut[0][1]) * j / n; if (Math.abs(b) < 0.011 && a > -0.045 && a < 0.09) rows[i].push(a); }
    }
  }
  // (cara delantera de cada altura: lo más adelantado que aún es empuñadura; más allá de 4,5 cm es el cargador)
  const front = rows.map((r) => r.reduce((m, a) => (a < 0.045 && a > m ? a : m), -Infinity));
  const at = (t: number) => Math.max(0, Math.min(N - 1, Math.round((t - T0) / ST)));
  let foot = at(0); while (foot > 0 && front[foot - 1] > -Infinity) foot--;
  // Salto hacia delante respecto a la cara de las filas de justo debajo (mediana): así una empuñadura inclinada o con
  // panza no cuenta como guardamonte
  // (23/12: filas cada 1,5 mm; cada 3 se saltaba guardamontes finos, de 4 mm, según cómo cayeran —gseries, smg:11—)
  // (con menos de 4 cm de empuñadura por debajo no caben los dedos: lo que asoma ahí es el pie o la base del cargador)
  for (let i = Math.max(foot + 26, at(-0.025)); i < N - 1; i++) {
    const F = front.slice(i - 12, i - 2).sort((a, b) => a - b)[5];
    const hit = (j: number) => rows[j].some((a) => a > F + 0.006 && a < F + 0.02);
    if (hit(i) && hit(i + 1)) return { guard: T0 + i * ST, foot: T0 + foot * ST };
  }
  return null;
}
/**
 * Bajo del guardamonte (y del arma, m) delante de una empuñadura (23/12): recorre el perfil del arma de abajo arriba y
 * busca la primera BARRA que sale de la cara delantera (de 8 a 44 mm sin huecos); el pie, la base del cargador o una panza
 * no la tienen. Devuelve también dónde está ahí la cara delantera (`x`) y la inclinación de esa cara por debajo (`axis`):
 * nada de esto depende del eje de la sección. null si no hay.
 */
export function guardBottom(tris: readonly (readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3])[], at: THREE.Vector3): { y: number; x: number; foot: number; axis: THREE.Vector3 } | null {
  const ST = 0.0015, Y0 = at.y - 0.12, N = Math.round(0.18 / ST), rows: number[][] = Array.from({ length: N }, () => []);
  for (const tr of tris) {
    const lo = Math.min(tr[0].y, tr[1].y, tr[2].y), hi = Math.max(tr[0].y, tr[1].y, tr[2].y);
    for (let i = Math.max(0, Math.ceil((lo - Y0) / ST)); i < N && Y0 + i * ST <= hi; i++) {
      const y = Y0 + i * ST, cut: [number, number][] = [];
      for (let e = 0; e < 3; e++) { const A = tr[e], B = tr[(e + 1) % 3]; if ((A.y < y) !== (B.y < y)) { const f = (y - A.y) / (B.y - A.y); cut.push([A.x + (B.x - A.x) * f, A.z + (B.z - A.z) * f]); } }
      if (cut.length < 2) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(cut[1][0] - cut[0][0], cut[1][1] - cut[0][1]) / 0.003));
      for (let j = 0; j <= n; j++) { const x = cut[0][0] + (cut[1][0] - cut[0][0]) * j / n; if (Math.abs(cut[0][1] + (cut[1][1] - cut[0][1]) * j / n) < 0.011) rows[i].push(x); }
    }
  }
  const front = rows.map((r) => r.reduce((m, x) => (x < at.x + 0.05 && x > m ? x : m), -Infinity));
  let foot = 0; while (foot < N && front[foot] === -Infinity) foot++;
  for (let i = foot + 18; i < N - 27; i++) {
    const F = front.slice(i - 10, i - 2).sort((a, b) => a - b)[4];
    if (!Number.isFinite(F) || !rows[i].some((x) => x > F + 0.006 && x < F + 0.02)) continue;
    // (la barra puede bajar hacia la boca o subir: vale lo que haya a ±12 mm de esa altura)
    const near = rows.slice(i - 8, i + 9).flat(); let full = 0;
    for (let k = 0; k < 9; k++) if (near.some((x) => x >= F + 0.008 + k * 0.004 && x < F + 0.012 + k * 0.004)) full++;
    if (full < 8) continue;
    // (y por encima sigue habiendo arma delante —el arco o el cajón—; sobre la base del cargador no hay nada)
    let up = 0; for (let j = i + 1; j <= i + 26; j++) if (rows[j].some((x) => x > F + 0.012 && x < F + 0.09)) up++;
    if (up < 12) continue;
    const a = Math.max(foot, i - 34), hi = front.slice(i - 10, i - 2), lo = front.slice(a, a + 8), med = (v: number[]) => v.filter(Number.isFinite).sort((p, q) => p - q)[v.filter(Number.isFinite).length >> 1] ?? F;
    const dy = Math.max(0.012, (i - 6 - (a + 4)) * ST);
    return { y: Y0 + i * ST, x: F, foot: Y0 + foot * ST, axis: new THREE.Vector3(THREE.MathUtils.clamp(med(hi) - med(lo), 0, 0.6 * dy), dy, 0).normalize() };
  }
  return null;
}
/**
 * Cara delantera del gatillo (AST-013; m, espacio del arma) dentro del guardamonte que dio `guardBottom`. Se dibuja la silueta
 * de perfil, se rellena el hueco del guardamonte desde encima de su barra y en cada altura se busca dónde empieza el último
 * tramo libre: ahí está el gatillo y ahí va la yema. En los revólveres queda 35–60 mm por delante de la empuñadura y en las
 * pistolas unos 25: con una distancia fija el índice se quedaba detrás del gatillo. null si el hueco no está cerrado.
 */
export function triggerFront(tris: readonly (readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3])[], low: { x: number; y: number }, ancho = 0.012): { x: number; y: number } | null {
  const ST = 0.0015, W = 90, H = 58, X0 = low.x - 0.025, Y0 = low.y - 0.036, // (el arco puede bajar bastante por delante y meterse sobre la empuñadura)
    full = new Uint8Array(W * H);
  for (const [a, b, c] of tris) {
    if (Math.min(Math.abs(a.z), Math.abs(b.z), Math.abs(c.z)) > ancho && Math.sign(a.z) === Math.sign(b.z) && Math.sign(b.z) === Math.sign(c.z)) continue;
    const u0 = Math.floor((Math.min(a.x, b.x, c.x) - X0) / ST), u1 = Math.floor((Math.max(a.x, b.x, c.x) - X0) / ST), v0 = Math.floor((Math.min(a.y, b.y, c.y) - Y0) / ST), v1 = Math.floor((Math.max(a.y, b.y, c.y) - Y0) / ST);
    if (u1 < 0 || v1 < 0 || u0 >= W || v0 >= H) continue;
    const ar = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    if (Math.abs(ar) > 1e-10) for (let v = Math.max(0, v0); v <= Math.min(H - 1, v1); v++) for (let u = Math.max(0, u0); u <= Math.min(W - 1, u1); u++) {
      const x = X0 + (u + 0.5) * ST, y = Y0 + (v + 0.5) * ST;
      const p = ((b.x - x) * (c.y - y) - (c.x - x) * (b.y - y)) / ar, q = ((c.x - x) * (a.y - y) - (a.x - x) * (c.y - y)) / ar;
      if (p >= -0.01 && q >= -0.01 && p + q <= 1.01) full[v * W + u] = 1;
    }
    // (aristas: una lámina de canto no tiene área en la silueta)
    for (const [s, e] of [[a, b], [b, c], [c, a]]) { const n = Math.min(200, Math.ceil(Math.hypot(e.x - s.x, e.y - s.y) / ST) + 1); for (let k = 0; k <= n; k++) { const u = Math.floor((s.x + (e.x - s.x) * k / n - X0) / ST), v = Math.floor((s.y + (e.y - s.y) * k / n - Y0) / ST); if (u >= 0 && v >= 0 && u < W && v < H) full[v * W + u] = 1; } }
  }
  // El hueco: los componentes libres que no tocan los bordes de la rejilla; si el gatillo lo parte en dos, el de delante
  const id = new Int16Array(W * H), holes: { n: number; size: number; u: number; v0: number }[] = []; let n = 0;
  for (let s = 0; s < W * H; s++) {
    if (full[s] || id[s]) continue;
    n++; let size = 0, open = false, sum = 0, u0 = W, u1 = 0, v0 = H, v1 = 0; const st = [s]; id[s] = n;
    while (st.length) {
      const k = st.pop()!, u = k % W, v = (k - u) / W; size++; sum += u; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
      if (u === 0 || v === 0 || u === W - 1 || v === H - 1) open = true;
      for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = u + du, y = v + dv; if (x < 0 || y < 0 || x >= W || y >= H) continue; const q = y * W + x; if (!full[q] && !id[q]) { id[q] = n; st.push(q); } }
    }
    if (!open && size >= 26 && u1 - u0 >= 5 && v1 - v0 >= 4 && v0 < 35) holes.push({ n, size, u: sum / size, v0 }); // (ni rendijas ni las ventanas del cajón)
  }
  if (!holes.length) return ancho > 0.008 ? triggerFront(tris, low, 0.007) : null; // (cajón ancho que tapa el hueco: solo lo del centro)
  // (las dos mitades comparten la barra de abajo; lo que empieza más arriba es la ventana del tambor)
  const suelo = Math.min(...holes.map((h) => h.v0)) + 6, big = Math.max(...holes.filter((h) => h.v0 <= suelo).map((h) => h.size)), best = holes.filter((h) => h.v0 <= suelo && h.size > big * 0.35).reduce((a, b) => (b.u > a.u ? b : a)).n;
  const rows: { v: number; u: number }[] = [];
  for (let v = 0; v < H; v++) { let u = W - 1; while (u >= 0 && id[v * W + u] !== best) u--; if (u < 0) continue; const e = u; while (u >= 0 && id[v * W + u] === best) u--; if (e - u >= 4) rows.push({ v, u: u + 1 }); }
  // El gatillo cuelga de arriba: en la mitad alta del hueco, la altura en la que su cara está más atrás (la curva del dedo)
  const top = rows.slice(Math.floor(rows.length * 0.35), Math.max(1, Math.ceil(rows.length * 0.8)));
  if (top.length < 3) return null;
  const mid = top.map((r) => r.u).sort((p, q) => p - q)[top.length >> 1], r = top.filter((q) => Math.abs(q.u - mid) <= 3).reduce((a, b) => (b.u < a.u ? b : a));
  return { x: X0 + r.u * ST, y: Y0 + (r.v + 0.5) * ST };
}
/** Inclinación máxima (rad, desde la vertical) que sigue la mano de disparo. */
export const GRIP_RAKE_MAX = THREE.MathUtils.degToRad(20);
/** Empuñaduras muy tumbadas (revólveres, culatas de rifle): los dedos las cruzan en diagonal y la muñeca queda baja, como en
 *  un agarre real. Perpendicular al eje, la muñeca subía por encima de las miras y tapaba la vista al apuntar. */
export function limitGripRake(s: GripSection, frame: { orient: THREE.Quaternion }, max = GRIP_RAKE_MAX): void {
  const ax = s.axis.y < 0 ? s.axis.clone().negate() : s.axis, r = Math.atan2(ax.x, ax.y);
  if (r > max) frame.orient.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r - max));
}
/** Radio del dedo con guante (m) y distancia del dedo medio al centro de la palma, a lo ancho de la mano. */
const FINGER_R = 0.0085, MIDDLE_OFF = 0.0113;
/** Sube o baja la palma por el eje de la empuñadura hasta que el dedo medio queda pegado al guardamonte por debajo; con
 *  empuñaduras cortas manda que el anular aún tenga dónde agarrar. */
export function seatUnderGuard(s: GripSection, frame: { pos: THREE.Vector3 }, g: { guard: number; foot: number }): void {
  const ax = s.axis.clone().normalize(), now = frame.pos.clone().sub(s.center).dot(ax);
  const want = Math.max(g.guard - FINGER_R - MIDDLE_OFF, g.foot + 0.026);
  frame.pos.addScaledVector(ax, THREE.MathUtils.clamp(want - now, -0.05, 0.05));
}
/** Armas cortas: la misma cuenta, pero en el arma y no en el eje medido (que en cachas curvas o de una pieza sale demasiado
 *  tumbado): el eje del dedo medio corta la cara delantera a un radio de dedo por debajo del guardamonte. `low`, tope por
 *  abajo de la palma. */
export function seatMiddle(frame: { pos: THREE.Vector3 }, rake: number, g: { y: number; x: number; axis: THREE.Vector3 }, low = -Infinity): void {
  const t = Math.min(rake, GRIP_RAKE_MAX), y = frame.pos.y + MIDDLE_OFF * Math.cos(t) - (g.x - frame.pos.x - MIDDLE_OFF * Math.sin(t)) * Math.tan(t);
  const dy = THREE.MathUtils.clamp(g.y - FINGER_R + 0.002 - y, Math.max(-0.06, Math.min(0, low - frame.pos.y)), 0.06); // (por debajo de `low` no hay de dónde agarrar)
  frame.pos.y += dy; frame.pos.x += dy * g.axis.x / g.axis.y;
}
/** Retroceso del centro de la palma respecto a la cara delantera de la empuñadura (m). */
const SEAT_BACK = 0.048;

/** Del centro de la palma a la base de los dedos (m): eje sobre el que bascula la mano de apoyo. */
const SUPPORT_KNUCKLE = 0.035;
/** Mano de apoyo bajo un guardamanos horizontal (91, referencias del usuario): la palma abraza la esquina inferior
 *  IZQUIERDA (`roll`: 0 = palma justo debajo, π/2 = en el costado izquierdo) y la mano va en diagonal hacia la boca
 *  (`yaw`: 0 = perpendicular al arma, π/2 = dedos hacia delante), con los dedos cerrando por debajo hacia la derecha y
 *  el pulgar por el costado izquierdo. Espacio del arma: +X boca, +Y arriba, +Z derecha. */
export function buildSupportFrame(s: GripSection, roll: number, yaw: number, pitch = 0, palmHalf = PALM_HALF): { pos: THREE.Vector3; orient: THREE.Quaternion } {
  const y = new THREE.Vector3(0, -Math.cos(roll), -Math.sin(roll));           // dorso: hacia abajo y a la izquierda
  const across = new THREE.Vector3(0, -Math.sin(roll), Math.cos(roll));       // por debajo, de izquierda a derecha
  const fwd = new THREE.Vector3(1, 0, 0);
  const fingers = across.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(fwd, Math.sin(yaw));
  const z = fingers.clone().negate(), x = new THREE.Vector3().crossVectors(y, z);
  // Plano de apoyo de la palma: el punto más saliente de la sección en la dirección del dorso (nunca entra en la malla)
  let proj = -Infinity, lo = Infinity, hi = -Infinity;
  const pts = s.hull.map(([u, v]) => new THREE.Vector3().addScaledVector(s.major, u).addScaledVector(s.minor, v));
  for (const p of pts) proj = Math.max(proj, p.dot(y));
  for (const p of pts) if (p.dot(y) >= proj - 0.006) { const a = p.dot(across); lo = Math.min(lo, a); hi = Math.max(hi, a); }
  // La base de los dedos es la que apoya; `pitch` baja la muñeca (la mano sube hacia los nudillos) sin despegarlos
  const base = s.center.clone().addScaledVector(y, proj + palmHalf + PALM_GAP).addScaledVector(across, (lo + hi) / 2);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), pitch);
  x.applyQuaternion(q); y.applyQuaternion(q); z.applyQuaternion(q);
  const pos = base.addScaledVector(fingers, SUPPORT_KNUCKLE).addScaledVector(z, SUPPORT_KNUCKLE);
  return { pos, orient: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) };
}

/** Cierre ajustado por geometría: ángulos por falange de los cuatro dedos y del pulgar (encargo 68). */
export interface GripFit {
  /** Ángulos (rad, positivo = hacia la palma) por falange de índice…meñique; `undefined` = no se tocó el dedo. */
  phal: (number[] | undefined)[];
  /** Ángulos del pulgar por tramo (el primero es la oposición en la mano v2). */
  thumbPhal: number[];
  /** Giro de oposición del pulgar (unidades de `HandPose.thumbTurn`). */
  thumbTurn: number;
}

/** Agarre resuelto contra el volumen (91e): ángulos de los dedos y del pulgar (el cuarto, separación de la palma) y
 *  desplazamiento de la mano en el espacio del arma. */
export interface GripResolved { phal: number[][]; thumbPhal: number[]; offset: THREE.Vector3; /** Giro de la mano sobre el centro de la palma (espacio del arma). */ rot: THREE.Quaternion; /** Los mismos, en el marco de la mano (fuera, dedos, lado, giro). */ v: number[]; cost: number }

/** Cierre del apoyo 88: conserva el ajuste a la malla, pero ningún dedo puede quedar extendido como una bandeja.
 *  (89: suelos más altos —el ajuste llega a menudo saturado y la mano se veía medio abierta—; `loose` solo afloja
 *  al esprintar.) */
export function supportGripCurl(fit: GripFit, style: Curl, sp: number): Curl {
  const loose = 1 - 0.12 * sp, floor = [0.5, 0.7, 0.45];
  return {
    fingers: style.fingers, thumb: style.thumb,
    phal: fit.phal.map((a) => a?.map((x, k) => Math.max(x * loose, floor[k] ?? 0))),
    thumbPhal: fit.thumbPhal.map((x) => x * loose),
  };
}

/**
 * Cierra cada falange de un dedo hasta apoyar su punta en la superficie (prueba de distancia punta-sección,
 * bisección con pocas iteraciones y tope de flexión por falange). `setAng` aplica los ángulos (rad, +cierra) y
 * actualiza las matrices; `tipOf(k)` da la punta de la falange k. Devuelve los ángulos por falange.
 */
export function fitPhalanges(
  setAng: (ang: number[]) => void,
  tipOf: (k: number, out: THREE.Vector3) => THREE.Vector3,
  dist: (p: THREE.Vector3) => number,
  maxAng: readonly number[],
  touch = 0.0015,
): number[] {
  const ang = maxAng.map(() => 0);
  const v = new THREE.Vector3();
  for (let k = 0; k < maxAng.length; k++) {
    let lo = 0, hi = maxAng[k];
    for (let i = 0; i < 6 && hi - lo > 0.02; i++) {
      const mid = (lo + hi) / 2;
      ang[k] = mid; setAng(ang);
      if (dist(tipOf(k, v)) > touch) lo = mid; else hi = mid;
    }
    ang[k] = hi; setAng(ang);
    // (sin clavarse: si al tocar se hunde, se queda en el último ángulo con la punta fuera de la superficie)
    if (dist(tipOf(k, v)) < 0) { ang[k] = lo; setAng(ang); }
  }
  // La cadena cerrada puede dejar alguna punta dentro (al cerrar una falange la siguiente —aún recta— entra en la
  // malla): se suelta la mano entera lo justo, en pasos, hasta que ninguna punta esté dentro. Así el dedo rodea sin
  // atravesar en ningún caso.
  for (let pass = 0; pass < 10; pass++) {
    setAng(ang);
    let worst = 0;
    for (let k = 0; k < maxAng.length; k++) worst = Math.min(worst, dist(tipOf(k, v)));
    if (worst >= -0.0005) break;
    for (let k = 0; k < ang.length; k++) ang[k] *= 0.93;
  }
  return ang;
}

// ---------- Materiales (texturas pixeladas por código) ----------
function pixTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture | undefined {
  if (typeof document === "undefined") return undefined; // tests sin DOM
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; /* (pixelada de cerca, sin parpadeo a distancia) */
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const rnd = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
/** Tela de la chaqueta: sarga con ruido, costura longitudinal. */
const fabricTex = pixTex(32, 32, (g) => {
  g.fillStyle = "#2f2f30"; g.fillRect(0, 0, 32, 32); // grafito (el color de brazos-fp.mjs, paleta «grafito»)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if ((x + y) % 3 === 0) { g.fillStyle = "rgba(0,0,0,0.06)"; g.fillRect(x, y, 1, 1); }
  for (let i = 0; i < 120; i++) { const v = rnd() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.06})`; g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 1, 1); }
  g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(15, 0, 1, 32); g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(16, 0, 1, 32);
});
fabricTex?.repeat.set(2, 3);
/** Guante: material sintético con relieve fino, costuras y desgaste en nudillos. */
const gloveTex = pixTex(32, 32, (g) => {
  g.fillStyle = "#2a2520"; g.fillRect(0, 0, 32, 32); // marrón casi negro
  for (let i = 0; i < 260; i++) { const v = rnd() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.06})`; g.fillRect(Math.floor(rnd() * 32), Math.floor(rnd() * 32), 1, 1); }
  for (let y = 0; y < 32; y += 8) { g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(0, y, 32, 1); g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(0, y + 1, 32, 1); }
  for (let x = 3; x < 32; x += 6) for (let y = 10; y < 30; y += 3) { g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(x, y, 1, 1); }
  g.fillStyle = "rgba(230,225,210,0.12)"; g.fillRect(4, 4, 22, 3); // roce de los nudillos
});
const sleeve = new THREE.MeshStandardMaterial({ map: fabricTex, roughness: 0.92 });
const sleeveDark = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.95 });
const glove = new THREE.MeshStandardMaterial({ map: gloveTex, roughness: 0.7, metalness: 0.05 });
const gloveArmor = new THREE.MeshStandardMaterial({ color: 0x2c2f34, roughness: 0.5, metalness: 0.25 });
const strap = new THREE.MeshStandardMaterial({ color: 0x2c2f34, roughness: 0.6 });
// Rugosidad variable y normales suaves en manos y ropa (el guante deja de verse como plástico liso). Sin DOM (tests) no.
if (typeof document !== "undefined") {
  dress(sleeve, "concrete", 2, 3); dress(sleeveDark, "rubber", 2, 2); dress(glove, "rubber", 2, 2);
  dress(gloveArmor, "painted", 2, 2); dress(strap, "rubber", 2, 2);
  glove.normalScale?.set(0.85, 0.85); gloveArmor.normalScale?.set(0.7, 0.7);
}
const watchFace = new THREE.MeshStandardMaterial({ color: 0x101214, emissive: 0x6a4a2a, // (esfera ámbar: nada de verde en los brazos)
  emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.4 });
const patchMat = new THREE.MeshStandardMaterial({ map: pixTex(8, 8, (g) => { g.fillStyle = "#2b3038"; g.fillRect(0, 0, 8, 8); g.fillStyle = "#e07a2a"; g.fillRect(1, 1, 6, 1); g.fillRect(1, 3, 4, 1); g.fillRect(1, 5, 5, 1); g.strokeStyle = "#1a1d22"; g.strokeRect(0.5, 0.5, 7, 7); }), roughness: 0.9 });

const Y = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const cyl = (rTop: number, rBot: number, mat: THREE.Material, seg = 10) => new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 1, seg, 1), mat);

/** Tramo de brazo: un grupo orientado de A a B; el cuerpo se escala al largo y los adornos van en metros. */
class Segment {
  readonly g = new THREE.Group(); private body: THREE.Object3D; private ends: { m: THREE.Object3D; at: number }[] = [];
  /** Longitud natural del cuerpo en su eje (1 = el cilindro de altura 1; con malla del GLB, la de sus articulaciones). */
  private nat = 1; private centered = true;
  constructor(parent: THREE.Object3D, rA: number, rB: number, mat: THREE.Material) {
    this.body = cyl(rB, rA, mat, 12); this.g.add(this.body); parent.add(this.g);
  }
  /** Cambia el cilindro por una malla del GLB: nace en el origen y crece hacia +Y hasta `nat` (más su solape). */
  useModel(model: THREE.Object3D, nat: number) {
    this.g.remove(this.body); this.body = model; this.nat = nat; this.centered = false; this.g.add(model);
  }
  /** Adorno a `at` metros del inicio (negativo = desde el final). */
  deco(m: THREE.Object3D, at: number) { this.g.add(m); this.ends.push({ m, at }); return m; }
  set(a: THREE.Vector3, b: THREE.Vector3) {
    const len = a.distanceTo(b);
    this.g.position.copy(a); this.g.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize());
    // El cilindro se estira al largo; la malla del GLB solo se escala en su eje (nunca en el radio)
    this.body.scale.y = this.centered ? len : len / this.nat;
    this.body.position.y = this.centered ? len / 2 : 0;
    for (const e of this.ends) e.m.position.y = e.at >= 0 ? e.at : len + e.at;
  }
}

/** Mano con dedos articulados: con el GLB usa sus mallas y pivotes; si no, la procedural de siempre. */
export class Hand {
  readonly g = new THREE.Group();
  /** Pivotes de falanges [dedo][falange]: `rotation.x` negativo cierra hacia la palma (índice … meñique). */
  readonly fingers: THREE.Object3D[][] = [];
  /** Pivotes del pulgar. */
  readonly thumb: THREE.Object3D[] = [];
  /** Centro de cada falange (lo mide `fitCurls`): la propia falange en el procedural, una sonda en el GLB. */
  private fp: THREE.Object3D[][] = []; private tp: THREE.Object3D[] = [];
  /** Cierre por falange: la distal algo menos. */
  private readonly fk = [1.15, 1.3, 1.0];
  /** Cierre del pulgar por tramo (3 falanges con el GLB, 2 en el procedural). */
  private readonly tk: number[];
  /** Mano del GLB (el giro del pulgar solo tiene sentido con sus ejes: el procedural ya nace cruzado). */
  private readonly fromModel: boolean;
  private cur: Curl = { fingers: [0.5, 0.5, 0.5, 0.5], thumb: 0.3 };
  /** Ángulos por falange suavizados [dedo][falange] (agarre por geometría, encargo 68). */
  private curPhal: number[][] = [];
  private curThumbPhal: number[] = [];
  /** Largo de cada falange (m): con él la punta (extremo libre de la cápsula) mide la superficie. */
  private phLens: number[][] | null = null;
  private thumbLens: number[] = [];
  constructor(parent: THREE.Object3D, readonly side: 1 | -1, withWatch: boolean, rig: ArmRig | null = null) {
    const s = side;
    this.fromModel = !!rig;
    if (rig) {
      // Mano del GLB: la palma del modelo con sus dedos, al tamaño de siempre. La izquierda es el espejo en X
      // (escala negativa: three.js le da la vuelta a la orientación de las caras con el determinante, así que no se
      // ve del revés ni sin iluminar y las geometrías/materiales siguen compartidos con la derecha).
      this.g.add(rig.hand);
      for (let f = 0; f < 4; f++) { this.fingers.push(rig.fingers[f]); this.fp.push(rig.fingerProbes[f]); }
      this.thumb.push(...rig.thumb); this.tp.push(...rig.thumbProbes);
      this.tk = [0.5, 0.55, 0.55];
      this.g.scale.set(0.76 * s, 0.8, 0.84);
      if (withWatch) {
        // Reloj en la muñeca izquierda, encima de la muñequera (esfera ámbar: nada de verde en los brazos)
        // (correa como aro fino y no un cilindro con tapas: de frente era el disco negro que tapaba la muñeca)
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.006, 4, 16), strap); band.position.z = 0.075; band.visible = false; this.g.add(band); // (tarea 13: oculta; en escorzo se veía como un aro suelto alrededor de la muñeca; queda la esfera sobre la muñequera)
        const face = new THREE.Mesh(new RoundedBoxGeometry(0.034, 0.01, 0.034, 1, 0.003), watchFace); face.position.set(0, 0.045, 0.075); face.visible = false; // (sin la correa, la esfera quedaba flotando) this.g.add(face);
      }
    } else {
      this.tk = [0.6, 1.0];
      // Palma más redondeada y algo más estrecha hacia la muñeca (antes una caja que en primer plano se veía como un bloque)
      const palm = new THREE.Mesh(new RoundedBoxGeometry(0.076, 0.026, 0.084, 3, 0.012), glove); this.g.add(palm);
      const heel = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), glove); heel.scale.set(1.15, 0.45, 0.9); heel.position.set(0, -0.002, 0.03); this.g.add(heel);
      // Eminencia del pulgar (la base carnosa junto a la palma)
      const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), glove); thenar.scale.set(1, 0.8, 1.5); thenar.position.set(-0.03 * s, -0.006, 0.006); this.g.add(thenar);
      // Nudillos: cuatro bultos redondeados con refuerzo encima (en lugar de una barra plana)
      for (let f = 0; f < 4; f++) { const kn = new THREE.Mesh(new THREE.SphereGeometry(0.0092, 8, 6), gloveArmor); kn.scale.set(1, 0.7, 1); kn.position.set([-0.0255, -0.0085, 0.0085, 0.0245][f] * s, 0.012, -0.037); this.g.add(kn); }
      const knuckle = new THREE.Mesh(new RoundedBoxGeometry(0.066, 0.006, 0.02, 1, 0.0025), gloveArmor); knuckle.position.set(0, 0.016, -0.028); this.g.add(knuckle);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.034), gloveArmor); back.position.set(0.004 * s, 0.016, 0.006); this.g.add(back);
      // Puño del guante con su cierre de velcro y la tira (extremos redondeados: un cilindro con tapa plana de frente a
      // la cámara se veía como un disco negro enorme en las recargas)
      const gauntlet = new THREE.Mesh(new THREE.CapsuleGeometry(0.029, 0.026, 4, 12), glove);
      gauntlet.rotation.x = Math.PI / 2; gauntlet.position.z = 0.064; gauntlet.scale.x = 1.08; this.g.add(gauntlet);
      const tab = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.022), strap); tab.position.set(0.012 * s, 0.038, 0.066); this.g.add(tab);
      if (withWatch) {
        const band = cyl(0.031, 0.031, strap, 12); band.rotation.x = Math.PI / 2; band.scale.y = 0.016; band.position.z = 0.1; this.g.add(band);
        const face = new THREE.Mesh(new RoundedBoxGeometry(0.026, 0.008, 0.026, 1, 0.003), watchFace); face.position.set(0, 0.04, 0.1); this.g.add(face);
      }
      // Dedos: índice (junto al pulgar) … meñique; 3 falanges con pivote en cada nudillo
      const lens = [[0.04, 0.025, 0.02], [0.044, 0.027, 0.021], [0.041, 0.025, 0.02], [0.032, 0.021, 0.018]];
      this.phLens = lens;
      const xs = [-0.0255, -0.0085, 0.0085, 0.0245], ws = [0.0158, 0.0162, 0.0154, 0.0138];
      for (let f = 0; f < 4; f++) {
        const chain: THREE.Group[] = []; let parentG: THREE.Object3D = this.g;
        for (let k = 0; k < 3; k++) {
          const piv = new THREE.Group(); piv.position.set(k === 0 ? xs[f] * s : 0, k === 0 ? -0.002 : 0, k === 0 ? -0.04 : -lens[f][k - 1]);
          const w = ws[f] * (1 - k * 0.1) * 0.9;
          piv.add(phalanx(w / 2, lens[f][k] + 0.004, glove));
          if (k === 0) { const pad = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.003, lens[f][0] * 0.6), gloveArmor); pad.position.set(0, w * 0.5, -lens[f][0] * 0.5); piv.add(pad); }
          parentG.add(piv); chain.push(piv); parentG = piv;
        }
        this.fingers.push(chain); this.fp.push(chain.map((p) => p.children[0]));
      }
      // Pulgar: sale del lateral de la palma, hacia delante y hacia dentro
      const tb = new THREE.Group(); tb.position.set(-0.036 * s, -0.008, -0.004); tb.rotation.set(-0.35, 0.75 * s, 0.6 * s); this.g.add(tb);
      let par: THREE.Object3D = tb;
      this.thumbLens = [0.036, 0.03];
      for (const [k, len] of this.thumbLens.entries()) {
        const piv = new THREE.Group(); piv.position.z = k === 0 ? 0 : -0.036;
        piv.add(phalanx(0.0095 - k * 0.001, len + 0.005, glove, 0.95));
        par.add(piv); this.thumb.push(piv); par = piv;
      }
      this.tp.push(...this.thumb.map((p) => p.children[0]));
      // Mano algo más pequeña y fina que el primer modelo (se veía enorme en primera persona)
      this.g.scale.set(0.76, 0.8, 0.84);
    }
    this.curPhal = this.fingers.map((ch, f) => ch.map((_, k) => this.cur.fingers[f] * this.fk[k]));
    this.curThumbPhal = this.thumb.map((_, k) => this.cur.thumb * this.tk[k]);
    for (const o of this.g.children) o.traverse((m) => { (m as THREE.Mesh).renderOrder = 9; });
    parent.add(this.g);
  }
  private baseScale: THREE.Vector3 | null = null;
  set(p: HandPose, k: number) {
    this.baseScale ??= this.g.scale.clone();
    this.g.scale.copy(this.baseScale).multiplyScalar(p.handScale ?? 1);
    this.g.position.copy(p.pos);
    this.g.quaternion.copy(p.orient);
    for (let f = 0; f < 4; f++) this.cur.fingers[f] += (p.curl.fingers[f] - this.cur.fingers[f]) * k;
    this.cur.thumb += (p.curl.thumb - this.cur.thumb) * k;
    // Cerrar = girar cada falange hacia la palma (-Y); la distal algo menos.
    // (encargo 68: con `curl.phal` cada falange lleva su ángulo —el agarre por geometría los fija uno a uno— y se
    //  suaviza por separado; sin él, se reparte el cierre de siempre)
    for (let f = 0; f < 4; f++) {
      const ch = this.fingers[f];
      for (let j = 0; j < ch.length; j++) {
        const tgt = p.curl.phal?.[f]?.[j] ?? this.cur.fingers[f] * this.fk[j];
        this.curPhal[f][j] += (tgt - this.curPhal[f][j]) * k;
        ch[j].rotation.x = -this.curPhal[f][j];
      }
    }
    // (giro del pulgar sobre los dedos: los puños del modelo lo cruzan por delante; el resto de poses lo dejan en 0)
    if (this.fromModel && this.thumb[0]) { this.thumb[0].rotation.z = p.thumbTurn ?? 0; this.thumb[0].rotation.y = p.thumbSwing ?? 0; }
    for (let j = 0; j < this.thumb.length; j++) {
      const tgt = p.curl.thumbPhal?.[j] ?? this.cur.thumb * this.tk[j];
      this.curThumbPhal[j] += (tgt - this.curThumbPhal[j]) * k;
      this.thumb[j].rotation.x = -this.curThumbPhal[j];
    }
  }
  snap(p: HandPose) { this.g.quaternion.copy(p.orient); this.set(p, 1); }
  /**
   * Cierre de cada dedo que deja sus falanges media y distal apoyadas en una superficie (`dist`: distancia en metros
   * desde un punto del mundo a la empuñadura). Prueba cierres y se queda con el que las deja a ~8 mm (sin atravesar).
   * Devuelve el cierre por dedo (índice incluido, aunque el gatillo lo sobrescribe).
   */
  fitCurls(dist: (p: THREE.Vector3) => number): number[] {
    const out: number[] = [], v = new THREE.Vector3();
    for (let f = 0; f < 4; f++) {
      const ch = this.fingers[f]; let best = this.cur.fingers[f], bestCost = Infinity;
      for (let c = 0.3; c <= 1.75; c += 0.05) {
        for (let k = 0; k < ch.length; k++) ch[k].rotation.x = -c * this.fk[k];
        this.g.updateMatrixWorld(true);
        const dm = dist(this.fp[f][1].getWorldPosition(v)), dd = dist(this.fp[f][2].getWorldPosition(v));
        const cost = Math.abs(dm - 0.008) + Math.abs(dd - 0.008) * 1.3 + (dd < 0.004 ? 0.02 : 0);
        if (cost < bestCost) { bestCost = cost; best = c; }
      }
      out.push(best);
      const c = this.cur.fingers[f]; for (let k = 0; k < ch.length; k++) ch[k].rotation.x = -c * this.fk[k];
    }
    // Pulgar: el mayor cierre con el que ninguna de sus dos falanges entra en la empuñadura (antes la atravesaba)
    let tBest = 0;
    for (let c = 0; c <= 1.2; c += 0.05) {
      for (let k = 0; k < this.thumb.length; k++) this.thumb[k].rotation.x = -c * this.tk[k];
      this.g.updateMatrixWorld(true);
      const d0 = dist(this.tp[0].getWorldPosition(v)), d1 = dist(this.tp[1].getWorldPosition(v));
      if (Math.min(d0, d1) < 0.009) break;
      tBest = c;
    }
    out.push(tBest);
    for (let k = 0; k < this.thumb.length; k++) this.thumb[k].rotation.x = -this.cur.thumb * this.tk[k];
    return out;
  }
  /** (La mano de antes no lleva cartuchos en los dedos.) */
  pinch(_out: THREE.Vector3): boolean { return false; }
  /** Punta (extremo libre) de cada falange del dedo `f`, en el espacio del mundo: la sonda que toca la superficie. */
  tipWorlds(f: number, out: THREE.Vector3[], thumb = false) {
    const probes = thumb ? this.tp : this.fp[f], lens = thumb ? this.thumbLens : this.phLens?.[f];
    for (let k = 0; k < probes.length; k++) {
      if (lens) out[k].set(0, 0, -lens[k] / 2).applyMatrix4(probes[k].matrixWorld);
      else probes[k].getWorldPosition(out[k]); // (con el GLB la sonda ya está en el centro de la falange)
    }
    return out;
  }
  /**
   * Agarre por geometría (encargo 68): con la mano ya puesta en su marco, cierra cada falange hasta apoyar su punta
   * en la superficie (`dist`: distancia firmada al arma, negativa = dentro) y busca el pulgar en oposición al otro
   * lado. Devuelve los ángulos por falange para `Curl.phal`/`thumbPhal`.
   */
  fitGrip(dist: (p: THREE.Vector3) => number, touch = this.phLens ? 0.0015 : 0.006): GripFit {
    this.g.updateWorldMatrix(true, true);
    const tips = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const phal: (number[] | undefined)[] = [];
    for (let f = 0; f < 4; f++) {
      const ch = this.fingers[f];
      const saved = ch.map((c) => c.rotation.x);
      const ang = fitPhalanges(
        (a) => { for (let k = 0; k < 3; k++) ch[k].rotation.x = -a[k]; this.g.updateWorldMatrix(true, true); },
        (k, out) => { this.tipWorlds(f, tips); return out.copy(tips[k]); },
        dist, GRIP_MAX_ANG, touch);
      for (let k = 0; k < 3; k++) ch[k].rotation.x = saved[k];
      phal.push(ang);
    }
    this.g.updateWorldMatrix(true, true);
    // Pulgar: oposición (giro del primer tramo) y cierre de sus falanges; el mayor giro que rodea sin entrar
    const tn = this.thumb.length;
    const tTips = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const savedT = this.thumb.map((t) => t.rotation.x);
    let thumbPhal = new Array(tn).fill(0), thumbTurn = 0, bestScore = Infinity;
    for (const turn of this.fromModel ? [1.4, 1.05, 0.7, 0.35, 0] : [0]) {
      // (el giro va tal cual lo aplica `set`: con el GLB la izquierda ya es el espejo en X del grupo)
      if (this.thumb[0] && this.fromModel) { this.thumb[0].rotation.z = turn; this.thumb[0].rotation.y = 0; }
      this.g.updateWorldMatrix(true, true);
      const ang = fitPhalanges(
        (a) => { for (let k = 0; k < tn; k++) this.thumb[k].rotation.x = -a[k]; this.g.updateWorldMatrix(true, true); },
        (k, out) => { this.tipWorlds(0, tTips, true); return out.copy(tTips[k]); },
        dist, GRIP_THUMB_MAX.slice(0, tn), touch);
      this.tipWorlds(0, tTips, true);
      let dMax = -Infinity, dMin = Infinity;
      for (let k = 0; k < tn; k++) { const d = dist(tTips[k]); dMax = Math.max(dMax, d); dMin = Math.min(dMin, d); }
      // (los puntas tocando sin entrar; si ninguno llega, el que menos flota)
      const score = dMin < -0.002 ? 1 + -dMin : Math.abs(dMax - touch);
      if (score < bestScore - 1e-6 || (Math.abs(score - bestScore) < 1e-6 && turn > thumbTurn)) { bestScore = score; thumbPhal = ang; thumbTurn = turn; }
    }
    for (let k = 0; k < tn; k++) this.thumb[k].rotation.x = savedT[k];
    if (this.thumb[0] && this.fromModel) this.thumb[0].rotation.z = 0;
    return { phal, thumbPhal, thumbTurn };
  }
}

class Arm {
  readonly upper: Segment; readonly fore: Segment; readonly hand: Hand; private elbowM: THREE.Object3D;
  private first = true;
  constructor(parent: THREE.Object3D, readonly side: 1 | -1, rig: ArmRig | null = null) {
    this.upper = new Segment(parent, 0.038, 0.032, sleeve);
    this.fore = new Segment(parent, 0.031, 0.024, sleeve);
    if (rig) {
      // Mallas del GLB: se escalan solo en su eje hasta el largo del segmento (Segment.set); el codo es el del modelo
      // y la muñequera, al final del antebrazo, solapa manga y guante (sin disco plano de frente a la cámara).
      this.upper.useModel(rig.upper, ARM_MODEL_LENGTHS.upper);
      this.fore.useModel(rig.fore, ARM_MODEL_LENGTHS.fore);
      this.fore.deco(rig.cuff, -0.001); // (0 = el inicio del segmento; la muñequera vive en la articulación, al final)
      this.elbowM = rig.elbow;
      parent.add(this.elbowM);
    } else {
      this.elbowM = new THREE.Mesh(new THREE.SphereGeometry(0.033, 12, 8), sleeve); parent.add(this.elbowM);
      // Parche en el hombro, pliegues en el antebrazo y puño de la chaqueta (más oscuro) que tapa el guante
      const patch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.006), patchMat); patch.position.set(0.042 * side, 0, 0); patch.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2; this.upper.deco(patch, 0.09);
      for (const at of [0.08, 0.15]) { const fold = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.003, 5, 12), sleeve); fold.rotation.x = Math.PI / 2; fold.scale.set(1, 1.1, 1); this.fore.deco(fold, at); }
      const cuffM = cyl(0.028, 0.03, sleeveDark, 12); cuffM.scale.y = 0.04; this.fore.deco(cuffM, -0.02);
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0025, 4, 12), sleeveDark); hem.rotation.x = Math.PI / 2; this.fore.deco(hem, -0.002);
    }
    this.hand = new Hand(parent, side, side < 0, rig);
    for (const g of [this.upper.g, this.fore.g, this.elbowM]) g.traverse((m) => { (m as THREE.Mesh).renderOrder = 9; (m as THREE.Mesh).castShadow = false; });
  }
  /** Quita sus piezas del padre (al sustituir el brazo procedural por el modelo GLB). */
  dispose() {
    for (const o of [this.upper.g, this.fore.g, this.elbowM, this.hand.g]) o.parent?.remove(o);
  }
  private cur = new THREE.Vector3();
  /** (encargo 68e) Retirada condicional de la mano de apoyo al apuntar, suavizada (solo lado izquierdo). */
  private withdraw = 0;
  set(shoulder: THREE.Vector3, p: HandPose, pole: THREE.Vector3, dt: number, ads = 0) { // (68e: usa el factor de apuntado para retirar la mano de apoyo solo si hace falta)
    const k = this.first ? 1 : Math.min(1, dt * 16);
    const kw = this.first ? 1 : Math.min(1, dt * 12);
    this.first = false;
    // (encargo 68e) La mano se queda en su ancla del guardamanos salvo que el antebrazo cruce el cono de la mira: la
    // retirada se mide en el fotograma anterior (respaldo v1, sin re-resolver) y se persigue con suavizado, sin saltos
    if (this.side < 0) {
      if (this.withdraw > 1e-4) p = { ...p, pos: p.pos.clone().add(new THREE.Vector3(0, -this.withdraw, 0)) };
      else this.withdraw = 0;
    }
    // Posición: sigue al objetivo exacta (las curvas ya son suaves) salvo en saltos grandes (ir a la cartuchera,
    // cambiar de agarre), donde la mano viaja en vez de teletransportarse
    // Posición exacta (el suavizado de los saltos de agarre se hace en coordenadas del arma, en gun.ts): si se suavizara
    // aquí, al moverse deprisa la mano se quedaba atrás del arma y "se volvía loca"
    this.cur.copy(p.pos);
    this.hand.set({ ...p, pos: this.cur.clone() }, k);
    p = { ...p, pos: this.cur.clone() };
    // La muñeca está detrás de la palma (en +Z de la mano); el IK llega a la muñeca
    const wrist = p.pos.clone().add(new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(this.hand.g.quaternion));
    // Muñeca recta: el antebrazo sigue la dirección de la mano (su eje +Z, hacia la muñeca) en vez de venir de un
    // hombro fijo, que doblaba la muñeca hacia abajo. El hombro queda fuera de cuadro y se estira lo que haga falta.
    const ik = solveTwoBone(shoulder, wrist, ARM_DATA.upper, ARM_DATA.fore, pole);
    // (dirección natural del antebrazo en primera persona: hacia abajo, hacia atrás y por fuera, como en los shooters;
    //  el brazo de apoyo sale del borde inferior y se mete por debajo del guardamanos, no por delante del arma)
    // `flare` abre el codo de la mano izquierda hacia fuera: el antebrazo baja en diagonal (referencias) en vez de caer
    // como un poste vertical cuando la mano queda baja en el encuadre.
    const fl = this.side < 0 ? (p.flare ?? 0) : 0;
    // (tarea 13: los dos antebrazos entran en DIAGONAL por el borde inferior, como en las referencias: el izquierdo
    //  desde abajo a la izquierda, sin quedar como un poste vertical; el derecho desde abajo a la derecha, más hacia
    //  abajo que hacia atrás, porque hacia atrás pasaba junto a la cámara y se veía como una caja horizontal)
    const natural = this.side < 0 ? new THREE.Vector3(-0.62 - 0.2 * fl, -0.66 + 0.1 * fl, 0.34).normalize() : new THREE.Vector3(0.3, -0.9, 0.3).normalize();
    // (con `straight`, el antebrazo continúa el eje de la mano, un poco hacia abajo: muñeca sin quebrar)
    const handAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(this.hand.g.quaternion).multiply(new THREE.Vector3(0.25, 1, 1)).add(new THREE.Vector3(0, -1.8, 0)).normalize();
    const along = p.straight ? natural.clone().lerp(handAxis, p.straight).normalize() : natural;
    const dIk = ik.clone().sub(wrist).normalize(), dir = p.fore ? p.fore.clone().normalize() : dIk.clone().lerp(along, p.straight ? 0.92 : ARM_DATA.wristStraight).normalize();
    const elbow = wrist.clone().addScaledVector(dir, ARM_DATA.fore);
    // (pistolas: el brazo superior sigue hacia abajo, fuera de cuadro; desde el hombro fijo pasaba pegado a la cámara
    // y en perspectiva se veía como un tubo enorme hacia el lado)
    // (tarea 13: el brazo derecho siempre cuelga del codo hacia abajo y fuera de cuadro; desde el hombro fijo el brazo
    //  superior pasaba junto a la cámara y se veía como un bloque enorme abajo a la derecha)
    const sh = p.straight || p.fore || this.side > 0 ? elbow.clone().addScaledVector(dir.clone().add(new THREE.Vector3(0.1 * this.side, -0.6, 0)).normalize(), ARM_DATA.upper) : shoulder;
    this.upper.set(sh, elbow); this.elbowM.position.copy(elbow);
    // (tarea 13: con la dirección del antebrazo fijada —armas cortas, puños—, el brazo superior queda pegado a la cámara
    //  y se veía su boca abierta como un aro; no hace falta verlo)
    this.upper.g.visible = !p.fore; this.elbowM.visible = !p.fore;
    this.fore.set(elbow, wrist);
    // (grosor del antebrazo: el francotirador lo lleva más fino; el resto, el de siempre)
    const g = p.girth ?? 1; this.fore.g.scale.set(g, 1, g); this.elbowM.scale.setScalar(g); this.upper.g.scale.set(g, 1, g); // (también el brazo: si no, al afinar el antebrazo el codo quedaba como un escalón)
    // (encargo 68e, respaldo v1) Objetivo de retirada para el fotograma siguiente: la penetración del cono del
    // fotograma actual da el paso (crece si invade, afloja si sobra); sin apuntar, vuelve a 0.
    if (this.side < 0) {
      const pts: THREE.Vector3[] = [p.pos, wrist];
      for (let i = 0; i <= 12; i++) pts.push(elbow.clone().lerp(wrist, i / 12));
      let pen = -Infinity, depth = 0.3;
      for (const q of pts) { const d = AIM_CONE_R - screenDistFromCenter(q); if (d > pen) { pen = d; depth = Math.max(0.02, VM_BACK - q.z); } }
      const target = p.support ? 0 : ads > 0 ? THREE.MathUtils.clamp(this.withdraw + pen * 2 * depth * AIM_TAN, 0, ADS_SUPPORT_DROP) : 0;
      this.withdraw += (target - this.withdraw) * kw;
    }
  }
}

export class Arms {
  readonly group = new THREE.Group();
  private right!: Arm | ArmV2; private left!: Arm | ArmV2;
  constructor(camera: THREE.Object3D) {
    camera.add(this.group);
    if (ARMS_V2) {
      // v2: brazos con esqueleto (brazo_v2_*.glb) e IK de dos huesos real. Mientras cargan hay unos provisionales que hacen los
      // cálculos sin verse. (28/12: antes se veían los v1 y, si su GLB terminaba después que los nuevos, los pisaba para siempre: en
      // el enlace del navegador salían los brazos viejos.) Si la red falla, se reintenta; los v1 no vuelven a salir.
      this.build(new THREE.Group()); let n = 0;
      const pide = (): void => void armV2Ready().then((x) => { if (x.right && x.left) this.buildV2(); else if (n++ < 30 && typeof document !== "undefined") setTimeout(pide, Math.min(8000, 700 * n)); });
      if (armV2Now()?.right && armV2Now()?.left) this.buildV2(); else pide();
      return;
    }
    // El GLB del brazo se carga en segundo plano: si llega tarde (menú de inicio), al estar listo se sustituyen los
    // brazos procedurales por el modelo. Cada brazo pide su propio rig (los nodos solo pueden tener un padre; las
    // geometrías y los materiales van compartidos entre los dos brazos).
    preloadArmModel();
    this.build();
    void armModelReady().then((m) => { if (m) this.build(); });
  }
  private build(en: THREE.Object3D = this.group) {
    this.right?.dispose(); this.left?.dispose();
    this.right = new Arm(en, 1, armModelNow());
    this.left = new Arm(en, -1, armModelNow());
  }
  /** Brazos v2 con el esqueleto de los GLB, cuando ya están cargados. */
  private buildV2() {
    const rigs = armV2Now();
    if (!rigs?.right || !rigs?.left) return;
    this.right?.dispose(); this.left?.dispose();
    this.right = new ArmV2(this.group, 1, rigs.right);
    this.left = new ArmV2(this.group, -1, rigs.left);
    this.applyTrim();
  }
  /** Coloca las manos (coordenadas de la cámara). Si `left` es null, el brazo izquierdo baja fuera de la vista. */
  /** Si está, manda sobre las manos del arma (animación de invocación de un súper). */
  override: { right: HandPose; left: HandPose } | null = null;
  update(t: HandTargets) {
    const dt = t.dt ?? 1;
    if (this.override) t = { ...t, right: this.override.right, left: this.override.left };
    const sh = t.shoulder ?? new THREE.Vector3();
    const sr = ARMS_V2 ? ARM_V2.shoulderR : ARM_DATA.shoulderR, sl = ARMS_V2 ? ARM_V2.shoulderL : ARM_DATA.shoulderL;
    const pr = ARMS_V2 ? ARM_V2.poleR : ARM_DATA.poleR, pl = ARMS_V2 ? ARM_V2.poleL : ARM_DATA.poleL;
    this.right.set(sr.clone().add(sh).add(new THREE.Vector3(0.2, 0.06, 0).multiplyScalar(t.right.open ?? 0)), t.right, pr, dt, t.ads ?? 0);
    const left = t.left ?? { pos: new THREE.Vector3(-0.3, -0.75, 0.75), orient: t.right.orient, curl: { fingers: [0.4, 0.45, 0.5, 0.55], thumb: 0.2 } };
    this.left.set(sl.clone().add(sh), left, pl, dt, t.ads ?? 0);
  }
  set visible(v: boolean) { this.group.visible = v; }
  private trimOn = true;
  /** Muñequera («tira») y ribete del puño de la manga («borde») del brazo v2. Los puños los ocultan (02/12, el usuario
   *  los marcó en una captura: el bloque negro de la muñeca y las placas del puño de la manga se veían mal). */
  set trim(v: boolean) { if (v !== this.trimOn) { this.trimOn = v; this.applyTrim(); } }
  private applyTrim() {
    this.group.traverse((o) => { const m = (o as THREE.Mesh).material; if (!m) return; for (const x of Array.isArray(m) ? m : [m]) if (x.name === "tira" || x.name === "borde" || x.name === "remache") x.visible = this.trimOn; });
  }
  /** Mano derecha (para ajustar el cierre de los dedos a la empuñadura de cada arma). */
  get rightHand() { return this.right.hand; }
  /** Mano izquierda (ajuste del cierre de la mano de apoyo a lo que agarra). */
  get leftHand() { return this.left.hand; }
  /** Copia del eje del antebrazo resuelto (solo brazos v2). */
  foreAxis(side: 1 | -1): THREE.Vector3 | null { const a = side > 0 ? this.right : this.left; return "foreAxis" in a ? a.foreAxis.clone() : null; }
}

// ============================ V2 (encargo 67): brazos con esqueleto + IK real ============================
// Los GLB `brazo_v2_*.glb` traen SkinnedMesh con 20 huesos (root, upper, fore, fore_twist, hand y 5 dedos × 3
// falanges): brazo 0,30 m y antebrazo 0,27 m con proporciones reales. El `root` es el ancla de hombro (su campana
// pesa a él) y se queda fijo en espacio de cámara: el corte del hombro no se mueve con el brazo. La v1 de arriba
// queda intacta como respaldo (`ARMS_V2 = false` o si los GLB fallan).
// Marco de la mano del modelo (como el del código, `handBasis`): dedos hacia −Z, dorso hacia +Y, muñeca hacia +Z;
// el hueso `hand` tiene +Y hacia los dedos, +Z hacia la palma y +X hacia el índice.

/** Interruptor de los brazos v2 (esqueleto + IK real). `false` = brazos v1 de respaldo. */
export const ARMS_V2 = true;

/** Longitudes reales del esqueleto v2 (brazos_v2_info.json). */
export const ARM_V2_LENGTHS = { upper: 0.3, fore: 0.27 } as const;
/** Estiramiento máximo de los huesos (4 %): con el objetivo fuera de alcance la mano llega hasta donde puede. */
export const ARM_V2_STRETCH = 0.04;

/** Hombros fijos en espacio de cámara (fuera de pantalla: abajo, algo atrás y a los lados). */
export const ARM_V2 = {
  shoulderR: new THREE.Vector3(0.22, -0.4, 0.04),
  shoulderL: new THREE.Vector3(-0.22, -0.41, 0.02),
  /** Polo del codo en el MARCO DE LA MANO (abajo-afuera, hacia la muñeca): al aplicarle la orientación de la mano,
   *  el codo sigue al arma. +X = fuera (derecha en la derecha, izquierda en la izquierda), −Y = palma/abajo. */
  poleR: new THREE.Vector3(0.55, -0.9, 1).normalize(),
  poleL: new THREE.Vector3(-0.55, -0.9, 1).normalize(),
  /** Al apuntar (encargo 68d, factor de ADS 0→1): el hombro izquierdo baja y se abre (el derecho, en espejo). */
  adsShoulderL: new THREE.Vector3(-0.05, -0.07, 0),
  /** Polo del codo izquierdo al apuntar, en el espacio de la CÁMARA (abajo y afuera): ya no depende de cómo gire el
   *  arma, así el codo cae y el antebrazo entra por el borde inferior en vez de cruzar la mira. El derecho, en espejo. */
  poleAdsL: new THREE.Vector3(-0.5, -1, 0.15).normalize(),
  /** Apoyo anclado (88), en cadera y ADS: antebrazo diagonal desde el borde inferior, sin polos por clase. */
  poleSupportL: new THREE.Vector3(-0.72, -1, 0.28).normalize(),
};

/** Distancia mínima de la cámara del viewmodel a cualquier punto del antebrazo: plano cercano (0,02) + 3 cm. Más cerca
 *  la manga llena la pantalla («brazo gigante»). */
export const ARM_CLEAR_DEPTH = 0.05;
/** Encargo 68e: la corrección del codo por zona próxima entra gradualmente a lo largo de esta profundidad de intrusión
 *  (m, cuánto queda el codo por detrás de `ARM_CLEAR_Z`): al entrar en la zona ya no salta de golpe (~15 cm en un
 *  fotograma); con la intrusión mayor que esto, la corrección es la completa de siempre. */
const NEAR_CLEAR_BLEND = 0.12;
/** La misma frontera como profundidad z en el espacio de la cámara principal (la del viewmodel va retrasada `VM_BACK`). */
export const ARM_CLEAR_Z = VM_BACK - ARM_CLEAR_DEPTH;
/** Radio del antebrazo v2 (m): la prueba de encuadre de la zona próxima lo cuenta como parte visible del brazo. */
export const FORE_R = 0.045;
/** Encargo 68d/68e: TOPE de la retirada de la mano de apoyo al apuntar (m). En el 68d era fija (14 cm incondicionales:
 *  la mano quedaba fuera de cuadro y el arma parecía flotar con una sola mano); desde el 68e la retirada es condicional
 *  (`supportWithdrawal`) y este valor solo la limita cuando aun saliendo el tope no basta. */
export const ADS_SUPPORT_DROP = 0.14;
/** Radio del cono de la mira (fracción del ALTO de pantalla desde el centro) que la mano de apoyo no debe invadir al
 *  apuntar: la misma medida que los tests del 68d. */
export const AIM_CONE_R = 0.12;
/** Relación de aspecto peor para el cono (1280×720, la más estrecha de las pruebas): a igual profundidad es la que más
 *  acerca los puntos laterales al centro, así que con comprobar esta cubren las dos. */
export const AIM_CONE_ASPECT = 1280 / 720;
/** Holgura (fracción del alto) para dar el cono por despejado: histéresis para que la retirada no vibre en la frontera. */
export const AIM_CONE_MARGIN = 0.01;
const AIM_TAN = Math.tan(THREE.MathUtils.degToRad(VM_FOV / 2));
/** Distancia de un punto (espacio de cámara) al centro de la pantalla en fracciones del alto: la misma medida de los
 *  tests del 68d. */
export function screenDistFromCenter(p: THREE.Vector3, aspect = AIM_CONE_ASPECT): number {
  const depth = VM_BACK - p.z;
  return Math.hypot(p.x / (depth * AIM_TAN * aspect) / 2, p.y / (depth * AIM_TAN) / 2);
}
/** Cuánto invade el cono el peor de los puntos (fracción del alto): > 0 dentro, ≤ 0 fuera. */
export function aimConePenetration(pts: readonly THREE.Vector3[], aspect = AIM_CONE_ASPECT): number {
  let worst = -Infinity;
  for (const p of pts) worst = Math.max(worst, AIM_CONE_R - screenDistFromCenter(p, aspect));
  return worst;
}

/** Caja conservadora de la mano de apoyo (palma, dedos y muñeca) para la regla ADS del encargo 88. */
export function supportHandPoints(p: HandPose): THREE.Vector3[] {
  const out = [p.pos.clone()];
  for (const x of [-0.045, 0.045]) for (const y of [-0.035, 0.035]) for (const z of [-0.085, 0.065]) {
    out.push(new THREE.Vector3(x, y, z).applyQuaternion(p.orient).add(p.pos));
  }
  return out;
}

/**
 * True si el antebrazo (codo→muñeca) pasa por la zona próxima de la cámara (entre el plano cercano y
 * `ARM_CLEAR_DEPTH`) dentro del encuadre (más su radio): ahí es donde la manga se ve gigante. `aspect` es la relación
 * de aspecto a comprobar (2,4 = pantallas anchas: fuera de ese encuadre no se ve en ninguna).
 */
export function forearmNearView(elbow: THREE.Vector3, wrist: THREE.Vector3, aspect = 2.4): boolean {
  const tan = Math.tan(THREE.MathUtils.degToRad(VM_FOV / 2));
  for (let i = 0; i <= 24; i++) { // (muestras a ~1 cm a lo largo del antebrazo: la zona próxima mide 3 cm de fondo)
    const t = i / 24;
    const x = elbow.x + (wrist.x - elbow.x) * t, y = elbow.y + (wrist.y - elbow.y) * t;
    const d = VM_BACK - (elbow.z + (wrist.z - elbow.z) * t); // profundidad desde la cámara del viewmodel
    if (d < 0.02 || d > ARM_CLEAR_DEPTH) continue;
    if (Math.abs(x) <= d * tan * aspect + FORE_R && Math.abs(y) <= d * tan + FORE_R) return true;
  }
  return false;
}

/** IK de dos huesos con estiramiento limitado: devuelve la muñeca alcanzada, el codo y el estirado. */
export function solveArm2(shoulder: THREE.Vector3, target: THREE.Vector3, pole: THREE.Vector3): { wrist: THREE.Vector3; elbow: THREE.Vector3; stretch: number } {
  const a0 = ARM_V2_LENGTHS.upper, b0 = ARM_V2_LENGTHS.fore;
  const toT = target.clone().sub(shoulder), d = toT.length();
  const dir = d > 1e-6 ? toT.clone().divideScalar(d) : new THREE.Vector3(0, 0, -1);
  const natural = a0 + b0;
  // Dentro de alcance: sin estirar (el IK llega exacto). Fuera: estira hasta el 4 % y si aún no llega, la mano se
  // queda donde puede (el arma no se mueve).
  const stretch = d > natural ? Math.min(d / natural, 1 + ARM_V2_STRETCH) : 1;
  const a = a0 * stretch, b = b0 * stretch;
  const wrist = shoulder.clone().addScaledVector(dir, Math.min(d, (a + b) * 0.999));
  const elbow = solveTwoBone(shoulder, wrist, a, b, pole);
  return { wrist, elbow, stretch };
}

/** Límites de la muñeca respecto al antebrazo: flexión/extensión ±55°, desviación ±35°. */
export const WRIST_FLEX = THREE.MathUtils.degToRad(55);
export const WRIST_DEV = THREE.MathUtils.degToRad(35);

/** Ángulos de la muñeca de `rel` (mano respecto al antebrazo): flexión sobre X, desviación sobre Z, giro sobre Y. */
export function wristAngles(rel: THREE.Quaternion): { flex: number; dev: number; twist: number } {
  const q = rel.clone().normalize();
  const tw = new THREE.Quaternion(0, q.y, 0, q.w);
  if (tw.lengthSq() < 1e-12) tw.set(0, 0, 0, 1); else tw.normalize();
  let twist = 2 * Math.atan2(tw.y, tw.w);
  if (twist > Math.PI) twist -= 2 * Math.PI; else if (twist < -Math.PI) twist += 2 * Math.PI;
  const swing = tw.clone().invert().multiply(q);
  const len = Math.hypot(swing.x, swing.z);
  const theta = 2 * Math.atan2(len, swing.w);
  if (len < 1e-9) return { flex: 0, dev: 0, twist };
  return { flex: theta * swing.x / len, dev: theta * swing.z / len, twist };
}

/** Limita una muñeca a sus ángulos (la flexión/desviación que sobra se queda fuera; el giro no se toca). */
export function clampWrist(rel: THREE.Quaternion): THREE.Quaternion {
  return clampWristTo(rel, WRIST_FLEX, WRIST_DEV);
}

/** Lo mismo con topes propios (encargo 90: el antebrazo de una mano anclada se recorta con los de siempre). */
export function clampWristTo(rel: THREE.Quaternion, flexMax: number, devMax: number): THREE.Quaternion {
  const { flex, dev, twist } = wristAngles(rel);
  const f = THREE.MathUtils.clamp(flex, -flexMax, flexMax);
  const d = THREE.MathUtils.clamp(dev, -devMax, devMax);
  const len = Math.hypot(f, d);
  const swing = len < 1e-9 ? new THREE.Quaternion() : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(f / len, 0, d / len), len);
  return new THREE.Quaternion().setFromAxisAngle(Y, twist).multiply(swing);
}

/** Flexión que puede llegar a pasar la muñeca de una mano anclada cuando la zona próxima de la cámara se lo exige (encargo 90). */
export const WRIST_FLEX_RELAX = THREE.MathUtils.degToRad(75);

/** Marco del hueso: +Y a lo largo del hueso (hacia el hijo) y +X = eje de codo (normal al plano de flexión). */
function boneFrame(bend: THREE.Vector3, along: THREE.Vector3): THREE.Quaternion {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(bend, along, new THREE.Vector3().crossVectors(bend, along)));
}

/** Marco de un antebrazo que apunta a `f` con cualquier eje de codo perpendicular (los ángulos de muñeca no dependen del giro sobre su eje). */
function forearmFrame(f: THREE.Vector3): THREE.Quaternion {
  const u = f.clone().normalize();
  let bend = new THREE.Vector3().crossVectors(Math.abs(u.y) < 0.9 ? Y : X_AXIS, u);
  if (bend.lengthSq() < 1e-8) bend.crossVectors(X_AXIS, u);
  return boneFrame(bend.normalize(), u);
}

/**
 * Dirección del antebrazo (codo→muñeca) más cercana a `f` cuya muñeca respecto a la mano cabe en sus límites: se recorta
 * el ANTEBRAZO, no la mano (encargo 90). `W_h` es el marco pedido para el hueso `hand`; la muñeca de la dirección
 * devuelta es la de `f` con flexión/desviación recortadas (el giro no se toca).
 */
export function forearmWithinWrist(f: THREE.Vector3, W_h: THREE.Quaternion, flexMax = WRIST_FLEX, devMax = WRIST_DEV): THREE.Vector3 {
  const rel = forearmFrame(f).invert().multiply(W_h);
  return Y.clone().applyQuaternion(W_h.clone().multiply(clampWristTo(rel, flexMax, devMax).invert()));
}

/** Ángulos de muñeca de un antebrazo que apunta a `f` respecto a la mano `W_h` (solo dependen de hacia dónde apunta). */
export function forearmWristAngles(f: THREE.Vector3, W_h: THREE.Quaternion): { flex: number; dev: number; twist: number } {
  return wristAngles(forearmFrame(f).invert().multiply(W_h));
}

const ARM_V2_URL = { right: "./equipo3d/brazo_v2_R.glb", left: "./equipo3d/brazo_v2_L.glb" } as const;
const ARM_V2_NEED = ["root", "upper", "fore", "fore_twist", "hand",
  ...["index", "middle", "ring", "pinky"].flatMap((d) => [1, 2, 3].map((k) => `${d}_${k}`)),
  ...[1, 2, 3].map((k) => `thumb_${k}`)];

/** Lo que vale 1 en `brazo_v2_color.webp` (tools/lib/hornear-brazos.mjs, GANANCIA): el color cerrado del material se multiplica por esto. */
const ARM_TEX_GAIN = 2.2;
let armTex: Promise<{ map: THREE.Texture; normalMap: THREE.Texture } | null> | null = null;
/** Viste el guante y la manga con sus texturas (costuras, cuero, correa, pliegues). Sin ellas queda el color liso. */
export function dressArm(m: THREE.Mesh) {
  if (typeof document === "undefined") return; // (pruebas sin navegador)
  armTex ??= (async () => {
    try {
      const L = new THREE.TextureLoader(), trae = (k: string, n = 0): Promise<THREE.Texture> => L.loadAsync(`./equipo3d/brazo_v2_${k}.webp`).catch((e) => { if (n > 4) throw e; return new Promise((q) => setTimeout(q, 700 * (n + 1))).then(() => trae(k, n + 1)); }), [map, normalMap] = await Promise.all(["color", "normal"].map((k) => trae(k)));
      map.colorSpace = THREE.SRGBColorSpace; for (const t of [map, normalMap]) { t.flipY = false; t.anisotropy = 4; }
      return { map, normalMap };
    } catch { return null; }
  })();
  if ((m.material as THREE.Material).name === "pantalla") { m.material = screenMat; return; } // (el cristal del reloj: watch.ts)
  for (const x of ([] as THREE.Material[]).concat(m.material) as THREE.MeshStandardMaterial[]) if (x.name === "guante" || x.name === "manga" || x.name === "refuerzo" || x.name === "parche") void armTex.then((t) => {
    if (!t || x.map) return;
    x.map = t.map; x.normalMap = t.normalMap; x.color.multiplyScalar(ARM_TEX_GAIN); x.needsUpdate = true;
  });
}

let v2tpl: Promise<{ right: THREE.Group | null; left: THREE.Group | null }> | null = null;
function loadV2Templates() {
  v2tpl ??= (async () => {
    const one = async (url: string): Promise<THREE.Group | null> => {
      try {
        const L = new GLTFLoader(), g = await L.loadAsync(url).catch(() => new Promise((r) => setTimeout(r, 800)).then(() => L.loadAsync(url))); // (un corte de red no deja los brazos de respaldo)
        const scene = g.scene as THREE.Group;
        scene.updateMatrixWorld(true);
        for (const n of ARM_V2_NEED) if (!scene.getObjectByName(n)) return null;
        scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) dressArm(o as THREE.Mesh); });
        return scene;
      } catch { return null; }
    };
    return { right: await one(ARM_V2_URL.right), left: await one(ARM_V2_URL.left) };
  })();
  return v2tpl;
}
let v2ready: { right: THREE.Group | null; left: THREE.Group | null } | null = null;
/** Plantillas v2 si ya están cargadas (null: todavía no, o fallaron → respaldo v1). */
export function armV2Now() { return v2ready; }
/** Plantillas v2 cuando carguen (nulls si fallan: se queda el respaldo v1). */
export async function armV2Ready() { const x = await loadV2Templates(); if (!x.right || !x.left) v2tpl = null; /* (a la próxima, otra vez) */ return (v2ready = x); }

/** Reparto del cierre por falange (0,45/0,35/0,20 del encargo 67) y topes por junta (nada de dedos que se clavan). */
const FINGER_W = [0.45, 0.35, 0.2], FINGER_TOTAL = 2.6, FINGER_MAX = [1.6, 1.75, 1.2];

/** Mano v2 sobre el esqueleto: los dedos reciben los mismos cierres que la v1 (encargo 68 hará el agarre real). */
/** Recorrido real de cada articulación (rad): más allá, la malla se pliega y el dedo se ve roto. */
const FLEX_DEDO: [number, number][] = [[-0.25, 1.5], [-0.05, 1.6], [-0.05, 1.15]];
// (encargo 09, 16-12: dedos legibles) El guante `brazo_v2_*.glb` (.delegaciones/blender/equipo/brazos_v2.py) mide
//  26,2 / 26,8 / 25,0 / 22,2 mm de dedo sobre nudillos a 22,3 mm de paso: 100 mm de dedos para 67 mm de fila, o sea
//  4 mm de solape por construction. Al cerrar el puno sobre una empuenadeura la silueta no dejaba leer los dedos y
//  salia un bloque sin forma (lo marco el jugador). Se aplana cada dedo por su eje de nudillos (-X del hueso de la
//  falange 1, medido con tools/capture/vmagarre2.mjs: el dedo crece en Y y el vecino cae en X), no por el de
//  grueso: asi conserva el bulto que rodea el arma y solo se separa en pantalla. Con 0,78 los dedos quedan a
//  19,6 / 20,1 / 18,3 / 17,3 mm, o sea 2-5 mm de hueco entre tubos (1-4 px a 1024). Los tubos de colision del
//  agarre usan la escala maxima de eje, que sigue en 1: la malla queda mas fina que su volumen de referencia,
//  nunca mas gorda, asi que no puede meterse dentro del arma ni alterar el contacto medido. Juicio visual:
//  tools/capture/vmdedos.mjs (valles de luminancia en la fila de nudillos).
// (22/12) La malla nueva (tools/brazos-fp.mjs) ya trae los dedos separados (1,5 mm de aire): solo queda un pelo de holgura.
const FINGER_FLAT = 0.94;
const lim = (v: number, [a, b]: readonly number[]) => Math.min(b, Math.max(a, v));
/** Tope de abduccion del MCP (plano de la palma) y separacion del indice libre: continua en 0,4 rad (sin salto) y sobregiro acotado sobre el angulo natural del agarre (18-12). */
export const ABD_MAX = 1.2;
export function splayLibre(raw: number): number {
  const extra = Math.sign(raw) * 0.45 * Math.max(0, Math.abs(raw) - 0.4);
  return lim(raw + extra, [-1.1, 1.1]);
}
export class HandV2 {
  /** Pivotes [dedo 0-3][falange 0-2] (índice … meñique). */
  readonly fingers: THREE.Bone[][] = [];
  /** Pivotes del pulgar (3 falanges). */
  readonly thumb: THREE.Bone[] = [];
  private readonly rest = new Map<THREE.Object3D, THREE.Quaternion>();
  private cur: Curl = { fingers: [0.5, 0.5, 0.5, 0.5], thumb: 0.3 };
  /** Ángulos por falange suavizados (agarre por geometría, encargo 68). */
  private curPhal: number[][] = [];
  private curThumbPhal: number[] = [];
  private readonly thumbRestP = new THREE.Vector3();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  constructor(private readonly scene: THREE.Object3D, bones: Record<string, THREE.Bone>, readonly side: 1 | -1) {
    for (const name of ["index", "middle", "ring", "pinky"]) this.fingers.push([1, 2, 3].map((k) => bones[`${name}_${k}`]));
    this.thumb = [1, 2, 3].map((k) => bones[`thumb_${k}`]);
    for (const b of [...this.fingers.flat(), ...this.thumb]) this.rest.set(b, b.quaternion.clone());
    this.thumbRestP.copy(this.thumb[0].position);
    for (const ch of this.fingers) { const b0 = ch[0]; if (b0.userData.dedoPlano === undefined) b0.userData.dedoPlano = b0.scale.x; b0.scale.x = b0.userData.dedoPlano * FINGER_FLAT; } // (idempotente: aplana la malla, no los radios de `resolveGrip`)
    this.curPhal = this.fingers.map((ch, f) => [...ch.map((_, k) => Math.min(this.cur.fingers[f] * FINGER_TOTAL * FINGER_W[k], FINGER_MAX[k])), 0]);
    this.curThumbPhal = [0, 0, 0, 0];
  }
  /** Malla de la mano y su antebrazo (para que la otra mano la rodee). */
  get skin(): THREE.Object3D { return this.scene; }
  private poseFinger(ch: THREE.Bone[], ang: number[]) {
    for (let k = 0; k < 3; k++) ch[k].quaternion.copy(this.rest.get(ch[k])!).multiply(qx(lim(ang[k], FLEX_DEDO[k]))); // (positivo sobre X local = hacia la palma)
    if (ang[3]) ch[0].quaternion.copy(this.rest.get(ch[0])!).multiply(qz(lim(ang[3], [-ABD_MAX, ABD_MAX]))).multiply(qx(lim(ang[0], FLEX_DEDO[0]))); // (91e: abre o cierra el dedo en el plano de la palma; 17-12: tope ±1,2 para el índice libre bien abierto)
  }
  /** Pulgar: oposición (Z local; en la izquierda el giro se invierte) y flexión de las falanges (X local). */
  private poseThumb(c: number, turn: number, swing: number, phal?: number[], base?: readonly [number, number, number, number]) {
    const opp = phal ? phal[0] : (c * 1.15 + turn * 0.8) * this.side;
    this.thumb[0].quaternion.copy(this.rest.get(this.thumb[0])!); if (base) this.thumb[0].quaternion.multiply(new THREE.Quaternion(...base)); this.thumb[0].quaternion.multiply(qz(lim(opp, [-1.1, 1.1])));
    if (phal?.[3]) this.thumb[0].quaternion.multiply(qx(phal[3])); // (91e: separación de la palma, para rodear por fuera)
    // (puños, con `base`: el pulgar se pliega del todo sobre los dedos; 60° y 80° como un pulgar real)
    this.thumb[1].quaternion.copy(this.rest.get(this.thumb[1])!).multiply(qx(lim((phal?.[1] ?? c * 0.85) + swing * 0.45, [-0.25, base ? 1.05 : 0.95])));
    this.thumb[2].quaternion.copy(this.rest.get(this.thumb[2])!).multiply(qx(lim(phal?.[2] ?? c * 0.5, [-0.2, base ? 1.4 : 1.05])));
  }
  /** Cierre suavizado hacia la pose (igual que v1). */
  setCurl(p: HandPose, k: number) {
    for (let f = 0; f < 4; f++) this.cur.fingers[f] += (p.curl.fingers[f] - this.cur.fingers[f]) * k;
    this.cur.thumb += (p.curl.thumb - this.cur.thumb) * k;
    for (let f = 0; f < 4; f++) {
      const ch = this.fingers[f];
      for (let j = 0; j < 4; j++) {
        const tgt = p.curl.phal?.[f]?.[j] ?? (j === 3 ? 0 : Math.min(this.cur.fingers[f] * FINGER_TOTAL * FINGER_W[j], FINGER_MAX[j]));
        this.curPhal[f][j] += (tgt - this.curPhal[f][j]) * k;
      }
      this.poseFinger(ch, this.curPhal[f]);
    }
    for (let j = 0; j < 4; j++) {
      const tgt = p.curl.thumbPhal?.[j] ?? (j === 3 ? 0 : undefined);
      if (tgt !== undefined) this.curThumbPhal[j] += (tgt - this.curThumbPhal[j]) * k;
    }
    const sh = p.curl.thumbShift;
    this.thumb[0].position.copy(this.thumbRestP); if (sh) this.thumb[0].position.add(this.a.set(sh[0] * this.side, sh[1], sh[2]));
    this.poseThumb(this.cur.thumb, p.thumbTurn ?? 0, p.thumbSwing ?? 0, p.curl.thumbPhal ? this.curThumbPhal : undefined, p.curl.thumbBase);
  }
  /** Sondas de las falanges media y distal de un dedo (aproximadas con las cabezas de los huesos: sin geometría). */
  private probes(ch: THREE.Bone[]) {
    ch[1].getWorldPosition(this.a); ch[2].getWorldPosition(this.b);
    const mid = this.a.clone().add(this.b).multiplyScalar(0.5);
    const dir = this.b.clone().sub(this.a), len = dir.length() || 0.02;
    const tip = this.b.clone().addScaledVector(dir.normalize(), len * 0.395);
    return [mid, tip];
  }
  /**
   * Cierre de cada dedo que deja sus falanges media y distal apoyadas en una superficie (`dist`: distancia en metros
   * desde un punto del mundo a la empuñadura). Igual que la v1: prueba cierres y se queda con el que las deja a ~8 mm.
   */
  fitCurls(dist: (p: THREE.Vector3) => number): number[] {
    const out: number[] = [];
    for (let f = 0; f < 4; f++) {
      const ch = this.fingers[f];
      let best = this.cur.fingers[f], bestCost = Infinity;
      for (let c = 0.3; c <= 1.75; c += 0.05) {
        this.poseFinger(ch, [0, 1, 2].map((k) => Math.min(c * FINGER_TOTAL * FINGER_W[k], FINGER_MAX[k])));
        this.scene.updateMatrixWorld(true);
        const [mid, tip] = this.probes(ch);
        const dm = dist(mid), dd = dist(tip);
        const cost = Math.abs(dm - 0.008) + Math.abs(dd - 0.008) * 1.3 + (dd < 0.004 ? 0.02 : 0);
        if (cost < bestCost) { bestCost = cost; best = c; }
      }
      out.push(best);
      this.poseFinger(ch, [0, 1, 2].map((k) => Math.min(this.cur.fingers[f] * FINGER_TOTAL * FINGER_W[k], FINGER_MAX[k])));
    }
    // Pulgar: el mayor cierre con el que ninguna de sus dos falanges entra en la empuñadura
    let tBest = 0;
    const v = new THREE.Vector3();
    for (let c = 0; c <= 1.2; c += 0.05) {
      this.poseThumb(c, 0, 0);
      this.scene.updateMatrixWorld(true);
      const d0 = dist(this.thumb[1].getWorldPosition(v)), d1 = dist(this.thumb[2].getWorldPosition(v));
      if (Math.min(d0, d1) < 0.009) break;
      tBest = c;
    }
    out.push(tBest);
    this.poseThumb(this.cur.thumb, 0, 0);
    return out;
  }
  /** Puntas de las falanges de un dedo: las cabezas de los huesos y la punta extrapolada de la distal. */
  private tipWorlds(ch: THREE.Bone[], out: THREE.Vector3[]) {
    ch[1].getWorldPosition(out[0]); ch[2].getWorldPosition(out[1]);
    const dir = out[1].clone().sub(out[0]), len = dir.length() || 0.02;
    out[2].copy(out[1]).addScaledVector(dir.normalize(), len * 0.79);
    return out;
  }
  /**
   * Agarre por geometría (encargo 68): con la mano ya puesta en su marco, cierra cada falange hasta apoyar su punta
   * en la superficie (`dist`: distancia firmada al arma, negativa = dentro) y busca el pulgar en oposición al otro
   * lado. Devuelve los ángulos por falange para `Curl.phal`/`thumbPhal`.
   */
  fitGrip(dist: (p: THREE.Vector3) => number, touch = 0.006): GripFit {
    this.scene.updateMatrixWorld(true);
    const tips = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const phal: (number[] | undefined)[] = [];
    for (let f = 0; f < 4; f++) {
      const ch = this.fingers[f];
      const saved = ch.map((b) => b.quaternion.clone());
      const ang = fitPhalanges(
        (a) => { this.poseFinger(ch, a); this.scene.updateMatrixWorld(true); },
        (k, out) => { this.tipWorlds(ch, tips); return out.copy(tips[k]); },
        dist, GRIP_MAX_ANG, touch);
      for (let k = 0; k < 3; k++) ch[k].quaternion.copy(saved[k]);
      phal.push(ang);
    }
    this.scene.updateMatrixWorld(true);
    // Pulgar: oposición (giro del primer tramo) y cierre de sus falanges; el mayor giro que rodea sin entrar
    const tTips = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const savedT = this.thumb.map((t) => t.quaternion.clone());
    let thumbPhal = [0, 0, 0], thumbTurn = 0, bestScore = Infinity;
    for (const turn of [1.4, 1.05, 0.7, 0.35, 0]) {
      this.thumb[0].quaternion.copy(this.rest.get(this.thumb[0])!).multiply(qz(turn * 0.8 * this.side));
      this.scene.updateMatrixWorld(true);
      const ang = fitPhalanges(
        (a) => {
          this.thumb[1].quaternion.copy(this.rest.get(this.thumb[1])!).multiply(qx(a[0]));
          this.thumb[2].quaternion.copy(this.rest.get(this.thumb[2])!).multiply(qx(a[1]));
          this.scene.updateMatrixWorld(true);
        },
        (k, out) => { this.thumbTips(tTips); return out.copy(tTips[k + 1]); },
        dist, GRIP_THUMB_MAX.slice(1, 3), touch);
      this.thumbTips(tTips);
      let dMax = -Infinity, dMin = Infinity;
      for (const t of [tTips[1], tTips[2]]) { const d = dist(t); dMax = Math.max(dMax, d); dMin = Math.min(dMin, d); }
      const score = dMin < -0.002 ? 1 + -dMin : Math.abs(dMax - touch);
      if (score < bestScore - 1e-6) { bestScore = score; thumbPhal = [turn * 0.8 * this.side, ang[0], ang[1]]; thumbTurn = turn; }
    }
    for (let k = 0; k < 3; k++) this.thumb[k].quaternion.copy(savedT[k]);
    return { phal, thumbPhal, thumbTurn };
  }
  /** Ángulos por falange de un cierre (los mismos que aplica `setCurl`). */
  private wantOf(c: Curl, f: number): number[] {
    return [0, 1, 2].map((j) => c.phal?.[f]?.[j] ?? Math.min(c.fingers[f] * FINGER_TOTAL * FINGER_W[j], FINGER_MAX[j]));
  }
  /** Muestras del eje de un dedo tal como está puesto, en el espacio de `toM` (matriz de la mano; sin tocar la escena). */
  private chainPts(ch: THREE.Bone[], toM: THREE.Matrix4, thumb: boolean): number[] {
    const q = ch[0].quaternion.clone(), p = [ch[0].position.clone()];
    p.push(ch[1].position.clone().applyQuaternion(q).add(p[0]));
    p.push(ch[2].position.clone().applyQuaternion(q.multiply(ch[1].quaternion)).add(p[1]));
    for (const v of p) v.applyMatrix4(toM);
    const d = p[2].clone().sub(p[1]), out: number[] = [];
    const add = (a: THREE.Vector3, b: THREE.Vector3, ts: number[]) => { for (const t of ts) out.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); };
    add(p[0], p[1], thumb ? [0.55, 0.8] : [0.35, 0.6, 0.85]);
    add(p[1], p[2], [0.1, 0.4, 0.7]);
    add(p[2], p[2].clone().add(d), [0.05, 0.28, 0.5]);
    return out;
  }
  /**
   * Agarre sin atravesar (91e): con la mano ya puesta, busca para cada dedo el cierre más parecido al pedido que rodea
   * `solid` (el arma y, si la hay, la otra mano; espacio de `inv`: +X boca, +Z derecha) sin meterse dentro, moviendo y
   * girando la mano lo justo. `pivot` es el centro de la palma; `free`, dedos que no tienen que apoyarse (índice recto
   * fuera del gatillo, que se alinea con el cañón); se calcula a trozos (un `yield` por tanteo) para no frenar el juego; `thumbSide`, lado por el que debe acabar el pulgar (−1 izquierda).
   */
  *resolveGrip(solid: GripSolid, inv: THREE.Matrix4, pivot: THREE.Vector3, curl: Curl, thumbTurn: number, o: { free?: readonly number[]; thumbSide?: number; thumbTop?: number; wide?: boolean; /** Culata ancha (escopeta): el pulgar va a lo largo, de su lado, y el índice recto pegado al arma. */ along?: boolean; trigger?: boolean; /** Dónde va la yema del índice (espacio del arma, m): el gatillo. */ pull?: THREE.Vector3; /** Lado del arma (−1 izquierda, 1 derecha) al que tienen que llegar las yemas de los dedos que agarran, y a cuánto del plano medio (m). */ tips?: { side: 1 | -1; at: number }; seed?: GripResolved } = {}): Generator<void, GripResolved> {
    const bone = this.fingers[0][0].parent!;
    bone.updateWorldMatrix(true, true);
    const toM = inv.clone().multiply(bone.matrixWorld), scale = toM.getMaxScaleOnAxis();
    const axis = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).transformDirection(toM);
    const outV = axis(0, 0, -1), fwd = axis(0, 1, 0), lat = axis(1, 0, 0);
    const jobs: ChainJob[] = [];
    // Palma: no se hunde, ni se separa sin necesidad. (A5 26-12: el peso 0,12 dejaba la separación de la palma
    //  ~12,5× por debajo de los sesgos de yemas/pulgar con los que negocia —poseCost (gripclear.ts:235) solo cobra
    //  contacto en la mitad distal: 4 de los 9 puntos; separar 14 mm costaba 4×1,68=6,7 frente a 4×21=84 con 1,5—,
    //  y el resultado dependía de la pose de partida: 18 pistolas flotaban >1,5 cm de forma intermitente. Coste de
    //  separación a 14 mm = 0,6·g² → la palma prefiere hundirse ~5,9 mm antes que separarse (con 0,8 serían ~4,3 mm,
    //  probado: volvían 3/21 armas >1,5 cm y z-pistol-02 salía 2/3 reps con la mano fuera).)
    const palm: number[] = [];
    for (const x of [-0.022, 0, 0.022]) for (const y of [0.03, 0.055, 0.08]) palm.push(...new THREE.Vector3(x, y, 0).applyMatrix4(toM).toArray());
    jobs.push({ poses: [{ ang: [], pts: palm }], want: [], radius: 0.0095 * scale, contact: 1.5, stray: 0 });
    for (let f = 0; f < 4; f++) {
      const ch = this.fingers[f], poses: ChainPose[] = [];
      const loose = !!o.free?.includes(f);
      // Índice recto: hacia la boca (la empuñadura va inclinada y, siguiendo la mano, apuntaba al suelo)
      const raw = Math.atan2(-lat.x, fwd.x); // (17-12: si el índice libre ya se separa >0,4 rad, suma un 45% de ese exceso; sobregiro acotado y continuo en 0,4)
      const splay = loose ? splayLibre(raw) : 0, pull = o.trigger && f === 0 ? o.pull : undefined, sube = splayLibre(raw * 1.15);
      const want = [...(loose ? [0.12, 0.12, 0.1] : o.seed?.phal[f] ?? this.wantOf(curl, f)).slice(0, 3), splay];
      for (let a = loose ? -0.15 : 0; a <= (loose ? 0.6 : 1.6); a += loose ? 0.09 : 0.12) {
        const held = ch.map((b) => b.quaternion.clone());
        for (let b = 0; b <= (loose ? 0.5 : 1.75); b += 0.14) for (const r of [0.35, 0.6, 0.9]) for (const q of loose ? [splay, splay * 0.5] : pull ? [sube, sube * 0.6, sube * 0.25] : [0]) {
        const ang = [a, b, Math.min(b * r, 1.2), q];
        this.poseFinger(ch, ang);
        poses.push({ ang, pts: this.chainPts(ch, toM, false) });
        }
        ch.forEach((b, k) => b.quaternion.copy(held[k])); // (la mano se ve: nunca se deja a medias entre fotogramas)
        yield;
      }
      jobs.push({ poses, want, radius: (pull ? 0.0065 : 0.0085) * scale, contact: loose ? (o.along ? 1.2 : 0) : pull ? 0 : 0.5, stray: loose ? (o.along ? 4 : 12) : pull ? 0.6 : 3, follow: f > 0 && !o.free?.includes(f - 1) && !(o.trigger && f === 1) ? 9 : 0,
        bias: pull ? (x, y, z) => Math.hypot(x - pull.x, (y - pull.y) * 1.4, z - pull.z) * 1600 : loose || (o.trigger && f === 0) || (!o.wide && !o.tips) ? undefined
          : (_x, y, z) => (o.wide ? Math.max(0, y - (o.thumbTop ?? 9)) * 2200 : 0) + (o.tips ? Math.max(0, o.tips.at - z * o.tips.side) * 1600 : 0) });
    }
    {
      const ch = this.thumb, poses: ChainPose[] = [];
      const tp = o.seed?.thumbPhal ?? curl.thumbPhal, want = [tp?.[0] ?? (curl.thumb * 1.15 + thumbTurn * 0.8) * this.side, tp?.[1] ?? curl.thumb * 0.85, tp?.[2] ?? curl.thumb * 0.5, tp?.[3] ?? 0];
      for (let t = -0.6; t <= 1.5; t += 0.15) {
        const held = ch.map((b) => b.quaternion.clone());
        for (const abd of [-0.6, -0.4, -0.2, 0, 0.2, 0.4]) for (const a of [-0.2, 0, 0.25, 0.5, 0.8]) for (const b of [0, 0.3, 0.6, 0.9]) {
        const ang = [t * this.side, a, b, abd];
        this.poseThumb(0, 0, 0, ang);
        poses.push({ ang, pts: this.chainPts(ch, toM, true) });
        }
        ch.forEach((b, k) => b.quaternion.copy(held[k]));
        yield;
      }
      const ts = o.thumbSide;
      jobs.push({ poses, want, radius: 0.0088 * scale, contact: 0.8, stray: 4,
        bias: o.along ? (x, _y, z) => Math.max(0, -z * 1000) * 0.8 - Math.max(0, x - pivot.x) * 250 : ts ? (x, y, z) => (o.wide ? 0 : Math.max(0, 8 - z * ts * 1000) * 3 + Math.max(0, z * ts * 1000 - 22) * 4 - Math.max(-0.02, Math.min(0.05, x - pivot.x)) * 200) + Math.max(0, y - (o.thumbTop ?? 9)) * 2200
          // (fp-dedos) Apoyo bajo el guardamanos: el pulgar no sube por encima del lomo (salía como un cuerno).
          : o.thumbTop !== undefined ? supportThumbBias(o.thumbTop) : undefined });
    }
    // Movimiento de la mano: hacia fuera de la palma, a lo largo de los dedos, de lado a lado y girando alrededor del
    // agarre (los dedos hacia dentro: la horquilla del pulgar pasa detrás de la empuñadura)
    const yawAxis = new THREE.Vector3().crossVectors(fwd, outV.clone().negate()).normalize();
    const back = new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z);
    let best = { cost: Infinity, pick: [] as ChainPose[], v: [0, 0, 0, 0], off: new THREE.Vector3(), rot: new THREE.Quaternion() };
    const tryAt = (v: number[], skip = 1) => {
      const off = outV.clone().multiplyScalar(v[0]).addScaledVector(fwd, v[1]).addScaledVector(lat, v[2]);
      const rot = new THREE.Quaternion().setFromAxisAngle(yawAxis, v[3]);
      const m = new THREE.Matrix4().compose(pivot.clone().add(off), rot, new THREE.Vector3(1, 1, 1)).multiply(back);
      const pen = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2] * (o.thumbSide && !o.wide ? 0.4 : 1)) * (o.wide ? 3e4 : 9e4) + v[3] * v[3] * 40;
      if (pen >= best.cost) return;
      const r = bestPoses(solid, jobs, m.elements, best.cost - pen, skip);
      if (r.pick.length === jobs.length) best = { cost: r.cost + pen, pick: r.pick, v, off, rot };
    };
    tryAt([0, 0, 0, 0], 3);
    if (o.seed) tryAt(o.seed.v, 3);
    if (o.wide) for (const a of [0.012, 0.024, 0.036]) for (const b of [0, -0.016, 0.016]) for (const l of [0, -0.016, 0.016]) for (const y of [0, 0.35, -0.35]) { tryAt([a, b, l, y], 5); yield; }
    else for (const a of [0, 0.007, 0.014]) for (const b of [0, -0.01, -0.02, 0.01]) for (const y of [0, 0.25, 0.5]) if (a || b || y) { tryAt([a, b, 0, y], 3); yield; }
    // (armas cortas: también más arriba o más abajo en la empuñadura, para que el pulgar vaya hacia delante)
    if (o.thumbSide && !o.wide) for (const l of [0.012, -0.012]) for (const a of [0, 0.007]) for (const b of [0, -0.012]) for (const y of [0, 0.25]) { tryAt([a, b, l, y], 3); yield; }
    best.cost = Infinity; tryAt(best.v);
    for (const st of [1, 0.5]) for (let it = 0; it < 2; it++) for (const [d, s] of [[0, 0.005], [1, 0.006], [2, 0.006], [3, 0.14]] as const) for (const sg of [1, -1]) {
      const v = best.v.slice(); v[d] += s * st * sg; tryAt(v); yield;
    }
    // (02/12: si ninguna postura entra —la ametralladora EA-6—, la mano se queda con su cierre nominal; antes
    //  `pick[4]` no existía y el juego se rompía al equiparla)
    if (best.pick.length < jobs.length) {
      const tp = curl.thumbPhal;
      return { phal: [0, 1, 2, 3].map((f) => [...this.wantOf(curl, f).slice(0, 3), 0]), thumbPhal: [tp?.[0] ?? (curl.thumb * 1.15 + thumbTurn * 0.8) * this.side, tp?.[1] ?? curl.thumb * 0.85, tp?.[2] ?? curl.thumb * 0.5, tp?.[3] ?? 0], offset: new THREE.Vector3(), rot: new THREE.Quaternion(), v: [0, 0, 0, 0], cost: Infinity };
    }
    const final = new THREE.Matrix4().compose(pivot.clone().add(best.off), best.rot, new THREE.Vector3(1, 1, 1)).multiply(back);
    ajustarDedos(solid, jobs, best.pick, final.elements);
    const pick = best.pick.slice(1);
    return { phal: pick.slice(0, 4).map((p) => p.ang), thumbPhal: pick[4].ang, offset: best.off, rot: best.rot, v: best.v, cost: best.cost };
  }
  /** Punto de la pinza (mundo): entre la yema del pulgar y las del índice y el corazón. */
  pinch(out: THREE.Vector3): boolean {
    const t = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], f = [new THREE.Vector3(), new THREE.Vector3()];
    this.scene.updateWorldMatrix(true, true); for (const k of [1, 0]) f[k].copy(this.tipWorlds(this.fingers[k], t)[2]);
    this.thumbTips(t);
    out.copy(f[0]).lerp(f[1], 0.35).lerp(t[2], 0.45); return Number.isFinite(out.x);
  }
  /** Puntas de las falanges del pulgar (cabezas de los huesos y punta extrapolada de la distal). */
  private thumbTips(out: THREE.Vector3[]) {
    this.thumb[1].getWorldPosition(out[0]); this.thumb[2].getWorldPosition(out[1]);
    const dir = out[1].clone().sub(out[0]), len = dir.length() || 0.02;
    out[2].copy(out[1]).addScaledVector(dir.normalize(), len * 0.79);
    return out;
  }
}

/** (fp-dedos) Coste de la punta del pulgar de apoyo por encima de `top` (espacio del arma, m): 2,2 por mm, como el tope
 *  del pulgar de las armas cortas. */
export function supportThumbBias(top: number): (x: number, y: number, z: number) => number {
  return (_x, y) => Math.max(0, y - top) * 2200;
}

const qx = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);
const qz = (a: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);

/** Brazo v2: esqueleto del GLB con IK de dos huesos real, límite de muñeca y `fore_twist` al 50 % del giro. */
class ArmV2 {
  readonly hand: HandV2;
  private readonly scene: THREE.Object3D;
  private readonly b: Record<string, THREE.Bone> = {};
  private readonly rootRestQ = new THREE.Quaternion();
  private readonly handRestQ = new THREE.Quaternion();
  private readonly twistRestQ = new THREE.Quaternion();
  private readonly foreRestP = new THREE.Vector3();
  private readonly twistRestP = new THREE.Vector3();
  private readonly handRestP = new THREE.Vector3();
  private first = true;
  /** Mezcla temporal entre el IK de siempre y la mano anclada (90): entrar en una recarga/gesto no da un salto. */
  private anchorBlend = 0;
  /** (encargo 68e) Retirada condicional de la mano de apoyo al apuntar, suavizada (solo lado izquierdo). */
  private withdraw = 0;
  constructor(parent: THREE.Object3D, readonly side: 1 | -1, tpl: THREE.Group) {
    this.scene = skeletonClone(tpl);
    parent.add(this.scene);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if ((o as THREE.Bone).isBone) this.b[o.name] = o as THREE.Bone;
      if (m.isMesh) { m.renderOrder = 9; m.castShadow = false; m.frustumCulled = false; }
    });
    // Reposo (espacio del armature) leído del propio GLB: nada de geometría concreta, solo el esqueleto
    const sceneQ = (o: THREE.Object3D, stop: THREE.Object3D) => {
      const q = o.quaternion.clone();
      for (let p = o.parent; p && p !== stop; p = p.parent) q.premultiply(p.quaternion);
      return q;
    };
    this.rootRestQ.copy(sceneQ(this.b.root, this.scene));
    this.handRestQ.copy(sceneQ(this.b.hand, this.scene)); // marco del hueso `hand` en reposo = marco de la mano
    this.twistRestQ.copy(this.b.fore_twist.quaternion);
    this.foreRestP.copy(this.b.fore.position);
    this.twistRestP.copy(this.b.fore_twist.position);
    this.handRestP.copy(this.b.hand.position);
    this.hand = new HandV2(this.scene, this.b, side);
  }
  dispose() { this.scene.parent?.remove(this.scene); }
  /** Eje del antebrazo (codo -> muneca) del ultimo fotograma resuelto. */
  readonly foreAxis = new THREE.Vector3();
  set(shoulder: THREE.Vector3, p: HandPose, pole: THREE.Vector3, dt: number, ads = 0) {
    const k = this.first ? 1 : Math.min(1, dt * 16);
    const kw = this.first ? 1 : Math.min(1, dt * 12);
    this.first = false;
    // (encargo 68e) La mano de apoyo se queda en su ancla del guardamanos al apuntar; solo se retira LO JUSTO para
    // salir del cono de la mira (`supportWithdrawal`, con el tope `ADS_SUPPORT_DROP` del 68d). El objetivo se mide
    // sobre la pose en el ancla y se persigue con suavizado: nada de saltos al entrar o salir del cono, ni al bajar
    // el arma. El resto de poses (recargas, gestos) manda sobre la mano y la retirada las sigue si están altas.
    let pose = p;
    if (this.side < 0) {
      // Alcance: si el ancla del guardamanos queda más lejos de lo que llega el brazo (ametralladoras, armas largas),
      // la mano se desliza hacia atrás por el arma (+Z, hacia la cámara) hasta donde llega, en vez de quedarse
      // flotando a palmo y medio del arma con el brazo estirado
      // El apoyo 88 no sale del segmento: gun.ts baja `t` hasta un punto alcanzable y solveArmV2 acerca
      // el hombro solo como respaldo (bombeo y otros anclajes que no se pueden desplazar).
      // (02/12: tampoco la mano ANCLADA a una pieza —empuñadura vertical—: la resuelve `solveArmV2Anchored` adelantando el
      //  hombro; deslizarla la despegaba 10-30 cm de su agarre en cadera)
      if (!p.support && !p.anchored) p = reachBack(p, shoulder);
      pose = p;
      const target = p.support ? 0 : supportWithdrawal(p, shoulder, pole, ads, this.handRestQ);
      this.withdraw += (target - this.withdraw) * kw;
      if (this.withdraw > 1e-4) pose = { ...p, pos: p.pos.clone().add(new THREE.Vector3(0, -this.withdraw, 0)) };
      else this.withdraw = 0;
    }
    // Posiciones y marcos del brazo (IK real, límite de muñeca, hombro/polo de ADS y zona próxima): `solveArmV2`.
    // El anclaje entra y sale mezclado; ya asentado, la mano anclada conserva exactamente el marco pedido.
    const anchorTarget = pose.anchored ? 1 : 0;
    this.anchorBlend += (anchorTarget - this.anchorBlend) * kw;
    if (Math.abs(this.anchorBlend - anchorTarget) < 1e-4) this.anchorBlend = anchorTarget;
    let s: ArmV2Sol;
    if (this.anchorBlend === 0) s = solveArmV2(shoulder, this.side, { ...pose, anchored: false }, pole, ads, this.handRestQ);
    else if (this.anchorBlend === 1) s = solveArmV2Anchored(shoulder, this.side, pose, pole, ads, this.handRestQ);
    else s = blendArmV2(
      solveArmV2(shoulder, this.side, { ...pose, anchored: false }, pole, ads, this.handRestQ),
      solveArmV2Anchored(shoulder, this.side, pose, pole, ads, this.handRestQ), this.anchorBlend);
    this.foreAxis.copy(s.wrist).sub(s.elbow).normalize();
    // Muñeca dentro de sus límites; el giro de la mano sobre el eje del antebrazo se reparte 50/50 con `fore_twist`
    const half = new THREE.Quaternion().setFromAxisAngle(Y, s.ang.twist / 2);
    const twistWorld = s.W_f.clone().multiply(this.twistRestQ).multiply(half);
    this.b.root.position.copy(s.shoulder); // hombro anclado a la cámara: su campana (el corte) no gira con el brazo
    this.b.upper.quaternion.copy(this.rootRestQ).invert().multiply(s.W_u);
    this.b.fore.quaternion.copy(s.W_u).invert().multiply(s.W_f);
    this.b.fore_twist.quaternion.copy(this.twistRestQ).multiply(half);
    this.b.hand.quaternion.copy(twistWorld).invert().multiply(s.W_f.clone().multiply(s.handRel));
    // Estiramiento ≤ 4 %: las articulaciones se separan lo justo (los huesos no pasan de un 4 %)
    this.b.fore.position.copy(this.foreRestP).multiplyScalar(s.stretch);
    this.b.fore_twist.position.copy(this.twistRestP).multiplyScalar(s.stretch);
    this.b.hand.position.copy(this.handRestP).multiplyScalar(s.stretch);
    this.b.hand.scale.setScalar(p.handScale ?? 1); // (los puños de ADS la llevan mayor; el esqueleto no se afina)
    this.hand.setCurl(p, k);
  }
}

/** Solución de un brazo v2 para una mano, en el espacio de la cámara. */
export interface ArmV2Sol {
  /** Hombro (el de reposo, desplazado por el factor de apuntado; en la mano anclada, el que conserva el largo del brazo). */
  shoulder: THREE.Vector3;
  /** Muñeca alcanzada y codo. */
  wrist: THREE.Vector3; elbow: THREE.Vector3; stretch: number;
  /** Marco del hueso del antebrazo y del brazo (lo usa el esqueleto para girar sus huesos). */
  W_f: THREE.Quaternion; W_u: THREE.Quaternion;
  /** Mano respecto al antebrazo y sus ángulos (flexión, desviación, giro). */
  rel: THREE.Quaternion; ang: { flex: number; dev: number; twist: number };
  /** Mano respecto al antebrazo TAL COMO SE APLICA al hueso: recortada a los límites en el camino de siempre (cede la
   *  mano), exacta en la mano anclada (cede el antebrazo, encargo 90). */
  handRel: THREE.Quaternion;
}

/**
 * Resuelve un brazo v2 para una mano: IK de dos huesos real, límite de muñeca (lo que sobra lo absorbe el codo girando
 * sobre el eje hombro-muñeca) y, con el factor de apuntado `ads` (0..1), el hombro baja y se abre y el polo del codo
 * pasa al espacio de la cámara. Si el antebrazo cruza la zona próxima de la cámara dentro del encuadre, el codo se
 * adelanta hasta `ARM_CLEAR_Z` (encargo 68d: nada del brazo a menos de near + 3 cm). `handRestQ` es el marco del hueso
 * `hand` en reposo (leído del GLB). Con `p.anchored` (encargo 90) manda `solveArmV2Anchored`: la mano exacta.
 */
export function solveArmV2(shoulderIn: THREE.Vector3, side: 1 | -1, p: HandPose, pole: THREE.Vector3, ads: number, handRestQ: THREE.Quaternion): ArmV2Sol {
  if (p.anchored) return solveArmV2Anchored(shoulderIn, side, p, pole, ads, handRestQ);
  const qHand = p.orient; // la orientación de la mano la dicta el agarre actual (GRIPS/handBasis)
  const a = THREE.MathUtils.clamp(ads, 0, 1), sx = -side; // (sx = 1 en la izquierda: los datos de ADS son los del hombro izquierdo; el derecho va en espejo)
  const shoulder = shoulderIn.clone().addScaledVector(ARM_V2.adsShoulderL, a * sx);
  // Muñeca: mismo ancla que v1 — la mano sigue a sus puntos del arma (recarga, inspección, ADS)
  const wristTarget = p.pos.clone().add(new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(qHand));
  // Polo del codo por mano: abajo-afuera (en el marco de la mano), sigue la orientación del arma; al apuntar se va
  // al espacio de la cámara (abajo y afuera), que no gira con el arma
  const anchoredSupport = side < 0 && p.support === true;
  if (anchoredSupport) {
    // Nunca recortar la palma fuera del guardamanos. Si un anclaje fijo queda lejos, se acerca el hombro
    // por la línea hombro→muñeca, pero solo hasta un brazo doblado (`SUPPORT_REACH_ANCHOR`, encargo 89): a la
    // distancia de brazo casi recto el codo salía a 164° y el hombro se adelantaba a la vista.
    const toWrist = wristTarget.clone().sub(shoulder), d = toWrist.length();
    if (d > SUPPORT_REACH_ANCHOR) shoulder.addScaledVector(toWrist.divideScalar(d), d - SUPPORT_REACH_ANCHOR);
  }
  const poleDir = anchoredSupport ? ARM_V2.poleSupportL.clone() : pole.clone().normalize().applyQuaternion(qHand);
  if (p.open && !anchoredSupport) poleDir.lerp(new THREE.Vector3(1.2 * sx, -0.45, 0.2), p.open).normalize();
  if (a > 0 && !anchoredSupport) poleDir.lerp(new THREE.Vector3(ARM_V2.poleAdsL.x * sx, ARM_V2.poleAdsL.y, ARM_V2.poleAdsL.z), a).normalize();
  if (poleDir.y > -0.2) poleDir.y = -0.2;
  poleDir.normalize();
  // IK de dos huesos real (estiramiento ≤ 4 %; si no llega, la mano llega hasta donde puede y el arma no se mueve)
  let sol = solveArm2(shoulder, wristTarget, poleDir);
  const W_hDes = qHand.clone().multiply(handRestQ);
  const sAxis = sol.wrist.clone().sub(shoulder).normalize();
  /** Marcos del brazo y del antebrazo para un codo dado y muñeca relativa al antebrazo. */
  const frames = (elbow: THREE.Vector3) => {
    const u = elbow.clone().sub(shoulder).normalize(), f = sol.wrist.clone().sub(elbow).normalize();
    let bend = new THREE.Vector3().crossVectors(u, f);
    if (bend.lengthSq() < 1e-6) bend.crossVectors(poleDir, sAxis);
    bend.normalize();
    const W_f = boneFrame(bend, f), W_u = boneFrame(bend, u);
    const rel = W_f.clone().invert().multiply(W_hDes);
    return { W_f, W_u, rel, ang: wristAngles(rel) };
  };
  let fr = frames(sol.elbow);
  /** Zona próxima (encargo 68d): el codo salía por detrás de la cámara y la manga pasaba a menos de near + 3 cm
   *  («brazo gigante»). El codo gira sobre el eje hombro-muñeca hasta su punto más adelantado (longitudes intactas) y,
   *  si aún cruza esa zona dentro del encuadre, se adelanta hasta la frontera. La muñeca no se mueve: la mano sigue en el arma. */
  const forwardElbow = () => {
    const D = sol.wrist.distanceTo(shoulder);
    if (D < 1e-6) return sol.elbow;
    const d = sol.wrist.clone().sub(shoulder).divideScalar(D);
    const a = ARM_V2_LENGTHS.upper * sol.stretch, b = ARM_V2_LENGTHS.fore * sol.stretch;
    const m = (a * a - b * b + D * D) / (2 * D), h2 = a * a - m * m;
    if (h2 <= 1e-8) return sol.elbow;
    const f = new THREE.Vector3(0, 0, 1).addScaledVector(d, -d.z);
    if (f.lengthSq() < 1e-6) return sol.elbow; // (el giro del codo es horizontal: no puede adelantarse más)
    return shoulder.clone().addScaledVector(d, m).addScaledVector(f.normalize(), -Math.sqrt(h2));
  };
  const clearNear = () => {
    if (sol.elbow.z <= ARM_CLEAR_Z || sol.wrist.z >= ARM_CLEAR_Z) return; // (el antebrazo no cruza la zona próxima)
    // Codo corregido: el más adelantado posible y, si aún cruza dentro del encuadre, adelantado hasta la frontera
    let fixed = sol.elbow;
    const fwd = forwardElbow();
    if (fwd.z < fixed.z) fixed = fwd;
    if (fixed.z > ARM_CLEAR_Z && forearmNearView(fixed, sol.wrist)) fixed = new THREE.Vector3(fixed.x, fixed.y, ARM_CLEAR_Z);
    // (encargo 68e) La corrección entra en proporción a lo profunda que es la intrusión: al entrar en la zona próxima
    // el codo ya no salta de golpe; con la intrusión asentada, la corrección es la completa de siempre. El codo se
    // mueve POR SU CÍRCULO hombro-muñeca (huesos con su longitud) y nunca se queda corto: como mínimo avanza lo justo
    // para que la manga no quede a menos de near + 3 cm.
    const t = THREE.MathUtils.smoothstep(sol.elbow.z - ARM_CLEAR_Z, 0, NEAR_CLEAR_BLEND);
    const violAt = (el: THREE.Vector3) => {
      let v = 0;
      for (let i = 0; i <= 12; i++) v = Math.max(v, ARM_CLEAR_DEPTH - (VM_BACK - (el.z + (sol.wrist.z - el.z) * (i / 12))));
      return v;
    };
    let e = fixed.clone();
    const D = sol.wrist.distanceTo(shoulder);
    if (fixed === fwd && D > 1e-6 && t < 1) {
      const d = sol.wrist.clone().sub(shoulder).divideScalar(D);
      const ua = ARM_V2_LENGTHS.upper * sol.stretch, fb = ARM_V2_LENGTHS.fore * sol.stretch;
      const c = shoulder.clone().addScaledVector(d, (ua * ua - fb * fb + D * D) / (2 * D));
      const r0 = sol.elbow.clone().sub(c), r1 = fwd.clone().sub(c);
      const phi = Math.atan2(r0.clone().cross(r1).dot(d), r0.dot(r1));
      const at = (k: number) => c.clone().add(r0.clone().applyAxisAngle(d, phi * k));
      let lo = 0, hi = 1; // (mínimo avance sin intrusión, por bisección)
      if (violAt(at(0)) > 0) { for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (violAt(at(mid)) > 0) lo = mid; else hi = mid; } } else hi = 0;
      e = at(Math.max(t, hi));
    }
    sol = { ...sol, elbow: e };
    fr = frames(sol.elbow);
  };
  clearNear();
  // Lo que sobra de flexión/desviación lo absorbe el antebrazo/codo: el codo gira alrededor del eje hombro-muñeca
  if (Math.abs(fr.ang.flex) > WRIST_FLEX + 1e-4 || Math.abs(fr.ang.dev) > WRIST_DEV + 1e-4) {
    const yH = new THREE.Vector3(0, 1, 0).applyQuaternion(W_hDes);
    const f = sol.wrist.clone().sub(sol.elbow).normalize();
    const fAz = f.clone().addScaledVector(sAxis, -f.dot(sAxis));
    const yAz = yH.addScaledVector(sAxis, -yH.dot(sAxis));
    if (fAz.lengthSq() > 1e-8 && yAz.lengthSq() > 1e-8) {
      fAz.normalize(); yAz.normalize();
      const delta = Math.atan2(new THREE.Vector3().crossVectors(fAz, yAz).dot(sAxis), fAz.dot(yAz));
      const pole2 = poleDir.clone().applyAxisAngle(sAxis, delta);
      sol = { ...sol, elbow: solveTwoBone(shoulder, sol.wrist, ARM_V2_LENGTHS.upper * sol.stretch, ARM_V2_LENGTHS.fore * sol.stretch, pole2) };
      fr = frames(sol.elbow);
    }
  }
  clearNear(); // (el giro del codo por la muñeca pudo devolverlo detrás de la cámara: la zona próxima manda)
  return { shoulder, wrist: sol.wrist, elbow: sol.elbow, stretch: sol.stretch, ...fr, handRel: clampWrist(fr.rel) };
}

/** Radio del brazo superior (m): la manga es más ancha cerca del hombro; cuenta en la prueba de encuadre de su corte. */
export const SLEEVE_R = 0.06;
/** Lo que sobresale el borde cortado de la manga tras el hueso `root` (m, medido en el GLB: la manga nace 3 cm tras el hombro). */
export const SLEEVE_OVERHANG = 0.03;

/**
 * True si el brazo superior `elbow`→`shoulder` no enseña su extremo cortado: nada de él en la zona próxima de la cámara
 * dentro del encuadre (donde la manga se ve gigante) y el corte tras la cámara o fuera de cuadro con margen (el
 * encuadre más ancho de las pruebas, 2,4). Es la misma regla de `forearmNearView` aplicada al brazo superior.
 */
export function upperArmHidden(elbow: THREE.Vector3, shoulder: THREE.Vector3): boolean {
  const tan = Math.tan(THREE.MathUtils.degToRad(VM_FOV / 2));
  const aspect = 2.4;
  for (let i = 0; i <= 8; i++) {
    const q = elbow.clone().lerp(shoulder, i / 8);
    const d = VM_BACK - q.z;
    if (d < 0.02) break; // (a partir de aquí el brazo va por detrás de la cámara)
    if (d > ARM_CLEAR_DEPTH) continue;
    if (Math.abs(q.x) <= d * tan * aspect + SLEEVE_R && Math.abs(q.y) <= d * tan + SLEEVE_R) return false;
  }
  const end = shoulder.clone().addScaledVector(shoulder.clone().sub(elbow).normalize(), SLEEVE_OVERHANG);
  const d = VM_BACK - end.z;
  if (d < 0.02) return true;
  return Math.abs(end.x) > d * tan * aspect + SLEEVE_R * 1.5 || Math.abs(end.y) > d * tan + SLEEVE_R * 1.5;
}

/**
 * Dirección del hombro desde el codo para una mano anclada (encargo 90): hacia el hombro nominal; si desde ahí se vería
 * el corte de la manga, se va bajando hacia la vertical (lo mínimo, y sin saltos) hasta que quede fuera del encuadre.
 */
export function anchoredShoulderDir(elbow: THREE.Vector3, nominal: THREE.Vector3): THREE.Vector3 {
  const dir0 = nominal.clone().sub(elbow);
  if (dir0.lengthSq() < 1e-6) dir0.set(0, -1, 0);
  dir0.normalize();
  const down = new THREE.Vector3(0, -1, 0);
  const ok = (dir: THREE.Vector3) => upperArmHidden(elbow, elbow.clone().addScaledVector(dir, ARM_V2_LENGTHS.upper));
  if (ok(dir0)) return dir0;
  const c = THREE.MathUtils.clamp(dir0.dot(down), -1, 1);
  const perp = down.clone().addScaledVector(dir0, -c);
  if (perp.lengthSq() < 1e-8) return ok(down) ? down : dir0.clone().negate(); // (el nominal ya es la vertical)
  perp.normalize();
  const th = Math.acos(c);
  const at = (t: number) => dir0.clone().multiplyScalar(Math.cos(th * t)).addScaledVector(perp, Math.sin(th * t)).normalize();
  if (!ok(at(1))) return down;
  let lo = 0, hi = 1; // (mínimo descenso que esconde el corte, por bisección)
  for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (ok(at(m))) hi = m; else lo = m; }
  return at(hi);
}

/**
 * Brazo de una mano ANCLADA al arma (encargo 90): la posición y la orientación de la mano son exactas (la muñeca, donde
 * la pose la pone; el hueso `hand`, con el marco pedido). Lo que cede es el antebrazo: su dirección es la del IK de
 * siempre (hombro nominal, acercado si el ancla queda lejos, polo de siempre) recortada a los límites de muñeca
 * RESPECTO A LA MANO con `forearmWithinWrist`; el codo queda a un antebrazo de la muñeca y el hombro a un brazo del
 * codo, en dirección al nominal (`anchoredShoulderDir`: el corte de la manga nunca a la vista). Zona próxima: si ese
 * antebrazo cruzara delante de la cámara, la dirección se lleva al conjunto {z ≥ lo que deja el codo en
 * `ARM_CLEAR_Z`} ∩ {muñeca dentro de límites} por proyecciones alternas; si no se cortan, manda la zona próxima y la
 * muñeca pasa de su límite lo mínimo (hasta `WRIST_FLEX_RELAX` y lo que haga falta): la mano nunca sale de su agarre.
 */
export function solveArmV2Anchored(shoulderIn: THREE.Vector3, side: 1 | -1, p: HandPose, pole: THREE.Vector3, ads: number, handRestQ: THREE.Quaternion): ArmV2Sol {
  const qHand = p.orient;
  const a = THREE.MathUtils.clamp(ads, 0, 1), sx = -side;
  const shoulder0 = shoulderIn.clone().addScaledVector(ARM_V2.adsShoulderL, a * sx);
  const wrist = p.pos.clone().add(new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(qHand));
  const W_hDes = qHand.clone().multiply(handRestQ);
  const anchoredSupport = side < 0 && p.support === true;
  // Punto de partida: el hombro nominal, acercado por la línea hombro→muñeca hasta un brazo doblado (regla del 89 para
  // el apoyo; en la mano anclada, para las dos: con el hombro libre ya no hace falta estirar el brazo)
  const shIK = shoulder0.clone();
  const toWrist = wrist.clone().sub(shIK), d = toWrist.length();
  if (d > SUPPORT_REACH_ANCHOR) shIK.addScaledVector(toWrist.divideScalar(d), d - SUPPORT_REACH_ANCHOR);
  const poleDir = anchoredSupport ? ARM_V2.poleSupportL.clone() : pole.clone().normalize().applyQuaternion(qHand);
  if (p.open && !anchoredSupport) poleDir.lerp(new THREE.Vector3(1.2 * sx, -0.45, 0.2), p.open).normalize();
  if (a > 0 && !anchoredSupport) poleDir.lerp(new THREE.Vector3(ARM_V2.poleAdsL.x * sx, ARM_V2.poleAdsL.y, ARM_V2.poleAdsL.z), a).normalize();
  if (poleDir.y > -0.2) poleDir.y = -0.2;
  poleDir.normalize();
  const ik = solveTwoBone(shIK, wrist, ARM_V2_LENGTHS.upper, ARM_V2_LENGTHS.fore, poleDir);
  const fIk = wrist.clone().sub(ik);
  if (fIk.lengthSq() < 1e-8) fIk.set(0, 1, 0); else fIk.normalize();
  // El antebrazo cede: su dirección, recortada a los límites de muñeca respecto a la mano
  let f = p.foreWant && p.foreWantK
    ? forearmWithinWrist(fIk.lerp(p.foreWant, p.foreWantK).normalize(), W_hDes, WRIST_FLEX, THREE.MathUtils.lerp(WRIST_DEV, FORE_WANT_DEV, p.foreWantK))
    : forearmWithinWrist(fIk, W_hDes);
  if (wrist.z < ARM_CLEAR_Z) {
    const fz = (wrist.z - ARM_CLEAR_Z) / ARM_V2_LENGTHS.fore; // (codo con z ≤ ARM_CLEAR_Z ⇔ f.z ≥ fz)
    // (90c) Solo se toca si ese antebrazo SE VE de cerca: uno que sale del encuadre por abajo o por el lado puede venir
    // hacia atrás con la muñeca natural. Antes se aplastaba siempre contra el plano y la muñeca se doblaba ~90°.
    const seen = (d: THREE.Vector3) => forearmNearView(wrist.clone().addScaledVector(d, -ARM_V2_LENGTHS.fore), wrist);
    if (f.z < fz && seen(f)) {
      const free = f;
      let v = f;
      for (let i = 0; i < 16; i++) { v = forearmWithinWrist(capProjection(v, fz), W_hDes); } // (proyecciones alternas: zona próxima ∩ muñeca)
      f = capProjection(v, fz); // (la zona próxima manda: si no se cortan, la muñeca pasa de su límite lo mínimo)
      // El giro MÍNIMO desde el natural que lo saca de la vista (bisección: sin saltos)
      const c = THREE.MathUtils.clamp(free.dot(f), -1, 1), th = Math.acos(c);
      if (th > 1e-3) {
        const perp = f.clone().addScaledVector(free, -c).normalize();
        const at = (k: number) => free.clone().multiplyScalar(Math.cos(th * k)).addScaledVector(perp, Math.sin(th * k)).normalize();
        let lo = 0, hi = 1;
        for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (seen(at(m))) lo = m; else hi = m; }
        f = at(hi);
      }
    }
  }
  // Codo derecho siempre por debajo de la mano: con empuñaduras muy inclinadas o altas el límite de muñeca lo subía y la
  // manga cruzaba la mira o tapaba la pantalla. La muñeca cede lo justo (queda escondida tras el arma).
  if (side > 0) f = elbowBelow(f, p.elbowDrop);
  if (p.foreDir && p.foreMix) f = f.clone().lerp(p.foreDir, p.foreMix).normalize();
  const elbow = wrist.clone().addScaledVector(f, -ARM_V2_LENGTHS.fore);
  const dir = anchoredShoulderDir(elbow, shIK);
  const shoulder = elbow.clone().addScaledVector(dir, ARM_V2_LENGTHS.upper);
  const u = dir.clone().negate();
  let bend = new THREE.Vector3().crossVectors(u, f);
  if (bend.lengthSq() < 1e-6) bend.crossVectors(poleDir, f);
  if (bend.lengthSq() < 1e-6) bend.set(1, 0, 0);
  bend.normalize();
  const W_f = boneFrame(bend, f), W_u = boneFrame(bend, u);
  const rel = W_f.clone().invert().multiply(W_hDes);
  return { shoulder, wrist, elbow, stretch: 1, W_f, W_u, rel, ang: wristAngles(rel), handRel: rel };
}

/** Desviación de muñeca (rad) que se admite al empuñar un arma corta a dos manos: los puños se bloquean hacia abajo. */
export const FORE_WANT_DEV = THREE.MathUtils.degToRad(50);
/** Componente vertical mínima del antebrazo derecho (el codo queda al menos a un 45 % de su largo bajo la muñeca). */
export const ELBOW_DROP = 0.45;
/** `f` (antebrazo, codo→muñeca, unitario) con el codo por debajo de la muñeca al menos `ELBOW_DROP`. */
export function elbowBelow(f: THREE.Vector3, drop = ELBOW_DROP): THREE.Vector3 {
  if (f.y >= drop) return f;
  const h = Math.hypot(f.x, f.z), k = Math.sqrt(1 - drop * drop);
  return h < 1e-6 ? new THREE.Vector3(0, drop, -k) : new THREE.Vector3((f.x / h) * k, drop, (f.z / h) * k);
}

/** Punto más cercano a `v` (unitario) en el casquete esférico {z ≥ fz}. */
function capProjection(v: THREE.Vector3, fz: number): THREE.Vector3 {
  if (v.z >= fz) return v.clone();
  const b = Math.hypot(v.x, v.y);
  const h = b < 1e-6 ? X_AXIS.clone() : new THREE.Vector3(v.x / b, v.y / b, 0);
  const s = Math.sqrt(Math.max(0, 1 - fz * fz));
  return new THREE.Vector3(h.x * s, h.y * s, fz);
}

/**
 * Mezcla de dos soluciones del mismo brazo (mano anclada ↔ camino de siempre, encargo 90): posiciones interpoladas y
 * marcos reconstruidos desde ellas (la cadena de huesos es coherente en todo el tramo), la mano con la rotación
 * interpolada respecto al antebrazo. Sin saltos al pasar de una a otra.
 */
export function blendArmV2(sN: ArmV2Sol, sA: ArmV2Sol, w: number): ArmV2Sol {
  if (w <= 0) return sN;
  if (w >= 1) return sA;
  const t = THREE.MathUtils.clamp(w, 0, 1);
  const shoulder = sN.shoulder.clone().lerp(sA.shoulder, t), elbow = sN.elbow.clone().lerp(sA.elbow, t), wrist = sN.wrist.clone().lerp(sA.wrist, t);
  const handWorld = sN.W_f.clone().multiply(sN.handRel).slerp(sA.W_f.clone().multiply(sA.handRel), t);
  return armV2FromPoints(shoulder, elbow, wrist, handWorld, THREE.MathUtils.lerp(sN.stretch, sA.stretch, t), sA.W_f);
}

/** Solución coherente para una cadena de huesos dada (hombro, codo, muñeca) y el marco pedido para el hueso `hand`. */
function armV2FromPoints(shoulder: THREE.Vector3, elbow: THREE.Vector3, wrist: THREE.Vector3, handWorld: THREE.Quaternion, stretch: number, ref: THREE.Quaternion): ArmV2Sol {
  const u = elbow.clone().sub(shoulder), f = wrist.clone().sub(elbow);
  if (u.lengthSq() < 1e-8) u.copy(Y).negate(); else u.normalize();
  if (f.lengthSq() < 1e-8) f.copy(Y); else f.normalize();
  let bend = new THREE.Vector3().crossVectors(u, f);
  if (bend.lengthSq() < 1e-6) bend = new THREE.Vector3(0, 1, 0).applyQuaternion(ref).cross(f);
  if (bend.lengthSq() < 1e-6) bend.set(1, 0, 0);
  bend.normalize();
  const W_f = boneFrame(bend, f), W_u = boneFrame(bend, u);
  const rel = W_f.clone().invert().multiply(handWorld);
  return { shoulder, wrist, elbow, stretch, W_f, W_u, rel, ang: wristAngles(rel), handRel: rel };
}

/**
 * Retirada condicional de la mano de apoyo al apuntar (encargo 68e): la mano se queda en su ancla del guardamanos;
 * solo si el antebrazo (o la propia mano) invade el cono de la mira —la misma prueba del 68d,
 * `aimConePenetration`— se retira LO JUSTO para salir de él (bisección re-resolviendo el brazo con la mano bajada),
 * sin pasar del tope del 68d (`ADS_SUPPORT_DROP`). Con `ads` 0 no hay retirada. La llamada por fotograma la hace
 * `ArmV2.set` sobre la pose en el ancla; el resultado se persigue allí con suavizado.
 */
export function supportWithdrawal(p: HandPose, shoulder: THREE.Vector3, pole: THREE.Vector3, ads: number, handRestQ: THREE.Quaternion, side: 1 | -1 = -1): number {
  const a = THREE.MathUtils.clamp(ads, 0, 1);
  if (a <= 0) return 0;
  const palmOff = new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(p.orient); // (muñeca detrás de la palma, como en el IK)
  const at = (d: number) => solveArmV2(shoulder, side, d > 0 ? { ...p, pos: p.pos.clone().add(new THREE.Vector3(0, -d, 0)) } : p, pole, a, handRestQ);
  const invades = (d: number) => {
    const sol = at(d);
    const pts = [sol.wrist.clone().sub(palmOff), sol.wrist.clone()];
    // (la mano entera, no solo la muñeca: los dedos rodean el arma por encima y eran los que tapaban la mira en la
    //  escopeta; caja de ±5 cm alrededor del agarre, en el marco de la mano)
    const g = d > 0 ? p.pos.clone().add(new THREE.Vector3(0, -d, 0)) : p.pos.clone();
    for (const x of [-0.05, 0.05]) for (const y of [-0.05, 0.05]) for (const z of [-0.05, 0.05]) pts.push(new THREE.Vector3(x, y, z).applyQuaternion(p.orient).add(g));
    pts.push(g);
    for (let i = 0; i <= 12; i++) pts.push(sol.elbow.clone().lerp(sol.wrist, i / 12));
    return aimConePenetration(pts) > -AIM_CONE_MARGIN;
  };
  // (la retirada solo tiene sentido con el arma ya delante del ojo: crece con el apuntado y en la cadera es 0; antes
  //  cualquier resto de aimT tras soltar el apuntado dejaba la mano de apoyo varios cm por debajo del arma)
  const w = THREE.MathUtils.smoothstep(a, 0.1, 0.9);
  if (w <= 0) return 0;
  if (!invades(0)) return 0; // (el antebrazo no cruza el cono: la mano sigue en su ancla, agarrando)
  if (invades(ADS_SUPPORT_DROP)) return ADS_SUPPORT_DROP * w; // (ni con el tope sale: se aplica el tope, como el 68d)
  let lo = 0, hi = ADS_SUPPORT_DROP;
  for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (invades(m)) lo = m; else hi = m; }
  return hi * w;
}

/** Alcance cómodo hasta la muñeca (sin llegar al tope de estiramiento: el codo no se queda recto del todo). */
export const SUPPORT_REACH = (ARM_V2_LENGTHS.upper + ARM_V2_LENGTHS.fore) * 0.99;
/** Alcance del apoyo anclado (89): se acerca el hombro hasta un brazo DOBLADO (~120° de codo), no hasta el brazo
 *  casi recto (0,99·(a+b) daba 164°: hombro adelantado y brazo de poste en fusil, escopeta, francotirador y LMG).
 *  La mano sigue clavada a su anclaje (el IK llega al objetivo); solo cambia hasta dónde se adelanta el hombro. */
export const SUPPORT_REACH_ANCHOR = (ARM_V2_LENGTHS.upper + ARM_V2_LENGTHS.fore) * 0.87;
/** Desliza la mano hacia la cámara (+Z) lo justo para que la muñeca quede a `SUPPORT_REACH` del hombro. */
export function reachBack(p: HandPose, shoulder: THREE.Vector3): HandPose {
  const off = new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(p.orient); // (muñeca detrás de la palma)
  const w = p.pos.clone().add(off).sub(shoulder);
  const R = SUPPORT_REACH;
  if (w.lengthSq() <= R * R) return p;
  // |w + (0,0,s)| = R → s² + 2·w.z·s + (|w|² − R²) = 0: la raíz menor positiva
  const b = w.z, c = w.lengthSq() - R * R, disc = b * b - c;
  const sh = disc >= 0 ? -b - Math.sqrt(disc) : -b; // (sin solución: lo más cerca posible, a la altura del hombro)
  if (!(sh > 0)) return p;
  return { ...p, pos: p.pos.clone().add(new THREE.Vector3(0, 0, sh)) };
}
