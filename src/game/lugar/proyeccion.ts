// Lo que enseña un proyector (etapa 3, nivel 5): la sala como era, hecha de luz ámbar. Mientras se cumple su marca se ve, se pisa y para
// las balas; al apagarse, desaparece y lo que haya encima se cae. Los suelos proyectados entran en la red de caminos y se cierran al apagarse.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Nivel, Proyeccion } from "../../data/niveles/tipos";
import { secretSound } from "../audio";
import type { PropPart } from "../props/catalog";
import { B, range } from "../props/detail";
import { choquesDe, piezasDe } from "./cajas";
import type { Montaje } from "./obra";
import type { Caja } from "./planta";

const CANTO = 0.2;
/** Suelos que un proyector puede poner (para la red de caminos: se cuentan siempre y luego se cierran los apagados). */
export const suelosProyectados = (n: Nivel): Caja[] => (n.proyecciones ?? []).flatMap((p) => p.suelos.map((s) => ({ x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, y0: s.y - CANTO, y1: s.y })));
/** ¿Es este punto el suelo de algo que ahora está apagado? */
export const apagado = (l: readonly Proyeccion[], tiene: (m: string) => boolean, x: number, y: number, z: number) => l.some((p) => !tiene(p.con) && p.suelos.some((s) => Math.abs(s.y - y) < 0.05 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1));
/** Entablado de un suelo, con su canto y dos largueros. */
const tablas = (s: Proyeccion["suelos"][number]): PropPart[] => { const w = s.x1 - s.x0, d = s.z1 - s.z0, x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, a = w > d, L = a ? w : d, n = Math.max(1, Math.round(L / 0.42)), k = L / n; return [...range(n).map((i) => B("wood", a ? k - 0.03 : w, 0.07, a ? d : k - 0.03, a ? s.x0 + (i + 0.5) * k : x, s.y - 0.035, a ? z : s.z0 + (i + 0.5) * k, undefined, 0)), ...[-1, 1].map((q) => B("wood", a ? w : 0.12, 0.13, a ? 0.12 : d, a ? x : x + q * (w / 2 - 0.12), s.y - 0.135, a ? z + q * (d / 2 - 0.12) : z, undefined, 0))]; };

