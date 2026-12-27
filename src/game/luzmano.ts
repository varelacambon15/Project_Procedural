// La linterna del arma y la luz del reloj, pintadas en el propio material: no son luces de la escena (cada una encarece todo), y así
// alumbran también los niveles con la luz cocida, donde una luz normal no cuenta. Van en espacio de cámara, con un solo búfer que
// comparten todos los materiales. Hay que importarlo antes de crear ningún material.
import * as THREE from "three";

/** [posición, fuerza] · [dirección, abertura] · [color, alcance] · [color de la luz de entorno por su fuerza, radio] */
const U = new Float32Array(16), uniforme = { value: U };
for (const k of ["standard", "physical", "lambert", "phong", "toon"] as const) (THREE.ShaderLib[k].uniforms as Record<string, THREE.IUniform>).uMano = uniforme as unknown as THREE.IUniform;
const C = THREE.ShaderChunk as unknown as Record<string, string>;
if (!C.opaque_fragment.includes("uMano")) {
  C.lights_pars_begin = `uniform vec4 uMano[4];\n${C.lights_pars_begin}`;
  C.opaque_fragment = `#if defined(STANDARD) || defined(LAMBERT) || defined(PHONG) || defined(TOON)
  if (uMano[0].w + uMano[3].w > 0.0) {
    vec3 mP = -vViewPosition, mN = normal; float mL = length(mP);
    if (mL > 0.75) {
      vec3 mLuz = vec3(0.0);
      if (uMano[0].w > 0.0) {
        vec3 d = mP - uMano[0].xyz; float q = length(d); vec3 u = d / q; float c = dot(u, uMano[1].xyz), a = uMano[1].w;
        // foco central, aro y corona ancha, como el reflector de una linterna táctica
        float foco = smoothstep(a, mix(a, 1.0, 0.72), c), aro = smoothstep(a - 0.012, a + 0.004, c), corona = smoothstep(a - 0.24, a, c);
        float cae = 1.0 - smoothstep(uMano[2].w * 0.55, uMano[2].w, q);
        mLuz += uMano[2].rgb * uMano[0].w * (foco * 1.0 + aro * 0.34 + corona * 0.13) * (0.3 + 0.7 * max(0.0, -dot(mN, u))) * cae / (1.0 + q * q * 0.008);
      }
      if (uMano[3].w > 0.0) { float r = mL / uMano[3].w; mLuz += uMano[3].rgb * (0.45 + 0.55 * max(0.0, dot(mN, -mP / mL))) * max(0.0, 1.0 - r * r) / (0.55 + mL * mL * 0.09); }
      outgoingLight += diffuseColor.rgb * mLuz;
    }
  }
#endif
${C.opaque_fragment}`;
}
const p = new THREE.Vector3(), d = new THREE.Vector3(), c = new THREE.Color();
/** Linterna encendida: de dónde sale y hacia dónde (en el mundo), color, fuerza 0..1 y coseno del borde del foco. */
export function ponLinterna(cam: THREE.Camera, en: THREE.Vector3, hacia: THREE.Vector3, color: number, k = 1, borde = 0.955, alcance = 46) {
  p.copy(en).applyMatrix4(cam.matrixWorldInverse); d.copy(hacia).transformDirection(cam.matrixWorldInverse); c.setHex(color);
  U.set([p.x, p.y, p.z, Math.max(0, k) * 5, d.x, d.y, d.z, borde, c.r, c.g, c.b, alcance]);
}
export const quitaLinterna = () => { U[3] = 0; };
/** Luz blanca de entorno alrededor del jugador (el reloj). `k` 0 la apaga. */
export function ponEntorno(k: number, radio = 9, color = 0xf4f7ff) { if (k <= 0) { U[15] = 0; return; } c.setHex(color).multiplyScalar(k * 2.6); U[12] = c.r; U[13] = c.g; U[14] = c.b; U[15] = radio; }
/** Para las pruebas. */ export const luzMano = U;
