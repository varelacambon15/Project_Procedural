// Mallas de luminaires.ts. Todas las luminarias de un mapa salen en tres mallas de sombreado propio, sin luces reales: lo que luce
// (difusores, tubos, cúpulas), la luz pintada (multiplica lo que hay debajo: el suelo se aclara con su textura, no se cubre) y los
// halos (aditivos). Las carcasas van por material, así `mergeStatic` las funde con lo demás. Titubeo, balizas y noche se hacen con
// atributos y uniformes: nada de mallas sueltas por lámpara.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fixture, floorFall, POOL_R, poolAmp, poolHalf, wallAmp, wallFall, WALL_S, WALL_T, type Fixture, type Lens, type LumKind, type LumOpt, type LumState } from "./luminaires";
import type { PropRole } from "./props/catalog";
import { roleMat, roleTile } from "./props/mesh";
import { partsByRole, propShape } from "./props/shapes";
import { settings } from "./settings";
import { liftMat } from "./surfmesh";

/** Triángulos sueltos de lo que luce: posición y brillo por vértice. */
function lensTris(l: Lens, low: boolean): { p: number[]; e: number[]; spin: boolean; c?: number } {
  const p: number[] = [], e: number[] = [], h = l.h ?? 0;
  const grid = (nu: number, nv: number, f: (i: number, j: number) => [number, number, number, number]) => { for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const q = f(i + a, j + b); p.push(q[0], q[1], q[2]); e.push(q[3]); } };
  const ring = (n: number, i: number) => { const a = (i * Math.PI * 2) / n; return [Math.cos(a), Math.sin(a)]; };
  if (l.s === "plate") { const cut = [-0.5, -0.32, 0.32, 0.5]; if (low && l.d < 0.2) grid(3, 1, (i, j) => [cut[i] * l.w, 0, (j - 0.5) * l.d, i % 3 ? l.e : l.edge]); else grid(3, 3, (i, j) => [cut[i] * l.w, 0, cut[j] * l.d, i % 3 && j % 3 ? l.e : l.edge]); }
  else if (l.s === "tube") { const n = low ? 4 : 7, cut = [-0.5, -0.4, 0.4, 0.5]; grid(3, n, (i, j) => { const [a, b] = ring(n, j); return [cut[i] * l.w, a * l.d, b * l.d, i % 3 ? l.e : l.edge]; }); }
  else if (l.s === "cone") { const n = low ? 9 : 16; grid(n, 1, (i, j) => { const [a, b] = ring(n, i), r = j ? l.d : l.w; return [a * r, j ? -h / 2 : h / 2, b * r, j ? l.edge : l.e]; }); }
  else { const n = low ? 6 : 10, m = low ? 2 : 3; grid(n, m, (i, j) => { const [a, b] = ring(n, i), t = (j / m) * Math.PI / 2; return [a * Math.cos(t) * l.w, -Math.sin(t) * h, b * Math.cos(t) * l.w, l.edge + ((l.e - l.edge) * j) / m]; }); }
  if (l.rot) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...l.rot)), v = new THREE.Vector3(); for (let i = 0; i < p.length; i += 3) { v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(m); p[i] = v.x; p[i + 1] = v.y; p[i + 2] = v.z; } }
  for (let i = 0; i < p.length; i += 3) { p[i] += l.x; p[i + 1] += l.y; p[i + 2] += l.z; }
  return { p, e, spin: !!l.spin, c: l.c };
}
interface Built { f: Fixture; body: Map<PropRole, THREE.BufferGeometry>; lens: ReturnType<typeof lensTris>[] }
const built = new Map<string, Built>();
/** Tipo ya montado (se calcula una vez por medida y se reutiliza). */
export function buildFixture(kind: LumKind, opt: LumOpt = {}): Built {
  const key = `${kind}|${JSON.stringify(opt)}`; let b = built.get(key);
  if (!b) { const f = fixture(kind, opt); const was = propShape.low; propShape.low ||= !!opt.low; b = { f, body: partsByRole(f.parts, roleTile, false), lens: f.lens.map((l) => lensTris(l, !!opt.low)) }; propShape.low = was; built.set(key, b); }
  return b;
}
/** Triángulos de una luminaria: carcasa y lo que luce. */
export const fixtureTris = (kind: LumKind, opt: LumOpt = {}): number => { const b = buildFixture(kind, opt); return [...b.body.values()].reduce((a, g) => a + g.attributes.position.count / 3, 0) + b.lens.reduce((a, l) => a + l.p.length / 9, 0); };

