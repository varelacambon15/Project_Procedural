// Retícula dentro de la mira. No va pegada a la pantalla ni al cristal: como en una mira de verdad, está «en el infinito», en la
// dirección del cañón, y solo se ve por el hueco de la óptica. Si el arma se mueve, se desplaza con ella y el aro la recorta.
import * as THREE from "three";
import { RETICLE_COLORS, reticleSvg, type ReticleColor, type ReticleId } from "./reticles";

/** Medio hueco (m) por el que se ve a través de la óptica, desde su línea de mira: izquierda, derecha, abajo y arriba. */
export interface Hueco { l: number; r: number; b: number; t: number }

/** Lado del dibujo (100 unidades del SVG) respecto al hueco: los puntos, pequeños; las cruces llegan casi al borde. */
const LADO: Partial<Record<ReticleId, number>> = { dot: 0.62, ring: 0.5, "ring-dot": 0.56, chevron: 0.36, "chevron-bdc": 0.62, triangle: 0.36, "triangle-dot": 0.42, "chevron-dot": 0.42, cross: 0.8, "cross-dot": 0.8, mildot: 0.92, "crosshair-gap": 0.8, "crosshair-dot": 0.8, "circle-cross": 0.8 };
/** Tamaño mínimo a la vista (radianes): en los cristales pequeños el punto se quedaba en dos píxeles. */
const MINIMO: Partial<Record<ReticleId, number>> = { dot: 0.085, ring: 0.055, "ring-dot": 0.06, chevron: 0.04, triangle: 0.04, "triangle-dot": 0.045, "chevron-dot": 0.045 };
export const ladoReticula = (id: ReticleId): number => LADO[id] ?? 0.56;

const rc = new THREE.Raycaster(), _o = new THREE.Vector3(), _d = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
/** Mide el hueco con rayos paralelos al cañón contra las piezas opacas de la óptica (`en` = su grupo, ya con su matriz al día). */
export function mideHueco(en: THREE.Object3D, piezas: THREE.Object3D[], y: number, z = 0, tope = 0.03): Hueco {
  const ms: THREE.Mesh[] = []; for (const p of piezas) p.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && ![m.material].flat().some((q) => q.transparent)) ms.push(m); });
  const inv = _d.copy(X).transformDirection(en.matrixWorld).clone(), lados = ms.map((m) => [m.material].flat().map((q) => q.side)); rc.layers.enableAll(); rc.near = 0; rc.far = 1.2;
  ms.forEach((m) => [m.material].flat().forEach((q) => { q.side = THREE.DoubleSide; }));
  const libre = (dy: number, dz: number) => { rc.set(_o.set(-0.6, y + dy, z + dz).applyMatrix4(en.matrixWorld), inv); return !rc.intersectObjects(ms, false).length; };
  const hasta = (sy: number, sz: number) => { let r = 0, tapa = 0; for (let k = 0.001; k <= tope + 1e-6; k += 0.001) { if (libre(sy * k, sz * k)) { r = k; tapa = 0; } else if (++tapa > 2) break; } return r; }; // (un filo de 1-2 mm no cierra el hueco)
  const h: Hueco = { l: hasta(0, -1), r: hasta(0, 1), b: hasta(-1, 0), t: hasta(1, 0) };
  ms.forEach((m, i) => [m.material].flat().forEach((q, j) => { q.side = lados[i][j]; }));
  return h;
}

const texturas = new Map<string, THREE.Texture>();
/** Dibujo de la retícula en blanco (el color lo pone el sombreador). */
function textura(id: ReticleId): THREE.Texture | null {
  if (typeof Image === "undefined" || typeof document === "undefined") return null;
  let t = texturas.get(id); if (t) return t;
  const c = document.createElement("canvas"); c.width = c.height = 512; t = new THREE.CanvasTexture(c); t.anisotropy = 4; texturas.set(id, t);
  const im = new Image(), tx = t; im.onload = () => { c.getContext("2d")?.drawImage(im, 0, 0, 512, 512); tx.needsUpdate = true; };
  im.src = "data:image/svg+xml;utf8," + encodeURIComponent(reticleSvg(id, "blanco").replace("<svg ", '<svg width="512" height="512" '));
  return t;
}

