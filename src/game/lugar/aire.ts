// Corrientes de aire (2-7). Una corriente llena una caja y empuja a quien esté dentro: hacia un lado (quieta o a rachas, con aviso) o hacia
// arriba, que sube hasta su boca y deja flotando ahí. Detrás de algo más alto que la cintura no empuja. El humo llena otra caja, tapa la vista
// a los dos bandos y se va cuando el tiro se lo lleva. `Soplo` es la cuenta pura (se prueba sin pantalla); `AireMontado` lo enseña.
import * as THREE from "three";
import type { Corriente, Humo } from "../../data/niveles/tipos";
import { audio, cueOut, gateSound } from "../audio";
import type { Dummy } from "../dummies";
import type { Montaje } from "./obra";
import type { Caja } from "./planta";
import { NORMAL } from "./planta";
import * as F from "./piezasfundicion";

const suave = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };
/** Cuánto por debajo de su boca deja de subir. */ const FRENA = 1.4;
export class Soplo {
  /** 0 = parada, 1 = a todo tiro. */ k = 0; /** Segundos dentro de la vuelta de rachas. */ t = 0; avisa = false;
  constructor(readonly c: Corriente) {}
  /** Avanza; devuelve si acaba de empezar un aviso o una racha. */
  tick(dt: number, tiene: (m: string) => boolean): "aviso" | "racha" | null {
    const { c } = this, on = (!c.con || tiene(c.con)) && !(c.sin && tiene(c.sin)), r = c.rachas; let quiere = on ? 1 : 0, pasa: "aviso" | "racha" | null = null;
    if (r) { if (!on) { this.t = 0; this.avisa = false; } else { const T = r.calma + r.aviso + r.dura, a = this.t, b = (this.t = (a + dt) % T); quiere = b > r.calma + r.aviso ? 1 : 0; this.avisa = b > r.calma && !quiere; if (a <= r.calma && b > r.calma) pasa = "aviso"; else if (a <= r.calma + r.aviso && b > r.calma + r.aviso) pasa = "racha"; } }
    this.k = Math.max(0, Math.min(1, this.k + (quiere > this.k ? dt / (r ? 0.45 : 1.4) : quiere < this.k ? -dt / (r ? 0.6 : 1.2) : 0))); return pasa;
  }
  dentro(x: number, y: number, z: number) { const { c } = this; return x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1 && y > c.y0 - 0.3 && y < c.y1 + (c.hacia === "arriba" ? 1.2 : 0); }
  /** Metros por segundo que lleva a quien esté en (x, y, z). */
  empuja(x: number, y: number, z: number): [number, number, number] | null {
    if (this.k < 0.02 || !this.dentro(x, y, z)) return null; const { c } = this, v = c.v * suave(this.k);
    if (c.hacia === "arriba") return [0, v * Math.max(-0.35, Math.min(1, (c.y1 - y) / FRENA)), 0]; const [dx, dz] = NORMAL[c.hacia]; return [dx * v, 0, dz * v];
  }
}
/** ¿Hay algo que pare el viento? Algo que pase de la cintura a menos de `L` metros por el lado del que viene. */
export function abrigo(cajas: readonly Caja[], hacia: Corriente["hacia"], x: number, y: number, z: number, L = 3.2): boolean {
  if (hacia === "arriba") return false; const [dx, dz] = NORMAL[hacia], w = 0.15, x0 = Math.min(x, x - dx * L) - (dx ? 0 : w), x1 = Math.max(x, x - dx * L) + (dx ? 0 : w), z0 = Math.min(z, z - dz * L) - (dz ? 0 : w), z1 = Math.max(z, z - dz * L) + (dz ? 0 : w);
  return cajas.some((c) => c.y0 < y + 0.6 && c.y1 > y + 0.95 && c.x0 < x1 && c.x1 > x0 && c.z0 < z1 && c.z1 > z0);
}

