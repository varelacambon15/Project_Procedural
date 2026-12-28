// SHAFT// — cómo se mueve y pega el Purgador (28/12): lento, enorme y casi imposible de tumbar. No dispara: anda hacia ti
// atravesando lo que haya, te destroza con las garras si te alcanza y, si te alejas, forma una bola de vacío y te la lanza.
// La vida, las apariciones y lo que aprende siguen en purger.ts. Sin DOM ni sonido: avisa y torre.ts/main.ts lo cuentan.
import * as THREE from "three";
import type { Dummy } from "./dummies";
import { PurgadorFx } from "./purgadorfx";
import { posa, purgadorModel, type Gesto } from "./purgadormodel";
import { segmentBlocked } from "./projblock";
import type { Purger } from "./purger";

export const PELEA = {
  /** Paso (m/s) antes del multiplicador de su estado; a la carrera siempre le sacas distancia. */ paso: 2.7, /** Metros por ciclo de dos pasos. */ zancada: 2.7,
  /** Vida: lo que aguanta frente a tu arma, en veces la de antes, y daño por segundo mínimo que se le supone. */ vida: 10, dpsMin: 1500,
  garra: { alcance: 3.5, arco: 0.3, golpe: 0.8, dura: 1.6, dano: 60, espera: 0.9 },
  orbe: { min: 6, max: 34, suelta: 1.15, dura: 1.75, vel: 10.5, giro: 0.75, radio: 2.7, dano: 48, vida: 5, espera: 5.2 },
  /** Distancia a la que se queda mientras acecha. */ acecho: 8.5,
} as const;
/** Daño por segundo que se le supone al jugador para calcular su vida. */
export const dpsPurgador = (dps: number) => Math.max(PELEA.dpsMin, dps * PELEA.vida);
/** Daño de la bola según lo lejos que estalle (0 fuera del radio). */
export const danoBola = (d: number) => (d >= PELEA.orbe.radio ? 0 : PELEA.orbe.dano * (1 - 0.55 * d / PELEA.orbe.radio));

export type SonidoPurga = "rugido" | "paso" | "garra" | "carga" | "orbe" | "rayo";
export interface PeleaHooks { colliders: THREE.Box3[]; suelo(x: number, z: number, y: number): number; suena(que: SonidoPurga, at: THREE.Vector3): void; tiembla(k: number): void; hiere(dmg: number, de: THREE.Vector3): void; rompe(at: THREE.Vector3, r: number): void; /** ¿Está dentro de una sala (techo alto) o en un pasillo? */ enSala(x: number, z: number): boolean; camara(): THREE.Camera }
interface Jugador { pos: THREE.Vector3; eye: THREE.Vector3; vel: THREE.Vector3 }
const V = new THREE.Vector3();
/** Canto encendido en rojo apagado: lo recorta contra una sala a oscuras sin poner ninguna luz. */
function canto(m: THREE.MeshStandardMaterial) {
  m.userData.canto = true; const antes = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { antes.call(m, s, r); s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.2,.01,.012) * pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.6);"); };
  const clave = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => `${clave()}purga`; m.needsUpdate = true;
}

