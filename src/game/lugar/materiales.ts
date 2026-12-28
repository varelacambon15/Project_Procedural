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
/** Se suma al tiempo en los niveles donde la luz se va en vez de volver. */
export const AL_REVES = 1e4;
/** Cuánto luce algo a `d` metros del cuadro, `t` segundos después de volver la corriente (−1 = sin corriente). */
export function luce(t: number, d: number): number { if (t > AL_REVES / 2) return 1 - luce(t - AL_REVES, d); if (t < 0) return 0; const x = (t - d / ONDA.vel) / ONDA.prende; if (x <= 0) return 0; if (x >= 1) return 1; return Math.sin(x * 34) > 0.1 ? 0.35 + 0.65 * x : 0.06; }
const LUCE = /* glsl */`
  uniform float uT; uniform vec2 uFoco;
  float prende(vec3 p, float t) { if (t < 0.0) return 0.0; float x = (t - distance(p.xz, uFoco) / ${ONDA.vel.toFixed(1)}) / ${ONDA.prende.toFixed(1)}; if (x <= 0.0) return 0.0; if (x >= 1.0) return 1.0; return sin(x * 34.0) > 0.1 ? 0.35 + 0.65 * x : 0.06; }
  float luce(vec3 p) { return uT > ${(AL_REVES / 2).toFixed(1)} ? 1.0 - prende(p, uT - ${AL_REVES.toFixed(1)}) : prende(p, uT); }`;
export interface Compartido { uT: { value: number }; uFoco: { value: THREE.Vector2 }; lmA: { value: THREE.Texture | null }; lmB: { value: THREE.Texture | null }; uGanancia: { value: number }; /** Aguas: rectángulo [x0, z0, x1, z1] y [superficie, fondo, superficie más alta, metros que se sale por arriba] de cada una (hasta tres). */ uAguaR: { value: THREE.Vector4[] }; uAguaY: { value: THREE.Vector4[] }; uTa: { value: number }; moja: boolean; /** Estufas: sitio y radio al que llega ahora su calor (negativo = sala entera, sin resplandor). */ uEstufa: { value: THREE.Vector4[] }; helada: boolean; /** Faros de las vagonetas (miran al este): sitio y alcance. */ uFaro: { value: THREE.Vector4[] }; /** Fuego: sitio y fuerza. */ uFuego: { value: THREE.Vector4 }; uFuegoC: { value: THREE.Vector3 }; /** Rectángulo [x0, z0, x1, z1] fuera del que el fuego no alumbra. */ uFuegoR: { value: THREE.Vector4 }; /** Hacia dónde mira cada foco, y hasta dónde llega el primero en cada dirección de su abanico (los muros lo cortan). */ uFaroD: { value: THREE.Vector3[] }; uAbanico: { value: number[] }; rueda: boolean }
export const compartido = (): Compartido => ({ uT: { value: -1 }, uFoco: { value: new THREE.Vector2() }, lmA: { value: null }, lmB: { value: null }, uGanancia: { value: 1 }, uAguaR: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uAguaY: { value: [0, 1, 2].map(() => new THREE.Vector4(-99, -99, -99, 0)) }, uTa: { value: 0 }, moja: false, uEstufa: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, helada: false, uFaro: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uFuego: { value: new THREE.Vector4() }, uFuegoC: { value: new THREE.Vector3(1, 0.34, 0.075) }, uFuegoR: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) }, uFaroD: { value: [0, 1, 2].map(() => new THREE.Vector3(1, 0, 0)) }, uAbanico: { value: Array(9).fill(99) }, rueda: false });
/** Lo que hay bajo el agua se ve teñido, con aguas de luz moviéndose encima; por encima, esas aguas bailan en muros y techo, y la marca de hasta dónde llegó queda oscura. */
const MOJA = /* glsl */`
  uniform vec4 uAguaR[3]; uniform vec4 uAguaY[3]; uniform float uTa;
  float riza(vec3 p) { vec2 q = p.xz + vec2(p.y * 0.55, -p.y * 0.4); q += vec2(sin(q.y * 1.1 + uTa * 0.7), cos(q.x * 1.3 - uTa * 0.6)) * 0.55; float a = abs(sin(q.x * 2.1 + uTa * 0.5 + sin(q.y * 1.7))), b = abs(sin(q.y * 2.5 - uTa * 0.6 + sin(q.x * 1.4))); return pow(1.0 - min(a, b) * 0.95, 5.0); }
  vec3 moja(vec3 l, vec3 p) {
    for (int i = 0; i < 3; i++) { vec4 r = uAguaR[i]; vec4 y = uAguaY[i]; if (y.x < y.y + 0.02 && p.y > y.z + 0.05) continue; float m = p.y > y.z + 0.1 ? y.w : 0.06; if (p.x < r.x - m || p.x > r.z + m || p.z < r.y - m || p.z > r.w + m || p.y < y.y - 0.1) { continue; }
      float h = y.x - p.y; if (h > 0.0 && y.x > y.y + 0.02) { l *= mix(vec3(0.74, 0.92, 1.0), vec3(0.16, 0.52, 0.64), clamp(h / 3.0, 0.0, 1.0)); l += l * riza(p) * 1.5; }
      else { if (p.y < y.z + 0.12) l *= 0.62; if (y.x > y.y + 0.02) l += (l * 0.7 + vec3(0.01, 0.025, 0.036)) * riza(p) * clamp(1.0 + h / 6.5, 0.0, 1.0); } }
    return l;
  }`;

