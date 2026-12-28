// Lanzamiento y explosión de las granadas: parábola con gravedad, rebote en el suelo, mecha y efecto según el tipo
// (fragmentación, incendiaria, descarga, racimo, singularidad, adhesiva). Sin luces (el número de luces es fijo):
// todo lo que estalla lo dibuja el motor común de efectos (animefx.ts).
import * as THREE from "three";
import type { Dummy, Element } from "./dummies";
import { GRENADE_KINDS, chainCount, cryoSlow, falloff, fireZone, inkMark, proximityTriggered, sirenDraw, smokeBlind, type GrenadeSpec } from "./grenades";
import { segmentBlocked, rebota } from "./projblock";
import { applyStasis, STASIS } from "./timegrenade";
import { audio, fadeOut, loadSamples, playSample, playSampleAt, sample, soundManifest, type SampleHandle } from "./audio";
import { animeFx, sueloBajo } from "./animefx";
import { Snares } from "./snare";
import { grenadeObject, loadGrenadeModel } from "./grenademodel";

interface Flying { /** Explosivo remoto: ya pegado a una superficie, y segundos hasta estallar una vez dada la orden. */ fijo?: boolean; orden?: number; /** Para los avisos a los enemigos: número y segundos a sus pies. */ id?: number; near?: number; mesh: THREE.Object3D; v: THREE.Vector3; t: number; g: GrenadeSpec; stuck: Dummy | null; stuckOff: THREE.Vector3; mini?: boolean; snd?: SampleHandle | null }
interface Pull { at: THREE.Vector3; t: number; g: GrenadeSpec }
/** Onda de distorsión del pack (negra): esfera que crece al parar el tiempo y se encoge al reanudarlo. */
interface Shock { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; t: number; dur: number; r0: number; r1: number; a0: number; a1: number }
/** Campo de estasis: cúpula tenue, anillo del radio y motas oscuras que suben mientras dura. */
interface Field {
  at: THREE.Vector3; t: number; r: number;
  dome: THREE.Mesh; ring: THREE.Mesh;
  motes: THREE.Points; my: Float32Array; mv: Float32Array;
  loop: SampleHandle | null; released: boolean;
}
/** Humera: nube que corta visión y puntería a los enemigos de dentro mientras dura. */
interface SmokeField { at: THREE.Vector3; t: number; dur: number; r: number; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; /** Bocanadas pendientes. */ puff?: number }
/** Señuelo sonoro: atrae (tira) a los enemigos cercanos hacia el foco durante unos segundos. */
interface SirenField { at: THREE.Vector3; t: number; dur: number; r: number; ring: THREE.Mesh }
/** Charco de fuego de la incendiaria: disco emisivo sobre el suelo con brasas que suben; quema a los enemigos de dentro mientras dura. */
interface FireField {
  at: THREE.Vector3; t: number; tick: number; left: number; dur: number; r: number; dps: number; tickSec: number;
  disc: THREE.Mesh; rim: THREE.Mesh; embers: THREE.Points; ey: Float32Array; ev: Float32Array;
}
/** Marca de tinta sobre un enemigo (esfera emisiva pegada al cuerpo) con su tiempo de vida. */
interface InkMark { obj: THREE.Object3D; t: number }

export interface GrenadeHooks {
  dummies(): Dummy[];
  onHit(d: Dummy, point: THREE.Vector3, dmg: number, element: Element): void;
  /** Cámara (posición y orientación) para colocar los sonidos posicionales de la granada de tiempo. */
  listener(): { pos: THREE.Vector3; quat: THREE.Quaternion };
  /** Marca a un enemigo para el jugador (tinta): el sistema de avisos lo resalta durante `sec` segundos. */
  mark?(d: Dummy, sec: number): void;
}

const geo = new THREE.SphereGeometry(0.07, 10, 8), blastGeo = new THREE.SphereGeometry(1, 16, 12);
// Charco de fuego (radio 1, se escala al de cada granada): disco tenue y borde más brillante, plano horizontal.
const fireDiscGeo = new THREE.CircleGeometry(1, 40), fireRimGeo = new THREE.RingGeometry(0.88, 1, 48);
const shockGeo = new THREE.SphereGeometry(1, 28, 18), domeGeo = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
/**
 * Sonidos de la granada de tiempo, copiados del aporte `Armas Kermet/TimeGrenade` (mp3 del pack, 2009):
 * lanzar = HandTime (zumbido grave que en el pack acompañaba a la mano), cuenta = Timer (4 s de pitidos y tics, que
 * es también la mecha del pack), explosión = TimeExplosion, bucle = Ineffect2 (zumbido lento del tiempo parado) y
 * final = TimeTravel (barrido de rebobinado, que el pack usaba al retroceder el tiempo).
 */
const TIME_SFX = {
  lanzar: "efectos/granada_tiempo_lanzar.ogg",
  cuenta: "mezcla/cuentaTiempo_0.ogg",
  explosion: "efectos/granada_tiempo.ogg",
  bucle: "efectos/granada_tiempo_bucle.ogg",
  final: "efectos/granada_tiempo_final.ogg",
};
/** Negro del DUDV del pack, con un borde frío muy tenue para que se lea la silueta. */
const timeRingGeo = new THREE.RingGeometry(0.95, 1, 64);
const TIME_RIM = 0x2fc8dc;
/** Color cian brillante para el borde fresnel de la cúpula (estilo pack TimeStop/TimeRev). */
const DOME_RIM = 0x00faff;

