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

// ---------- Onda ----------
/** Tubo de radio 1 a lo largo de +Z: la primera mitad de los aros hace el cuerpo (más juntos cerca de la palma) y la otra, la cabeza. */
const TUBO = new THREE.CylinderGeometry(1, 1, 1, 40, 88, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
// Perfil: el cuerpo engorda con la distancia (visto desde los ojos sigue siendo una columna que va de la palma a la mira, no una
// burbuja pegada a la mano) y acaba en una cabeza redonda más ancha. Sin bultos en la malla: los ojos van casi en el eje y verían el hueco.
const ONDA_VERT = `uniform float largo, r, t, capa, cab; varying float vA; varying vec3 vN; varying vec3 vV; varying vec2 vU; varying float vC; ${RUIDO}
float cuerpo(float z){ return r * (0.07 + 0.93 * pow(clamp(z / 13.0, 0.0, 3.0), 0.66)); }
float perfil(float z, float rh, float zc){ float d = z - zc, h = sqrt(max(0.0, rh * rh - d * d)), c = z < zc ? cuerpo(z) : 0.0, k = max(1e-4, rh * 0.35 * smoothstep(zc - rh * 1.6, zc - rh * 0.8, z)), m = clamp(0.5 + 0.5 * (h - c) / k, 0.0, 1.0); return max(z < zc ? mix(c, h, m) + k * m * (1.0 - m) : h, 0.0); }
void main(){ float rh = min(cuerpo(largo) * cab, largo * 0.42), zc = largo - rh, ini = max(0.0, zc - rh * 1.15), s = position.z, z = s < 0.5 ? ini * pow(s * 2.0, 1.8) : mix(ini, largo, sin((s - 0.5) * 3.14159));
  float a = atan(position.y, position.x), e = 0.02 * r + 0.004, g = perfil(z, rh, zc), dg = (perfil(min(z + e, largo), rh, zc) - perfil(z - e, rh, zc)) / (2.0 * e), piel = capa > 0.5 ? 1.0 + 0.10 * vC * (vn(vec2(a * 2.6 + 9.0, z * 1.1 / r - t * 20.0)) - 0.35) : 1.0;
  vec4 w = modelMatrix * vec4(position.xy * g * piel, z, 1.0); vN = normalize(mat3(modelMatrix) * normalize(vec3(position.xy, -clamp(dg, -6.0, 6.0)))); vV = normalize(cameraPosition - w.xyz); vU = vec2(a, z / r); vC = smoothstep(ini, zc - rh * 0.5, z);
  vec3 eje = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)), lado = cross(eje, vV); vA = dot(normalize(mat3(modelMatrix) * vec3(position.xy, 0.0)), lado / max(1e-4, length(lado))); gl_Position = projectionMatrix * viewMatrix * w; }`;
// (el cuerpo se mira casi a lo largo: su brillo va según lo centrado que cae el punto en su ancho, no según hacia dónde mira la cara)
// Núcleo blanco con el borde de color marcado (como en los dibujos) y, por fuera, un aura con vetas largas que corren hacia delante
const ONDA_FRAG = `uniform vec3 c1, c2; uniform float t, k, luz, capa; varying float vA; varying vec3 vN; varying vec3 vV; varying vec2 vU; varying float vC; ${RUIDO}
void main(){ float f = mix(sqrt(max(0.0, 1.0 - vA * vA)), abs(dot(normalize(vN), normalize(vV))), vC), v = vn(vec2(vU.x * 3.2, vU.y * 0.55 - t * 13.0)), h = vn(vec2(vU.x * 8.0, vU.y * 1.3 - t * 24.0)); vec3 col; float a, pulso = 0.5 + 0.5 * sin(vU.y * 1.5 - t * 26.0);
  if (capa < 0.5) { float b = f + (v - 0.5) * 0.34 + (h - 0.5) * 0.20 + 0.10 * pulso * (1.0 - vC), n = smoothstep(0.66, 0.80, b); col = mix(mix(c2 * 0.9, c1 * 1.35, smoothstep(0.10, 0.62, b)) * (0.75 + 0.6 * h), mix(c1, vec3(1.0), 0.66 + 0.3 * v) * (1.15 + 0.5 * h), n); a = smoothstep(0.0, 0.10, f); col *= a; a *= 0.94; }
  else { float b = pow(f, 2.2); col = mix(c2, c1, v) * (0.35 + 1.0 * v + 0.5 * pow(h, 3.0)) * b * 1.05; a = 0.16 * b; }
  gl_FragColor = vec4(col * k * luz, a * k);${FIN}`;
/** Onda de energía de cuerpo grueso y cabeza redonda. `cab` = cuánto más ancha es la cabeza que el cuerpo. */
export class HazEnergia {
  readonly g = new THREE.Group(); private mats: THREE.ShaderMaterial[] = [];
  constructor(private scene: THREE.Scene, color: THREE.ColorRepresentation, private r: number, cab = 2) {
    for (const capa of [1, 0]) {
      const m = new THREE.ShaderMaterial({ ...SUMA, side: capa ? THREE.FrontSide : THREE.DoubleSide, vertexShader: ONDA_VERT, fragmentShader: ONDA_FRAG, uniforms: { ...colores(color), largo: { value: 1 }, r: { value: r }, cab: { value: cab }, t: { value: 0 }, k: { value: 1 }, luz: { value: brillo() }, capa: { value: capa } } });
      const o = new THREE.Mesh(TUBO, m); o.frustumCulled = false; o.renderOrder = 6 - capa; o.userData.noHook = true; this.g.add(o); this.mats.push(m);
    }
    this.g.name = "hazenergia"; scene.add(this.g);
  }
  /** Coloca la onda de `a` a `b` (punta de la cabeza); `k` 0–1 es la fuerza (grosor y brillo). */
  pon(a: THREE.Vector3, b: THREE.Vector3, k: number, dt: number) {
    this.g.position.copy(a); this.g.lookAt(b); const l = Math.max(0.2, a.distanceTo(b));
    this.mats.forEach((m, i) => { const u = m.uniforms; u.t.value += dt; u.largo.value = l; u.k.value = Math.min(1, k * 1.4); u.r.value = Math.max(0.004, this.r * k * (i ? 1 : 1.4)); u.luz.value = brillo(); });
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
/** Filo macizo de la media luna: un cordón que se afila en las puntas, para que se lea desde cualquier lado. */
function filoLuna(): THREE.BufferGeometry {
  const n = 40, l = 8, p: number[] = [], N: number[] = [], ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = (u - 0.5) * 2.5, w = Math.pow(Math.cos((u - 0.5) * Math.PI), 0.8), x = Math.sin(a) / Math.sin(1.25), z = (1 - Math.cos(a)) * 0.95 - w * 0.42 * 0.28, r = 0.002 + 0.02 * w, nx = Math.sin(a), nz = -Math.cos(a);
    for (let j = 0; j < l; j++) { const b = (j / l) * Math.PI * 2, c = Math.cos(b), s = Math.sin(b); p.push(x + nx * c * r * 1.7, s * r, z + nz * c * r * 1.7); N.push(nx * c, s, nz * c); if (i) { const k = i * l + j, q = i * l + ((j + 1) % l); ix.push(k - l, q - l, k, k, q - l, q); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setIndex(ix); return g;
}
const FILO = filoLuna();
const FILO_VERT = `varying vec3 vN; varying vec3 vV; varying float vX; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vX = position.x; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FILO_FRAG = `uniform vec3 c1, c2; uniform float t, k, luz; varying vec3 vN; varying vec3 vV; varying float vX; ${RUIDO}
void main(){ float f = abs(dot(normalize(vN), normalize(vV))), n = vn(vec2(vX * 14.0 - t * 20.0, t * 9.0)); vec3 col = mix(c1 * 1.5, vec3(3.4), smoothstep(0.25, 0.8, f + (n - 0.5) * 0.4)); float a = smoothstep(0.0, 0.4, f); gl_FragColor = vec4(col * a * k * luz, 0.9 * a * k);${FIN}`;
const HOJA_VERT = `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const HOJA_FRAG = `uniform vec3 c1, c2; uniform float t, k, luz; varying vec2 vU; ${RUIDO}
void main(){ float pt = sin(vU.x * 3.14159), y = vU.y, n = vn(vec2(vU.x * 9.0, y * 3.0 + t * 14.0)), m = vn(vec2(vU.x * 26.0, y * 5.0 + t * 30.0));
  float filo = smoothstep(0.72, 0.93, y) * smoothstep(1.0, 0.96, y), cuerpo = pow(y, 1.6) * (0.35 + 0.9 * n) + pow(m, 4.0) * 0.7 * y;
  vec3 col = (mix(c2, c1, y * y) * cuerpo * 1.2 + mix(c1 * 1.6, vec3(3.2), filo) * filo) * smoothstep(0.0, 0.25, pt); gl_FragColor = vec4(col * k * luz, (0.75 * filo + 0.3 * y) * k);${FIN}`;
export class HojaEnergia {
  readonly g = new THREE.Group(); private mat: THREE.ShaderMaterial; private filo: THREE.ShaderMaterial;
  constructor(private scene: THREE.Scene, color: THREE.ColorRepresentation, private ancho: number) {
    this.mat = new THREE.ShaderMaterial({ ...SUMA, vertexShader: HOJA_VERT, fragmentShader: HOJA_FRAG, uniforms: { ...colores(color), t: { value: 0 }, k: { value: 1 }, luz: { value: brillo() } } });
    this.filo = new THREE.ShaderMaterial({ ...SUMA, side: THREE.FrontSide, vertexShader: FILO_VERT, fragmentShader: FILO_FRAG, uniforms: { ...colores(color), t: this.mat.uniforms.t, k: this.mat.uniforms.k, luz: this.mat.uniforms.luz } });
    // (levantada hacia delante: de canto no se vería la media luna, solo una raya)
    for (const [geo, mat, a, e] of [[LUNA, this.mat, 0.5, 1], [LUNA, this.mat, 0.3, 0.9], [FILO, this.filo, 0.5, 1]] as const) { const o = new THREE.Mesh(geo, mat); o.rotation.x = a; o.scale.setScalar(e); o.frustumCulled = false; o.renderOrder = geo === FILO ? 7 : 6; o.userData.noHook = true; this.g.add(o); }
    this.g.name = "hojaenergia"; scene.add(this.g);
  }
  /** `rumbo` hacia donde vuela y `giro` la inclinación del corte. */
  pon(p: THREE.Vector3, rumbo: THREE.Vector3, giro: number, k: number, crece: number, dt: number) {
    this.g.position.copy(p); this.g.lookAt(p.clone().sub(rumbo)); this.g.rotateZ(-giro); this.g.scale.setScalar(this.ancho * crece); this.mat.uniforms.t.value += dt; this.mat.uniforms.k.value = k; this.mat.uniforms.luz.value = brillo();
  }
  dispose() { this.scene.remove(this.g); this.mat.dispose(); this.filo.dispose(); }
}

// ---------- Filo en la mano ----------
const CINTA_VERT = `attribute vec2 dato; varying vec2 vU; void main(){ vU = dato; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CINTA_FRAG = `uniform vec3 c1, c2; uniform float t, k, luz, capa; varying vec2 vU; ${RUIDO}
void main(){ vec3 col; float a, n = vn(vec2(vU.y * 9.0 - t * 16.0, vU.x * 4.0 + t * 5.0));
  if (capa < 0.5) { float d = abs(vU.x), nuc = smoothstep(0.42, 0.12, d), h = pow(1.0 - d, 2.0); col = mix(mix(c2, c1, h) * 1.3 * h * (0.6 + 0.8 * n), vec3(3.4), nuc); a = 0.85 * nuc + 0.2 * h; }
  else { float v = pow(1.0 - vU.x, 1.6), f = smoothstep(0.78, 0.97, vU.y); col = mix(c2, c1, vU.y) * v * (0.22 + 0.7 * n * vU.y) + mix(c1 * 1.5, vec3(2.6), v) * f * v; a = 0.25 * v * vU.y; }
  gl_FragColor = vec4(col * k * luz, a * k);${FIN}`;
/** Filo de energía que nace del canto de la mano y la estela que deja al cortar. Se coloca en el espacio de la cámara. */
export class FiloMano {
  static readonly N = 14; readonly g = new THREE.Group(); private mats: THREE.ShaderMaterial[]; private geos: THREE.BufferGeometry[]; private hist: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [];
  constructor(private scene: THREE.Scene, color: THREE.ColorRepresentation) {
    const malla = (filas: number) => { const g = new THREE.BufferGeometry(), ix: number[] = []; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(filas * 6), 3)); g.setAttribute("dato", new THREE.BufferAttribute(new Float32Array(filas * 4), 2)); for (let i = 1; i < filas; i++) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } g.setIndex(ix); return g; };
    this.geos = [malla(FiloMano.N), malla(FiloMano.N * 3)]; this.mats = [0, 1].map((capa) => new THREE.ShaderMaterial({ ...SUMA, vertexShader: CINTA_VERT, fragmentShader: CINTA_FRAG, uniforms: { ...colores(color), t: { value: 0 }, k: { value: 0 }, luz: { value: brillo() }, capa: { value: capa } } }));
    this.geos.forEach((geo, i) => { const o = new THREE.Mesh(geo, this.mats[i]); o.frustumCulled = false; o.renderOrder = 7 - i; o.userData.noHook = true; this.g.add(o); }); this.g.matrixAutoUpdate = false; this.g.name = "filomano"; scene.add(this.g);
  }
  /** `a`→`b`: del canto de la mano a la punta, en el espacio de la cámara `cam`; `k` 0–1 cuánto ha salido. */
  pon(cam: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, k: number, estela: boolean, dt: number) {
    this.g.matrix.copy(cam); this.g.matrixWorldNeedsUpdate = true; const punta = a.clone().lerp(b, k), eje = punta.clone().sub(a), lado = eje.clone().cross(a.clone().lerp(punta, 0.5)).normalize(), [P, D] = [this.geos[0].attributes.position, this.geos[0].attributes.dato] as THREE.BufferAttribute[];
    for (let i = 0; i < FiloMano.N; i++) { const u = i / (FiloMano.N - 1), w = 0.034 * Math.min(1, u * 7 + 0.35) * Math.pow(1 - u, 0.55) * (0.6 + 0.4 * k), c = a.clone().addScaledVector(eje, u); for (const s of [-1, 1]) { const j = i * 2 + (s > 0 ? 1 : 0); P.setXYZ(j, c.x + lado.x * w * s, c.y + lado.y * w * s, c.z + lado.z * w * s); D.setXY(j, s, u); } }
    P.needsUpdate = D.needsUpdate = true; for (const m of this.mats) { m.uniforms.t.value += dt; m.uniforms.luz.value = brillo(); } this.mats[0].uniforms.k.value = Math.min(1, k * 1.5);
    for (const h of this.hist) h.t += dt; if (estela) this.hist.unshift({ a: a.clone().lerp(punta, 0.25), b: punta.clone(), t: 0 }); this.hist = this.hist.filter((h) => h.t < 0.2).slice(0, 24); this.cinta();
  }
  private cinta() {
    const H = this.hist, n = FiloMano.N * 3, [P, D] = [this.geos[1].attributes.position, this.geos[1].attributes.dato] as THREE.BufferAttribute[]; this.mats[1].uniforms.k.value = H.length > 1 ? 1 : 0; if (H.length < 2) return;
    const A = new THREE.CatmullRomCurve3(H.map((h) => h.a)), B = new THREE.CatmullRomCurve3(H.map((h) => h.b)), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const u = i / (n - 1), f = u * (H.length - 1), j = Math.min(H.length - 2, Math.floor(f)), e = Math.min(1, (H[j].t + (H[j + 1].t - H[j].t) * (f - j)) / 0.2); A.getPoint(u, p); P.setXYZ(i * 2, p.x, p.y, p.z); D.setXY(i * 2, e, 0); B.getPoint(u, p); P.setXYZ(i * 2 + 1, p.x, p.y, p.z); D.setXY(i * 2 + 1, e, 1); }
    P.needsUpdate = D.needsUpdate = true;
  }
  /** Lo que queda de la estela cuando la hoja ya ha salido. */
  apaga(dt: number): boolean { for (const h of this.hist) h.t += dt; this.hist = this.hist.filter((h) => h.t < 0.2); this.cinta(); const u = this.mats[0].uniforms.k; u.value = Math.max(0, u.value - dt * 7); return u.value > 0 || this.hist.length > 1; }
  dispose() { this.scene.remove(this.g); for (const m of this.mats) m.dispose(); for (const g of this.geos) g.dispose(); }
}

// ---------- Onda de choque ----------
const AIRE_VERT = `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -0.32 * (1.0 - dot(position.xy, position.xy)), 1.0); }`;
const AIRE_FRAG = `uniform float t, k, luz; varying vec2 vP; ${RUIDO}
void main(){ float r = length(vP), an = atan(vP.y, vP.x), n = vn(vec2(an * 3.0 + 9.0, r * 4.0 - t * 9.0)), borde = smoothstep(0.62, 0.95, r) * smoothstep(1.0, 0.95, r), aros = pow(0.5 + 0.5 * sin(r * 26.0 - t * 60.0), 6.0) * smoothstep(0.2, 0.8, r) * smoothstep(1.0, 0.85, r);
  float v = borde * (0.25 + 0.75 * n) * 0.42 + aros * 0.10 * n + pow(r, 3.0) * 0.05 * step(r, 0.98); gl_FragColor = vec4(vec3(0.86, 0.95, 1.0) * v * k * luz, v * k * 0.35);${FIN}`;
/** Frente de aire comprimido: un casquete casi transparente, sin color, que avanza y se abre. La lente la pone `Post.onda`. */
export class OndaAire {
  readonly m: THREE.Mesh; private mat: THREE.ShaderMaterial; t = 0;
  constructor(private scene: THREE.Scene, private p: THREE.Vector3, private dir: THREE.Vector3, private alcance: number, private dur = 0.3) {
    this.mat = new THREE.ShaderMaterial({ ...SUMA, vertexShader: AIRE_VERT, fragmentShader: AIRE_FRAG, uniforms: { t: { value: 0 }, k: { value: 0 }, luz: { value: brillo() } } });
    this.m = new THREE.Mesh(DISCO, this.mat); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.userData.noHook = true; this.m.name = "ondaaire"; scene.add(this.m);
  }
  /** Devuelve false cuando se ha deshecho. */
  update(dt: number): boolean {
    this.t += dt; const u = this.t / this.dur; if (u >= 1) return false; const e = 1 - (1 - u) ** 2.2; this.m.position.copy(this.p).addScaledVector(this.dir, 0.35 + (this.alcance - 0.35) * e); this.m.lookAt(this.m.position.clone().sub(this.dir)); this.m.scale.setScalar(0.25 + this.alcance * 0.85 * e); this.mat.uniforms.t.value = this.t; this.mat.uniforms.k.value = Math.min(1, u * 8) * (1 - u) ** 1.3; return true;
  }
  dispose() { this.scene.remove(this.m); this.mat.dispose(); }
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
