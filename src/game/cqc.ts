// Soldados cuerpo a cuerpo (24/12): cuatro tipos con arma, ritmo y manejo propios. Datos y curvas puros (sin mallas):
// `dummies.ts` los anima, `waves.ts` reparte el golpe y `main.ts` aplica el aturdimiento.
//   cyberblade    básico: machete, corre, corta de lado y del revés.
//   cybershock    porra eléctrica: golpe por encima; si te da, te aturde un segundo.
//   cyberbreacher blindado: mucha vida, mazo a dos manos que te empuja.
//   cybertwin     doble cuchilla: el más rápido y el más frágil; corta en tijera y del revés.
//   cyberhammer   rompemuros: mazo a dos manos, lento; si te cubres, revienta la cobertura (tanda27.ts).
//   cyberaxe      hacha láser a dos manos: lento, avisa mucho y pega como ninguno.
import * as THREE from "three";
import { PALM, solveArm } from "./gunpose";

export const CQC_KINDS = ["cyberblade", "cybershock", "cyberbreacher", "cyberaxe", "cybertwin", "cyberhammer"] as const;
export type CqcId = (typeof CQC_KINDS)[number];
export const isCqc = (k: string): k is CqcId => (CQC_KINDS as readonly string[]).includes(k);

export interface CqcProfile {
  /** GLB del arma: +X hacia la punta, +Y el filo, origen en la mano derecha. */ arma: string;
  /** Amago (s), con los últimos `CONTACTO` de bajada; y recuperación tras el golpe (s), clavado en el sitio. */ wind: number; recover: number;
  /** Alcance (m) y paso mientras prepara el golpe (1 = no frena). */ reach: number; windStep: number;
  /** Segundos de aturdimiento del jugador y empujón (m/s) al acertar. */ stun: number; push: number;
  /** Mano izquierda sobre el mango (m desde la derecha); null: arma de una mano. */ apoyo: number | null; /** Otra igual en la mano izquierda, que va en espejo. */ doble?: boolean;
  /** Tramo del arma que deja estela (m desde la mano) y su color; `luz`: el filo brilla y se enciende con el amago. */ filo: [number, number]; color: number; luz: boolean;
  swing: string; hit: string;
}
export const CQC: Record<CqcId, CqcProfile> = {
  cyberblade: { arma: "machete", wind: 0.42, recover: 0.35, reach: 1.75, windStep: 0.85, stun: 0, push: 0, apoyo: null, filo: [0.14, 0.52], color: 0xcfe6ff, luz: false, swing: "cuchillo_swing", hit: "cuchillo_golpe" },
  cybershock: { arma: "porra", wind: 0.55, recover: 0.55, reach: 1.85, windStep: 0.55, stun: 1.1, push: 0, apoyo: null, filo: [0.2, 0.62], color: 0x6ad8ff, luz: true, swing: "culatazo", hit: "culatazo" },
  cyberbreacher: { arma: "mazo", wind: 0.7, recover: 0.75, reach: 2.05, windStep: 0.35, stun: 0, push: 5.5, apoyo: -0.36, filo: [0.4, 0.62], color: 0xffc890, luz: false, swing: "espada_swing", hit: "hacha_golpe" },
  cyberhammer: { arma: "mazo", wind: 0.9, recover: 1, reach: 2.15, windStep: 0.15, stun: 0, push: 7, apoyo: -0.36, filo: [0.4, 0.62], color: 0xffb070, luz: false, swing: "espada_swing", hit: "hacha_golpe" },
  cyberaxe: { arma: "hacha", wind: 0.95, recover: 1.05, reach: 2.25, windStep: 0.2, stun: 0, push: 3, apoyo: -0.4, filo: [0.36, 0.7], color: 0xff5a30, luz: true, swing: "espada_swing", hit: "hacha_golpe" },
  cybertwin: { arma: "machete", wind: 0.36, recover: 0.28, reach: 1.7, windStep: 0.95, stun: 0, push: 0, apoyo: null, doble: true, filo: [0.14, 0.52], color: 0xffd2b0, luz: false, swing: "cuchillo_swing", hit: "cuchillo_golpe" },
};

/** Parte final del amago en la que el arma ya baja: así el daño llega cuando el arma pasa por ti. */
export const CONTACTO = 0.13;
/** Tras aturdirte, tiempo en el que otra porra no puede volver a hacerlo (s, contado desde el golpe). */
export const STUN_INMUNE = 4;
/** Fuerza del aturdimiento a los `t` s de un golpe de `dur` s: entera al principio y suelta al final. */
export const stunK = (t: number, dur: number) => (dur <= 0 || t >= dur ? 0 : t < dur * 0.45 ? 1 : 1 - (t - dur * 0.45) / (dur * 0.55));

