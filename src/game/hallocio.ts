// Ocio del hall que se compra en Intendencia (24/12): máquina de impacto, canasta, proyector holográfico, perro robot, máquina de
// cápsulas, gramola, consola de ambiente y bailarín holográfico. Las cuentas están en ocio.ts; aquí, lo que se ve, se oye y se usa.
// Los modelos (assets/hall/ocio_*.glb, una malla con textura) solo se cargan al comprarlos o al abrir la tienda. Sin luces nuevas.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { t } from "../i18n";
import type { WeaponSpec } from "../weapons/types";
import { audio, cueMat, out, playSample, sample, soundManifest } from "./audio";
import { holoMalla } from "./energiamat";
import { HUMANOID_FOR_KIND, isHumanoidShape, lejosDe, loadEnemyModel, loadHumanoidModel, type EnemyModel } from "./enemymodels";
import type { HallProp, HallPropId } from "./hallprops";
import { materia, resuena } from "./materia";
import { aguja, BAILES, capLibre, diaDe, DISCOS, fuerza, lanza, MOODS, pasoPelota, PERRO_MODOS, PREMIOS, puntosDe, rango, R_PELOTA, R_ARO, sacaCapsula, TABLERO, type Aro, type Mood, type Ocio, type Pelota } from "./ocio";
import type { PropPart, PropRole } from "./props/catalog";
import { coverMeshes } from "./props/mesh";
import { settings } from "./settings";
import { HALL } from "./sitios";

export type OcioId = "impact" | "hoop" | "holo" | "dog" | "capsules" | "jukebox" | "mood" | "dancer";
export const OCIO_IDS: readonly OcioId[] = ["impact", "hoop", "holo", "dog", "capsules", "jukebox", "mood", "dancer"];
export interface OcioHooks {
  /** Lo que se guarda con la partida. */ ocio(): Ocio; guarda(): void;
  toast(s: string): void; /** Premio en créditos del juego. */ gana(n: number): void;
  /** Ojos del jugador y hacia dónde mira. */ mira(): { o: THREE.Vector3; d: THREE.Vector3 };
  /** Golpe cuerpo a cuerpo que acaba de dar (null: lo que ha llegado es una bala). */ golpe(): { dano: number; con: string } | null;
  arma(i: 0 | 1): WeaponSpec | null; monta(spec: WeaponSpec, tris: number): Promise<THREE.Object3D>;
  /** Último jefe de etapa vencido (tipo de enemigo) y su nombre. */ jefe(): string | null; nombre(kind: string): string;
  disco(id: string | null): void; /** Pulsos por minuto de lo que suena. */ bpm(): number; ambiente(m: Mood): void;
}
interface Alta { raiz: THREE.Group; caja(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void; diana(o: THREE.Object3D): void; uso(p: HallProp): void }

// ---------- Utilidades ----------
const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, c = 0.01, rot?: [number, number, number]): PropPart => ({ shape: "box", role, w, h, d, x, y, z, c, rot });
const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: [number, number, number], seg = 14): PropPart => ({ shape: "cyl", role, r, h, x, y, z, rot, seg });
const FUENTE = "'Arial Narrow', 'Roboto Condensed', Arial, sans-serif", SX = Math.PI / 2, ACENTO = 0xc2601e;
const suave = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
const efecto = (k: string, v: number, rate = 1) => { const l = (soundManifest?.efectos as Record<string, string[]> | undefined)?.[k]; if (l?.length) playSample(sample(l[Math.floor(Math.random() * l.length)]), v, rate * (0.96 + Math.random() * 0.08)); };
/** Motores, aire y energía (ruido que resuena, nunca un pitido). */
const zumba = (f0: number, f1: number, len: number, vol: number, q = 6, en = 0) => { try { const a = audio(); resuena(a, out(), f0, f1, a.currentTime + en, len, vol, q); } catch { /* sin audio */ } };
const golpea = (k: Parameters<typeof materia>[2], vol: number, rate = 1, en = 0) => { try { const a = audio(); materia(a, out(), k, vol, rate, a.currentTime + en); } catch { /* sin audio */ } };

type Modelo = { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial };
const pedidos = new Map<string, Promise<Modelo | null>>();
/** Modelo del objeto, ya mirando a +Z. */
function modelo(id: string): Promise<Modelo | null> {
  let p = pedidos.get(id);
  if (!p) pedidos.set(id, (p = new GLTFLoader().loadAsync(`./hall/ocio_${id}.glb`).then((g) => {
    let m: THREE.Mesh | null = null; g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) m ??= o as THREE.Mesh; }); if (!m) return null;
    const mat = (m as THREE.Mesh).material as THREE.MeshStandardMaterial; if (mat.map) mat.map.anisotropy = 4;
    return { geo: (m as THREE.Mesh).geometry.rotateY(-SX), mat };
  }).catch(() => { pedidos.delete(id); return null; })));
  return p;
}
/** Parte una malla en dos según el centro de cada triángulo; las dos comparten vértices. */
function parte(g: THREE.BufferGeometry, si: (x: number, y: number, z: number) => boolean): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const p = g.attributes.position, ix = g.index!, a: number[] = [], b: number[] = [];
  for (let i = 0; i < ix.count; i += 3) { const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], m = (f: "getX" | "getY" | "getZ") => (p[f](v[0]) + p[f](v[1]) + p[f](v[2])) / 3; (si(m("getX"), m("getY"), m("getZ")) ? a : b).push(...v); }
  return [a, b].map((l) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(l); return q; }) as [THREE.BufferGeometry, THREE.BufferGeometry];
}
const malla = (g: THREE.BufferGeometry, m: THREE.Material, sombra = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = true; return o; };
/** Recibe balas y golpes sin que se quede el agujero flotando (se mueve o es aire). */
function sinMarca(this: THREE.Mesh, r: THREE.Raycaster, l: THREE.Intersection[]) { const n = l.length; THREE.Mesh.prototype.raycast.call(this, r, l); for (let i = n; i < l.length; i++) l[i].face = null; }
/** Bloque invisible que solo sirve para que las balas y los golpes le den. */
function diana(w: number, h: number, d: number, x: number, y: number, z: number, onShot: (p?: THREE.Vector3) => void): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ visible: false })); m.position.set(x, y, z); m.userData.oculto = true; m.userData.noMerge = true; m.userData.onShot = onShot; m.raycast = sinMarca; return m;
}
/** Pantalla dibujada en un lienzo. */
class Pantalla {
  readonly cv = document.createElement("canvas"); readonly tx: THREE.CanvasTexture; readonly m: THREE.Mesh; private firma = "";
  constructor(w: number, h: number) { this.cv.width = w; this.cv.height = h; this.tx = new THREE.CanvasTexture(this.cv); this.tx.colorSpace = THREE.SRGBColorSpace; this.tx.anisotropy = 4; this.m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tx, color: 0xd8d8d8 })); }
  /** Repinta solo si cambia lo que enseña. */
  pinta(firma: string, f: (c: CanvasRenderingContext2D, W: number, H: number) => void) { if (firma === this.firma) return; this.firma = firma; const c = this.cv.getContext("2d")!; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = "#070a0c"; c.fillRect(0, 0, this.cv.width, this.cv.height); f(c, this.cv.width, this.cv.height); this.tx.needsUpdate = true; }
  /** La pega sobre el cristal del modelo (recuadro visto de frente, en metros), con su inclinación real. */
  encaja(g: THREE.BufferGeometry, x0: number, x1: number, y0: number, y1: number) {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), r = new THREE.Raycaster(); m.updateMatrixWorld(true);
    const en = (x: number, y: number) => { r.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1)); return r.intersectObject(m, false)[0]?.point ?? new THREE.Vector3(x, y, 0); }, ix = (x1 - x0) * 0.12, iy = (y1 - y0) * 0.15;
    const a = en(x0 + ix, y0 + iy), b = en(x1 - ix, y0 + iy), c = en(x0 + ix, y1 - iy), u = b.sub(a), v = c.sub(a), at = a.clone().addScaledVector(u, 0.5).addScaledVector(v, 0.5), w = u.length() / 0.76, h = v.length() / 0.7; u.normalize(); v.normalize();
    const n = new THREE.Vector3().crossVectors(u, v).normalize(); v.crossVectors(n, u); this.m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, n)); this.m.position.copy(at).addScaledVector(n, 0.006); this.m.scale.set(w, h, 1);
  }
}
const texto = (c: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, color: string, al: CanvasTextAlign = "center", max?: number, peso = 600) => { c.font = `${peso} ${px}px ${FUENTE}`; c.textAlign = al; c.textBaseline = "middle"; c.fillStyle = color; c.fillText(s, x, y, max); };

/** Brillo aditivo sencillo (haces, focos en el suelo, lluvia), con tiempo propio. */
const luzMat = (vert: string, frag: string, color: number) => new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { c: { value: new THREE.Color(color) }, uT: { value: 0 }, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });

export class HallOcio {
  private raices = new Map<OcioId, THREE.Group>();
  private usos = new Map<OcioId, HallProp>();
  private tiene: (id: OcioId) => boolean = () => false;
  private time = 0; private jug = new THREE.Vector3(); private vel = 0; private relojPant = 0; private dentro = false;
  // Máquina de impacto
  private gol = { pant: new Pantalla(512, 270), pad: null as THREE.Mesh | null, t: 0, kg: 0, desde: 9, nuevo: false, aviso: 0 };
  // Canasta
  private bola!: THREE.Mesh; private pel: Pelota = { p: { x: 0, y: 0.12, z: 0 }, v: { x: 0, y: 0, z: 0 }, dentro: false, quieta: 0 }; private bolaEn: "libre" | "mano" | "perro" = "libre"; private bolaPuesta = false;
  private marc = new Pantalla(512, 170); private red!: THREE.Mesh; private redT = 9; private tiro = { d: 0, vivo: false, t: 0 }; private rachaAhora = 0; private puntos = 0; private ultBote = 0; private cerca: THREE.Box3[] = [];
  // Proyector
  private holoG = new THREE.Group(); private haz!: THREE.Mesh; private holoQue = ""; private holoPide = 0; private holoT = 0;
  // Perro
  private perro: Perro | null = null;
  // Cápsulas
  private cap = { pant: new Pantalla(256, 104), pomo: null as THREE.Group | null, caps: new THREE.Group(), t: 99, cr: 0, giro: 0 };
  // Gramola
  private gram = { pant: new Pantalla(512, 116), vu: new Pantalla(256, 152) };
  // Consola de ambiente
  private amb = { pant: new Pantalla(512, 192), lluvia: null as THREE.Group | null, focos: null as THREE.Mesh | null, puesto: "" as Mood | "", son: 0 };
  // Bailarín
  private baile = { rig: null as Map<string, THREE.Object3D> | null, m: null as THREE.SkinnedMesh | null, g: new THREE.Group(), pista: null as THREE.Mesh | null, susto: 9, fase: 0, y0: 0, paso: 0, puesto: 0 };