export interface MundoAire { O: THREE.Vector3; m: Montaje; tiene(m: string): boolean; zg(z: string): THREE.Group; gente(): Dummy[]; cabe(p: THREE.Vector3, dx: number, dz: number): boolean; /** Lleva hacia arriba a quien juega. */ sube(v: number, dt: number): void }
interface Rama { s: Soplo; hilos: THREE.Mesh; mat: THREE.ShaderMaterial; aspas: THREE.Object3D; giro: number; luz: THREE.MeshBasicMaterial; mangas: THREE.Object3D[][] }
interface Nube { h: Humo; k: number; mat: THREE.ShaderMaterial; m: THREE.Mesh }
export class AireMontado {
  readonly ramas: Rama[] = []; readonly nubes: Nube[] = []; private t = 0; private viento: { g: GainNode; f: BiquadFilterNode; fin(): void } | null = null; private readonly cajas: Caja[]; private sirena = 0;
  constructor(corrientes: readonly Corriente[], humos: readonly Humo[], private readonly s: MundoAire) {
    this.cajas = s.m.cajas.map((q) => q.c); const mia = (z: string, o: THREE.Mesh) => { o.userData.noMerge = o.userData.noBlock = true; o.raycast = () => {}; s.zg(z).add(o); return o; };
    for (const c of corrientes) {
      const up = c.hacia === "arriba", [dx, dz] = up ? [0, 0] : NORMAL[c.hacia as "n"], V = (c.x1 - c.x0) * (c.y1 - c.y0) * (c.z1 - c.z0), n = Math.round(Math.max(40, Math.min(260, V * (up ? 0.22 : 0.05))));
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uA: { value: new THREE.Vector3(c.x0, c.y0, c.z0) }, uL: { value: new THREE.Vector3(c.x1 - c.x0, c.y1 - c.y0 + (up ? 0.6 : 0), c.z1 - c.z0) }, uD: { value: new THREE.Vector3(dx, up ? 1 : 0, dz) } },
        vertexShader: `attribute vec4 semilla; uniform float uT, uK; uniform vec3 uA, uL, uD; varying float vA; varying float vU;
          void main() { vec3 q = semilla.xyz * uL; float L = dot(uL, abs(uD)), u = fract(semilla.w + uT * (0.7 + 0.6 * semilla.x) / L), s = dot(uD, vec3(1.0)); q = mix(q, vec3(s > 0.0 ? u * L : (1.0 - u) * L), abs(uD));
            q += (vec3(1.0) - abs(uD)) * 0.22 * vec3(sin(uT * 0.6 + semilla.w * 40.0), sin(uT * 0.8 + semilla.x * 30.0), cos(uT * 0.7 + semilla.z * 50.0));
            vec4 w = modelMatrix * vec4(uA + q, 1.0); vec3 lado = normalize(cross(uD, cameraPosition - w.xyz) + 1e-4); float d = distance(cameraPosition, w.xyz);
            w.xyz += uD * position.y * (0.5 + 1.1 * semilla.z) * uK + lado * position.x * (0.006 + d * 0.0011); vA = uK * smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.9, u) * smoothstep(0.5, 2.0, d) * (0.35 + 0.65 * semilla.y); vU = position.y; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `varying float vA; varying float vU; void main() { gl_FragColor = vec4(vec3(0.62, 0.66, 0.68), vA * (1.0 - abs(vU) * 2.0) * 0.55); }` });
      const g = new THREE.InstancedBufferGeometry(); g.index = QUAD.index; g.attributes.position = QUAD.attributes.position; g.instanceCount = n; const a = new Float32Array(n * 4); let r = 7919 + n; for (let i = 0; i < n * 4; i++) { r = (r * 16807) % 2147483647; a[i] = r / 2147483647; } g.setAttribute("semilla", new THREE.InstancedBufferAttribute(a, 4));
      const hilos = mia(c.zona, new THREE.Mesh(g, mat)); hilos.frustumCulled = false; hilos.renderOrder = 4;
      // El ventilador del que sale: en el suelo si sube, en la pared de la que viene si empuja. Si gira, hay corriente.
      const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, R = c.boca ?? Math.min(up ? Math.min(c.x1 - c.x0, c.z1 - c.z0) / 2 - 0.25 : (c.y1 - c.y0) / 2 - 0.2, 2.1), aspas = new THREE.Group(), luz = new THREE.MeshBasicMaterial({ color: 0x331a06 });
      const montado = new THREE.Group(); if (up) { montado.position.set(cx, c.y0, cz); montado.rotation.x = -Math.PI / 2; } else { montado.position.set(dx ? (dx > 0 ? c.x0 : c.x1) : cx, c.y0 + R + 0.25, dz ? (dz > 0 ? c.z0 : c.z1) : cz); montado.rotation.y = Math.atan2(dx, dz); }
      const marco = s.m.suelta(F.bocaAire(R), montado.position.x, montado.position.y, montado.position.z, 0, true, 0xffa030); marco.position.set(0, 0, 0); marco.rotation.set(0, 0, 0); const p = s.m.suelta(F.aspas(R), montado.position.x, montado.position.y, montado.position.z, 0, true); p.position.set(0, 0, 0); p.rotation.set(0, 0, 0); aspas.add(p); aspas.position.z = 0.02; montado.add(marco, aspas); if (c.boca !== 0) s.zg(c.zona).add(montado);
      if (c.rachas) for (const l of [-1, 1]) { const b = new THREE.Mesh(BOLA, luz); b.position.set(l * (R + 0.35), R * 0.7, 0.2); b.userData.noMerge = b.userData.noBlock = true; montado.add(b); }
      // Mangas de viento: caen en calma y se tienden con la racha
      const mangas = (c.manga ?? []).map(([x, y, zz]) => { s.zg(c.zona).add(s.m.suelta(F.palo(), x, y, zz, 0, true)); const l: THREE.Object3D[] = []; let de: THREE.Object3D = new THREE.Group(); de.position.set(x, y + 3.9, zz); de.rotation.y = Math.atan2(dx, dz); s.zg(c.zona).add(de); for (let i = 0; i < 5; i++) { const t = new THREE.Group(); t.position.z = i ? 0.34 : 0.05; const g = s.m.suelta(F.tramoManga(i), x, y + 3.9, zz, 0, true); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); t.add(g); de.add(t); de = t; l.push(t); } return l; });
      this.ramas.push({ s: new Soplo(c), hilos, mat, aspas, giro: 0, luz, mangas });
    }
    for (const h of humos) {
      const V = (h.x1 - h.x0) * (h.z1 - h.z0), n = Math.round(Math.max(14, Math.min(64, V / 11))), g = new THREE.InstancedBufferGeometry(); g.index = QUAD.index; g.attributes.position = QUAD.attributes.position; g.instanceCount = n; const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = (i * 0.754877) % 1; a[i * 4 + 1] = (i * 0.56984) % 1; a[i * 4 + 2] = (i * 0.341) % 1; a[i * 4 + 3] = (i * 0.618) % 1; } g.setAttribute("semilla", new THREE.InstancedBufferAttribute(a, 4));
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uA: { value: new THREE.Vector3(h.x0, h.y0, h.z0) }, uL: { value: new THREE.Vector3(h.x1 - h.x0, h.y1 - h.y0, h.z1 - h.z0) }, uC: { value: new THREE.Color(h.color ?? 0x5d5852) } },
        vertexShader: `attribute vec4 semilla; uniform float uT, uK; uniform vec3 uA, uL; varying vec2 vQ; varying float vA; varying float vS; varying float vH; varying vec3 vW;
          void main() { vec3 q = fract(vec3(semilla.x + uT * 0.006 * (1.0 + semilla.w), semilla.z, semilla.y)); vec3 e = smoothstep(vec3(0.0), vec3(0.12), q) * smoothstep(vec3(1.0), vec3(0.88), q); q.y = q.y * q.y; vec4 w = modelMatrix * vec4(uA + q * uL + vec3(0.0, (1.0 - uK) * 2.5, 0.0), 1.0); vec4 v = viewMatrix * w; float r = 2.6 + 2.2 * semilla.w;
            v.xy += position.xy * 2.0 * r; vQ = position.xy * 2.0; vec2 pl = position.xy * 2.0 * r; vW = w.xyz + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * pl.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * pl.y - (modelMatrix * vec4(uA, 1.0)).xyz; vS = semilla.w; vH = q.y; vA = uK * e.x * e.z * smoothstep(0.6, 4.5, -v.z); gl_Position = projectionMatrix * v; }`,
        fragmentShader: `varying vec2 vQ; varying float vA; varying float vS; varying float vH; varying vec3 vW; uniform vec3 uL; uniform float uT; uniform vec3 uC; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float r(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
          void main() { float d = 1.0 - dot(vQ, vQ); vec3 b = smoothstep(vec3(0.0), vec3(1.6, 0.9, 1.6), vW) * smoothstep(vec3(0.0), vec3(1.6, 1.2, 1.6), uL - vW); d *= b.x * b.y * b.z; if (d <= 0.0) discard; vec2 q = vQ * 1.7 + vS * 31.0 + vec2(uT * 0.05, -uT * 0.03); float n = r(q) * 0.6 + r(q * 2.3 + 9.0) * 0.4; gl_FragColor = vec4(uC * (0.62 + 0.5 * n + 0.35 * vH), vA * d * smoothstep(0.18, 0.75, n + d * 0.25) * 0.62);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }` });
      const m = mia(h.zona, new THREE.Mesh(g, mat)); m.frustumCulled = false; m.renderOrder = 5; this.nubes.push({ h, k: 0, mat, m });
    }
    for (const q of this.nubes) q.k = this.quiere(q.h) ? 1 : 0;
  }
  private quiere(h: Humo) { return (!h.con || this.s.tiene(h.con)) && !(h.sin && this.s.tiene(h.sin)); }
  /** Con humo de por medio no se ve a más de unos metros: (x, y, z) está dentro, o quien mira. */
  tapa(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    if (Math.hypot(ax - bx, az - bz) < 7.5) return false; const en = (h: Humo, x: number, y: number, z: number) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && y > h.y0 - 0.5 && y < h.y1; return this.nubes.some((q) => q.k > 0.5 && (en(q.h, ax, ay, az) || en(q.h, bx, by, bz)));
  }
  update(dt: number, p: THREE.Vector3) {
    const { s } = this, O = s.O, x = p.x - O.x, z = p.z - O.z; this.t += dt; let oye = 0, sube = 0;
    for (const r of this.ramas) {
      const { c } = r.s, f = r.s.tick(dt, (m) => s.tiene(m)), k = r.s.k, D = Math.hypot(Math.max(0, c.x0 - x, x - c.x1), Math.max(0, c.y0 - p.y - 1, p.y - c.y1), Math.max(0, c.z0 - z, z - c.z1));
      r.mat.uniforms.uT.value = (r.mat.uniforms.uT.value + dt * c.v * (0.25 + 0.75 * k) * 1.5) % 5000; r.mat.uniforms.uK.value = k; r.hilos.visible = k > 0.01; r.giro += dt * k * 13; r.aspas.rotation.z = r.giro % 6.2832;
      r.mangas.forEach((l, j) => l.forEach((t, i) => { const cae = i ? 0.1 : 1.15; t.rotation.x = cae * (1 - k) + k * 0.05 + (0.03 + 0.09 * k) * Math.sin(this.t * (2 + 9 * k) - i * 1.1 + j); t.rotation.y = (0.05 + 0.07 * k) * Math.sin(this.t * (1.3 + 5 * k) - i * 0.9 + j * 2); }));
      if (c.rachas) r.luz.color.setHex(0xff9a20).multiplyScalar((r.s.avisa && Math.sin(this.t * 16) > 0) || (k > 0.3 && !r.s.avisa) ? 2.6 : 0.14);
      if (f === "aviso" && D < 26) { this.sirena = 0; gateSound("unlock", 3 + D * 0.4); } if (f === "racha" && D < 26) gateSound("slam", 9 + D * 0.4); if (r.s.avisa && D < 26 && (this.sirena -= dt) <= 0) { this.sirena = 0.5; gateSound("unlock", 4 + D * 0.4); }
      oye = Math.max(oye, k * Math.max(0, 1 - D / 18)); if (!dt) continue;
      const w = r.s.empuja(x, p.y, z); if (w) { if (c.hacia === "arriba") { s.sube(w[1], dt); sube = 1; } else if (!abrigo(this.cajas, c.hacia, x, p.y, z) && s.cabe(p, w[0] * dt, w[2] * dt)) { p.x += w[0] * dt; p.z += w[2] * dt; } }
      if (k > 0.1 && c.hacia !== "arriba") for (const d of s.gente()) { const q = d.group.position, e = r.s.empuja(q.x - O.x, q.y, q.z - O.z); if (!e || d.kind.boss || abrigo(this.cajas, c.hacia, q.x - O.x, q.y, q.z - O.z)) continue; const m = (d.kind.fly ? 1 : 0.55) * dt; if (s.cabe(q, e[0] * m, e[2] * m)) { q.x += e[0] * m; q.z += e[2] * m; } }
    }
    for (const q of this.nubes) { q.k = Math.max(0, Math.min(1, q.k + (this.quiere(q.h) ? dt / 5 : -dt / 2.6))); q.mat.uniforms.uK.value = suave(q.k); q.mat.uniforms.uT.value = this.t % 4000; q.m.visible = q.k > 0.01; }
    this.suena(oye, sube);
  }
  /** Viento: ruido grave que se aclara dentro de la corriente. */
  private suena(v: number, dentro: number) {
    if (v <= 0.01 && !this.viento) return; try {
      const a = audio(), n = a.currentTime; if (!this.viento) { const g = a.createGain(), b = a.createBuffer(1, a.sampleRate * 3, a.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.93 + (Math.random() * 2 - 1) * 0.07; d[i] = l * 3.2; } const s = a.createBufferSource(); s.buffer = b; s.loop = true; const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 300; f.Q.value = 0.5; s.connect(f); f.connect(g); g.gain.value = 0; g.connect(cueOut()); s.start(); this.viento = { g, f, fin: () => { s.stop(); g.disconnect(); } }; }
      this.viento.g.gain.setTargetAtTime(v * 0.6, n, 0.2); this.viento.f.frequency.setTargetAtTime(230 + 340 * v + 380 * dentro + 60 * Math.sin(this.t * 1.3), n, 0.2);
    } catch { /* sin audio */ }
  }
  quita() { try { this.viento?.fin(); } catch { /* ya parado */ } this.viento = null; }
}
const QUAD = new THREE.PlaneGeometry(1, 1), BOLA = new THREE.SphereGeometry(0.13, 12, 8);
