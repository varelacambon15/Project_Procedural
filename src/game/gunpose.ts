// Cómo empuñan el arma los enemigos: la postura parte del ARMA (hombro, dirección del cañón) y los dos brazos se
// resuelven hacia ella con cinemática inversa de dos huesos: derecha en la empuñadura, izquierda en el guardamanos.
// Ejes del GLB: +X al frente, +Y arriba, +Z a la derecha del soldado. Solo matemática: ni mallas, ni luces, ni materiales.
import * as THREE from "three";

/** Lo que hace falta saber del arma, en su marco (+X = cañón), medido desde la empuñadura. */
export interface HeldGun { /** Guardamanos (mano izquierda). */ support: THREE.Vector3; /** Boca del cañón. */ muzzle: THREE.Vector3; /** De la empuñadura a la cantonera (m). */ stock: number; /** Pozo del cargador. */ mag: THREE.Vector3; /** Arma corta: brazos extendidos y las dos manos juntas. */ short: boolean }
export const heldGun = (group: THREE.Object3D, grip: THREE.Vector3, muzzle: THREE.Vector3, support: THREE.Vector3, short: boolean, mag?: THREE.Vector3): HeldGun => {
  const inv = new THREE.Matrix4(), box = new THREE.Box3(), b = new THREE.Box3(); group.updateMatrixWorld(true); inv.copy(group.matrixWorld).invert();
  group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(b.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld).applyMatrix4(inv)); });
  return { support: support.clone().sub(grip), muzzle: muzzle.clone().sub(grip), stock: Math.max(0, grip.x - box.min.x), mag: mag ? mag.clone().sub(grip) : new THREE.Vector3(0.1, -0.12, 0), short };
};

/** Palma de cada mano en el marco de su antebrazo (la derecha es donde cuelga la muñeca del arma). */
export const PALM = { der: new THREE.Vector3(0.1, -0.36, 0.04), izq: new THREE.Vector3(0.1, -0.36, -0.04) };
/** Giro del torso al encarar (rad): adelanta el hombro izquierdo para llegar al guardamanos. */
export const BLADE = -0.42;

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const v = () => new THREE.Vector3(), _a = v(), _b = v(), _c = v(), _d = v(), _e = v(), _t = v(), _u = v(), _l = v(), _n = v(), _p = v(), _h = v();
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);

/** Giro que lleva el par (eje, normal) `a1,n1` al par `a2,n2` (se ortogonalizan). */
function pairQuat(a1: THREE.Vector3, n1: THREE.Vector3, a2: THREE.Vector3, n2: THREE.Vector3, out: THREE.Quaternion) {
  const base = (a: THREE.Vector3, n: THREE.Vector3, m: THREE.Matrix4) => { _a.copy(a).normalize(); _b.copy(n).addScaledVector(_a, -n.dot(_a)).normalize(); return m.makeBasis(_a, _b, _c.crossVectors(_a, _b)); };
  base(a1, n1, _m); base(a2, n2, _m2); return out.setFromRotationMatrix(_m2.multiply(_m.transpose()));
}
/** Orientación del arma con el cañón hacia `f` y sin ladear. */
export function gunQuat(f: THREE.Vector3, out: THREE.Quaternion) { return pairQuat(X, Y, f, Math.abs(f.y) > 0.98 ? X : Y, out); }

export interface ArmNodes { up: THREE.Object3D; fore: THREE.Object3D }
/**
 * Lleva la palma (`hand`, marco del antebrazo) al punto `target` del marco del padre del brazo. Devuelve en `qUp` y
 * `qFore` los giros locales. Tras la solución exacta corrige lo que meten las escalas por tipo (hombros anchos…).
 */
export function solveArm(arm: ArmNodes, hand: THREE.Vector3, target: THREE.Vector3, side: 1 | -1, qUp: THREE.Quaternion, qFore: THREE.Quaternion, it = 3, pole?: THREE.Vector3, hinge = Z): number {
  const S = arm.up.position, k = arm.up.scale; _u.copy(arm.fore.position).multiply(k); _l.copy(hand).multiply(arm.fore.scale).multiplyScalar(k.y);
  const A = _u.length(), B = _l.length(), goal = _t.copy(target); let err = 0;
  for (let i = 0; i < it; i++) {
    _d.copy(goal).sub(S); const D = Math.min((A + B) * 0.998, Math.max(Math.abs(A - B) * 1.05, _d.length())); _d.normalize();
    const ca = (A * A + D * D - B * B) / (2 * A * D), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    if (pole) _p.copy(pole); else _p.set(-0.25, -1, side * 0.5); _p.addScaledVector(_d, -_p.dot(_d)).normalize(); // (codo abajo y algo hacia fuera)
    _e.copy(_d).multiplyScalar(A * ca).addScaledVector(_p, A * sa); // codo respecto al hombro
    _h.copy(_d).multiplyScalar(D).sub(_e); _n.crossVectors(_e, _h).normalize();
    pairQuat(_u, hinge, _e, _n, qUp); pairQuat(_l, hinge, _h, _n, _q); qFore.copy(qUp).invert().multiply(_q);
    // Dónde cae de verdad la palma, con las escalas del hueso
    _h.copy(hand).multiply(arm.fore.scale).applyQuaternion(qFore).add(arm.fore.position).multiply(k).applyQuaternion(qUp).add(S);
    _h.sub(target); err = _h.length(); if (err < 0.002) break; goal.sub(_h);
  }
  return err;
}