/** Lámina 2×2 con las caídas de luz calculadas, no dibujadas: charco de suelo, mancha de pared, halo y haz de baliza. */
let sheet: THREE.DataTexture | null = null;
function lightSheet(): THREE.DataTexture {
  if (sheet) return sheet; const S = 128, d = new Uint8Array(S * S * 16), put = (cx: number, cy: number, f: (u: number, v: number) => number) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = Math.round(255 * Math.min(1, Math.max(0, f((x + 0.5) / S, (y + 0.5) / S))) ** (1 / 2.2)), i = ((cy * S + y) * S * 2 + cx * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = k; d[i + 3] = 255; } };
  put(0, 0, (u, v) => floorFall(Math.hypot(u - 0.5, v - 0.5) * 2 * POOL_R)); put(1, 0, (u, v) => wallFall((u - 0.5) * 2 * WALL_T, v * WALL_S));
  put(0, 1, (u, v) => { const r = Math.hypot(u - 0.5, v - 0.5) * 2; return r >= 1 ? 0 : ((Math.exp(-r * r * 5) * 0.55 + Math.exp(-r * 9) * 0.45) * (1 - r * r) ** 2); });
  put(1, 1, (u, v) => (1 - v) ** 2 * Math.exp(-(((u - 0.5) / (0.05 + v * 0.32)) ** 2) * 2) * Math.min(1, v * 14) * (Math.abs(u - 0.5) > 0.46 ? 0 : 1));
  sheet = new THREE.DataTexture(d, S * 2, S * 2); sheet.minFilter = sheet.magFilter = THREE.LinearFilter; sheet.needsUpdate = true; return sheet;
}
const CELL = { floor: [0, 0], wall: [0.5, 0], halo: [0, 0.5], beam: [0.5, 0.5] } as const;

// aAnim: x = 0 fija, 1 titubea, 2 baliza, 3 haz que gira · y = fase · z = sala (uOn dice si está sellada) + 16 × tanda (uTanda: cuánto luce cada tanda del lote)
const ANIM = /* glsl */`
  uniform float uTime, uSteady, uOn[16], uTanda[24]; attribute vec3 aAnim; varying float vK;
  float lumT() {
    if (aAnim.x < 0.5) return 1.0;
    if (aAnim.x < 1.5) { if (uSteady > 0.5) return 0.85; float c = fract(uTime * 0.21 + aAnim.y); if (c > 0.14) return 1.0; float x = c / 0.14, s = sin(x * 6.28318); return 1.0 - 0.5 * s * s * (x < 0.5 ? 1.0 : 0.7); }
    float on = uOn[int(mod(aAnim.z, 16.0))];
    if (aAnim.x > 2.5) return on * (uSteady > 0.5 ? 0.5 : 1.0);
    float sw = uSteady > 0.5 ? 0.45 : pow(abs(cos(uTime * 2.6 + aAnim.y)), 5.0);
    #ifdef LENS
      return mix(0.42, 0.75 + 0.75 * sw, on);
    #else
      return on * (0.12 + 0.88 * sw);
    #endif
  }
  float lumK() { return lumT() * uTanda[int(aAnim.z / 16.0)]; }`;
const FOG = /* glsl */`
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogF = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #else
    float fogF = 0.0;
  #endif`;
