// SHAFT// — pelea de los jefes de estrato (28/12). Se les mata disparando; lo que cambia es lo que hacen con la sala.
// FUNDIDOR: enorme y lento. Martillazo de cerca, coladas de metal fundido que dejan charcos y, plantando los puños, anillos de
//   suelo al rojo que se alternan (se esquivan cambiando de anillo). Al 50 % inunda TODA la sala: quedan tres placas frías.
// ARCHIVISTA: alto y seco. Se mantiene a distancia, te lanza abanicos de datos y deja caer columnas donde pisas. Al 75, 50 y 25 %
//   se archiva: es intocable mientras quede en pie alguna de las tres estanterías que levanta, y suelta ecos de enemigos.
// Sin DOM ni sonido propios: avisa por los ganchos y torre.ts/main.ts lo cuentan.
import * as THREE from "three";
import { animeFx } from "./animefx";
import type { Dummy } from "./dummies";
import { groundDisc, groundTick, type GroundMark } from "./groundfx";
import { gestoNuevo, jefeModel, posaJefe, type GestoJefe, type JefeId } from "./shaftjefemodelo";

export const JEFE = {
  entrada: 2.4,
  fundidor: {
    paso: 2.3, zancada: 3.1, cerca: 4.3,
    golpe: { dura: 1.9, cae: 0.52, radio: 3.4, delante: 2.7, dano: 46, espera: 1.4 },
    colada: { dura: 2.1, cae: 0.4, n: [3, 5], vuelo: 1.15, radio: 2.2, dano: 26, charco: 5.5, tope: 8, cada: 6 },
    anillos: { aviso: 1.35, arde: 1.45, ancho: 3.2, vueltas: [2, 3], cada: 15 },
    inunda: { aviso: 3.4, arde: 4.2, placa: 2.3, cada: 26 },
    quema: 8, quemaCada: 0.25, /** Por encima de esto sobre el suelo no te quemas. */ salva: 0.55,
  },
  archivista: {
    paso: 3.3, zancada: 3.4, lejos: 11,
    zarpa: { dura: 1.35, cae: 0.45, alcance: 3.9, dano: 36, espera: 1.1 },
    paginas: { dura: 1.5, cae: 0.55, n: [5, 7], abre: 0.62, vel: 14, dano: 12, vida: 3.5, cada: 4.2 },
    columnas: { dura: 1.7, cae: 0.4, n: [4, 7], cada1: 0.42, cae1: 1, radio: 1.8, dano: 24, cada: 9 },
    archivo: { umbral: [0.75, 0.5, 0.25], estantes: 3, dps: 1.9, tope: 24, ecos: 3, rendido: 3.8 },
  },
} as const;

export interface Sala { x: number; z: number; w: number; d: number }
export interface JefeHooks {
  scene: THREE.Scene; colliders: THREE.Box3[]; sala: Sala; suelo(x: number, z: number, y: number): number; jugador(): { pos: THREE.Vector3; eye: THREE.Vector3; vel: THREE.Vector3; grounded: boolean };
  suena(que: SonidoJefe, at: THREE.Vector3, tam?: number): void; tiembla(k: number): void; hiere(dmg: number, de: THREE.Vector3): void; rompe(at: THREE.Vector3, r: number): void; di(key: string): void;
  crea(kind: string, at: THREE.Vector3): Dummy; eco(d: Dummy): void; tirable(o: THREE.Object3D, on: boolean): void; /** Daño por segundo del arma en la mano y daño de cada bala. */ dps(): number; bala(): number; /** Escala del daño por planta. */ nivel(): number;
}
export type SonidoJefe = "paso" | "ruge" | "golpe" | "boom" | "colada" | "fuego" | "pagina" | "carga" | "rayo" | "estante" | "cae" | "salta";
const V = new THREE.Vector3(), CARGA = 0xff7a1e, DATO = 0x8fd2ff;

