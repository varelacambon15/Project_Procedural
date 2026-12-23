// Pisada de los humanoides: cada pie se PLANTA en un punto del mundo y no se mueve hasta que lo levanta; la pierna se
// resuelve hacia él (cadera → tobillo). Así no hay deslizamiento a ninguna velocidad ni de lado o de espaldas.
// Talón, planta y punta: aterriza con el talón, apoya plano y despega con la punta. Solo matemática, sin mallas nuevas.
import * as THREE from "three";
import { solveArm } from "./gunpose";

export interface Foot { /** Punto de apoyo (mundo). */ x: number; z: number; yaw: number; /** Altura del vuelo (m) y cabeceo del pie (rad, + = punta arriba). */ y: number; pitch: number; swing: boolean; t: number; dur: number; fx: number; fz: number; fyaw: number }
/** Medidas en el marco del modelo (sin escalar): cadera, tobillo y largos. */
export interface LegGeo { hipX: number; hipY: number; hipZ: number; /** Altura del tobillo sobre la suela. */ ankle: number; /** Muslo + tibia hasta el tobillo. */ len: number; toe: number; heel: number }

const lerp = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), ease = (k: number) => k * k * (3 - 2 * k);
const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Ciclo del paso a `v` m/s para una pierna de escala `s`: duración (s) y fracción del ciclo con el pie en el suelo. */
export function gait(v: number, s: number): { T: number; duty: number } {
  const u = v / Math.sqrt(s), k = clamp((u - 0.6) / 3.6, 0, 1), duty = lerp(0.64, 0.36, k), T0 = lerp(1.1, 0.62, Math.sqrt(k)) * Math.sqrt(s);
  return { T: Math.min(T0, (0.74 * s) / Math.max(0.05, v * duty)), duty };
}

