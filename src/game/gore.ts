// Desmembramiento (05/12): partículas pixeladas en un solo InstancedMesh (antes, una malla y un material por cubito:
// 60–80 por desmembramiento), manchas de píxeles en el suelo, piezas arrancadas con física (Rapier, si está cargada),
// muñones que gotean y el corte limpio por un plano (cuerpo a cuerpo, discos, láser…). Todo con topes fijos: si se
// llena, se recicla lo más viejo. Sin luces reales.
import * as THREE from "three";
import { Physics as PhysicsClass, type Body, type Physics } from "./physics";
import { groundY } from "./ground";
import { settings } from "./settings";

const touch = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
/** Topes (móvil / PC): cubitos a la vez, manchas en el suelo y piezas sueltas. */
export const GORE_CAPS = { bits: touch ? 360 : 900, stains: touch ? 120 : 320, chunks: touch ? 8 : 24 };

interface Bit {
  p: THREE.Vector3; v: THREE.Vector3; life: number; max: number;
  s: THREE.Vector3; color: THREE.Color; g: boolean; floor: number; stain: boolean; spin: number; rot: THREE.Euler; landed: boolean;
}
interface Stain { x: number; y: number; z: number; s: number; r: number; color: THREE.Color; t: number }
interface Chunk { obj: THREE.Object3D; pivot: THREE.Object3D | null; body: Body | null; v: THREE.Vector3; w: THREE.Vector3; floor: number; t: number; mats: THREE.Material[] }
interface Stump { anchor: THREE.Object3D; t: number; color: THREE.Color; acc: number; mech: boolean }
interface Follow { obj: THREE.Object3D; local: THREE.Plane; world: THREE.Plane; t: number }

export interface BitOpts {
  life?: number; size?: number; /** escala por eje (placas de chatarra) */ shape?: [number, number, number];
  g?: boolean; glow?: boolean; floor?: number; /** deja mancha al caer */ stain?: boolean; spin?: number;
}

const GEO = new THREE.BoxGeometry(0.025, 0.025, 0.025);
const STAIN_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _c = new THREE.Color();

export class Gore {
  private scene: THREE.Scene | null = null;
  /** Física (si está cargada; la pone `main`) y altura del suelo bajo un punto. */
  getPhys: () => Physics | null = () => null;
  groundAt: (x: number, z: number, maxY: number) => number = groundY;
  private solid!: THREE.InstancedMesh; private glow!: THREE.InstancedMesh; private stainMesh!: THREE.InstancedMesh;
  private solids: Bit[] = []; private glows: Bit[] = []; private stains: Stain[] = [];
  private chunks: Chunk[] = []; private stumps: Stump[] = []; private follows: Follow[] = [];

