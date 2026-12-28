// Fogonazo de boca en primera persona: va pegado al cañón (misma cámara que el arma) y sale en cada disparo. Por capas: flor de gases y
// chorro (dos o tres fotogramas, distintos en cada tiro), lenguas a los lados y onda en las armas grandes, chispas que saltan y humo que
// se queda y sube. Con «Reducir destellos» la llamarada sale pequeña, tenue y siempre igual; las chispas y el humo no cambian (no parpadean).
import * as THREE from "three";
import type { FlashKind } from "./fxpool";

/** Por tipo: medio ancho de la flor (m), largo del chorro (m), color del núcleo y del borde, puntas. */
export const FOGONAZO: Record<FlashKind, { r: number; l: number; dentro: number; fuera: number; puntas: number; /** Chispas por tiro, humo (0..1), fuerza de las lenguas laterales y de la onda. */ chispas: number; humo: number; lados: number; onda: number }> = {
  normal: { r: 0.2, l: 0.42, dentro: 0xfff0c4, fuera: 0xff8a2a, puntas: 5, chispas: 6, humo: 0.6, lados: 0.55, onda: 0 }, shotgun: { r: 0.3, l: 0.55, dentro: 0xffe9b0, fuera: 0xff7420, puntas: 7, chispas: 14, humo: 1, lados: 0, onda: 1 }, suppressed: { r: 0.05, l: 0.1, dentro: 0xd8c9a8, fuera: 0x6a5a48, puntas: 3, chispas: 0, humo: 0.8, lados: 0, onda: 0 },
  fire: { r: 0.22, l: 0.5, dentro: 0xffd98a, fuera: 0xff4a10, puntas: 6, chispas: 16, humo: 0.9, lados: 0.5, onda: 0 }, electric: { r: 0.22, l: 0.42, dentro: 0xf0fdff, fuera: 0x3aa8ff, puntas: 8, chispas: 10, humo: 0.25, lados: 0.7, onda: 0.5 },
};
/** Fuerza y tamaño de lo que se ve, según el ajuste y si va silenciada. */
export const fuerza = (reducido: boolean, tipo: FlashKind) => ({ k: (reducido ? 0.42 : 0.88) * (tipo === "suppressed" ? 0.5 : 1), s: reducido ? 0.62 : 0.86 });
/** Con apagallamas: solo un destello mínimo pegado a la boca (tamaño, brillo y chispas); el humo sale igual. */
export const APAGADO = { s: 0.24, k: 0.35, chispas: 0.2, luz: 0.1 };
/** Brillo a los `t` segundos de los `vida` que dura: golpe seco y caída rápida. */
export const brillo = (t: number, vida: number) => (t < 0 || t >= vida ? 0 : (1 - t / vida) ** 1.6);

const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const COMUN = `varying vec2 vUv; uniform float uK, uS, uN; uniform vec3 uA, uB;
float h(float n) { return fract(sin(n * 91.345 + uS * 17.13) * 4375.85); }
float r1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
float r2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = h(i.x + i.y * 57.0), b = h(i.x + 1.0 + i.y * 57.0), c = h(i.x + i.y * 57.0 + 57.0), d = h(i.x + i.y * 57.0 + 58.0); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float baja(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
void sale(float v) { if (v * uK < 0.004) discard; vec3 c = mix(uB, uA, smoothstep(0.25, 0.85, v)) + vec3(1.0) * smoothstep(0.8, 1.25, v); gl_FragColor = vec4(c * min(v, 1.8) * uK * 2.2, 1.0); }`;
// Flor: puntas de largo distinto que se deshilachan hacia fuera
const FLOR = `${COMUN} void main() { vec2 p = vUv * 2.0 - 1.0; float d = length(p), a = atan(p.y, p.x) / 6.28318 + 0.5, s = a * uN, i = floor(s), f = abs(fract(s) - 0.5) * 2.0;
  float largo = 0.42 + 0.55 * h(mod(i, uN) + 3.0), punta = pow(1.0 - f, 1.5 + d * 2.0), n = r2(p * 6.0 + uS) * 0.55 + r2(p * 13.0) * 0.45;
  float v = baja(largo * 0.1, largo, d / (0.25 + 0.75 * punta)) * (0.55 + 0.8 * n); v += baja(0.0, 0.3, d) * 1.5; v *= baja(0.72, 1.0, d); sale(v); }`;
// Chorro: nace estrecho en la boca, se abre y se rompe en lenguas
const CHORRO = `${COMUN} void main() { float x = vUv.x, y = abs(vUv.y * 2.0 - 1.0), n = r2(vec2(x * 7.0 - uS, vUv.y * 5.0)); float w = (0.16 + 0.75 * sin(min(1.0, x * 1.25) * 2.4) * (0.6 + 0.6 * r1(x * 6.0))) * (1.0 - x * 0.55);
  float v = baja(w * 0.15, w, y) * baja(0.35, 1.0, x + n * 0.4) * (0.6 + 0.7 * n); v += baja(0.0, 0.35, x) * baja(0.0, 0.3, y); sale(v * smoothstep(0.0, 0.03, x)); }`;

