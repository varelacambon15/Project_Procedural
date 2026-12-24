// Copia holográfica del soldado con un arma en las manos: apunta con la misma postura que los enemigos y sabe por dónde
// sale el tiro. La usan la Escuadra eco (superplus.ts, disparan cuando disparas) y el Holograma señuelo (superfx.ts,
// dispara por su cuenta mientras los enemigos van a por él).
import * as THREE from "three";
import type { Dummy } from "./dummies";
import { holoSoldado, quitaHolo } from "./energiamat";
import { PALM, heldGun, holdGun, type HeldGun } from "./gunpose";
import { segmentBlocked } from "./projblock";

export interface ArmaHolo { group: THREE.Group; grip: THREE.Vector3; muzzle?: THREE.Vector3; support?: THREE.Vector3; mag?: THREE.Vector3 }

export class HoloTirador {
  readonly g: THREE.Group; readonly arma = new THREE.Group(); held: HeldGun | null = null;
  /** Dónde pisa. */ readonly p: THREE.Vector3; blanco: Dummy | null = null; /** Retroceso del último disparo (1→0). */ kick = 0;
  private vivo = true;
  constructor(scene: THREE.Scene, color: number, p: THREE.Vector3, alto: number, arma?: () => Promise<ArmaHolo | null>) {
    this.g = holoSoldado(color, alto); this.p = p; this.g.position.copy(p); this.arma.position.copy(PALM.der);
    (this.rig?.get("mov_antebrazo_der") ?? this.g).add(this.arma); scene.add(this.g);
    void arma?.().then((w) => {
      if (!w || !this.vivo) return; const mat = this.material(), caja = new THREE.Group();
      if (w.muzzle && w.support) this.held = heldGun(w.group, w.grip, w.muzzle, w.support, false, w.mag); w.group.position.sub(w.grip); caja.add(w.group);
      w.group.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.userData.compartida = true; if (mat) m.material = mat; } }); this.arma.add(caja);
    }).catch(() => undefined);
  }
  private get rig() { return this.g.userData.rig as Map<string, THREE.Object3D> | undefined; }
  private material(): THREE.Material | null { let r: THREE.Material | null = null; this.g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !r) r = m.material as THREE.Material; }); return r; }
  /** Altura del pecho: desde ahí ve y desde ahí se le ve. */
  get pecho() { return this.p.clone().setY(this.p.y + 1.3); }
  /** Boca del cañón (mientras no llega el arma, a la altura del hombro). */
  boca() { return this.held ? this.arma.localToWorld(this.held.muzzle.clone()) : this.g.localToWorld(new THREE.Vector3(0, 1.4, 0.8)); }
  /** Enemigos a tiro desde el pecho, del más cercano al más lejano. */
  aTiro(list: Dummy[], max: number) { const o = this.pecho; return list.filter((d) => d.center.distanceTo(o) < max && !segmentBlocked(o, d.center)).sort((x, y) => x.center.distanceToSquared(o) - y.center.distanceToSquared(o)); }
  /** Se encara a un punto (`giro` rad como mucho; sin él, de golpe) y sostiene el arma apuntando. Devuelve lo que le falta por girar. */
  encara(at: THREE.Vector3, dt: number, giro = Infinity): number {
    this.g.position.copy(this.p); this.kick = Math.max(0, this.kick - dt * 7);
    const to = at.clone().sub(this.pecho), want = Math.atan2(to.x, to.z), d = Math.atan2(Math.sin(want - this.g.rotation.y), Math.cos(want - this.g.rotation.y)), m = THREE.MathUtils.clamp(d, -giro, giro); this.g.rotation.y += m;
    // (misma postura que los soldados: hombro, empuñadura y guardamanos; eje del modelo: +X al frente)
    if (this.rig && this.held) holdGun(this.rig, this.arma, this.held, new THREE.Vector3(Math.hypot(to.x, to.z), to.y, 0).normalize(), 1, this.kick, 0);
    return Math.abs(d - m);
  }
  quita() { this.vivo = false; quitaHolo(this.g); }
}
