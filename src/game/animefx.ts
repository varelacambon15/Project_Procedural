// Efectos espectaculares (24/12, pedido del usuario: la energía de los juegos de lucha de anime modernos «sin ser 100 % anime,
// que encaje con la estética del juego»; diseños propios). Los tiempos y el gesto son de anime (fogonazo, onda, líneas de
// velocidad); la materia, realista (fuego y humo con volumen) y con las brasas en píxeles del simulador. Destello de impacto, cúpula y anillo de choque, líneas de velocidad, rayos con ramas y escombros.
// Todo va en 5 llamadas de dibujo por escena (sprites, rayos, cúpulas, cristales y escombros), sin luces reales ni texturas.
import * as THREE from "three";
import { settings } from "./settings";
import { segmentBlocked } from "./projblock";

/** Tipos de sprite (los distingue el sombreador). */
const enum T { Fuego, Humo, Estrella, Raya, Anillo, Halo, Aura, Nucleo, Pixel, Haz, Quemado, Llama, Disco }
/** Cómo se orienta: mirando a la cámara, tumbado en el suelo o estirado en la dirección de `dir`. */
const enum M { Camara, Suelo, Estirado }

interface Sprite {
  tipo: T; modo: M; p: THREE.Vector3; v: THREE.Vector3; dir: THREE.Vector3; c1: THREE.Color; c2: THREE.Color;
  t: number; vida: number; s0: number; s1: number; ancho: number; rot: number; giro: number; semilla: number; freno: number; grav: number; luz: number; suelo: number; /** Dura un solo fotograma (lo que se emite cada vez: bolas, haces vivos). */ uno?: boolean;
}
interface Rayo { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Color; t: number; vida: number; ancho: number; ramas: number; quiebro: number; paso: number; puntos: THREE.Vector3[][] }
interface Cupula { m: THREE.Mesh; mat: THREE.ShaderMaterial; t: number; vida: number; r: number }
interface Cristal { p: THREE.Vector3; q: THREE.Quaternion; h: number; w: number; t: number; vida: number; c: THREE.Color }
interface Escombro { p: THREE.Vector3; v: THREE.Vector3; e: THREE.Euler; w: THREE.Vector3; t: number; vida: number; s: number; suelo: number }

export const ANIME_CAPS = { low: { sprites: 180, k: 0.5, escombros: 24 }, medium: { sprites: 360, k: 0.8, escombros: 64 }, high: { sprites: 560, k: 1, escombros: 96 }, ultra: { sprites: 720, k: 1.2, escombros: 128 } } as const;

