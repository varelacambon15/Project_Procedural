// Modelos de Defensa (assets/defensa3d): reactor, consola, base de torreta y una cabeza por tipo. Se piden al entrar en
// el modo; mientras llegan (o si falta alguno) la construcción se ve con su forma sencilla y se cambia sola al cargar.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { share } from "./dispose";

/** Cómo se coloca cada modelo: giro sobre Y (grados) para que mire a −Z, medida que manda (eje y metros) y altura del pie. */
interface Ficha { giro: number; eje: "x" | "y" | "z"; mide: number; pie?: number }
export const DEFENSA3D = {
  reactor: { giro: 0, eje: "y", mide: 3.1 }, consola: { giro: 90, eje: "y", mide: 1.15 }, base: { giro: 90, eje: "y", mide: 0.85 },
  gatling: { giro: 90, eje: "x", mide: 1.25 }, cannon: { giro: 90, eje: "z", mide: 1.45 }, laser: { giro: 90, eje: "y", mide: 1 }, tesla: { giro: 90, eje: "y", mide: 1.35 }, flamer: { giro: 90, eje: "x", mide: 1.15 },
  mortar: { giro: 90, eje: "z", mide: 1.25 }, railgun: { giro: 180, eje: "z", mide: 1.7 }, rockets: { giro: 90, eje: "x", mide: 1.25 }, cryo: { giro: 90, eje: "x", mide: 1.05 }, emp: { giro: 90, eje: "x", mide: 1.1 },
} satisfies Record<string, Ficha>;
export type Defensa3d = keyof typeof DEFENSA3D;
const listos = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material }>(); let pedido: Promise<void> | null = null;
/** Deja la geometría a su medida, centrada en planta, con el pie en y = 0 y mirando a −Z. */
export function encajaPieza(g: THREE.BufferGeometry, f: Ficha): THREE.BufferGeometry {
  g.rotateY(THREE.MathUtils.degToRad(f.giro)); g.computeBoundingBox(); const b = g.boundingBox!, s = f.mide / (b.max[f.eje] - b.min[f.eje]), c = b.getCenter(new THREE.Vector3());
  return g.translate(-c.x, -b.min.y, -c.z).scale(s, s, s).translate(0, f.pie ?? 0, 0);
}
/** Pide todos los modelos (una vez); se cumple cuando han llegado los que haya. */
export function preparaDefensa3d(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  return pedido ??= Promise.all(Object.entries(DEFENSA3D).map(([k, f]) => new GLTFLoader().loadAsync(`./defensa3d/${k}.glb`).then((g) => {
    g.scene.updateMatrixWorld(true); let m: THREE.Mesh | null = null; g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh && !m) m = o as THREE.Mesh; }); if (!m) return; const x = m as THREE.Mesh;
    const mt = x.material as THREE.MeshStandardMaterial; if (mt.isMeshStandardMaterial) { mt.metalness = 0.5; mt.roughness = 1; mt.color.setScalar(1.7); } // (las arenas son nocturnas: con el metal entero se quedaban en silueta)
    listos.set(k, { geo: share(encajaPieza(x.geometry.clone().applyMatrix4(x.matrixWorld), f)), mat: share(x.material as THREE.Material) });
  }).catch(() => undefined))).then(() => undefined);
}
/** Malla nueva del modelo (geometría y material compartidos) o null si no está. */
export function defensa3d(k: string): THREE.Mesh | null {
  const l = listos.get(k); if (!l) return null; const m = new THREE.Mesh(l.geo, l.mat); m.castShadow = m.receiveShadow = true; m.name = k; return m;
}
const VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vV = normalize(-p.xyz); vP = position; gl_Position = projectionMatrix * p; }`;
const FRAG = `uniform vec3 c; uniform float t; uniform float vida; varying vec3 vN; varying vec3 vV; varying vec3 vP;
float h(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){ float r = 1.0 - max(0.0, dot(normalize(vN), normalize(vV))); vec3 q = vP * 3.2; float a = n(q + vec3(0.0, -t * 1.1, t * 0.4)), b = n(q * 2.1 + a * 2.4 + vec3(t * 0.7, 0.0, 0.0));
 float vena = pow(1.0 - abs(b * 2.0 - 1.0), 5.0); float late = 0.88 + 0.12 * sin(t * (2.0 + (1.0 - vida) * 9.0)); vec3 col = mix(c * 0.35, c, a) + mix(c, vec3(1.0), 0.75) * vena * 1.25 + mix(c, vec3(1.0), 0.35) * pow(r, 2.4) * 1.1; col = mix(vec3(1.0, 0.18, 0.08) * (0.4 + vena * 1.5 + r), col, smoothstep(0.0, 0.45, vida)); gl_FragColor = vec4(col * late, 1.0); }`;
/** Esfera de plasma del núcleo: venas que se mueven y borde encendido; con poca vida (0–1) se vuelve roja y late más. */
export function plasma(color: number, r: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 5), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 }, vida: { value: 1 } }, toneMapped: false })); return m;
}