  constructor(private scene: THREE.Object3D, private colliders: THREE.Box3[], private h: OcioHooks, alta: (id: OcioId) => Alta) {
    const nueva = (id: OcioId) => { const a = alta(id); this.raices.set(id, a.raiz); return a; };
    const usa = (id: OcioId, a: Alta, z: number, radius = 1.8) => { const p: HallProp = { id, position: new THREE.Vector3(0, 0, z), radius, label: id, object: a.raiz }; this.usos.set(id, p); a.uso(p); };
    { const a = nueva("impact"); a.caja(-0.64, 0, -0.78, 0.64, 0.2, 0.78); a.caja(-0.46, 0, -0.2, 0.46, 1.95, 0.5); const d = diana(0.62, 0.86, 0.3, 0, 0.95, 0.42, () => this.pega()); a.raiz.add(d); a.diana(d); usa("impact", a, 1.0); }
    this.montaCanasta(nueva("hoop"));
    { const a = nueva("holo"); a.caja(-0.75, 0, -0.75, 0.75, 0.72, 0.75); this.haz = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.16, 1.5, 28, 1, true).translate(0, 0.75, 0), luzMat("varying float y; varying vec3 n; varying vec3 v; void main(){ y = uv.y; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -m.xyz; gl_Position = projectionMatrix * m; }", "uniform vec3 c; uniform float uT; uniform float uK; varying float y; varying vec3 n; varying vec3 v; void main(){ float f = pow(abs(dot(normalize(n), normalize(v))), 1.5), k = pow(1.0 - y, 1.6) * (0.75 + 0.25 * sin(y * 90.0 - uT * 5.0)); gl_FragColor = vec4(c * f * k * uK, 1.0); }", 0x6fc4dc)); this.haz.position.y = 0.68; this.haz.renderOrder = 3; this.haz.userData.sinIcono = true; this.holoG.userData.sinIcono = true; a.raiz.add(this.haz, this.holoG); usa("holo", a, 1.2); }
    { const a = nueva("dog"); this.montaCaseta(a); usa("dog", a, 0, 1.6); }
    { const a = nueva("capsules"); a.caja(-0.42, 0, -0.4, 0.42, 1.75, 0.4); usa("capsules", a, 1.0); }
    { const a = nueva("jukebox"); a.caja(-0.51, 0, -0.37, 0.51, 1.8, 0.37); usa("jukebox", a, 0.95); }
    { const a = nueva("mood"); a.caja(-0.7, 0, -0.45, 0.7, 1.1, 0.58); usa("mood", a, 1.2); }
    this.montaPista(nueva("dancer"), usa);
  }
  /** Raíz del objeto (el módulo del hall la coloca, la enciende y la apaga). */
  prop(id: OcioId) { return this.usos.get(id); }

  // ---------- Carga ----------
  /** Lo comprado y colocado manda: se piden sus modelos y se ponen en marcha la música y el ambiente elegidos. */
  aplica(tiene: (id: OcioId) => boolean) {
    this.tiene = tiene; for (const id of OCIO_IDS) if (tiene(id)) void this.carga(id);
    const o = this.h.ocio(); this.h.disco(tiene("jukebox") ? o.disco : null); if (!tiene("mood")) { this.h.ambiente("normal"); this.amb.puesto = ""; }
    this.bola.visible = tiene("hoop"); if (!tiene("hoop")) { this.bolaPuesta = false; this.bolaEn = "libre"; }
    if (this.perro) { this.perro.m.visible = tiene("dog"); if (!tiene("dog")) this.perro.puesto = false; } this.holoQue = "";
  }
  private listos = new Map<string, Promise<unknown>>();
  /** Todos los modelos (al abrir la tienda: las siluetas salen de ellos). */
  cargaTodo() { return Promise.all(OCIO_IDS.map((id) => this.carga(id))); }
  carga(id: OcioId): Promise<unknown> { let p = this.listos.get(id); if (!p) this.listos.set(id, (p = this.viste(id).catch(() => { this.listos.delete(id); }))); return p; }
  private async viste(id: OcioId) {
    const raiz = this.raices.get(id)!, F: Partial<Record<OcioId, string>> = { impact: "impacto", holo: "proyector", dog: "perro", capsules: "capsulas", jukebox: "gramola", mood: "ambiente" };
    if (id === "dancer") return this.vistePareja();
    if (!F[id]) return; const m = await modelo(F[id]!); if (!m) throw new Error("sin modelo");
    if (id === "impact") { const [pad, resto] = parte(m.geo, (x, y, z) => z > 0.31 && y > 0.5 && y < 1.36 && Math.abs(x) < 0.29); this.gol.pad = malla(pad, m.mat); this.gol.pant.encaja(m.geo, -0.4, 0.39, 1.515, 1.9); raiz.add(malla(resto, m.mat), this.gol.pad, this.gol.pant.m); }
    else if (id === "capsules") {
      m.mat.side = THREE.DoubleSide; const [pomo, resto] = parte(m.geo, (x, y, z) => z > 0.312 && Math.hypot(x - 0.005, y - 0.6) < 0.15), g = new THREE.Group(), p = malla(pomo, m.mat); p.position.set(-0.005, -0.6, 0); g.position.set(0.005, 0.6, 0); g.add(p); this.cap.pomo = g;
      this.cap.pant.encaja(m.geo, -0.168, 0.173, 1.454, 1.592); this.cap.caps.visible = false; this.cap.caps.userData.sinIcono = true; const met = new THREE.MeshStandardMaterial({ color: 0xb8bfc6, metalness: 0.7, roughness: 0.3 });
      for (const s of [1, -1]) { const q = malla(new THREE.SphereGeometry(0.055, 18, 8, 0, Math.PI * 2, 0, SX), s > 0 ? new THREE.MeshStandardMaterial({ color: 0xc2601e, roughness: 0.35, metalness: 0.1 }) : met); if (s < 0) q.rotation.x = Math.PI; this.cap.caps.add(q); }
      raiz.add(malla(resto, m.mat), g, this.cap.pant.m, this.cap.caps);
    } else if (id === "jukebox") { this.gram.pant.encaja(m.geo, -0.278, 0.304, 0.935, 1.098); this.gram.vu.encaja(m.geo, -0.385, 0.42, 1.24, 1.705); raiz.add(malla(m.geo, m.mat), this.gram.pant.m, this.gram.vu.m); }
    else if (id === "mood") { this.amb.pant.encaja(m.geo, -0.49, 0.19, 0.79, 1.03); raiz.add(malla(m.geo, m.mat), this.amb.pant.m); }
    else if (id === "dog") { this.perro = new Perro(m, this); this.perro.m.visible = this.tiene("dog"); this.scene.add(this.perro.m); }
    else raiz.add(malla(m.geo, m.mat));
  }
  /** Copia quieta de lo que se mueve fuera de su grupo, para la silueta de la tienda y el fantasma de colocación. */
  estampa(id: string): THREE.Object3D | null {
    if (id === "dog" && this.perro) return malla(this.perro.quieto, this.perro.mat);
    if (id === "hoop") { const b = this.bola.clone(); b.visible = true; b.position.set(0.5, R_PELOTA, 0.75); b.rotation.set(0.4, 0.3, 0); return b; }
    if (id === "dancer" && this.baile.m) { const m = new THREE.Mesh(this.baile.m.geometry, this.baile.m.material), r = this.baile.rig!.get("raiz")!; m.position.copy(r.position); m.scale.copy(r.scale); m.quaternion.copy(r.quaternion); m.position.y += this.baile.g.position.y; return m; }
    return null;
  }

  // ---------- Usar ----------
  interact(id: HallPropId) {
    const o = this.h.ocio();
    if (id === "impact") { cueMat("uiOk", 0.3); this.h.toast(o.golpe ? t("oc.impact.record", { n: o.golpe, a: o.golpeCon }) : t("oc.impact.how")); }
    else if (id === "hoop") this.coge();
    else if (id === "holo") { const l = (["a", "b", "jefe"] as const).filter((q) => (q === "jefe" ? !!this.h.jefe() : !!this.h.arma(q === "a" ? 0 : 1))); if (!l.length) { cueMat("fallo", 0.3); return; } o.holo = l[(l.indexOf(o.holo) + 1) % l.length]; this.holoQue = ""; zumba(260, 900, 0.35, 0.05, 5); golpea("pieza", 0.12); this.h.guarda(); }
    else if (id === "dog" && this.perro) { o.perro = PERRO_MODOS[(PERRO_MODOS.indexOf(o.perro) + 1) % PERRO_MODOS.length]; this.perro.caricia(); this.h.toast(t(`oc.dog.${o.perro}`)); this.h.guarda(); }
    else if (id === "capsules") this.sacaCap();
    else if (id === "jukebox") { o.disco = DISCOS[(DISCOS.indexOf(o.disco) + 1) % DISCOS.length]; this.h.disco(o.disco); golpea("carga", 0.3, 0.8); golpea("cierre", 0.25, 0.7, 0.32); this.h.toast(t("oc.jukebox.now", { s: this.nombreDisco() })); this.h.guarda(); }
    else if (id === "mood") { o.mood = MOODS[(MOODS.indexOf(o.mood) + 1) % MOODS.length]; golpea("cierre", 0.35, 0.75); zumba(o.mood === "normal" ? 90 : 160, o.mood === "normal" ? 180 : 60, 0.7, 0.07, 3); this.h.toast(t("oc.mood.now", { s: t(`oc.mood.${o.mood}`) })); this.h.guarda(); }
    else if (id === "dancer") { o.baile = (o.baile + 1) % BAILES; this.baile.paso = 0; zumba(300, 700, 0.3, 0.04, 5); this.h.toast(t("oc.dancer.now", { s: t(`oc.dance.${o.baile}`) })); this.h.guarda(); }
  }
  prompt(id: HallPropId): string {
    const o = this.h.ocio();
    if (id === "impact") return t("hb.use.impact", { n: o.golpe }); if (id === "hoop") return t(this.bolaEn === "mano" ? "oc.hoop.throw" : "hb.use.hoop");
    if (id === "holo") return t("hb.use.holo", { s: this.rotuloHolo() }); if (id === "dog") return t("hb.use.dog", { s: t(`oc.dog.s.${o.perro}`) });
    if (id === "capsules") return t(capLibre(o, diaDe(new Date())) ? "hb.use.capsules" : "oc.capsules.wait", { h: horasHasta() });
    if (id === "jukebox") return t("hb.use.jukebox", { s: this.nombreDisco() }); if (id === "mood") return t("hb.use.mood", { s: t(`oc.mood.${o.mood}`) });
    return t("hb.use.dancer", { s: t(`oc.dance.${o.baile}`) });
  }
  private nombreDisco() { const d = this.h.ocio().disco; return t(`oc.disc.${d ?? "hall"}`); }

  // ---------- Cada fotograma ----------
  update(dt: number, player: THREE.Vector3, inHall: boolean) {
    this.time += dt; this.vel = dt > 0 ? THREE.MathUtils.lerp(this.vel, Math.hypot(player.x - this.jug.x, player.z - this.jug.z) / dt, Math.min(1, dt * 12)) : 0; if (this.vel > 20) this.vel = 0; this.jug.copy(player); this.dentro = inHall;
    const o = this.h.ocio(); this.relojPant -= dt; const pinta = inHall && this.relojPant <= 0; if (pinta) this.relojPant = 0.1;
    const ve = (id: OcioId, d = 16) => pinta && this.tiene(id) && this.raices.get(id)!.getWorldPosition(P0).distanceTo(player) < d;
    if (this.tiene("impact")) this.ticImpacto(dt, o, inHall);
    if (this.tiene("hoop")) this.ticCanasta(dt, o, inHall, ve("hoop", 26));
    if (this.tiene("holo") && inHall) this.ticHolo(dt);
    if (this.tiene("dog") && this.perro && inHall) this.perro.tic(dt, player, this.colliders, this.raices.get("dog")!, this.usos.get("dog")!);
    if (this.tiene("capsules")) this.ticCapsulas(dt, o, ve("capsules"));
    if (ve("jukebox")) this.pintaGramola(o);
    if (this.tiene("mood")) this.ticAmbiente(dt, o, inHall, ve("mood"));
    if (this.tiene("dancer") && inHall) this.ticBaile(dt, o);
  }

  // ---------- Máquina de impacto ----------
  private pega() {
    const q = this.gol, o = this.h.ocio(), g = this.h.golpe();
    if (!g) { golpea("casco", 0.25, 0.8); if (this.time - q.aviso > 3) { q.aviso = this.time; this.h.toast(t("oc.impact.melee")); } return; }
    if (q.desde < 0.5) return; const kg = fuerza(g.dano, aguja(q.t, o.golpe), this.vel); q.kg = kg; q.desde = 0; q.nuevo = kg > o.golpe;
    efecto("punos_golpe", 0.5 + kg / 1400, 0.8); golpea("cuerpo", 0.4 + kg / 1500, 0.72); if (kg > 400) golpea("nucleo", 0.1 + kg / 4000, 1.3, 0.02); zumba(120, 420 + kg, 0.55, 0.05, 6, 0.05);
    if (q.nuevo) { o.golpe = kg; o.golpeCon = g.con; golpea("gana", 0.5, 1, 0.65); golpea("botin2", 0.35, 1, 0.72); this.h.guarda(); }
  }
  private ticImpacto(dt: number, o: Ocio, inHall: boolean) {
    const q = this.gol; q.desde += dt; if (q.desde > 2.6) q.t += dt; if (q.pad) q.pad.position.z = q.desde < 1.2 ? -0.13 * Math.exp(-q.desde * 5) * Math.cos(q.desde * 21) * (0.4 + q.kg / 700) : 0;
    if (!inHall || !q.pad || this.raices.get("impact")!.getWorldPosition(P0).distanceTo(this.jug) > 12) return;
    const golpe = q.desde < 2.6, n = golpe ? Math.round(q.kg * suave(q.desde / 0.6)) : 0, a = aguja(q.t, o.golpe), fila = golpe ? n : Math.round(a * 60);
    q.pant.pinta(`${golpe}|${fila}|${q.desde > 0.6}|${o.golpe}|${t("oc.impact.hit")}`, (c, W) => {
      const k = golpe ? n / 999 : 0; c.fillStyle = "#11171b"; c.fillRect(0, 0, W, 44); texto(c, golpe ? t(q.desde > 0.6 ? (q.nuevo ? "oc.impact.new" : `oc.impact.r.${rango(q.kg)}`) : "oc.impact.measuring") : t("oc.impact.hit"), 22, 23, 28, golpe && q.nuevo && q.desde > 0.6 ? "#e8a24a" : "#c9d3d9", "left", W - 200);
      texto(c, o.golpe ? t("oc.impact.best", { n: o.golpe }) : t("oc.impact.none"), W - 20, 23, 24, "#7f8d95", "right");
      if (golpe) { texto(c, String(n), W / 2 - 24, 136, 150, "#f1efe8", "center", 340, 700); texto(c, "kg", W / 2 + 40 + 40 * String(n).length, 172, 44, "#9aa7ae", "left"); }
      else { texto(c, t("oc.impact.tip"), W / 2, 92, 30, "#8b99a1", "center", W - 40); }
      const x0 = 24, w = W - 48, y = golpe ? 226 : 138, h = golpe ? 24 : 58, v = golpe ? k : a;
      for (let i = 0; i < 40; i++) { const f = i / 39, on = f <= v; c.fillStyle = on ? (f > 0.88 ? "#e2762c" : f > 0.6 ? "#d9b266" : "#8fa2ab") : "#1d262b"; c.fillRect(x0 + (i * w) / 40, y, w / 40 - 4, h); }
      if (!golpe) { c.strokeStyle = "#e2762c"; c.lineWidth = 4; const zx = x0 + w * 0.88; c.strokeRect(zx - 4, y - 10, w * 0.12 + 4, h + 20); texto(c, t("oc.impact.max"), W - 26, 232, 26, "#e2762c", "right"); texto(c, t("oc.impact.run"), 24, 232, 26, "#6f7d85", "left"); }
    });
  }

  // ---------- Canasta ----------
  private montaCanasta(a: Alta) {
    // Base con lastre y ruedas, mástil con brazo articulado, tablero de policarbonato con marco y aro con amortiguador
    const y = 2.62, zA = 0.62, zT = zA - TABLERO, P: PropPart[] = [
      B("dark", 1.0, 0.16, 0.78, 0, 0.13, -0.42, 0.03), B("metal", 0.84, 0.05, 0.6, 0, 0.235, -0.42, 0.015), B("yellow", 1.004, 0.035, 0.784, 0, 0.09, -0.42, 0.01), B("steel", 0.3, 0.05, 0.3, 0, 0.28, -0.5, 0.01),
      B("metal", 0.15, 2.3, 0.12, 0, 1.4, -0.5, 0.02), B("dark", 0.19, 0.24, 0.16, 0, 0.42, -0.5, 0.02), B("dark", 0.19, 0.2, 0.16, 0, 2.5, -0.5, 0.02), B("rubber", 0.21, 1.1, 0.18, 0, 1.12, -0.49, 0.05),
      B("metal", 0.09, 0.07, 0.82, 0.0, 2.66, -0.13, 0.015, [-0.16, 0, 0]), B("metal", 0.07, 0.06, 0.84, 0, 3.0, -0.12, 0.012, [0.12, 0, 0]), B("metal", 0.14, 0.62, 0.05, 0, 2.86, zT - 0.09, 0.012), C("pipe", 0.028, 0.62, 0, 2.55, -0.28, [1.05, 0, 0]), C("steel", 0.016, 0.8, 0, 2.62, -0.22, [1.05, 0, 0]),
      B("dark", 1.4, 0.045, 0.06, 0, y + 0.86, zT - 0.035, 0.008), B("dark", 1.4, 0.045, 0.06, 0, y - 0.12, zT - 0.035, 0.008), B("dark", 0.045, 1.0, 0.06, -0.69, y + 0.37, zT - 0.035, 0.008), B("dark", 0.045, 1.0, 0.06, 0.69, y + 0.37, zT - 0.035, 0.008), B("metal", 0.05, 0.9, 0.03, -0.2, y + 0.37, zT - 0.075, 0.006), B("metal", 0.05, 0.9, 0.03, 0.2, y + 0.37, zT - 0.075, 0.006),
      B("glass", 1.34, 0.93, 0.02, 0, y + 0.37, zT - 0.012, 0.004),
      B("steel", 0.2, 0.17, 0.05, 0, y - 0.01, zT + 0.02, 0.01), B("dark", 0.12, 0.06, 0.12, 0, y - 0.02, zT + 0.08, 0.01), { shape: "torus", role: "yellow", r: R_ARO, r2: 0.012, x: 0, y, z: zA, rot: [SX, 0, 0], seg: 30 },
      B("dark", 1.02, 0.4, 0.09, 0, y + 1.14, zT - 0.06, 0.02), B("metal", 0.06, 0.34, 0.05, -0.3, y + 0.92, zT - 0.1), B("metal", 0.06, 0.34, 0.05, 0.3, y + 0.92, zT - 0.1),
    ];
    for (const x of [-0.42, 0.42]) for (const z of [-0.72, -0.12]) P.push(C("rubber", 0.05, 0.035, x, 0.05, z, [0, 0, SX], 12), B("steel", 0.02, 0.07, 0.05, x + 0.028, 0.075, z));
    for (const x of [-0.055, 0.055]) for (const dy of [-0.06, 0.045]) P.push(C("dark", 0.011, 0.012, x, y + dy, zT + 0.05, [SX, 0, 0], 6));
    { const cable: [number, number, number][] = [[0.09, 0.3, -0.42], [0.1, 1.0, -0.41], [0.1, 2.0, -0.42], [0.16, 2.9, -0.4], [0.22, y + 1.0, zT - 0.12]]; P.push({ shape: "tube", role: "rubber", r: 0.012, seg: 18, x: 0, y: 0, z: 0, pts: cable }); }
    for (const m of coverMeshes(P, ACENTO)) { m.castShadow = m.name !== "glass"; if (m.name === "glass") { const q = (m.material as THREE.MeshStandardMaterial).clone(); q.color.setHex(0xcfdde2); q.opacity = 0.2; m.material = q; } a.raiz.add(m); }
    // Recuadro de puntería, pintado
    { const cv = document.createElement("canvas"); cv.width = 256; cv.height = 180; const c = cv.getContext("2d")!; c.strokeStyle = "rgba(226,118,44,.95)"; c.lineWidth = 9; c.strokeRect(70, 62, 116, 88); c.strokeStyle = "rgba(230,236,238,.85)"; c.lineWidth = 7; c.strokeRect(5, 5, 246, 170); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.9), new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: 0.6, depthWrite: false, side: THREE.DoubleSide })); m.position.set(0, y + 0.37, zT + 0.003); a.raiz.add(m); }
    this.marc.m.scale.set(0.96, 0.32, 1); this.marc.m.position.set(0, y + 1.14, zT - 0.012); a.raiz.add(this.marc.m);
    { // Red de cuerda: rombos en un cono abierto
      const cv = document.createElement("canvas"); cv.width = cv.height = 256; const c = cv.getContext("2d")!; c.strokeStyle = "#ddd8c8"; c.lineWidth = 7; for (let i = -4; i < 9; i++) for (const s of [1, -1]) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + s * 128, 256); c.stroke(); }
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(3, 1); this.red = new THREE.Mesh(new THREE.CylinderGeometry(R_ARO, 0.14, 0.42, 24, 4, true).translate(0, -0.21, 0), new THREE.MeshStandardMaterial({ map: tx, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 })); this.red.position.set(0, y, zA); this.red.castShadow = true; a.raiz.add(this.red);
    }
    { // Balón: caucho naranja gastado con sus costuras
      const cv = document.createElement("canvas"); cv.width = 512; cv.height = 256; const c = cv.getContext("2d")!; c.fillStyle = "#a9562a"; c.fillRect(0, 0, 512, 256); for (let i = 0; i < 5200; i++) { c.fillStyle = Math.random() < 0.5 ? "rgba(60,24,8,.28)" : "rgba(224,140,84,.22)"; c.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
      c.strokeStyle = "#1b1512"; c.lineWidth = 6; for (const x of [0, 128, 256, 384, 512]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); } c.beginPath(); c.moveTo(0, 128); c.lineTo(512, 128); c.stroke(); for (const x of [64, 320]) { c.beginPath(); c.ellipse(x + 64, 128, 40, 92, 0, 0, 7); c.stroke(); }
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; this.bola = malla(new THREE.SphereGeometry(R_PELOTA, 22, 14), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.78 })); this.bola.visible = false; this.bola.userData.noMerge = true; this.bola.raycast = sinMarca; this.bola.userData.onShot = (p?: THREE.Vector3) => this.empuja(p, 6); this.scene.add(this.bola); a.diana(this.bola);
    }
    a.caja(-0.5, 0, -0.81, 0.5, 0.26, -0.03); a.caja(-0.1, 0, -0.58, 0.1, 3.2, -0.42);
    const p: HallProp = { id: "hoop", position: new THREE.Vector3(0, 0, 1.4), radius: 1.6, label: "hoop", object: a.raiz }; this.usos.set("hoop", p); a.uso(p);
  }
  private aro(): Aro { const r = this.raices.get("hoop")!, c = r.localToWorld(P1.set(0, 2.62, 0.62)), n = P2.set(0, 0, 1).transformDirection(r.matrixWorld); return { x: c.x, y: c.y, z: c.z, nx: n.x, nz: n.z }; }
  private saque() { const r = this.raices.get("hoop")!, p = r.localToWorld(P1.set(0, R_PELOTA, 1.35)); this.pel = { p: { x: p.x, y: R_PELOTA, z: p.z }, v: { x: 0, y: 0, z: 0 }, dentro: false, quieta: 0 }; }
  private empuja(p: THREE.Vector3 | undefined, k: number) { if (this.bolaEn !== "libre") return; const d = P1.set(this.pel.p.x - this.jug.x, 0, this.pel.p.z - this.jug.z).normalize(), v = this.pel.v; v.x += d.x * k; v.z += d.z * k; v.y += k * (p && p.y < this.pel.p.y ? 0.7 : 0.35); this.pel.quieta = 0; golpea("cuerpo", 0.35, 1.3); }
  private coge() {
    if (this.bolaEn === "mano") {
      const { o, d } = this.h.mira(), aro = this.aro(), desde = o.clone().addScaledVector(d, 0.45), l = lanza(desde, d, aro); desde.y -= 0.05; this.bolaEn = "libre"; this.pel = { p: { x: desde.x, y: desde.y, z: desde.z }, v: l.v, dentro: false, quieta: 0 };
      this.tiro = { d: Math.hypot(this.jug.x - aro.x, this.jug.z - aro.z), vivo: l.tiro, t: 0 }; efecto("lanzar_granada", 0.12, 1.1); golpea("cuerpo", 0.14, 1.6);
    } else { this.bolaEn = "mano"; this.perro?.suelta(); golpea("cuerpo", 0.25, 1.45); }
  }
  /** ¿Tiene el jugador el balón en la mano? */ get conBalon() { return this.bolaEn === "mano"; }
  private ticCanasta(dt: number, o: Ocio, inHall: boolean, ve: boolean) {
    if (!this.bolaPuesta) { this.bolaPuesta = true; this.bolaEn = "libre"; this.saque(); } const p = this.pel, uso = this.usos.get("hoop")!;
    if (!inHall && this.bolaEn === "mano") { this.bolaEn = "libre"; this.saque(); }
    if (this.bolaEn === "mano") { const { o: e, d } = this.h.mira(), dr = P1.set(-d.z, 0, d.x).normalize(), up = P2.crossVectors(dr, d); p.p.x = e.x + d.x * 0.62 - dr.x * 0.2 - up.x * 0.24; p.p.y = e.y + d.y * 0.62 - up.y * 0.24; p.p.z = e.z + d.z * 0.62 - dr.z * 0.2 - up.z * 0.24; uso.position.set(this.jug.x, 0, this.jug.z); }
    else if (this.bolaEn === "libre" && inHall) {
      const aro = this.aro(); this.cerca.length = 0; for (const b of this.colliders) if (p.p.x > b.min.x - 1 && p.p.x < b.max.x + 1 && p.p.z > b.min.z - 1 && p.p.z < b.max.z + 1) this.cerca.push(b);
      const d = Math.hypot(p.p.x - this.jug.x, p.p.z - this.jug.z); if (d < 0.42 && p.p.y < 0.6 && this.vel > 0.4) { const k = (0.45 - d) * 14 + this.vel * 0.5; p.v.x += ((p.p.x - this.jug.x) / (d || 1)) * k * dt * 20; p.v.z += ((p.p.z - this.jug.z) / (d || 1)) * k * dt * 20; p.quieta = 0; }
      if (p.quieta < 1.2 || Math.abs(p.v.y) > 0.6) for (const e of pasoPelota(p, Math.min(dt, 0.05), aro, this.cerca, SALA)) {
        const lejos = Math.max(0.08, 1 - Math.hypot(p.p.x - this.jug.x, p.p.z - this.jug.z) / 22);
        if (e.que === "canasta") { this.redT = 0; this.canasta(o, lejos); }
        else if (this.time - this.ultBote > 0.05) { this.ultBote = this.time; if (e.que === "aro") golpea("chapa", 0.3 * e.k * lejos, 0.9); else if (e.que === "tablero") { golpea("casco", 0.35 * e.k * lejos, 0.5); golpea("cuerpo", 0.3 * e.k * lejos, 0.8); } else golpea("cuerpo", (0.12 + 0.5 * e.k) * lejos, 0.95 + 0.2 * (1 - e.k)); if (e.que === "suelo" && this.tiro.vivo) this.falla(); }
      }
      this.tiro.t += dt; const lejosDe0 = Math.hypot(p.p.x - this.jug.x, p.p.z - this.jug.z); if (p.quieta > 40 && lejosDe0 > 7 || !Number.isFinite(p.p.x + p.p.y + p.p.z) || p.p.y < -1) this.saque();
      if (lejosDe0 < 1.7 && p.p.y < 1.5) uso.position.set(p.p.x, 0, p.p.z); else uso.position.set(1e5, 0, 0);
    } else uso.position.set(1e5, 0, 0);
    if (this.bolaEn !== "perro") { const v = p.v; if (this.bolaEn === "libre") { const s = Math.hypot(v.x, v.z); if (s > 0.02) this.bola.rotateOnWorldAxis(P1.set(v.z / s, 0, -v.x / s), (s * dt) / R_PELOTA); } this.bola.position.set(p.p.x, p.p.y, p.p.z); }
    this.redT += dt; const s = this.redT < 1.2 ? Math.exp(-this.redT * 4) * Math.sin(this.redT * 17) : 0; this.red.scale.set(1 - s * 0.16, 1 + s * 0.28, 1 - s * 0.16);
    if (ve) this.marc.pinta(`${this.rachaAhora}|${o.racha}|${o.canastas}|${this.puntos}|${this.redT < 1.4 && Math.floor(this.redT * 6) % 2}|${t("oc.hoop.streak")}`, (c, W, H) => {
      const cel = (x: number, tit: string, v: string, col: string) => { texto(c, tit, x, 30, 34, "#a3b0b8", "center", 156); texto(c, v, x, 108, 112, col, "center", 150, 700); };
      if (this.redT < 1.4 && Math.floor(this.redT * 6) % 2 && !settings.reduceFlash) { c.fillStyle = "#2a1609"; c.fillRect(0, 0, W, H); }
      cel(W * 0.17, t("oc.hoop.points"), String(this.puntos), "#f1efe8"); cel(W * 0.5, t("oc.hoop.streak"), String(this.rachaAhora), "#e2762c"); cel(W * 0.83, t("oc.hoop.best"), String(o.racha), "#c9b27a"); c.fillStyle = "#202a30"; c.fillRect(W * 0.335, 22, 2, H - 44); c.fillRect(W * 0.665, 22, 2, H - 44);
    });
  }
  private canasta(o: Ocio, k: number) {
    golpea("cuerpo", 0.2 * k, 1.8); zumba(2200, 900, 0.22, 0.05 * k, 1.5); if (!this.tiro.vivo) return; this.tiro.vivo = false;
    this.rachaAhora++; o.canastas++; this.puntos += puntosDe(this.tiro.d); const rec = this.rachaAhora > o.racha; if (rec) o.racha = this.rachaAhora; golpea("gana", 0.35, 1 + Math.min(0.3, this.rachaAhora * 0.03), 0.1);
    this.h.toast(t(rec && this.rachaAhora > 2 ? "oc.hoop.record" : puntosDe(this.tiro.d) === 3 ? "oc.hoop.three" : "oc.hoop.in", { n: this.rachaAhora })); this.h.guarda(); this.baile.susto = Math.min(this.baile.susto, 9);
  }
  private falla() { this.tiro.vivo = false; if (this.rachaAhora > 2) this.h.toast(t("oc.hoop.lost", { n: this.rachaAhora })); this.rachaAhora = 0; this.puntos = 0; }
  /** Para el perro: el balón, si está suelto y parado lejos de ti. */
  get balonSuelto(): { x: number; z: number } | null { return this.tiene("hoop") && this.bolaEn === "libre" && this.pel.quieta > 2 && Math.hypot(this.pel.p.x - this.jug.x, this.pel.p.z - this.jug.z) > 3.5 ? this.pel.p : null; }
  balonAlPerro(on: boolean, at?: THREE.Vector3) { if (on) { if (this.bolaEn !== "libre") return false; this.bolaEn = "perro"; return true; } if (this.bolaEn === "perro" && at) { this.bolaEn = "libre"; const d = P2.set(this.jug.x - at.x, 0, this.jug.z - at.z).normalize(); this.pel = { p: { x: at.x, y: at.y, z: at.z }, v: { x: d.x * 1.1, y: 0.6, z: d.z * 1.1 }, dentro: false, quieta: 0 }; } return false; }
  ponBalon(at: THREE.Vector3) { this.bola.position.copy(at); this.pel.p.x = at.x; this.pel.p.y = at.y; this.pel.p.z = at.z; }

  // ---------- Proyector ----------
  private rotuloHolo() { const o = this.h.ocio(), j = this.h.jefe(); return o.holo === "jefe" ? (j ? this.h.nombre(j) : t("oc.holo.none")) : t(o.holo === "a" ? "oc.holo.a" : "oc.holo.b"); }
  private ticHolo(dt: number) {
    const o = this.h.ocio(), u = (this.haz.material as THREE.ShaderMaterial).uniforms; this.holoT += dt; u.uT.value = this.time % 600;
    const jefe = this.h.jefe(), que = o.holo === "jefe" && jefe ? "j:" + jefe : (() => { const s = this.h.arma(o.holo === "b" ? 1 : 0) ?? this.h.arma(0) ?? this.h.arma(1); return s ? `w:${s.seed}:${s.type}:${s.rarity.id}` : ""; })();
    if (que !== this.holoQue) { this.holoQue = que; void this.proyecta(que, ++this.holoPide); }
    const k = Math.min(1, this.holoT / 0.7), m = this.holoG.children[0]; u.uK.value = (0.55 + 0.05 * Math.sin(this.time * 2.1)) * (m ? 1 : 0.35);
    this.holoG.rotation.y += dt * 0.42; this.holoG.position.y = this.holoG.userData.y + Math.sin(this.time * 1.1) * 0.025; if (m) { m.scale.set(1, Math.max(0.02, suave(k)), 1); ((m as THREE.Mesh).material as THREE.Material).opacity = 0.95 * k; }
  }
  private async proyecta(que: string, turno: number) {
    const limpia = () => { for (const c of [...this.holoG.children]) { this.holoG.remove(c); (c as THREE.Mesh).geometry.dispose(); ((c as THREE.Mesh).material as THREE.Material).dispose(); } };
    if (!que) { limpia(); return; }
    let g: THREE.BufferGeometry | null = null, alto = 1.15, y = 1.55;
    if (que[0] === "w") { const o = this.h.ocio(), s = this.h.arma(o.holo === "b" ? 1 : 0) ?? this.h.arma(0) ?? this.h.arma(1); if (!s) return; const w = await this.h.monta(s, 2900).catch(() => null); if (w) { g = funde(w); } }
    else { const f = await figura(que.slice(2)); if (f) { g = f.geo; alto = 1.95; y = 0.78; } }
    if (turno !== this.holoPide) { g?.dispose(); return; } limpia(); if (!g) return;
    g.computeBoundingBox(); const b = g.boundingBox!, s = b.getSize(P1.clone()), arma = que[0] === "w", k = arma ? Math.min(1.7 / Math.max(s.x, s.z), 0.85 / s.y) : alto / s.y, c = b.getCenter(P2.clone()); g.translate(-c.x, arma ? -c.y : -b.min.y, -c.z); g.scale(k, k, k);
    this.holoG.add(holoMalla(new THREE.Mesh(g), arma ? 0x7fd0e6 : 0xe08a4a, 0.95)); this.holoG.userData.y = this.holoG.position.y = y; this.holoG.rotation.y = 0.5; this.holoT = 0; zumba(180, 620, 0.5, 0.035, 5);
  }

  // ---------- Perro: su base de carga ----------
  private montaCaseta(a: Alta) {
    const P: PropPart[] = [B("dark", 0.84, 0.045, 0.62, 0, 0.0225, 0, 0.016), B("metal", 0.7, 0.012, 0.48, 0, 0.05, 0, 0.004), B("rubber", 0.6, 0.01, 0.38, 0, 0.058, 0.01, 0.003), B("metal", 0.34, 0.2, 0.09, 0, 0.12, -0.27, 0.016), B("dark", 0.26, 0.11, 0.02, 0, 0.135, -0.222, 0.006), B("steel", 0.022, 0.05, 0.03, -0.05, 0.13, -0.205, 0.004), B("steel", 0.022, 0.05, 0.03, 0.05, 0.13, -0.205, 0.004), B("accent", 0.2, 0.01, 0.012, 0, 0.206, -0.222, 0.003)];
    for (const x of [-0.37, 0.37]) for (const z of [-0.26, 0.26]) P.push(C("steel", 0.014, 0.008, x, 0.047, z, undefined, 6)); P.push({ shape: "tube", role: "rubber", r: 0.012, seg: 14, x: 0, y: 0, z: 0, pts: [[0.12, 0.08, -0.31], [0.24, 0.03, -0.36], [0.38, 0.014, -0.34], [0.46, 0.014, -0.24]] });
    for (const m of coverMeshes(P, 0x6fb08a)) { m.receiveShadow = true; a.raiz.add(m); }
    const d = diana(0.34, 0.8, 0.52, 0, 0.4, 0, () => this.perro?.susto(this.jug)); d.userData.sinIcono = true; this.dianaPerro = d; this.scene.add(d); a.diana(d);
  }
  dianaPerro!: THREE.Mesh;
  get modoPerro() { return this.h.ocio().perro; }
  /** Ruido fuerte cerca (disparos): el perro se asusta y el bailarín pierde el paso. */
  disparo() { if (!this.dentro) return; if (this.tiene("dog")) this.perro?.oye(this.jug); }

  // ---------- Cápsulas ----------
  private sacaCap() {
    const o = this.h.ocio(), r = sacaCapsula(o, diaDe(new Date())), q = this.cap; if (!r) { golpea("vacio", 0.3, 0.8); this.h.toast(t("oc.capsules.wait", { h: horasHasta() })); return; }
    q.t = 0; q.cr = r.cr; q.giro = 0; ((q.caps.children[0] as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined)?.color.setHex(PREMIOS[r.nivel].color); this.h.gana(r.cr); this.h.guarda();
    for (let i = 0; i < 4; i++) golpea("cierre", 0.22, 0.85 + i * 0.05, i * 0.16); golpea("casco", 0.3, 1.2, 0.95); golpea("casco", 0.18, 1.35, 1.12); golpea("carga", 0.3, 1.1, 1.75); golpea(r.nivel > 1 ? "botin3" : "botin1", 0.45, 1, 1.85);
    setTimeout(() => this.h.toast(t(r.racha > 1 ? "oc.capsules.wonStreak" : "oc.capsules.won", { c: r.cr, d: r.racha })), 1800);
  }
  private ticCapsulas(dt: number, o: Ocio, ve: boolean) {
    const q = this.cap; q.t += dt; if (q.pomo) q.pomo.rotation.z = q.t < 0.8 ? -suave(q.t / 0.8) * Math.PI * 2 : 0;
    const c = q.caps; c.visible = q.t > 0.85 && q.t < 4.2;
    if (c.visible) { // Cae a la bandeja, sube delante de ti y se abre
      const k = q.t - 0.85, sube = suave((k - 0.45) / 0.5), abre = suave((k - 1) / 0.35), fin = suave((k - 2.7) / 0.6); c.position.set(0.02 * Math.sin(k * 20) * Math.exp(-k * 6), 0.2 + 0.24 * Math.max(0, 1 - k * 4) + Math.abs(Math.sin(k * 13)) * 0.05 * Math.exp(-k * 6) + sube * 0.95, 0.4 + sube * 0.18); c.rotation.set(k < 0.45 ? k * 9 : 4.05 * (1 - sube), c.rotation.y + dt * (1.2 + abre * 2), 0); c.scale.setScalar(Math.max(0.01, 1 - fin));
      c.children.forEach((m, i) => { m.position.y = (i ? -1 : 1) * abre * 0.075; });
    }
    if (!ve) return; const libre = capLibre(o, diaDe(new Date())), s = q.t < 1.8 ? "" : q.t < 7 ? `+${q.cr} CR` : libre ? t("oc.capsules.free") : t("oc.capsules.next", { h: horasHasta() });
    q.pant.pinta(s + Math.floor(q.t < 1.8 ? q.t * 8 : 0) + o.capRacha, (g, W, H) => { if (!s) { for (let i = 0; i < 5; i++) { g.fillStyle = i <= (q.t * 8) % 5 ? "#e2762c" : "#1d262b"; g.fillRect(48 + i * 34, 36, 26, 32); } return; } texto(g, s, W / 2, o.capRacha > 1 ? 40 : H / 2, 44, q.t < 7 ? "#f1d9a0" : libre ? "#e2a05a" : "#8b99a1", "center", W - 20, 700); if (o.capRacha > 1) texto(g, t("oc.capsules.streak", { d: o.capRacha }), W / 2, 82, 24, "#83919a", "center", W - 20); });
  }

  // ---------- Gramola ----------
  private pintaGramola(o: Ocio) {
    const bpm = this.h.bpm(), fase = this.time * ((bpm || 60) / 60), pulso = bpm ? Math.exp(-(fase % 1) * 3.2) : 0.12, i = DISCOS.indexOf(o.disco);
    this.gram.pant.pinta(this.nombreDisco() + i, (c, W) => { texto(c, this.nombreDisco(), 22, 46, 46, "#f0c489", "left", W - 110, 700); texto(c, `${i + 1}/${DISCOS.length}`, W - 20, 46, 32, "#8a7a62", "right"); for (let k = 0; k < DISCOS.length; k++) { c.fillStyle = k === i ? "#e2762c" : "#2b2620"; c.fillRect(22 + k * ((W - 44) / DISCOS.length), 88, (W - 44) / DISCOS.length - 8, 8); } });
    this.gram.vu.pinta(String(this.time), (c, W, H) => { // Medidores de aguja y banda de graves a agudos
      c.fillStyle = "#0c0a08"; c.fillRect(0, 0, W, H); for (let k = 0; k < 24; k++) { const f = k / 23, v = Math.max(0.05, (pulso * (1.1 - f * 0.7) + 0.35 * Math.abs(Math.sin(this.time * (2.1 + f * 5) + k * 1.7)) * (0.5 + f * 0.5)) * 0.8), n = Math.round(v * 11); for (let y = 0; y < 11; y++) { c.fillStyle = y < n ? (y > 8 ? "#c8552a" : y > 5 ? "#d99a4e" : "#a8793f") : "#1a1511"; c.fillRect(8 + k * 10, H - 14 - y * 12, 8, 9); } } });
  }

  // ---------- Consola de ambiente ----------
  private ticAmbiente(dt: number, o: Ocio, inHall: boolean, ve: boolean) {
    const q = this.amb; if (q.puesto !== o.mood) { q.puesto = o.mood; this.h.ambiente(o.mood); if (o.mood === "lluvia" && !q.lluvia) this.scene.add((q.lluvia = lluvia())); if (o.mood === "fiesta" && !q.focos) this.scene.add((q.focos = focos())); }
    const ll = inHall && o.mood === "lluvia", fi = inHall && o.mood === "fiesta"; if (q.lluvia) q.lluvia.visible = ll; if (q.focos) q.focos.visible = fi;
    if (ll) { q.lluvia!.children.forEach((m) => { ((m as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uT.value = this.time % 900; }); if ((q.son -= dt) <= 0) { q.son = 1.5; zumba(3400, 3000, 2.6, 0.03, 0.6); zumba(900, 800, 2.6, 0.014, 0.8); } }
    if (fi) { const u = (q.focos!.material as THREE.ShaderMaterial).uniforms; u.uT.value = this.time * (settings.reduceFlash ? 0.35 : 1) % 900; }
    if (ve) q.pant.pinta(o.mood + t("oc.mood.normal"), (c, W, H) => { const w = (W - 40) / MOODS.length; MOODS.forEach((m, i) => { const on = m === o.mood, x = 20 + i * w; c.fillStyle = on ? "#2a1a0e" : "#0f1518"; c.fillRect(x + 4, 16, w - 8, H - 32); c.strokeStyle = on ? "#e2762c" : "#2a353b"; c.lineWidth = on ? 5 : 2; c.strokeRect(x + 4, 16, w - 8, H - 32); icono(c, m, x + w / 2, 74, on ? "#f0c489" : "#75848c"); texto(c, t(`oc.mood.${m}`), x + w / 2, 148, 25, on ? "#f1efe8" : "#75848c", "center", w - 16); }); });
  }

  // ---------- Bailarín ----------
  private montaPista(a: Alta, usa: (id: OcioId, a: Alta, z: number, r?: number) => void) {
    const P: PropPart[] = [C("dark", 0.82, 0.1, 0, 0.05, 0, undefined, 40), C("metal", 0.86, 0.035, 0, 0.028, 0, undefined, 40)]; for (let i = 0; i < 8; i++) { const an = (i * Math.PI) / 4 + 0.39; P.push(B("steel", 0.09, 0.05, 0.05, Math.sin(an) * 0.83, 0.07, Math.cos(an) * 0.83, 0.008, [0, an, 0])); }
    P.push(B("metal", 0.34, 0.16, 0.12, 0, 0.1, -0.86, 0.02), B("dark", 0.24, 0.07, 0.02, 0, 0.13, -0.93, 0.006)); for (const m of coverMeshes(P, 0x7fb6c8)) { m.castShadow = true; a.raiz.add(m); }
    this.baile.pista = new THREE.Mesh(new THREE.CircleGeometry(0.76, 48).rotateX(-SX), luzMat("varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", "uniform vec3 c; uniform float uT; uniform float uK; varying vec2 u; void main(){ float r = length(u), a = atan(u.y, u.x) / 6.28318; vec2 g = abs(fract(vec2(r * 5.0, a * 24.0)) - 0.5); float ce = smoothstep(0.02, 0.09, min(0.5 - g.x, (0.5 - g.y) * r)), id = fract(sin(dot(floor(vec2(r * 5.0, a * 24.0)), vec2(12.98, 78.23)) + floor(uT) * 1.7) * 43758.5); gl_FragColor = vec4(c * ce * (0.08 + 0.5 * step(0.62, id) * uK) * smoothstep(1.0, 0.9, r), 1.0); }", 0x7fd0e6));
    this.baile.pista.position.y = 0.106; this.baile.g.position.y = 0.11; this.baile.g.userData.sinIcono = true; a.raiz.add(this.baile.pista, this.baile.g); a.caja(-0.8, 0, -0.8, 0.8, 0.11, 0.8);
    const d = diana(0.55, 1.7, 0.45, 0, 0.98, 0, () => { this.baile.susto = 0; zumba(900, 240, 0.4, 0.05, 5); golpea("detecta", 0.25, 1.2); }); a.raiz.add(d); a.diana(d); usa("dancer", a, 1.3);
  }
  private async vistePareja() { const f = await figura("basic", true); if (!f?.rig || !f.piel) throw new Error("sin modelo"); const q = this.baile; q.rig = f.rig; q.m = f.piel; holoMalla(f.piel, 0x7fd0e6, 0.9); f.piel.frustumCulled = false; const k = 1.72 / f.alto; f.raiz.scale.multiplyScalar(k); q.g.add(f.raiz, f.piel); q.y0 = 0; f.raiz.position.y -= f.y0 * k; f.raiz.rotation.y -= SX; f.raiz.userData.y = f.raiz.position.y; }
  private ticBaile(dt: number, o: Ocio) {
    const q = this.baile, rig = q.rig; if (!rig) return; q.susto += dt; let bpm = this.h.bpm() || 92; if (bpm > 125) bpm /= 2; q.fase += dt * (bpm / 60); q.paso = Math.min(1, q.paso + dt * 2.5);
    const u = (q.pista!.material as THREE.ShaderMaterial).uniforms; u.uT.value = Math.floor(q.fase); u.uK.value = settings.reduceFlash ? 0.6 : 0.35 + 0.65 * Math.exp(-(q.fase % 1) * 2.4);
    const f = q.fase * Math.PI, s = Math.sin(f), c = Math.cos(f), b = 0.5 - 0.5 * Math.cos(f * 2), raiz = rig.get("raiz")!; let y = 0, gy = 0;
    const g = (n: string, x: number, yy: number, z: number) => { const e = rig.get(n), r = e?.userData.rest as { r: THREE.Euler } | undefined; if (!e || !r) return; const k = q.susto < 1.1 ? 0.25 + Math.random() * 0.5 : q.paso * 0.28 + 0.06; e.rotation.x += (r.r.x + x - e.rotation.x) * k; e.rotation.y += (r.r.y + yy - e.rotation.y) * k; e.rotation.z += (r.r.z + z - e.rotation.z) * k; };
    if (o.baile === 0) { // Paso lateral: hombros y brazos a contratiempo
      y = -0.05 - 0.05 * b; gy = s * 0.35; g("mov_torso", s * 0.1, s * 0.28, 0.06 + b * 0.08); g("mov_cabeza", -s * 0.08, -s * 0.2, b * 0.18);
      g("mov_brazo_der", 0.15, 0, 0.75 + s * 0.55); g("mov_antebrazo_der", 0, 0, 1.35 + s * 0.35); g("mov_brazo_izq", -0.15, 0, 0.75 - s * 0.55); g("mov_antebrazo_izq", 0, 0, 1.35 - s * 0.35);
      const d = Math.max(0, s), i = Math.max(0, -s); g("mov_muslo_der", -0.06, 0, 0.18 + d * 0.5); g("mov_espinilla_der", 0, 0, -0.36 - d * 0.75); g("mov_muslo_izq", 0.06, 0, 0.18 + i * 0.5); g("mov_espinilla_izq", 0, 0, -0.36 - i * 0.75);
    } else if (o.baile === 1) { // Autómata: gestos secos, uno por pulso
      const k = Math.floor(q.fase) % 8, z = (a: number[]) => a[k % a.length]; gy = z([0, 0, 0.5, 0.5, 0, 0, -0.5, -0.5]); y = z([0, -0.04, 0, -0.04]); g("mov_torso", 0, z([0, 0.5, 0.5, 0, 0, -0.5, -0.5, 0]), 0); g("mov_cabeza", 0, z([0, -0.5, 0.3, 0, 0, 0.5, -0.3, 0]), 0);
      g("mov_brazo_der", -z([0, 1.4, 1.4, 0, 0, 0, 0, 0]), 0, z([1.45, 0, 0, 1.45, 0, 0, 1.45, 0])); g("mov_antebrazo_der", 0, 0, z([0, 0, 1.5, 1.5, 0, 1.5, 0, 0.3])); g("mov_brazo_izq", z([0, 0, 0, 0, 0, 1.4, 1.4, 0]), 0, z([0, 1.45, 0, 0, 1.45, 0, 0, 1.45])); g("mov_antebrazo_izq", 0, 0, z([0.3, 0, 1.5, 0, 0, 0, 1.5, 1.5]));
      const fl = y < 0 ? 0.24 : 0; for (const l of ["der", "izq"]) { g("mov_muslo_" + l, 0, 0, fl); g("mov_espinilla_" + l, 0, 0, -fl * 2); }
    } else { // Salto de estadio: brazos arriba y botes
      const a = Math.abs(Math.sin(f)); y = a * 0.13 - 0.04; gy = Math.sin(f * 0.25) * 0.5; g("mov_torso", 0, Math.sin(f * 0.5) * 0.18, 0.05 - a * 0.1); g("mov_cabeza", 0, 0, 0.12 - a * 0.3); g("mov_brazo_der", -0.2, 0, 2.5 + a * 0.35); g("mov_antebrazo_der", 0, 0, 0.5 - a * 0.4); g("mov_brazo_izq", 0.2, 0, 2.5 + a * 0.35); g("mov_antebrazo_izq", 0, 0, 0.5 - a * 0.4);
      for (const l of ["der", "izq"]) { g("mov_muslo_" + l, 0, 0, 0.42 * (1 - a)); g("mov_espinilla_" + l, 0, 0, -0.84 * (1 - a) - a * 0.25); }
    }
    void c; if (q.susto < 1.1) gy += (Math.random() - 0.5) * 0.4; q.y0 += (y - q.y0) * Math.min(1, dt * 14); raiz.position.y = (raiz.userData.y as number) + q.y0; q.g.rotation.y += (gy - q.g.rotation.y) * Math.min(1, dt * 7);
    if (q.m) (q.m.material as THREE.Material).opacity = q.susto < 1.1 ? 0.25 + Math.random() * 0.6 : 0.9;
  }
}
const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), SALA = { min: { x: -23.85, y: 0, z: 0.15 }, max: { x: 23.85, y: 7.4, z: HALL.BACK - 0.15 } };
/** Horas que faltan para la próxima cápsula (medianoche local). */
const horasHasta = () => { const d = new Date(); return Math.max(1, 24 - d.getHours()); };

/** Dibujo sencillo de cada ambiente. */
function icono(c: CanvasRenderingContext2D, m: Mood, x: number, y: number, col: string) {
  c.strokeStyle = c.fillStyle = col; c.lineWidth = 5; c.lineCap = "round"; const L = (a: number, b: number, d: number, e: number) => { c.beginPath(); c.moveTo(x + a, y + b); c.lineTo(x + d, y + e); c.stroke(); };
  if (m === "normal") { c.beginPath(); c.arc(x, y, 14, 0, 7); c.stroke(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; L(Math.cos(a) * 23, Math.sin(a) * 23, Math.cos(a) * 31, Math.sin(a) * 31); } }
  else if (m === "noche") { c.beginPath(); c.arc(x, y, 25, 0.5, 5.2); c.quadraticCurveTo(x - 8, y - 4, x + 22, y + 12); c.stroke(); }
  else if (m === "lluvia") for (const [a, b] of [[-20, -18], [0, -26], [20, -18], [-10, 6], [10, 6]]) L(a, b, a - 6, b + 20);
  else { L(-24, 22, -4, -26); L(-4, -26, 14, 22); L(24, 22, 8, -10); c.beginPath(); c.arc(x - 4, y - 28, 5, 0, 7); c.fill(); }
}
/** Funde las mallas visibles de un objeto en una geometría de posición y normal, en el espacio del objeto. */
function funde(o: THREE.Object3D, hueso?: (m: THREE.Object3D) => number): THREE.BufferGeometry {
  o.updateMatrixWorld(true); const inv = o.matrixWorld.clone().invert(), ms: THREE.Mesh[] = []; o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh && m.visible && m.geometry.attributes.position) ms.push(m); });
  return une(ms.map((m) => ({ g: m.geometry, m: inv.clone().multiply(m.matrixWorld), b: hueso?.(m) ?? 0 })), !!hueso);
}
function une(l: { g: THREE.BufferGeometry; m: THREE.Matrix4; b: number }[], piel: boolean): THREE.BufferGeometry {
  let nv = 0, ni = 0; for (const { g } of l) { nv += g.attributes.position.count; ni += g.index?.count ?? g.attributes.position.count; } const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = new Uint32Array(ni), S = piel ? new Uint16Array(nv * 4) : null, W = piel ? new Float32Array(nv * 4) : null, v = new THREE.Vector3(), mn = new THREE.Matrix3(); let at = 0, ai = 0;
  for (const { g, m, b } of l) {
    const p = g.attributes.position, n = g.attributes.normal; mn.getNormalMatrix(m); const vuelta = m.determinant() < 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, (at + i) * 3); if (n) v.fromBufferAttribute(n, i).applyMatrix3(mn).normalize().toArray(N, (at + i) * 3); if (S) { S[(at + i) * 4] = b; W![(at + i) * 4] = 1; } }
    const q = g.index?.count ?? p.count; for (let i = 0; i < q; i++) I[ai + i] = at + (g.index ? g.index.getX(i) : i); if (vuelta) for (let i = 0; i < q; i += 3) { const x = I[ai + i]; I[ai + i] = I[ai + i + 1]; I[ai + i + 1] = x; } at += p.count; ai += q;
  }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(P, 3)); out.setAttribute("normal", new THREE.BufferAttribute(N, 3)); if (S) { out.setAttribute("skinIndex", new THREE.BufferAttribute(S, 4)); out.setAttribute("skinWeight", new THREE.BufferAttribute(W!, 4)); } out.setIndex(new THREE.BufferAttribute(I, 1)); return out;
}
/** Cuerpo de un enemigo en su versión ligera, de una sola malla; con `piel`, movida por el esqueleto del modelo (una llamada). */
async function figura(kind: string, piel = false): Promise<{ geo: THREE.BufferGeometry; raiz: THREE.Object3D; rig?: Map<string, THREE.Object3D>; piel?: THREE.SkinnedMesh; alto: number; y0: number } | null> {
  const forma = HUMANOID_FOR_KIND[kind], em: EnemyModel | null = forma && isHumanoidShape(forma) ? await loadHumanoidModel(forma) : await loadEnemyModel("mech"); if (!em) return null;
  const raiz = em.root; raiz.updateMatrixWorld(true); const lej = forma ? lejosDe(forma) : null, nodos = [...em.rig.values()].filter((o) => o.name.startsWith("mov_")), idx = new Map(nodos.map((o, i) => [o, i + 1] as const)), deHueso = (o: THREE.Object3D | null): number => { for (; o && o !== raiz; o = o.parent) { const i = idx.get(o); if (i) return i; } return 0; };
  const inv = raiz.matrixWorld.clone().invert(), l: { g: THREE.BufferGeometry; m: THREE.Matrix4; b: number }[] = [], porNombre = new Map<string, THREE.Object3D>(); raiz.traverse((o) => { if (o.name && !(o as THREE.Mesh).isMesh && !porNombre.has(o.name)) porNombre.set(o.name, o); });
  if (lej) for (const [n, ms] of lej) { const nodo = em.rig.get(n) ?? porNombre.get(n); if (nodo) for (const m of ms) { m.updateMatrix(); l.push({ g: m.geometry, m: inv.clone().multiply(nodo.matrixWorld).multiply(m.matrix), b: deHueso(nodo) }); } }
  if (!l.length) raiz.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.visible) l.push({ g: m.geometry, m: inv.clone().multiply(m.matrixWorld), b: deHueso(m) }); });
  const geo = une(l, piel); geo.computeBoundingBox(); const y0 = geo.boundingBox!.min.y, alto = geo.boundingBox!.max.y - y0; if (!piel) return { geo, raiz, alto, y0 };
  // Los nodos del modelo hacen de huesos; sus mallas sobran
  const fuera: THREE.Object3D[] = []; raiz.traverse((o) => { if ((o as THREE.Mesh).isMesh) fuera.push(o); }); for (const o of fuera) if (!o.children.length) o.removeFromParent(); else o.visible = false;
  const rig = new Map(em.rig); rig.set("raiz", raiz); const huesos = [raiz, ...nodos], m = new THREE.SkinnedMesh(geo), sk = new THREE.Skeleton(huesos as THREE.Bone[], huesos.map((h) => h.matrixWorld.clone().invert().multiply(raiz.matrixWorld))); m.bind(sk, new THREE.Matrix4());
  return { geo, raiz, rig, piel: m, alto, y0 };
}
/** Lluvia holográfica: trazos que caen y ondas en el suelo (todo en la tarjeta gráfica: dos llamadas). */
function lluvia(): THREE.Group {
  const g = new THREE.Group(), n = 1700, p = new Float32Array(n * 6), s = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = -23.5 + Math.random() * 47, z = 0.4 + Math.random() * 27, r = Math.random(), v = 7 + Math.random() * 3; for (const k of [0, 1]) { p.set([x, k, z], (i * 2 + k) * 3); s.set([r, v], (i * 2 + k) * 2); } }
  const a = new THREE.BufferGeometry(); a.setAttribute("position", new THREE.BufferAttribute(p, 3)); a.setAttribute("s", new THREE.BufferAttribute(s, 2)); const L = new THREE.LineSegments(a, luzMat("attribute vec2 s; uniform float uT; varying float k; void main(){ float h = 7.3, y = h - mod(s.x * h + uT * s.y, h); k = 1.0 - position.y; vec3 q = vec3(position.x - position.y * 0.02, y + position.y * 0.38, position.z); vec4 m = viewMatrix * modelMatrix * vec4(q, 1.0); k *= smoothstep(26.0, 6.0, -m.z) * smoothstep(0.4, 1.4, -m.z); gl_Position = projectionMatrix * m; }", "uniform vec3 c; varying float k; void main(){ gl_FragColor = vec4(c * k * 1.1, 1.0); }", 0x9fc6d8));
  const m = 260, q = new Float32Array(m * 12), u = new Float32Array(m * 8), t0 = new Float32Array(m * 4), I: number[] = []; for (let i = 0; i < m; i++) { const x = -23.5 + Math.random() * 47, z = 0.4 + Math.random() * 27, f = Math.random(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([dx, dz], k) => { q.set([x, 0.016, z], (i * 4 + k) * 3); u.set([dx, dz], (i * 4 + k) * 2); t0[i * 4 + k] = f; }); I.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); }
  const b = new THREE.BufferGeometry(); b.setAttribute("position", new THREE.BufferAttribute(q, 3)); b.setAttribute("e", new THREE.BufferAttribute(u, 2)); b.setAttribute("f", new THREE.BufferAttribute(t0, 1)); b.setIndex(I); const O = new THREE.Mesh(b, luzMat("attribute vec2 e; attribute float f; uniform float uT; varying vec2 u; varying float k; void main(){ k = fract(f + uT * 1.3); u = e; vec3 q = position + vec3(e.x, 0.0, e.y) * (0.03 + 0.17 * k); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0); }", "uniform vec3 c; varying vec2 u; varying float k; void main(){ float r = length(u), a = smoothstep(0.75, 0.9, r) * smoothstep(1.0, 0.92, r); gl_FragColor = vec4(c * a * (1.0 - k) * 0.9, 1.0); }", 0x9fc6d8));
  for (const o of [L, O]) { o.frustumCulled = false; o.renderOrder = 3; g.add(o); } g.userData.noMerge = true; return g;
}
/** Focos de fiesta que recorren el suelo (una sola malla). */
function focos(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(47, HALL.BACK - 1).rotateX(-SX), m = new THREE.Mesh(g, luzMat("varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }", "uniform vec3 c; uniform float uT; uniform float uK; varying vec2 p; vec3 h(float x){ return 0.55 + 0.45 * cos(6.283 * (x + vec3(0.0, 0.33, 0.67))); } void main(){ vec3 s = vec3(0.0); for (int i = 0; i < 12; i++) { float f = float(i), a = uT * (0.16 + 0.03 * f) + f * 1.9; vec2 q = vec2(sin(a) * (7.0 + f * 1.6), 14.0 + cos(a * 1.3 + f) * 10.0); float d = length((p - q) * vec2(1.0, 0.85)); s += h(f * 0.13 + uT * 0.02) * (smoothstep(1.5, 1.05, d) * 0.55 + smoothstep(2.6, 0.6, d) * 0.12); } gl_FragColor = vec4(s * 0.85, 1.0); }", 0xffffff));
  m.position.set(0, 0.02, 14); m.renderOrder = 2; m.frustumCulled = false; return m;
}

