// Superficies de energía (24/12): cúpulas y pozos que se leen por el borde y no como un plástico de color encima de todo,
// y el holograma del soldado (señuelos). Sin texturas ni luces: contorno encendido, trama fina y un barrido lento.
import * as THREE from "three";
import { humanoidModelNow } from "./enemymodels";

const VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vY;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec4 mv = viewMatrix * w; vN = normalMatrix * normal; vV = -mv.xyz; vP = position; vY = w.y - modelMatrix[3].y; gl_Position = projectionMatrix * mv; }`;
/** Cúpula: borde vivo, celdas hexagonales que respiran por zonas y arco de contacto con el suelo. El centro queda limpio. */
const FRAG_CUPULA = `uniform vec3 c; uniform float uT; uniform float uOp; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vY;
float hex(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5; p = abs(fract(p) - 0.5); return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0); }
void main(){ vec3 n = normalize(vP); float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
  float a = atan(n.z, n.x), h = asin(clamp(n.y, -1.0, 1.0)); vec2 q = vec2(a * 5.0930, h * 6.0);
  float celda = 1.0 - smoothstep(0.02, 0.09, hex(q)), zona = 0.5 + 0.5 * sin(a * 3.0 + uT * 0.9) * sin(h * 5.0 - uT * 1.3), polo = 1.0 - smoothstep(0.75, 1.15, abs(h));
  float barre = exp(-pow((fract(uT * 0.22) * 1.7 - 0.05 - abs(h)) * 9.0, 2.0)), pie = exp(-abs(vY) * 5.0);
  float k = f * 0.75 + celda * polo * (0.05 + 0.16 * zona * zona + 0.25 * barre) + barre * 0.05 + pie * 0.4;
  gl_FragColor = vec4(mix(c, vec3(1.0), clamp(f * 0.45 + pie * 0.2, 0.0, 0.7)) * k * uOp, 1.0); }`;
/** Holograma: volumen por facetas, contorno, renglones y saltos de señal que recorren el cuerpo. */
const VERT_HOLO = `uniform float uT; varying vec3 vN; varying vec3 vV; varying float vY;
#include <skinning_pars_vertex>
void main(){ vec3 q0 = position, n0 = normal;
#ifdef USE_SKINNING
  mat4 bm = bindMatrixInverse * (skinWeight.x * getBoneMatrix(skinIndex.x) + skinWeight.y * getBoneMatrix(skinIndex.y)) * bindMatrix; q0 = (bm * vec4(q0, 1.0)).xyz; n0 = mat3(bm) * n0;
#endif
  vec4 w = modelMatrix * vec4(q0, 1.0); float s = step(0.965, fract(sin(floor(w.y * 14.0) + floor(uT * 9.0) * 7.13) * 43758.5)); w.x += s * 0.045 * sin(uT * 60.0); vec4 mv = viewMatrix * w; vN = normalMatrix * n0; vV = -mv.xyz; vY = w.y; gl_Position = projectionMatrix * mv; }`;
const FRAG_HOLO = `uniform vec3 c; uniform float uT; uniform float uOp; varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vec3 n = normalize(vN); float f = pow(1.0 - abs(dot(n, normalize(vV))), 2.0), l = clamp(dot(n, normalize(vec3(-0.4, 0.8, 0.5))), 0.0, 1.0);
  float r = 0.72 + 0.28 * sin(vY * 190.0 - uT * 7.0), b = exp(-pow((fract(uT * 0.45) * 2.4 - 0.2 - vY) * 11.0, 2.0));
  float k = (0.10 + 0.34 * l * l + 0.95 * f) * r + 0.7 * b; gl_FragColor = vec4(mix(c, vec3(1.0), clamp(f * 0.4 + b * 0.5, 0.0, 0.7)) * k * uOp, clamp(0.35 + k, 0.0, 0.9) * uOp); }`;

const reloj = () => (typeof performance === "undefined" ? 0 : performance.now() / 1000);
function material(vert: string, frag: string, color: THREE.ColorRepresentation, op: number, aditivo: boolean) {
  const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { c: { value: new THREE.Color(color) }, uT: { value: 0 }, uOp: { value: op } }, transparent: true, depthWrite: !aditivo, blending: aditivo ? THREE.AdditiveBlending : THREE.CustomBlending, side: aditivo ? THREE.DoubleSide : THREE.FrontSide, fog: false });
  if (!aditivo) { m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; } m.opacity = op; return m;
}
/** Pone el reloj y la opacidad (`material.opacity`, que otros módulos animan) justo antes de dibujar. */
const alDia = (m: THREE.Mesh) => { m.onBeforeRender = () => { const s = m.material as THREE.ShaderMaterial; s.uniforms.uT.value = reloj() % 600; s.uniforms.uOp.value = s.opacity; }; return m; };

/** Cúpula (o esfera entera) de energía de radio `r`. */
export function cupula(color: THREE.ColorRepresentation, r = 1, entera = false, op = 1): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, entera ? 40 : 22, 0, Math.PI * 2, 0, entera ? Math.PI : Math.PI / 2), material(VERT, FRAG_CUPULA, color, op, true)); m.renderOrder = 4; return alDia(m);
}
/** El soldado del juego en holograma, de `alto` metros y con los pies en el origen. Si el modelo no ha cargado, una silueta sencilla. */
export function holoSoldado(color: THREE.ColorRepresentation, alto = 1.8): THREE.Group {
  const g = new THREE.Group(), mat = material(VERT_HOLO, FRAG_HOLO, color, 1, false), em = humanoidModelNow("soldado_base"), modelo = em?.root; if (em) g.userData.rig = em.rig;
  if (modelo) {
    g.add(modelo); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(modelo), k = alto / Math.max(0.1, b.max.y - b.min.y); modelo.scale.multiplyScalar(k); modelo.position.y -= b.min.y * k;
    modelo.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = false; m.userData.compartida = true; alDia(m); } });
  } else for (const [geo, y] of [[new THREE.CapsuleGeometry(0.25, 0.9, 6, 14), 0.8], [new THREE.SphereGeometry(0.16, 16, 12), 1.62]] as const) { const m = new THREE.Mesh(geo, mat); m.position.y = y * (alto / 1.8); g.add(alDia(m)); }
  return g;
}
/** Viste una malla cualquiera (también con esqueleto) de holograma. */
export function holoMalla<T extends THREE.Mesh>(m: T, color: THREE.ColorRepresentation, op = 1): T { m.material = material(VERT_HOLO, FRAG_HOLO, color, op, false); m.castShadow = m.receiveShadow = false; alDia(m); return m; }
/** Quita un holograma: suelta materiales, y geometrías solo si son suyas (las del soldado las comparten los enemigos). */
export function quitaHolo(g: THREE.Object3D) { g.removeFromParent(); g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; if (!m.userData.compartida) m.geometry.dispose(); (m.material as THREE.Material).dispose(); }); }

/** Materia forjada con energía (guantelete, leviatán, disco): metal oscuro con volumen propio, juntas y contorno encendidos, y
 *  un frente de brasas que la monta y la deshace (`uDis`: 0 entera … 1 deshecha). No depende de las luces de la sala: se lee siempre. */
const VERT_FORJA = `varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vW;
void main(){ vec4 l = vec4(position, 1.0); vec3 n = normal;
#ifdef USE_INSTANCING
  l = instanceMatrix * l; n = mat3(instanceMatrix) * n;
#endif
  vec4 w = modelMatrix * l; vW = w.xyz; vP = position; vN = mat3(modelMatrix) * n; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG_FORJA = `uniform vec3 c; uniform vec3 uBase; uniform float uT; uniform float uDis; uniform float uLuz; uniform float uVeta; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vW;
float h31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 o = vec2(0.0, 1.0);
  return mix(mix(mix(h31(i), h31(i + o.yxx), f.x), mix(h31(i + o.xyx), h31(i + o.yyx), f.x), f.y), mix(mix(h31(i + o.xxy), h31(i + o.yxy), f.x), mix(h31(i + o.xyy), h31(i + o.yyy), f.x), f.y), f.z); }
void main(){ float ru = vn3(vP * 5.0) * 0.7 + vn3(vP * 17.0) * 0.3, fr = ru - uDis * 1.08 + 0.04; if (fr < 0.0) discard;
  vec3 n = normalize(vN), v = normalize(vV); float lejos = length(vV); if (dot(n, v) < 0.0) n = -n;
  float f = pow(1.0 - max(0.0, dot(n, v)), 4.0), cielo = 0.5 + 0.5 * n.y, k = max(0.0, dot(n, normalize(vec3(0.35, 0.8, 0.45)))), e = pow(max(0.0, dot(reflect(-v, n), normalize(vec3(0.35, 0.8, 0.45)))), 24.0);
  float junta = smoothstep(0.25, 0.95, length(fwidth(n))) * clamp(7.0 / lejos, 0.0, 1.0), pulso = 0.55 + 0.45 * sin(uT * 5.0 - (vP.z + vP.x) * 2.2), veta = smoothstep(0.47, 0.5, vn3(vP * 2.6 + vec3(0.0, 0.0, uT * 0.25))) * smoothstep(0.53, 0.5, vn3(vP * 2.6 + vec3(0.0, 0.0, uT * 0.25)));
  vec3 col = uBase * (0.16 + 0.34 * cielo + 1.5 * k) + vec3(0.75) * e * 0.55 + uBase * c * 0.25 * (1.0 - cielo) + uBase * (1.5 * pow(max(0.0, dot(n, normalize(v + vec3(0.0, 0.7, 0.0)))), 3.0)) + vec3(0.5) * pow(max(0.0, dot(n, normalize(v + vec3(0.0, 0.7, 0.0)))), 40.0);
  col += c * uLuz * (f * 0.85 + junta * 0.5 * pulso + veta * uVeta * pulso) + mix(c, vec3(1.0), 0.6) * uLuz * smoothstep(0.075, 0.0, fr) * step(0.001, uDis) * 2.6;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function forja(color: THREE.ColorRepresentation, base: THREE.ColorRepresentation = 0x3a3e46, luz = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: VERT_FORJA, fragmentShader: FRAG_FORJA, uniforms: { c: { value: new THREE.Color(color) }, uBase: { value: new THREE.Color(base) }, uT: { value: 0 }, uDis: { value: 1 }, uLuz: { value: luz }, uVeta: { value: 0.55 } }, side: THREE.DoubleSide });
}
