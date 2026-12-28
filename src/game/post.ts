// Postprocesado de la simulación: cadena de EffectComposer con tono filmic (ACES), bloom de lo que
// brilla de verdad (neón, tiras de luz, legendarias), viñeta suave, grano de película muy sutil,
// aberración cromática solo al recibir daño y antialiasing barato (FXAA). El nivel de calidad decide
// qué entra en la cadena y a qué resolución va el bloom; si el dispositivo no puede con ella, se cae
// sola a Bajo (render directo, sin postprocesado) sin errores en consola. El arma se dibuja en una
// segunda pasada con su propia cámara (como en los shooters) y el visor de francotirador sigue siendo
// una capa CSS sobre el lienzo: aquí no se toca.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import type { Visor } from "./visor";
import { onSettings, setSetting, settings, type Quality } from "./settings";

// ---------- Lógica pura (con tests) ----------
/** Qué entra en la cadena según el nivel de calidad. */
export interface PostPlan {
  /** false = render directo sin postprocesado (Bajo). */ chain: boolean;
  /** Tamaño de la cadena de bloom relativo al render (0.5 = media resolución, 1 = completa). */ bloomScale: number;
  /** Viñeta suave. */ vignette: boolean;
  /** Grano de película muy sutil. */ grain: boolean;
  /** Aberración cromática solo al recibir daño. */ aberration: boolean;
  /** Antialiasing barato (FXAA). */ fxaa: boolean;
}
export function postPlan(q: Quality): PostPlan {
  if (q === "high" || q === "ultra") return { chain: true, bloomScale: 1, vignette: true, grain: true, aberration: true, fxaa: true };
  if (q === "medium") return { chain: true, bloomScale: 0.5, vignette: true, grain: false, aberration: false, fxaa: true };
  return { chain: false, bloomScale: 0, vignette: false, grain: false, aberration: false, fxaa: false };
}
/** Tope de la aberración cromática (desplazamiento en UV hacia la esquina). */
export const ABER_MAX = 0.005;
/** Impulso de aberración al recibir `dmg` de daño: se acumula con tope. */
export function hitAberration(prev: number, dmg: number): number {
  return Math.min(ABER_MAX, Math.max(prev, 0) + 0.002 + Math.min(Math.max(dmg, 0), 60) * 0.00005);
}
/** Caída exponencial de un impulso hacia 0 (τ = constante de tiempo en segundos). */
export function decayAberration(v: number, dt: number, tau = 0.12): number {
  return v <= 0 ? 0 : v * Math.exp(-Math.max(dt, 0) / tau);
}
/** Grano del último paso: muy tenue; con «Reducir destellos» se apaga del todo. */
export function grainAmount(reduceFlash: boolean): number {
  return reduceFlash ? 0 : 0.01;
}

// ---------- Cadena WebGL ----------
/** Segunda pasada: el arma y los brazos con su propia cámara, encima de la escena y sin tocar el fondo. */
/** Luz de borde del arma: va pegada a la cámara y de frente, así que en el mundo quemaba mesas y suelos con un reflejo blanco
 *  que seguía al jugador. Se apaga (intensidad 0, para no recompilar materiales) mientras se pinta el mundo. */