/** Luz ámbar con el dibujo y el tono de la pieza de verdad: lo claro brilla y lo oscuro casi se transparenta. */
const luz = (uK: THREE.IUniform<number>, uT: THREE.IUniform<number>, map: THREE.Texture | null, pinta: boolean) => new THREE.ShaderMaterial({
  uniforms: { uK, uT, uMap: { value: map } }, defines: { ...(map ? { LAMINA: 1 } : {}), ...(pinta ? { PINTA: 1 } : {}) }, transparent: true,
  vertexShader: "varying vec3 vN; varying vec3 vP; varying vec2 vU; varying float vL;\n#ifdef PINTA\nattribute vec3 color;\n#endif\nvoid main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vU = uv; vL = 0.6;\n#ifdef PINTA\nvL = pow(clamp(dot(color, vec3(0.3, 0.5, 0.2)), 0.0, 1.0), 0.42);\n#endif\nvN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }",
  fragmentShader: "uniform float uK; uniform float uT; uniform sampler2D uMap; varying vec3 vN; varying vec3 vP; varying vec2 vU; varying float vL; void main() { vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float d = 0.5 + 0.5 * dot(n, normalize(vec3(0.35, 0.8, 0.45))), f = pow(1.0 - abs(dot(n, v)), 2.5), l = vL;\n#ifdef LAMINA\nl *= 0.35 + 1.0 * pow(clamp(dot(texture2D(uMap, vU).rgb, vec3(0.3, 0.5, 0.2)), 0.0, 1.0), 0.6);\n#endif\nfloat b = l * (0.35 + 0.65 * d); vec3 c = mix(vec3(0.085, 0.032, 0.010), vec3(0.92, 0.56, 0.23), clamp(b * 1.05, 0.0, 1.0)); c += vec3(1.0, 0.66, 0.30) * f * 0.35; c *= 0.93 + 0.07 * sin(vP.y * 60.0 - uT * 5.0); float grano = fract(sin(dot(floor(vP.xy * 26.0 + vP.z * 19.0), vec2(12.98, 78.23)) + floor(uT * 9.0)) * 43758.5); if (grano > uK * 1.3) discard; gl_FragColor = vec4(c, clamp(0.5 + 0.4 * b + 0.3 * f, 0.0, 0.94)); }",
});
export interface MundoProyecta { n: Nivel; O: THREE.Vector3; m: Montaje; tiene(m: string): boolean; zg(z: string): THREE.Group; caja(c: Caja): THREE.Box3; molde(g: THREE.BufferGeometry, s: string): THREE.Mesh; geo(c: Caja): THREE.BufferGeometry; cambia(): void }
const LEJOS = -900;
export class ProyeccionMontada {
  readonly g = new THREE.Group(); private readonly uK = { value: 0 }; private readonly uT = { value: 0 }; private readonly telas = new Map<THREE.Material, THREE.Material>(); private readonly cajas: { b: THREE.Box3; c: Caja; puesta: boolean }[] = []; private readonly moldes: THREE.Mesh[] = []; private readonly haz: THREE.Mesh; private on = false; private k = 0; private t = 0;
  constructor(readonly p: Proyeccion, private readonly s: MundoProyecta) {
    const q = piezasDe({ ...s.n, muebles: p.muebles ?? [] }, s.m.obra), z = s.zg(p.zona), pon = (partes: PropPart[], x: number, y: number, zz: number, giro: number) => { const u = s.m.suelta(partes, x, y, zz, giro); u.traverse((o) => { if ((o as THREE.Mesh).isMesh) { const h = o as THREE.Mesh, a = h.material as THREE.MeshStandardMaterial, pinta = !!h.geometry.attributes.color && h.geometry.attributes.color.itemSize === 3; h.material = this.telas.get(a) ?? this.telas.set(a, luz(this.uK, this.uT, h.geometry.attributes.uv ? a.map : null, pinta)).get(a)!; o.castShadow = o.receiveShadow = false; } }); this.g.add(u); };
    for (const e of q) pon([...e.partes], e.m.x, e.m.y ?? 0, e.m.z, e.m.giro ?? 0); if (p.suelos.length) { const a = p.suelos[0]; pon(p.suelos.flatMap(tablas).map((e) => ({ ...e, x: e.x - a.x0, y: e.y - a.y, z: e.z - a.z0 })), a.x0, a.y, a.z0, 0); }
    this.g.userData.noMerge = this.g.userData.noBlock = true; this.g.visible = false; z.add(this.g);
    for (const c of [...choquesDe(q).map((r) => r.c), ...p.suelos.map((e) => ({ x0: e.x0, x1: e.x1, z0: e.z0, z1: e.z1, y0: e.y - CANTO, y1: e.y }))]) { const b = s.caja(c); this.cajas.push({ b, c, puesta: true }); } this.moldes.push(s.molde(mergeGeometries(this.cajas.map((e) => s.geo(e.c)))!, "madera")); for (const c of this.cajas) this.quita(c); this.moldes.forEach((m) => this.mueve(m, false));
    const a = new THREE.Vector3(...(p.foco as [number, number, number])), h = new THREE.Vector3(...(p.hacia as [number, number, number])), d = h.clone().sub(a), L = d.length(), cono = new THREE.CylinderGeometry(L * 0.3, 0.05, L, 28, 1, true).translate(0, L / 2, 0);
    this.haz = new THREE.Mesh(cono, new THREE.MeshBasicMaterial({ color: 0xffb45c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.haz.position.copy(a); this.haz.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); this.haz.userData.noMerge = this.haz.userData.noBlock = true; this.haz.visible = false; this.haz.renderOrder = 4; z.add(this.haz);
  }
  private quita(c: { b: THREE.Box3; puesta: boolean }) { if (!c.puesta) return; c.puesta = false; c.b.min.y += LEJOS; c.b.max.y += LEJOS; }
  private mueve(m: THREE.Mesh, si: boolean) { m.position.y = this.s.O.y + (si ? 0 : LEJOS); m.updateMatrixWorld(); }
  /** ¿Hay ahora un mueble proyectado encima de este punto del suelo? */
  tapa(x: number, y: number, z: number) { return this.on && this.cajas.slice(0, this.cajas.length - this.p.suelos.length).some(({ c }) => y < c.y1 - 0.3 && y + 1.6 > c.y0 && x > c.x0 - 0.35 && x < c.x1 + 0.35 && z > c.z0 - 0.35 && z < c.z1 + 0.35); }
  update(dt: number, yo: THREE.Vector3) {
    const { s, p } = this, si = s.tiene(p.con), O = s.O; this.t += dt; if (si !== this.on) { this.on = si; this.g.visible = true; secretSound(si ? "trigger" : "stop", 2 + Math.hypot(yo.x - O.x - p.foco[0], yo.z - O.z - p.foco[2]) * 0.5); this.moldes.forEach((m) => this.mueve(m, si)); if (!si) this.cajas.forEach((c) => this.quita(c)); s.cambia(); }
    this.k += ((si ? 1 : 0) - this.k) * Math.min(1, dt * 5); if (!si && this.k < 0.02) { this.g.visible = this.haz.visible = false; return; }
    if (si) for (const c of this.cajas) if (!c.puesta) { const { c: q } = c, dentro = yo.x - O.x > q.x0 - 0.36 && yo.x - O.x < q.x1 + 0.36 && yo.z - O.z > q.z0 - 0.36 && yo.z - O.z < q.z1 + 0.36 && yo.y < q.y1 - 0.02 && yo.y + 1.75 > q.y0; if (!dentro) { c.puesta = true; c.b.min.y -= LEJOS; c.b.max.y -= LEJOS; } } // (a quien esté dentro no lo encierra: espera a que salga)
    const tiembla = 0.93 + 0.07 * Math.sin(this.t * 23) * Math.sin(this.t * 7.3); this.uK.value = this.k * tiembla; this.uT.value = this.t; this.haz.visible = true; (this.haz.material as THREE.MeshBasicMaterial).opacity = 0.045 * this.k * tiembla;
  }
}