/** Sitio de la empuñadura respecto al centro de los hombros y dirección del cañón en reposo (arma baja, cruzada). */
export function gunStance(g: HeldGun, aim: number, dir: THREE.Vector3, kick: number, grip: THREE.Vector3, f: THREE.Vector3) {
  if (g.short) { grip.set(0.3 + 0.16 * aim, -0.31 + 0.25 * aim, 0.03); f.set(0.8, -0.58, -0.12); }
  else { const x = Math.min(0.38, Math.max(0.22, g.stock + 0.08)); grip.set(x - 0.05 * (1 - aim), -0.33 + 0.27 * aim, 0.13 - 0.02 * aim); f.set(0.72, -0.42, -0.5); }
  f.normalize().lerp(dir, aim).normalize(); grip.addScaledVector(f, -0.045 * kick); f.y += 0.07 * kick; f.normalize();
}

const _n2 = new THREE.Vector3();
/** Recorrido de la mano al recargar (`k` 0..1): `off` = fuera del guardamanos, `belt` = del cargador al cinto. */
export function reloadPath(k: number): { off: number; belt: number } {
  const e = (a: number, b: number) => { const x = Math.min(1, Math.max(0, (k - a) / (b - a))); return x * x * (3 - 2 * x); };
  return { off: e(0, 0.18) - e(0.84, 1), belt: e(0.24, 0.44) - e(0.52, 0.74) };
}
const qU = new THREE.Quaternion(), qF = new THREE.Quaternion(), _G = v(), _f = v(), _S = v(), _g = v(), _tm = new THREE.Matrix4(), _ti = new THREE.Matrix4(), _w = new THREE.Matrix4();
export interface GripResult { /** Separación palma-arma (m). */ right: number; left: number; /** Cuánto se ha acercado la izquierda por el guardamanos por no llegar (m). */ slide: number; /** Boca del arma en el marco del modelo. */ muzzle: THREE.Vector3 }
/**
 * Coloca torso, brazos y muñeca. `dir` = dirección del blanco en el marco del modelo; `aim` 0..1 encarar; `w` 0..1 peso
 * sobre la pose que ya tuviera (golpes a mano, ingravidez). `drop` baja el arma (brazo tocado).
 */
export function holdGun(rig: Map<string, THREE.Object3D>, wrist: THREE.Object3D, g: HeldGun, dir: THREE.Vector3, aim: number, kick: number, drop: number, w = 1, leftFree = 0, reload = -1): GripResult | null {
  const torso = rig.get("mov_torso"), br = rig.get("mov_brazo_der"), bl = rig.get("mov_brazo_izq"), fr = rig.get("mov_antebrazo_der"), fl = rig.get("mov_antebrazo_izq");
  if (!torso || !br || !bl || !fr || !fl || br.parent !== torso) return null;
  const rest = torso.userData.rest as { r: THREE.Euler } | undefined, blade = (g.short ? 0.25 : 1) * BLADE * (0.55 + 0.45 * aim) * w;
  torso.rotation.set(rest?.r.x ?? 0, (rest?.r.y ?? 0) + blade, rest?.r.z ?? 0); torso.updateMatrix(); _tm.copy(torso.matrix); _ti.copy(_tm).invert();
  // Centro de los hombros en el marco del modelo (sin el giro del torso, para que el arma no baile con él)
  _S.set((br.position.x + bl.position.x) / 2, (br.position.y + bl.position.y) / 2 * torso.scale.y, 0).add(torso.position);
  gunStance(g, aim, dir, kick, _G, _f); _G.y -= drop * 0.16; _G.add(_S); gunQuat(_f, _q2);
  const right = solveArm({ up: br, fore: fr }, PALM.der, _g.copy(_G).applyMatrix4(_ti), 1, qU, qF); br.quaternion.slerp(qU, w); fr.quaternion.slerp(qF, w);
  // Mano izquierda: si no llega al guardamanos, se desliza hacia el cajón hasta llegar
  const reach = (fl.position.length() * bl.scale.y + PALM.izq.length() * bl.scale.y) * 0.985; let slide = 0; const s = _h.clone();
  for (;; slide += 0.02) { s.copy(g.support); s.x = Math.max(0.08, s.x - slide); s.applyQuaternion(_q2).add(_G).applyMatrix4(_ti); if (s.distanceTo(bl.position) <= reach || g.support.x - slide <= 0.08) break; }
  if (reload >= 0) { // mano izquierda: suelta el cargador, baja al cinto a por otro, lo mete y vuelve al guardamanos
    const r = reloadPath(reload); _h.copy(g.mag).setY(g.mag.y - 0.06).applyQuaternion(_q2).add(_G); _n2.set(0.12, torso.position.y - 0.02, bl.position.z - 0.06); _h.lerp(_n2, r.belt).applyMatrix4(_ti); s.lerp(_h, r.off);
  }
  const left = solveArm({ up: bl, fore: fl }, PALM.izq, s, -1, qU, qF); const wl = w * (1 - leftFree); bl.quaternion.slerp(qU, wl); fl.quaternion.slerp(qF, wl);
  // El arma: orientación exacta (la muñeca deshace los giros y las escalas de los huesos de los que cuelga)
  br.updateMatrix(); fr.updateMatrix(); _w.copy(_tm).multiply(br.matrix).multiply(fr.matrix);
  if (w > 0.995) { _h.copy(PALM.der).applyMatrix4(_w); wrist.matrixAutoUpdate = false; wrist.matrix.compose(_h, _q2, ONE).premultiply(_w.invert()); wrist.matrixWorldNeedsUpdate = true; }
  else { wrist.matrixAutoUpdate = true; _q.copy(torso.quaternion).multiply(br.quaternion).multiply(fr.quaternion).invert().multiply(_q2); wrist.quaternion.slerp(_q, w); }
  return { right, left, slide, muzzle: g.muzzle.clone().applyQuaternion(_q2).add(_G) };
}