/** Una postura: mano derecha respecto al centro de los hombros, hacia dónde apunta el arma y el filo, y giro del torso. */
interface Pose { g: THREE.Vector3; q: THREE.Quaternion; yaw: number; dip: number; lean: number }
const V = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const pose = (g: number[], f: number[], e: number[], yaw: number, lean = 0, dip = 0): Pose => {
  const x = V(f).normalize(), y = V(e).addScaledVector(x, -V(e).dot(x)).normalize();
  return { g: V(g), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))), yaw, lean, dip };
};
interface Golpe { alto: Pose; toca: Pose; fin: Pose }
interface Manejo { corre: Pose; guardia: Pose; golpes: Golpe[] }
// Ejes del soldado: +X al frente, +Y arriba, +Z a su derecha.
const MANEJO: Record<CqcId, Manejo> = {
  cyberblade: {
    corre: pose([0.2, -0.38, 0.27], [0.55, -0.35, 0.35], [0.4, -0.8, 0], -0.12, 0.16), guardia: pose([0.36, -0.22, 0.17], [0.5, 0.78, -0.12], [0.8, -0.5, 0], -0.2, 0.1),
    golpes: [
      { alto: pose([0.02, 0.1, 0.42], [-0.35, 0.85, 0.3], [0.7, 0.4, -0.3], -0.75, 0.02), toca: pose([0.52, 0.02, 0.1], [0.95, 0.18, 0.05], [0.1, -0.55, -0.8], 0.05, 0.2), fin: pose([0.38, -0.3, -0.24], [0.35, -0.45, -0.8], [0.2, -0.6, 0.5], 0.5, 0.24, 0.05) },
      { alto: pose([0.3, 0.02, -0.26], [-0.1, 0.55, -0.85], [0.8, -0.1, -0.2], 0.55, 0.05), toca: pose([0.54, 0, 0.08], [0.98, 0.1, -0.1], [0, -0.25, 0.95], 0, 0.2), fin: pose([0.22, -0.12, 0.48], [0.25, 0.1, 0.95], [-0.5, -0.3, 0.3], -0.6, 0.18, 0.04) },
    ],
  },
  // (las dos hojas van en espejo: el torso no gira; abre los brazos y cierra en tijera, y luego abre hacia fuera)
  cybertwin: {
    corre: pose([0.02, -0.36, 0.34], [-0.45, -0.6, 0.5], [0.3, -0.8, 0], 0, 0.24, 0.05), guardia: pose([0.34, -0.2, 0.2], [0.55, 0.72, -0.2], [0.8, -0.5, 0], 0, 0.14, 0.03),
    golpes: [
      { alto: pose([0.06, 0.16, 0.42], [-0.3, 0.82, 0.42], [0.75, 0.35, -0.4], 0, 0.02), toca: pose([0.5, 0.02, 0.13], [0.95, 0.14, -0.18], [0, -0.35, -0.94], 0, 0.24), fin: pose([0.36, -0.26, 0.03], [0.5, -0.45, -0.72], [0.1, -0.6, -0.6], 0, 0.3, 0.07) },
      { alto: pose([0.3, 0.04, 0.03], [0.15, 0.72, -0.68], [0.8, -0.2, 0.2], 0, 0.1), toca: pose([0.52, 0, 0.15], [0.97, 0.05, 0.12], [0, -0.25, 0.95], 0, 0.22), fin: pose([0.16, -0.1, 0.5], [0.2, 0.05, 0.97], [-0.5, -0.3, 0.2], 0, 0.16, 0.05) },
    ],
  },
  cybershock: {
    corre: pose([0.24, -0.36, 0.25], [0.7, 0.35, 0.15], [0.3, -0.8, 0], -0.15, 0.12), guardia: pose([0.34, -0.12, 0.2], [0.45, 0.85, -0.1], [0.8, -0.4, 0], -0.3, 0.08),
    golpes: [{ alto: pose([-0.02, 0.3, 0.26], [-0.6, 0.78, 0.1], [0.8, 0.6, 0], -0.55, -0.06), toca: pose([0.52, 0.1, 0.06], [0.93, 0.3, -0.1], [0.3, -0.95, 0], 0.15, 0.22), fin: pose([0.46, -0.32, -0.08], [0.72, -0.65, -0.2], [-0.6, -0.7, 0], 0.35, 0.3, 0.08) }],
  },
  cyberbreacher: {
    corre: pose([0.3, -0.2, 0.12], [0.35, 0.72, 0.55], [0.8, -0.4, 0], -0.25, 0.1), guardia: pose([0.34, -0.14, 0.12], [0.3, 0.85, 0.4], [0.9, -0.3, 0], -0.25, 0.06),
    golpes: [{ alto: pose([0.08, 0.3, 0.16], [-0.72, 0.68, 0.12], [0.68, 0.72, 0], -0.3, -0.12), toca: pose([0.52, 0.04, 0.03], [0.92, 0.35, 0], [0.35, -0.92, 0], 0.05, 0.28), fin: pose([0.48, -0.34, 0], [0.8, -0.6, 0], [-0.6, -0.8, 0], 0.12, 0.42, 0.14) }],
  },
  // (carga por detrás de la cabeza con todo el cuerpo y cae recto delante)
  cyberhammer: {
    corre: pose([0.26, -0.24, 0.14], [0.2, 0.55, 0.8], [0.85, -0.3, 0], -0.28, 0.16, 0.03), guardia: pose([0.32, -0.2, 0.12], [0.25, 0.8, 0.5], [0.9, -0.3, 0], -0.25, 0.08),
    golpes: [{ alto: pose([0.02, 0.38, 0.12], [-0.92, 0.38, 0.06], [0.38, 0.92, 0], -0.15, -0.22), toca: pose([0.52, -0.02, 0.02], [0.96, 0.2, 0], [0.2, -0.96, 0], 0.05, 0.36, 0.05), fin: pose([0.46, -0.42, 0], [0.72, -0.7, 0], [-0.7, -0.72, 0], 0.08, 0.52, 0.18) }],
  },
  cyberaxe: {
    corre: pose([0.26, -0.26, 0.16], [0.25, 0.62, 0.72], [0.85, -0.3, 0], -0.3, 0.08), guardia: pose([0.32, -0.18, 0.16], [0.2, 0.75, 0.6], [0.9, -0.2, -0.2], -0.35, 0.04),
    golpes: [{ alto: pose([-0.02, 0.12, 0.38], [-0.72, 0.52, 0.46], [0.5, 0.55, -0.6], -0.95, -0.08), toca: pose([0.5, -0.04, 0.12], [0.95, 0.12, 0.2], [0.15, -0.35, -0.92], 0.05, 0.22), fin: pose([0.34, -0.36, -0.26], [0.42, -0.5, -0.75], [-0.4, -0.5, 0.4], 0.8, 0.34, 0.12) }],
  },
};
const suave = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
/** Postura mezclada (reutiliza la de salida). */
function mezcla(a: Pose, b: Pose, k: number, o: Pose): Pose {
  o.g.lerpVectors(a.g, b.g, k); o.q.slerpQuaternions(a.q, b.q, k); o.yaw = a.yaw + (b.yaw - a.yaw) * k; o.lean = a.lean + (b.lean - a.lean) * k; o.dip = a.dip + (b.dip - a.dip) * k; return o;
}
export interface CqcReloj { /** Le quedan de amago (s; 0 = no prepara). */ wind: number; /** Segundos desde el último golpe. */ since: number; /** Número de golpe (alterna los cortes). */ n: number; /** 0 parado y a tiro, 1 corriendo. */ run: number }
const _o = pose([0, 0, 0], [1, 0, 0], [0, 1, 0], 0), _b = pose([0, 0, 0], [1, 0, 0], [0, 1, 0], 0);
/** Postura del arma en este instante. */
export function cqcPose(id: CqcId, r: CqcReloj): Pose {
  const M = MANEJO[id], P = CQC[id], base = mezcla(M.guardia, M.corre, suave(r.run), _b), G = M.golpes[r.n % M.golpes.length];
  if (r.wind > 0) { // sube el arma despacio y, al final, cae sobre ti
    const t = P.wind - r.wind, sube = P.wind - CONTACTO;
    if (t < sube) return mezcla(base, G.alto, 1 - Math.pow(1 - Math.min(1, t / (sube * 0.8)), 2), _o);
    return mezcla(G.alto, G.toca, Math.pow((t - sube) / CONTACTO, 1.6), _o);
  }
  if (r.since < P.recover) { // sigue de largo, se queda abajo un instante y vuelve a la guardia
    const L = Math.min(0.12, P.recover * 0.3), H = P.recover * 0.55;
    if (r.since < L) return mezcla(G.toca, G.fin, 1 - Math.pow(1 - r.since / L, 2), _o);
    return r.since < H ? mezcla(G.fin, G.fin, 0, _o) : mezcla(G.fin, base, suave((r.since - H) / (P.recover - H)), _o);
  }
  return mezcla(base, base, 0, _o);
}
/** ¿Está cortando el aire? (para la estela) */
export const cqcCorta = (id: CqcId, r: CqcReloj) => (r.wind > 0 && r.wind <= CONTACTO) || (r.wind <= 0 && r.since < 0.14 && r.since < CQC[id].recover);

