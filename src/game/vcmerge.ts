// Fusión por color de vértice (02/12, rendimiento): las piezas de un mismo segmento de un humanoide que solo se
// diferencian en color, rugosidad y metalicidad (traje, chaleco, oscuro, acento) se dibujan como UNA malla con un
// material que lee esos tres valores de cada vértice. Se ve igual (mismos valores por píxel) y cuesta una llamada de
// dibujo en vez de cuatro, en la pasada normal y en la de sombras.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EDGE_M, RELIEF_M, TONE_M, enemyRelief, faceDetail, reliefTexture, toneTexture } from "./enemydetail";

/**
 * Material estándar con color, rugosidad y metalicidad por vértice (atributos `color` y `rm`). Es una clase (no un
 * `onBeforeCompile` suelto) para que `clone()` —trozos desmembrados que se funden— conserve el parche del shader.
 */
export class VertexPbrMaterial extends THREE.MeshStandardMaterial {
  /** Factor del emisivo horneado en los vertices (19/12: tiras del visor fundidas; 0 al carbonizarse). */
  readonly emK = { value: 1 };
  /** Detalle de superficie (`enemydetail.ts`): tono, relieve y desgaste de cantos. Va con `mergeByVertexPbr(…, detail)`. */
  detail = false;
  /** Variante (`enemyvariant.ts`): segundo tono del camuflaje, fuerza (x), escala de la mancha (y), si va en bandas (z) y desfase (w); y desgaste de cantos. */
  readonly camoC = { value: new THREE.Color(0, 0, 0) }; readonly camoK = { value: new THREE.Vector4(0, 1, 0, 0) }; readonly wearK = { value: 0.5 };
  constructor() { super({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1 }); this.name = "mat_fusion"; }
  copy(src: VertexPbrMaterial) { super.copy(src); if (src.emK) this.emK.value = src.emK.value; this.detail = !!src.detail; if (src.camoC) { this.camoC.value.copy(src.camoC.value); this.camoK.value.copy(src.camoK.value); this.wearK.value = src.wearK.value; } return this; }
  onBeforeCompile(sh: THREE.WebGLProgramParametersWithUniforms) {
    sh.uniforms.emK = this.emK;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 rm;\nvarying vec2 vRm;\nattribute vec3 em;\nvarying vec3 vEm;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRm = rm;\nvEm = em;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vRm;\nvarying vec3 vEm;\nuniform float emK;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEm * emK;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vRm.x;") // (sin mapas: el include solo leía el uniforme)
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vRm.y;");
    if (this.detail) this.patchDetail(sh);
  }
  private patchDetail(sh: THREE.WebGLProgramParametersWithUniforms) {
    const relief = enemyRelief.on;
    sh.uniforms.toneMap = { value: toneTexture() }; sh.uniforms.camoC = this.camoC; sh.uniforms.camoK = this.camoK; sh.uniforms.wearK = this.wearK; if (relief) sh.uniforms.reliefMap = { value: reliefTexture() };
    // (rm.z = 1 en tela, rm.w = luz horneada; `vEd` = cercanía a las tres aristas del triángulo)
    sh.vertexShader = sh.vertexShader.replace("attribute vec2 rm;\nvarying vec2 vRm;", "attribute vec4 rm;\nvarying vec4 vRm;\nattribute vec2 duv;\nvarying vec2 vDuv;\nattribute vec3 ed;\nvarying vec3 vEd;").replace("vRm = rm;", "vRm = rm;\nvDuv = duv;\nvEd = ed;");
    sh.fragmentShader = sh.fragmentShader
      .replace("varying vec2 vRm;", `varying vec4 vRm;\nvarying vec2 vDuv;\nvarying vec3 vEd;\nuniform sampler2D toneMap;\nuniform vec3 camoC;\nuniform vec4 camoK;\nuniform float wearK;\n${relief ? "uniform sampler2D reliefMap;\n" : ""}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 dTone = texture2D(toneMap, vDuv * ${(1 / TONE_M).toFixed(4)}).rgb;
        float dCloth = step(0.5, vRm.z), dLit = step(0.02, dot(vEm, vec3(1.0))), dCut = (1.0 - max(vEd.x, max(vEd.y, vEd.z))) * ${EDGE_M.toFixed(3)};
        // (camuflaje del tema: la misma textura a otra escala, recortada en manchas netas o estirada en bandas)
        vec2 dP = vDuv * camoK.y * mix(vec2(1.0), vec2(0.35, 1.9), camoK.z) + camoK.w; float dCamo = 1.0 - smoothstep(0.60, 0.64, texture2D(toneMap, dP, -0.5).r);
        diffuseColor.rgb = mix(diffuseColor.rgb, camoC, dCloth * (1.0 - dLit) * camoK.x * dCamo);
        // (el canto se ve entero de cerca y se desvanece cuando mide menos de un píxel: no parpadea de lejos)
        float dFar = clamp(0.007 / max(fwidth(dCut), 1e-5), 0.0, 1.0);
        float dWear = (1.0 - dCloth) * (1.0 - dLit) * dFar * smoothstep(0.0075, 0.0015, dCut + (0.62 - dTone.b) * 0.03 - (wearK - 0.5) * 0.012);
        diffuseColor.rgb *= vRm.w * mix(dTone.g, dTone.r, dCloth) * 1.3 * (1.0 - 0.4 * dCloth * dFar * smoothstep(0.006, 0.001, dCut));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.262, 0.25), dWear * 0.65);`)
      .replace("float roughnessFactor = vRm.x;", "float roughnessFactor = clamp(vRm.x + (dTone.b - 0.5) * 0.35 + dCloth * 0.2 - dWear * 0.18, 0.2, 1.0);")
      .replace("float metalnessFactor = vRm.y;", "float metalnessFactor = mix(vRm.y * (1.0 - 0.75 * dCloth), 0.85, dWear);");
    if (relief) sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec4 dR = texture2D(reliefMap, vDuv * ${(1 / RELIEF_M).toFixed(4)}) * 2.0 - 1.0; vec2 dN = mix(dR.ba, dR.rg, dCloth) * 0.8 * (1.0 - dLit);
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), q1p = cross(q1, normal), q0p = cross(normal, q0); vec2 s0 = dFdx(vDuv), s1 = dFdy(vDuv);
          vec3 dT = q1p * s0.x + q0p * s1.x, dB = q1p * s0.y + q0p * s1.y; float dD = max(dot(dT, dT), dot(dB, dB)), dK = dD == 0.0 ? 0.0 : inversesqrt(dD);
          normal = normalize(normal + (dT * dN.x + dB * dN.y) * dK); }`);
  }
  customProgramCacheKey() { return this.detail ? (enemyRelief.on ? "vpbr3dr" : "vpbr3d") : "vpbr2"; }
}

/** Pieza de tela de los humanoides (camuflaje y tejido); el resto —placas del chaleco, correas, acento— es rígido y se desgasta. */
const CLOTH = /^mat_traje$/;

/** Geometría sin índices de una malla con su color, brillo, emisivo y (opcional) detalle de superficie por vértice. */
function vertexPbrGeometry(m: THREE.Mesh, conUv: boolean, bakeEm: (m: THREE.MeshStandardMaterial) => boolean, detail: boolean, seq = 0, local = true): THREE.BufferGeometry {
  const src = m.material as THREE.MeshStandardMaterial;
  const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
  const oc = g.attributes.color as THREE.BufferAttribute | undefined; // (sombra de los rincones que traen los modelos de Tripo: multiplica al color)
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && !(conUv && k === "uv")) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const fd = detail ? faceDetail(g, m.geometry) : null;
  if (local) { m.updateMatrix(); g.applyMatrix4(m.matrix); } // (al espacio del padre)
  const n = g.attributes.position.count, col = new Float32Array(n * 3), R = detail ? 4 : 2, rm = new Float32Array(n * R), em = new Float32Array(n * 3);
  const c = src.color ?? new THREE.Color(1, 1, 1);
  // (emisivo ya multiplicado por su intensidad: es lo que suma el material estandar en totalEmissiveRadiance)
  const e = src.emissive && bakeEm(src) ? src.emissive.clone().multiplyScalar(src.emissiveIntensity ?? 1) : new THREE.Color(0, 0, 0);
  for (let i = 0; i < n; i++) { const o = oc ? oc.getX(i) : 1; col[i * 3] = c.r * o; col[i * 3 + 1] = c.g * o; col[i * 3 + 2] = c.b * o; rm[i * R] = src.roughness ?? 1; rm[i * R + 1] = src.metalness ?? 0; em[i * 3] = e.r; em[i * 3 + 1] = e.g; em[i * 3 + 2] = e.b; }
  // (visor encendido: brilla más por el centro y arriba y se apaga hacia los bordes; de un solo tono salía como una pegatina blanca)
  if (e.r + e.g + e.b > 0) { g.computeBoundingBox(); const b = g.boundingBox!, P = g.attributes.position, my = (b.max.y - b.min.y) || 1, mz = (b.max.z - b.min.z) / 2 || 1, cz = (b.max.z + b.min.z) / 2; for (let i = 0; i < n; i++) { const y = (P.getY(i) - b.min.y) / my, z = Math.min(1, Math.abs(P.getZ(i) - cz) / mz), k = (0.16 + 0.72 * y * y) * (1 - 0.6 * z * z); em[i * 3] *= k; em[i * 3 + 1] *= k; em[i * 3 + 2] *= k; } }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("rm", new THREE.BufferAttribute(rm, R)); g.setAttribute("em", new THREE.BufferAttribute(em, 3));
  if (fd) {
    const cloth = CLOTH.test(src.name) ? 1 : 0, Nn = g.attributes.normal;
    for (let i = 0; i < n; i++) {
      rm[i * 4 + 2] = cloth; rm[i * 4 + 3] = 0.86 + 0.18 * Nn.getY(i); // (lo que mira al suelo recibe menos luz)
    }
    // (UV desplazada por pieza: dos placas iguales no repiten la misma mancha)
    const off = (seq * 0.371) % 1, duv = new Float32Array(fd.duv.length); for (let i = 0; i < duv.length; i++) duv[i] = fd.duv[i] + off * (i & 1 ? 0.7 : 1);
    g.setAttribute("duv", new THREE.BufferAttribute(duv, 2)); g.setAttribute("ed", new THREE.BufferAttribute(cloth && oc ? new Float32Array(fd.ed.length).fill(-20) : fd.ed.slice(), 3)); // (tela con pliegues modelados: sin costuras en cada arista)
  }
  return g;
}
/** Pasa una malla suelta (robot hecho por código, escudo) al material con detalle, sin moverla ni cambiar de objeto. */
export function applyVertexPbr(m: THREE.Mesh, mat: THREE.Material, seq = 0) {
  // (conserva `parameters`: hay código que lee las medidas de la caja original)
  m.geometry = Object.assign(vertexPbrGeometry(m, false, () => false, true, seq, false), { parameters: (m.geometry as THREE.BoxGeometry).parameters }); m.material = mat;
}

/** Los modelos comprimidos traen normales de 8 bits y las piezas hechas por código, decimales: mezcladas, no se pueden fundir. */
function igualaTipos(geos: THREE.BufferGeometry[]) {
  for (const k of ["position", "normal", "uv"]) {
    const l = geos.map((g) => g.attributes[k] as THREE.BufferAttribute | undefined); if (l.some((a) => !a) || l.every((a) => !(a as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute && a!.array.constructor === l[0]!.array.constructor && a!.normalized === l[0]!.normalized)) continue;
    l.forEach((a, i) => { const n = a!.itemSize, f = new Float32Array(a!.count * n); for (let v = 0; v < a!.count; v++) { f[v * n] = a!.getX(v); f[v * n + 1] = a!.getY(v); if (n > 2) f[v * n + 2] = a!.getZ(v); } geos[i].setAttribute(k, new THREE.BufferAttribute(f, n)); });
  }
}

/**
 * Fusiona `meshes` (hermanas: mismo padre) en una malla hija de ese padre, con el color, la rugosidad y la metalicidad
 * de cada material horneados en sus vértices. Devuelve null si no se puede (atributos incompatibles).
 */
export function mergeByVertexPbr(meshes: THREE.Mesh[], mat: THREE.Material, bakeEm: (m: THREE.MeshStandardMaterial) => boolean = () => false, detail = false): THREE.Mesh | null {
  if (meshes.length < (detail ? 1 : 2)) return null;
  const parent = meshes[0].parent; if (!parent) return null;
  // (16/12 pase 3: si todas las piezas traen UV se conserva — la textura procedural del acabado va como `map`
  // del material fundido; si alguna no trae, se quitan todas para que `mergeGeometries` no descarte el grupo)
  const conUv = meshes.every((m) => !!m.geometry.attributes.uv);
  const geos: THREE.BufferGeometry[] = [];
  for (const m of meshes) {
    const g = vertexPbrGeometry(m, conUv, bakeEm, detail, geos.length);
    geos.push(g);
  }
  igualaTipos(geos);
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!merged) return null;
  merged.computeBoundingBox();
  // (el origen de la malla, en el centro de sus piezas: `getWorldPosition` sigue dando dónde está la pieza)
  const ctr = merged.boundingBox!.getCenter(new THREE.Vector3());
  merged.translate(-ctr.x, -ctr.y, -ctr.z); merged.computeBoundingSphere();
  const out = new THREE.Mesh(merged, mat);
  out.position.copy(ctr); out.name = `${parent.name}_f`;
  out.castShadow = meshes.some((m) => m.castShadow); out.receiveShadow = meshes.some((m) => m.receiveShadow);
  parent.add(out);
  for (const m of meshes) parent.remove(m);
  return out;
}