export let gunRim: THREE.Light | null = null;
export function setGunRim(l: THREE.Light): void { gunRim = l; }
export function withoutRim(draw: () => void): void { const l = gunRim, v = l?.intensity ?? 0; if (l) l.intensity = 0; try { draw(); } finally { if (l) l.intensity = v; } }
class WorldPass extends RenderPass {
  override render(r: THREE.WebGLRenderer, w: THREE.WebGLRenderTarget, rd: THREE.WebGLRenderTarget, dt: number, mask: boolean) { withoutRim(() => super.render(r, w, rd, dt, mask)); }
}
class ViewmodelPass extends RenderPass {
  override render(r: THREE.WebGLRenderer, w: THREE.WebGLRenderTarget, rd: THREE.WebGLRenderTarget, dt: number, mask: boolean) { const bg = this.scene.background; this.scene.background = null; super.render(r, w, rd, dt, mask); this.scene.background = bg; }
}
/** Bloom con la cadena de desenfoques a escala (media resolución en Medio, completa en Alto). */
class ScaledBloom extends UnrealBloomPass {
  scale = 1;
  override setSize(width: number, height: number) { super.setSize(Math.max(2, Math.round(width * this.scale)), Math.max(2, Math.round(height * this.scale))); }
}
/** Viñeta + grano + aberración (el último paso: todo sobre el tono ya aplicado, muy sutil). */
const FinishShader = {
  name: "FinishShader",
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 0.26 },
    uGrain: { value: 0.01 },
    uAber: { value: 0 },
    uGrade: { value: 1 },
    uStop: { value: -1 }, uResume: { value: -1 }, uAsp: { value: 1.78 }, uStopK: { value: 1 },
    uOnda: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uMira: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uVignette, uGrain, uAber, uGrade, uStop, uResume, uAsp, uStopK; uniform vec4 uOnda, uMira;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 tono(vec3 c, float a) { // gira el matiz sin tocar la luz
      const vec3 k = vec3(0.57735); float s = sin(a), o = cos(a); return c * o + cross(k, c) * s + k * dot(k, c) * (1.0 - o);
    }
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec3 col;
      // Parada del tiempo: una esfera de colores invertidos nace en ti, lo cubre todo y se recoge dejando el mundo en gris;
      // al seguir, el color vuelve desde el centro
      float neg = 0.0, gris = 0.0, borde = 0.0; vec2 uv = vUv;
      if (uStop >= 0.0 || uResume >= 0.0) {
        vec2 q = vec2(d.x * uAsp, d.y); float r = length(q), R; vec2 n = q / max(r, 1e-4);
        if (uStop >= 0.0) {
          float a = clamp(uStop / 0.5, 0.0, 1.0), c = smoothstep(0.62, 1.2, uStop); R = 1.3 * (1.0 - pow(1.0 - a, 2.6)) * (1.0 - c);
          neg = uStop < 1.2 ? 1.0 - smoothstep(R - 0.02, R, r) : 0.0; gris = uStop > 0.56 ? 1.0 - neg : 0.0; borde = uStop < 1.2 ? 1.0 : 0.0;
        } else {
          float a = clamp(uResume / 0.55, 0.0, 1.0); R = 1.3 * a * a * (3.0 - 2.0 * a); gris = smoothstep(R - 0.03, R + 0.01, r); borde = 1.0 - a;
        }
        borde *= exp(-pow((r - R) / 0.045, 2.0));
        // Lente en el borde y ondas por dentro
        uv -= n / vec2(uAsp, 1.0) * uStopK * (borde * 0.07 + neg * 0.012 * sin(r * 34.0 - uStop * 26.0));
      }
      if (uOnda.w > 0.0) { // onda de choque: un anillo de aire comprimido que dobla lo que hay detrás
        vec2 q = (vUv - uOnda.xy) * vec2(uAsp, 1.0); float r = length(q), R = uOnda.z, w = 0.05 + 0.10 * R, x = (r - R) / w;
        uv -= q / max(r, 1e-4) / vec2(uAsp, 1.0) * uOnda.w * (x * exp(-x * x) * 0.11 + 0.012 * sin(r * 60.0 - R * 50.0) * smoothstep(R, R * 0.3, r));
      }
      if (neg > 0.0) { // estela hacia el centro, con los canales separados
        vec2 e = (uv - 0.5) * 0.035 * uStopK; col = vec3(0.0);
        for (int i = 0; i < 5; i++) { float k = float(i); col += vec3(texture2D(tDiffuse, uv - e * k).r, texture2D(tDiffuse, uv - e * k * 1.35).g, texture2D(tDiffuse, uv - e * k * 1.7).b); }
        col *= 0.2;
      } else if (uAber > 0.0) {
        // Radial: los canales se separan solo hacia los bordes, más donde el error de lente pesa
        vec2 o = d * uAber * r2 * 2.0;
        col.r = texture2D(tDiffuse, uv + o).r;
        col.g = texture2D(tDiffuse, uv).g;
        col.b = texture2D(tDiffuse, uv - o).b;
      } else col = texture2D(tDiffuse, uv).rgb;
      if (uMira.w > 0.0) { // apuntando con visor: lo que queda fuera del ocular, desenfocado y algo más oscuro
        vec2 q = (vUv - uMira.xy) * vec2(uAsp, 1.0); float r = length(q), f = smoothstep(uMira.z * 1.10, uMira.z * 1.55, r) * uMira.w;
        if (f > 0.0) {
          vec3 s = col; float n = 1.0;
          for (int i = 1; i <= 24; i++) { float k = float(i), a = k * 2.39996, R = sqrt(k / 24.0) * 0.015 * f; vec2 o = uv + vec2(cos(a) / uAsp, sin(a)) * R;
            float w = step(uMira.z * 1.08, length((o - uMira.xy) * vec2(uAsp, 1.0))); s += texture2D(tDiffuse, o).rgb * w; n += w; } // (sin arrastrar hacia fuera lo que se ve por el cristal)
          col = s / n * (1.0 - 0.34 * f);
        }
      }
      // Etalonaje: curva de contraste en S, sombras frias y luces calidas
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 g = mix(col, col * col * (3.0 - 2.0 * col), 0.30); // (E24: 0,55 aplastaba a negro la mitad de las salas oscuras)
      g += vec3(-0.020, 0.002, 0.028) * (1.0 - smoothstep(0.0, 0.6, l)) + vec3(0.030, 0.010, -0.024) * smoothstep(0.45, 1.0, l);
      g = mix(vec3(dot(g, vec3(0.2126, 0.7152, 0.0722))), g, 1.08);
      col = mix(col, clamp(g, 0.0, 1.0), uGrade);
      if (neg > 0.0) { // negativo teñido de violeta, magenta y oro, con el matiz girando
        float m = 1.0 - dot(col, vec3(0.2126, 0.7152, 0.0722)); m = smoothstep(0.08, 0.95, m);
        vec3 v = mix(mix(vec3(0.07, 0.01, 0.30), vec3(0.86, 0.10, 0.62), smoothstep(0.0, 0.6, m)), vec3(1.0, 0.88, 0.30), smoothstep(0.5, 1.0, m));
        v = clamp(tono(v, (uStop - 0.4) * 2.4) + (tono(1.0 - col, 2.6) - m) * 0.55, 0.0, 1.0); col = mix(col, v * mix(0.72, 1.0, uStopK), neg * 0.96);
      }
      if (gris > 0.0) { float m = dot(col, vec3(0.2126, 0.7152, 0.0722)); m = mix(m, m * m * (3.0 - 2.0 * m), 0.55); col = mix(col, m * vec3(0.86, 0.94, 1.03) + 0.012, gris * 0.9); }
      col += vec3(1.0, 0.86, 0.5) * borde * uStopK * 0.75;
      col *= 1.0 - uVignette * smoothstep(0.25, 1.05, r2 * 2.0);
      if (uGrain > 0.0) col += (hash(vUv * 917.0 + fract(uTime * 7.31) * 113.0) - 0.5) * uGrain;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

