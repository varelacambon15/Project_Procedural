// Visor de francotirador con el aumento DENTRO del cristal: el arma sigue a la vista, el mundo se ve más grande solo por el
// ocular y lo de alrededor queda desenfocado (post.ts). La escena se pinta otra vez, pero solo el cuadrado que ocupa el ocular
// y con un campo muy estrecho: entran pocos objetos. La imagen es la de una cámara de pantalla entera con el aumento puesto
// (`camara`): su centro es siempre el centro de la pantalla, que es a donde van las balas.
import * as THREE from "three";
import { VM_FOV } from "./anim";
import { VM_BACK } from "./vmfit";

/** Parte del alto de la pantalla que ocupa el ocular apuntando. */ export const OCULAR = 0.72;
const V = new THREE.Vector3(), W = new THREE.Vector3();
/** Distancia del ojo al ocular (m; la cámara del arma está ya `VM_BACK` por detrás) para que un ocular de radio `r` llene `OCULAR`. */
export const ojoVisor = (r: number): number => THREE.MathUtils.clamp(r / (OCULAR * Math.tan(THREE.MathUtils.degToRad(VM_FOV / 2))), 0.034, 0.09) - VM_BACK;
/** Campo de la cámara principal apuntando con visor: apenas se acerca, el aumento lo pone el cristal. */
export const fovAlrededor = (base: number): number => base / 1.2;

/** Radio del ocular: lo más ancho de la óptica en su último centímetro (`x` = cara trasera; coordenadas del arma). */
export function radioOcular(grupo: THREE.Object3D, piezas: THREE.Object3D[], x: number, y: number, z: number): number {
  let r = 0; const inv = grupo.matrixWorld.clone().invert(), M = new THREE.Matrix4();
  for (const p of piezas) p.traverse((o) => {
    const m = o as THREE.Mesh, a = m.isMesh ? m.geometry.getAttribute("position") : null; if (!a) return; M.multiplyMatrices(inv, m.matrixWorld);
    for (let i = 0; i < a.count; i++) { V.fromBufferAttribute(a, i).applyMatrix4(M); if (Math.abs(V.x - x) > 0.012) continue; const d = Math.hypot(V.y - y, V.z - z); if (d < 0.034 && d > r) r = d; }
  });
  return r > 0.008 ? r : 0.019;
}

