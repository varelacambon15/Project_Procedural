// Mallas de energía con sombreador propio (28/12): el rayo grueso que sale de la palma, la hoja cortante y el campo
// del escudo magnético. Sin luces ni texturas: todo sale del ruido y de la mezcla aditiva, como en animefx.ts.
import * as THREE from "three";
import { paleta } from "./animefx";
import { settings } from "./settings";

const RUIDO = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
const FIN = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SUMA = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation } as const;
const brillo = () => (settings.reduceFlash ? 0.55 : 1);
const colores = (c: THREE.ColorRepresentation) => { const [a, b] = paleta(c); return { c1: { value: a }, c2: { value: b } }; };

// ---------- Rayo ----------
/** Tubo de radio 1 y largo 1 (a lo largo de +Z); el sombreador le da el grosor, que nace fino en la palma y se abre. */
const TUBO = new THREE.CylinderGeometry(1, 1, 1, 36, 72, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
const RAYO_VERT = `uniform float largo, r, t, capa; varying vec3 vN; varying vec3 vV; varying vec2 vU; varying float vZ; ${RUIDO}
void main(){ float z = position.z * largo, a = atan(position.y, position.x), abre = 1.0 - exp(-z * 1.5), punta = smoothstep(0.0, 1.4, largo - z);
  float ola = (vn(vec2(a * 1.6, z * 0.9 - t * 22.0)) - 0.5) * 0.34 + sin(z * 2.2 - t * 46.0 + a) * 0.05;
  float g = r * (0.16 + 0.84 * abre) * (1.0 + ola * abre * capa) * sqrt(punta);
  vec4 w = modelMatrix * vec4(position.xy * g, z, 1.0); vN = normalize(mat3(modelMatrix) * vec3(position.xy, 0.0)); vV = normalize(cameraPosition - w.xyz); vU = vec2(a, z); vZ = largo - z; gl_Position = projectionMatrix * viewMatrix * w; }`;
const RAYO_FRAG = `uniform vec3 c1, c2; uniform float t, k, luz, capa; varying vec3 vN; varying vec3 vV; varying vec2 vU; varying float vZ; ${RUIDO}
void main(){ float f = abs(dot(normalize(vN), normalize(vV))), n = vn(vec2(vU.x * 2.5, vU.y * 1.3 - t * 30.0)), m = vn(vec2(vU.x * 7.0, vU.y * 3.2 - t * 62.0));
  vec3 col; float a;
  if (capa < 0.5) { float h = smoothstep(0.12, 0.62, f + (m - 0.5) * 0.25); col = mix(c1 * 1.6, vec3(3.0), h) * smoothstep(0.0, 0.3, f); a = 0.85 * smoothstep(0.0, 0.35, f); }
  else { float b = pow(f, 1.4) * (0.30 + 0.95 * n) + pow(m, 5.0) * 0.8 * f; col = mix(c2 * 1.1, c1 * 1.5, n * n) * b; a = 0.10 * b; }
  float fin = smoothstep(0.0, 0.5, vZ); gl_FragColor = vec4(col * k * luz * fin, a * k * fin);${FIN}`;
export class HazEnergia {
  readonly g = new THREE.Group(); private mats: THREE.ShaderMaterial[] = [];
  constructor(private scene: THREE.Scene, color: THREE.ColorRepresentation, private r: number) {
    for (const capa of [1, 0]) {
      const m = new THREE.ShaderMaterial({ ...SUMA, vertexShader: RAYO_VERT, fragmentShader: RAYO_FRAG, uniforms: { ...colores(color), largo: { value: 1 }, r: { value: r }, t: { value: 0 }, k: { value: 1 }, luz: { value: brillo() }, capa: { value: capa } } });
      const o = new THREE.Mesh(TUBO, m); o.frustumCulled = false; o.renderOrder = 6 - capa; o.userData.noHook = true; this.g.add(o); this.mats.push(m);
    }
    this.g.name = "hazenergia"; scene.add(this.g);
  }
  /** Coloca el rayo de `a` a `b`; `k` 0–1 es la fuerza (grosor y brillo). */
  pon(a: THREE.Vector3, b: THREE.Vector3, k: number, dt: number) {
    this.g.position.copy(a); this.g.lookAt(b); const l = Math.max(0.2, a.distanceTo(b));
    this.mats.forEach((m, i) => { const u = m.uniforms; u.t.value += dt; u.largo.value = l; u.k.value = Math.min(1, k * 1.4); u.r.value = this.r * k * (i ? 0.66 : 1.35); u.luz.value = brillo(); });
  }
  dispose() { this.scene.remove(this.g); for (const m of this.mats) m.dispose(); }
}

// ---------- Hoja ----------
/** Media luna tumbada: ancho total 2, afilada en las puntas, con el filo hacia −Z. `uv.x` recorre el arco y `uv.y` va del lomo (0) al filo (1). */
function mediaLuna(): THREE.BufferGeometry {
  const n = 40, p: number[] = [], uv: number[] = [], ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = (u - 0.5) * 2.5, g = Math.pow(Math.cos((u - 0.5) * Math.PI), 0.8) * 0.42, x = Math.sin(a) / Math.sin(1.25), z = (1 - Math.cos(a)) * 0.95;
    p.push(x * 0.94, 0, z + g * 0.72, x, 0, z - g * 0.28); uv.push(u, 0, u, 1); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
const LUNA = mediaLuna();
const HOJA_VERT = `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const HOJA_FRAG = `uniform vec3 c1, c2; uniform float t, k, luz; varying vec2 vU; ${RUIDO}
void main(){ float pt = sin(vU.x * 3.14159), y = vU.y, n = vn(vec2(vU.x * 9.0, y * 3.0 + t * 14.0)), m = vn(vec2(vU.x * 26.0, y * 5.0 + t * 30.0));
  float filo = smoothstep(0.72, 0.93, y) * smoothstep(1.0, 0.96, y), cuerpo = pow(y, 1.6) * (0.35 + 0.9 * n) + pow(m, 4.0) * 0.7 * y;
  vec3 col = (mix(c2, c1, y * y) * cuerpo * 1.2 + mix(c1 * 1.6, vec3(3.2), filo) * filo) * smoothstep(0.0, 0.25, pt); gl_FragColor = vec4(col * k * luz, (0.75 * filo + 0.3 * y) * k);${FIN}`;
export class HojaEnergia {
  readonly g = new THREE.Group(); private mat: THREE.ShaderMaterial;
  constructor(private scene: THREE.Scene, color: THREE.ColorRepresentation, private ancho: number) {
    this.mat = new THREE.ShaderMaterial({ ...SUMA, vertexShader: HOJA_VERT, fragmentShader: HOJA_FRAG, uniforms: { ...colores(color), t: { value: 0 }, k: { value: 1 }, luz: { value: brillo() } } });
    // (tres láminas en abanico: de canto, una sola no se vería)
    for (const a of [-0.34, -0.12, 0.12, 0.34]) { const o = new THREE.Mesh(LUNA, this.mat); o.rotation.x = a; o.scale.setScalar(a ? 0.96 : 1); o.frustumCulled = false; o.renderOrder = 6; o.userData.noHook = true; this.g.add(o); }
    this.g.name = "hojaenergia"; scene.add(this.g);
  }
  /** `rumbo` hacia donde vuela y `giro` la inclinación del corte. */
  pon(p: THREE.Vector3, rumbo: THREE.Vector3, giro: number, k: number, crece: number, dt: number) {
    this.g.position.copy(p); this.g.lookAt(p.clone().sub(rumbo)); this.g.rotateZ(giro); this.g.scale.setScalar(this.ancho * crece); this.mat.uniforms.t.value += dt; this.mat.uniforms.k.value = k; this.mat.uniforms.luz.value = brillo();
  }
  dispose() { this.scene.remove(this.g); this.mat.dispose(); }
}

// ---------- Escudo magnético ----------
const DISCO = new THREE.CircleGeometry(1, 72);
const CAMPO_VERT = `varying vec2 vP; void main(){ vP = position.xy; float d = dot(position.xy, position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, d * 0.22, 1.0); }`;
const CAMPO_FRAG = `uniform vec3 c1, c2; uniform float t, k, luz, golpe; uniform vec4 g[4]; varying vec2 vP; ${RUIDO}
void main(){ float r = length(vP), an = atan(vP.y, vP.x); if (r > 1.0) discard;
  float lin = 0.0; // líneas de campo: de un polo al otro, como las limaduras de un imán
  vec2 a = vP - vec2(0.0, 0.34), b = vP + vec2(0.0, 0.34); float fl = (atan(a.x, a.y) - atan(b.x, b.y)) / 6.28318, w = fract(fl * 14.0 + sin(t * 1.3) * 0.12);
  lin = smoothstep(0.42, 0.5, w) * smoothstep(0.58, 0.5, w) * (0.35 + 0.65 * vn(vec2(fl * 14.0, r * 6.0 - t * 5.0)));
  float borde = smoothstep(0.88, 0.975, r) * smoothstep(1.0, 0.975, r), halo = pow(r, 5.0) * 0.35, giro = pow(0.5 + 0.5 * sin(an * 3.0 - t * 7.0 + r * 9.0), 4.0) * smoothstep(0.35, 0.95, r) * 0.35;
  float imp = 0.0; for (int i = 0; i < 4; i++) { float d = distance(vP, g[i].xy), e = g[i].z; if (e > 0.0) imp += smoothstep(0.09, 0.0, abs(d - (1.0 - e) * 0.55)) * e + smoothstep(0.16, 0.0, d) * e; }
  vec3 col = c2 * (halo + giro) * 0.7 + mix(c1, vec3(1.8), 0.35) * (lin * 0.38 * smoothstep(0.0, 0.5, r + 0.15)) + mix(c2 * 1.3, c1 * 1.3, borde) * borde * 0.55 + mix(c1, vec3(2.6), 0.6) * imp;
  col *= smoothstep(k * 1.25, k * 1.25 - 0.25, r); gl_FragColor = vec4(col * luz, 0.03 * k);${FIN}`;
export class CampoMagnetico {
  readonly m: THREE.Mesh; private mat: THREE.ShaderMaterial; private n = 0;
  constructor(private scene: THREE.Scene, color: THREE.ColorRepresentation, private r: number) {
    this.mat = new THREE.ShaderMaterial({ ...SUMA, vertexShader: CAMPO_VERT, fragmentShader: CAMPO_FRAG, uniforms: { ...colores(color), t: { value: 0 }, k: { value: 0 }, luz: { value: brillo() }, golpe: { value: 0 }, g: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) } } });
    this.m = new THREE.Mesh(DISCO, this.mat); this.m.scale.setScalar(r); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.userData.noHook = true; this.m.name = "campomagnetico"; scene.add(this.m);
  }
  /** `k` 0–1: cuánto se ha abierto. */
  pon(p: THREE.Vector3, mira: THREE.Quaternion, k: number, dt: number) {
    this.m.position.copy(p); this.m.quaternion.copy(mira); const u = this.mat.uniforms; u.t.value += dt; u.k.value = k; u.luz.value = brillo(); for (const v of u.g.value as THREE.Vector4[]) v.z = Math.max(0, v.z - dt * 2.6); this.m.visible = k > 0.01;
  }
  /** Onda en el punto del disco (metros en su plano) donde se ha parado algo. */
  golpe(x: number, y: number) { (this.mat.uniforms.g.value as THREE.Vector4[])[this.n++ % 4].set(x / this.r, y / this.r, 1, 0); }
  dispose() { this.scene.remove(this.m); this.mat.dispose(); }
}