/** Oclusión que lee la profundidad que el mundo ya ha dejado escrita y saca de ella las normales: la de three volvía a pintar
 *  la escena entera solo para eso, o sea, el doble de llamadas. De paso, rejillas, agua y cristales ya no cuentan como macizos. */
class DepthGTAO extends GTAOPass {
  constructor(scene: THREE.Scene, camera: THREE.Camera, w: number, h: number) { super(scene, camera, w, h); this.setGBuffer(new THREE.DepthTexture(w, h)); }
  override render(r: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget, dt: number, mask: boolean) {
    this.gtaoMaterial.uniforms.tDepth.value = this.pdMaterial.uniforms.tDepth.value = read.depthTexture; super.render(r, write, read, dt, mask);
  }
}

export class Post {
  /** Bloom (null si la cadena no llegó a montarse). */ bloom: ScaledBloom | null = null;
  private composer: EffectComposer | null = null;
  private fxaa: ShaderPass | null = null;
  /** Oclusion ambiental en pantalla (solo Alto/Ultra): sombra de contacto en esquinas y bajo los objetos. */ private gtao: GTAOPass | null = null;
  private finish: ShaderPass | null = null;
  private plan: PostPlan;
  /** La cadena falló: se queda en Bajo el resto de la partida. */ private fallen = false;
  private aber = 0;
  private lastHit = -9;
  private time = 0;
  private bloomOn = true;
  private bloomStrength = 0.3;
  /** Muestras de MSAA de la cadena (Ultra: 4; el resto, solo FXAA). */ private samples = 0;
  private w = 1;
  private h = 1;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.Camera, private vmCam: THREE.Camera, quality: Quality) {
    this.plan = postPlan(quality);
    if (this.plan.chain && !this.ensureChain()) this.fallback();
    onSettings(() => this.applyReduceFlash());
  }

  /** ¿El dispositivo puede con la cadena (medio flotante para los destellos)? */
  private supported() {
    try { return this.renderer.capabilities.isWebGL2 || !!this.renderer.extensions.get("EXT_color_buffer_half_float"); } catch { return false; }
  }
  /** Monta la cadena; si algo falla, devuelve false y todo sigue en Bajo. */
  private ensureChain(): boolean {
    if (this.composer) return true;
    if (this.fallen || !this.supported()) return false;
    try {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new WorldPass(this.scene, this.camera));
      for (const rt of [composer.renderTarget1, composer.renderTarget2]) rt.depthTexture = new THREE.DepthTexture(1, 1);
      const gtao = new DepthGTAO(this.scene, this.camera, this.w, this.h);
      gtao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.4, thickness: 1.2, scale: 2.2, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
      gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
      gtao.blendIntensity = 1; composer.addPass(gtao); this.gtao = gtao;
      const vmPass = new ViewmodelPass(this.scene, this.vmCam); vmPass.clear = false; vmPass.clearDepth = true;
      composer.addPass(vmPass);
      const bloom = new ScaledBloom(new THREE.Vector2(this.w, this.h), 0.8, 0.5, 0.82);
      composer.addPass(bloom);
      composer.addPass(new OutputPass()); // tono filmic (ACES) + salida sRGB
      const fxaa = new ShaderPass(FXAAShader);
      composer.addPass(fxaa);
      const finish = new ShaderPass(FinishShader);
      composer.addPass(finish);
      this.composer = composer; this.bloom = bloom; this.fxaa = fxaa; this.finish = finish;
      this.applySamples();
      this.sync();
      return true;
    } catch { return false; }
  }
  /** Cae a Bajo sin errores en consola (y deja el ajuste acorde para que la interfaz lo cuente). */
  private fallback() {
    if (this.fallen) return;
    this.fallen = true;
    this.plan = postPlan("low");
    this.sync();
    try { setSetting("quality", "low"); } catch { /* sin ajustes: solo se renderiza en directo */ }
  }
  /** Activa cada efecto según el plan (el bloom además sigue el ajuste «Resplandor del neón»). */
  private sync() {
    if (this.bloom) { this.bloom.scale = this.plan.bloomScale; this.bloom.enabled = this.plan.chain && this.bloomOn && this.plan.bloomScale > 0; this.bloom.strength = this.bloomStrength; }
    if (this.gtao) this.gtao.enabled = this.plan.chain && this.plan.bloomScale >= 1;
    if (this.fxaa) this.fxaa.enabled = this.plan.fxaa;
    if (this.finish) {
      this.finish.enabled = this.plan.chain && (this.plan.vignette || this.plan.grain || this.plan.aberration);
      // Grano muy tenue; con «Reducir destellos», estático (sin variación por fotograma)
      this.finish.uniforms.uGrain.value = grainAmount(settings.reduceFlash);
    }
  }
  /** «Reducir destellos» en caliente, sin rehacer el plan de calidad: apaga el grano y corta la aberración en curso. */
  private applyReduceFlash() {
    if (this.finish) this.finish.uniforms.uGrain.value = grainAmount(settings.reduceFlash);
    if (settings.reduceFlash) this.aber = 0;
  }

  /** Cambia el nivel de calidad (Bajo no usa cadena). */
  setQuality(q: Quality) {
    const plan = postPlan(this.fallen ? "low" : q);
    if (plan.chain && !this.ensureChain()) { this.fallback(); return; }
    const resize = plan.bloomScale !== this.plan.bloomScale;
    this.plan = plan;
    this.sync();
    if (resize) this.setSize(this.w, this.h); // (el tamaño de la cadena de bloom cambia con la calidad)
  }
  /** MSAA de la cadena (02/12, Ultra): bordes limpios de verdad, no solo suavizados por FXAA. Solo WebGL2. */
  setSamples(n: number) {
    n = this.renderer.capabilities.isWebGL2 ? n : 0;
    if (n === this.samples) return;
    this.samples = n; this.applySamples();
  }
  private applySamples() {
    if (!this.composer) return;
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) if (rt.samples !== this.samples) { rt.samples = this.samples; rt.dispose(); }
  }
  /** Ajuste «Resplandor del neón»: enciende el bloom y con qué fuerza (suave de día, fuerte de noche). */
  bloomLook(on: boolean, strength: number) {
    this.bloomOn = on; this.bloomStrength = strength;
    if (this.bloom) { this.bloom.strength = strength; this.bloom.enabled = this.plan.chain && on && this.plan.bloomScale > 0; }
  }
  /** Al recibir daño: la aberración cromática sube un momento y se deshace sola (nunca dos veces en 150 ms;
   *  con «Reducir destellos» no se dispara). */
  hit(dmg: number) {
    if (settings.reduceFlash || !this.plan.aberration) return;
    if (this.time - this.lastHit < 0.15) return;
    this.lastHit = this.time;
    this.aber = hitAberration(this.aber, dmg);
  }
  /** Tamaño de la ventana (la escala de render ya viene en el pixelRatio del renderizador). */
  setSize(w: number, h: number) {
    this.w = w; this.h = h;
    if (!this.composer) return;
    const pr = this.renderer.getPixelRatio();
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    if (this.fxaa) this.fxaa.uniforms.resolution.value.set(1 / Math.max(1, w * pr), 1 / Math.max(1, h * pr));
  }
  /** Parada del tiempo: segundos desde que se paró y desde que siguió (−1 si no toca). Devuelve false si este nivel de
   *  calidad no lleva cadena (entonces lo hace el CSS). Es un solo barrido, sin parpadeo; con «Reducir destellos», más oscuro y con la lente a medias. */
  timeStop(stop: number, resume: number): boolean {
    const u = this.finish?.uniforms; if (!u || !this.finish || !this.plan.chain) return false;
    if (resume > 0.6) resume = -1; u.uStop.value = stop; u.uResume.value = resume; u.uAsp.value = this.w / Math.max(1, this.h); u.uStopK.value = settings.reduceFlash ? 0.5 : 1;
    this.finish.enabled = stop >= 0 || resume >= 0 || this.plan.vignette || this.plan.grain || this.plan.aberration; return true;
  }
  private ondaP = new THREE.Vector3(); private ondaT = -1; private ondaK = 1;
  /** Onda de choque en `p` (mundo): la imagen se dobla en un anillo que se abre desde ahí. Con «Reducir destellos», a medias. */
  onda(p: THREE.Vector3, k = 1) { this.ondaP.copy(p); this.ondaT = 0; this.ondaK = k * (settings.reduceFlash ? 0.5 : 1); }
  private mueveOnda(dt: number) {
    const u = this.finish?.uniforms.uOnda.value as THREE.Vector4 | undefined; if (!u || this.ondaT < 0) return; this.ondaT += dt; const e = this.ondaT / 0.34;
    if (e >= 1) { this.ondaT = -1; u.w = 0; return; } const q = this.ondaP.clone().project(this.camera); if (q.z > 1) { u.w = 0; return; }
    u.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, 0.06 + 0.62 * (1 - (1 - e) ** 2), this.ondaK * (1 - e) ** 1.2); this.finish!.uniforms.uAsp.value = this.w / Math.max(1, this.h);
  }
  /** Visor de francotirador (visor.ts): su imagen se pinta antes que la escena y lo de alrededor se desenfoca. */ visor: Visor | null = null;
  private pintaVisor() {
    const v = this.visor, chain = !!this.composer && this.plan.chain, u = this.finish?.uniforms, w = v?.activo ? v.pantalla.w : 0;
    if (u && this.finish) { if (w > 0) { this.finish.enabled = true; u.uAsp.value = this.w / Math.max(1, this.h); u.uMira.value.copy(v!.pantalla); } else if (u.uMira.value.w > 0) { u.uMira.value.w = 0; this.finish.enabled = chain && (this.plan.vignette || this.plan.grain || this.plan.aberration); } }
    if (w > 0) withoutRim(() => v!.pinta(this.renderer, this.scene, chain, chain ? (this.plan.bloomScale >= 1 ? 1024 : 768) : 512));
  }
  /** Un fotograma: pasa el tiempo al grano, baja la aberración y dibuja (cadena o render directo). */
  render(dt: number) {
    this.time += dt;
    this.aber = decayAberration(this.aber, dt); this.mueveOnda(dt);
    if (this.finish) { this.finish.uniforms.uTime.value = this.time; this.finish.uniforms.uAber.value = this.aber; }
    this.pintaVisor();
    if (!this.composer || !this.plan.chain) { this.plain(); return; }
    try { this.composer.render(dt); } catch { this.fallback(); this.plain(); }
  }
  /** (4d, 04/12) Destino donde se dibujan la escena y el arma con la cadena activa (lineal, sin tono): la clave de los
   *  shaders depende de él, así que hay que precompilar contra él. Sin cadena (Bajo) se dibuja directo: null. */
  warmTarget(): THREE.WebGLRenderTarget | null { return this.composer && this.plan.chain ? this.composer.renderTarget1 : null; }
  /** Render directo (Bajo): escena y, encima, el arma con su cámara; sin postprocesado. */
  private plain() {
    const r = this.renderer;
    // Si la cadena falló a mitad de fotograma, puede dejar un render target intermedio enlazado:
    // el render directo tiene que ir al lienzo, no a ese buffer (si no, pantalla en blanco).
    r.setRenderTarget(null);
    withoutRim(() => r.render(this.scene, this.camera));
    const ac = r.autoClear, bg = this.scene.background;
    r.autoClear = false; r.clearDepth(); this.scene.background = null;
    r.render(this.scene, this.vmCam); this.scene.background = bg; r.autoClear = ac;
  }
}