export class Visor {
  readonly grupo = new THREE.Group();
  /** Cámara de pantalla entera con el aumento: sirve también para colocar números y barras sobre lo que se ve por el cristal. */
  readonly camara = new THREE.PerspectiveCamera(20, 1, 0.1, 300);
  /** Ocular en pantalla (0-1, y hacia arriba), radio en altos de pantalla y fuerza: lo lee el desenfoque de post.ts. */
  readonly pantalla = new THREE.Vector4(0.5, 0.5, 0, 0);
  private lente: THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial>;
  private rt: THREE.WebGLRenderTarget | null = null; private directo = false; private r = 0.02;
  private u = { tMundo: { value: null as THREE.Texture | null }, uCentro: { value: new THREE.Vector2() }, uRadio: { value: 0.5 }, uAsp: { value: 1.78 }, uK: { value: 0 }, uLuz: { value: 1 } };
  constructor() {
    this.lente = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, side: THREE.DoubleSide, toneMapped: false,
      vertexShader: "varying vec4 vC; void main(){ vC = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = vC; }",
      fragmentShader: `uniform sampler2D tMundo; uniform vec2 uCentro; uniform float uRadio, uAsp, uK, uLuz; varying vec4 vC;
        float raya(float d, float g){ float w = fwidth(d); return 1. - smoothstep(g - w*.5, g + w*.75, abs(d)); }
        void main(){ vec2 s = vC.xy / vC.w * vec2(uAsp, 1.), p = (s - uCentro) / uRadio; float r = length(p);
          // El vidrio dobla la imagen solo hacia el borde, con los colores un poco separados
          vec2 q = p * (1. - .05 * r*r*r*r), c = p * .006 * r*r*r;
          vec3 m = vec3(texture2D(tMundo, (q - c)*.5 + .5).r, texture2D(tMundo, q*.5 + .5).g, texture2D(tMundo, (q + c)*.5 + .5).b);
          // Sombra del ocular: si el ojo no está centrado con el tubo, la imagen se cierra por el lado contrario
          vec2 e = uCentro / uRadio; float luz = (1. - smoothstep(.80, .985, r)) * (1. - smoothstep(.84, 1.16, length(p + e * 1.8)));
          // Retícula fina: hilos gruesos por fuera, finos dentro, marcas de caída y punto
          vec2 a = s / uRadio, b = abs(a); float px = fwidth(a.y), fino = max(.0032, px*.6);
          float h = raya(a.y, fino) * step(.035, b.x), v = raya(a.x, fino) * step(.035, b.y);
          h = max(h, raya(a.y, .011) * step(.56, b.x)); v = max(v, raya(a.x, .011) * step(.56, b.y));
          float md = fract(b.x / .1 + .5) - .5, mv = fract(b.y / .1 + .5) - .5;
          float marcas = max(raya(md * .1, fino) * step(b.y, .016) * step(.05, b.x) * step(b.x, .55), raya(mv * .1, fino) * step(b.x, a.y < 0. ? .026 : .016) * step(.05, b.y) * step(b.y, .55));
          float ret = max(max(h, v), marcas) * .92, punto = 1. - smoothstep(.0055, .0055 + px*1.5, length(a));
          m = mix(m, vec3(.004), ret); m = mix(m, vec3(.62, .05, .03), punto);
          m *= luz * uLuz; m += vec3(.010, .014, .018) * smoothstep(.72, .98, r) * smoothstep(-.2, .9, p.y);
          gl_FragColor = vec4(m, uK); }`,
    }));
    // Goma del ocular: un labio con volumen, igual en todos los visores
    const goma = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.075, 12, 64), new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.82, metalness: 0.05 }));
    for (const m of [this.lente, goma]) { m.layers.set(1); m.frustumCulled = false; m.castShadow = false; m.raycast = () => {}; this.grupo.add(m); }
    goma.renderOrder = 11; this.lente.renderOrder = 12; this.grupo.name = "visor"; this.grupo.rotation.y = -Math.PI / 2; this.grupo.visible = false;
  }
  /** Lo pega a la cara trasera de la óptica (coordenadas del arma: x hacia la boca). */
  monta(en: THREE.Object3D, x: number, y: number, z: number, r: number) { en.add(this.grupo); this.grupo.position.set(x - 0.0008, y, z); this.r = r * 0.9; this.grupo.scale.setScalar(this.r); }
  quita() { this.grupo.removeFromParent(); this.grupo.visible = false; this.pantalla.w = 0; }
  get activo() { return this.pantalla.w > 0; }

  /** Cada fotograma, con el arma ya colocada. `k` = apuntado (0-1); `aumentos` y `base` dan el campo de la imagen. */
  update(k: number, aumentos: number, base: number, camara: THREE.PerspectiveCamera, vm: THREE.PerspectiveCamera) {
    const f = this.grupo.parent ? THREE.MathUtils.smoothstep(k, 0.35, 0.7) : 0; this.grupo.visible = f > 0; this.pantalla.w = f; if (!f) return;
    vm.updateWorldMatrix(true, false); this.grupo.updateWorldMatrix(true, false);
    const c = V.setFromMatrixPosition(this.grupo.matrixWorld).project(vm), o = W.set(0, 1, 0).applyMatrix4(this.grupo.matrixWorld).project(vm), asp = camara.aspect;
    const cx = c.x * asp, cy = c.y, r = Math.max(0.05, Math.hypot(o.x * asp - cx, o.y - cy));
    this.u.uCentro.value.set(cx, cy); this.u.uRadio.value = r; this.u.uAsp.value = asp; this.u.uK.value = Math.min(1, f * 1.6); this.u.uLuz.value = THREE.MathUtils.smoothstep(k, 0.55, 0.92);
    this.pantalla.set(c.x * 0.5 + 0.5, cy * 0.5 + 0.5, r * 0.5, f);
    const z = this.camara; camara.updateWorldMatrix(true, false); z.matrixAutoUpdate = false; z.matrix.copy(camara.matrixWorld); z.matrixWorld.copy(camara.matrixWorld); z.matrixWorldInverse.copy(camara.matrixWorld).invert();
    z.layers.mask = camara.layers.mask; z.far = camara.far; z.aspect = asp; z.fov = base / Math.max(1, aumentos); z.clearViewOffset(); z.updateProjectionMatrix();
  }
  /** Pinta el mundo aumentado en el cuadrado del ocular. `cadena`: con posprocesado la imagen va en lineal; sin él, ya con tono. */
  pinta(r: THREE.WebGLRenderer, escena: THREE.Scene, cadena: boolean, tope: number) {
    if (!this.activo || this.u.uLuz.value <= 0) return;
    const H = 1000, h = this.u.uRadio.value, c = this.u.uCentro.value, a = this.u.uAsp.value, lado = Math.max(128, Math.min(tope, Math.ceil(r.domElement.height * OCULAR / 64) * 64));
    if (!this.rt || this.rt.width !== lado || this.directo === cadena) {
      this.rt?.dispose(); this.directo = !cadena;
      this.rt = new THREE.WebGLRenderTarget(lado, lado, { type: cadena ? THREE.HalfFloatType : THREE.UnsignedByteType, colorSpace: cadena ? THREE.NoColorSpace : THREE.SRGBColorSpace });
      // (sin cadena se pinta como en el lienzo, tono incluido: así valen los mismos programas y no hay tirón al apuntar la primera vez)
      if (!cadena) (this.rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true; this.u.tMundo.value = this.rt.texture;
    }
    // El cuadrado del ocular dentro de la pantalla (y hacia abajo)
    this.camara.setViewOffset(H * a, H, (a + c.x - h) * H / 2, (1 - c.y - h) * H / 2, h * H, h * H);
    const antes = r.getRenderTarget(), ve = this.grupo.visible; this.grupo.visible = false; r.setRenderTarget(this.rt);
    try { r.render(escena, this.camara); } finally { r.setRenderTarget(antes); this.grupo.visible = ve; this.camara.clearViewOffset(); this.camara.updateProjectionMatrix(); }
  }
}