/** Escarcha: se posa en lo que mira arriba y trepa por los muros desde el suelo; cerca de una estufa se funde y todo coge su color. */
const HIELA = /* glsl */`
  uniform vec4 uEstufa[12];
  float hz(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float rz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hz(i), hz(i + vec2(1.0, 0.0)), f.x), mix(hz(i + vec2(0.0, 1.0)), hz(i + vec2(1.0, 1.0)), f.x), f.y); }
  float calor(vec3 p, out float brilla) { float c = 0.0; brilla = 0.0; for (int i = 0; i < 12; i++) { float r = abs(uEstufa[i].w); if (r < 0.05) continue; vec3 d = p - uEstufa[i].xyz; d.y *= 0.8; float q = length(d); c = max(c, 1.0 - smoothstep(r * 0.72, r * 1.12, q)); if (uEstufa[i].w > 0.0) { float k = max(0.0, 1.0 - q / (r * 1.5)); brilla = max(brilla, k * k); } } return c; }
  float fz(vec2 q) { float f = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { f += a * rz(q); q = mat2(1.6, 1.2, -1.2, 1.6) * q + 3.7; a *= 0.5; } return f / 0.94; }
  // Suelo y tapas: polvo fino que se amontona a ratos. Muros: sube desde el zócalo con el borde roto y baja en regueros. Techo: casi nada.
  float escarcha(vec3 p, vec3 n) {
    p.xz -= 650.0; float y = mod(p.y + 0.02, 3.6);
    if (n.y > 0.5) { float f = fz(p.xz * 0.55), g = fz(p.xz * 5.0); return clamp((smoothstep(0.42, 0.72, f) * 0.62 + 0.1) * (0.55 + 0.75 * g) + (y > 0.06 ? 0.3 * smoothstep(0.3, 0.7, g) : 0.0), 0.0, 1.0); }
    if (n.y < -0.5) return 0.1 * fz(p.xz * 1.5);
    float x = abs(n.x) > 0.5 ? p.z : p.x, h = 0.18 + 1.1 * fz(vec2(x * 1.3, 4.0)), g = fz(vec2(x, p.y) * 4.0);
    return clamp((1.0 - smoothstep(h * 0.25, h * 1.25, p.y + 0.02)) * (0.35 + 0.75 * g) + smoothstep(0.5, 0.85, fz(vec2(x * 3.6, p.y * 0.32))) * 0.4 * g + 0.07, 0.0, 1.0);
  }`;