export class Footwork {
  /** 0 = izquierdo, 1 = derecho. */
  readonly feet: Foot[] = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, y: 0, pitch: 0, swing: false, t: 0, dur: 0.3, fx: 0, fz: 0, fyaw: 0 }));
  /** Avance del ciclo (vueltas) y bajada de la cadera (m, sin escalar). */
  phase = 0; dip = 0; vx = 0; vz = 0; ready = false; private lx = 0; private lz = 0;
  /** Pasos dados (contador) para el sonido. */ steps = 0;
  reset() { this.ready = false; }
  private home(i: number, x: number, z: number, yaw: number, s: number, g: LegGeo, split: number): [number, number] {
    const side = (i ? 1 : -1) * g.hipZ * s, fwd = (g.hipX + (i ? -split : split)) * s, c = Math.cos(yaw), n = Math.sin(yaw);
    return [x + n * fwd - c * side, z + c * fwd + n * side]; // (+Z del modelo = derecha del soldado = −X del juego mirando a +Z)
  }
  /** `split` = adelanto del pie izquierdo al encarar; `crouch` = cuánto se agacha (m, sin escalar). */
  step(dt: number, x: number, z: number, yaw: number, s: number, g: LegGeo, split = 0, crouch = 0) {
    const jump = Math.hypot(x - this.lx, z - this.lz);
    if (!this.ready || jump > 0.8 * s) { this.feet.forEach((f, i) => { [f.x, f.z] = this.home(i, x, z, yaw, s, g, split); f.yaw = yaw; f.y = f.pitch = 0; f.swing = false; }); this.vx = this.vz = 0; this.lx = x; this.lz = z; this.ready = true; this.dip = crouch; return; }
    const k = Math.min(1, dt * 14), iv = 1 / Math.max(1e-4, dt); this.vx += ((x - this.lx) * iv - this.vx) * k; this.vz += ((z - this.lz) * iv - this.vz) * k; this.lx = x; this.lz = z;
    const v = Math.hypot(this.vx, this.vz), moving = v > 0.18 * s, { T, duty } = gait(v, s), lift = lerp(0.07, 0.2, clamp(v / 4, 0, 1)) * s;
    if (moving) this.phase += dt / T;
    this.feet.forEach((f, i) => {
      const o = this.feet[1 - i], [hx, hz] = this.home(i, x, z, yaw, s, g, moving ? 0 : split), ph = (((this.phase + i * 0.5) % 1) + 1) % 1, start = () => { f.swing = true; f.t = 0; f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; };
      if (moving) {
        // Se levanta cuando toca por el ciclo, o antes si la cadera ya se ha ido demasiado lejos
        const far = Math.hypot(f.x - hx, f.z - hz) > 0.52 * s;
        if (!f.swing && ((ph >= duty && ph < 0.97) || (far && !o.swing))) { start(); f.dur = Math.max(0.09, (ph >= duty ? 1 - ph : 1 - duty) * T); }
      } else if (!f.swing && !o.swing && (Math.hypot(f.x - hx, f.z - hz) > 0.13 * s || Math.abs(wrapA(yaw - f.yaw)) > 0.45)) { start(); f.dur = 0.26 * Math.sqrt(s); }
      if (f.swing) {
        f.t += dt; const u = Math.min(1, f.t / f.dur), e = ease(clamp((u - 0.1) / 0.78, 0, 1)), left = f.dur - f.t; // (negativo en el último fotograma: compensa el pico de tiempo)
        // Aterriza por delante de donde estará la cadera: medio apoyo de ventaja
        const ax = hx + (moving ? this.vx * (left + (T * duty) / 2) : 0), az = hz + (moving ? this.vz * (left + (T * duty) / 2) : 0);
        f.x = lerp(f.fx, ax, e); f.z = lerp(f.fz, az, e); f.yaw = f.fyaw + wrapA(yaw - f.fyaw) * e; f.y = Math.sin(Math.PI * Math.pow(u, 0.8)) * lift;
        const fw = moving ? clamp((this.vx * Math.sin(yaw) + this.vz * Math.cos(yaw)) / v, -1, 1) : 0;
        f.pitch = (u < 0.35 ? -0.55 * (1 - u / 0.35) : 0.28 * ease((u - 0.35) / 0.65)) * Math.max(0, fw) * clamp(v / 1.6, 0, 1);
        if (u >= 1) { f.swing = false; f.y = 0; f.t = 0; this.steps++; }
      } else {
        // Apoyo: el talón baja en el primer 15 % y se despega en el último 35 %
        f.t += dt; const w = moving ? clamp(ph / duty, 0, 1) : 0.5, fw = moving ? Math.max(0, (this.vx * Math.sin(yaw) + this.vz * Math.cos(yaw)) / v) * clamp(v / 1.6, 0, 1) : 0;
        const want = w < 0.15 ? 0.28 * (1 - w / 0.15) * fw : w > 0.65 ? -0.55 * ease((w - 0.65) / 0.35) * fw : 0; f.pitch += (want - f.pitch) * Math.min(1, dt * 40);
      }
    });
    // La cadera baja lo justo para que las dos piernas lleguen a sus apoyos
    let need = crouch; for (const [i, f] of this.feet.entries()) { const [hx, hz] = this.home(i, x, z, yaw, s, g, 0), a = this.ankleOf(f, g, s), d = Math.hypot(a.x - hx, a.z - hz) / s, L = g.len * 0.992; need = Math.max(need, g.hipY - (a.y / s + Math.sqrt(Math.max(0.05, L * L - d * d)))); }
    need = Math.min(0.34, need); this.dip += (need - this.dip) * Math.min(1, dt * (need > this.dip ? 26 : 9));
  }
  private _a = { x: 0, y: 0, z: 0 };
  /** Tobillo (mundo, `y` sobre el suelo): el pie gira sobre el talón o sobre la punta, que son los que no se mueven. */
  ankleOf(f: Foot, g: LegGeo, s: number) {
    const p = f.pitch, piv = p < 0 ? g.toe : -g.heel, c = Math.cos(p), n = Math.sin(p), fx = piv + (-piv * c - g.ankle * n), fy = -piv * n + g.ankle * c; // (desde el centro de la suela, en el plano del pie)
    this._a.x = f.x + Math.sin(f.yaw) * fx * s; this._a.z = f.z + Math.cos(f.yaw) * fx * s; this._a.y = f.y + fy * s; return this._a;
  }
}

