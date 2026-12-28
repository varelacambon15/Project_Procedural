// Sellos de la copia maestra (etapa 3, nivel 9): cada tantos segundos devuelven su sala a como estaba, muertos incluidos, hasta que alguien
// los rompe. El último restaura a quien esté pisando su círculo. `Cuenta` es la cuenta pura.
import * as THREE from "three";
import type { Efecto, Sello } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { gateSound, secretSound } from "../audio";
import { B, C, range, T, X90 } from "../props/detail";
import type { Montaje } from "./obra";

export const SELLO = { /** Radio del círculo que cura. */ r: 3.2, /** Segundos en los que avisa de que va a sonar. */ avisa: 4 };
export class Cuenta {
  t: number; constructor(readonly cada: number, primero = cada) { this.t = primero; }
  /** Corre solo mientras haya alguien en su sala o algo que restaurar. */
  tick(dt: number, corre: boolean): "avisa" | "tic" | "restaura" | null {
    if (!corre) { this.t = Math.max(this.t, Math.min(this.cada, SELLO.avisa + 2)); return null; } const a = this.t; this.t -= dt; if (this.t <= 0) { this.t += this.cada; return "restaura"; }
    if (a > SELLO.avisa && this.t <= SELLO.avisa) return "avisa"; return this.t < SELLO.avisa && Math.floor(a) !== Math.floor(this.t) ? "tic" : null;
  }
  get k() { return 1 - this.t / this.cada; }
}
export interface MundoSello { O: THREE.Vector3; m: Montaje; zg(z: string): THREE.Group; tiene(m: string): boolean; haz(e: Efecto[]): void; /** Vuelve a poner a los caídos de un encuentro; dice cuántos. */ restaura(id: string): number; /** ¿Le falta alguien? */ falta(id: string): boolean; cura(): void; escena(): THREE.Scene | null; aviso(k: "vuelven" | "cura" | "roto"): void }
const ORO = 0xffb648, ROJO = 0xff4a2c, CIAN = 0x7fe0ff;
export class SelloMontado {
  readonly k: Cuenta; private readonly aro: THREE.Mesh; private readonly u = { uK: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(ORO) }, uP: { value: 0 } }; private readonly disco: THREE.Group; private readonly suelo: THREE.Mesh | null = null; private roto = false; private dichos = 0;
  constructor(readonly l: Sello, private readonly s: MundoSello) {
    this.k = new Cuenta(l.cada, l.primero); const giro = l.giro ?? 0, z = s.zg(l.zona);
    // (un atril de hierro con el disco matriz de canto, sujeto por tres garras, y su cera)
    z.add(s.m.suelta([B("dark", 1.5, 0.14, 0.9, 0, 0.07, 0, undefined, 0.02), B("metal", 1.2, 0.1, 0.7, 0, 0.19, 0, undefined, 0.02), ...[-1, 1].flatMap((q) => [B("dark", 0.16, 1.5, 0.3, q * 0.72, 0.95, -0.06, [0, 0, q * 0.05], 0.03), B("steel", 0.06, 1.1, 0.06, q * 0.6, 0.85, 0.12, undefined, 0), C("yellow", 0.05, 0.1, q * 0.72, 1.72, 0.04, undefined, 1, 12)]), B("dark", 1.3, 0.16, 0.24, 0, 2.18, -0.06, undefined, 0.03), ...range(4).map((i) => B("rubber", 0.05, 0.5, 0.05, -0.3 + i * 0.2, 0.42, -0.3, undefined, 0)), B("metal", 0.9, 0.34, 0.24, 0, 0.44, 0.14, [-0.3, 0, 0], 0.02), ...range(5).map((i) => C(i === 2 ? "red" : "steel", 0.03, 0.03, -0.28 + i * 0.14, 0.5, 0.27, [X90[0] - 0.3, 0, 0], 1, 12))], l.x, l.y, l.z, giro));
    this.disco = s.m.suelta([C("steel", 0.62, 0.05, 0, 0, 0, X90, 1, 48), C("dark", 0.56, 0.056, 0, 0, 0, X90, 1, 48), ...range(4).map((i) => T("steel", 0.24 + i * 0.09, 0.006, 0, 0, 0.03)), C("red", 0.2, 0.09, 0, 0, 0, X90, 1.06, 28), ...range(9).map((i) => C("red", 0.05, 0.075, Math.cos(i * 0.698) * 0.19, Math.sin(i * 0.698) * 0.19, 0, X90, 1, 10)), T("steel", 0.12, 0.012, 0, 0, 0.05), ...range(3).map((i) => B("steel", 0.02, 0.18, 0.012, 0, 0, 0.05, [0, 0, (i * Math.PI) / 3], 0))], l.x, l.y + 1.36, l.z, giro, true); this.disco.userData.noMerge = this.disco.userData.noBlock = true; z.add(this.disco);
    const mat = (suelo: boolean) => new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, defines: suelo ? { SUELO: 1 } : {}, vertexShader: "varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform float uK; uniform float uT; uniform float uP; uniform vec3 uC; varying vec2 vU; void main() { float r = length(vU), a = fract(atan(vU.x, vU.y) / 6.2832 + 1.0); float on = step(a, uK), t = step(0.12, fract(a * 60.0));\n#ifdef SUELO\nfloat b = smoothstep(0.02, 0.0, abs(r - 0.97)) + 0.5 * step(0.88, r) * step(r, 0.94) * on * t + 0.07 * step(r, 0.94) * (0.6 + 0.4 * sin(r * 30.0 - uT * 5.0));\n#else\nfloat b = step(0.86, r) * step(r, 0.97) * t * (0.12 + 0.9 * on);\n#endif\nif (r > 1.0) discard; gl_FragColor = vec4(uC * b * (1.0 + uP), 1.0); }" });
    this.aro = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), mat(false)); this.aro.position.set(l.x, l.y + 1.36, l.z).add(new THREE.Vector3(Math.sin(giro), 0, Math.cos(giro)).multiplyScalar(0.12)); this.aro.rotation.y = giro; this.aro.userData.noMerge = this.aro.userData.noBlock = true; this.aro.renderOrder = 4; z.add(this.aro);
    if (l.cura) { this.suelo = new THREE.Mesh(new THREE.PlaneGeometry(SELLO.r * 2, SELLO.r * 2).rotateX(-Math.PI / 2), mat(true)); this.suelo.position.set(l.x, l.y + 0.03, l.z); this.suelo.userData.noMerge = this.suelo.userData.noBlock = true; this.suelo.renderOrder = 3; this.suelo.visible = false; z.add(this.suelo); }
  }
  update(dt: number, p: THREE.Vector3) {
    const { s, l, k } = this, O = s.O, d = Math.hypot(p.x - O.x - l.x, p.z - O.z - l.z) + Math.abs(p.y - l.y) * 0.5, e = s.escena(), at = new THREE.Vector3(l.x, l.y + 1.36, l.z).add(O);
    if (this.roto) return; if (s.tiene(l.roto)) { this.roto = true; this.aro.visible = false; if (this.suelo) this.suelo.visible = false; this.disco.rotation.z = 0.5; this.disco.position.y -= 0.34; gateSound("slam", 1.5 + d * 0.2); if (e) { const F = animeFx(e); F.descarga(at, ORO, 1.6, 14); F.escombro(at.clone().setY(l.y + O.y + 0.6), 1.4, 14, 0.02); } s.aviso("roto"); return; }
    const corre = !l.con || s.tiene(l.con) ? l.cura || d < (l.oye ?? 26) || l.encuentros.some((id) => s.falta(id)) : false, f = k.tick(dt, corre); if (this.suelo) this.suelo.visible = corre;
    this.u.uK.value = k.k; this.u.uT.value += dt; this.u.uP.value = Math.max(0, this.u.uP.value - dt * 2.4); this.u.uC.value.setHex(l.cura ? CIAN : k.t < SELLO.avisa ? ROJO : ORO); this.disco.rotation.z -= dt * (corre ? 0.5 + k.k * 2.2 : 0.1);
    if (f === "avisa") secretSound("trigger", 2 + d * 0.3); else if (f === "tic") gateSound("unlock", 2 + d * 0.35);
    else if (f === "restaura") {
      this.u.uP.value = 3; secretSound("stop", 1.5 + d * 0.25); if (e) { const F = animeFx(e); F.pulso(at, l.cura ? CIAN : ORO, l.cura ? SELLO.r : 9, 0.6); F.onda(at.clone().setY(O.y + l.y + 0.06), l.cura ? CIAN : ORO, l.cura ? SELLO.r * 1.2 : 12, "energia"); }
      const n = l.encuentros.reduce((a, id) => a + s.restaura(id), 0); if (n && this.dichos++ < 3) s.aviso("vuelven"); if (l.cura && d < SELLO.r) { s.cura(); s.aviso("cura"); } if (l.al) s.haz(l.al);
    }
  }
}