  attach(scene: THREE.Scene) {
    if (this.scene === scene) return;
    this.scene = scene;
    const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
      const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.renderOrder = 2; scene.add(m); return m;
    };
    this.solid = mk(GEO, new THREE.MeshBasicMaterial({ color: 0xffffff }), GORE_CAPS.bits);
    this.glow = mk(GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), Math.round(GORE_CAPS.bits / 2));
    this.stainMesh = mk(STAIN_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), GORE_CAPS.stains);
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
    list.push({ p: p.clone(), v: v.clone(), life, max: life, s: new THREE.Vector3(sh[0] * s, sh[1] * s, sh[2] * s), color: new THREE.Color(color), g: o.g ?? true, floor: o.floor ?? 0, stain: !!o.stain, spin: o.spin ?? 0, rot: new THREE.Euler(Math.random() * 3, Math.random() * 3, 0), landed: false });
  }

  private stain(x: number, y: number, z: number, color: THREE.Color) {
    if (this.stains.length >= GORE_CAPS.stains) this.stains.shift();
    this.stains.push({ x: x + (Math.random() - 0.5) * 0.06, y: y + 0.004 + Math.random() * 0.002, z: z + (Math.random() - 0.5) * 0.06, s: 0.03 + Math.random() * 0.05, r: Math.floor(Math.random() * 4) * 0.2, color: color.clone().multiplyScalar(0.55), t: 0 });
  }

  /**
   * Pieza arrancada: sale con `v` (m/s) y giro `w` (rad/s). Con física, un cuerpo rígido que rebota y rueda por el
   * suelo; sin ella, balística simple. `box` (mundo) sustituye a la caja de sus mallas (mitades cortadas).
   */
  chunk(obj: THREE.Object3D, v: THREE.Vector3, w: THREE.Vector3, floor: number, life = 6, box?: THREE.Box3) {
    if (!this.scene) return;
    if (this.chunks.length >= GORE_CAPS.chunks) this.dropChunk(this.chunks.shift()!);
    this.scene.attach(obj);
    const mats: THREE.Material[] = [];
    obj.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) for (const x of ([] as THREE.Material[]).concat(m.material)) mats.push(x); });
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
    this.chunks.push({ obj, pivot, body, v: v.clone(), w: w.clone(), floor, t: life, mats });
  }
  private dropChunk(c: Chunk) {
    const ph = this.getPhys();
    if (c.body && ph) ph.remove(c.body);
    c.obj.removeFromParent(); c.pivot?.removeFromParent();
  }

  /** Muñón: gotea píxeles (cian y del color de la pieza, o chispas en los robots) desde `anchor` durante `sec`. */
  stump(anchor: THREE.Object3D, color: THREE.ColorRepresentation, sec = 3, mech = false) {
    if (this.stumps.length > 16) this.stumps.shift()!.anchor.removeFromParent();
    this.stumps.push({ anchor, t: sec, color: new THREE.Color(color), acc: 0, mech });
  }

  /** Plano de recorte que sigue a `obj` (su versión local se guarda ahora): para las mitades cortadas en movimiento. */
  follow(obj: THREE.Object3D, world: THREE.Plane, sec = 8) {
    obj.updateMatrixWorld(true);
    const local = world.clone().applyMatrix4(obj.matrixWorld.clone().invert());
    this.follows.push({ obj, local, world, t: sec });
  }

  /** Estallido de píxeles en `p` (color de la pieza, cian de datos y oscuros), o chatarra y chispas en los robots. */
  burst(p: THREE.Vector3, color: THREE.ColorRepresentation, n: number, floor: number, mech = false, power = 1) {
    const col = new THREE.Color(color);
    for (let i = 0; i < Math.round(n * 0.3); i++) {
      this.bit(p, new THREE.Vector3((Math.random() - 0.5) * 7, (Math.random() - 0.2) * 6, (Math.random() - 0.5) * 7).multiplyScalar(power),
        mech ? (Math.random() < 0.5 ? 0xffb050 : 0xfff0c0) : 0xbff8ff, { glow: true, g: mech, floor, life: 0.3 + Math.random() * 0.3, size: 2.2 });
    }
    for (let i = 0; i < n; i++) {
      const big = Math.random() < 0.35;
      const c = mech ? [0x5a5f66, 0x8a8f96, 0x2c3036, col.getHex()][i % 4] : Math.random() < 0.75 ? col.getHex() : i % 2 ? 0x2c3036 : 0x9fe8ee;
      const q = new THREE.Vector3((Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.15).add(p);
      this.bit(q, new THREE.Vector3((Math.random() - 0.5) * 4.5, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 4.5).multiplyScalar(power), c, {
        floor, life: 1.8 + Math.random() * 1.4, size: big ? 2.6 : 1.4, spin: big ? 8 : 0, stain: !mech && Math.random() < 0.5,
        shape: mech && big ? [3, 0.5, 2] : undefined,
      });
    }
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
            if (!b.landed) { b.landed = true; if (b.stain) this.stain(b.p.x, b.floor, b.p.z, b.color); }
          }
        } else b.v.multiplyScalar(Math.max(0, 1 - 2 * dt));
        if (b.spin) { b.rot.x += b.spin * dt; b.rot.y += b.spin * 0.7 * dt; }
        // (se encoge al final en vez de transparentarse: sin ordenar transparencias y en el estilo de píxel)
        const k = Math.min(1, b.life / Math.min(0.5, b.max * 0.4));
        _q.setFromEuler(b.rot); _v.copy(b.s).multiplyScalar(k);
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
      s.acc += dt * (s.t > 1 ? 22 : 10);
      const at = s.anchor.getWorldPosition(_v.clone()), fl = at.y - 3;
      while (s.acc >= 1) {
        s.acc -= 1;
        const r = () => (Math.random() - 0.5);
        if (s.mech) this.bit(at, new THREE.Vector3(r() * 2.5, Math.random() * 2.5, r() * 2.5), Math.random() < 0.5 ? 0xffb050 : 0xfff0c0, { glow: true, life: 0.25, size: 1.2, floor: fl });
        else if (Math.random() < 0.6) this.bit(at, new THREE.Vector3(r() * 0.6, 0.2 + Math.random() * 0.8, r() * 0.6), 0x9fe8ee, { glow: true, g: false, life: 0.35, size: 1.3 });
        else this.bit(at, new THREE.Vector3(r() * 0.4, -0.2, r() * 0.4), s.color, { life: 1.2, size: 1, floor: this.floorAt(at, fl), stain: Math.random() < 0.3 });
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
        _q.setFromAxisAngle(_v.set(0, 1, 0), s.r); _m.compose(new THREE.Vector3(s.x, s.y, s.z), _q, new THREE.Vector3(s.s * k, 1, s.s * k));
        this.stainMesh.setMatrixAt(n, _m); this.stainMesh.setColorAt(n, s.color); n++;
      }
      this.stainMesh.count = n; this.stainMesh.instanceMatrix.needsUpdate = true; if (this.stainMesh.instanceColor) this.stainMesh.instanceColor.needsUpdate = true;
    }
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
      // (y el propio pool: instanciado con color por instancia, que no se dibuja hasta el primer impacto)
      if (this.scene) for (const src of [this.solid, this.glow, this.stainMesh]) {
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
  get counts() { return { bits: this.solids.length + this.glows.length, stains: this.stains.length, chunks: this.chunks.length, physChunks: this.chunks.filter((c) => c.body).length, stumps: this.stumps.length, follows: this.follows.length }; }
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
