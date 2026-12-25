// Niebla helada a ras de suelo: tres láminas con ruido que se arrastra, más densas abajo. Tapa lo que anda por el suelo y se abre
// donde llega el calor de una estufa. Una sola malla por capa, sin luces.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function bruma(b: { x0: number; z0: number; x1: number; z1: number; y: number }, c: { uTa: { value: number }; uEstufa: { value: THREE.Vector4[] } }, O: THREE.Vector3): THREE.Mesh {
  const g = mergeGeometries([0.14, 0.36, 0.6].map((h, i) => { const p = new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - b.z0).rotateX(-Math.PI / 2).translate((b.x0 + b.x1) / 2, b.y + h, (b.z0 + b.z1) / 2); p.setAttribute("capa", new THREE.BufferAttribute(new Float32Array(4).fill(i), 1)); return p; }))!;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTa: c.uTa, uEstufa: c.uEstufa, uR: { value: new THREE.Vector4(b.x0 + O.x, b.z0 + O.z, b.x1 + O.x, b.z1 + O.z) } },
    vertexShader: "attribute float capa; varying float vC; varying vec3 vW; varying float vD; void main(){ vC = capa; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v; }",
    fragmentShader: `varying float vC; varying vec3 vW; varying float vD; uniform float uTa; uniform vec4 uR; uniform vec4 uEstufa[12];
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 q = vW.xz * 0.42 + vec2(uTa * (0.07 + vC * 0.03), uTa * 0.04) + vC * 7.3; float f = r(q) * 0.6 + r(q * 2.3 - uTa * 0.05) * 0.4, b = min(min(vW.x - uR.x, uR.z - vW.x), min(vW.z - uR.y, uR.w - vW.z)), k = 1.0;
        for (int i = 0; i < 12; i++) { float w = abs(uEstufa[i].w); if (w > 0.05) k = min(k, smoothstep(w * 0.55, w * 1.15, distance(vW.xz, uEstufa[i].xz))); }
        float a = smoothstep(0.24 + vC * 0.09, 0.75, f) * smoothstep(0.0, 1.2, b) * (0.62 - vC * 0.13) * smoothstep(0.3, 2.6, vD) * (1.0 - smoothstep(26.0, 48.0, vD)) * k;
        gl_FragColor = vec4(vec3(0.4, 0.5, 0.58), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 3; m.userData.noMerge = m.userData.noBlock = true; m.name = "bruma"; return m;
}
