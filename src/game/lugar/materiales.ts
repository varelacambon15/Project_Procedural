// Materiales de los niveles a mano. Llevan la luz cocida dentro (lámina para suelos, muros y techos; por vértice para lo demás),
// en dos estados: emergencia y con corriente. Al volver la corriente la luz se abre en onda desde el cuadro eléctrico. Sin luces
// reales: el sombreador cambia la luz de la escena por la cocida y conserva reflejos, relieve y niebla.
import * as THREE from "three";
import { newRoleMat } from "../props/mesh";
import { projectUV } from "../surfmaps";
import type { PropRole } from "../props/catalog";
import { lamina, METROS, type LaminaId } from "./texturas";

/** Velocidad de la onda (m/s) y lo que tarda cada lámpara en estabilizarse (s). */
export const ONDA = { vel: 13, prende: 0.9 };
/** Cuánto luce algo a `d` metros del cuadro, `t` segundos después de volver la corriente (−1 = sin corriente). */
export function luce(t: number, d: number): number { if (t < 0) return 0; const x = (t - d / ONDA.vel) / ONDA.prende; if (x <= 0) return 0; if (x >= 1) return 1; return Math.sin(x * 34) > 0.1 ? 0.35 + 0.65 * x : 0.06; }
const LUCE = /* glsl */`
  uniform float uT; uniform vec2 uFoco;
  float luce(vec3 p) { if (uT < 0.0) return 0.0; float x = (uT - distance(p.xz, uFoco) / ${ONDA.vel.toFixed(1)}) / ${ONDA.prende.toFixed(1)}; if (x <= 0.0) return 0.0; if (x >= 1.0) return 1.0; return sin(x * 34.0) > 0.1 ? 0.35 + 0.65 * x : 0.06; }`;
export interface Compartido { uT: { value: number }; uFoco: { value: THREE.Vector2 }; lmA: { value: THREE.Texture | null }; lmB: { value: THREE.Texture | null }; uGanancia: { value: number } }
export const compartido = (): Compartido => ({ uT: { value: -1 }, uFoco: { value: new THREE.Vector2() }, lmA: { value: null }, lmB: { value: null }, uGanancia: { value: 1 } });

type Modo = "lamina" | "vertice";
/** Mete la luz cocida en un material. `prende`: lo emisivo también espera a que vuelva la corriente. */
function cuece<M extends THREE.MeshStandardMaterial>(m: M, modo: Modo, c: Compartido, relieve: number, prende: boolean): M {
  const antes = m.onBeforeCompile, clave = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    antes?.call(m, sh, r); Object.assign(sh.uniforms, c);
    const lm = modo === "lamina";
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vObra; ${lm ? "attribute vec2 lmuv; varying vec2 vLm;" : "attribute vec3 luzA; attribute vec3 luzB; varying vec3 vLuzA; varying vec3 vLuzB;"}`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>\nvObra = (modelMatrix * vec4(transformed, 1.0)).xyz; ${lm ? "vLm = lmuv;" : "vLuzA = luzA; vLuzB = luzB;"}`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vObra; uniform float uGanancia; ${lm ? "varying vec2 vLm; uniform sampler2D lmA; uniform sampler2D lmB;" : "varying vec3 vLuzA; varying vec3 vLuzB;"}${LUCE}`)
      .replace("#include <aomap_fragment>", `
        float obraK = luce(vObra);
        ${lm ? "vec3 obraA = texture2D(lmA, vLm).rgb, obraB = texture2D(lmB, vLm).rgb; vec3 obraL = mix(obraA * obraA, obraB * obraB, obraK) * 4.0;" : "vec3 obraL = mix(vLuzA, vLuzB, obraK);"}
        obraL *= uGanancia;
        vec3 obraUp = normalize((viewMatrix * vec4(0.42, 0.84, 0.34, 0.0)).xyz);
        float obraR = clamp(1.0 + ${relieve.toFixed(2)} * dot(normal - normalize(vNormal) * faceDirection, obraUp), 0.35, 1.8);
        reflectedLight.directDiffuse = material.diffuseColor * obraL * obraR;
        reflectedLight.indirectDiffuse = vec3(0.0);
        vec3 obraS = min(obraL * 0.9, vec3(1.6));
        reflectedLight.directSpecular *= obraS * 0.35; reflectedLight.indirectSpecular *= obraS;`);
    if (prende) sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.03 + 0.97 * luce(vObra);");
  };
  m.customProgramCacheKey = () => `${clave()}|obra:${modo}:${relieve.toFixed(2)}:${prende ? 1 : 0}`;
  return m;
}

/** Fábrica de materiales de un nivel montado: uno por lámina y uno por papel de pieza. */
export class Taller {
  readonly c = compartido(); private hechos = new Map<string, THREE.MeshStandardMaterial>();
  constructor(readonly accent: number) {}
  /** Superficie con lámina: suelos, muros y techos. */
  plano(id: LaminaId): THREE.MeshStandardMaterial {
    let m = this.hechos.get(`p:${id}`); if (m) return m; const l = lamina(id);
    m = new THREE.MeshStandardMaterial({ map: l.map, normalMap: l.normal, roughness: l.rough, metalness: l.metal, vertexColors: true }); if (l.normal) m.normalScale.set(1, 1); if (id === "rejilla") { m.alphaTest = 0.4; m.side = THREE.DoubleSide; }
    m.userData.dressed = true; cuece(m, id === "rejilla" ? "vertice" : "lamina", this.c, l.relieve, false); this.hechos.set(`p:${id}`, m); return m;
  }
  /** Lámina transparente con luz por vértice (rótulos). */
  lisa(map: THREE.Texture): THREE.MeshStandardMaterial { const m = new THREE.MeshStandardMaterial({ map, roughness: 0.7, metalness: 0, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.userData.dressed = true; return cuece(m, "vertice", this.c, 0, false); }
  /** Pieza con luz por vértice. `rack` y `rackTras` son láminas; el resto, los papeles del atrezo. */
  pieza(role: string, variante = 0, bateria = false, accent = this.accent): THREE.MeshStandardMaterial {
    const luz = role === "screen" || role === "accent" || role === "glow" || role === "tint" || role === "rack", k = `v:${role}:${variante}:${luz ? `${bateria}:${accent}` : ""}`; let m = this.hechos.get(k); if (m) return m;
    if (role === "rack" || role === "rackTras") { const l = lamina(role); m = new THREE.MeshStandardMaterial({ map: l.map, normalMap: l.normal, roughness: l.rough, metalness: l.metal, vertexColors: true, ...(l.emi ? { emissive: 0xffffff, emissiveMap: l.emi, emissiveIntensity: 1.5 } : {}) }); m.userData.dressed = true; }
    else { m = newRoleMat(role as PropRole, variante, accent); m.vertexColors = true; if (role === "metal") m.metalness = 0.25; if (role === "steel") m.metalness = 0.5; if (role === "concrete") m.color.multiply(new THREE.Color(0.62, 0.64, 0.68)); if (role === "glass") { m.color.setHex(0x8fa9ad); m.opacity = 0.13; } }
    if (role !== "glass") cuece(m, "vertice", this.c, 0.8, luz && !bateria); else m.vertexColors = false;
    this.hechos.set(k, m); return m;
  }
}
export const tileDe = (role: string, base: (r: PropRole) => number) => (role === "rack" || role === "rackTras" ? METROS.rack[0] : base(role as PropRole));
export { projectUV };