/** Lo que alumbran las vagonetas: un cono hacia delante por faro y el fuego alrededor. Es luz pintada en el propio material, no luces de la escena. */
const RUEDA = /* glsl */`
  uniform vec4 uFaro[3]; uniform vec4 uFuego; uniform vec3 uFuegoC; uniform vec4 uFuegoR; uniform vec3 uFaroD[3]; uniform float uAbanico[9];
  float corta(vec3 d) { vec2 a = normalize(uFaroD[0].xz), b = d.xz; float l = length(b); if (l < 0.3) return 1.0; b /= l; float t = clamp(atan(a.y * b.x - a.x * b.y, dot(a, b)) / 0.66 * 4.0 + 4.0, 0.0, 7.999); int i = int(t); float r = 99.0; for (int k = 0; k < 8; k++) if (k == i) r = mix(uAbanico[k], uAbanico[k + 1], fract(t)); return 1.0 - smoothstep(r, r + 0.5, l); }
  vec3 alumbra(vec3 p, vec3 n) {
    vec3 l = vec3(0.0);
    for (int i = 0; i < 3; i++) { float r = uFaro[i].w; if (r < 0.5) continue; vec3 d = p - uFaro[i].xyz; float q = length(d); if (dot(d, uFaroD[i]) < 0.2 || q > r) continue; vec3 u = d / q; float c = dot(u, uFaroD[i]), f = q / r, caida = 1.0 - f * f; l += vec3(1.0, 0.93, 0.78) * (smoothstep(0.8, 0.97, c) * 3.4 + smoothstep(0.35, 0.9, c) * 0.7) * (0.25 + 0.75 * max(0.0, -dot(n, u))) * caida / (1.0 + q * q * 0.006) * (i == 0 ? corta(d) : 1.0); }
    if (uFuego.w > 0.01 && p.x > uFuegoR.x && p.z > uFuegoR.y && p.x < uFuegoR.z && p.z < uFuegoR.w) { vec3 d = p - uFuego.xyz; float q = length(d); l += uFuegoC * uFuego.w * 3.4 * (0.35 + 0.65 * max(0.0, -dot(n, d / max(q, 0.01)))) / (0.7 + q * q * 0.16); }
    return l;
  }`;