const NZ = new THREE.Vector3(0, 0, -1), KNEE = [new THREE.Vector3(1, 0.1, -0.16), new THREE.Vector3(1, 0.1, 0.16)], _t = new THREE.Vector3(), _h = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _p = new THREE.Quaternion(), qU = new THREE.Quaternion(), qF = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
/** Medidas de la pierna de un modelo ya montado. */
export function legGeo(rig: Map<string, THREE.Object3D>, footLen = 1): LegGeo | null {
  const th = rig.get("mov_muslo_der"), sh = rig.get("mov_espinilla_der"); if (!th || !sh) return null; const L = sh.userData.shin as number | undefined ?? 0.55, k = (L / 0.55) * footLen * th.scale.y, ankle = 0.11 * k;
  const rest = th.userData.rest as { p: THREE.Vector3 } | undefined, p = rest?.p ?? th.position;
  return { hipX: p.x + sh.position.x * 0.5, hipY: p.y, hipZ: Math.abs(p.z) + Math.abs(sh.position.z) * 0.6, ankle, len: sh.position.length() * th.scale.y + L * th.scale.y - ankle, toe: 0.1 * k, heel: 0.1 * k };
}
/** Aplica la pisada a los huesos. `inner` = nodo del GLB (+X al frente) con su matriz del mundo ya al día; `w` peso sobre la pose. */
export function poseLegs(fw: Footwork, rig: Map<string, THREE.Object3D>, inner: THREE.Object3D, g: LegGeo, s: number, floor: number, w = 1): number {
  let err = 0; _m.copy(inner.matrixWorld).invert(); inner.getWorldQuaternion(_r).invert();
  fw.feet.forEach((f, i) => {
    const n = i ? "der" : "izq", th = rig.get("mov_muslo_" + n), sh = rig.get("mov_espinilla_" + n), ft = rig.get("pie_" + n); if (!th || !sh || sh.parent !== th) return;
    const a = fw.ankleOf(f, g, s); _t.set(a.x, floor + a.y, a.z).applyMatrix4(_m);
    if (th.parent !== inner) return; const L = (sh.userData.shin as number | undefined ?? 0.55);
    err = Math.max(err, solveArm({ up: th, fore: sh }, _h.set(0, -(L - g.ankle / th.scale.y), 0), _t, 1, qU, qF, 3, KNEE[i], NZ)); th.quaternion.slerp(qU, w); sh.quaternion.slerp(qF, w);
    if (ft) { _q.setFromAxisAngle(Y, f.yaw - Math.PI / 2).multiply(_p.setFromAxisAngle(Z, f.pitch)).premultiply(_r); _p.copy(th.quaternion).multiply(sh.quaternion).invert(); ft.quaternion.identity().slerp(_p.multiply(_q), w); }
  });
  return err;
}

/** Separa la bota de la tibia (por triángulos, bajo el tobillo) en un nodo `pie_*` que cuelga de ella. Una vez por modelo. */
export function splitFeet(root: THREE.Object3D) {
  for (const n of ["der", "izq"]) {
    const sh = root.getObjectByName("mov_espinilla_" + n); if (!sh || sh.getObjectByName("pie_" + n)) continue;
    const meshes: THREE.Mesh[] = []; sh.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); }); sh.updateWorldMatrix(true, true); const inv = sh.matrixWorld.clone().invert(), v = new THREE.Vector3(); let low = 0;
    for (const m of meshes) { const P = m.geometry.attributes.position, M = inv.clone().multiply(m.matrixWorld); for (let i = 0; i < P.count; i++) low = Math.min(low, v.fromBufferAttribute(P, i).applyMatrix4(M).y); }
    const L = -low, ankle = -(L - 0.11 * (L / 0.55)), foot = new THREE.Group(); foot.name = "pie_" + n; foot.position.set(0, ankle, 0); sh.userData.shin = L;
    for (const m of meshes) {
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = src.attributes.position, M = inv.clone().multiply(m.matrixWorld), up: number[] = [], dn: number[] = [];
      for (let t = 0; t < P.count; t += 3) { let y = -9; for (let k = 0; k < 3; k++) y = Math.max(y, v.fromBufferAttribute(P, t + k).applyMatrix4(M).y); (y < ankle + 0.035 ? dn : up).push(t, t + 1, t + 2); }
      if (!dn.length) continue;
      const pick = (idx: number[], X?: THREE.Matrix4) => { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(src.attributes)) { const A = a as THREE.BufferAttribute, C = A.array.constructor as Float32ArrayConstructor, out = new C(idx.length * A.itemSize); idx.forEach((s, d) => { for (let c = 0; c < A.itemSize; c++) out[d * A.itemSize + c] = A.array[s * A.itemSize + c]; }); g.setAttribute(k, new THREE.BufferAttribute(out, A.itemSize, A.normalized)); } if (X) g.applyMatrix4(X); return g; };
      const f = new THREE.Mesh(pick(dn, new THREE.Matrix4().makeTranslation(0, -ankle, 0).multiply(M)), m.material); f.name = m.name || "pie"; foot.add(f); if (up.length) m.geometry = pick(up); else m.visible = false;
    }
    if (foot.children.length) sh.add(foot);
  }
}