const _S = new THREE.Vector3(), _G = new THREE.Vector3(), _t = new THREE.Vector3(), _h = new THREE.Vector3(), _tm = new THREE.Matrix4(), _ti = new THREE.Matrix4(), _w = new THREE.Matrix4();
const qU = new THREE.Quaternion(), qF = new THREE.Quaternion(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
/**
 * Lleva torso, brazos y muñeca a la postura. `w` 0..1: peso sobre la pose que ya tuviera (derribo, ingravidez). Con arma
 * de una mano, la izquierda va en guardia delante del pecho. Devuelve lo que separa cada palma de su sitio (m).
 */
export function holdMelee(rig: Map<string, THREE.Object3D>, wrist: THREE.Object3D, id: CqcId, p: Pose, w = 1, sway = 0, wrist2: THREE.Object3D | null = null): { right: number; left: number } | null {
  const torso = rig.get("mov_torso"), br = rig.get("mov_brazo_der"), bl = rig.get("mov_brazo_izq"), fr = rig.get("mov_antebrazo_der"), fl = rig.get("mov_antebrazo_izq");
  if (!torso || !br || !bl || !fr || !fl || br.parent !== torso) return null;
  const rest = torso.userData.rest as { r: THREE.Euler } | undefined;
  torso.rotation.set(rest?.r.x ?? 0, (rest?.r.y ?? 0) + p.yaw * w, (rest?.r.z ?? 0) - p.lean * 0.5 * w); torso.updateMatrix(); _tm.copy(torso.matrix); _ti.copy(_tm).invert();
  _S.set((br.position.x + bl.position.x) / 2, (br.position.y + bl.position.y) / 2 * torso.scale.y, 0).add(torso.position);
  _G.copy(p.g).add(_S); _G.y += sway * 0.03;
  const right = solveArm({ up: br, fore: fr }, PALM.der, _h.copy(_G).applyMatrix4(_ti), 1, qU, qF); br.quaternion.slerp(qU, w); fr.quaternion.slerp(qF, w);
  const ap = CQC[id].apoyo;
  const doble = !!CQC[id].doble && !!wrist2; if (doble) { _t.set(p.g.x - 0.05, p.g.y + 0.06, -p.g.z).add(_S); _t.y -= sway * 0.03; } // (espejo, un poco más alta y atrás para que no se toquen)
  else if (ap === null) _t.set(0.3 - p.yaw * 0.18, -0.16 - Math.max(0, p.yaw) * 0.2, -0.2 - sway * 0.04).add(_S); // (guardia; al golpear, la izquierda va hacia atrás)
  else _t.set(ap, 0, 0).applyQuaternion(p.q).add(_G);
  let left = 0; const L = (fl.position.length() + PALM.izq.length()) * bl.scale.y * 0.985;
  if (ap !== null) for (let a = ap; a < -0.1; a += 0.03) { _h.set(a, 0, 0).applyQuaternion(p.q).add(_G).applyMatrix4(_ti); if (_h.distanceTo(bl.position) <= L) break; _t.set(a, 0, 0).applyQuaternion(p.q).add(_G); } // (si no llega, corre la mano por el mango)
  left = solveArm({ up: bl, fore: fl }, PALM.izq, _h.copy(_t).applyMatrix4(_ti), -1, qU, qF); bl.quaternion.slerp(qU, w); fl.quaternion.slerp(qF, w);
  br.updateMatrix(); fr.updateMatrix(); _w.copy(_tm).multiply(br.matrix).multiply(fr.matrix);
  if (w > 0.995) { _h.copy(PALM.der).applyMatrix4(_w); wrist.matrixAutoUpdate = false; wrist.matrix.compose(_h, p.q, ONE).premultiply(_w.invert()); wrist.matrixWorldNeedsUpdate = true; }
  else { wrist.matrixAutoUpdate = true; _q.copy(torso.quaternion).multiply(br.quaternion).multiply(fr.quaternion).invert().multiply(p.q); wrist.quaternion.slerp(_q, w); }
 if (doble) {
    _q2.set(-p.q.x, -p.q.y, p.q.z, p.q.w); bl.updateMatrix(); fl.updateMatrix(); _w.copy(_tm).multiply(bl.matrix).multiply(fl.matrix);
    if (w > 0.995) { _h.copy(PALM.izq).applyMatrix4(_w); wrist2!.matrixAutoUpdate = false; wrist2!.matrix.compose(_h, _q2, ONE).premultiply(_w.invert()); wrist2!.matrixWorldNeedsUpdate = true; }
    else { wrist2!.matrixAutoUpdate = true; _q.copy(torso.quaternion).multiply(bl.quaternion).multiply(fl.quaternion).invert().multiply(_q2); wrist2!.quaternion.slerp(_q, w); }
  }
  return { right, left };
}
