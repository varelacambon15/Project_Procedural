// Lo que se ve de los efectos de armadura 22b (sin luces reales: solo materiales básicos y transparencia):
// - marcas naranjas sobre los enemigos (Ojo de halcón) y, a través de las paredes, del Radar pasivo;
// - el pulso del radar: un anillo que se abre a ras de suelo;
// - el holograma de la Corona del Arquitecto, que hace de señuelo unos segundos;
// - los puntos débiles (la cabeza) que brillan con el Ojo del Pozo: solo si se ven (con profundidad), no a través de paredes.
import * as THREE from "three";
import { animeFx } from "./animefx";
import type { Dummy } from "./dummies";
import { settings } from "./settings";

function diamondTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.translate(32, 32); g.rotate(Math.PI / 4);
  g.strokeStyle = "#ffb347"; g.lineWidth = 7; g.strokeRect(-17, -17, 34, 34);
  g.fillStyle = "rgba(255,140,40,0.35)"; g.fillRect(-17, -17, 34, 34);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}

/** Punto débil: anillo naranja con borde oscuro y centro brillante (se lee sobre fondos claros y oscuros). */
function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.lineWidth = 9; g.strokeStyle = "rgba(20,8,0,0.7)"; g.beginPath(); g.arc(32, 32, 22, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 5; g.strokeStyle = "#ffa040"; g.beginPath(); g.arc(32, 32, 22, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#ffd9a0"; g.beginPath(); g.arc(32, 32, 6, 0, Math.PI * 2); g.fill();
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}

export class ArmorVis {
  private tex = diamondTexture();
  private marks = new Map<Dummy, { s: THREE.Sprite; t: number }>();
  private rings: { m: THREE.Mesh; t: number; r: number }[] = [];
  private holo: { root: THREE.Group; t: number } | null = null;
  private weak = new Map<Dummy, { s: THREE.Sprite; head: THREE.Object3D | null }>();
  private glowTex = glowTexture();
  constructor(private scene: THREE.Scene) {}

  /** Marca un enemigo `sec` segundos (si ya lo está, alarga la marca). */
  mark(d: Dummy, sec: number) {
    const m = this.marks.get(d);
    if (m) { m.t = Math.max(m.t, sec); return; }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false }));
    s.renderOrder = 999; s.scale.setScalar(0.42); this.scene.add(s);
    this.marks.set(d, { s, t: sec });
  }
  /** Pulso del radar desde `at`, hasta `r` m. */
  pulse(at: THREE.Vector3, r: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(at.x, at.y + 0.06, at.z); this.scene.add(m);
    this.rings.push({ m, t: 0, r }); animeFx(this.scene).pulso(at.clone().setY(at.y + 0.1), 0xffa040, Math.min(r, 6), 0.5);
  }
  /** Holograma del jugador (Corona del Arquitecto) en `at`, `sec` segundos. */
  decoy(at: THREE.Vector3, yaw: number, sec: number) {
    this.clearHolo();
    const mat = new THREE.MeshBasicMaterial({ color: 0x66e0ff, transparent: true, opacity: 0.38, depthWrite: false });
    const root = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.95, 4, 10), mat); body.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), mat); head.position.y = 1.62;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.8, depthWrite: false }));
    halo.rotation.x = Math.PI / 2; halo.position.y = 1.9;
    root.add(body, head, halo); root.position.copy(at); root.rotation.y = yaw; this.scene.add(root); animeFx(this.scene).haz(at.clone(), at.clone().setY(at.y + 2.4), 0x4ad8ff, 0.3, 0.4); animeFx(this.scene).pulso(at.clone().setY(at.y + 0.9), 0x4ad8ff, 1.6);
    this.holo = { root, t: sec };
  }
  /** Ojo del Pozo: brillo en la cabeza de los enemigos vivos a menos de `range` m de la cámara `from` (`on` = false lo quita todo). */
  weakSpots(list: readonly Dummy[], from: THREE.Vector3, on: boolean, time: number, range = 30) {
    const seen = new Set<Dummy>();
    if (on) for (const d of list) {
      if (!d.alive || d.respawn || !d.group.visible || d.group.position.distanceTo(from) > range) continue;
      let w = this.weak.get(d);
      if (!w) {
        let head: THREE.Object3D | null = null;
        d.group.traverse((o) => { if (!head && (o as THREE.Mesh).isMesh && o.userData.zone === "head") head = o; });
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, transparent: true, depthWrite: false, toneMapped: false }));
        this.scene.add(s); w = { s, head }; this.weak.set(d, w);
      }
      if (w.head) w.head.getWorldPosition(w.s.position); else w.s.position.copy(d.center).setY(d.group.position.y + (d.kind.top ?? 1.8) * (d.kind.scale ?? 1) - 0.2);
      w.s.position.addScaledVector(from.clone().sub(w.s.position).normalize(), 0.22); // (un poco hacia la cámara: que la cabeza no lo tape)
      // (tamaño mínimo en pantalla: de lejos no se queda en un par de píxeles)
      w.s.scale.setScalar(Math.max(0.26 * (d.kind.scale ?? 1), w.s.position.distanceTo(from) * 0.016) * (1 + 0.08 * Math.sin(time * 5 + d.group.id)));
      w.s.material.opacity = 0.85;
      seen.add(d);
    }
    for (const [d, w] of this.weak) if (!seen.has(d)) { w.s.removeFromParent(); w.s.material.dispose(); this.weak.delete(d); }
  }
  /** Posición del holograma mientras dura (los enemigos van a por él). */
  get decoyPos(): THREE.Vector3 | null { return this.holo ? this.holo.root.position : null; }

  update(dt: number) {
    for (const [d, m] of this.marks) {
      m.t -= dt;
      if (m.t <= 0 || !d.alive || !d.group.visible) { m.s.removeFromParent(); m.s.material.dispose(); this.marks.delete(d); continue; }
      const c = d.center; m.s.position.set(c.x, c.y + 0.9 * (d.kind.scale ?? 1), c.z);
      m.s.material.opacity = Math.min(1, m.t * 2);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt; const k = r.t / 0.9;
      if (k >= 1) { r.m.removeFromParent(); r.m.geometry.dispose(); (r.m.material as THREE.Material).dispose(); this.rings.splice(i, 1); continue; }
      r.m.scale.setScalar(0.5 + k * r.r); (r.m.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - k);
    }
    if (this.holo) {
      const h = this.holo; h.t -= dt;
      h.root.visible = settings.reduceFlash || Math.random() > 0.07; // (parpadeo de fallo digital)
      h.root.children[2].rotation.z += dt * 2;
      if (h.t <= 0) this.clearHolo();
    }
  }
  private clearHolo() {
    if (!this.holo) return;
    this.holo.root.removeFromParent();
    this.holo.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    this.holo = null;
  }
  /** Al salir de la partida o cambiar de escena. */
  clear() { for (const w of this.weak.values()) { w.s.removeFromParent(); w.s.material.dispose(); } this.weak.clear(); for (const m of this.marks.values()) m.s.removeFromParent(); this.marks.clear(); for (const r of this.rings) r.m.removeFromParent(); this.rings = []; this.clearHolo(); }
}