const RUIDO = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vn(p) * 0.55 + vn(p * 2.1 + 7.3) * 0.3 + vn(p * 4.3 + 2.1) * 0.15; }`;

const SPRITE_VERT = `
attribute vec4 iPos; attribute vec4 iDir; attribute vec4 iC1; attribute vec4 iC2; attribute vec4 iMisc;
varying vec2 vP; varying vec4 vC1; varying vec4 vC2; varying vec4 vM; varying float vCerca; varying float vAlto; varying float vS;
void main(){
  vS = iPos.w;
  vec2 q = position.xy * 2.0; vP = q; vC1 = iC1; vC2 = iC2; vM = iMisc;
  float cr = cos(iMisc.x), sr = sin(iMisc.x); vec2 r = mat2(cr, sr, -sr, cr) * (q * vec2(iMisc.z, 1.0)) * iPos.w;
  vec3 w; vec3 der = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), arr = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  if (iDir.w < 0.5) w = iPos.xyz + der * r.x + arr * r.y;
  else if (iDir.w < 1.5) w = iPos.xyz + vec3(r.x, 0.0, r.y);
  else { vec3 d = normalize(iDir.xyz + vec3(1e-5)), l = normalize(cross(d, cameraPosition - iPos.xyz) + vec3(1e-6)); w = iPos.xyz + d * q.y * iPos.w + l * q.x * iPos.w * iMisc.z; }
  vAlto = iDir.w < 0.5 ? w.y - iDir.x : 1e4; // (se difumina al tocar el suelo en vez de cortarse en línea recta)
  float prof = -(viewMatrix * vec4(iPos.xyz, 1.0)).z; vCerca = iDir.w > 0.5 && (iC1.w < 10.5 || iC1.w > 11.5) ? 1.0 : smoothstep(0.12, 0.2 + min(iPos.w, 1.6) * 0.9, prof); // (lo que te pasa por encima se funde: nunca tapa la pantalla)
  if (iC1.w > 2.5 && iC1.w < 3.5) vCerca = smoothstep(0.25, 0.9, distance(cameraPosition, iPos.xyz)); else if (iC1.w > 8.5 && iC1.w < 9.5) { vec3 d = normalize(iDir.xyz + vec3(1e-5)), c = cameraPosition - iPos.xyz; float per = length(c - d * dot(c, d)); vCerca = mix(1.0, smoothstep(0.6, 1.5, per / max(0.05, iPos.w * iMisc.z)), smoothstep(0.8, 0.95, abs(d.y))); } // (y una columna que te cae encima se abre a tu alrededor)
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
/** Sale con alfa premultiplicado: alfa 0 = suma luz, alfa 1 = tapa. Así fuego, humo y destellos van en la misma llamada. */
const SPRITE_FRAG = `
varying vec2 vP; varying vec4 vC1; varying vec4 vC2; varying vec4 vM; varying float vCerca; varying float vAlto; varying float vS; ${RUIDO}
void main(){
  float tipo = floor(vC1.w + 0.5), e = clamp(vC2.w, 0.0, 1.0), sem = vM.y, luz = vM.w, r = length(vP); vec3 col = vec3(0.0); float a = 0.0;
  if (tipo < 1.5) {
    vec2 o = vec2(sem * 17.0, sem * 9.0 - e * 1.2); float n = fbm(vP * 1.7 + o), g = fbm(vP * 4.6 + o * 1.7 + n * 1.5), n2 = fbm((vP + vec2(-0.13, 0.16)) * 1.7 + o), g2 = fbm((vP + vec2(-0.05, 0.06)) * 4.6 + o * 1.7 + n2 * 1.5);
    float den = 1.0 - r * 1.02 + (n - 0.5) * 1.05 + (g - 0.5) * 0.55, dl = 1.0 - length(vP + vec2(-0.13, 0.16)) * 1.02 + (n2 - 0.5) * 1.05 + (g2 - 0.5) * 0.55;
    float som = clamp(0.5 + (den - dl) * 1.9 + vP.y * 0.22, 0.0, 1.0); // relieve: densidad aquí frente a la que hay hacia la luz (arriba a la izquierda)
    if (tipo < 0.5) {
      float u = e * 0.75 + e * e * 0.35, v = den - u * 0.95; a = smoothstep(0.0, 0.30, v) * smoothstep(1.0, 0.72, r); if (a < 0.01) discard;
      float cal = (v + (1.0 - e) * 0.42) * (0.62 + 0.75 * g) - (1.0 - som) * 0.16; // temperatura: hollín → brasa → llama → blanco
      col = vC2.rgb * 0.05 + vec3(0.012); col = mix(col, vC2.rgb * vec3(0.75, 0.55, 0.62), smoothstep(0.10, 0.34, cal)); col = mix(col, vC2.rgb * 1.7, smoothstep(0.26, 0.50, cal)); col = mix(col, vC1.rgb * 2.4, smoothstep(0.44, 0.74, cal)); col = mix(col, vec3(1.0, 0.96, 0.90) * 3.4, smoothstep(0.78, 1.05, cal));
      col *= luz * (0.72 + 0.28 * som); a *= mix(0.95, 0.75, e);
    } else {
      float v = den - e * e * 0.85; a = smoothstep(0.0, 0.62, v) * smoothstep(1.0, 0.6, r); if (a < 0.01) discard;
      col = mix(vC2.rgb, vC1.rgb, som * som * (0.75 + 0.5 * g)); col += vC2.rgb * 0.0; a *= 0.72 * luz * smoothstep(1.0, 0.45, e);
    }
    a *= vCerca * smoothstep(0.0, 0.1 + vS * 0.35, vAlto); gl_FragColor = vec4(col * a, a);
  } else {
    if (tipo < 2.5) {
      float an = atan(vP.y, vP.x), k = 9.0, x = (an / 6.28318 + 0.5) * k, i0 = floor(x), f = abs(fract(x) - 0.5) * 2.0, lar = mix(0.35, 1.0, h21(vec2(i0, sem * 31.0)));
      float pua = pow(1.0 - f, 6.0) * pow(max(0.0, 1.0 - r / lar), 1.6), nuc = pow(max(0.0, 1.0 - r * 1.9), 2.2), k2 = (1.0 - e) * (1.0 - e);
      col = (vC1.rgb * pua * 2.2 + vec3(2.2) * pua * pua * 2.0 + mix(vC1.rgb, vec3(1.6), nuc) * nuc * 2.6) * k2;
    } else if (tipo < 3.5) {
      float y = vP.y * 0.5 + 0.5, an = mix(0.08, 0.9, y) * smoothstep(1.0, 0.82, y), d = an - abs(vP.x);
      a = smoothstep(0.0, 0.22, d); col = mix(vC2.rgb * 1.5, vec3(2.8), smoothstep(0.28, 0.6, d)) * a * (1.0 - e * e) * vCerca;
    } else if (tipo < 4.5) {
      float an = atan(vP.y, vP.x), n = vn(vec2(an * 7.0 + sem * 40.0, 1.0)), m = vn(vec2(an * 22.0, sem * 9.0)), c = 0.90 - 0.07 * n, g = mix(0.17, 0.02, e) * (0.5 + n);
      float d = pow(smoothstep(c - g * 3.4, c, r), 1.6) * smoothstep(c + 0.07, c - 0.01, r) * mix(1.0, smoothstep(0.1, 0.8, m), 0.55 + 0.4 * e);
      col = mix(vC2.rgb, vC1.rgb * 1.5, d * d) * d * (1.0 - e) * (1.0 - e) * 1.25;
    } else if (tipo < 5.5) { float d = pow(max(0.0, 1.0 - r), 2.4); col = mix(vC2.rgb, vC1.rgb, d) * d * (1.0 - e) * smoothstep(0.0, 0.1 + vS * 0.35, vAlto); }
    else if (tipo > 6.5) {
      if (tipo > 11.5) { // disco que gira y se enrosca hacia el centro
        float an = atan(vP.y, vP.x) + 2.4 * log(r + 0.06) + sem * 6.28318, n = fbm(vec2(cos(an), sin(an)) * 2.6 + r * 2.0), br = pow(0.5 + 0.5 * sin(an * 3.0 + n * 3.0), 1.6), m = smoothstep(1.0, 0.45, r) * smoothstep(0.05, 0.16, r);
        col = mix(vC2.rgb * 0.9, vC1.rgb * 1.7, smoothstep(0.55, 0.12, r)) * (br * (0.35 + n * 1.3) + 0.12) * m + mix(vC1.rgb, vec3(1.6), 0.4) * smoothstep(0.05, 0.0, abs(r - 0.17 - (n - 0.5) * 0.05)) * 1.3; gl_FragColor = vec4(col * luz, 0.0);
      } else if (tipo > 10.5) { // lengua de energía: sube, se deshilacha y deja ver lo de detrás
        float y = vP.y * 0.5 + 0.5, n = fbm(vec2(vP.x * 1.5 + sem * 11.0, y * 2.0 - e * 2.4 + sem * 5.0)), g = vn(vec2(vP.x * 5.0 + sem * 3.0, y * 5.0 - e * 7.0)), d = (1.0 - y * 0.95) * smoothstep(0.0, 0.2, y) - abs(vP.x + (n - 0.5) * 1.1 * y) * 1.15 + (n - 0.5) * 0.7 + (g - 0.5) * 0.35 - e * 0.35;
        float b = smoothstep(0.0, 0.5, d) * smoothstep(1.0, 0.75, abs(vP.x)) * smoothstep(1.0, 0.8, y) * smoothstep(0.0, 0.12, e) * (1.0 - e); col = mix(vC2.rgb * 0.75, vC1.rgb * 1.6, smoothstep(0.3, 0.75, d)) * b; gl_FragColor = vec4(col * luz * vCerca, 0.0);
      } else if (tipo > 9.5) { // suelo quemado: tizne con vetas de brasa que se apagan
        float n = fbm(vP * 2.4 * max(1.0, vS * 0.7) + sem * 20.0), g = vn(vP * 9.0 + sem * 7.0), d = 1.0 - r + (n - 0.5) * 0.7; a = smoothstep(0.05, 0.6, d) * 0.82 * smoothstep(1.0, 0.7, e) * smoothstep(1.0, 0.85, r);
        float gr = smoothstep(0.045, 0.0, abs(n - 0.5)) * smoothstep(0.3, 0.8, d) * (0.4 + g); col = vec3(0.008) * a + mix(vC2.rgb, vC1.rgb, gr) * gr * 2.0 * pow(1.0 - e, 5.0) * luz; gl_FragColor = vec4(col, a);
      } else if (tipo > 8.5) { // haz: columna de energía que se afina al apagarse, con vetas que corren por dentro
        float an = 1.0 - e * e * 0.92, x = abs(vP.x) / max(0.02, an), v = vP.y * 0.5 + 0.5, n = vn(vec2(vP.x * 5.0 + sem * 9.0, v * vM.x * 3.0 - e * 26.0)), m = vn(vec2(vP.x * 13.0, v * vM.x * 9.0 - e * 60.0));
        float b = smoothstep(1.0, 0.25, x + (n - 0.5) * 0.45), h = smoothstep(0.40, 0.18, x + (m - 0.5) * 0.18), fin = smoothstep(0.0, min(0.03, 0.35 / vM.x), v) * smoothstep(1.0, 0.9, v);
        col = (vC2.rgb * b * b * (0.7 + 0.9 * m) + mix(vC1.rgb * 1.6, vec3(3.0), h) * h) * fin * (1.0 - e * e) * vCerca; gl_FragColor = vec4(col * luz, 0.0); }
      else if (tipo > 7.5) { float b = max(abs(vP.x), abs(vP.y)); a = step(b, 0.9); col = mix(vC1.rgb * 2.6, vC2.rgb * 1.6, e) * a * (1.0 - e * e); gl_FragColor = vec4(col * luz * vCerca, 0.0); }
      else { float z = sqrt(max(0.0, 1.0 - r * r)); vec2 q = vP / (0.55 + 0.45 * z); q *= mat2(cos(sem * 6.28), sin(sem * 6.28), -sin(sem * 6.28), cos(sem * 6.28)); float n = fbm(q * 2.3 + 3.0), g = fbm(q * 5.5 - n * 2.0), ven = pow(1.0 - abs(n - 0.5) * 2.0, 7.0);
        col = mix(vC2.rgb * 0.22, vC2.rgb * 0.95, smoothstep(0.25, 0.75, g + (z - 0.6) * 0.5)); col = mix(col, vC1.rgb * 1.1, smoothstep(0.62, 0.95, z + (g - 0.5) * 0.9) * 0.7); col += mix(vC1.rgb, vec3(1.0), 0.45) * ven * 1.7; col = mix(col, vec3(2.8), smoothstep(0.90, 1.0, z + (n - 0.5) * 0.12) * 0.9); col += vC1.rgb * pow(1.0 - z, 3.0) * 0.8; a = smoothstep(1.0, 0.86, r); gl_FragColor = vec4(col * luz * a, a * 0.92) * vCerca; }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    } else {
      float an = atan(vP.y, vP.x), n = fbm(vec2(cos(an), sin(an)) * 2.4 + vec2(sem * 9.0, r * 2.0 - sem * 30.0)) + 0.2 * vn(vec2(cos(an), sin(an)) * 7.0 + sem * 40.0), d = 0.60 + (n - 0.5) * 0.62 - r, w = 0.34;
      a = smoothstep(0.0, w, d); col = mix(vC2.rgb * 0.8, vC1.rgb * 1.3, a) * a * a;
    }
    gl_FragColor = vec4(col * luz, 0.0);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const CUPULA_VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vO; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vO = position; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CUPULA_FRAG = `uniform vec3 c; uniform float e; uniform float luz; varying vec3 vN; varying vec3 vV; varying vec3 vO; ${RUIDO}
