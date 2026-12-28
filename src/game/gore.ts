// Desmembramiento (05/12): partículas pixeladas en un solo InstancedMesh (antes, una malla y un material por cubito:
// 60–80 por desmembramiento), manchas de píxeles en el suelo, piezas arrancadas con física (Rapier, si está cargada),
// muñones que gotean y el corte limpio por un plano (cuerpo a cuerpo, discos, láser…). Todo con topes fijos: si se
// llena, se recicla lo más viejo. Sin luces reales.
import * as THREE from "three";
import { Physics as PhysicsClass, type Body, type Physics } from "./physics";
import { groundY } from "./ground";
import { isShared, share } from "./dispose";
import { settings } from "./settings";
import { munonGeo, aroGeo, PALETA, PALETA_ROBOT } from "./munon";

const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
/** Topes (móvil / PC): cubitos a la vez, manchas en el suelo y piezas sueltas. */
export const GORE_CAPS = { bits: touch ? 360 : 900, stains: touch ? 120 : 320, chunks: touch ? 8 : 24 };
/** Salpicaduras orientadas (paredes y charcos), en un lote aparte. */ const SALPICA = touch ? 160 : 520;

interface Bit {
  p: THREE.Vector3; v: THREE.Vector3; life: number; max: number;
  s: THREE.Vector3; color: THREE.Color; g: boolean; floor: number; stain: boolean; spin: number; rot: THREE.Euler; landed: boolean; estira: boolean;
}
interface Stain { x: number; y: number; z: number; s: number; r: number; color: THREE.Color; t: number }
interface Chunk { obj: THREE.Object3D; pivot: THREE.Object3D | null; body: Body | null; v: THREE.Vector3; w: THREE.Vector3; floor: number; t: number; mats: THREE.Material[]; look: ChunkLook | null; vy: number; vel: number; acc: number; golpes: number }
/** Aspecto de la pieza suelta: suelta gotas (o chispas) al volar, mancha donde golpea y se deshace en píxeles al final. */
interface ChunkLook { color: number; mech: boolean }
interface Salpica { p: THREE.Vector3; q: THREE.Quaternion; sx: number; sz: number; color: THREE.Color; t: number; crece: number }
interface Aro { m: THREE.Mesh; t: number }
interface Stump { anchor: THREE.Object3D; t: number; color: THREE.Color; acc: number; mech: boolean; /** Hacia dónde sale el chorro (en el mundo se saca de su +Z) */ chorro: boolean; fase: number }
interface Follow { obj: THREE.Object3D; local: THREE.Plane; world: THREE.Plane; t: number }

export interface BitOpts {
  life?: number; size?: number; /** escala por eje (placas de chatarra) */ shape?: [number, number, number];
  g?: boolean; glow?: boolean; floor?: number; /** deja mancha al caer */ stain?: boolean; spin?: number;
  /** Se alarga en la dirección en que vuela (chispas y gotas rápidas). */ estira?: boolean;
}

const GEO = new THREE.BoxGeometry(0.025, 0.025, 0.025);
const STAIN_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _c = new THREE.Color(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), Z1 = new THREE.Vector3(0, 0, 1), Y1 = new THREE.Vector3(0, 1, 0);
const rnd = () => Math.random() - 0.5, elige = <A>(l: readonly A[]) => l[Math.floor(Math.random() * l.length)];

/** Material de las caras de corte (color por vértice). */ export const MUNON = share(new THREE.MeshLambertMaterial({ vertexColors: true }));

export class Gore {
  private scene: THREE.Scene | null = null;
  /** Física (si está cargada; la pone `main`) y altura del suelo bajo un punto. */
  getPhys: () => Physics | null = () => null;
  groundAt: (x: number, z: number, maxY: number) => number = groundY;
  private solid!: THREE.InstancedMesh; private glow!: THREE.InstancedMesh; private stainMesh!: THREE.InstancedMesh; private salpicaMesh!: THREE.InstancedMesh;
  private solids: Bit[] = []; private glows: Bit[] = []; private stains: Stain[] = [];
  private chunks: Chunk[] = []; private stumps: Stump[] = []; private follows: Follow[] = []; private salpicas: Salpica[] = []; private aros: Aro[] = []; private brasas: { m: THREE.MeshBasicMaterial; t: number; frio: THREE.Color; cal: THREE.Color }[] = [];

