// El agua de los niveles a mano: balsas y salas que se llenan y se vacían. La cuenta (niveles, fases, hondura) es pura; lo que se ve
// es una lámina con reflejos de las lámparas de la sala y un tinte en todo lo que queda debajo (lo pone materiales.ts).
import * as THREE from "three";
import type { Balsa, Lampara } from "../../data/niveles/tipos";

/** Hasta aquí se vadea; más hondo cubre: ni se pisa por gusto ni pasan los enemigos. */
export const VADO = 1.15;
/** A esta hondura cubre la cabeza (ojos a 1,6 m). */
export const CUBRE = 1.5;
/** Lo que frena el agua al andar (1 = nada). */
export const frenoAgua = (hondo: number) => 1 - 0.5 * Math.max(0, Math.min(1, (hondo - 0.2) / 0.9));

/** Nivel de cada balsa en el tiempo: una lista de fases [altura, segundos] que se recorren en orden. */
export class Aguas {
  readonly y: number[]; private readonly plan: { fases: [number, number][]; i: number; t: number; de: number }[];
  constructor(readonly l: readonly Balsa[]) { this.y = l.map((b) => b.y); this.plan = l.map((b) => ({ fases: [], i: 0, t: 0, de: b.y })); }
  private k(id: string) { const i = this.l.findIndex((b) => b.id === id); if (i < 0) throw new Error(`balsa «${id}»`); return i; }
  fases(id: string, f: readonly (readonly [number, number])[]) { const i = this.k(id); this.plan[i] = { fases: f.map(([y, s]) => [y, s]), i: 0, t: 0, de: this.y[i] }; }
  pon(id: string, y: number) { this.y[this.k(id)] = y; }
  sube(id: string) { const i = this.k(id), p = this.plan[i], f = p.fases[p.i]; return !!f && f[0] > this.y[i] + 0.01; }
  /** Avanza. Devuelve si algo se ha movido. */
  tick(dt: number): boolean {
    let mueve = false; this.plan.forEach((p, i) => {
      let q = dt; while (q > 0 && p.i < p.fases.length) { const [y, s] = p.fases[p.i], r = Math.min(q, s - p.t); p.t += r; q -= r; const k = s > 0 ? Math.min(1, p.t / s) : 1, v = p.de + (y - p.de) * k; if (v !== this.y[i]) { this.y[i] = v; mueve = true; } if (p.t >= s - 1e-6) { p.i++; p.t = 0; p.de = y; } else break; }
    }); return mueve;
  }
  /** Metros de agua sobre un suelo a la altura `y` (0 = seco). */
  hondo(x: number, y: number, z: number): number { let m = 0; this.l.forEach((b, i) => { if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > b.fondo - 0.6 && this.y[i] > b.fondo + 0.02) m = Math.max(m, this.y[i] - y); }); return m; }
  /** ¿Hay agua por encima de este punto? */
  dentro(x: number, y: number, z: number): boolean { return this.l.some((b, i) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > b.fondo - 0.6 && y < this.y[i]); }
}

/** Lámina de agua de una balsa: ondas, reflejo de sus lámparas y más opaca de lejos. Se coloca en y = 0 local y se mueve en altura. */
export function lamina(b: Balsa, lamparas: readonly Lampara[], uT: { value: number }): THREE.Mesh {
  const luces = lamparas.filter((l) => l.zona === b.zona && l.x > b.x0 - 6 && l.x < b.x1 + 6 && l.z > b.z0 - 6 && l.z < b.z1 + 6 && !l.oculta && l.estado !== "dead").sort((p, q) => q.k - p.k).slice(0, 6), P: THREE.Vector3[] = [], C: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) { const l = luces[i]; P.push(l ? new THREE.Vector3(l.x, l.y - (l.cuelga ?? 0), l.z) : new THREE.Vector3(0, -99, 0)); const c = new THREE.Color(l?.color ?? 0); C.push(new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(l ? Math.min(1.4, l.k) : 0)); }
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTa: uT, uP: { value: P }, uC: { value: C }, uTono: { value: new THREE.Color(b.color ?? 0x0b2638) }, uOrigen: { value: new THREE.Vector3() } },
    vertexShader: "varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}",
    fragmentShader: `varying vec3 vW; uniform float uTa; uniform vec3 uP[6]; uniform vec3 uC[6]; uniform vec3 uTono; uniform vec3 uOrigen;
      #include <fog_pars_fragment>
      vec2 onda(vec2 p, vec2 d, float k, float v, float a){ float f = dot(p, d) * k + uTa * v; return d * cos(f) * a; }
      void main(){
        vec2 p = vW.xz, q = p + vec2(sin(p.y * 0.9 + uTa * 0.5), cos(p.x * 0.8 - uTa * 0.4)) * 0.35;
        vec2 g = onda(q, vec2(0.8, 0.6), 2.3, 1.3, 0.035) + onda(q, vec2(-0.5, 0.86), 3.7, 1.9, 0.026) + onda(q, vec2(0.2, -0.98), 6.1, 2.7, 0.017) + onda(q, vec2(-0.96, 0.28), 11.3, 3.6, 0.011);
        float arriba = cameraPosition.y > vW.y ? 1.0 : -1.0; vec3 N = normalize(vec3(-g.x, arriba, -g.y)), V = normalize(cameraPosition - vW), R = reflect(-V, N);
        float f = 0.06 + 0.94 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0); vec3 luz = vec3(0.0), amb = vec3(0.0);
        for (int i = 0; i < 6; i++) { vec3 D = uP[i] + uOrigen - vW; float d2 = dot(D, D); vec3 L = D / sqrt(d2); float s = max(dot(R, L), 0.0); luz += uC[i] * (pow(s, 420.0) * 3.2 + pow(s, 38.0) * 0.22); amb += uC[i] / (1.0 + d2 * 0.045); }
        vec3 col = uTono * (0.35 + amb * 0.9) + (amb * 0.16 + 0.012) * f + luz * (0.25 + f);
        gl_FragColor = vec4(col, clamp(mix(0.5, 0.96, f) + dot(luz, vec3(0.3)), 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(b.x1 - b.x0, b.z1 - b.z0).rotateX(-Math.PI / 2).translate((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2), m); o.userData.noMerge = o.userData.noBlock = o.userData.dressed = true; o.renderOrder = 3; o.name = `agua:${b.id}`; return o;
}
