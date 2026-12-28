// Franjas tachadas (etapa 3, nivel 8): bloques negros que se corren por la sala. Se atraviesan andando, pero ni la vista ni las balas cruzan su
// borde: desde dentro no se ve ni se dispara hacia fuera, ni al revés; dos que estén dentro sí se ven. `Paso` es la cuenta pura.
import * as THREE from "three";
import type { Franja, Nivel } from "../../data/niveles/tipos";
import { secretSound } from "../audio";

export interface Rect { x0: number; x1: number; z0: number; z1: number }
export class Paso {
  /** Lo que ha menguado (0 a 1). */ m = 0; t = 0; constructor(readonly f: Franja) { this.t = f.desfase ?? 0; }
  tick(dt: number, mengua: boolean) { this.t += dt; if (mengua && this.f.mengua) this.m = Math.min(1, this.m + dt / this.f.mengua.s); }
  /** Dónde está ahora: va de `de` a `a`, para, y vuelve. */
  rect(): Rect {
    const { f } = this, L = Math.hypot(f.a[0] - f.de[0], f.a[1] - f.de[1]), va = L / f.v, para = f.para ?? 0, T = 2 * (va + para) || 1, t = ((this.t % T) + T) % T, k = !L ? 0 : t < va ? t / va : t < va + para ? 1 : t < 2 * va + para ? 1 - (t - va - para) / va : 0;
    const x = f.de[0] + (f.a[0] - f.de[0]) * k, z = f.de[1] + (f.a[1] - f.de[1]) * k, w = f.w + ((f.mengua?.w ?? f.w) - f.w) * this.m, d = f.d + ((f.mengua?.d ?? f.d) - f.d) * this.m; return { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
  }
}
const en = (r: Rect, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
/** ¿Se interpone su borde entre dos puntos? */
export function corta(r: Rect, ax: number, az: number, bx: number, bz: number): boolean {
  const a = en(r, ax, az), b = en(r, bx, bz); if (a && b) return false; if (a || b) return true;
  let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[ax, bx - ax, r.x0, r.x1], [az, bz - az, r.z0, r.z1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; } const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 > t1) return false; }
  return true;
}
/** Negro mate con tachones: rayas horizontales de tinta que apenas se distinguen y un filo de luz arriba y abajo. */
const tinta = (alto: number) => new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uH: { value: alto } }, side: THREE.DoubleSide,
  vertexShader: "varying vec3 vP; varying float vY; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vY = position.y + 0.5; gl_Position = projectionMatrix * viewMatrix * p; }",
  fragmentShader: "uniform float uT; uniform float uH; varying vec3 vP; varying float vY; float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } void main() { float y = vY * uH, s = vP.x + vP.z, f = floor(y / 0.34), l = step(0.24, fract(y / 0.34)), g = h(vec2(floor(s * 0.55 + h(vec2(f, 1.0)) * 7.0), f)); float c = 0.004 + 0.016 * (1.0 - l) * step(0.35, g) + 0.006 * h(floor(vec2(s * 40.0, y * 40.0)) + floor(uT * 8.0)); float b = smoothstep(0.06, 0.0, y) + smoothstep(0.05, 0.0, uH - y); gl_FragColor = vec4(vec3(c) + vec3(0.62, 0.66, 0.68) * b * 0.55, 1.0); }" });
export interface MundoFranja { n: Nivel; O: THREE.Vector3; zg(z: string): THREE.Group; tiene(m: string): boolean; shootables: THREE.Object3D[] }
export class FranjaMontada {
  readonly k: Paso; r: Rect; private readonly m: THREE.Mesh; private readonly diana: THREE.Mesh; private dentro = false;
  constructor(readonly f: Franja, private readonly s: MundoFranja) {
    this.k = new Paso(f); this.r = this.k.rect(); const caja = new THREE.BoxGeometry(1, 1, 1);
    this.m = new THREE.Mesh(caja, tinta(f.alto)); this.m.userData.noMerge = this.m.userData.noBlock = true; this.m.castShadow = this.m.receiveShadow = false; this.m.frustumCulled = false; s.zg(f.zona).add(this.m);
    this.diana = new THREE.Mesh(caja, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); this.diana.userData = { surface: "rubber", sinFisica: true, onShot: () => undefined }; this.diana.raycast = function (this: THREE.Mesh, r, h) { const n = h.length; THREE.Mesh.prototype.raycast.call(this, r, h); for (let i = n; i < h.length; i++) h[i].face = null; }; s.shootables.push(this.diana); this.pon();
  }
  private pon() { const { r, f, s } = this, y = f.y ?? 0; for (const [m, d] of [[this.m, 0], [this.diana, 1]] as const) { m.position.set((r.x0 + r.x1) / 2, y + f.alto / 2, (r.z0 + r.z1) / 2); if (d) m.position.add(s.O); m.scale.set(r.x1 - r.x0, f.alto, r.z1 - r.z0); if (d) m.updateMatrixWorld(true); } }
  /** ¿No se ven estos dos puntos por culpa suya? */
  tapa(ax: number, ay: number, az: number, bx: number, by: number, bz: number) { const y = this.f.y ?? 0, alto = y + this.f.alto; return Math.min(ay, by) < alto && Math.max(ay, by) > y - 0.5 && corta(this.r, ax, az, bx, bz); }
  update(dt: number, p: THREE.Vector3) {
    this.k.tick(dt, !!this.f.mengua && this.s.tiene(this.f.mengua.con)); this.r = this.k.rect(); this.pon(); (this.m.material as THREE.ShaderMaterial).uniforms.uT.value = this.k.t;
    const d = en(this.r, p.x - this.s.O.x, p.z - this.s.O.z) && Math.abs(p.y - (this.f.y ?? 0)) < this.f.alto; if (d !== this.dentro) { this.dentro = d; secretSound(d ? "stop" : "move", 3); }
  }
}
