// Avisos en el suelo (24/12): dónde va a caer un golpe y cuándo. Antes eran un aro y un disco lisos de color; ahora, un solo
// plano por aviso con borde fino, marcas que giran, trama diagonal suave y un frente que avanza hasta el impacto.
// Tres formas con el mismo aspecto: disco, abanico y franja. Sin luces ni texturas. `k`: 0 = aparece, 1 = cae.
import * as THREE from "three";

/** Plano de 2×2 m tumbado (se escala por el radio, o por medio ancho y medio largo). Compartido: no se libera. */
export const GROUND_GEO = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
export type GroundMark = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial & { color: THREE.Color }>;

function mark(forma: 0 | 1 | 2, hx: number, hz: number, color: number, medio = 0): GroundMark {
  const c = new THREE.Color(color);
  const m = new THREE.ShaderMaterial({
    uniforms: { c: { value: c }, k: { value: 0 }, t: { value: 0 }, h: { value: new THREE.Vector2(hx, hz) }, medio: { value: medio }, fuego: { value: 0 } },
    defines: { FORMA: forma }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: "varying vec2 p; uniform vec2 h; void main(){ p = position.xz * h; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 p; uniform vec3 c; uniform float k, t, medio, fuego; uniform vec2 h;
      float linea(float d, float w){ float f = fwidth(d) * 1.2 + 0.004; return 1.0 - smoothstep(w, w + f, abs(d)); }
      void main(){
        // dentro: metros hasta el borde (positivo = dentro); av: 0..1 desde donde nace el frente
        float dentro, av, marcas;
        #if FORMA == 2
          dentro = min(h.x - abs(p.x), h.y - abs(p.y)); av = abs(p.x) / h.x; marcas = step(0.5, fract(p.y * 0.8 - t * 0.6));
        #else
          float d = length(p), a = atan(p.y, p.x); dentro = h.x - d; av = d / h.x; marcas = step(0.62, fract(a * 20.0 / 6.2831853 + t * 0.12));
          #if FORMA == 1
            dentro = min(dentro, sin(clamp(medio - abs(a), -1.57, 1.57)) * d);
          #endif
        #endif
        if (dentro < 0.0) discard;
        float borde = linea(dentro - 0.02, 0.014), interior = linea(dentro - 0.13, 0.03) * marcas;
        float halo = exp(-dentro * 4.0) * 0.5, trama = smoothstep(0.42, 0.5, abs(fract((p.x + p.y) * 1.6 - t * 0.35) - 0.5)) * 0.1;
        float frente = av < k ? 0.1 + 0.34 * smoothstep(k - 0.3, k, av) : 0.0, filo = linea((av - k) * h.x, 0.012) * step(0.02, k) * 0.8;
        float prisa = 1.0 + 0.2 * smoothstep(0.6, 1.0, k) * sin(t * 14.0);
        float o = max(max(borde * 0.95, interior * 0.7), filo) + halo + trama + frente + fuego * 0.3;
        gl_FragColor = vec4(mix(c, vec3(1.0, 0.93, 0.82), filo * 0.3 + fuego * borde * 0.5), clamp(o * prisa, 0.0, 0.95));
        #include <colorspace_fragment>
      }`,
  }) as THREE.ShaderMaterial & { color: THREE.Color };
  m.color = c; // (el modo daltónico recolorea por `color`)
  const g = new THREE.Mesh(GROUND_GEO, m) as GroundMark; g.scale.set(hx, 1, hz); g.userData.noHit = true; return g;
}
export const groundDisc = (r: number, color: number) => mark(0, r, r, color);
/** Abanico hacia +X local, `medio` radianes a cada lado. */
export const groundFan = (r: number, color: number, medio: number) => mark(1, r, r, color, medio);
export const groundStripe = (ancho: number, largo: number, color: number) => mark(2, ancho / 2, largo / 2, color);
/** Cambia el tamaño sin que se deformen las líneas. */
export function groundSize(m: GroundMark, r: number) { m.scale.set(r, 1, r); m.material.uniforms.h.value.set(r, r); }
export function groundTick(m: GroundMark, k: number, t: number, fire = false) { const u = m.material.uniforms; u.k.value = Math.min(1, Math.max(0, k)); u.t.value = t; u.fuego.value = fire ? 1 : 0; }