// Onda: aro fino que se abre
const ONDA = `${COMUN} uniform float uO; void main() { vec2 p = vUv * 2.0 - 1.0; float d = length(p), g = 0.05 + 0.1 * uO; float v = (1.0 - smoothstep(0.0, g, abs(d - 0.25 - 0.62 * uO))) * (1.0 - uO) * (0.5 + 0.7 * r2(vec2(atan(p.y, p.x) * 4.0, uS))); sale(v * 0.16); }`;
// Chispas (tira que sigue su velocidad) y humo (nube blanda), en una sola llamada: mezcla premultiplicada, las chispas suman y el humo tapa
const PV = `attribute vec3 aP, aV; attribute vec4 aD; attribute vec3 aC; varying vec2 vUv; varying vec4 vD; varying vec3 vC; void main() { vUv = uv; vD = aD; vC = aC; vec4 c = modelViewMatrix * vec4(aP, 1.0); vec2 q = position.xy;
  if (aD.x < 0.5) { vec3 v = (modelViewMatrix * vec4(aV, 0.0)).xyz; vec2 e = v.xy; float l = length(e); e = l > 1e-4 ? e / l : vec2(0.0, 1.0); c.xy += e * q.y * (aD.y + l * 0.016) * 2.0 + vec2(-e.y, e.x) * q.x * aD.y; }
  else { float a = aD.w * 6.28 + aD.z * 0.8, s = sin(a), k = cos(a); c.xy += mat2(k, s, -s, k) * q * aD.y * 2.0; } gl_Position = projectionMatrix * c; }`;
const PF = `varying vec2 vUv; varying vec4 vD; varying vec3 vC; float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + vD.w * 43.0) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
void main() { vec2 p = vUv * 2.0 - 1.0; if (vD.x < 0.5) { float v = max(0.0, 1.0 - abs(p.x)) * max(0.0, 1.0 - abs(p.y)); v = v * v * (1.0 - vD.z * vD.z); gl_FragColor = vec4(mix(vC, vec3(1.0, 0.95, 0.8), v) * v * 4.5, 0.0); }
  else { float d = length(p), t = vD.z, m = n(p * 2.2) * 0.6 + n(p * 5.0 + 3.0) * 0.4, a = (1.0 - smoothstep(0.25, 1.0, d + (m - 0.5) * 0.7)) * (0.35 + 0.65 * m) * vC.x * smoothstep(0.0, 0.12, t) * (1.0 - t) * (1.0 - t); vec3 c = mix(vec3(0.95, 0.55, 0.26), vec3(0.5, 0.49, 0.48), smoothstep(0.0, 0.22, t)); gl_FragColor = vec4(c * a, a); } }`;