// ---------------- suelo al rojo ----------------
/** ¿Arde este punto? Anillos alternos alrededor de un centro, o la sala entera menos las placas frías. */
export function arde(dx: number, dz: number, paridad: number, ancho: number = JEFE.fundidor.anillos.ancho) { const r = Math.hypot(dx, dz); return r > 1.2 && Math.floor(r / ancho) % 2 === paridad; }
export const enPlaca = (x: number, z: number, placas: { x: number; z: number }[], radio: number = JEFE.fundidor.inunda.placa) => placas.some((p) => Math.hypot(p.x - x, p.z - z) < radio);
/** Un plano para toda la sala: aviso (trama que se va calentando) y metal fundido con costra. */
function sueloRojo(s: Sala) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    uniforms: { t: { value: 0 }, k: { value: 0 }, f: { value: 0 }, modo: { value: 0 }, par: { value: 0 }, ancho: { value: JEFE.fundidor.anillos.ancho }, c: { value: new THREE.Vector2() }, placa: { value: [new THREE.Vector2(1e4, 0), new THREE.Vector2(1e4, 0), new THREE.Vector2(1e4, 0)] }, rp: { value: JEFE.fundidor.inunda.placa } },
    vertexShader: "varying vec2 w; void main(){ vec4 q = modelMatrix * vec4(position, 1.); w = q.xz; gl_Position = projectionMatrix * viewMatrix * q; }",
    fragmentShader: `uniform float t,k,f,modo,par,ancho,rp; uniform vec2 c; uniform vec2 placa[3]; varying vec2 w;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p){ vec2 i=floor(p), q=fract(p); q=q*q*(3.-2.*q); return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y); }
      void main(){ vec2 o = mod(w, 400.); float borde = 9., en = 1., frio = 0.;
        if (modo < .5) { float r = distance(w, c), a = r / ancho; en = step(1.2, r) * step(abs(mod(floor(a), 2.) - par), .5); borde = min(fract(a), 1. - fract(a)) * ancho; }
        else for (int i = 0; i < 3; i++) { float r = distance(w, placa[i]); if (r < rp) { en = 0.; frio = max(frio, smoothstep(.12, .0, abs(r - rp + .14)) + .16 + .3 * smoothstep(.06, 0., abs(fract(r * 1.4 - t * .5) - .5)) ); } borde = min(borde, abs(r - rp)); }
        if (en < .5) { if (frio <= 0.) discard; gl_FragColor = vec4(.45, .8, 1., clamp(frio, 0., .85)); 
          #include <colorspace_fragment>
          return; }
        vec2 d = o + vec2(n(o * .7 + t * .07), n(o * .7 + 9. - t * .06)) * 1.7; float q = n(d * 1.3) * .6 + n(d * 3.1 + t * .05) * .28 + n(d * 7.) * .12, vena = smoothstep(.075, .0, abs(n(d * 1.05 + 4.) - .5)) + .6 * smoothstep(.05, .0, abs(n(d * 2.4) - .5)), late = .8 + .2 * sin(t * 1.7 + q * 9.);
        vec3 lava = mix(vec3(.05, .012, .006), vec3(.62, .075, .006), smoothstep(.36, .72, q)) + vec3(1., .3, .035) * min(1., vena) * late + vec3(.5, .4, .12) * smoothstep(.75, 1.4, vena) * late;
        float trama = smoothstep(.40, .5, abs(fract((w.x + w.y) * .7 - t * .3) - .5)), filo = smoothstep(.14, .0, borde), prisa = .75 + .25 * sin(t * (5. + 11. * k));
        vec3 aviso = mix(vec3(1., .33, .04), vec3(1., .6, .2), filo); float aa = (trama * .22 + filo * .85 + .1 + k * k * (.28 + vena * .35)) * prisa;
        gl_FragColor = vec4(mix(aviso, lava, f), mix(aa * step(.001, k), .94, f));
        #include <colorspace_fragment>
      }` });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(s.w - 0.6, s.d - 0.6).rotateX(-Math.PI / 2), m); g.position.set(s.x, 0.045, s.z); g.renderOrder = 2; g.visible = false; g.userData.noHit = true; return g;
}
interface Charco { g: GroundMark; at: THREE.Vector3; t: number; dura: number; r: number }
interface Caida { marca: GroundMark; at: THREE.Vector3; t: number; dur: number; r: number; de: THREE.Vector3 | null; que: "colada" | "columna"; bola: THREE.Mesh | null }
interface Pagina { g: THREE.Mesh; v: THREE.Vector3; t: number }
interface Estante { g: THREE.Group; vida: number; max: number; viva: boolean; t: number; sube: number; at: THREE.Vector3; caja: THREE.Box3 }