const SHOCK_VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
// Ruido de valor 3D barato: reproduce el aspecto del sprite DUDV (burbuja negra ondulada) sin texturas ni luces.
const SHOCK_FRAG = `varying vec3 vN; varying vec3 vV; varying vec3 vP;
uniform float uTime; uniform float uAlpha; uniform vec3 uRim;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  float fres = pow(1.0 - abs(dot(n, v)), 2.0);
  float wob = noise(vP * 1.7 + vec3(0.0, uTime * 0.9, uTime * 0.4));
  float band = smoothstep(0.32, 0.9, wob);
  float a = uAlpha * (0.14 + 0.95 * fres) * (0.55 + 0.45 * band);
  if (a < 0.004) discard;
  vec3 col = mix(vec3(0.004, 0.008, 0.01), uRim, clamp(fres * band * 2.4, 0.0, 1.0));
  gl_FragColor = vec4(col, a);
}`;

// Cúpula de estasis: fresnel cian fuerte + ruido de bandas (estilo TimeRev del pack), sin luces reales.
const DOME_VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const DOME_FRAG = `varying vec3 vN; varying vec3 vV; varying vec3 vP;
uniform float uTime; uniform float uAlpha; uniform vec3 uRim;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  float fres = pow(1.0 - abs(dot(n, v)), 2.5);
  float wob = noise(vP * 1.5 + vec3(0.0, uTime * 0.7, uTime * 0.3));
  float band = smoothstep(0.25, 0.85, wob);
  float a = uAlpha * (0.24 + 0.76 * fres) * (0.55 + 0.45 * band);
  if (a < 0.005) discard;
  vec3 col = mix(vec3(0.0, 0.02, 0.03), uRim, clamp(fres * (0.35 + band * 1.3) + (band > 0.96 ? 0.12 : 0.0), 0.0, 1.0));
  gl_FragColor = vec4(col, a);
}`;

function distortionMat(alpha: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SHOCK_VERT, fragmentShader: SHOCK_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: alpha }, uRim: { value: new THREE.Color(TIME_RIM) } },
  });
}

function domeMat(alpha: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: alpha }, uRim: { value: new THREE.Color(DOME_RIM) } },
  });
}
/** Punto blando para las motas (canvas 32×32; una sola textura para todas las granadas). */
let moteTex: THREE.Texture | null = null;
function softDot(): THREE.Texture {
  if (!moteTex) {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const g = c.getContext("2d")!;
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.45, "rgba(255,255,255,0.4)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32); moteTex = new THREE.CanvasTexture(c);
  }
  return moteTex;
}

export class GrenadeFx {
  private flying: Flying[] = []; private pulls: Pull[] = [];
  private shocks: Shock[] = []; private fields: Field[] = []; private deadHold = new Map<Dummy, number>();
  private smokes: SmokeField[] = []; private sirens: SirenField[] = []; private inks: InkMark[] = [];
  private fires: FireField[] = [];
  /** Cúpulas de estasis activas (aún sin soltar): para congelar ragdolls y restos dentro. */
  stasisZones(): { at: THREE.Vector3; r: number }[] { return this.fields.filter((f) => !f.released).map((f) => ({ at: f.at, r: f.r })); }
  constructor(private scene: THREE.Scene, private hooks: GrenadeHooks) {
    void loadGrenadeModel();
    this.cepos = new Snares(scene, { dummies: () => this.hooks.dummies(), boom: (g, at) => this.explode(g, at, 1), suena: (q, at) => this.sonidoCepo(q, at) });
    void loadSamples(Object.values(TIME_SFX)); // (del aporte TimeGrenade, recortados a lo que suena y en OGG)
  }

  readonly cepos: Snares;
  /** Salto seco con muelle, latigazo de los doce haces y silbido al echarse encima. */
  private sonidoCepo(que: "salta" | "tiende" | "salto", at: THREE.Vector3) {
    const { pos, quat } = this.hooks.listener(), e = soundManifest?.efectos; at = at.clone();
    const pon = (k: string, vol: number, rate: number, delay = 0) => { const l = e?.[k as keyof typeof e] as string[] | undefined; if (l?.length) setTimeout(() => playSampleAt(sample(l[Math.floor(Math.random() * l.length)]), vol, at, pos, quat, { rate, fadeIn: 0.002 }), delay * 1000); };
    if (que === "salta") { pon("sacar_arma", 0.5, 1.35); pon("lanzar_granada", 0.4, 0.8, 0.03); }
    else if (que === "tiende") for (let i = 0; i < 4; i++) pon("bala_metal", 0.3 - i * 0.04, 1.25 + i * 0.12, 0.02 + i * 0.045);
    else { pon("melee_cuchillo_swing", 0.7, 0.75); pon("sacar_arma", 0.45, 1.6); }
  }
  /** Lanza desde `from` en la dirección de la mirada (algo hacia arriba), a unos 13 m/s. */
  throw(g: GrenadeSpec, from: THREE.Vector3, dir: THREE.Vector3) {
    const m = grenadeObject(null, g.kind, g.rarity, g.kind === "remote" ? 0.24 : 0.13);
    m.position.copy(from); this.scene.add(m);
    const v = dir.clone().normalize().multiplyScalar(13).add(new THREE.Vector3(0, 3.5, 0));
    const f: Flying = { mesh: m, v, t: g.fuse, g, stuck: null, stuckOff: new THREE.Vector3() };
    if (g.kind === "time") {
      // La de tiempo tiene sus propios sonidos del pack: lanzar y cuenta (el Timer del pack dura 4 s; aquí la mecha 1,6)
      const { pos, quat } = this.hooks.listener();
      playSampleAt(sample(TIME_SFX.lanzar), 0.5, from, pos, quat, { dur: 0.55, fadeOut: 0.4 });
      f.snd = playSampleAt(sample(TIME_SFX.cuenta), 0.45, from, pos, quat, { dur: Math.max(0.4, g.fuse), fadeOut: 0.14 });
    } else {
      const l = soundManifest?.efectos.lanzar_granada; if (l?.length) playSample(sample(l[0]), 0.5);
    }
    this.flying.push(f);
  }

