// Aviso de ataque (24/12): antes eran una bolita y un aro plano de color. Ahora es un destello de lente en la boca del arma
// (o en la punta, en los cuerpo a cuerpo): un aro fino y suave que se cierra, un punto caliente y cuatro rayos que se
// alargan. Un solo plano aditivo por enemigo, sin luces ni texturas. `k`: 0 = empieza a preparar, 1 = sale el golpe.
import * as THREE from "three";

const plano = new THREE.PlaneGeometry(1, 1);
export const TELL_GEO = plano;
export function tellMaterial(color: number, aro: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 }, c: { value: new THREE.Color(color) }, aro: { value: aro } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying vec2 p; void main(){ p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 p; uniform float k, aro; uniform vec3 c;
      void main(){
        float d = length(p), borde = smoothstep(1.0, 0.8, d), kk = k * k;
        float R = mix(0.78, 0.1, k), g = (d - R) / 0.028;
        float anillo = exp(-g * g) * (0.35 + 0.65 * k) * aro + exp(-g * g * 0.06) * 0.1 * aro;
        float punto = exp(-d * d / (0.0016 + 0.009 * kk)) * (0.4 + 1.2 * k) + exp(-d * d * 14.0) * 0.28 * k;
        float largo = mix(16.0, 3.2, kk);
        float rayos = (exp(-abs(p.y) * 70.0 - abs(p.x) * largo) + 0.55 * exp(-abs(p.x) * 80.0 - abs(p.y) * largo * 1.5)) * k;
        float blanco = clamp(punto * 0.75 + rayos * 0.5, 0.0, 1.0);
        gl_FragColor = vec4(mix(c, vec3(1.0, 0.96, 0.9), blanco) * (anillo + punto + rayos) * borde, 1.0);
      }`,
  });
}