/** Un cuerpo (dos tras el Desdoble). */
export class CuerpoPurga {
  readonly rig: Map<string, THREE.Object3D>; private ojo: THREE.MeshStandardMaterial | null = null; readonly g: Gesto = { paso: 0, anda: 0, t: Math.random() * 20, garra: -1, mano: 1, orbe: -1, agacha: 0, alza: 0, furia: 0 };
  private espera = 1; private orbeT = 2.4; private dado = false; private rugeT = 9 + Math.random() * 8; private rompeT = 0; private pisadas = 0;
  constructor(readonly d: Dummy, private fx: PurgadorFx, private h: PeleaHooks) { const m = purgadorModel(); this.rig = m.rig; d.ponCuerpo(m); m.root.traverse((o) => { const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!q?.name) return; if (q.name === "purga_ojo") this.ojo = q; else if (!q.userData.canto) canto(q); }); posa(this.rig, this.g); }
  get vivo() { return this.d.alive; }
  private punto(h: string, dst = new THREE.Vector3()) { return this.rig.get(h)!.getWorldPosition(dst); }
  /** Da un paso hacia delante (m) y suena cada pie que cae. */
  private anda(m: number, p: THREE.Vector3) {
    this.g.paso += m / PELEA.zancada * Math.PI * 2; const n = Math.floor(this.g.paso / Math.PI + 0.5); if (n === this.pisadas) return; this.pisadas = n; const at = this.d.group.position, l = at.distanceTo(p); this.h.suena("paso", at.clone()); this.h.tiembla(0.3 * Math.max(0, 1 - l / 22)); this.fx.rayo(this.punto(n % 2 ? "pie_izq" : "pie_der"), V.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0.05, (Math.random() - 0.5) * 2)), 0.05, 0.2);
  }
  /** Sale andando en una dirección (la cabina), agachado. */
  sale(dt: number, dir: THREE.Vector3, p: THREE.Vector3) { const v = 1.5 * dt; this.d.group.position.addScaledVector(dir, v); this.d.group.rotation.y = Math.atan2(dir.x, dir.z); this.anda(v, p); this.pose(dt, 1, 0.85, 0); }
  private pose(dt: number, anda: number, agacha: number, furia: number) {
    const g = this.g, k = 1 - Math.exp(-dt * 5); g.t += dt; g.anda += (anda - g.anda) * k; g.agacha += (agacha - g.agacha) * (1 - Math.exp(-dt * 2.6)); g.furia += (furia - g.furia) * k; g.alza = Math.min(1, g.alza + dt / 1.1); posa(this.rig, g);
    if (this.ojo) this.ojo.emissiveIntensity = (4 + furia * 2.5) * (0.75 + 0.25 * Math.sin(g.t * 7)) * (Math.sin(g.t * 2.3) * Math.sin(g.t * 5.1) > 0.86 ? 0.15 : 1) + (g.garra >= 0 || g.orbe >= 0 ? 2 : 0); this.d.group.updateMatrixWorld(true);
    if (this.fx.cuerpo(dt, ["cabeza", "torso", "torso", "brazo_izq", "brazo_der", "mano_izq", "mano_der", "cadera", "espinilla_izq", "espinilla_der"].map((n) => this.punto(n)), this.d.group.position, furia)) this.h.suena("rayo", this.d.group.position.clone().setY(this.d.group.position.y + 1.8));
  }
  /** Un fotograma de pelea. `lado` separa a los dos cuerpos del Desdoble. */
  update(dt: number, P: Purger, p: Jugador, reparto: number, rafaga: boolean, lado: number) {
    const g = this.g, pos = this.d.group.position, to = new THREE.Vector3(p.pos.x - pos.x, 0, p.pos.z - pos.z), dist = to.length() || 1; to.divideScalar(dist); const G = PELEA.garra, O = PELEA.orbe, furia = P.state === "furia" ? 1 : 0, prisa = furia ? 1.3 : 1, quieto = P.stunned; let anda = 0;
    if (!quieto) {
      const quiere = Math.atan2(to.x, to.z), dif = Math.atan2(Math.sin(quiere - this.d.group.rotation.y), Math.cos(quiere - this.d.group.rotation.y)), giro = g.garra >= 0 && g.garra * G.dura > G.golpe * 0.7 ? 0 : 2.4 * dt; this.d.group.rotation.y += THREE.MathUtils.clamp(dif, -giro, giro);
      this.espera -= dt * prisa; this.orbeT -= dt * (rafaga ? 4 : P.fireRateMul > 0 ? Math.max(0.45, P.fireRateMul) : 0);
      if (g.garra >= 0) { // zarpazo: se echa encima al soltarlo; se esquiva apartándose durante el aviso
        const a = g.garra * G.dura; g.garra += dt * prisa / G.dura; const b = g.garra * G.dura; if (a < G.golpe && b >= G.golpe * 0.75) pos.addScaledVector(to, Math.min(Math.max(0, dist - 1.7), 3.2 * dt));
        if (!this.dado && b >= G.golpe) { this.dado = true; this.h.suena("garra", this.punto("torso")); const f = V.set(Math.sin(this.d.group.rotation.y), 0, Math.cos(this.d.group.rotation.y)), en = to.dot(f); this.h.rompe(pos.clone().addScaledVector(f, 2).setY(pos.y + 1), 1.9); if (dist < G.alcance && en > G.arco && Math.abs(p.pos.y - pos.y) < 2.6) { this.h.hiere(G.dano * P.damageMul / reparto, pos.clone().setY(pos.y + 1.5)); this.h.tiembla(0.7); } else this.h.tiembla(0.15); }
        if (g.garra >= 1) { g.garra = -1; this.espera = G.espera; g.mano = g.mano > 0 ? -1 : 1; }
      } else if (g.orbe >= 0) { // bola de vacío: se forma entre las manos y sale hacia donde estás
        const a = g.orbe * O.dura; g.orbe += dt * prisa / O.dura; const b = g.orbe * O.dura, m = this.punto("mano_izq").lerp(this.punto("mano_der", V), 0.5).addScaledVector(to, 0.35); if (b < O.suelta) this.fx.formando(m, b / O.suelta); else if (a < O.suelta) { this.fx.formando(null, 0); this.fx.lanza(m, p.eye.clone().add(new THREE.Vector3(p.vel.x, 0, p.vel.z).multiplyScalar(Math.min(0.6, dist / O.vel * 0.35))).sub(m).normalize().multiplyScalar(O.vel)); this.h.suena("orbe", m); this.h.tiembla(0.12); }
        if (g.orbe >= 1) { g.orbe = -1; this.orbeT = O.espera * (0.85 + Math.random() * 0.4); }
      } else if (dist < G.alcance && this.espera <= 0 && Math.abs(dif) < 0.7) { g.garra = 0; this.dado = false; this.h.suena("rugido", this.punto("cabeza")); this.rugeT = 7 + Math.random() * 6; }
      else if (this.orbeT <= 0 && dist > O.min && dist < O.max && Math.abs(dif) < 0.4 && !segmentBlocked(this.punto("cabeza"), p.eye, this.h.colliders)) { g.orbe = 0; this.h.suena("carga", this.punto("torso")); }
      else {
        const meta = P.state === "acecho" ? PELEA.acecho : 1.9, v = Math.min(PELEA.paso * P.speedMul * dt, Math.max(0, dist - meta)); if (v > 1e-4) { const s = lado * v * 0.35; pos.x += to.x * v + to.z * s; pos.z += to.z * v - to.x * s; anda = 1; this.anda(v, p.pos); }
        if ((this.rugeT -= dt) <= 0) { this.rugeT = (furia ? 7 : 12) + Math.random() * 8; this.h.suena("rugido", this.punto("cabeza")); }
      }
      if ((this.rompeT -= dt) <= 0) { this.rompeT = 0.3; this.h.rompe(pos.clone().setY(pos.y + 0.9), 1.25); } // (cruza paredes, pero lo que se puede romper lo revienta a su paso)
    }
    const y = this.h.suelo(pos.x, pos.z, Math.max(pos.y, p.pos.y) + 0.6); pos.y += THREE.MathUtils.clamp(y - pos.y, -6 * dt, 6 * dt); this.pose(quieto ? dt * 0.15 : dt, anda, this.h.enSala(pos.x, pos.z) ? 0 : 0.7, furia);
  }
}