  /** Las que están a punto de estallar cerca del suelo: los enemigos se apartan. La pegajosa ya pegada no se esquiva; humo, sirena y tinta no hacen daño. */
  threats(): { id: number; at: THREE.Vector3; r: number; age: number }[] {
    return this.flying.filter((f) => !f.stuck && !f.mini && f.near !== undefined && !/^(smoke|siren|ink|snare|remote)$/.test(f.g.kind)).map((f) => ({ id: f.id!, at: f.mesh.position, r: f.g.radius, age: f.near! }));
  }
  private nextId = 1;
  /** Explosivos remotos puestos o en el aire que aún no tienen la orden. */
  get remotas() { return this.flying.reduce((n, f) => n + (f.g.kind === "remote" && f.orden === undefined ? 1 : 0), 0); }
  /** Orden de estallar: van uno tras otro, muy seguidos, del más antiguo al más nuevo. Devuelve cuántos. */
  detonaRemotas(): number { let n = 0; for (const f of this.flying) if (f.g.kind === "remote" && f.orden === undefined) f.orden = 0.05 + n++ * 0.09; return n; }
  /** Vuelo del explosivo remoto: parábola hasta que toca pared, suelo o enemigo, y ahí se queda, tumbado sobre la superficie. */
  private vuelaRemota(f: Flying, dt: number) {
    if (f.stuck) { if (f.stuck.group.parent) f.mesh.position.copy(f.stuck.group.position).add(f.stuckOff); }
    else if (!f.fijo) {
      const antes = f.mesh.position.clone(); f.v.y -= 18 * dt; f.mesh.position.addScaledVector(f.v, dt); f.mesh.rotation.x += dt * 9; f.mesh.rotation.z += dt * 4;
      const p = segmentBlocked(antes, f.mesh.position), n = new THREE.Vector3(0, 1, 0);
      if (p) { const e = 0.03; for (const [x, y, z] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) { const q = new THREE.Vector3(x, y, z); if (q.dot(f.v) < 0 && !segmentBlocked(p.clone().addScaledVector(q, 1e-3), p.clone().addScaledVector(q, e)) && segmentBlocked(p.clone().addScaledVector(q, e), p.clone().addScaledVector(q, -e))) { n.copy(q); break; } } }
      const pega = () => { f.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); f.mesh.rotateY(Math.random() * 6.28); const l = soundManifest?.efectos.rebote_duro; if (l?.length) playSample(sample(l[0]), 0.35, 1.3); };
      if (p || f.mesh.position.y < 0.105) { if (p) f.mesh.position.copy(p).addScaledVector(n, 0.105); else f.mesh.position.y = 0.105; f.fijo = true; f.v.set(0, 0, 0); pega(); }
      else for (const d of this.hooks.dummies()) if (d.alive && d.center.distanceTo(f.mesh.position) < 0.7 * (d.kind.scale ?? 1)) { n.copy(f.v).negate().normalize(); f.stuck = d; f.stuckOff.copy(f.mesh.position).sub(d.group.position); pega(); break; }
    }
    f.t += dt; const led = Math.floor(f.t * (f.orden === undefined ? 1.6 : 16)) % 2 === 0;
    f.mesh.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.name === "testigo_remoto") m.emissiveIntensity = led ? 2.4 : 0.15; });
    if (f.orden !== undefined && (f.orden -= dt) <= 0) { this.scene.remove(f.mesh); this.flying.splice(this.flying.indexOf(f), 1); this.explode(f.g, f.mesh.position.clone(), 1); }
  }
  update(dt: number) {
    this.nucleos = this.nucleos.filter((n) => { n.t += dt; n.mat.opacity = 0.7 * Math.max(0, 1 - n.t / 0.12); if (n.t < 0.12) return true; this.scene.remove(n.m); n.mat.dispose(); return false; });
    this.cepos.update(dt);
    for (const f of [...this.flying]) {
      if (f.g.kind === "remote") { f.id ??= this.nextId++; this.vuelaRemota(f, dt); continue; }
      f.t -= dt; f.id ??= this.nextId++; if (f.near !== undefined) f.near += dt; else if (f.v.y <= 0.1 && f.mesh.position.y - sueloBajo(f.mesh.position) < 1.2) f.near = 0; // (a la vista desde que cae a los pies)
      if (f.stuck) f.mesh.position.copy(f.stuck.group.position).add(f.stuckOff);
      else {
        const antes = f.mesh.position.clone(); f.v.y -= 18 * dt; f.mesh.position.addScaledVector(f.v, dt); f.mesh.rotation.x += dt * Math.min(12, f.v.length() * 4);
        // Muros, cajas y pisos del nivel; por debajo de todo, el suelo a altura 0
        let sp = rebota(antes, f.mesh.position, f.v, 0.07);
        if (f.mesh.position.y < 0.07) { f.mesh.position.y = 0.07; const g = Math.abs(f.v.y); sp = Math.max(sp, g); if (g > 1.5) { f.v.y *= -0.35; f.v.x *= 0.6; f.v.z *= 0.6; } else f.v.set(f.v.x * 0.9, 0, f.v.z * 0.9); }
        if (sp > 1.5) {
            // (tarea 7: el rebote suena según la fuerza del golpe: duro, medio o suave, con algo de variación de tono)
            const key = sp > 6 ? "rebote_duro" : sp > 3 ? "rebote_medio" : "rebote_granada";
            const l = soundManifest?.efectos[key] ?? soundManifest?.efectos.rebote_granada;
            if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), Math.min(0.45, 0.12 + sp * 0.04), 0.94 + Math.random() * 0.12);
        }
        // Adhesiva: se pega al primer enemigo que toca
        if (f.g.kind === "sticky" && !f.mini) for (const d of this.hooks.dummies()) {
          if (!d.alive) continue;
          const c = d.center; if (c.distanceTo(f.mesh.position) < 0.7 * (d.kind.scale ?? 1)) { f.stuck = d; f.stuckOff.copy(f.mesh.position).sub(d.group.position); f.t = Math.min(f.t, f.g.fuse); break; }
        }
      }
      // La cuenta de la de tiempo sigue a la granada mientras vuela
      if (f.snd) { const { pos, quat } = this.hooks.listener(); f.snd.place?.(f.mesh.position, pos, quat); }
      // Fragmentación dirigida: ya asentada, revienta en cuanto detecta movimiento cerca
      if (f.g.kind === "dirfrag" && !f.mini && Math.abs(f.v.y) < 0.5 && f.mesh.position.y - sueloBajo(f.mesh.position) < 0.2) for (const d of this.hooks.dummies()) {
        if (!d.alive) continue;
        if (proximityTriggered("dirfrag", d.center.distanceTo(f.mesh.position), Math.hypot(f.v.x, f.v.z))) { f.t = 0; break; }
      }
      // Cepo láser: no estalla; en cuanto acaba la mecha y se ha parado, salta y tiende los haces
      if (f.g.kind === "snare" && f.t <= 0) { if (f.t > -1.2 && (Math.hypot(f.v.x, f.v.z) > 1.2 || f.mesh.position.y - sueloBajo(f.mesh.position) > 0.25)) continue; this.flying.splice(this.flying.indexOf(f), 1); this.cepos.arma(f.g, f.mesh, f.mesh.position); continue; }
      if (f.t <= 0) { this.scene.remove(f.mesh); this.flying.splice(this.flying.indexOf(f), 1); this.detonate(f.g, f.mesh.position.clone(), f.mini); }
    }
    // Singularidad: atrae durante 1 s y estalla
    for (const p of [...this.pulls]) {
      p.t -= dt; { const c = p.at.clone().setY(p.at.y + 0.9); this.fx.vortice(c, 0x9a6aff, p.g.radius, dt); this.fx.esfera(c, 0x6a30ff, 0.2 + 0.3 * (1 - Math.max(0, p.t)), dt, 2); }
      for (const d of this.hooks.dummies()) {
        if (!d.alive) continue;
        const to = p.at.clone().sub(d.group.position); to.y = 0; const dist = to.length();
        if (dist < p.g.radius * 1.5 && dist > 0.4) d.group.position.addScaledVector(to.normalize(), Math.min(dist - 0.4, 9 * dt));
      }
      if (p.t <= 0) { this.pulls.splice(this.pulls.indexOf(p), 1); this.explode(p.g, p.at, 1); }
    }
    // Ondas de distorsión: la que para el tiempo (crece) y la que lo reanuda (se encoge)
    for (const s of [...this.shocks]) {
      s.t += dt; const k = Math.min(1, s.t / s.dur), e = 1 - (1 - k) * (1 - k);
      s.mesh.scale.setScalar(Math.max(0.04, s.r0 + (s.r1 - s.r0) * e));
      s.mat.uniforms.uTime.value = s.t;
      s.mat.uniforms.uAlpha.value = s.a0 + (s.a1 - s.a0) * k;
      if (k >= 1) { this.scene.remove(s.mesh); this.shocks.splice(this.shocks.indexOf(s), 1); }
    }
    // Campo de estasis: cúpula y motas se apagan al soltar; al llegar a los 3 s suena el final y el tiempo se reanuda
    // (quien muere dentro sin ragdoll —robots, drones— se queda a su altura hasta que se reanuda el tiempo)
    const zones = this.stasisZones();
    if (zones.length || this.deadHold.size) for (const d of this.hooks.dummies()) {
      const p = d.group.position;
      if (d.alive || d.ragdolled || !zones.some((z) => Math.hypot(p.x - z.at.x, p.z - z.at.z) < z.r)) { this.deadHold.delete(d); continue; }
      const y = this.deadHold.get(d) ?? p.y; this.deadHold.set(d, y); p.y = y;
    }
    for (const f of [...this.fields]) {
      f.t += dt;
      const { pos, quat } = this.hooks.listener();
      f.loop?.place?.(f.at, pos, quat);
      const fade = f.t > STASIS.dur ? Math.max(0, 1 - (f.t - STASIS.dur) / 0.55) : 1;
      const dm = f.dome.material as THREE.ShaderMaterial;
      dm.uniforms.uTime.value = f.t; dm.uniforms.uAlpha.value = (0.85 + 0.08 * Math.sin(f.t * 3)) * Math.min(1, f.t * 4) * fade;
      (f.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      // Motas: suben despacio y el grupo gira muy lento (el «remolino» del TimeRev del pack)
      const p = f.motes.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < f.my.length; i++) {
        f.my[i] += f.mv[i] * dt;
        if (f.my[i] > 2.9) f.my[i] = 0.1;
        p.setY(i, f.my[i]);
      }
      p.needsUpdate = true;
      f.motes.rotation.y += dt * 0.07;
      (f.motes.material as THREE.PointsMaterial).opacity = 0.7 * fade;
      if (!f.released && f.t >= STASIS.dur) {
        f.released = true;
        // Final: barrido del pack (TimeTravel) y la contracción TimeStart (más visible)
        playSampleAt(sample(TIME_SFX.final), 0.42, f.at, pos, quat, { dur: 1.3, fadeOut: 0.9 });
        this.shock(f.at, f.r, 0.2, 0.9, 0.7, 0.7);
      }
      if (f.t >= STASIS.dur + 0.6) {
        this.scene.remove(f.dome, f.ring, f.motes);
        f.motes.geometry.dispose(); (f.motes.material as THREE.PointsMaterial).dispose();
        this.fields.splice(this.fields.indexOf(f), 1);
      }
    }
    // Humera: la nube se abre y, mientras dura, frena y empeora la puntería de los enemigos de dentro
    const blind = smokeBlind("smoke");
    for (const s of [...this.smokes]) {
      s.t += dt;
      const grow = Math.min(1, s.t * 2);
      if (s.t < s.dur) { s.puff = (s.puff ?? 0) + dt * 9; while (s.puff >= 1) { s.puff--; const a = Math.random() * Math.PI * 2, q = Math.sqrt(Math.random()) * s.r * 0.75 * grow; this.fx.humo(new THREE.Vector3(s.at.x + Math.cos(a) * q, s.at.y + 0.5 + Math.random() * 1.3, s.at.z + Math.sin(a) * q), s.r * 0.36, 1, GRENADE_KINDS.smoke.color, 2.6, 0.42); } }
      s.mesh.scale.setScalar(s.r * (0.55 + 0.45 * grow));
      s.mat.opacity = 0.55 * (s.t < s.dur ? 1 : Math.max(0, 1 - (s.t - s.dur) / 0.8));
      if (blind) for (const d of this.hooks.dummies()) {
        if (!d.alive) continue;
        if (d.center.distanceTo(s.at) < s.r) d.slow(0.3, blind.slow);
      }
      if (s.t > s.dur + 0.8) { this.scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mat.dispose(); this.smokes.splice(this.smokes.indexOf(s), 1); }
    }
    // Señuelo sonoro: tira suavemente de los enemigos de la zona hacia el foco (y hace sonar su anillo)
    for (const s of [...this.sirens]) {
      s.t += dt;
      if (Math.floor(s.t / 0.55) !== Math.floor((s.t - dt) / 0.55)) this.fx.pulso(s.at.clone().setY(s.at.y + 0.4), GRENADE_KINDS.siren.color, s.r * 0.6, 0.7); // (ondas de sonido que se abren)
      s.ring.scale.setScalar(1 + Math.sin(s.t * 5) * 0.08); (s.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.6 * (1 - s.t / s.dur));
      for (const d of this.hooks.dummies()) {
        if (!d.alive) continue;
        const to = s.at.clone().sub(d.group.position).setY(0);
        if (to.length() < s.r && to.length() > 0.6) d.group.position.addScaledVector(to.normalize(), Math.min(to.length() - 0.6, 3.5 * dt));
      }
      if (s.t > s.dur) { this.scene.remove(s.ring); (s.ring.material as THREE.Material).dispose(); this.sirens.splice(this.sirens.indexOf(s), 1); }
    }
    // Charco de fuego: lame y, cada tick, quema a los enemigos que tiene encima (les renueva el estado de quemado)
    for (const f of [...this.fires]) {
      f.t += dt;
      const fade = f.t < f.dur ? Math.min(1, f.t * 8) : Math.max(0, 1 - (f.t - f.dur) / 0.6);
      if (f.t < f.dur) this.fx.llamas(new THREE.Vector3(f.at.x, Math.max(0, f.at.y - 0.05), f.at.z), 0xff7a1e, f.r * 0.92, dt, fade);
      const flick = 0.78 + 0.22 * Math.sin(f.t * 21) * Math.sin(f.t * 7.3);
      (f.disc.material as THREE.MeshBasicMaterial).opacity = 0.22 * flick * fade;
      (f.rim.material as THREE.MeshBasicMaterial).opacity = 0.35 * fade;
      f.disc.scale.setScalar(f.r * (0.97 + 0.03 * Math.sin(f.t * 11)));
      // Brasas: suben y vuelven a empezar desde el suelo
      const p = f.embers.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < f.ey.length; i++) {
        f.ey[i] += f.ev[i] * dt;
        if (f.ey[i] > 1) f.ey[i] = 0;
        p.setY(i, f.ey[i]);
      }
      p.needsUpdate = true;
      f.embers.rotation.y += dt * 0.3;
      (f.embers.material as THREE.PointsMaterial).opacity = 0; // (las brasas las pone animefx)
      f.tick += dt;
      if (f.tick >= f.tickSec && f.left > 0) {
        f.tick -= f.tickSec; f.left--;
        for (const d of this.hooks.dummies()) {
          if (!d.alive || d.center.y - f.at.y > 2) continue; // (los que vuelan alto no pisan el fuego)
          if (Math.hypot(d.center.x - f.at.x, d.center.z - f.at.z) > f.r + 0.3 * (d.kind.scale ?? 1)) continue;
          this.hooks.onHit(d, d.center, f.dps * f.tickSec, "fuego");
        }
      }
      if (f.t > f.dur + 0.6) this.removeFire(f);
    }
    // Tinta: la marca pegada al enemigo parpadea y se retira al caducar
    for (const m of [...this.inks]) {
      m.t -= dt;
      const mat = (m.obj as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (mat) mat.opacity = 0.55 + 0.35 * Math.sin(m.t * 8);
      if (m.t <= 0 || !m.obj.parent) { m.obj.removeFromParent(); this.inks.splice(this.inks.indexOf(m), 1); }
    }
  }

  /** Añade una onda de distorsión negra (esfera) de `r0` a `r1` metros con la opacidad de `a0` a `a1`. */
  private shock(at: THREE.Vector3, r0: number, r1: number, dur: number, a0: number, a1: number) {
    const mat = distortionMat(a0), mesh = new THREE.Mesh(shockGeo, mat);
    mesh.position.copy(at); mesh.scale.setScalar(Math.max(0.04, r0)); this.scene.add(mesh);
    this.shocks.push({ mesh, mat, t: 0, dur, r0, r1, a0, a1 });
  }

  /** Retira TODO lo vivo de las granadas (en vuelo, atracción, ondas, estasis, humo, señuelos, fuego y tinta) al cambiar de zona o de partida. */
  clear() {
    this.cepos.clear();
    for (const f of this.flying) { if (f.snd) fadeOut(f.snd); this.scene.remove(f.mesh); }
    for (const s of this.shocks) { this.scene.remove(s.mesh); s.mat.dispose(); }
    for (const f of this.fields) {
      this.scene.remove(f.dome, f.ring, f.motes); f.motes.geometry.dispose();
      for (const m of [f.dome.material, f.ring.material, f.motes.material]) (m as THREE.Material).dispose();
      if (f.loop) fadeOut(f.loop);
    }
    for (const n of this.nucleos) { this.scene.remove(n.m); n.mat.dispose(); }
    for (const s of this.smokes) { this.scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mat.dispose(); }
    for (const s of this.sirens) { this.scene.remove(s.ring); (s.ring.material as THREE.Material).dispose(); }
    for (const f of [...this.fires]) this.removeFire(f); // (copia: removeFire hace splice y el bucle directo se saltaba el segundo charco)
    for (const m of this.inks) m.obj.removeFromParent();
    this.flying = []; this.pulls = []; this.shocks = []; this.fields = []; this.nucleos = []; this.deadHold.clear();
    this.smokes = []; this.sirens = []; this.fires = []; this.inks = [];
  }

  /** Retira un charco de fuego (al apagarse o al limpiar la zona). */
  private removeFire(f: FireField) {
    for (const o of [f.disc, f.rim, f.embers]) { this.scene.remove(o); (o.material as THREE.Material).dispose(); }
    f.embers.geometry.dispose();
    this.fires.splice(this.fires.indexOf(f), 1);
  }

  private detonate(g: GrenadeSpec, at: THREE.Vector3, mini = false) {
    if (g.kind === "time") { this.timeBlast(g, at); return; }
    if (g.kind === "smoke") { this.smokeBlast(g, at); return; }
    if (g.kind === "siren") { this.sirenBlast(g, at); return; }
    if (g.kind === "singularity" && !mini) { this.pulls.push({ at, t: 1, g }); this.fx.pulso(at, 0x9a6aff, g.radius * 0.6, 0.6); return; }
    this.explode(g, at, mini ? 0.45 : 1);
    if (mini) return;
    // Incendiaria: además del estallido deja un charco de fuego que sigue quemando unos segundos
    this.fireBlast(g, at);
    // Congelación: además de estallar, ralentiza a todos los de la zona
    const chill = cryoSlow(g.kind);
    if (chill) for (const d of this.hooks.dummies()) if (d.alive && d.center.distanceTo(at) < g.radius) d.slow(chill.slow, chill.factor);
    // Choque en cadena: el rayo salta a los 2 enemigos más cercanos (3 en total)
    if (g.kind === "shockchain") this.chainShock(g, at);
    // Tinta: marca a los enemigos de la zona para el jugador
    const mk = inkMark(g.kind);
    if (mk) this.inkBlast(g, at, mk);
    if (g.kind === "cluster" && !mini) {
      // Racimo: 4 bombetas que saltan alrededor y estallan algo después
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.random() * 0.5, m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xc8a040 }));
        m.position.copy(at).setY(at.y + 0.23); this.scene.add(m);
        this.flying.push({ mesh: m, v: new THREE.Vector3(Math.cos(a) * 4, 5, Math.sin(a) * 4), t: 0.7 + i * 0.12, g, stuck: null, stuckOff: new THREE.Vector3(), mini: true });
      }
    }
  }

  private explode(g: GrenadeSpec, at: THREE.Vector3, scale: number) {
    const def = GRENADE_KINDS[g.kind], r = g.radius * (scale < 1 ? 0.6 : 1), dmgG = { damage: g.damage * scale, radius: r }; this.cepos.golpe(at, r);
    for (const d of this.hooks.dummies()) {
      if (!d.alive) continue;
      const c = d.center, dist = Math.max(0, c.distanceTo(at) - 0.3 * (d.kind.scale ?? 1)), dmg = segmentBlocked(at, c) ? 0 : falloff(dmgG, dist);
      if (dmg > 0) { this.hooks.onHit(d, c, dmg, def.element); d.push(c.clone().sub(at).setY(0).normalize(), (def.element === "explosive" ? 1.2 : 0.5) * scale); }
    }
    // (las de carga explosiva y las incendiarias arden como fuego de verdad; las de energía, con su color y sus rayos)
    const fire = def.element === "explosive" && g.kind !== "orb" || def.element === "fuego", color = fire ? 0xff8420 : def.color, mist = g.kind === "cryo";
    this.fx.explosion(at, color, r * (mist ? 0.5 : 0.62), { rayos: def.element === "electrico" || g.kind === "singularity" || g.kind === "orb", humo: !mist });
    { const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }), m = new THREE.Mesh(blastGeo, mat); m.position.copy(at); m.scale.setScalar(r * 0.1); this.scene.add(m); this.nucleos.push({ m, mat, t: 0 }); } // (corazón blanco: dos o tres fotogramas)
    if (def.element === "electrico") this.fx.onda(at.clone().setY(sueloBajo(at)), color, r, "energia");
    if (mist) { const y = sueloBajo(at), p = at.clone().setY(y); this.fx.cristales(p, 0x8ad8ff, r * 0.55, 26, 2.6, 0.9); this.fx.anillo(p.clone().setY(y + 0.05), 0x8ad8ff, r, 0.7); this.fx.humo(p.clone().setY(y + 0.3), r * 0.45, 7, 0x9fdcff, 1.8, 0.55); }
    const l = soundManifest?.efectos.explosion ?? [], f = l[Math.floor(Math.random() * l.length)];
    if (f) playSample(sample(f), 0.44 * (scale < 1 ? 0.6 : 1), scale < 1 ? 1.15 : 1); // (textura; la pegada la pone fxsound.ts)
    const gr = soundManifest?.efectos.explosion_grave; if (gr?.length && scale >= 1) playSample(sample(gr[0]), 0.3);
    void audio;
  }

  private nucleos: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number }[] = [];
  private get fx() { return animeFx(this.scene); }

  /** Humera: nube opaca (esfera emisiva tenue, sin luces) que dura unos segundos cerca del suelo. */
  private smokeBlast(g: GrenadeSpec, at: THREE.Vector3) {
    const mat = new THREE.MeshBasicMaterial({ color: GRENADE_KINDS.smoke.color, transparent: true, opacity: 0.55, depthWrite: false });
    const mesh = new THREE.Mesh(blastGeo, mat); mesh.position.copy(at).setY(Math.max(0.6, at.y)); mesh.visible = false; this.scene.add(mesh); // (se ve el humo con volumen de animefx; la esfera queda de referencia)
    this.smokes.push({ at: at.clone(), t: 0, dur: 5, r: g.radius, mesh, mat });
    this.fx.humo(at.clone().setY(at.y + 0.8), g.radius * 0.35, 12, GRENADE_KINDS.smoke.color, 2.4, 0.42); this.fx.anillo(at.clone().setY(sueloBajo(at) + 0.05), GRENADE_KINDS.smoke.color, g.radius * 0.8, 0.5, 0.5);
    // (tarea 7: la humera tiene sus propias muestras; si faltan, cae a la explosión de siempre)
    const humo = soundManifest?.efectos.humo, l = humo?.length ? humo : soundManifest?.efectos.explosion ?? [], f = l[Math.floor(Math.random() * l.length)];
    if (f) playSample(sample(f), humo?.length ? 0.45 : 0.35, humo?.length ? 0.95 : 0.8);
  }

  /** Charco de fuego: disco emisivo anaranjado y brasas que suben; cada `tick` quema a los enemigos que tiene encima. */
  private fireBlast(g: GrenadeSpec, at: THREE.Vector3) {
    const z = fireZone(g); if (!z) return;
    const y = Math.max(0.07, at.y);
    const layer = (geo: THREE.BufferGeometry, color: number, opacity: number, lift: number) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(at.x, y + lift, at.z); m.scale.setScalar(z.radius); this.scene.add(m); return m;
    };
    const disc = layer(fireDiscGeo, 0xff6a1e, 0.5, 0), rim = layer(fireRimGeo, 0xffc25a, 0.9, 0.01);
    // Brasas: puntos suaves (la misma textura de las motas de la granada de tiempo) repartidos por el disco
    const N = 24, base = new Float32Array(N * 3), ey = new Float32Array(N), ev = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * 0.9;
      base[i * 3] = Math.cos(a) * rr; base[i * 3 + 2] = Math.sin(a) * rr;
      ey[i] = Math.random(); ev[i] = 0.35 + Math.random() * 0.45;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(base, 3));
    const embers = new THREE.Points(geom, new THREE.PointsMaterial({ color: 0xffb050, size: 0.22, map: softDot(), transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true }));
    embers.position.set(at.x, y + 0.1, at.z); embers.scale.setScalar(z.radius); this.scene.add(embers);
    this.fires.push({ at: at.clone(), t: 0, tick: 0, left: Math.round(z.seconds / z.tick), dur: z.seconds, r: z.radius, dps: z.dps, tickSec: z.tick, disc, rim, embers, ey, ev });
  }

  /** Señuelo sonoro: anillo de ondas que atrae a los enemigos cercanos durante unos segundos. */
  private sirenBlast(g: GrenadeSpec, at: THREE.Vector3) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: GRENADE_KINDS.siren.color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(at).setY(sueloBajo(at) + 0.1); ring.scale.setScalar(g.radius * 0.5); this.scene.add(ring);
    this.sirens.push({ at: at.clone().setY(sueloBajo(at)), t: 0, dur: sirenDraw("siren"), r: g.radius, ring });
    this.fx.pulso(at, GRENADE_KINDS.siren.color, g.radius * 0.6, 0.6);
    const l = soundManifest?.efectos.explosion ?? [], f = l[Math.floor(Math.random() * l.length)]; if (f) playSample(sample(f), 0.4, 1.3);
  }

  /** Choque en cadena: busca a los enemigos más cercanos y les salta el rayo (3 en total). */
  private chainShock(g: GrenadeSpec, at: THREE.Vector3) {
    const targets = this.hooks.dummies().filter((d) => d.alive && d.center.distanceTo(at) < g.radius * 2)
      .sort((a, b) => a.center.distanceTo(at) - b.center.distanceTo(at)).slice(0, Math.max(1, chainCount("shockchain")));
    let from = at.clone();
    for (const d of targets) {
      if (segmentBlocked(from, d.center)) break;
      this.fx.rayo(from, d.center, GRENADE_KINDS.shockchain.color, { ancho: 0.07, vida: 0.35, ramas: 4 }); this.fx.descarga(d.center, GRENADE_KINDS.shockchain.color);
      this.hooks.onHit(d, d.center, g.damage * 0.4, "electrico"); from = d.center.clone();
    }
  }

  /** Tinta: marca visualmente (esfera violeta pegada al cuerpo) a los enemigos de la zona para el jugador. */
  private inkBlast(g: GrenadeSpec, at: THREE.Vector3, sec: number) {
    for (const d of this.hooks.dummies()) {
      if (!d.alive || d.center.distanceTo(at) > g.radius) continue;
      this.hooks.mark?.(d, sec);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: GRENADE_KINDS.ink.color, transparent: true, opacity: 0.7, depthWrite: false }));
      m.position.copy(d.center).sub(d.group.position); m.scale.set(1, 1.4, 1); d.group.add(m);
      this.inks.push({ obj: m, t: sec });
    }
    this.fx.humo(at.clone().setY(at.y + 0.5), g.radius * 0.3, 9, GRENADE_KINDS.ink.color, 1.6, 0.16);
  }

  /**
   * Granada de tiempo: algo de daño al estallar y suspende en el aire a los enemigos del radio con línea de visión (timegrenade.ts
   * decide quién sube, quién queda parado y quién se ralentiza). Visual como el pack: burbuja negra de distorsión que
   * crece al parar el tiempo (TimeStop), cúpula tenue con motas negras que suben (TimeRev) y, al soltar, la burbuja
   * que se encoge (TimeStart). Sin luces nuevas; 3 mallas y un Points por granada.
   */
  private timeBlast(g: GrenadeSpec, at: THREE.Vector3) {
    const r = g.radius;
    for (const d of this.hooks.dummies()) {
      if (!d.alive) continue;
      // Primero la explosión (algo de daño, con línea de visión); quien sobreviva queda suspendido
      const c = d.center, dmg = segmentBlocked(at, c) ? 0 : falloff(g, Math.max(0, c.distanceTo(at) - 0.3 * (d.kind.scale ?? 1)));
      if (dmg > 0) { this.hooks.onHit(d, c, dmg, null); if (!d.alive) d.push(c.clone().sub(at).setY(0).normalize(), 1.4); }
      if (d.alive) applyStasis(d, at, r); // (vivo: congelado; muerto: despedido)
    }
    const { pos, quat } = this.hooks.listener();
    // Onda de distorsión (TimeStop): crece de 0,35 a r en 1 s, más visible al inicio
    this.shock(at, 0.35, r * 1.15, 1, 1, 0);
    // Cúpula de estasis (TimeRev): oscurece por dentro (la escena es muy clara: sumar luz no se vería) con borde cian
    const dome = new THREE.Mesh(domeGeo, domeMat(0));
    dome.position.copy(at).setY(Math.max(0.02, at.y)); dome.scale.setScalar(r); this.scene.add(dome);
    // Anillo del radio más grueso y visible (borde fresnel del pack)
    const ring = new THREE.Mesh(timeRingGeo, new THREE.MeshBasicMaterial({ color: 0x00faff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(at).setY(sueloBajo(at) + 0.08); ring.scale.setScalar(r); this.scene.add(ring);
    // Motas oscuras que suben (TimeRev: partículas lentas hacia arriba)
    const N = 90, base = new Float32Array(N * 3), my = new Float32Array(N), mv = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r * 0.95;
      base[i * 3] = Math.cos(a) * rr; base[i * 3 + 1] = 0.15 + Math.random() * 0.5; base[i * 3 + 2] = Math.sin(a) * rr;
      my[i] = base[i * 3 + 1]; mv[i] = 0.3 + Math.random() * 0.5;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(base, 3));
    const motes = new THREE.Points(geom, new THREE.PointsMaterial({ color: 0x0a4650, size: 0.3, map: softDot(), transparent: true, opacity: 0.7, depthWrite: false, sizeAttenuation: true }));
    motes.position.set(at.x, sueloBajo(at), at.z); this.scene.add(motes);
    // Sonidos del pack: explosión + bucle de estasis (posicionales al punto de la granada)
    playSampleAt(sample(TIME_SFX.explosion), 0.7, at, pos, quat, { dur: 2.15, fadeOut: 0.35 });
    const loop = playSampleAt(sample(TIME_SFX.bucle), 0.34, at, pos, quat, { dur: STASIS.dur + 0.55, fadeIn: 0.25, fadeOut: 0.75 });
    this.fields.push({ at: at.clone(), t: 0, r, dome, ring, motes, my, mv, loop, released: false });
  }
}