type Mode = "lens" | "paint" | "halo";
function lumMat(mode: Mode, shared: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  const lens = mode === "lens", m = new THREE.ShaderMaterial({
    name: `lum_${mode}`, vertexColors: true, fog: true, side: THREE.DoubleSide, defines: { [mode.toUpperCase()]: "" },
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...shared, map: { value: lens ? null : lightSheet() } },
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      ${ANIM}
      varying vec3 vC; varying vec2 vUv2;
      #ifdef HALO
        attribute vec3 aOff;
      #endif
      void main() {
        vC = color; vK = lumK();
        #ifndef LENS
          vUv2 = uv;
        #endif
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        #ifdef HALO
          if (aAnim.x > 2.5) { float a = aAnim.y + (uSteady > 0.5 ? 0.0 : uTime * 2.6), c = cos(a), s = sin(a); mvPosition = modelViewMatrix * vec4(position + vec3(aOff.x * c + aOff.z * s, aOff.y, aOff.z * c - aOff.x * s) * step(0.01, vK), 1.0); }
          else mvPosition.xyz += vec3(aOff.xy, min(0.2, -mvPosition.z * 0.1)); // (siempre de cara a la cámara y un poco por delante de la carcasa)
        #endif
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform float uGain; uniform sampler2D map; varying vec3 vC; varying vec2 vUv2; varying float vK;
      void main() {
        ${FOG}
        #ifdef LENS
          gl_FragColor = vec4(vC * vK * uGain, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #ifdef USE_FOG
            gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(fogColor, 1.0)).rgb, fogF);
          #endif
        #else
          float t = pow(texture2D(map, vUv2).r, 2.2), direct = step(0.6, linearToOutputTexel(vec4(0.5)).r); // (calidad Baja: se escribe ya en sRGB)
          vec3 v = vC * t * vK * uGain * (1.0 - fogF);
          #ifdef PAINT
            gl_FragColor = vec4(mix(v, pow(vec3(1.0) + v, vec3(0.4545)) - 1.0, direct), 1.0);
          #else
            gl_FragColor = vec4(mix(v * 0.55, v * 0.8, direct), 1.0);
          #endif
        #endif
      }`,
  });
  if (!lens) { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = mode === "paint" ? THREE.DstColorFactor : THREE.OneFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
  if (mode === "paint") { m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3; }
  m.userData.shared = m.userData.dressed = true; return m;
}

/** Rectángulo pintable de un plano, en las coordenadas (s, t) de ese plano. */
export interface Clip { s0: number; s1: number; t0: number; t1: number }
class Buf { p: number[] = []; c: number[] = []; a: number[] = []; uv: number[] = []; o: number[] = []; }
/** Altura a partir de la cual el charco ya no se ensancha. */
const REACH = 2.9;
export interface PutOpt { tint: number; k?: number; state?: LumState; phase?: number; room?: number; halo?: boolean; /** Tanda (0–23): las lámparas que se encienden juntas dentro del lote. */ tanda?: number }

/** Caja de una pieza antes de fundirla: la malla del lote abarca el mapa entero y su caja no dice dónde hay algo. */
const boxOf = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!.clone(); };

export class LumBatch {
  private body = new Map<PropRole, THREE.BufferGeometry[]>(); private lens = new Buf(); private paint = new Buf(); private halo = new Buf();
  readonly uniforms = { uTime: { value: 0 }, uSteady: { value: 0 }, uGain: { value: 1 }, uOn: { value: new Float32Array(16) }, uTanda: { value: new Float32Array(24).fill(1) } };
  readonly count = { lamps: 0, dead: 0, flick: 0, pools: 0 };
  private mat = new THREE.Matrix4(); private col = new THREE.Color(); private v = new THREE.Vector3();

  /** Coloca una luminaria (origen en `x,y,z`, giro `yaw`) y devuelve dónde queda su fuente, para pintar su luz. */
  put(kind: LumKind, opt: LumOpt, x: number, y: number, z: number, yaw: number, o: PutOpt, tilt = 0): { at: THREE.Vector3; half: number; f: Fixture } {
    const b = buildFixture(kind, opt), M = this.mat.makeRotationY(yaw); if (tilt) M.multiply(new THREE.Matrix4().makeRotationX(tilt)); M.setPosition(x, y, z);
    this.count.lamps++; if (o.state === "dead") this.count.dead++; else if (o.state === "flick") this.count.flick++;
    for (const [role, g] of b.body) (this.body.get(role) ?? this.body.set(role, []).get(role)!).push(g.clone().applyMatrix4(M));
    const dead = o.state === "dead", mode = o.state === "flick" ? 1 : 0, room = Math.min(15, o.room ?? 0) + 16 * (o.tanda ?? 0), k = o.k ?? 1, v = this.v, c = this.col;
    for (const l of b.lens) {
      const base = new THREE.Color(l.c ?? o.tint), hot = base.clone().lerp(new THREE.Color(0xffffff), 0.4), an = l.spin ? 2 : mode;
      for (let i = 0; i < l.e.length; i++) { v.fromArray(l.p, i * 3).applyMatrix4(M); this.lens.p.push(v.x, v.y, v.z); const e = l.e[i]; c.copy(e > 1 ? hot : base); if (dead) c.setRGB(0.09, 0.09, 0.085).multiplyScalar(0.4 + e * 0.5); else c.multiplyScalar(e * k); this.lens.c.push(c.r, c.g, c.b); this.lens.a.push(an, o.phase ?? 0, room); }
    }
    if (!dead && o.halo !== false && kind !== "beacon") for (const h of b.f.halos) { v.set(...h.at).applyMatrix4(M); this.board(v, h.r, o.tint, h.e * k * 0.55, mode, o.phase ?? 0, room); }
    if (kind === "beacon") { v.set(0, 0.1, 0.14).applyMatrix4(M); const tint = b.lens.find((l) => l.spin)?.c ?? o.tint; this.board(v, 0.7, tint, 0.55, 2, o.phase ?? 0, room); this.beams(v, tint, yaw + (o.phase ?? 0), room); }
    return { at: new THREE.Vector3(...b.f.src).applyMatrix4(M), half: b.f.half, f: b.f };
  }
  private quad(b: Buf, cell: readonly [number, number], uv: number[][], tint: number, k: number, an: readonly [number, number, number]) { const c = this.col.set(tint).multiplyScalar(k); for (const i of [0, 1, 2, 0, 2, 3]) { b.uv.push(cell[0] + 0.004 + uv[i][0] * 0.492, cell[1] + 0.004 + uv[i][1] * 0.492); b.c.push(c.r, c.g, c.b); b.a.push(...an); } }
  /** Halo de cara a la cámara: los cuatro vértices comparten sitio (las pasadas de oclusión no lo ven) y se abren en el sombreador. */
  private board(at: THREE.Vector3, r: number, tint: number, k: number, mode: number, phase: number, room: number) {
    this.quad(this.halo, CELL.halo, [[0, 0], [1, 0], [1, 1], [0, 1]], tint, k, [mode, phase, room]); for (const i of [0, 1, 2, 0, 2, 3]) { this.halo.p.push(at.x, at.y, at.z); this.halo.o.push([-r, r, r, -r][i], [-r, -r, r, r][i], 0); }
  }
  /** Dos haces opuestos de una baliza (plano horizontal y plano vertical cada uno). */
  private beams(at: THREE.Vector3, tint: number, phase: number, room: number) {
    for (const s of [1, -1]) for (const flat of [true, false]) { this.quad(this.halo, CELL.beam, [[0, 0], [1, 0], [1, 1], [0, 1]], tint, 0.5, [3, phase, room]); for (const i of [0, 1, 2, 0, 2, 3]) { const a = [-0.5, 0.5, 0.5, -0.5][i], z = [0.05, 0.05, 1.9, 1.9][i] * s; this.halo.p.push(at.x, at.y, at.z); this.halo.o.push(flat ? a : 0, flat ? 0 : a, z); } }
  }
  /** Mancha en un plano: `o` + s·`u` + t·`w`, recortada a cada `clips`; (s, t) → lámina por `uv`. */
  private plane(cell: readonly [number, number], o: THREE.Vector3, u: THREE.Vector3, w: THREE.Vector3, box: Clip, clips: readonly Clip[], uv: (s: number, t: number) => [number, number], c: PutOpt, k: number, mode?: number) {
    if (k < 0.03 || c.state === "dead") return;
    for (const q of clips) {
      const s0 = Math.max(box.s0, q.s0), s1 = Math.min(box.s1, q.s1), t0 = Math.max(box.t0, q.t0), t1 = Math.min(box.t1, q.t1); if (s1 - s0 < 0.05 || t1 - t0 < 0.05) continue; this.count.pools++;
      const P = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]]; this.quad(this.paint, cell, P.map(([s, t]) => uv(s, t)), c.tint, k, [mode ?? (c.state === "flick" ? 1 : 0), c.phase ?? 0, Math.min(15, c.room ?? 0)]);
      for (const i of [0, 1, 2, 0, 2, 3]) this.paint.p.push(o.x + u.x * P[i][0] + w.x * P[i][1], o.y + u.y * P[i][0] + w.y * P[i][1], o.z + u.z * P[i][0] + w.z * P[i][1]);
    }
  }
  /** Charco en un plano horizontal a la altura `y`, bajo (o sobre) una fuente en `at`; `alongX` = su largo va en X. */
  pool(at: THREE.Vector3, half: number, alongX: boolean, y: number, clips: readonly Clip[], power: number, c: PutOpt, mode?: number) {
    const h = Math.abs(at.y - y); if (h < 0.05) return; const [a, b] = poolHalf(Math.min(h, REACH), half) /* (el reflector concentra: de más alto llega más floja, no más ancha) */, hs = alongX ? a : b, ht = alongX ? b : a;
    this.plane(CELL.floor, new THREE.Vector3(0, y, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), { s0: at.x - hs, s1: at.x + hs, t0: at.z - ht, t1: at.z + ht }, clips, (s, t) => [(s - at.x) / hs / 2 + 0.5, (t - at.z) / ht / 2 + 0.5], c, poolAmp(power, h, half), mode);
  }
  /** Mancha en una pared vertical: corre en X o en Z, con la cara en `face`; (s, t) = (a lo largo, altura). */
  wall(at: THREE.Vector3, half: number, wallX: boolean, face: number, clips: readonly Clip[], power: number, c: PutOpt) {
    const D = Math.max(0.5, Math.abs((wallX ? at.z : at.x) - face)); if (D > 6.2) return; const hs = WALL_T * Math.hypot(D, 1.1 * half), ht = WALL_S * D, s = wallX ? at.x : at.z;
    this.plane(CELL.wall, wallX ? new THREE.Vector3(0, 0, face) : new THREE.Vector3(face, 0, 0), wallX ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), { s0: s - hs, s1: s + hs, t0: at.y - ht, t1: at.y }, clips, (q, y) => [(q - s) / hs / 2 + 0.5, (at.y - y) / ht], c, wallAmp(power, D) * (D / Math.hypot(D, 1.1 * half)));
  }
  /** Resplandor de un aplique en su propia pared: redondo, de radio `r`. */
  wash(at: THREE.Vector3, wallX: boolean, face: number, r: number, k: number, clips: readonly Clip[], c: PutOpt, mode?: number) {
    const s = wallX ? at.x : at.z; this.plane(CELL.floor, wallX ? new THREE.Vector3(0, 0, face) : new THREE.Vector3(face, 0, 0), wallX ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), { s0: s - r, s1: s + r, t0: at.y - r, t1: at.y + r }, clips, (q, y) => [(q - s) / r / 2 + 0.5, (y - at.y) / r / 2 + 0.5], c, k, mode);
  }
  /** Mallas del lote. Las tres de luz no se funden, no paran balas ni dan sombra. */
  finish(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [role, l] of this.body) { const m = new THREE.Mesh(mergeGeometries(l, false)!, liftMat(roleMat(role))); m.userData.boxes = l.map(boxOf); for (const g of l) g.dispose(); m.receiveShadow = true; m.userData.noBlock = true; out.push(m); }
    this.body.clear();
    for (const mode of ["lens", "paint", "halo"] as const) {
      const b = this[mode]; if (!b.p.length) continue; const g = new THREE.BufferGeometry(), set = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
      set("position", b.p, 3); set("color", b.c, 3); set("aAnim", b.a, 3); if (b.uv.length) set("uv", b.uv, 2); if (b.o.length) set("aOff", b.o, 3);
      if (mode === "lens") { const n = new Float32Array(b.p.length); for (let i = 1; i < n.length; i += 3) n[i] = -1; g.setAttribute("normal", new THREE.BufferAttribute(n, 3)); } else { const n = new Float32Array(b.p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute("normal", new THREE.BufferAttribute(n, 3)); }
      const m = new THREE.Mesh(g, lumMat(mode, this.uniforms)); m.name = `lum_${mode}`; m.userData.noMerge = m.userData.noBlock = m.userData.noHook = true; m.renderOrder = mode === "lens" ? 0 : mode === "paint" ? 2 : 3; if (mode === "halo") m.frustumCulled = false; m.raycast = () => {}; out.push(m); this[mode] = new Buf();
    }
    return out;
  }
  /** Avanza parpadeos y balizas. Con «Reducir destellos», todo se queda fijo. */
  update(dt: number) { this.uniforms.uTime.value = (this.uniforms.uTime.value + dt) % 3600; this.uniforms.uSteady.value = settings.reduceFlash ? 1 : 0; }
  /** Balizas de una sala: giran mientras está sellada. */
  seal(room: number, on: boolean) { this.uniforms.uOn.value[Math.min(15, room)] = on ? 1 : 0; }
}

/** Caras de los rótulos luminosos: una lámina por mapa con una fila por cartel (número grande, nombre y franja). */
export class SignSheet {
  private rows: { at: THREE.Vector3; yaw: number; w: number; h: number; num: string; text: string }[] = [];
  add(at: THREE.Vector3, yaw: number, w: number, h: number, num: string, text: string) { this.rows.push({ at, yaw, w, h, num, text }); }
  finish(tint: number): THREE.Mesh | null {
    const n = this.rows.length; if (!n) return null; const RW = 512, RH = 112, c = document.createElement("canvas"); c.width = RW; c.height = RH * n; const g = c.getContext("2d")!, col = `#${new THREE.Color(tint).getHexString()}`;
    const geos = this.rows.map((r, i) => {
      const y = i * RH; g.fillStyle = "#0b1014"; g.fillRect(0, y, RW, RH); g.fillStyle = col; g.fillRect(8, y + 8, 104, RH - 16); g.fillStyle = "#0b1014"; g.font = "800 72px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(r.num, 60, y + RH / 2 + 4, 92);
      g.fillStyle = "#eef4f6"; g.font = "700 46px system-ui, sans-serif"; g.textAlign = "left"; g.fillText(r.text, 130, y + 48, RW - 146); g.fillStyle = col; g.fillRect(130, y + 84, RW - 146, 8);
      const q = new THREE.PlaneGeometry(r.w, r.h), uv = q.attributes.uv as THREE.BufferAttribute; for (let k = 0; k < 4; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / n);
      return q.rotateY(r.yaw).translate(r.at.x, r.at.y, r.at.z);
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(mergeGeometries(geos)!, new THREE.MeshBasicMaterial({ map: t })); m.userData.boxes = geos.map(boxOf); for (const q of geos) q.dispose();
    (m.material as THREE.MeshBasicMaterial).color.setScalar(0.92); m.name = "sign:lum"; m.userData.noMerge = m.userData.noBlock = true; return m;
  }
}