/** Chispas y humo a la vez. */
export const MOTAS = 72;
interface Mota { humo: boolean; t: number; vida: number; r: number; s: number; p: THREE.Vector3; v: THREE.Vector3; c: THREE.Color }
export class Fogonazo {
  readonly group = new THREE.Group(); private t = 1; private vida = 0.05; private k = 0; private readonly u = { uK: { value: 0 }, uS: { value: 1 }, uN: { value: 5 }, uO: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } }; private readonly llama = new THREE.Group(); private readonly flor: THREE.Mesh; private readonly chorro = new THREE.Group(); private readonly lados = new THREE.Group(); private readonly onda: THREE.Mesh; private s = 1; private l = 1; private f = FOGONAZO.normal;
  private readonly motas: Mota[] = []; private readonly libres: Mota[] = []; private readonly nube: THREE.Mesh; private readonly g = new THREE.InstancedBufferGeometry(); /** Cañón caliente: cuanto más seguido se dispara, más humo queda. */ private calor = 0;
  constructor() {
    const mat = (f: string) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: this.u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.flor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(FLOR)); const m = mat(CHORRO), g = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0).rotateY(Math.PI / 2); for (let i = 0; i < 3; i++) { const h = new THREE.Mesh(g, m); h.rotation.z = (i * Math.PI) / 3; this.chorro.add(h); }
    const lado = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0); for (const a of [0.32, Math.PI - 0.32]) { const h = new THREE.Mesh(lado, m); h.rotation.z = a; this.lados.add(h); } this.onda = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(ONDA)); this.onda.position.z = -0.06;
    this.flor.position.z = -0.02; this.lados.position.z = 0.015; this.llama.add(this.flor, this.chorro, this.lados, this.onda); this.llama.visible = false;
    const q = new THREE.PlaneGeometry(2, 2); this.g.index = q.index; this.g.setAttribute("position", q.attributes.position); this.g.setAttribute("uv", q.attributes.uv); for (const [n, k] of [["aP", 3], ["aV", 3], ["aD", 4], ["aC", 3]] as const) this.g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(MOTAS * k), k).setUsage(THREE.DynamicDrawUsage)); this.g.instanceCount = 0;
    this.nube = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, toneMapped: false })); this.nube.visible = false;
    for (let i = 0; i < MOTAS; i++) this.libres.push({ humo: false, t: 0, vida: 1, r: 0, s: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color() });
    this.group.add(this.llama, this.nube); this.group.traverse((o) => { o.renderOrder = o === this.nube ? 9 : 8; o.frustumCulled = false; });
  }
  get activo() { return this.llama.visible; }
  get vivas() { return this.motas.length; }
  /** Un disparo. `escala` y `vida`, las del arma (fxpool.ts). */
  dispara(tipo: FlashKind, vida: number, escala: number, reducido: boolean, azar: () => number = Math.random, apagado = false) {
    const f = (this.f = FOGONAZO[tipo]), q = fuerza(reducido, tipo), z = apagado && tipo !== "suppressed" ? APAGADO : null; if (z) { q.k *= z.k; q.s *= z.s; } const a = reducido ? 0.5 : azar(); this.t = 0; this.vida = Math.max(0.05, vida * 1.35); this.k = q.k; this.s = f.r * escala * q.s * (0.85 + 0.3 * a); this.l = f.l * escala * q.s * (0.8 + 0.4 * (reducido ? 0.5 : azar()));
    this.u.uS.value = 1 + a * 40; this.u.uN.value = f.puntas; this.u.uA.value.setHex(f.dentro); this.u.uB.value.setHex(f.fuera); this.flor.rotation.z = a * 6.28; this.chorro.rotation.z = a * 2; this.lados.visible = f.lados > 0 && !z; this.onda.visible = !z && (f.onda > 0 || escala > 1.2) && !reducido && tipo !== "suppressed"; this.llama.visible = true; this.calor = Math.min(1, this.calor + 0.12 * escala);
    for (let i = Math.round(f.chispas * (z?.chispas ?? 1) * escala * (0.7 + 0.6 * azar())); i > 0; i--) { const w = azar() * 6.283, d = 0.12 + 0.55 * azar() ** 1.5, v = 1.6 + 3.4 * azar(); this.mota(false, 0.07 + 0.2 * azar() ** 2, 0.0022 + 0.002 * azar(), azar(), Math.cos(w) * d * v, Math.sin(w) * d * v + 0.25, -v, f.fuera); }
    for (let i = this.calor > 0.6 ? 2 : 1; i > 0; i--) { const m = this.mota(true, 0.28 + 0.3 * azar() + 0.15 * this.calor, (0.036 + 0.02 * azar()) * Math.min(1.4, escala), azar(), (azar() - 0.5) * 0.22, 0.05 + 0.12 * azar(), -0.55 - 0.6 * azar(), 0); m.c.setRGB(f.humo * (0.3 + 0.12 * this.calor), 0, 0); }
    this.pinta(); this.sube();
  }
  private mota(humo: boolean, vida: number, r: number, s: number, x: number, y: number, z: number, color: number) { const m = this.libres.pop() ?? this.motas.shift()!; m.humo = humo; m.t = 0; m.vida = vida; m.r = r; m.s = s; m.p.set(0, 0, -0.02); m.v.set(x, y, z); m.c.setHex(color); this.motas.push(m); return m; }
  private pinta() { const u = this.t / this.vida, g = 0.8 + 0.45 * u, s = this.s, a = s * this.f.lados; this.u.uK.value = this.k * brillo(this.t, this.vida); this.u.uO.value = u; this.flor.scale.setScalar(s * g); this.chorro.scale.set(s * 0.62 * g, s * 0.62 * g, this.l * g); this.lados.scale.set(a * 1.5 * g, a * 1.1, 1); this.onda.scale.setScalar(s * 1.5); }
  private sube() {
    const [P, V, D, C] = ["aP", "aV", "aD", "aC"].map((n) => this.g.attributes[n] as THREE.InstancedBufferAttribute); this.motas.forEach((m, i) => { const t = m.t / m.vida; P.setXYZ(i, m.p.x, m.p.y, m.p.z); V.setXYZ(i, m.v.x, m.v.y, m.v.z); D.setXYZW(i, m.humo ? 1 : 0, m.humo ? m.r * (1 + 2.6 * Math.sqrt(t)) : m.r, t, m.s); C.setXYZ(i, m.c.r, m.c.g, m.c.b); });
    this.g.instanceCount = this.motas.length; this.nube.visible = this.motas.length > 0; if (this.motas.length) for (const a of [P, V, D, C]) a.needsUpdate = true;
  }
  update(dt: number) {
    this.calor = Math.max(0, this.calor - dt * 0.6); if (this.llama.visible) { this.t += dt; if (this.t >= this.vida) this.llama.visible = false; else this.pinta(); } if (!this.motas.length) return;
    for (let i = this.motas.length - 1; i >= 0; i--) { const m = this.motas[i]; m.t += dt; if (m.t >= m.vida) { this.motas.splice(i, 1); this.libres.push(m); continue; } const f = Math.exp(-dt * (m.humo ? 6 : 3)); m.v.x *= f; m.v.z *= f; m.v.y = m.humo ? m.v.y * f + dt * 0.85 : m.v.y * f - dt * 5; m.p.addScaledVector(m.v, dt); } this.sube();
  }
}