void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))), n = vn(vec2(atan(vO.z, vO.x) * 6.0, vO.y * 9.0 - e * 5.0));
  float b = pow(f, 6.0) * 0.8 + pow(f, 1.8) * 0.14 * n; vec3 col = mix(c, vec3(1.0), smoothstep(0.86, 1.0, f) * 0.6) * b * (1.0 - e) * (1.0 - e) * luz; gl_FragColor = vec4(col, 0.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const RAYO_VERT = `attribute vec4 lado; attribute vec4 tinte; varying float vX; varying vec4 vC;
void main(){ vec3 l = normalize(cross(lado.xyz, cameraPosition - position) + vec3(1e-6)); vX = sign(lado.w); vC = tinte; float an = min(abs(lado.w), 0.004 + 0.022 * distance(cameraPosition, position)); gl_Position = projectionMatrix * viewMatrix * vec4(position + l * sign(lado.w) * an, 1.0); }`; // (pegado a la cámara adelgaza: un rayo en la mano no es un poste)
const RAYO_FRAG = `varying float vX; varying vec4 vC; void main(){ float d = 1.0 - abs(vX), n = smoothstep(0.62, 0.78, d), b = smoothstep(0.42, 0.62, d), h = d * d * 0.35; vec3 col = vC.rgb * (h + b * 1.7) + vec3(3.4) * n; gl_FragColor = vec4(col * vC.a, 0.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const CRISTAL_VERT = `varying vec3 vN; varying vec3 vV; varying float vY; varying vec3 vC; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(instanceMatrix) * normal); vV = normalize(cameraPosition - w.xyz); vY = position.y; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CRISTAL_FRAG = `varying vec3 vN; varying vec3 vV; varying float vY; varying vec3 vC; void main(){ vec3 n = normalize(vN), v = normalize(vV); float f = pow(1.0 - abs(dot(n, v)), 2.0), k = 0.5 + 0.5 * dot(n, normalize(vec3(0.4, 0.8, 0.3))), b = pow(max(0.0, dot(reflect(-v, n), normalize(vec3(0.3, 0.9, 0.2)))), 18.0);
  float a = 0.42 + 0.35 * f; vec3 col = mix(vC * 0.18, vC * 0.75 + 0.12, k) + vec3(1.0) * (f * 0.45 + b * 1.6) + vC * vY * 0.25; gl_FragColor = vec4(col * a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Mezcla con alfa premultiplicado (ver SPRITE_FRAG). */
const MEZCLA = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation } as const;
/** Orden de dibujo: tizne, humo, fuego, resplandores, núcleos y, encima, los destellos. */
const CAPA: Record<number, number> = { [T.Quemado]: 0, [T.Humo]: 1, [T.Fuego]: 2, [T.Halo]: 3, [T.Aura]: 3, [T.Raya]: 3, [T.Nucleo]: 4 };
const MAX_TRAMOS = 1400, CUPULAS = 8;
const azar = (a: number, b: number) => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Altura del suelo bajo un punto (cajas del nivel; 0 si no hay nada debajo). */
export function sueloBajo(p: THREE.Vector3): number { if (p.y < 0.4) return Math.min(0, p.y); const h = segmentBlocked(_a.set(p.x, p.y + 0.05, p.z), _b.set(p.x, -0.2, p.z)); return h && h.y > 0 && h.y < p.y + 0.02 ? h.y : 0; }
/** ¿Color de energía (verde azulado a violeta)? Esos estallidos llevan rayos; los de fuego, no. */
export function esEnergia(color: THREE.ColorRepresentation): boolean { const h = { h: 0, s: 0, l: 0 }; new THREE.Color(color).getHSL(h); return h.s > 0.35 && h.h > 0.42 && h.h < 0.93; }
/** Paleta de un color base: el claro (centro) y el saturado (borde). */
export function paleta(color: THREE.ColorRepresentation): [THREE.Color, THREE.Color] {
  const c = new THREE.Color(color), h = { h: 0, s: 0, l: 0 }; c.getHSL(h); if (h.h < 0.13 && h.s > 0.45) return [new THREE.Color().setHSL(Math.min(0.125, h.h + 0.032), 1, 0.56), new THREE.Color().setHSL(h.h + 0.012, 1, Math.min(0.46, h.l))]; // (fuego: el centro tira a amarillo y el borde no se va al rojo)
  return [new THREE.Color().setHSL((h.h + 0.025) % 1, Math.min(1, h.s * 1.1), 0.6), new THREE.Color().setHSL((h.h + 0.985) % 1, Math.min(1, h.s * 1.25), Math.min(0.47, h.l))];
}
/** Recorrido de un rayo: tramos largos y quiebros secos (no un zigzag regular), con los extremos exactos. */
export function trazoRayo(a: THREE.Vector3, b: THREE.Vector3, quiebro: number, rnd: () => number = Math.random): THREE.Vector3[] {
  let P = [a.clone(), b.clone()]; const L = a.distanceTo(b); if (L < 1e-3) return P; let amp = L * quiebro;
  const d = b.clone().sub(a).normalize(), u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = new THREE.Vector3().crossVectors(d, u).normalize(), y = new THREE.Vector3().crossVectors(x, d);
  for (let i = 0, n = L > 4 ? 5 : L > 1 ? 4 : 3; i < n; i++, amp *= 0.55) {
    const Q: THREE.Vector3[] = [P[0]];
    for (let k = 1; k < P.length; k++) { const g = rnd() * Math.PI * 2, r = amp * (0.4 + rnd() * 0.6); Q.push(P[k - 1].clone().lerp(P[k], 0.35 + rnd() * 0.3).addScaledVector(x, Math.cos(g) * r).addScaledVector(y, Math.sin(g) * r), P[k]); }
    P = Q;
  }
  return P;
}

export interface OpcionesBoom { /** Arcos eléctricos alrededor (plasma, eléctrico). */ rayos?: boolean; humo?: boolean; /** Altura del suelo; null = en el aire (sin anillo ni escombros). */ suelo?: number | null; fuerza?: number }

/** Lo que se oye de cada efecto (lo pone en marcha `main.ts` con fxsound.ts; en las pruebas nadie escucha). `tam` en metros. */
export type OyeFx = (que: "explosion" | "rayo" | "haz" | "onda" | "hielo" | "pulso" | "carga" | "zumbido" | "chorro" | "vortice" | "fuego", p: THREE.Vector3, tam: number, k: number, color: THREE.ColorRepresentation) => void;
export class AnimeFx {
  private readonly rama = new THREE.Vector3();
  private readonly ruidoRama = new THREE.Vector3();
  static oye: OyeFx | null = null;
  private sprites: Sprite[] = []; private cola: { t: number; f: () => void }[] = []; private rayos: Rayo[] = []; private cupulas: Cupula[] = []; private escombros: Escombro[] = []; private cristal: Cristal[] = [];
  private malla: THREE.Mesh; private at: THREE.InstancedBufferAttribute[]; private geo: THREE.InstancedBufferGeometry; private cap = 720;
  private rGeo = new THREE.BufferGeometry(); private rMalla: THREE.Mesh; private rPos: THREE.BufferAttribute; private rLado: THREE.BufferAttribute; private rTinte: THREE.BufferAttribute;
  private piedras: THREE.InstancedMesh; private hielo: THREE.InstancedMesh; private nPiedras = 0;
  /** Las mallas del motor. Se cuelgan de la escena en el primer `update`: una escena que nadie anima no lleva nada. */ private grupo = new THREE.Group();
  constructor(readonly scene: THREE.Scene) {
    const g = this.geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute("position", q.getAttribute("position"));
    this.at = ["iPos", "iDir", "iC1", "iC2", "iMisc"].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    g.instanceCount = 0;
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SPRITE_VERT, fragmentShader: SPRITE_FRAG, ...MEZCLA })); this.malla.name = "animefx"; this.malla.frustumCulled = false; this.malla.renderOrder = 14; this.malla.visible = false;
    const din = (n: number) => { const a = new THREE.BufferAttribute(new Float32Array(MAX_TRAMOS * 4 * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.rGeo.setAttribute("position", this.rPos = din(3)); this.rGeo.setAttribute("lado", this.rLado = din(4)); this.rGeo.setAttribute("tinte", this.rTinte = din(4));
    const ix = new Uint16Array(MAX_TRAMOS * 6); for (let i = 0; i < MAX_TRAMOS; i++) ix.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6); this.rGeo.setIndex(new THREE.BufferAttribute(ix, 1));
    this.rMalla = new THREE.Mesh(this.rGeo, new THREE.ShaderMaterial({ vertexShader: RAYO_VERT, fragmentShader: RAYO_FRAG, ...MEZCLA })); this.rMalla.name = "animefx-rayos"; this.rMalla.frustumCulled = false; this.rMalla.renderOrder = 15; this.rMalla.visible = false;
    const esfera = new THREE.SphereGeometry(1, 40, 24);
    for (let i = 0; i < CUPULAS; i++) {
      const mat = new THREE.ShaderMaterial({ vertexShader: CUPULA_VERT, fragmentShader: CUPULA_FRAG, uniforms: { c: { value: new THREE.Color() }, e: { value: 0 }, luz: { value: 1 } }, ...MEZCLA });
      const m = new THREE.Mesh(esfera, mat); m.visible = false; m.renderOrder = 13; m.name = "animefx-cupula"; this.grupo.add(m); this.cupulas.push({ m, mat, t: 1, vida: 0, r: 1 });
    }
    this.piedras = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0), new THREE.MeshLambertMaterial({ color: 0x3a3632, flatShading: true }), 128); this.piedras.name = "animefx-escombros"; this.piedras.count = 0; this.piedras.frustumCulled = false; this.piedras.visible = false;
    const punta = new THREE.CylinderGeometry(0.0, 0.5, 0.35, 6, 1, true).translate(0, 0.825, 0).toNonIndexed(), fuste = new THREE.CylinderGeometry(0.5, 0.36, 0.65, 6, 1, true).translate(0, 0.325, 0).toNonIndexed(), cg = new THREE.BufferGeometry();
    cg.setAttribute("position", new THREE.Float32BufferAttribute([...(punta.getAttribute("position").array as Float32Array), ...(fuste.getAttribute("position").array as Float32Array)], 3)); cg.computeVertexNormals(); punta.dispose(); fuste.dispose();
    this.hielo = new THREE.InstancedMesh(cg, new THREE.ShaderMaterial({ vertexShader: CRISTAL_VERT, fragmentShader: CRISTAL_FRAG, ...MEZCLA, side: THREE.FrontSide }), 128); this.hielo.name = "animefx-cristales"; this.hielo.setColorAt(0, new THREE.Color()); this.hielo.count = 0; this.hielo.frustumCulled = false; this.hielo.visible = false; this.hielo.renderOrder = 12; this.grupo.add(this.hielo);
    for (const m of [this.malla, this.rMalla, this.piedras, this.hielo, ...this.cupulas.map((c) => c.m)]) { m.userData.fx = true; m.raycast = () => undefined; }
    this.grupo.add(this.malla, this.rMalla, this.piedras);
  }
  /** Cuelga las mallas del motor de la escena para que la pantalla de carga compile sus sombreadores (si no, el primer efecto del combate da un tirón). */
  prepara() { if (this.grupo.parent !== this.scene) this.scene.add(this.grupo); }
  /** Altura del suelo para el difuminado (lo fija cada efecto). */ private piso = -1e4;
  private get nivel() { return ANIME_CAPS[settings.quality as keyof typeof ANIME_CAPS] ?? ANIME_CAPS.medium; }
  private get luz() { return settings.reduceFlash ? 0.55 : 1; }
  private sprite(s: Partial<Sprite> & { tipo: T; p: THREE.Vector3; c1: THREE.Color; c2: THREE.Color; vida: number; s0: number }) {
    if (this.sprites.length >= this.nivel.sprites) this.sprites.shift();
    this.sprites.push({ modo: M.Camara, v: new THREE.Vector3(), dir: new THREE.Vector3(0, 1, 0), t: 0, s1: s.s0, ancho: 1, rot: Math.random() * 6.28, giro: 0, semilla: Math.random(), freno: 0, grav: 0, luz: 1, suelo: this.piso, ...s });
  }
  /** Encola algo para dentro de `t` segundos de juego. */
  luego(t: number, f: () => void) { this.cola.push({ t, f }); }
  private cupula(p: THREE.Vector3, c: THREE.Color, r: number, vida: number) {
    const u = this.cupulas.reduce((a, b) => (b.vida - b.t < a.vida - a.t ? b : a)); u.t = 0; u.vida = vida; u.r = r; u.m.position.copy(p); u.mat.uniforms.c.value.copy(c); u.mat.uniforms.luz.value = this.luz; u.m.visible = true; u.m.scale.setScalar(0.01);
  }
  /** Estrella de impacto: el fogonazo seco de un golpe (también sirve para críticos y remates). */
  impacto(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, vida = 0.14) {
    const [c1, c2] = paleta(color), L = this.luz;
    this.sprite({ tipo: T.Halo, p: p.clone(), c1, c2, vida: vida * 1.6, s0: r * 1.5, s1: r * 1.9, luz: 0.7 * L, suelo: -1e4 });
    this.sprite({ tipo: T.Estrella, p: p.clone(), c1, c2, vida, s0: r * 0.7, s1: r * 1.25, luz: L });
  }
  /** Líneas de velocidad que salen disparadas de un punto. */
  lineas(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, n: number, haciaArriba = 0) {
    const [c1, c2] = paleta(color);
    for (let i = 0; i < n * this.nivel.k; i++) {
      const d = new THREE.Vector3().randomDirection(); if (haciaArriba) d.y = Math.abs(d.y) * haciaArriba + 0.1; d.normalize(); const v = r * azar(4.5, 9);
      this.sprite({ tipo: T.Raya, modo: M.Estirado, p: p.clone().addScaledVector(d, r * azar(0.15, 0.4)), v: d.clone().multiplyScalar(v), dir: d, c1, c2, vida: azar(0.16, 0.36), s0: r * azar(0.16, 0.42), s1: r * 0.08, ancho: azar(0.04, 0.085), freno: 4.5, luz: this.luz });
    }
  }
  /** Explosión completa. `r` = radio del daño: el fuego lo llena y la onda lo pasa un poco. */
  explosion(at: THREE.Vector3, color: THREE.ColorRepresentation, r: number, o: OpcionesBoom = {}) {
    AnimeFx.oye?.("explosion", at, r * (o.fuerza ?? 1), (o.rayos ?? esEnergia(color)) || esEnergia(color) ? 1 : 0, color);
    // (muchas a la vez —balas explosivas, racimos—: cada una lleva menos piezas y ninguna se corta a medias)
    const [c1, c2] = paleta(color), k = this.nivel.k * (1 - 0.75 * Math.min(1, this.sprites.length / this.nivel.sprites)), p = at.clone(), suelo = o.suelo === undefined ? sueloBajo(at) : o.suelo, cerca = suelo != null && at.y - suelo < Math.max(1.6, r * 0.8); this.piso = suelo ?? -1e4;
    this.impacto(p, color, r * 1.05, 0.15);
    this.cupula(p, c2, r * 1.2, 0.34);
    if (cerca) this.sprite({ tipo: T.Anillo, modo: M.Suelo, p: new THREE.Vector3(p.x, suelo! + 0.05, p.z), c1, c2, vida: 0.5, s0: r * 0.25, s1: r * 1.75, luz: this.luz });
    if (cerca) this.quemado(new THREE.Vector3(p.x, suelo!, p.z), color, r * 0.75);
    this.lineas(p, color, r, 16, cerca ? 1 : 0);
    for (let i = 0; i < 13 * k; i++) { // bola de fuego: capa interior caliente y capa exterior que se abre
      const d = new THREE.Vector3().randomDirection(); if (cerca) d.y = Math.abs(d.y); const f = i < 4 ? 0.25 : 1;
      this.sprite({ tipo: T.Fuego, p: p.clone().addScaledVector(d, r * 0.12 * f), v: d.multiplyScalar(r * azar(2.2, 3.8) * f), c1, c2, t: -azar(0, 0.05), vida: azar(0.42, 0.72), s0: r * azar(0.24, 0.32), s1: r * azar(0.42, 0.62), giro: azar(-1.4, 1.4), freno: 5.5, grav: -r * 0.9, luz: 0.55 + 0.45 * this.luz });
    }
    for (let i = 0; i < 22 * k; i++) { // brasas en píxeles: la materia del simulador que se deshace
      const d = new THREE.Vector3().randomDirection(); if (cerca) d.y = Math.abs(d.y);
      this.sprite({ tipo: T.Pixel, p: p.clone().addScaledVector(d, r * 0.25), v: d.multiplyScalar(r * azar(1.4, 3.6)), c1, c2, vida: azar(0.5, 1.15), s0: azar(0.025, 0.055) * Math.sqrt(r / 2.2), s1: 0.008, rot: 0, freno: 2.6, grav: 1.6, luz: this.luz });
    }
    if (o.humo !== false) {
      const h = { h: 0, s: 0, l: 0 }; c2.getHSL(h); const claro = new THREE.Color().setHSL(h.h, Math.min(0.14, h.s * 0.16), 0.15), osc = new THREE.Color().setHSL(h.h, Math.min(0.2, h.s * 0.22), 0.018);
      for (let i = 0; i < 9 * k; i++) {
        const d = new THREE.Vector3().randomDirection(); if (cerca) d.y = Math.abs(d.y) * 0.8;
        this.sprite({ tipo: T.Humo, p: p.clone().addScaledVector(d, r * 0.3), v: d.multiplyScalar(r * azar(1.2, 2.2)).setY(r * azar(0.3, 0.9)), c1: claro, c2: osc, t: -azar(0.12, 0.24), vida: azar(0.85, 1.35), s0: r * azar(0.26, 0.36), s1: r * azar(0.5, 0.72), giro: azar(-0.6, 0.6), freno: 3.4, luz: 0.85 });
      }
    }
    if (cerca) this.escombro(new THREE.Vector3(p.x, suelo! + 0.1, p.z), r, Math.round(9 * k), suelo!);
    if (o.rayos ?? esEnergia(color)) for (let j = 0; j < 3; j++) this.luego(j * 0.07, () => { for (let i = 0; i < 3; i++) { const d = new THREE.Vector3().randomDirection(); if (cerca) d.y = Math.abs(d.y); this.rayo(p.clone().addScaledVector(d, r * 0.2), p.clone().addScaledVector(d, r * azar(0.8, 1.35)), color, { ancho: 0.035 * Math.sqrt(r), vida: 0.13, ramas: 1, quiebro: 0.26, golpe: false }); } });
  }
  /** Tizne en el suelo con vetas de brasa (se apaga solo). */
  quemado(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, vida = 4.5) {
    const [c1, c2] = paleta(color); this.sprite({ tipo: T.Quemado, modo: M.Suelo, p: new THREE.Vector3(p.x, p.y + 0.025, p.z), c1, c2, vida, s0: r, luz: this.luz });
  }
  /** Anillo de choque tumbado que se abre hasta `r`. */
  anillo(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, vida = 0.5, luz = 1) {
    const [c1, c2] = paleta(color); this.sprite({ tipo: T.Anillo, modo: M.Suelo, p: p.clone(), c1, c2, vida, s0: r * 0.12, s1: r, luz: luz * this.luz });
  }
  /** Columna o haz de energía entre dos puntos (rayo orbital, cañón de riel, pilares de las súper). */
  haz(a: THREE.Vector3, b: THREE.Vector3, color: THREE.ColorRepresentation, r: number, vida: number, luz = 1) {
    AnimeFx.oye?.("haz", a.distanceTo(b) > 8 ? b : a, r, Math.min(1, vida * 2) * luz, color);
    const [c1, c2] = paleta(color), l = Math.max(0.1, a.distanceTo(b)) / 2, d = b.clone().sub(a).normalize();
    this.sprite({ tipo: T.Haz, modo: M.Estirado, p: a.clone().lerp(b, 0.5), dir: d, c1, c2, vida, s0: l, ancho: r / l, rot: Math.max(1, l / r), luz: luz * this.luz });
  }
  /**
   * Onda que nace del jugador y corre por el suelo hasta `r`: se ve alejarse (en primera persona, una bola de fuego encima solo
   * taparía la pantalla). `tipo`: polvo y piedra, muro de llamas, o energía con rayos.
   */
  onda(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, tipo: "polvo" | "fuego" | "energia" = "polvo") {
    AnimeFx.oye?.("onda", p, r, tipo === "energia" ? 1 : tipo === "fuego" ? 0.5 : 0, color);
    this.piso = p.y; const [c1, c2] = paleta(color), k = this.nivel.k, L = this.luz, y = p.y, v0 = r * 4.2, freno = 3.4;
    this.anillo(p.clone().setY(y + 0.06), color, r * 1.12, 0.6); this.luego(0.09, () => this.anillo(p.clone().setY(y + 0.07), c1, r * 0.8, 0.4, 0.5)); this.cupula(p.clone().setY(y + 0.4), c2, r, 0.42);
    const claro = new THREE.Color().setHSL(0.08, 0.12, 0.3), osc = new THREE.Color().setHSL(0.08, 0.14, 0.05), n = Math.round((tipo === "energia" ? 16 : 44) * k);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + azar(-0.1, 0.1), d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), f = azar(0.62, 1);
      const o = { p: p.clone().addScaledVector(d, 1).setY(y + azar(0.15, 0.4)), v: d.clone().multiplyScalar(v0 * f * 0.82), freno, c1, c2 };
      if (tipo === "fuego") this.sprite({ ...o, tipo: T.Fuego, t: -azar(0, 0.06), vida: azar(0.65, 1.05), s0: r * 0.06, s1: r * azar(0.13, 0.2), giro: azar(-1.4, 1.4), grav: -r * 0.22, luz: 0.55 + 0.45 * L });
      else if (tipo === "polvo") this.sprite({ ...o, tipo: T.Humo, c1: claro, c2: osc, t: -azar(0, 0.08), vida: azar(0.9, 1.5), s0: r * 0.06, s1: r * azar(0.13, 0.22), giro: azar(-0.8, 0.8), grav: -0.7, luz: 1 });
      if (i % 2 === 0) this.sprite({ tipo: T.Raya, modo: M.Estirado, p: p.clone().addScaledVector(d, 1.4).setY(y + azar(0.2, 1.3)), v: d.clone().multiplyScalar(v0 * f), dir: d.clone(), c1, c2, vida: azar(0.25, 0.5), s0: r * azar(0.08, 0.16), s1: r * 0.03, ancho: azar(0.04, 0.08), freno, luz: L });
      if (i % 3 === 0) this.sprite({ tipo: T.Pixel, p: o.p.clone(), v: d.clone().multiplyScalar(v0 * f * 0.7).setY(azar(1, 4)), c1, c2, vida: azar(0.6, 1.1), s0: azar(0.03, 0.06), s1: 0.01, rot: 0, freno: 2.4, grav: 3, luz: L });
    }
    if (tipo !== "energia") for (let i = 0; i < 10 * k; i++) { const a = Math.random() * 6.283, d = r * azar(0.15, 0.6); this.luego(d / v0, () => this.escombro(new THREE.Vector3(p.x + Math.cos(a) * d, y + 0.1, p.z + Math.sin(a) * d), 1.6, 2, y)); }
    if (tipo === "fuego") for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + azar(-0.3, 0.3), d = r * azar(0.35, 0.85); this.luego(d / v0, () => this.quemado(new THREE.Vector3(p.x + Math.cos(a) * d, y, p.z + Math.sin(a) * d), color, azar(0.7, 1.4), 3.5)); }
    if (tipo !== "polvo") for (let j = 0; j < 3; j++) this.luego(0.05 + j * 0.08, () => { const s = r * (0.35 + j * 0.25); for (let i = 0; i < 4; i++) { const a = Math.random() * 6.283, b = a + azar(0.4, 0.9); this.rayo(new THREE.Vector3(p.x + Math.cos(a) * s, y + azar(0.1, 0.5), p.z + Math.sin(a) * s), new THREE.Vector3(p.x + Math.cos(b) * s, y + azar(0.1, 0.9), p.z + Math.sin(b) * s), color, { ancho: 0.03, vida: 0.14, ramas: 1, quiebro: 0.22, golpe: false }); } });
  }
  /** Aura de carga a los pies de alguien (cada fotograma; `k` = 0–1): polvo y piedrecitas que suben, líneas verticales, llamas de energía y rayos. */
  carga(p: THREE.Vector3, color: THREE.ColorRepresentation, k: number, dt: number, radio = 1.1) {
    AnimeFx.oye?.("carga", p, radio, k, color);
    this.piso = p.y; const [c1, c2] = paleta(color), q = this.nivel.k, L = this.luz, y = p.y, en = (r: number, h: number) => { const a = Math.random() * 6.283; return new THREE.Vector3(p.x + Math.cos(a) * r, y + h, p.z + Math.sin(a) * r); };
    for (let n = dt * (12 + 34 * k) * q * (0.6 + 0.4 * Math.min(2, radio)); n > 0; n--) if (Math.random() < n) { const s = azar(0.35, 0.75) * (0.55 + 0.85 * k); this.sprite({ tipo: T.Llama, modo: M.Estirado, p: en(radio * azar(0.75, 1.3), s * 0.7), v: new THREE.Vector3(0, azar(0.8, 2.2) * (0.5 + k), 0), dir: new THREE.Vector3(azar(-0.12, 0.12), 1, azar(-0.12, 0.12)), c1, c2, vida: azar(0.32, 0.6), s0: s * 0.8, s1: s * 1.35, rot: 0, ancho: azar(0.5, 0.8), luz: (0.5 + 0.5 * k) * L }); } // (lenguas de energía: el cuerpo del aura)
    if (Math.random() < dt * (24 + 60 * k) * q) this.sprite({ tipo: T.Raya, modo: M.Estirado, p: en(radio * azar(0.8, 1.7), azar(0, 0.6)), v: new THREE.Vector3(0, azar(3, 6.5) * (0.5 + k), 0), dir: new THREE.Vector3(0, 1, 0), c1, c2, vida: azar(0.25, 0.45), s0: azar(0.25, 0.7), s1: 0.18, ancho: azar(0.03, 0.06), luz: L });
    if (Math.random() < dt * (14 + 30 * k) * q) this.sprite({ tipo: T.Pixel, p: en(radio * azar(0.7, 2), 0.05), v: new THREE.Vector3(0, azar(0.8, 2.4), 0), c1, c2, vida: azar(0.6, 1), s0: azar(0.018, 0.04), s1: 0.008, rot: 0, grav: -1, luz: L });
    if (Math.random() < dt * (3 + 9 * k)) { const a = Math.random() * 6.283, b = a + azar(0.5, 1.2), r = radio * azar(0.9, 1.5); this.rayo(new THREE.Vector3(p.x + Math.cos(a) * r, y + 0.05, p.z + Math.sin(a) * r), new THREE.Vector3(p.x + Math.cos(b) * r * 0.8, y + azar(0.3, 1.5), p.z + Math.sin(b) * r * 0.8), color, { ancho: 0.018 + 0.014 * k, vida: 0.12, ramas: 1, quiebro: 0.24, golpe: false }); }
    if (Math.random() < dt * (2.5 + 2 * k)) this.sprite({ tipo: T.Anillo, modo: M.Suelo, p: new THREE.Vector3(p.x, y + 0.05, p.z), c1, c2, vida: 0.5, s0: radio * 0.6, s1: radio * (2 + 1.6 * k), luz: 0.35 * L });
    if (k > 0.35 && Math.random() < dt * 9 * q) this.escombros.push({ p: en(radio * azar(0.9, 2.2), 0.1), v: new THREE.Vector3(0, azar(3, 4.6), 0), e: new THREE.Euler(azar(0, 6), azar(0, 6), 0), w: new THREE.Vector3(azar(-5, 5), azar(-5, 5), 0), t: 0, vida: azar(0.6, 0.95), s: azar(0.03, 0.08), suelo: y });
  }
  /** Haz continuo (se llama cada fotograma mientras dura): energía que corre entre dos puntos. */
  hazVivo(a: THREE.Vector3, b: THREE.Vector3, color: THREE.ColorRepresentation, r: number, luz = 1) {
    AnimeFx.oye?.("chorro", a, r, luz, color);
    const [c1, c2] = paleta(color), l = Math.max(0.1, a.distanceTo(b)) / 2, t = performance.now() / 1000;
    this.sprite({ tipo: T.Haz, modo: M.Estirado, p: a.clone().lerp(b, 0.5), dir: b.clone().sub(a).normalize(), c1, c2, uno: true, vida: (t * 0.35) % 0.25, s0: l, ancho: r * (0.92 + 0.08 * Math.sin(t * 47)) / l, rot: Math.min(24, Math.max(1, l / r)), semilla: 0.4, luz: luz * this.luz });
  }
  /** Estela de un proyectil explosivo: brasa y humo que se quedan atrás. */
  estela(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, dt: number) {
    const [c1, c2] = paleta(color); this.sprite({ tipo: T.Halo, p: p.clone(), c1, c2, uno: true, vida: 0, s0: r * 4, luz: 0.8 * this.luz, suelo: -1e4 });
    if (Math.random() < dt * 60) this.sprite({ tipo: T.Fuego, p: p.clone(), c1, c2, vida: azar(0.16, 0.3), s0: r * 1.6, s1: r * 0.8, giro: azar(-3, 3), luz: 0.6 + 0.4 * this.luz });
    if (Math.random() < dt * 28) this.humo(p, r * 2, 1, color, 0.8, 0.2);
  }
  /** Pulso: cúpula y anillo que se abren desde un punto (escudos, curas, sobrecargas). */
  pulso(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, vida = 0.4) {
    AnimeFx.oye?.("pulso", p, r, 1, color);
    const [, c2] = paleta(color), y = sueloBajo(p); this.cupula(p.clone(), c2, r, vida); if (p.y - y < 1.8) this.anillo(new THREE.Vector3(p.x, y + 0.05, p.z), color, r * 1.15, vida * 1.2, 0.8); this.lineas(p, color, Math.min(2.5, r * 0.6), 9);
  }
  /** Remate de golpe eléctrico: arcos cortos que recorren a la víctima. */
  descarga(p: THREE.Vector3, color: THREE.ColorRepresentation, r = 0.6, n = 3) {
    for (let i = 0; i < n; i++) { const u = new THREE.Vector3().randomDirection(), w = new THREE.Vector3().randomDirection(); this.rayo(p.clone().addScaledVector(u, r * azar(0.4, 1)), p.clone().addScaledVector(w, r * azar(0.4, 1)), color, { ancho: 0.02, vida: azar(0.1, 0.2), ramas: 1, quiebro: 0.26, golpe: false }); }
  }
  /** Energía que converge en un punto: líneas que llegan de fuera (`k` = 0–1). Cada fotograma. */
  converge(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, k: number, dt: number, arcos = true) {
    const [c1, c2] = paleta(color), n = dt * (18 + 50 * k) * this.nivel.k;
    for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { const d = new THREE.Vector3().randomDirection(), v = azar(0.22, 0.4); this.sprite({ tipo: Math.random() < 0.7 ? T.Raya : T.Pixel, modo: M.Estirado, p: p.clone().addScaledVector(d, r), v: d.clone().multiplyScalar(-r / v * 0.95), dir: d.clone().negate(), c1, c2, vida: v, s0: r * azar(0.08, 0.18), s1: r * 0.03, ancho: azar(0.04, 0.09), luz: this.luz }); }
    if (arcos && Math.random() < dt * (3 + 9 * k)) this.rayo(p.clone().addScaledVector(new THREE.Vector3().randomDirection(), r * azar(0.5, 0.9)), p, color, { ancho: 0.012 * Math.sqrt(r) * (1 + k), vida: 0.12, ramas: 1, quiebro: 0.18, golpe: false });
  }
  /** Bola de energía quieta o cargándose (cada fotograma): núcleo, corona y arcos. */
  esfera(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, dt: number, arcos = 1) {
    AnimeFx.oye?.("zumbido", p, r, 1, color);
    const [c1, c2] = paleta(color), L = 0.6 + 0.4 * this.luz, f = performance.now() / 1000; this.piso = sueloBajo(p);
    this.sprite({ tipo: T.Halo, p: p.clone(), c1, c2, uno: true, vida: 0, s0: r * 3.6, luz: 0.45 * L }); this.sprite({ tipo: T.Aura, p: p.clone(), c1, c2, uno: true, vida: 0, s0: r * (2.9 + 0.12 * Math.sin(f * 31)), rot: 0, semilla: (Math.floor(f * 18) % 16) / 16, luz: 0.55 * L });
    this.sprite({ tipo: T.Nucleo, p: p.clone(), c1, c2, uno: true, vida: 0, s0: r * 1.6, rot: 0, semilla: (f * 0.35) % 1, luz: 0.7 + 0.3 * this.luz });
    if (Math.random() < dt * 14 * arcos) { const u = new THREE.Vector3().randomDirection(), w = u.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(1.1)).normalize(); this.rayo(p.clone().addScaledVector(u, r * 1.35), p.clone().addScaledVector(w, r * azar(1.4, 2.1)), color, { ancho: r * 0.05 + 0.004, vida: 0.1, ramas: 1, quiebro: 0.28, golpe: false }); }
  }
  /** Llamas vivas dentro de un radio (charcos de fuego, rastros). Cada fotograma. */
  llamas(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, dt: number, k = 1) {
    AnimeFx.oye?.("fuego", p, r, k, color);
    const [c1, c2] = paleta(color); this.piso = p.y - 0.12; let n = dt * (20 + r * r * 18) * this.nivel.k * k; const en = () => { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * r; return new THREE.Vector3(p.x + Math.cos(a) * q, p.y, p.z + Math.sin(a) * q); };
    for (let m = n * 0.8; m > 0; m--) if (Math.random() < m) { const s = azar(0.45, 0.85) * Math.min(1.3, 0.6 + r * 0.22); this.sprite({ tipo: T.Llama, modo: M.Estirado, p: en().add(new THREE.Vector3(0, s * 0.75, 0)), v: new THREE.Vector3(0, azar(0.4, 1.1), 0), dir: new THREE.Vector3(azar(-0.15, 0.15), 1, azar(-0.15, 0.15)), c1, c2, vida: azar(0.4, 0.7), s0: s, s1: s * 1.2, rot: 0, ancho: azar(0.55, 0.85), luz: 0.9 * this.luz }); } // (resplandor entre las llamas)
    for (; n > 0; n--) if (Math.random() < n) { const s = azar(0.4, 0.75) * Math.min(1.3, 0.6 + r * 0.22); this.sprite({ tipo: T.Fuego, modo: M.Estirado, dir: new THREE.Vector3(azar(-0.15, 0.15), 1, azar(-0.15, 0.15)), ancho: azar(0.42, 0.62), p: en().add(new THREE.Vector3(0, s * 0.55, 0)), v: new THREE.Vector3(azar(-0.2, 0.2), azar(0.5, 1.3), azar(-0.2, 0.2)), c1, c2, t: 0.3, vida: azar(0.8, 1.15), s0: s, s1: s * 0.6, giro: azar(-1.6, 1.6), luz: 0.55 + 0.45 * this.luz }); if (Math.random() < 0.55) this.sprite({ tipo: T.Pixel, p: en(), v: new THREE.Vector3(azar(-0.4, 0.4), azar(1.2, 2.8), azar(-0.4, 0.4)), c1, c2, vida: azar(0.6, 1.2), s0: azar(0.014, 0.03), s1: 0.006, rot: 0, luz: this.luz }); if (Math.random() < 0.12) this.humo(en().setY(p.y + 1.1), 0.5, 1, color, 1.2, 0.08); }
  }
  /** Bocanadas de humo con volumen. */
  humo(p: THREE.Vector3, r: number, n = 1, color: THREE.ColorRepresentation = 0x808890, vida = 1.3, claridad = 0.15) {
    const h = { h: 0, s: 0, l: 0 }; new THREE.Color(color).getHSL(h);
    for (let i = 0; i < n; i++) { const d = new THREE.Vector3().randomDirection(); this.sprite({ tipo: T.Humo, p: p.clone().addScaledVector(d, r * 0.35), v: d.multiplyScalar(r * 0.7).setY(azar(0.15, 0.6)), c1: new THREE.Color().setHSL(h.h, h.s * 0.18, claridad), c2: new THREE.Color().setHSL(h.h, h.s * 0.24, claridad * 0.14), vida: vida * azar(0.8, 1.25), s0: r * 0.5, s1: r * azar(0.9, 1.3), giro: azar(-0.5, 0.5), freno: 1.6, luz: 0.85 }); }
  }
  /** Remolino que se traga lo que hay alrededor: líneas y píxeles en espiral hacia el centro. Cada fotograma. */
  vortice(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, dt: number) {
    AnimeFx.oye?.("vortice", p, r, 1, color);
    const [c1, c2] = paleta(color);
    this.piso = -1e4; const f = performance.now() / 1000; this.sprite({ tipo: T.Disco, modo: M.Suelo, p: p.clone(), c1, c2, uno: true, vida: 0, s0: r, rot: 0, semilla: (f * 0.55) % 1, luz: 0.5 + 0.5 * this.luz }); this.sprite({ tipo: T.Disco, modo: M.Camara, p: p.clone(), c1, c2, uno: true, vida: 0, s0: r * 0.8, rot: 0, semilla: (f * 0.8) % 1, luz: 0.35 + 0.5 * this.luz });
    for (let n = dt * 120 * this.nivel.k; n > 0; n--) if (Math.random() < n) {
      const a = Math.random() * 6.283, q = r * azar(0.35, 1), d = new THREE.Vector3(Math.cos(a), azar(-0.12, 0.2), Math.sin(a)), t = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), v = t.multiplyScalar(q * 1.5).addScaledVector(d, -q * 2.1), vida = azar(0.3, 0.45);
      this.sprite({ tipo: Math.random() < 0.65 ? T.Raya : T.Pixel, modo: M.Estirado, p: p.clone().addScaledVector(d, q), v, dir: v.clone().normalize(), c1, c2, vida, s0: Math.min(1.3, q * 0.2), s1: 0.1, ancho: 0.05, luz: this.luz });
    }
    if (Math.random() < dt * 5) this.anillo(p.clone(), color, r * 0.7, 0.45, 0.35);
    if (Math.random() < dt * 12) { const a = Math.random() * 6.283; this.rayo(p.clone().add(new THREE.Vector3(Math.cos(a) * r * 0.45, azar(-0.6, 0.8), Math.sin(a) * r * 0.45)), p, color, { ancho: 0.03, vida: 0.14, ramas: 1, quiebro: 0.24, golpe: false }); }
  }
  /** Cristales que brotan del suelo alrededor de un punto y se deshacen al acabar. */
  cristales(p: THREE.Vector3, color: THREE.ColorRepresentation, r: number, n: number, vida: number, alto = 0.8) {
    AnimeFx.oye?.("hielo", p, r, 1, color);
    const c = new THREE.Color(color);
    for (let i = 0; i < n * this.nivel.k; i++) {
      if (this.cristal.length >= 128) this.cristal.shift(); const a = (i / n) * 6.283 + azar(-0.3, 0.3), q = r * azar(0.45, 1), d = new THREE.Vector3(Math.cos(a) * azar(0.15, 0.55), 1, Math.sin(a) * azar(0.15, 0.55)).normalize();
      this.cristal.push({ p: new THREE.Vector3(p.x + Math.cos(a) * q, p.y - 0.04, p.z + Math.sin(a) * q), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), h: alto * azar(0.45, 1.1), w: alto * azar(0.1, 0.2), t: -azar(0, 0.12), vida: vida * azar(0.92, 1.05), c });
    }
  }
  /** Trozos de suelo que saltan (con gravedad y un bote). */
  escombro(p: THREE.Vector3, r: number, n: number, suelo: number) {
    for (let i = 0; i < n; i++) {
      if (this.escombros.length >= this.nivel.escombros) this.escombros.shift(); const a = Math.random() * 6.283, f = azar(0.5, 1.6) * r;
      this.escombros.push({ p: p.clone(), v: new THREE.Vector3(Math.cos(a) * f, azar(2.2, 5) * Math.sqrt(r / 2.2), Math.sin(a) * f), e: new THREE.Euler(azar(0, 6), azar(0, 6), 0), w: new THREE.Vector3(azar(-9, 9), azar(-9, 9), 0), t: 0, vida: azar(0.7, 1.2), s: azar(0.05, 0.15) * Math.sqrt(r / 2.2), suelo });
    }
  }
  /** Rayo de `a` a `b`: núcleo blanco, borde de color, ramas que se abren y se redibuja varias veces mientras dura. */
  rayo(a: THREE.Vector3, b: THREE.Vector3, color: THREE.ColorRepresentation, o: { ancho?: number; vida?: number; ramas?: number; quiebro?: number; golpe?: boolean } = {}) {
    if ((o.ancho ?? 0.06) >= 0.04) AnimeFx.oye?.("rayo", b, o.ancho ?? 0.06, a.y - b.y > 7 ? 1 : 0, color);
    if (this.rayos.length > 28) this.rayos.shift(); const ancho = o.ancho ?? 0.06;
    this.rayos.push({ a: a.clone(), b: b.clone(), c: paleta(color)[1], t: 0, vida: o.vida ?? 0.2, ancho, ramas: o.ramas ?? 3, quiebro: o.quiebro ?? 0.13, paso: -1, puntos: [] });
    if (o.golpe !== false) { this.impacto(b, color, ancho * 9, 0.12); this.lineas(b, color, ancho * 9, 6); }
  }
  /** Un fotograma de una onda fina en vuelo: punta brillante y cola que se afina (`largo` metros, `r` de grosor). Sin sonido: van muchas a la vez. */
  dardo(p: THREE.Vector3, d: THREE.Vector3, color: THREE.ColorRepresentation, largo: number, r: number) {
    const [c1, c2] = paleta(color), L = 0.6 + 0.4 * this.luz, q = p.clone().addScaledVector(d, -largo / 2);
    this.sprite({ tipo: T.Raya, modo: M.Estirado, p: q, dir: d.clone(), c1, c2, uno: true, vida: 0, s0: largo / 2, ancho: (r * 2) / largo, luz: L }); this.sprite({ tipo: T.Raya, modo: M.Estirado, p: q.clone(), dir: d.clone(), c1, c2, uno: true, vida: 0, s0: largo * 0.62, ancho: (r * 5) / largo, luz: 0.35 * L });
    this.sprite({ tipo: T.Halo, p: p.clone(), c1, c2, uno: true, vida: 0, s0: r * 5, luz: 0.5 * L, suelo: -1e4 });
  }
  /** Un fotograma de la bola de energía de un proyectil: aura de llamas, núcleo y estela. Se llama cada fotograma mientras vuela. */
  bola(p: THREE.Vector3, v: THREE.Vector3, color: THREE.ColorRepresentation, r: number, dt: number) {
    AnimeFx.oye?.("zumbido", p, r, 1, color);
    const [c1, c2] = paleta(color), L = 0.6 + 0.4 * this.luz, d = v.clone().normalize(), f = performance.now() / 1000; this.piso = sueloBajo(p);
    this.sprite({ tipo: T.Halo, p: p.clone(), c1, c2, uno: true, vida: 0, s0: r * 5, luz: 0.42 * L });
    this.sprite({ tipo: T.Raya, modo: M.Estirado, p: p.clone().addScaledVector(d, -r * 2.2), dir: d.clone().negate(), c1, c2, uno: true, vida: 0, s0: r * 3.8, ancho: 0.42 * (0.9 + 0.1 * Math.sin(f * 60)), luz: 0.4 * L });
    this.sprite({ tipo: T.Aura, p: p.clone().addScaledVector(d, -r * 0.12), c1, c2, uno: true, vida: 0, s0: r * 3.6, rot: 0, semilla: (Math.floor(f * 20) % 16) / 16, luz: 0.6 * L });
    this.sprite({ tipo: T.Nucleo, p: p.clone(), c1, c2, uno: true, vida: 0, s0: r * 2, rot: 0, semilla: (f * 0.9) % 1, luz: 0.75 + 0.25 * this.luz });
    if (Math.random() < dt * 55) this.sprite({ tipo: T.Fuego, p: p.clone().addScaledVector(new THREE.Vector3().randomDirection(), r * 0.35).addScaledVector(d, -r * 1.1), v: d.clone().multiplyScalar(-0.6), c1, c2, vida: azar(0.18, 0.34), s0: r * azar(0.8, 1.1), s1: r * 0.35, giro: azar(-3, 3), luz: 0.9 * L });
    if (Math.random() < dt * 30) this.sprite({ tipo: T.Raya, modo: M.Estirado, p: p.clone().addScaledVector(new THREE.Vector3().randomDirection(), r * 1.3), dir: d.clone(), v: d.clone().multiplyScalar(-3), c1, c2, vida: 0.18, s0: r * azar(1, 2), s1: r * 0.4, ancho: 0.05, luz: L });
    if (Math.random() < dt * 16) { const u = new THREE.Vector3().randomDirection(); this.rayo(p.clone().addScaledVector(u, r * 0.7), p.clone().addScaledVector(u, r * azar(1.8, 2.8)), color, { ancho: r * 0.09, vida: 0.08, ramas: 1, quiebro: 0.3, golpe: false }); }
  }

  get activo() { return this.cristal.length + this.sprites.length + this.rayos.length + this.escombros.length + this.cola.length > 0 || this.cupulas.some((c) => c.m.visible); }
  stats() { return { sprites: this.sprites.length, rayos: this.rayos.length, escombros: this.escombros.length, cristales: this.cristal.length }; }
  update(dt: number) {
    if (!this.grupo.parent) { this.grupo.name = "animefx"; this.scene.add(this.grupo); }
    for (let i = this.cola.length - 1; i >= 0; i--) if ((this.cola[i].t -= dt) <= 0) { const f = this.cola[i].f; this.cola.splice(i, 1); f(); }
    // (los de un solo fotograma se retiran al siguiente)
    // Sprites: el humo primero (tapa) y lo que suma luz, encima
    const S = this.sprites; let n = 0; for (let i = 0; i < S.length; i++) { const s = S[i]; s.t += dt; if (s.uno ? s.t < 1e6 : s.t < s.vida) S[n++] = s; } S.length = n;
    const P = this.at[0].array as Float32Array, D = this.at[1].array as Float32Array, A = this.at[2].array as Float32Array, B = this.at[3].array as Float32Array,
      X = this.at[4].array as Float32Array;
    let j = 0;
    for (let capa = 0; capa < 6; capa++) for (const s of S) {
      if (s.t < 0 || (CAPA[s.tipo] ?? 5) !== capa) continue;
      const e = s.uno ? s.vida : s.t / s.vida; if (s.uno) s.t = 1e9; const x = 1 - (1 - e) * (1 - e) * (1 - e), z = s.s0 + (s.s1 - s.s0) * x;
      s.v.multiplyScalar(Math.exp(-s.freno * dt)); s.v.y -= s.grav * dt; s.p.addScaledVector(s.v, dt); s.rot += s.giro * dt;
      const o = j++ * 4;
      P[o] = s.p.x; P[o + 1] = s.p.y; P[o + 2] = s.p.z; P[o + 3] = z; D[o] = s.modo === M.Camara ? s.suelo : s.dir.x; D[o + 1] = s.dir.y; D[o + 2] = s.dir.z; D[o + 3] = s.modo;
      A[o] = s.c1.r; A[o + 1] = s.c1.g; A[o + 2] = s.c1.b; A[o + 3] = s.tipo; B[o] = s.c2.r; B[o + 1] = s.c2.g; B[o + 2] = s.c2.b; B[o + 3] = e; X[o] = s.rot; X[o + 1] = s.semilla; X[o + 2] = s.ancho; X[o + 3] = s.luz;
    }
    this.malla.visible = j > 0; this.geo.instanceCount = j; if (j) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, j * 4); a.needsUpdate = true; }
    for (const c of this.cupulas) if (c.m.visible) { c.t += dt; const e = c.t / c.vida; if (e >= 1) { c.m.visible = false; continue; } c.m.scale.setScalar(c.r * (1 - Math.pow(1 - e, 3))); c.mat.uniforms.e.value = e; }
    this.dibujaRayos(dt); this.muevePiedras(dt); this.mueveCristales(dt);
  }
  private dibujaRayos(dt: number) {
    let q = 0; const P = this.rPos.array as Float32Array, L = this.rLado.array as Float32Array, C = this.rTinte.array as Float32Array;
    for (let i = this.rayos.length - 1; i >= 0; i--) {
      const r = this.rayos[i]; r.t += dt; if (r.t >= r.vida) { this.rayos.splice(i, 1); continue; }
      const paso = Math.floor(r.t / 0.045); // (se redibuja unas 22 veces por segundo: el temblor de los rayos dibujados)
      if (paso !== r.paso) {
        r.paso = paso; const T0 = trazoRayo(r.a, r.b, r.quiebro); r.puntos = [T0]; const l = r.a.distanceTo(r.b);
        for (let k = 0; k < r.ramas; k++) { const w = T0[Math.floor(azar(0.15, 0.8) * T0.length)], d = this.rama.copy(r.b).sub(r.a).normalize().addScaledVector(this.ruidoRama.randomDirection(), 0.85).normalize(); r.puntos.push(trazoRayo(w, w.clone().addScaledVector(d, l * azar(0.12, 0.3)), 0.2)); }
      }
      const e = r.t / r.vida, af = (1 - e * e) * (0.5 + 0.5 * this.luz);
      r.puntos.forEach((T1, k) => {
        for (let m = 1; m < T1.length && q < MAX_TRAMOS; m++, q++) {
          const a = T1[m - 1], b = T1[m]; _v.subVectors(b, a); const w = (u: number) => r.ancho * 1.9 * (k ? 0.55 * (1 - u) : 1 - 0.35 * u) * (1 - e * 0.5) + 0.002, wa = w((m - 1) / T1.length), wb = w(m / T1.length), n = _v.length() || 1, sx = _v.x / n * 0.012, sy = _v.y / n * 0.012, sz = _v.z / n * 0.012;
          for (let c = 0; c < 4; c++) { const f = c >> 1, pt = f ? b : a, o = q * 4 + c, g = f ? 1 : -1; P[o * 3] = pt.x + sx * g; P[o * 3 + 1] = pt.y + sy * g; P[o * 3 + 2] = pt.z + sz * g; L[o * 4] = _v.x; L[o * 4 + 1] = _v.y; L[o * 4 + 2] = _v.z; L[o * 4 + 3] = (c & 1 ? 1 : -1) * (f ? wb : wa); C[o * 4] = r.c.r; C[o * 4 + 1] = r.c.g; C[o * 4 + 2] = r.c.b; C[o * 4 + 3] = af; }
        }
      });
    }
    this.rMalla.visible = q > 0; this.rGeo.setDrawRange(0, q * 6);
    if (q) for (const a of [this.rPos, this.rLado, this.rTinte]) { a.clearUpdateRanges(); a.addUpdateRange(0, q * 4 * a.itemSize); a.needsUpdate = true; }
  }
  private muevePiedras(dt: number) {
    const E = this.escombros; let n = 0;
    for (const x of E) {
      x.t += dt; if (x.t >= x.vida) continue; x.v.y -= 11 * dt; x.p.addScaledVector(x.v, dt); if (x.p.y < x.suelo + x.s * 0.4 && x.v.y < 0) { x.p.y = x.suelo + x.s * 0.4; x.v.set(x.v.x * 0.45, -x.v.y * 0.3, x.v.z * 0.45); x.w.multiplyScalar(0.5); }
      x.e.x += x.w.x * dt; x.e.y += x.w.y * dt; const s = x.s * Math.min(1, (x.vida - x.t) / 0.25);
      this.piedras.setMatrixAt(n, _m.compose(x.p, _q.setFromEuler(x.e), _s.setScalar(s))); E[n++] = x;
    }
    E.length = n; if (n || this.nPiedras) { this.piedras.count = n; this.piedras.visible = n > 0; this.piedras.instanceMatrix.needsUpdate = true; } this.nPiedras = n;
  }
  private mueveCristales(dt: number) {
    const C = this.cristal; if (!C.length && !this.hielo.visible) return; let n = 0, j = 0;
    for (const x of C) {
      x.t += dt; if (x.t >= x.vida) { const [c1, c2] = paleta(x.c); for (let i = 0; i < 2; i++) this.sprite({ tipo: T.Pixel, p: x.p.clone().add(new THREE.Vector3(azar(-0.1, 0.1), x.h * azar(0.2, 0.9), azar(-0.1, 0.1))), v: new THREE.Vector3(azar(-1, 1), azar(0.5, 2), azar(-1, 1)), c1, c2, vida: azar(0.3, 0.6), s0: 0.03, s1: 0.01, rot: 0, grav: 5, luz: this.luz }); continue; }
      C[n++] = x; if (x.t < 0) continue; const k = Math.min(1, x.t / 0.16), b = k < 1 ? 1 - (1 - k) * (1 - k) : 1; // (brotan de golpe)
      this.hielo.setMatrixAt(j, _m.compose(x.p, x.q, _s.set(x.w * (0.5 + 0.5 * b), x.h * b + 0.001, x.w * (0.5 + 0.5 * b)))); this.hielo.setColorAt(j++, x.c);
    }
    C.length = n; this.hielo.count = j; this.hielo.visible = j > 0; this.hielo.instanceMatrix.needsUpdate = true; this.hielo.instanceColor!.needsUpdate = true;
  }
  reset() { this.cristal.length = this.sprites.length = this.cola.length = this.rayos.length = this.escombros.length = 0; for (const c of this.cupulas) c.m.visible = false; this.update(0); }
}

const porEscena = new WeakMap<THREE.Scene, AnimeFx>();
/** El motor de efectos de una escena (uno solo, compartido por armas, granadas, equipamiento y enemigos). */
export function animeFx(scene: THREE.Scene): AnimeFx { let f = porEscena.get(scene); if (!f) porEscena.set(scene, f = new AnimeFx(scene)); return f; }