  attach(scene: THREE.Scene) {
    if (this.scene === scene) return;
    this.scene = scene;
    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
      const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.renderOrder = 2; scene.add(m); return m;
    };
    // (con la luz de la escena: los trozos tienen cara clara y cara oscura, y a oscuras no brillan)
    this.solid = mk(GEO, new THREE.MeshLambertMaterial({ color: 0xffffff }), GORE_CAPS.bits);
    this.glow = mk(GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), Math.round(GORE_CAPS.bits / 2));
    this.stainMesh = mk(STAIN_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), GORE_CAPS.stains);
    this.salpicaMesh = mk(STAIN_GEO, new THREE.MeshLambertMaterial({ color: 0xffffff, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), SALPICA); this.salpicaMesh.renderOrder = 1;
    this.stainMesh.renderOrder = 1; this.stainMesh.receiveShadow = false;
  }

  /** Suelo bajo un punto (física si la hay; si no, `fallback`). */
  floorAt(p: THREE.Vector3, fallback: number) { return Math.max(fallback, this.groundAt(p.x, p.z, p.y + 0.1)); }

  /** Un cubito: `p` y `v` en el mundo. */
  bit(p: THREE.Vector3, v: THREE.Vector3, color: THREE.ColorRepresentation, o: BitOpts = {}) {
    if (!this.scene) return;
    const list = o.glow ? this.glows : this.solids, cap = o.glow ? Math.round(GORE_CAPS.bits / 2) : GORE_CAPS.bits;
    if (list.length >= cap) list.shift();
    const s = (o.size ?? 1), sh = o.shape ?? [1, 1, 1];
    const life = o.life ?? 1;
    list.push({ p: p.clone(), v: v.clone(), life, max: life, s: new THREE.Vector3(sh[0] * s, sh[1] * s, sh[2] * s), color: new THREE.Color(color), g: o.g ?? true, floor: o.floor ?? 0, stain: !!o.stain, spin: o.spin ?? 0, rot: new THREE.Euler(Math.random() * 3, Math.random() * 3, 0), landed: false, estira: !!o.estira });
  }

  private stain(x: number, y: number, z: number, color: THREE.Color) {
    if (this.stains.length >= GORE_CAPS.stains) this.stains.shift();
    this.stains.push({ x: x + (Math.random() - 0.5) * 0.06, y: y + 0.004 + Math.random() * 0.002, z: z + (Math.random() - 0.5) * 0.06, s: 0.03 + Math.random() * 0.05, r: Math.floor(Math.random() * 4) * 0.2, color: color.clone().multiplyScalar(0.55), t: 0 });
  }

  /**
   * Pieza arrancada: sale con `v` (m/s) y giro `w` (rad/s). Con física, un cuerpo rígido que rebota y rueda por el
   * suelo; sin ella, balística simple. `box` (mundo) sustituye a la caja de sus mallas (mitades cortadas).
   */
  chunk(obj: THREE.Object3D, v: THREE.Vector3, w: THREE.Vector3, floor: number, life = 6, box?: THREE.Box3, look: ChunkLook | null = null) {
    if (!this.scene) return;
    if (this.chunks.length >= GORE_CAPS.chunks) this.dropChunk(this.chunks.shift()!);
    this.scene.attach(obj);
    const mats: THREE.Material[] = [];
    obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) for (const x of ([] as THREE.Material[]).concat(m.material)) mats.push(x); });
    if (settings.goreReduced) {
      // Violencia reducida: la pieza no vuela ni tiene física; queda donde está y se desvanece en ~0,5 s.
      for (const m of mats) (m as THREE.MeshBasicMaterial).transparent = true;
      this.chunks.push({ obj, pivot: null, body: null, v: new THREE.Vector3(), w: new THREE.Vector3(), floor, t: 0.5, mats, look: null, vy: 0, vel: 0, acc: 0, golpes: 9 });
      return;
    }
    const ph = this.getPhys();
    let pivot: THREE.Object3D | null = null, body: Body | null = null;
    if (ph) {
      const b = box ?? new THREE.Box3().setFromObject(obj, true);
      if (!b.isEmpty()) {
        const c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3());
        pivot = new THREE.Group(); pivot.position.copy(c); this.scene.add(pivot); pivot.attach(obj);
        body = ph.box({ x: c.x, y: c.y, z: c.z }, { x: Math.max(0.03, size.x / 2), y: Math.max(0.03, size.y / 2), z: Math.max(0.03, size.z / 2) }, 985);
        ph.setGroups(body, PhysicsClass.RAGDOLL_GROUPS);
        body.setAngularDamping(1.2);
        body.setLinvel({ x: v.x, y: v.y, z: v.z }, true);
        const wl = Math.min(12, w.length()), wn = w.clone().setLength(wl);
        body.setAngvel({ x: wn.x, y: wn.y, z: wn.z }, true);
      }
    }
    this.chunks.push({ obj, pivot, body, v: v.clone(), w: w.clone(), floor, t: life, mats, look, vy: v.y, vel: v.length(), acc: 0, golpes: 0 });
  }
  private dropChunk(c: Chunk) {
    const ph = this.getPhys();
    if (c.body && ph) ph.remove(c.body);
    c.obj.removeFromParent(); c.pivot?.removeFromParent();
    // (los materiales son copias de esta pieza; la geometría puede ser la del enemigo, que quizá ya se ha retirado: quien
    //  la dibuja el último la libera. Si el enemigo sigue vivo, la gráfica la vuelve a subir sola)
    c.obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !isShared(m.geometry)) m.geometry.dispose(); });
    for (const m of c.mats) if (!isShared(m)) m.dispose();
  }

  /** Muñón: echa píxeles a golpes, cada vez más flojos (o chispas en los robots), desde `anchor` durante `sec`. Con `chorro`, hacia el +Z del ancla. */
  stump(anchor: THREE.Object3D, color: THREE.ColorRepresentation, sec = 3, mech = false, chorro = false) {
    if (settings.goreReduced) { anchor.removeFromParent(); return; } // reducida: sin goteo, se quita el ancla
    if (this.stumps.length > 16) this.stumps.shift()!.anchor.removeFromParent();
    this.stumps.push({ anchor, t: sec, color: new THREE.Color(color), acc: 0, mech, chorro, fase: Math.random() * 6 });
  }

  /**
   * Cara del corte: un disco de cubitos (borde del traje, carne y hueso; o chapa, cables y eje) pegado a `padre` en `at`,
   * mirando a `dir`, con un aro encendido que se apaga en segundo y medio. Devuelve la malla (quien la pone la quita).
   */
  munon(padre: THREE.Object3D, at: THREE.Vector3, dir: THREE.Vector3, radio: number, color: number, mech: boolean, mat?: THREE.Material): THREE.Mesh | null {
    if (!this.scene || settings.goreReduced) return null;
    const m = new THREE.Mesh(munonGeo(mech, color, Math.floor(Math.random() * 3)), mat ?? MUNON); m.name = "munon";
    m.position.copy(at); m.quaternion.setFromUnitVectors(Z1, _d.copy(dir).normalize()); m.scale.setScalar(radio); this.scene.add(m); padre.updateWorldMatrix(true, false); padre.attach(m);
    const a = new THREE.Mesh(aroGeo(), new THREE.MeshBasicMaterial({ color: mech ? 0xff8a28 : 0x48c4ea, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.add(a);
    if (this.aros.length > 20) this.quitaAro(this.aros.shift()!); this.aros.push({ m: a, t: 1.5 }); return m;
  }
  private quitaAro(a: Aro) { a.m.removeFromParent(); (a.m.material as THREE.Material).dispose(); }
  /** La cara de un tajo sale al rojo blanco y se enfría hasta quedarse oscura. */
  enfria(m: THREE.MeshBasicMaterial, mech: boolean) { this.brasas.push({ m, t: 0, cal: m.color.clone(), frio: new THREE.Color(mech ? 0x1c1a19 : 0x3a0d10) }); if (this.brasas.length > 80) this.brasas.shift(); }

  /** Salpicadura de píxeles sobre una superficie: cuadraditos en rejilla, alargada hacia `dir` y con gotas sueltas. */
  salpica(p: THREE.Vector3, n: THREE.Vector3, dir: THREE.Vector3, talla: number, color: THREE.ColorRepresentation, cuantos = 16, crece = 0.12) {
    if (settings.goreReduced || !this.scene) return;
    const q = new THREE.Quaternion().setFromUnitVectors(Y1, n), u = dir.clone().addScaledVector(n, -dir.dot(n)); if (u.lengthSq() < 0.01) u.set(1, 0, 0).applyQuaternion(q); u.normalize(); const v = new THREE.Vector3().crossVectors(n, u);
    const giro = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, n, v.clone().negate())), base = new THREE.Color(color), PX = 0.028; // (lado del píxel de la mancha)
    for (let i = 0; i < cuantos; i++) {
      const lejos = Math.random() ** 1.7, a = (Math.random() - 0.35) * 2 * lejos * talla * 1.5, b = rnd() * talla * (1.1 - lejos * 0.5), k = lejos > 0.6 ? 1 : 1 + Math.floor(Math.random() * 3 * (1 - lejos)), g = (x: number) => Math.round(x / PX) * PX;
      if (this.salpicas.length >= SALPICA) this.salpicas.shift();
      this.salpicas.push({ p: p.clone().addScaledVector(u, g(a)).addScaledVector(v, g(b)).addScaledVector(n, 0.005 + Math.random() * 0.004), q: giro, sx: PX * k * (Math.random() < 0.4 ? 2 : 1), sz: PX * k, color: base.clone().multiplyScalar(0.6 + Math.random() * 0.5), t: 0, crece: crece * (0.4 + lejos) });
    }
  }
  /** Lanza un rayo desde `p` hacia `dir` y, si hay pared cerca, la salpica. */
  aPared(p: THREE.Vector3, dir: THREE.Vector3, max: number, talla: number, color: THREE.ColorRepresentation) {
    const ph = this.getPhys(); if (!ph || settings.goreReduced) return false; const d = _e.copy(dir).normalize(), h = ph.raycast({ x: p.x, y: p.y, z: p.z }, { x: d.x, y: d.y, z: d.z }, max); if (!h || !h.body.isFixed()) return false;
    // (la caja es recta: la normal es el eje por el que se sale antes; se mide con dos rayos vecinos)
    const c = new THREE.Vector3(h.point.x, h.point.y, h.point.z), lado = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? Y1 : Z1).normalize(), alto = new THREE.Vector3().crossVectors(lado, d), pt = [lado, alto].map((o) => { const q = p.clone().addScaledVector(o, 0.04), r = ph.raycast({ x: q.x, y: q.y, z: q.z }, { x: d.x, y: d.y, z: d.z }, max + 1); return r ? new THREE.Vector3(r.point.x, r.point.y, r.point.z).sub(c) : null; });
    if (!pt[0] || !pt[1]) return false; const n = pt[0].cross(pt[1]); if (n.lengthSq() < 1e-10) return false; n.normalize(); if (n.dot(d) > 0) n.negate(); this.salpica(c, n, dir, talla, color, 26, 0.02); return true;
  }

  /** Plano de recorte que sigue a `obj` (su versión local se guarda ahora): para las mitades cortadas en movimiento. */
  follow(obj: THREE.Object3D, world: THREE.Plane, sec = 8) {
    obj.updateMatrixWorld(true);
    const local = world.clone().applyMatrix4(obj.matrixWorld.clone().invert());
    this.follows.push({ obj, local, world, t: sec });
  }

  /** Estallido de píxeles en `p`, abierto hacia `dir` si se da: traje, carne y algo de hueso; en los robots, chapa, cables, chispas y humo.
   *  En «violencia reducida» no suelta restos (las piezas se desvanecen por otro camino). */
  burst(p: THREE.Vector3, color: THREE.ColorRepresentation, n: number, floor: number, mech = false, power = 1, dir: THREE.Vector3 | null = null) {
    if (settings.goreReduced) return;
    const col = new THREE.Color(color).getHex(), d = dir ? dir.clone().normalize() : null, sale = (k: number, sube: number, abre: number) => { const v = new THREE.Vector3(rnd() * abre, Math.random() * sube, rnd() * abre); if (d) v.addScaledVector(d, k * (0.35 + Math.random())); return v.multiplyScalar(power); };
    // Fogonazo de datos (o de chispas): rápido, estirado y corto
    for (let i = 0; i < Math.round(n * 0.3); i++) this.bit(p, sale(5, 4, 5), mech ? (Math.random() < 0.5 ? 0xffb050 : 0xfff0c0) : 0x9feeff, { glow: true, g: mech, floor, life: (mech ? 0.35 : 0.18) + Math.random() * 0.25, size: mech ? 0.8 : 1.3, estira: true });
    for (let i = 0; i < n; i++) {
      const t = Math.random(), q = new THREE.Vector3(rnd() * 0.14, rnd() * 0.14, rnd() * 0.14).add(p);
      if (mech) {
        const placa = t < 0.3, cable = !placa && t < 0.45;
        this.bit(q, sale(3, 4.5, 4), placa ? (Math.random() < 0.5 ? col : 0x6d747c) : cable ? elige([0xb0561e, 0x23607c, 0xa08a2a]) : elige(PALETA_ROBOT), { floor, life: 2 + Math.random() * 2, size: placa ? 1.6 + Math.random() * 1.6 : 1, spin: placa ? 10 : 5, shape: placa ? [2.6, 0.35, 1.8] : cable ? [0.45, 0.45, 5] : undefined });
      } else if (t < 0.28) this.bit(q, sale(3.2, 4.5, 3.6), col, { floor, life: 1.8 + Math.random() * 1.6, size: 1.3 + Math.random() * 1.6, spin: 8, shape: [1.5, 0.5, 1.2] }); // jirones del traje
      else if (t < 0.34) this.bit(q, sale(2.8, 4, 3), PALETA.hueso, { floor, life: 2 + Math.random() * 1.4, size: 1 + Math.random() * 0.7, spin: 9, shape: [0.7, 0.7, 1.8] });
      else { const gordo = t > 0.86; this.bit(q, sale(4.2, 4, 3), elige(PALETA.carne), { floor, life: 1 + Math.random() * 1.4, size: gordo ? 2 + Math.random() : 0.7 + Math.random() * 0.7, spin: gordo ? 7 : 0, stain: Math.random() < 0.6, estira: !gordo }); }
    }
    if (mech) this.smoke(p, 5, floor); else this.niebla(p, d, 7, floor);
  }
  /** Nube corta de píxeles menudos que se frena enseguida (el golpe del impacto). */
  private niebla(p: THREE.Vector3, d: THREE.Vector3 | null, n: number, floor: number) {
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3(rnd() * 1.6, rnd() * 1.2, rnd() * 1.6); if (d) v.addScaledVector(d, 1 + Math.random() * 2); this.bit(p, v, elige(PALETA.carne), { g: false, floor, life: 0.25 + Math.random() * 0.3, size: 1.6 + Math.random() * 1.8, spin: 3 }); }
  }

  /** Salpicadura en abanico (corte o estallido): trozos bajos que vuelan y manchan al caer. `n` ya presupuestado. */
  spray(p: THREE.Vector3, dir: THREE.Vector3, n: number, color: THREE.ColorRepresentation, floor: number, power = 1) {
    if (n <= 0 || settings.goreReduced) return;
    const c = new THREE.Color(color), d = dir.clone().normalize();
    for (let i = 0; i < n; i++) {
      const v = d.clone().multiplyScalar((1 + Math.random() * 2) * power).add(new THREE.Vector3((Math.random() - 0.5) * 1.7, Math.random() * 2.4, (Math.random() - 0.5) * 1.7));
      this.bit(p, v, Math.random() < 0.3 ? c.getHex() : elige(PALETA.carne), { g: true, floor, life: 0.8 + Math.random() * 0.6, size: 0.8 + Math.random() * 0.8, estira: true, stain: Math.random() < 0.6 });
    }
  }
  /** Humo breve y tenue que sube y se apaga (sin glow: no destella). `n` partículas oscuras. */
  smoke(p: THREE.Vector3, n: number, floor: number) {
    if (n <= 0) return;
    for (let i = 0; i < n; i++) {
      const g0 = 0.035 + Math.random() * 0.05;
      this.bit(p, new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.6 + Math.random() * 0.9, (Math.random() - 0.5) * 0.6), new THREE.Color().setRGB(g0, g0, g0).getHex(), { g: false, floor, life: 0.5 + Math.random() * 0.6, size: 1.6 + Math.random() * 1.8, spin: 2 });
    }
  }
  /**
   * Estallido de CABEZA (disparo muy fuerte): fragmentos sólidos hacia fuera + unos pocos brillos + salpicadura
   * hacia arriba + humo breve. `budget` es el tope duro de partículas (viene de `deathBitCount`). Sin luces nuevas.
   */
  headBurst(p: THREE.Vector3, color: THREE.ColorRepresentation, floor: number, mech: boolean, budget: number, dir: THREE.Vector3 | null = null) {
    if (budget <= 0) return;
    if (settings.goreReduced) { this.smoke(p, 4, floor); return; } // reducida: solo humo, sin restos
    const solid = Math.round(budget * 0.5), sp = Math.round(budget * 0.32), sm = Math.max(2, budget - solid - sp);
    const col = new THREE.Color(color);
    for (let i = 0; i < solid; i++) {
      const big = Math.random() < 0.4;
      const c = mech ? [0x5a5f66, 0x8a8f96, 0x2c3036, col.getHex()][i % 4] : (Math.random() < 0.34 ? col.getHex() : Math.random() < 0.75 ? elige(PALETA.carne) : PALETA.hueso);
      const v = new THREE.Vector3(rnd() * 4.5, 1 + Math.random() * 4.5, rnd() * 4.5); if (dir) v.addScaledVector(dir, 1 + Math.random() * 5);
      this.bit(p, v, c, { g: true, floor, life: 1.4 + Math.random() * 1.6, size: big ? 2.6 : 1.2, spin: big ? 9 : 5, stain: !mech && Math.random() < 0.6, shape: mech && big ? [3, 0.5, 2] : big ? [1.5, 0.6, 1.2] : undefined });
    }
    // (pocos brillos para dar golpe sin cegar: chispas en robot, destello tenue en biológico)
    const glow = Math.round(budget * 0.12);
    for (let i = 0; i < glow; i++) this.bit(p, new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.5) * 5), mech ? (Math.random() < 0.5 ? 0xffb050 : 0xfff0c0) : 0xbff8ff, { glow: true, g: mech, floor, life: 0.2 + Math.random() * 0.22, size: 1.2, estira: true });
    if (dir && !mech) this.aPared(p, _d.copy(dir).setY(-0.12), 5, 0.55, PALETA.mancha);
    this.spray(p, dir ? dir.clone().multiplyScalar(1.4).setY(0.55) : new THREE.Vector3(rnd() * 0.5, 1, rnd() * 0.5), sp, col.getHex(), floor, 1.5);
    this.smoke(p, sm, floor);
  }

  update(dt: number) {
    if (!this.scene) return;
    // Chispas aditivas sin brillo cegador (con «Reducir destellos», al mínimo)
    if (this.glow) (this.glow.material as THREE.MeshBasicMaterial).opacity = settings.reduceFlash ? 0.35 : 0.5;
    // Cubitos
    const run = (list: Bit[], mesh: THREE.InstancedMesh, glow: boolean) => {
      let n = 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i]; b.life -= dt;
        if (b.life <= 0) { list.splice(i, 1); continue; }
        b.p.addScaledVector(b.v, dt);
        if (b.g) {
          b.v.y -= 9.8 * dt;
          if (b.p.y < b.floor + 0.012) {
            b.p.y = b.floor + 0.012; b.v.y *= -0.3; b.v.x *= 0.6; b.v.z *= 0.6; b.spin *= 0.6;
            if (!b.landed) { b.landed = true; if (b.stain && !settings.goreReduced) this.stain(b.p.x, b.floor, b.p.z, b.color); }
          }
        } else b.v.multiplyScalar(Math.max(0, 1 - 2 * dt));
        if (b.spin) { b.rot.x += b.spin * dt; b.rot.y += b.spin * 0.7 * dt; }
        // (se encoge al final en vez de transparentarse: sin ordenar transparencias y en el estilo de píxel)
        const k = Math.min(1, b.life / Math.min(0.5, b.max * 0.4));
        _v.copy(b.s).multiplyScalar(k); const l = b.estira && !b.landed ? b.v.length() : 0;
        if (l > 1) { _q.setFromUnitVectors(Z1, _e.copy(b.v).multiplyScalar(1 / l)); _v.z *= Math.min(6, 1 + l * 0.75); _v.x *= 0.7; _v.y *= 0.7; } else _q.setFromEuler(b.rot);
        _m.compose(b.p, _q, _v);
        mesh.setMatrixAt(n, _m);
        _c.copy(b.color); if (glow) _c.multiplyScalar(k);
        mesh.setColorAt(n, _c); n++;
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    // Muñones: emiten antes de mover
    for (let i = this.stumps.length - 1; i >= 0; i--) {
      const s = this.stumps[i]; s.t -= dt;
      if (s.t <= 0 || !s.anchor.parent) { s.anchor.removeFromParent(); this.stumps.splice(i, 1); continue; }
      let visible = true; for (let o: THREE.Object3D | null = s.anchor; o; o = o.parent) if (!o.visible) { visible = false; break; }
      if (!visible) continue;
      s.fase += dt * 11; const late = Math.max(0, Math.sin(s.fase)), fuerza = Math.min(1, s.t / 1.6) * (0.35 + 0.65 * late); // (a golpes, y cada vez más flojo)
      s.acc += dt * (s.mech ? 14 + 26 * (Math.sin(s.fase * 2.7) > 0.5 ? 1 : 0) : 8 + 52 * fuerza * (s.chorro ? 1 : 0.5));
      const at = s.anchor.getWorldPosition(_p), fl = at.y - 3; _d.set(0, 0, 1).transformDirection(s.anchor.matrixWorld);
      while (s.acc >= 1) {
        s.acc -= 1;
        const r = () => (Math.random() - 0.5), k = s.chorro ? 1 : 0;
        if (s.mech) this.bit(at, _v.set(r() * 2.5, Math.random() * 2, r() * 2.5).addScaledVector(_d, 2 * k), Math.random() < 0.5 ? 0xffb050 : 0xfff0c0, { glow: true, life: 0.2 + Math.random() * 0.25, size: 0.6, floor: this.floorAt(at, fl), estira: true });
        else if (Math.random() < 0.12 && s.t > 1) this.bit(at, _v.set(r() * 0.6, 0.2 + Math.random() * 0.8, r() * 0.6), 0x8feaff, { glow: true, g: false, life: 0.35, size: 0.9 });
        else this.bit(at, _v.set(r() * 0.5, r() * 0.4 + 0.25 * k, r() * 0.5).addScaledVector(_d, k * fuerza * (1.4 + Math.random() * 1.5)), elige(PALETA.carne), { life: 1.2, size: 0.55 + Math.random() * 0.6, floor: this.floorAt(at, fl), stain: Math.random() < 0.4, estira: true });
      }
    }
    run(this.solids, this.solid, false); run(this.glows, this.glow, true);
    // Manchas: duran ~20 s y se encogen al final
    {
      let n = 0;
      for (let i = this.stains.length - 1; i >= 0; i--) {
        const s = this.stains[i]; s.t += dt;
        if (s.t > 20) { this.stains.splice(i, 1); continue; }
        const k = s.t < 0.15 ? s.t / 0.15 : s.t > 17 ? (20 - s.t) / 3 : 1;
        _q.setFromAxisAngle(_v.set(0, 1, 0), s.r); _m.compose(_p.set(s.x, s.y, s.z), _q, _v.set(s.s * k, 1, s.s * k));
        this.stainMesh.setMatrixAt(n, _m); this.stainMesh.setColorAt(n, s.color); n++;
      }
      this.stainMesh.count = n; this.stainMesh.instanceMatrix.needsUpdate = true; if (this.stainMesh.instanceColor) this.stainMesh.instanceColor.needsUpdate = true;
    }
    // Salpicaduras: se abren en un instante, duran ~25 s y se encogen al final
    { let n = 0;
      for (let i = this.salpicas.length - 1; i >= 0; i--) { const s = this.salpicas[i]; s.t += dt; if (s.t > 25) { this.salpicas.splice(i, 1); continue; }
        const k = Math.min(1, s.t / Math.max(0.02, s.crece)) * (s.t > 22 ? (25 - s.t) / 3 : 1); _m.compose(s.p, s.q, _v.set(s.sx * k, 1, s.sz * k)); this.salpicaMesh.setMatrixAt(n, _m); this.salpicaMesh.setColorAt(n, s.color); n++; }
      this.salpicaMesh.count = n; if (n) { this.salpicaMesh.instanceMatrix.needsUpdate = true; this.salpicaMesh.instanceColor!.needsUpdate = true; } }
    for (let i = this.aros.length - 1; i >= 0; i--) { const a = this.aros[i]; a.t -= dt; if (a.t <= 0) { this.quitaAro(a); this.aros.splice(i, 1); continue; } const k = a.t / 1.5; (a.m.material as THREE.MeshBasicMaterial).opacity = k * k * (settings.reduceFlash ? 0.4 : 0.85); a.m.scale.set(1, 1, 0.4 + 0.6 * k); }
    for (let i = this.brasas.length - 1; i >= 0; i--) { const b = this.brasas[i]; b.t += dt; const k = Math.min(1, b.t / 1.8); b.m.color.lerpColors(b.cal, b.frio, 1 - (1 - k) ** 3); if (k >= 1) this.brasas.splice(i, 1); }
    // Piezas sueltas
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i]; c.t -= dt;
      if (c.body && c.pivot) {
        const t = c.body.translation(), q = c.body.rotation();
        c.pivot.position.set(t.x, t.y, t.z); c.pivot.quaternion.set(q.x, q.y, q.z, q.w);
      } else {
        c.v.y -= 9.8 * dt; c.obj.position.addScaledVector(c.v, dt);
        c.obj.rotation.x += c.w.x * dt; c.obj.rotation.y += c.w.y * dt; c.obj.rotation.z += c.w.z * dt;
        if (c.obj.position.y < c.floor + 0.06) { c.obj.position.y = c.floor + 0.06; c.v.y *= -0.25; c.v.x *= 0.5; c.v.z *= 0.5; c.w.multiplyScalar(0.5); }
      }
      if (c.look) this.pieza(c, dt);
      if (c.t < 0.8) for (const m of c.mats) { m.transparent = true; (m as THREE.MeshBasicMaterial).opacity = Math.max(0, c.t / 0.8); }
      if (c.t <= 0) { this.dropChunk(c); this.chunks.splice(i, 1); }
    }
    // Planos de corte que siguen a su pieza
    for (let i = this.follows.length - 1; i >= 0; i--) {
      const f = this.follows[i]; f.t -= dt;
      if (f.t <= 0) { this.follows.splice(i, 1); continue; }
      f.world.copy(f.local).applyMatrix4(f.obj.matrixWorld);
    }
  }

  /** Lo que va soltando una pieza: gotas al volar, mancha y trozos en cada golpe, y píxeles que suben al deshacerse. */
  private pieza(c: Chunk, dt: number) {
    const L = c.look!, at = _p.copy((c.pivot ?? c.obj).position), lv = c.body?.linvel(), vy = lv ? lv.y : c.v.y, vel = lv ? Math.hypot(lv.x, lv.y, lv.z) : c.v.length(), fl = this.floorAt(at, c.floor);
    if (c.golpes < 4 && c.vel > 2 && (vy - c.vy > 1.6 || c.vel - vel > 1.8)) { // (ha chocado)
      c.golpes++; const k = Math.min(1, c.vel / 7);
      if (at.y - fl < 0.5 && !L.mech) this.salpica(_d.set(at.x, fl, at.z).clone(), Y1, lv ? _e.set(lv.x, 0, lv.z).clone() : Z1, 0.14 + 0.2 * k, PALETA.mancha, 6 + Math.round(9 * k), 0.05);
      for (let i = 0; i < 3 + 6 * k; i++) this.bit(at, _v.set(rnd() * 2.4, Math.random() * 2 * k + 0.3, rnd() * 2.4), L.mech ? (i % 2 ? 0xffb050 : 0x6d747c) : elige(PALETA.carne), { glow: L.mech && i % 2 === 1, floor: fl, life: 0.6 + Math.random() * 0.5, size: 0.8, estira: true });
    }
    c.vy = vy; c.vel = vel;
    if (c.t < 0.8) { // (se deshace)
      c.acc += dt * 60; while (c.acc >= 1) { c.acc--; const m = c.obj as THREE.Mesh, mallas: THREE.Mesh[] = []; if (m.isMesh) mallas.push(m); else m.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) mallas.push(o as THREE.Mesh); }); const e = elige(mallas), a = e?.geometry.attributes.position; if (!a) break;
        _v.fromBufferAttribute(a as THREE.BufferAttribute, Math.floor(Math.random() * a.count)).applyMatrix4(e.matrixWorld); const luz = Math.random() < 0.4; this.bit(_v, _e.set(rnd() * 0.3, 0.3 + Math.random() * 0.7, rnd() * 0.3), luz ? (L.mech ? 0xffa040 : 0x8feaff) : L.color, { glow: luz, g: false, floor: fl, life: 0.35 + Math.random() * 0.4, size: 0.9 }); }
    } else if (vel > 2.2) { c.acc += dt * Math.min(40, vel * 5); while (c.acc >= 1) { c.acc--; this.bit(at, _v.set(rnd() * 0.7, rnd() * 0.5, rnd() * 0.7), L.mech ? 0xffb050 : elige(PALETA.carne), { glow: L.mech, floor: fl, life: L.mech ? 0.25 : 0.9, size: 0.6 + Math.random() * 0.5, stain: !L.mech && Math.random() < 0.35, estira: true }); } }
  }

  /**
   * Shaders del corte (dos planos de recorte y la cara interior en luz): cada material nuevo de enemigo se apunta con
   * `warm`, y `warmGroup` da unas mallas diminutas con esas variantes para dibujarlas UNA vez (la pantalla de carga lo
   * hace; si no, `prewarm` las mete en la escena un fotograma). `compileAsync` no sirve: ignora los planos de recorte.
   */
  private warmQ: THREE.Material[] = []; private warmSeen = new Set<string>(); private capsWarm = false; private warmLive: THREE.Object3D | null = null;
  warm(m: THREE.Material) {
    // (lo que cambia el programa: tipo, mapas presentes y banderas de dibujo)
    const r = m as unknown as Record<string, unknown>;
    const maps = Object.keys(r).filter((k) => /Map$/.test(k) && r[k]).sort().join(",");
    const key = `${m.type}|${m.customProgramCacheKey()}|${m.vertexColors}|${maps}|${m.transparent}|${m.side}|${r.flatShading}|${m.alphaTest > 0}|${r.fog}|${r.wireframe}`;
    if (this.warmSeen.has(key)) return; this.warmSeen.add(key); this.warmQ.push(m);
  }
  warmGroup(): THREE.Object3D | null {
    if (!this.warmQ.length && this.capsWarm) return null;
    const g = new THREE.Group(), p = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);
    const add = (m: THREE.Material) => { const x = new THREE.Mesh(GEO, m); x.frustumCulled = false; x.scale.setScalar(1e-4); g.add(x); };
    for (const m of this.warmQ) { const c = m.clone(); c.clippingPlanes = [p, p]; add(c); }
    if (!this.capsWarm) {
      for (const planes of [[p], [p, p]]) add(new THREE.MeshBasicMaterial({ side: THREE.BackSide, clippingPlanes: planes }));
      { const a = new THREE.Mesh(munonGeo(false, 0x808080, 0), MUNON); a.scale.setScalar(1e-4); a.frustumCulled = false; const c = new THREE.Mesh(aroGeo(), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); c.scale.setScalar(1e-4); c.frustumCulled = false; g.add(a, c); }
      // (y el propio pool: instanciado con color por instancia, que no se dibuja hasta el primer impacto)
      if (this.scene) for (const src of [this.solid, this.glow, this.stainMesh, this.salpicaMesh]) {
        const im = new THREE.InstancedMesh(src.geometry, src.material, 1); im.setMatrixAt(0, new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4)); im.setColorAt(0, new THREE.Color()); im.frustumCulled = false; g.add(im);
      }
    }
    this.warmQ = []; this.capsWarm = true;
    return g;
  }
  prewarm(scene: THREE.Scene) {
    if (this.warmLive) { this.warmLive.removeFromParent(); this.warmLive = null; }
    const g = this.warmGroup(); if (g) { scene.add(g); this.warmLive = g; }
  }

  /** Para pruebas: cuántas cosas hay vivas. */
  get counts() { return { bits: this.solids.length + this.glows.length, stains: this.stains.length, chunks: this.chunks.length, physChunks: this.chunks.filter((c) => c.body).length, stumps: this.stumps.length, follows: this.follows.length, salpicas: this.salpicas.length }; }
}

/** Instancia única (el juego tiene una escena). */
export const gore = new Gore();

/** Lado de cada malla respecto a un plano: 1 entera delante (lado de la normal), -1 detrás, 0 la corta. */
export function sideOf(mesh: THREE.Mesh, plane: THREE.Plane): -1 | 0 | 1 {
  const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox!; let pos = 0, neg = 0;
  for (let i = 0; i < 8; i++) {
    _v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(mesh.matrixWorld);
    const d = plane.distanceToPoint(_v); if (d > 0.005) pos++; else if (d < -0.005) neg++;
  }
  return neg === 0 ? 1 : pos === 0 ? -1 : 0;
}