export class ReticulaMira {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private u = { uMap: { value: null as THREE.Texture | null }, uColor: { value: new THREE.Color() }, uK: { value: 0 }, uLado: { value: 0.1 }, uOjo: { value: new THREE.Vector3() }, uMedio: { value: new THREE.Vector2(1, 1) }, uEsc: { value: new THREE.Vector2(1, 1) } };
  private id: ReticleId | "" = "";
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      // (en coordenadas de la mira: x hacia la boca, y arriba, z a la derecha)
      vertexShader: "uniform vec2 uMedio; varying vec2 vQ; varying vec3 vP; void main(){ vQ = position.xy; vP = vec3(0., position.y*uMedio.y, position.x*uMedio.x); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }",
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uColor, uOjo; uniform float uK, uLado; uniform vec2 uEsc; varying vec2 vQ; varying vec3 vP;
        void main(){ vec3 d = vP - uOjo; vec2 a = d.zy * uEsc / max(d.x, 1e-4), q = a / uLado + .5;
          float borde = 1. - smoothstep(.86, 1., length(vQ)); if (borde <= 0.) discard;
          float dentro = step(0., q.x)*step(q.x, 1.)*step(0., q.y)*step(q.y, 1.);
          float m = texture2D(uMap, q).a * dentro, halo = textureLod(uMap, q, 4.5).a * dentro;
          float k = clamp(m + halo * .35, 0., 1.) * borde * uK; if (k < .004) discard;
          gl_FragColor = vec4(mix(uColor, vec3(1.), m * .22), k); }`,
    }));
    this.mesh.name = "reticula"; this.mesh.layers.set(1); this.mesh.renderOrder = 12; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.visible = false; this.mesh.raycast = () => {};
  }
  /** Coloca la retícula en el hueco de una mira (`x` = cristal, `y`/`z` = línea de mira, en coordenadas del arma). */
  monta(en: THREE.Object3D, x: number, y: number, z: number, h: Hueco) {
    en.add(this.mesh); this.mesh.position.set(x, y + (h.t - h.b) / 2, z + (h.r - h.l) / 2); this.u.uMedio.value.set(Math.max(0.004, (h.l + h.r) / 2), Math.max(0.004, (h.t + h.b) / 2));
  }
  quita() { this.mesh.removeFromParent(); this.mesh.visible = false; }
  /** Cada fotograma: dibujo, color y fuerza (0-1). `cam` = la cámara que dibuja el arma. */
  update(id: ReticleId | "", color: ReticleColor, k: number, cam: THREE.Object3D) {
    if (id && id !== this.id) { this.id = id; this.u.uMap.value = textura(id); } // (ya al sacar el arma, para que esté cargada al apuntar)
    this.mesh.visible = !!id && k > 0.01 && !!this.mesh.parent; if (!this.mesh.visible || !id) return;
    this.u.uColor.value.set(RETICLE_COLORS[color]); this.u.uK.value = k;
    this.mesh.updateWorldMatrix(true, false); const ojo = this.mesh.worldToLocal(cam.getWorldPosition(this.u.uOjo.value)), d = Math.max(0.02, -ojo.x), m = this.u.uMedio.value, e = this.mesh.getWorldScale(_o);
    this.u.uEsc.value.set(e.z / e.x, e.y / e.x); // (hay armas estrechadas a lo ancho: sin esto el aro salía ovalado)
    this.u.uLado.value = Math.max(MINIMO[id] ?? 0, (2 * Math.min(m.x * e.z, m.y * e.y) / e.x * ladoReticula(id)) / d);
  }
}