/** Canto encendido: lo recorta contra una sala oscura sin poner ninguna luz. */
function canto(m: THREE.MeshStandardMaterial, c: string) {
  const antes = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { antes.call(m, s, r); s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += ${c} * pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.4);`); };
  const clave = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => `${clave()}jefe${c}`; m.needsUpdate = true;
}
/** Un jefe en su sala. */
export class JefeShaft {
  readonly g: GestoJefe = gestoNuevo(); private rig: Map<string, THREE.Object3D> | null = null; private luces: { m: THREE.MeshStandardMaterial; base: number }[] = []; private t = 0; private pisadas = 0; private espera = 1.2; private cd: Record<string, number>; private hecho = 0; private dura = 1;
  private rojo: ReturnType<typeof sueloRojo> | null = null; private fase = -1; private modo: "anillos" | "inunda" = "anillos"; private rt = 0; private vueltas = 0; private quemaT = 0; readonly placas: { x: number; z: number }[] = [];
  private charcos: Charco[] = []; private caidas: Caida[] = []; private paginas: Pagina[] = []; readonly estantes: Estante[] = []; private ecos: Dummy[] = []; private umbral = 0; private archivoT = -1; private rendidoT = 0; private lado = 1; private ladoT = 3; private inundada = false; private muerto = false; private zT = 0;
  constructor(readonly d: Dummy, readonly id: JefeId, private h: JefeHooks) {
    this.cd = id === "fundidor" ? { colada: 2, anillos: 7, inunda: 0 } : { paginas: 1.2, columnas: 5 }; d.chase = null; d.needsLos = false; d.alwaysBar = true; d.group.visible = false; d.invulnerable = true;
    void jefeModel(id).then((m) => { if (this.muerto) return; if (m) this.monta(m); d.group.visible = true; });
  }
  /** Pone el cuerpo (aparte: los tests lo hacen a mano). */
  monta(m: NonNullable<Awaited<ReturnType<typeof jefeModel>>>) {
    this.d.ponCuerpo(m); this.rig = m.rig; m.root.traverse((o) => { const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (q?.emissive && !this.luces.some((l) => l.m === q)) { if (!/luz/.test(q.name)) { q.emissiveIntensity = 2.2; canto(q, this.id === "fundidor" ? "vec3(.28,.08,.015)" : "vec3(.02,.075,.14)"); } this.luces.push({ m: q, base: q.emissiveIntensity }); } }); posaJefe(this.id, m.rig, this.g);
  }
  get segunda() { return this.vidaK <= 0.5; }
  private get vidaK() { const l = this.d.layers; let a = 0, b = 0; for (const x of l) { a += x.value; b += x.max; } return a / Math.max(1, b); }
  /** Un golpe de la sala lo deja de rodillas (archivado no le llega). */
  dobla(s: number) { if (this.archivado || this.rendidoT > 0) return; this.rendidoT = s; this.g.que = ""; this.g.k = 0; this.espera = s + 0.4; }
  /** ¿Está archivado (intocable)? */ get archivado() { return this.archivoT >= 0; }
  private punto(h: string, dst = new THREE.Vector3()) { const o = this.rig?.get(h); return o ? o.getWorldPosition(dst) : dst.copy(this.d.group.position).setY(this.d.group.position.y + 2.4); }
  private pie(x: number, z: number, y = this.d.group.position.y) { return new THREE.Vector3(x, this.h.suelo(x, z, y + 0.8), z); }
  private hiere(n: number, de: THREE.Vector3) { this.h.hiere(n * this.h.nivel(), de.clone()); }

  /** Mueve el cuerpo rodeando lo que no se rompe. */
  private libre(x: number, z: number) { const y = this.d.group.position.y; for (const b of this.h.colliders) { if (b.max.y < y + 0.7 || b.min.y > y + 3.2) continue; const dx = Math.max(b.min.x - x, 0, x - b.max.x), dz = Math.max(b.min.z - z, 0, z - b.max.z); if (dx * dx + dz * dz < 0.72) return false; } return true; }
  private mueve(dir: THREE.Vector3, m: number) {
    const p = this.d.group.position, S = this.h.sala, mx = S.w / 2 - 1.8, mz = S.d / 2 - 1.8, preso = !this.libre(p.x, p.z); if (m <= 0) return 0;
    for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) { const c = Math.cos(a * this.lado), s = Math.sin(a * this.lado), x = THREE.MathUtils.clamp(p.x + (dir.x * c + dir.z * s) * m, S.x - mx, S.x + mx), z = THREE.MathUtils.clamp(p.z + (dir.z * c - dir.x * s) * m, S.z - mz, S.z + mz), l = Math.hypot(x - p.x, z - p.z); if (l < m * 0.3 || (!preso && !this.libre(x, z))) continue; p.x = x; p.z = z; return l; }
    return 0;
  }
  private anda(dir: THREE.Vector3, v: number, dt: number) {
    const m = this.mueve(dir, v * dt); this.g.anda += ((m > 0 ? 1 : 0) - this.g.anda) * (1 - Math.exp(-dt * 6)); if (m <= 0) return; this.g.paso += m / JEFE[this.id].zancada * Math.PI * 2; const n = Math.floor(this.g.paso / Math.PI + 0.5); if (n === this.pisadas) return; this.pisadas = n;
    const at = this.d.group.position, l = at.distanceTo(this.h.jugador().pos), F = this.id === "fundidor"; this.h.suena("paso", at.clone(), F ? 1.2 : 0.7); this.h.tiembla((F ? 0.3 : 0.12) * Math.max(0, 1 - l / 20)); if (F) { const q = this.punto(n % 2 ? "pie_izq" : "pie_der"); animeFx(this.h.scene).humo(q.setY(at.y + 0.1), 0.7, 2, 0x5a4a40, 0.8); this.h.rompe(at.clone().setY(at.y + 0.9), 1.6); }
  }
  private mira(to: THREE.Vector3, v: number, dt: number) { const r = this.d.group.rotation, q = Math.atan2(to.x, to.z), dif = Math.atan2(Math.sin(q - r.y), Math.cos(q - r.y)); r.y += THREE.MathUtils.clamp(dif, -v * dt, v * dt); return Math.abs(dif); }
  private empieza(que: GestoJefe["que"], dura: number, cae: number) { this.g.que = que; this.g.k = 0; this.g.cae = cae; this.dura = dura; this.hecho = 0; }
  private marca(at: THREE.Vector3, r: number, color: number) { const m = groundDisc(r, color); m.position.copy(at).setY(at.y + 0.05); this.h.scene.add(m); return m; }
  private quita(o: THREE.Mesh) { o.removeFromParent(); (o.material as THREE.Material).dispose(); }

  update(dt: number) {
    if (dt <= 0 || this.muerto) return; if (!this.d.alive) { this.fin(); return; } this.t += dt; const g = this.g, p = this.h.jugador(), pos = this.d.group.position; g.t += dt;
    const y = this.h.suelo(pos.x, pos.z, pos.y + 0.7); pos.y += THREE.MathUtils.clamp(y - pos.y, -7 * dt, 7 * dt); const to = V.set(p.pos.x - pos.x, 0, p.pos.z - pos.z).clone(), dist = to.length() || 1; to.divideScalar(dist);
    if (this.t < JEFE.entrada) { if (this.t - dt <= 0) this.h.di(`to.jf.${this.id}.a`); if (this.t > 0.6 && this.t - dt <= 0.6) { this.h.suena("ruge", this.punto("cabeza"), 1.2); this.h.tiembla(0.4); this.empieza("alza", 1.7, 0.35); } }
    else { if (this.t - dt < JEFE.entrada) this.d.invulnerable = false; this.espera -= dt; for (const k in this.cd) this.cd[k] -= dt; if (this.id === "fundidor") this.fundidor(dt, p, to, dist); else this.archivista(dt, p, to, dist); }
    if (g.que) { g.k += dt / this.dura; g.anda *= Math.exp(-dt * 6); if (g.k >= 1) { g.que = ""; g.k = 0; } } g.furia += ((this.segunda ? 1 : 0) - g.furia) * Math.min(1, dt * 2); if (this.rig) posaJefe(this.id, this.rig, g);
    const pulso = 0.85 + 0.15 * Math.sin(g.t * (4 + g.furia * 5)) + g.furia * 0.5 + (g.que ? 0.9 * g.k : 0); for (const l of this.luces) l.m.emissiveIntensity = l.base * (this.archivado ? 0.4 : 1) * pulso * (this.rendidoT > 0 ? 0.35 : 1);
    this.pasoSuelo(dt, p); this.pasoCaidas(dt, p); this.pasoPaginas(dt, p); this.pasoEstantes(dt);
  }

  // ---------------- Fundidor ----------------
  private fundidor(dt: number, p: ReturnType<JefeHooks["jugador"]>, to: THREE.Vector3, dist: number) {
    const C = JEFE.fundidor, g = this.g, pos = this.d.group.position, F = animeFx(this.h.scene), f2 = this.segunda ? 1 : 0;
    const dif = this.mira(to, g.que === "golpe" && g.k > 0.3 ? 0 : g.que ? 0.9 : 1.7, dt); if ((this.zT -= dt) <= 0) { this.zT = 0.16; F.humo(this.punto("torso").add(new THREE.Vector3(0, 0.7, 0)), 0.5, 1, 0x4a403a, 1.4, 0.05); }
    if (g.que === "golpe") {
      const at = this.pie(pos.x + Math.sin(this.d.group.rotation.y) * C.golpe.delante, pos.z + Math.cos(this.d.group.rotation.y) * C.golpe.delante); if (!this.caeMarca) { if (g.k > 0.02 && !this.hecho) this.caeMarca = this.marca(at, C.golpe.radio, 0xff5a1a); } else { this.caeMarca.position.x = at.x; this.caeMarca.position.z = at.z; groundTick(this.caeMarca, g.k / C.golpe.cae, this.t); }
      if (!this.hecho && g.k >= C.golpe.cae) { this.hecho = 1; if (this.caeMarca) this.quita(this.caeMarca); this.caeMarca = null; this.h.suena("golpe", at, 1.4); this.h.tiembla(0.7 * Math.max(0.2, 1 - dist / 20)); F.onda(at, CARGA, C.golpe.radio * 1.3, "fuego"); F.escombro(at, 1.6, 12, at.y); F.quemado(at, CARGA, 2.2); this.h.rompe(at.clone().setY(at.y + 0.8), 2.8); if (Math.hypot(p.pos.x - at.x, p.pos.z - at.z) < C.golpe.radio && p.pos.y < at.y + 2.6) this.hiere(C.golpe.dano, at.clone().setY(at.y + 1)); }
      return;
    }
    if (g.que === "lanza") {
      const n = C.colada.n[f2]; while (this.hecho < n && g.k >= C.colada.cae + this.hecho * 0.07) { const i = this.hecho++, de = this.punto("torso").add(new THREE.Vector3(Math.sin(this.d.group.rotation.y) * 0.8, 0.5, Math.cos(this.d.group.rotation.y) * 0.8)), k = i ? 1 : 0, a = Math.random() * Math.PI * 2, r = k * (1.6 + Math.random() * 3); this.tira(de, this.pie(p.pos.x + p.vel.x * 0.55 + Math.cos(a) * r, p.pos.z + p.vel.z * 0.55 + Math.sin(a) * r, p.pos.y)); this.h.suena("colada", de); F.explosion(de, CARGA, 0.7); }
      return;
    }
    if (g.que === "planta" || g.que === "alza") { if (this.fase < 0 && !this.hecho && g.k > 0.25) { this.hecho = 1; this.abreSuelo(g.que === "alza" ? "inunda" : "anillos"); } if (this.fase >= 0) g.k = Math.min(g.k, 0.7); return; }
    if (this.fase >= 0) return;
    // Al 50 %: inunda la sala y desde ahí la repite
    if (f2 && this.cd.inunda <= 0) { if (!this.inundada) { this.inundada = true; this.h.suena("ruge", this.punto("cabeza"), 1.3); this.h.di("to.jf.fundidor.b"); } this.cd.inunda = C.inunda.cada; this.empieza("alza", 1.8, 0.3); return; }
    if (this.espera <= 0) {
      if (dist < C.cerca && dif < 0.6) { this.empieza("golpe", C.golpe.dura, C.golpe.cae); this.espera = C.golpe.espera + C.golpe.dura; this.h.suena("carga", this.punto("torso")); return; }
      if (this.cd.anillos <= 0) { this.cd.anillos = C.anillos.cada; this.empieza("planta", 1.6, 0.3); this.espera = 1; this.h.suena("ruge", this.punto("cabeza")); return; }
      if (this.cd.colada <= 0 && dist > 5 && dif < 0.5) { this.cd.colada = C.colada.cada * (f2 ? 0.75 : 1); this.empieza("lanza", C.colada.dura, C.colada.cae); this.espera = C.colada.dura + 0.7; this.h.suena("carga", this.punto("torso")); return; }
    }
    this.anda(to, dist > 2.9 ? C.paso * (f2 ? 1.3 : 1) : 0, dt);
  }
  private caeMarca: GroundMark | null = null;
  private tira(de: THREE.Vector3, at: THREE.Vector3) { const C = JEFE.fundidor.colada, bola = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 2), new THREE.MeshBasicMaterial({ color: 0xff7a1c })); bola.position.copy(de); this.h.scene.add(bola); this.caidas.push({ marca: this.marca(at, C.radio, 0xff6a20), at, t: 0, dur: C.vuelo, r: C.radio, de, que: "colada", bola }); }
  /** Empieza el suelo al rojo. */
  private abreSuelo(modo: "anillos" | "inunda") {
    const C = JEFE.fundidor, S = this.h.sala, p = this.h.jugador().pos, u = (this.rojo ??= (() => { const m = sueloRojo(S); this.h.scene.add(m); return m; })()); const U = (u.material as THREE.ShaderMaterial).uniforms;
    this.modo = modo; this.fase = 0; this.rt = 0; this.vueltas = modo === "anillos" ? C.anillos.vueltas[this.segunda ? 1 : 0] * 2 : 1; U.modo.value = modo === "anillos" ? 0 : 1; U.par.value = Math.random() < 0.5 ? 0 : 1; U.c.value.set(this.d.group.position.x, this.d.group.position.z); u.position.y = this.h.suelo(this.d.group.position.x, this.d.group.position.z, this.d.group.position.y + 0.5) + 0.05; u.visible = true;
    if (modo === "inunda") { this.placas.length = 0; for (let i = 0; i < 400 && this.placas.length < 3; i++) { const x = S.x + (Math.random() - 0.5) * (S.w - 8), z = S.z + (Math.random() - 0.5) * (S.d - 8), l = Math.hypot(x - p.x, z - p.z), flojo = i > 200; if (!flojo && (Math.abs(this.h.suelo(x, z, u.position.y + 0.6) - u.position.y) > 0.2 || !this.libre(x, z))) continue; if (this.placas.some((q) => Math.hypot(q.x - x, q.z - z) < 6) || Math.hypot(x - this.d.group.position.x, z - this.d.group.position.z) < 5) continue; if (!flojo && (this.placas.length ? l < 4 || l > 18 : l < 3 || l > 9)) continue; this.placas.push({ x, z }); } this.placas.forEach((q, i) => (U.placa.value[i] as THREE.Vector2).set(q.x, q.z)); }
  }
  private pasoSuelo(dt: number, p: ReturnType<JefeHooks["jugador"]>) {
    const C = JEFE.fundidor; this.quemaT -= dt; const base = this.rojo?.position.y ?? 0; let quema = false;
    if (this.fase >= 0 && this.rojo) {
      const U = (this.rojo.material as THREE.ShaderMaterial).uniforms, M = this.modo === "anillos" ? C.anillos : C.inunda; this.rt += dt; U.t.value = this.t; if (this.fase === 0) { U.k.value = Math.min(1, this.rt / M.aviso); U.f.value = 0; if (this.rt >= M.aviso) { this.fase = 1; this.rt = 0; this.h.suena("fuego", p.pos.clone(), 1.2); this.h.tiembla(0.25); } }
      else { U.f.value = Math.min(1, this.rt * 9) * Math.min(1, (M.arde - this.rt) * 5 + 0.05); const x = p.pos.x, z = p.pos.z, S = this.h.sala, dentro = Math.abs(x - S.x) < S.w / 2 && Math.abs(z - S.z) < S.d / 2; quema = dentro && p.pos.y < base + C.salva && (this.modo === "anillos" ? arde(x - U.c.value.x, z - U.c.value.y, U.par.value) : !enPlaca(x, z, this.placas));
        if ((this.llamaT -= dt) <= 0) { this.llamaT = 0.05; const F = animeFx(this.h.scene); for (let i = 0; i < 2; i++) { const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 9, qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r; if (Math.abs(qx - S.x) < S.w / 2 - 0.5 && Math.abs(qz - S.z) < S.d / 2 - 0.5 && (this.modo === "anillos" ? arde(qx - U.c.value.x, qz - U.c.value.y, U.par.value) : !enPlaca(qx, qz, this.placas, C.inunda.placa + 0.4))) F.llamas(new THREE.Vector3(qx, base + 0.1, qz), CARGA, 0.8, 0.05, 0.8); } }
        if (this.rt >= M.arde) { if (--this.vueltas > 0) { this.fase = 0; this.rt = 0; U.par.value = 1 - U.par.value; } else { this.fase = -1; this.rojo.visible = false; this.g.k = Math.max(this.g.k, 0.75); this.espera = 0.8; } } }
    }
    for (const c of this.charcos) { c.t += dt; const u = c.t / c.dura; groundTick(c.g, 1, this.t, true); c.g.material.uniforms.fuego.value = Math.min(1, (1 - u) * 4); if ((c.t * 8 | 0) !== ((c.t - dt) * 8 | 0)) animeFx(this.h.scene).llamas(new THREE.Vector3(c.at.x + (Math.random() - 0.5) * c.r, c.at.y + 0.1, c.at.z + (Math.random() - 0.5) * c.r), CARGA, 0.7, 0.1, 0.8); if (Math.hypot(c.at.x - p.pos.x, c.at.z - p.pos.z) < c.r * 0.92 && Math.abs(p.pos.y - c.at.y) < C.salva) quema = true; if (u >= 1) this.quita(c.g); } this.charcos = this.charcos.filter((c) => c.t < c.dura);
    if (quema && this.quemaT <= 0) { this.quemaT = C.quemaCada; this.hiere(C.quema, new THREE.Vector3(p.pos.x, p.pos.y - 0.5, p.pos.z)); }
  }
  private llamaT = 0;

  // ---------------- golpes que caen (coladas y columnas) ----------------
  private pasoCaidas(dt: number, p: ReturnType<JefeHooks["jugador"]>) {
    const F = animeFx(this.h.scene); for (const c of this.caidas) {
      if ((c.t += dt) < 0) { c.marca.visible = false; continue; } c.marca.visible = true; const k = Math.min(1, c.t / c.dur); groundTick(c.marca, k, this.t); if (c.bola && c.de) { c.bola.position.lerpVectors(c.de, c.at, k).setY(THREE.MathUtils.lerp(c.de.y, c.at.y, k) + Math.sin(k * Math.PI) * 4.2); F.estela(c.bola.position, CARGA, 0.3, dt); } if (k < 1) continue;
      this.quita(c.marca); if (c.bola) { c.bola.geometry.dispose(); this.quita(c.bola); } const l = Math.hypot(p.pos.x - c.at.x, p.pos.z - c.at.z), da = l < c.r && p.pos.y > c.at.y - 1 && p.pos.y < c.at.y + (c.que === "columna" ? 6 : 2.2); this.h.tiembla(0.25 * Math.max(0, 1 - l / 14)); this.h.rompe(c.at.clone().setY(c.at.y + 0.6), 1.6);
      if (c.que === "colada") { const C = JEFE.fundidor.colada; F.explosion(c.at.clone().setY(c.at.y + 0.4), CARGA, 1.7); this.h.suena("boom", c.at); if (da) this.hiere(C.dano, c.at); if (this.charcos.length >= C.tope) this.quita(this.charcos.shift()!.g); const g = this.marca(c.at, c.r, 0xff4a10); this.charcos.push({ g, at: c.at, t: 0, dura: C.charco, r: c.r }); }
      else { F.haz(c.at.clone().setY(c.at.y + 9), c.at, DATO, 0.7, 0.35); F.rayo(c.at.clone().setY(c.at.y + 8), c.at, DATO, { ancho: 0.12 }); F.onda(c.at, DATO, c.r * 1.4, "energia"); this.h.suena("rayo", c.at); if (da) this.hiere(JEFE.archivista.columnas.dano, c.at); }
    } this.caidas = this.caidas.filter((c) => c.t < c.dur);
  }

  // ---------------- Archivista ----------------
  private archivista(dt: number, p: ReturnType<JefeHooks["jugador"]>, to: THREE.Vector3, dist: number) {
    const C = JEFE.archivista, g = this.g, F = animeFx(this.h.scene), f2 = this.segunda ? 1 : 0; g.rendido += ((this.rendidoT > 0 ? 1 : 0) - g.rendido) * Math.min(1, dt * 7); this.g.anda *= Math.exp(-dt * 2);
    if (this.rendidoT > 0) { this.rendidoT -= dt; if ((this.zT -= dt) <= 0) { this.zT = 0.25; F.descarga(this.punto("torso"), DATO, 1.1, 2); } return; }
    if (this.archivado) { this.mira(to, 1.2, dt); if (!g.que) g.que = "alza", g.k = 0.25, g.cae = 0.3, this.dura = 9; g.k = Math.min(g.k, 0.6); if ((this.cd.columnas -= dt * 0.4) <= 0) { this.cd.columnas = 6; this.columnas(3, p); } if ((this.archivoT += dt) > C.archivo.tope) for (const e of this.estantes) if (e.viva) this.tumba(e); if (this.estantes.every((e) => !e.viva)) this.saleArchivo(); return; }
    if (this.umbral < C.archivo.umbral.length && this.vidaK <= C.archivo.umbral[this.umbral]) { this.umbral++; this.archiva(p.pos); return; }
    const dif = this.mira(to, g.que === "zarpa" && g.k > 0.3 ? 0.3 : 3.2, dt);
    if (g.que === "zarpa") { if (g.k > 0.25 && g.k < C.zarpa.cae) this.mueve(to, dist > 2.2 ? 6 * dt : 0); if (!this.hecho && g.k >= C.zarpa.cae) { this.hecho = 1; const pos = this.d.group.position; this.h.suena("golpe", this.punto(g.mano > 0 ? "mano_izq" : "mano_der"), 0.8); if (dist < C.zarpa.alcance && dif < 1 && Math.abs(p.pos.y - pos.y) < 2.6) { this.hiere(C.zarpa.dano, pos.clone().setY(pos.y + 2)); this.h.tiembla(0.5); } } return; }
    if (g.que === "lanza") { const at = this.punto("torso").addScaledVector(to, 0.9); if (!this.hecho) F.carga(at, DATO, g.k / C.paginas.cae, dt, 0.8); const tandas = f2 ? 2 : 1; while (this.hecho < tandas && g.k >= C.paginas.cae + this.hecho * 0.2) { this.abanico(at, p, C.paginas.n[f2], this.hecho % 2 ? 0.5 : 0); this.hecho++; } return; }
    if (g.que === "alza") { if (!this.hecho && g.k > C.columnas.cae) { this.hecho = 1; this.columnas(C.columnas.n[f2], p); } return; }
    if (this.espera <= 0) {
      if (dist < C.zarpa.alcance && dif < 0.8) { g.mano = g.mano > 0 ? -1 : 1; this.empieza("zarpa", C.zarpa.dura, C.zarpa.cae); this.espera = C.zarpa.dura + C.zarpa.espera; this.h.suena("ruge", this.punto("cabeza"), 0.7); return; }
      if (this.cd.columnas <= 0) { this.cd.columnas = C.columnas.cada; this.empieza("alza", C.columnas.dura, C.columnas.cae); this.espera = C.columnas.dura + 0.4; this.h.suena("carga", this.punto("cabeza")); return; }
      if (this.cd.paginas <= 0 && dif < 0.5) { this.cd.paginas = C.paginas.cada * (f2 ? 0.8 : 1); this.empieza("lanza", C.paginas.dura, C.paginas.cae); this.espera = C.paginas.dura + 0.3; this.h.suena("carga", this.punto("torso")); return; }
    }
    if ((this.ladoT -= dt) <= 0) { this.ladoT = 2.5 + Math.random() * 3; this.lado = -this.lado; } const e = THREE.MathUtils.clamp((dist - C.lejos) / 3, -1, 1), dir = to.clone().multiplyScalar(e).add(new THREE.Vector3(to.z, 0, -to.x).multiplyScalar(this.lado * (1.1 - Math.abs(e)))).normalize(); this.anda(dir, C.paso * (f2 ? 1.2 : 1), dt);
  }
  private abanico(de: THREE.Vector3, p: ReturnType<JefeHooks["jugador"]>, n: number, medio: number) {
    const C = JEFE.archivista.paginas, d = p.eye.clone().setY(p.eye.y - 0.35).sub(de).normalize(); this.h.suena("pagina", de); for (let i = 0; i < n; i++) { const a = ((i + medio) / (n - 1) - 0.5) * C.abre, v = d.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, a).multiplyScalar(C.vel), g = new THREE.Mesh(PAGINA, new THREE.MeshBasicMaterial({ color: DATO, transparent: true, opacity: 0.95 })); g.position.copy(de); g.lookAt(de.clone().add(v)); this.h.scene.add(g); this.paginas.push({ g, v, t: 0 }); }
  }
  private columnas(n: number, p: ReturnType<JefeHooks["jugador"]>) { const C = JEFE.archivista.columnas; for (let i = 0; i < n; i++) { const k = i * C.cada1, a = Math.random() * Math.PI * 2, r = i % 2 ? 1.5 + Math.random() * 3 : 0, at = this.pie(p.pos.x + p.vel.x * k * 0.7 + Math.cos(a) * r, p.pos.z + p.vel.z * k * 0.7 + Math.sin(a) * r, p.pos.y); this.caidas.push({ marca: this.marca(at, C.radio, DATO), at, t: -k, dur: C.cae1, r: C.radio, de: null, que: "columna", bola: null }); } }
  private pasoPaginas(dt: number, p: ReturnType<JefeHooks["jugador"]>) {
    const C = JEFE.archivista.paginas; for (const q of this.paginas) { q.t += dt; const pos = q.g.position; pos.addScaledVector(q.v, dt); q.g.rotateZ(dt * 9); const da = Math.hypot(pos.x - p.pos.x, pos.z - p.pos.z) < 0.6 && pos.y > p.pos.y - 0.1 && pos.y < p.eye.y + 0.35; if (da) this.hiere(C.dano, pos.clone().addScaledVector(q.v, -0.1)); if (da || q.t > C.vida || this.h.colliders.some((b) => b.containsPoint(pos)) || pos.y < this.h.suelo(pos.x, pos.z, pos.y + 0.3)) { animeFx(this.h.scene).descarga(pos, DATO, 0.4, 2); q.t = 99; this.quita(q.g); } } this.paginas = this.paginas.filter((q) => q.t < 99);
  }
  /** Se archiva: al centro, intocable, con tres estanterías de datos alrededor y ecos de otras plantas. */
  private archiva(p: THREE.Vector3) {
    const C = JEFE.archivista.archivo, S = this.h.sala, F = animeFx(this.h.scene), pos = this.d.group.position; this.archivoT = 0; this.d.invulnerable = true; this.g.que = ""; F.humo(this.punto("torso"), 1.4, 6, 0x33506a, 1); this.h.suena("salta", pos.clone()); let sitio: THREE.Vector3 | null = null;
    for (let i = 0; i < 40 && !sitio; i++) { const q = this.pie(S.x + (Math.random() - 0.5) * S.w * 0.35, S.z + (Math.random() - 0.5) * S.d * 0.35); if (this.libre(q.x, q.z) && q.distanceTo(p) > 5) sitio = q; } if (sitio) pos.copy(sitio); F.onda(pos, DATO, 4, "energia"); this.h.di(this.umbral === 1 ? "to.jf.archivista.b" : "to.jf.archivista.c"); this.h.tiembla(0.35);
    const vida = Math.max(60, this.h.dps() * C.dps), gira = Math.random() * 6; for (let i = 0; i < C.estantes; i++) { let at = pos; for (let j = 0; j < 40; j++) { const a = gira + i / C.estantes * Math.PI * 2 + (Math.random() - 0.5) * (0.3 + j * 0.05), r = Math.min(S.w, S.d) * (0.24 + Math.random() * 0.14), q = this.pie(THREE.MathUtils.clamp(pos.x + Math.cos(a) * r, S.x - S.w / 2 + 2.5, S.x + S.w / 2 - 2.5), THREE.MathUtils.clamp(pos.z + Math.sin(a) * r, S.z - S.d / 2 + 2.5, S.z + S.d / 2 - 2.5)); at = q; if (this.libre(q.x, q.z) && q.distanceTo(p) > 3 && !this.estantes.some((e) => e.viva && e.at.distanceTo(q) < 4)) break; } this.levanta(at, vida); }
    for (let i = 0; i < C.ecos; i++) { const a = i / C.ecos * Math.PI * 2 + gira, q = this.pie(THREE.MathUtils.clamp(pos.x + Math.cos(a) * 4, S.x - S.w / 2 + 2, S.x + S.w / 2 - 2), THREE.MathUtils.clamp(pos.z + Math.sin(a) * 4, S.z - S.d / 2 + 2, S.z + S.d / 2 - 2)), d = this.h.crea(ECOS[(i + this.umbral) % ECOS.length], q); for (const l of d.layers) l.value = l.max *= 0.5; this.h.eco(d); this.ecos.push(d); F.descarga(q.clone().setY(q.y + 1), DATO, 1, 4); }
  }
  private levanta(at: THREE.Vector3, vida: number) { const g = estanteria(); g.position.copy(at).setY(at.y - 3); g.rotation.y = Math.atan2(this.h.jugador().pos.x - at.x, this.h.jugador().pos.z - at.z); const e: Estante = { g, vida, max: vida, viva: true, t: 0, sube: 0, at, caja: new THREE.Box3() }; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.userData.noBlock = true; o.userData.onShot = (q: THREE.Vector3) => this.tocaEstante(e, this.h.bala(), q); this.h.tirable(o, true); } }); this.h.scene.add(g); this.estantes.push(e); this.h.suena("estante", at); }
  tocaEstante(e: Estante, dano: number, at?: THREE.Vector3) { if (!e.viva) return; e.vida -= dano; if (at) animeFx(this.h.scene).descarga(at, DATO, 0.35, 1); const m = luzDe(e.g); if (m) m.emissiveIntensity = 0.4 + 2.2 * Math.max(0, e.vida / e.max); if (e.vida <= 0) this.tumba(e); }
  private tumba(e: Estante) { e.viva = false; e.t = 0; const F = animeFx(this.h.scene), c = e.at.clone().setY(e.at.y + 1.3); F.explosion(c, DATO, 1.4); F.cristales(c, DATO, 1.2, 10, 0.8); this.h.suena("cae", c); this.h.tiembla(0.2); e.g.traverse((o) => { if ((o as THREE.Mesh).isMesh) this.h.tirable(o, false); }); const m = luzDe(e.g); if (m) m.emissiveIntensity = 0; }
  private saleArchivo() { this.archivoT = -1; this.d.invulnerable = false; this.rendidoT = JEFE.archivista.archivo.rendido; this.g.que = ""; this.g.k = 0; this.espera = this.rendidoT + 0.4; this.h.suena("ruge", this.punto("cabeza"), 0.9); this.h.di("to.jf.archivista.d"); }
  private pasoEstantes(dt: number) {
    const F = animeFx(this.h.scene); for (const e of this.estantes) { if (e.viva) { e.sube = Math.min(1, e.sube + dt * 1.6); e.g.position.y = e.at.y - 3 * (1 - e.sube) ** 2; if ((e.t -= dt) <= 0) { e.t = 0.32; F.rayo(e.at.clone().setY(e.at.y + 2.5), this.punto("torso"), DATO, { ancho: 0.05, vida: 0.34, quiebro: 0.35 }); } } else { e.t += dt; e.g.rotation.x = Math.min(1.5, e.t * e.t * 5); if (e.t > 1.2) e.g.position.y -= dt * 1.4; } }
    for (const e of this.estantes) if (!e.viva && e.t > 2.2) { e.g.removeFromParent(); } for (let i = this.estantes.length - 1; i >= 0; i--) if (!this.estantes[i].viva && this.estantes[i].t > 2.2 && !this.archivado) this.estantes.splice(i, 1);
  }

  /** Ha caído o se deja la planta: todo lo suyo desaparece. */
  fin() {
    if (this.muerto) return; this.muerto = true; for (const l of this.luces) l.m.emissiveIntensity = l.base * 0.12; for (const c of this.charcos) this.quita(c.g); for (const c of this.caidas) { this.quita(c.marca); if (c.bola) this.quita(c.bola); } for (const q of this.paginas) this.quita(q.g); if (this.caeMarca) this.quita(this.caeMarca); this.charcos = []; this.caidas = []; this.paginas = []; this.caeMarca = null;
    for (const e of this.estantes) { e.g.traverse((o) => { if ((o as THREE.Mesh).isMesh && e.viva) this.h.tirable(o, false); }); e.g.removeFromParent(); } this.estantes.length = 0; if (this.rojo) { this.rojo.geometry.dispose(); this.quita(this.rojo); this.rojo = null; } this.fase = -1;
    for (const d of this.ecos) if (d.alive) { animeFx(this.h.scene).descarga(d.center, DATO, 1, 4); d.damage(1e9, null, false, d.center); } this.ecos = [];
  }
}
/** Ecos que suelta: gente de las plantas de arriba. */
const ECOS = ["cyberpistol", "cyberblade", "cyberrifle", "spider"];
const PAGINA = (() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0.55, -0.17, 0, -0.2, 0, 0.035, -0.05, 0, 0, 0.55, 0, 0.035, -0.05, 0.17, 0, -0.2, 0, 0, 0.55, 0.17, 0, -0.2, 0, -0.035, -0.05, 0, 0, 0.55, 0, -0.035, -0.05, -0.17, 0, -0.2, -0.17, 0, -0.2, 0.17, 0, -0.2, 0, 0.035, -0.05, 0.17, 0, -0.2, -0.17, 0, -0.2, 0, -0.035, -0.05]), 3)); return g; })();
const luzDe = (g: THREE.Object3D) => { let m: THREE.MeshStandardMaterial | null = null; g.traverse((o) => { const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (q?.name === "estante_luz") m = q; }); return m as THREE.MeshStandardMaterial | null; };
/** Estantería de datos: armario de servidores de 2,8 m con bandejas, asas, cables y pilotos. */
function estanteria() {
  const g = new THREE.Group(), cuerpo = new THREE.MeshStandardMaterial({ color: 0x1b2026, metalness: 0.65, roughness: 0.45 }), claro = new THREE.MeshStandardMaterial({ color: 0x48525c, metalness: 0.7, roughness: 0.4 }), luz = new THREE.MeshStandardMaterial({ name: "estante_luz", color: 0x060a0e, emissive: DATO, emissiveIntensity: 2.6 });
  const L: Record<string, THREE.BufferGeometry[]> = { c: [], k: [], l: [] }, caja = (q: string, w: number, h: number, d: number, x: number, y: number, z: number) => { const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(); b.translate(x, y, z); L[q].push(b); };
  caja("c", 1.3, 0.14, 0.95, 0, 0.07, 0); caja("c", 1.3, 0.16, 0.95, 0, 2.72, 0); caja("c", 1.16, 2.6, 0.7, 0, 1.4, -0.04); for (const x of [-0.6, 0.6]) for (const z of [-0.42, 0.42]) caja("k", 0.09, 2.6, 0.09, x, 1.4, z);
  for (let i = 0; i < 9; i++) { const y = 0.32 + i * 0.27; caja("k", 1.06, 0.2, 0.08, 0, y, 0.34); for (const x of [-0.46, 0.46]) caja("c", 0.04, 0.14, 0.08, x, y, 0.4); for (let j = 0; j < 5; j++) if ((i * 7 + j * 3) % 4) caja("l", 0.09, 0.028, 0.02, -0.28 + j * 0.14, y + 0.03, 0.39); if (i % 3 === 1) caja("l", 0.6, 0.02, 0.02, 0, y - 0.05, 0.39); } for (const x of [-0.655, 0.655]) caja("l", 0.02, 2.2, 0.05, x, 1.4, 0);
  for (const [q, m] of [["c", cuerpo], ["k", claro], ["l", luz]] as const) { const n = L[q].reduce((a, b) => a + b.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0; for (const b of L[q]) { P.set(b.attributes.position.array, o); N.set(b.attributes.normal.array, o); o += b.attributes.position.array.length; b.dispose(); } const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.BufferAttribute(P, 3)); G.setAttribute("normal", new THREE.BufferAttribute(N, 3)); const M = new THREE.Mesh(G, m); M.castShadow = q !== "l"; g.add(M); }
  return g;
}