/** Las bolas que ya van por el aire. */
export function pasoBolas(fx: PurgadorFx, dt: number, p: Jugador, h: PeleaHooks, mul: number) {
  const O = PELEA.orbe; for (const b of [...fx.bolas]) {
    const pos = b.g.position, meta = V.copy(p.eye).sub(pos), d = meta.length() || 1; if (b.t < 1.6) b.v.lerp(meta.multiplyScalar(O.vel / d), Math.min(1, O.giro * dt)).setLength(O.vel); const de = pos.clone(); pos.addScaledVector(b.v, dt);
    const cuerpo = Math.hypot(pos.x - p.pos.x, pos.z - p.pos.z) < 0.75 && pos.y > p.pos.y - 0.2 && pos.y < p.eye.y + 0.5, choca = b.t > 0.12 && segmentBlocked(de, pos, h.colliders); if (!cuerpo && !choca && pos.y > h.suelo(pos.x, pos.z, pos.y + 0.3) + 0.12 && b.t < O.vida) continue;
    const at = choca ? de : pos.clone(); fx.quitaBola(b); fx.estalla(at, O.radio); h.suena("orbe", at); h.rompe(at, 2); const l = at.distanceTo(V.copy(p.pos).setY(p.pos.y + 0.9)), k = cuerpo ? O.dano : danoBola(l); h.tiembla(0.4 * Math.max(0, 1 - l / 14)); if (k > 0) h.hiere(k * mul, at);
  }
}