type Modo = "lamina" | "vertice";
/** Cuándo luce lo emisivo: `true` = solo con la corriente dada; `"antes"` = al revés, y se apaga por tramos de nueve metros. */
type Luce = boolean | "antes";
const TRAMO = /* glsl */`(1.0 - 0.985 * luce(vec3((floor((vObra.x - 700.0) / 9.0) + 0.5) * 9.0 + 700.0, 0.0, uFoco.y)))`;
/** Mete la luz cocida en un material. `prende`: lo emisivo también espera a que vuelva la corriente. */
function cuece<M extends THREE.MeshStandardMaterial>(m: M, modo: Modo, c: Compartido, relieve: number, prende: Luce, acaba: "" | "acab" | "emi" = ""): M {
  const antes = m.onBeforeCompile, clave = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    antes?.call(m, sh, r); { const { moja: _, helada: __, rueda: ___, ...u } = c; Object.assign(sh.uniforms, u); }
    const lm = modo === "lamina";
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vObra; ${lm ? "attribute vec2 lmuv; varying vec2 vLm;" : "attribute vec3 luzA; attribute vec3 luzB; varying vec3 vLuzA; varying vec3 vLuzB;"}`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>\nvObra = (modelMatrix * vec4(transformed, 1.0)).xyz; ${lm ? "vLm = lmuv;" : "vLuzA = luzA; vLuzB = luzB;"}`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vObra; uniform float uGanancia; ${lm ? "varying vec2 vLm; uniform sampler2D lmA; uniform sampler2D lmB;" : "varying vec3 vLuzA; varying vec3 vLuzB;"}${LUCE}${c.moja ? MOJA : ""}${c.helada ? HIELA : ""}${c.rueda ? RUEDA : ""}`)
      .replace("#include <aomap_fragment>", `
        float obraK = luce(vObra);
        ${lm ? "vec3 obraA = texture2D(lmA, vLm).rgb, obraB = texture2D(lmB, vLm).rgb; vec3 obraL = mix(obraA * obraA, obraB * obraB, obraK) * 4.0;" : "vec3 obraL = mix(vLuzA, vLuzB, obraK);"}
        obraL *= uGanancia;
        ${c.moja ? "obraL = moja(obraL, vObra);" : ""}
        ${c.helada ? "vec3 obraN = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz); float obraBr, obraC = calor(vObra, obraBr), obraE = escarcha(vObra, obraN) * (1.0 - obraC); material.diffuseColor = mix(material.diffuseColor, vec3(0.7, 0.79, 0.86), obraE * 0.85); obraL = obraL * (1.0 + obraE * 0.12) + vec3(1.0, 0.42, 0.13) * obraBr * 2.4;" : ""}
        ${c.rueda ? "obraL += alumbra(vObra, normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz) * faceDirection);" : ""}
        vec3 obraUp = normalize((viewMatrix * vec4(0.42, 0.84, 0.34, 0.0)).xyz);
        float obraR = clamp(1.0 + ${relieve.toFixed(2)} * dot(normal - normalize(vNormal) * faceDirection, obraUp), 0.35, 1.8);
        reflectedLight.directDiffuse = material.diffuseColor * obraL * obraR;
        reflectedLight.indirectDiffuse = vec3(0.0);
        vec3 obraS = min(obraL * 0.9, vec3(1.6));
        reflectedLight.directSpecular *= obraS * 0.35; reflectedLight.indirectSpecular *= obraS;`);
    // (varios acabados en un solo material: metal y rugosidad, o lo que luce, van por vértice)
    if (acaba) {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\nattribute vec4 acab; varying vec4 vAcab;`).replace("#include <fog_vertex>", "#include <fog_vertex>\nvAcab = acab;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vAcab;");
      sh.fragmentShader = acaba === "acab" ? sh.fragmentShader.replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nroughnessFactor *= vAcab.x; metalnessFactor *= vAcab.y;")
        : sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\nfloat acabK = vAcab.a > 1.5 ? ${TRAMO} : vAcab.a > 0.5 ? 0.03 + 0.97 * luce(vObra) : 1.0; totalEmissiveRadiance *= vAcab.rgb * acabK;
        if (vAcab.a > 1.5 || uT > ${(AL_REVES / 2).toFixed(1)}) diffuseColor.rgb *= mix(0.16, 1.0, acabK);`); // (donde se va la luz, una fibra apagada es gris oscuro, no cian)
    }
    if (prende) sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= ${prende === "antes" ? TRAMO : "0.03 + 0.97 * luce(vObra)"};`);
  };
  m.customProgramCacheKey = () => `${clave()}|obra:${modo}:${relieve.toFixed(2)}:${prende}:${acaba}:${c.moja ? 1 : 0}${c.helada ? 1 : 0}${c.rueda ? 1 : 0}`;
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
  /**
   * Pieza con luz por vértice. `rack` y `rackTras` son láminas; el resto, los papeles del atrezo. Los papeles que llevan la misma
   * textura (metales pintados, gomas, hormigones) comparten material, y también los que lucen: su color, su metal y su rugosidad pasan
   * a los vértices de `g`. Así una zona entera sale en una malla por textura. `clase` separa las que se deforman (puertas).
   */
  viste(g: THREE.BufferGeometry, role: string, variante = 0, bateria: boolean | "antes" = false, accent = this.accent, clase = ""): THREE.MeshStandardMaterial {
    const propio = PROPIOS[role]; if (propio && role !== "hielo") role = propio[0];
    if (role === "gavetas") { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) + 0.5); } // (el dibujo empieza en el canto de arriba)
    if (role === "lomos" || role === "carpetas") { const u = g.attributes.uv, q = g.attributes.position, s = Math.abs(Math.sin(Math.round(q.getX(0) * 4) * 1.7 + Math.round(q.getY(0) * 4) * 3.1 + Math.round(q.getZ(0) * 4) * 2.3)) * 97, du = s % 1, dv = role === "lomos" ? Math.floor(s % 6) / 6 : Math.floor(s % 4) / 4; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) + du, u.getY(i) + dv); } // (cada estantería, por otra parte de la lámina)
    if (role === "rack" || role === "rackTras" || role === "cartuchos" || LIBRE.has(role)) return this.hecho(`v:${role}:${bateria}${clase}`, () => { const l = lamina(role as LaminaId), m = new THREE.MeshStandardMaterial({ map: l.map, normalMap: l.normal, roughness: l.rough, metalness: l.metal, vertexColors: true, ...(l.emi ? { emissive: 0xffffff, emissiveMap: l.emi, emissiveIntensity: 1.5 } : {}) }); m.userData.dressed = true; return cuece(m, "vertice", this.c, 0.8, role === "rackTras" || LIBRE.has(role) || bateria === true ? false : bateria === "antes" ? "antes" : true); });
    if (role === "hielo") return this.hecho(`v:hielo${clase}`, () => { if (!g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); const m = new THREE.MeshStandardMaterial({ color: 0x86b8d2, roughness: 0.14, metalness: 0.05, vertexColors: true, transparent: true, opacity: 0.84, emissive: 0x0b2230 }); m.userData.dressed = true; return cuece(m, "vertice", this.c, 0.8, false); });
    if (role === "glass") return this.hecho(`v:glass${clase}`, () => { const m = newRoleMat("glass", 0, accent); m.color.setHex(0x8fa9ad); m.opacity = 0.13; return m; });
    const k = `${role}:${variante}:${accent}`, f = this.papeles.get(k) ?? this.papeles.set(k, newRoleMat(role as PropRole, variante, accent)).get(k)!, n = g.attributes.position.count, tipo = (f.userData.surf as { kind: string } | undefined)?.kind, luce = !tipo && f.emissive.getHex() !== 0;
    if (!tipo && !luce) return this.hecho(`v:${role}:${variante}${clase}`, () => { const m = newRoleMat(role as PropRole, variante, accent); m.vertexColors = true; return cuece(m, "vertice", this.c, 0.8, false); });
    const metal = role === "metal" ? 0.25 : role === "steel" ? 0.5 : f.metalness, c = propio ? new THREE.Color(propio[1]) : f.color.clone(), a = new Float32Array(n * 4); if (role === "concrete") c.multiply(new THREE.Color(0.62, 0.64, 0.68));
    if (!g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); const col = g.attributes.color; for (let i = 0; i < n; i++) col.setXYZ(i, col.getX(i) * c.r, col.getY(i) * c.g, col.getZ(i) * c.b);
    const v = luce ? [f.emissive.r * f.emissiveIntensity, f.emissive.g * f.emissiveIntensity, f.emissive.b * f.emissiveIntensity, bateria === "antes" ? 2 : bateria ? 0 : 1] : [f.roughness, metal, 0, 0]; for (let i = 0; i < n * 4; i++) a[i] = v[i & 3]; g.setAttribute("acab", new THREE.BufferAttribute(a, 4));
    if (luce) return this.hecho(`v:luce:${f.emissiveMap ? "pantalla" : "liso"}${clase}`, () => cuece(new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveMap: f.emissiveMap, roughness: f.roughness, metalness: f.metalness, vertexColors: true }), "vertice", this.c, 0.8, false, "emi"));
    return this.hecho(`v:tex:${tipo}${clase}`, () => { const m = newRoleMat(role as PropRole, variante, accent); m.color.setHex(0xffffff); m.roughness = m.metalness = 1; m.vertexColors = true; return cuece(m, "vertice", this.c, 0.8, false, "acab"); });
  }
  private readonly papeles = new Map<string, THREE.MeshStandardMaterial>();
  private hecho(k: string, hace: () => THREE.MeshStandardMaterial) { return this.hechos.get(k) ?? this.hechos.set(k, hace()).get(k)!; }
}
/** Láminas de papel y madera: sin luz propia. */
const LIBRE = new Set(["lomos", "gavetas", "carpetas"]);
/** Colores propios de los niveles sobre un acabado que ya existe: [acabado, color]. */
const PROPIOS: Record<string, readonly [PropRole, number]> = { corteza: ["wood", 0x6b5e50], tierra: ["concrete", 0x4a3c30], hoja: ["concrete", 0x77663f], carton: ["concrete", 0xb08a58], cartonO: ["concrete", 0x8c6a42], hielo: ["white", 0xb4d2e2], laton: ["steel", 0xb08a48], nogal: ["white", 0x5c3a26], esmalte: ["white", 0x64786c], granate: ["cloth", 0x6a2a24], pizarra: ["cloth", 0x3c4c58], roble: ["white", 0x8c6844] };
export const tileDe = (role: string, base: (r: PropRole) => number) => PROPIOS[role] ? base(PROPIOS[role][0]) : (role === "rack" || role === "rackTras" || role === "cartuchos" || LIBRE.has(role) ? METROS.rack[0] : base(role as PropRole));
export { projectUV };