// ---------- Perro robot ----------
/** Zonas del modelo (de frente a +Z): qué hueso mueve cada triángulo. */
const PATAS = [{ n: "di", x: 0.115, z: 0.092, cy: 0.4625, ky: 0.284, kz: 0.091 }, { n: "dd", x: -0.115, z: 0.092, cy: 0.4625, ky: 0.284, kz: 0.091 }, { n: "ti", x: 0.115, z: -0.102, cy: 0.4545, ky: 0.281, kz: -0.141 }, { n: "td", x: -0.115, z: -0.102, cy: 0.4545, ky: 0.281, kz: -0.141 }] as const;
class Perro {
  readonly m: THREE.SkinnedMesh; readonly quieto: THREE.BufferGeometry; readonly mat: THREE.MeshStandardMaterial; puesto = false;
  private cuerpo = new THREE.Bone(); private cadera: THREE.Bone[] = []; private rodilla: THREE.Bone[] = []; private cabeza = new THREE.Bone(); private cola = new THREE.Bone();
  private p = new THREE.Vector3(); private rumbo = 0; private v = 0; private fase = 0; private meta: THREE.Vector3 | null = null; private espera = 1; private sienta = 0; private miedo = 0; private mimo = 0; private atasco = 0; private lleva = false; private t = 0; private pisa = 0; private ladra = 4; private desiste = 0; private gira = false;
  constructor(mo: Modelo, private oc: HallOcio) {
    this.quieto = mo.geo; this.mat = mo.mat; mo.mat.metalness = 0.2; mo.mat.roughness = 0.5; const g = mo.geo.toNonIndexed(), a = g.attributes.position, n = a.count, S = new Uint16Array(n * 4), W = new Float32Array(n * 4);
    for (let i = 0; i < n; i += 3) {
      const x = (a.getX(i) + a.getX(i + 1) + a.getX(i + 2)) / 3, y = (a.getY(i) + a.getY(i + 1) + a.getY(i + 2)) / 3, z = (a.getZ(i) + a.getZ(i + 1) + a.getZ(i + 2)) / 3; let b = 0;
      if (y > 0.618 && z > 0) b = 9; else if (y > 0.555 && z < -0.17) b = 10; else if (y < 0.33 || (Math.abs(x) > 0.092 && y < 0.51)) { const k = (z < 0 ? 2 : 0) + (x > 0 ? 0 : 1); b = 1 + k * 2 + (y < 0.252 ? 1 : 0); }
      for (let j = 0; j < 3; j++) { S[(i + j) * 4] = b; W[(i + j) * 4] = 1; }
    }
    g.setAttribute("skinIndex", new THREE.BufferAttribute(S, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(W, 4)); const h: THREE.Bone[] = [this.cuerpo];
    for (const q of PATAS) { const c = new THREE.Bone(), k = new THREE.Bone(); c.position.set(q.x, q.cy, q.z); k.position.set(0, q.ky - q.cy, q.kz - q.z); c.add(k); this.cuerpo.add(c); this.cadera.push(c); this.rodilla.push(k); h.push(c, k); }
    this.cabeza.position.set(0, 0.61, 0.09); this.cola.position.set(0, 0.545, -0.193); this.cuerpo.add(this.cabeza, this.cola); h.push(this.cabeza, this.cola);
    this.m = new THREE.SkinnedMesh(g, mo.mat); this.m.add(this.cuerpo); this.m.updateMatrixWorld(true); this.m.bind(new THREE.Skeleton(h)); this.m.castShadow = true; this.m.receiveShadow = true; this.m.frustumCulled = false; this.m.name = "perro"; this.m.userData.noMerge = true; this.m.raycast = () => { /* (le da la diana, no la malla) */ };
  }
  caricia() { this.mimo = 2.4; this.miedo = 0; this.voz(true); golpea("casco", 0.14, 1.5); }
  /** Servo que «habla»: contento sube, asustado baja. */
  private voz(bien: boolean) { if (bien) { zumba(420, 760, 0.12, 0.09, 9); zumba(520, 980, 0.16, 0.09, 9, 0.17); } else { zumba(900, 360, 0.3, 0.1, 9); zumba(620, 260, 0.35, 0.07, 9, 0.22); } }
  susto(de: THREE.Vector3) { if (this.miedo < 1.5) this.voz(false); golpea("chapa", 0.2, 1.4); this.huye(de, 4); }
  oye(de: THREE.Vector3) { if (this.p.distanceTo(de) < 9 && this.miedo < 0.5) { if (this.miedo <= 0) this.voz(false); this.huye(de, 2.6); } }
  private huye(de: THREE.Vector3, s: number) { this.miedo = s; this.mimo = 0; this.suelta(true); const a = Math.atan2(this.p.x - de.x, this.p.z - de.z) + (Math.random() - 0.5); this.meta = new THREE.Vector3(THREE.MathUtils.clamp(this.p.x + Math.sin(a) * 8, -21, 21), 0, THREE.MathUtils.clamp(this.p.z + Math.cos(a) * 8, 2, 26)); }
  suelta(caer = false) { if (!this.lleva) return; this.lleva = false; if (caer) this.oc.balonAlPerro(false, this.boca()); }
  private boca() { return this.cabeza.localToWorld(P1.set(0, -0.015, 0.21)).clone(); }
  private libre(x: number, z: number, cajas: THREE.Box3[]) { if (x < -23.2 || x > 23.2 || z < 0.8 || z > HALL.BACK - 0.8) return false; for (const b of cajas) if (b.min.y < 0.6 && b.max.y > 0.14 && x > b.min.x - 0.27 && x < b.max.x + 0.27 && z > b.min.z - 0.27 && z < b.max.z + 0.27) return false; return true; }
  tic(dt: number, jug: THREE.Vector3, cajas: THREE.Box3[], base: THREE.Object3D, uso: HallProp) {
    this.t += dt; const modo = this.oc.modoPerro; if (!this.puesto) { this.puesto = true; base.getWorldPosition(this.p); this.p.y = 0; this.rumbo = base.rotation.y; this.meta = null; this.espera = 1.5; this.lleva = false; }
    this.miedo = Math.max(0, this.miedo - dt); this.mimo = Math.max(0, this.mimo - dt); this.espera -= dt; this.desiste -= dt; const dj = Math.hypot(jug.x - this.p.x, jug.z - this.p.z); let quiere = 0, quieto = modo === "sentado" || this.mimo > 0;
    // Adónde va: huir, traer el balón, seguirte o pasear
    const balon = this.desiste <= 0 && !this.miedo && !this.mimo && modo !== "sentado" ? this.oc.balonSuelto : null;
    if (this.miedo > 0) { quiere = 3.6; quieto = false; }
    else if (this.lleva) { this.meta = (this.meta ?? new THREE.Vector3()).set(jug.x, 0, jug.z); quiere = 2.3; quieto = false; if (dj < 1.5) { this.suelta(true); this.voz(true); this.mimo = 1.2; this.desiste = 6; quiere = 0; } }
    else if (balon) { this.meta = (this.meta ?? new THREE.Vector3()).set(balon.x, 0, balon.z); quiere = 2.4; quieto = false; if (Math.hypot(balon.x - this.p.x, balon.z - this.p.z) < 0.42 && this.oc.balonAlPerro(true)) { this.lleva = true; golpea("cuerpo", 0.16, 1.4); } }
    else if (!quieto && modo === "sigue") { if (dj > 2.4) { this.meta = (this.meta ?? new THREE.Vector3()).set(jug.x, 0, jug.z); quiere = dj > 6 ? 3.2 : 1.7; } else { this.meta = null; quieto = this.espera < -3; } if (dj > 2.4) this.espera = 0; }
    else if (!quieto) { if (!this.meta && this.espera <= 0) { for (let i = 0; i < 12 && !this.meta; i++) { const x = -20 + Math.random() * 40, z = 3 + Math.random() * 22; if (this.libre(x, z, cajas)) this.meta = new THREE.Vector3(x, 0, z); } } quiere = this.meta ? 0.95 : 0; quieto = !this.meta && this.espera > 0.5 && this.espera < 5; if (dj < 1.3 && this.meta && !this.miedo) quiere = 0; }
    if (quieto) quiere = 0;
    // Camina: gira hacia la meta y rodea lo que se encuentre
    if (quiere > 0 && this.meta) {
      const dx = this.meta.x - this.p.x, dz = this.meta.z - this.p.z, d = Math.hypot(dx, dz);
      if (d < 0.4) { if (!this.lleva && !balon) { this.meta = null; this.espera = 2 + Math.random() * 5; } quiere = 0; }
      else { const a0 = Math.atan2(dx, dz); let a = NaN; for (const o of [0, 0.4, -0.4, 0.85, -0.85, 1.35, -1.35, 2, -2]) if (this.libre(this.p.x + Math.sin(a0 + o) * 0.5, this.p.z + Math.cos(a0 + o) * 0.5, cajas)) { a = a0 + o; break; }
        if (Number.isNaN(a)) { quiere = 0; this.atasco += dt * 2; } else { const g = Math.atan2(Math.sin(a - this.rumbo), Math.cos(a - this.rumbo)); this.rumbo += THREE.MathUtils.clamp(g, -dt * 5, dt * 5); if (Math.abs(g) > 0.9) quiere *= 0.3; } }
    } else if (dj < 5 && !this.miedo) { const g0 = Math.atan2(jug.x - this.p.x, jug.z - this.p.z) - this.rumbo, g = Math.atan2(Math.sin(g0), Math.cos(g0)); this.gira = Math.abs(g) > 0.75 || (this.gira && Math.abs(g) > 0.12); if (this.gira) this.rumbo += THREE.MathUtils.clamp(g, -dt * 2.2, dt * 2.2); } // (parado, se vuelve hacia ti)
    this.v += (quiere - this.v) * Math.min(1, dt * 5); if (this.v > 0.02) { const nx = this.p.x + Math.sin(this.rumbo) * this.v * dt, nz = this.p.z + Math.cos(this.rumbo) * this.v * dt; if (this.libre(nx, nz, cajas) || !this.libre(this.p.x, this.p.z, cajas)) { this.p.x = THREE.MathUtils.clamp(nx, -23, 23); this.p.z = THREE.MathUtils.clamp(nz, 1, 27); this.atasco = Math.max(0, this.atasco - dt * 0.5); } else { this.v *= 0.5; this.atasco += dt; } }
    if (this.atasco > 1.6) { this.atasco = 0; this.meta = null; this.espera = 0; if (this.lleva) { this.suelta(true); this.desiste = 10; } else if (balon) this.desiste = 10; }
    // Postura: trote por diagonales; sentado, las patas de atrás se pliegan
    const s = (this.sienta += ((quieto && this.v < 0.15 ? 1 : 0) - this.sienta) * Math.min(1, dt * 4)), k = Math.min(1, this.v / 0.9), amp = k * (0.34 + 0.09 * Math.min(1, this.v / 3)); this.fase += dt * (4.2 + this.v * 3.4) * (k > 0.05 ? 1 : 0); const f = this.fase;
    if (k > 0.3 && Math.floor(f / Math.PI) !== this.pisa) { this.pisa = Math.floor(f / Math.PI); efecto("paso_metal", 0.05 * Math.max(0.1, 1 - dj / 12), 1.7); }
    PATAS.forEach((q, i) => { const del = i < 2, fi = f + (i === 0 || i === 3 ? 0 : Math.PI), w = Math.sin(fi) * amp, lev = Math.max(0, Math.cos(fi)) * k; this.cadera[i].rotation.x = -w - lev * 0.18 + s * (del ? 0.5 : -0.95) + (this.miedo > 0 ? 0.08 : 0); this.rodilla[i].rotation.x = lev * 0.75 + s * (del ? -0.02 : 1.75); this.cadera[i].rotation.z = s * (del ? 0 : (q.x > 0 ? 0.16 : -0.16)); });
    this.cuerpo.position.set(0, Math.abs(Math.sin(f)) * 0.012 * k - s * 0.155 - (this.miedo > 0 ? 0.03 : 0), s * 0.03); this.cuerpo.rotation.set(-s * 0.5 + (this.miedo > 0 ? 0.06 : 0), 0, Math.sin(f) * 0.03 * k);
    const mira = dj < 7 && !this.miedo ? THREE.MathUtils.clamp(Math.atan2(Math.sin(Math.atan2(jug.x - this.p.x, jug.z - this.p.z) - this.rumbo), Math.cos(Math.atan2(jug.x - this.p.x, jug.z - this.p.z) - this.rumbo)), -0.9, 0.9) : Math.sin(this.t * 0.7) * 0.35, arriba = dj < 3 && !this.miedo ? -0.3 : 0;
    const c = this.cabeza.rotation, e = Math.min(1, dt * 5); c.y += (mira - c.y) * e; c.x += (arriba + s * 0.42 + (this.miedo > 0 ? 0.4 : 0) - c.x) * e; c.z += ((this.mimo > 0 ? Math.sin(this.t * 3) * 0.3 : 0) - c.z) * e; this.cola.rotation.z = Math.sin(this.t * (this.mimo > 0 || this.lleva ? 17 : 5)) * (this.miedo > 0 ? 0 : this.mimo > 0 || this.lleva ? 0.55 : 0.14); this.cola.rotation.x = this.miedo > 0 ? -0.9 : 0;
    this.m.position.set(this.p.x, 0, this.p.z); this.m.rotation.y = this.rumbo; const h = this.oc.dianaPerro; h.position.set(this.p.x, 0.4, this.p.z); h.rotation.y = this.rumbo; h.updateMatrixWorld();
    if (this.lleva) { this.m.updateMatrixWorld(true); this.oc.ponBalon(this.boca()); }
    if ((this.ladra -= dt) <= 0) { this.ladra = 9 + Math.random() * 14; if (dj < 6 && !this.miedo) this.voz(true); }
    if (dj < 1.9 && !this.lleva && !this.miedo && !this.oc.conBalon) uso.position.set(this.p.x, 0, this.p.z); else uso.position.set(1e5, 0, 0);
  }
}
