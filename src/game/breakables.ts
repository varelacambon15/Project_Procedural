// Coberturas, barreras y columnas que se rompen a trozos (petición del usuario, 24/12: «algunas columnas y coberturas y
// barreras… de manera parcial, a lo Battlefield, para hacer agujeros en las coberturas o para explotarlas»).
// Cada pieza se divide en fragmentos irregulares (celdas de Voronoi) con su propio aguante: las balas abren boquetes por
// los que se ve y se dispara (en los dos sentidos), las explosiones arrancan medio muro y lo que se queda sin apoyo se cae.
// Enteras no cuestan nada: siguen fundidas con la sala (merge.ts apunta qué vértices son de cada una) y solo se dividen con
// el primer trozo que salta. Las cajas de choque se rehacen con lo que queda, y de ahí leen el jugador, las balas, la física y
// la escuadra. Sin luces; los cascotes van en una sola llamada de dibujo.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type RaidBox } from "./raidgen";
import { surfaceMat } from "./surfmaps";

export type BreakKind = "crate" | "barrier" | "pillar";
/** Aguante de cada fragmento (de medio metro) en «puntos de castigo», no en daño: el daño sube con el nivel y un muro no. */
export const BREAK_HP: Record<BreakKind, number> = { crate: 38, barrier: 40, pillar: 70 };
/** Castigo por impacto según el arma del jugador (por perdigón en la escopeta) y lo de enemigos, golpes y explosiones. */
export const PUNCH: Record<string, number> = { pistol: 11, revolver: 26, smg: 8, rifle: 13, bullpup: 13, lmg: 15, sniper: 70, shotgun: 8, launcher: 60, foe: 7, melee: 22, blast: 260 };
/** Parte de lo rompible de cada tipo: el resto aguanta siempre, para que la sala no se quede sin sitio donde cubrirse. */
const SHARE: Record<BreakKind, number> = { crate: 0.7, barrier: 0.8, pillar: 0.5 };
const CHUNKS = 260, CELL = 0.46, PILLAR_TOP = 3.3;

/** Azar fijo por posición: la misma sala rompe siempre las mismas piezas. */
const dice = (c: RaidBox) => { const s = Math.sin(c.x * 41.7 + c.z * 97.3) * 43758.5453; return s - Math.floor(s); };
/** ¿Se puede romper esta pieza? Apoyada en el suelo, de tamaño razonable y sin nada encima ni pegada a una pasarela. */
export function breakKind(c: RaidBox, covers: RaidBox[], /** SHAFT//: ahí se rompe todo lo que pueda romperse, y también piezas más grandes. */ todo = false): BreakKind | null {
  const k = c.kind ?? "crate"; if (k !== "crate" && k !== "barrier" && k !== "pillar") return null;
  if ((c.y ?? 0) > 0.05 || c.h < 0.7 || Math.max(c.w, c.d) > (todo ? 9 : 6) || (k === "pillar" ? c.w > 2.6 || c.d > 2.6 : c.h > (todo ? 3.4 : 2.4))) return null;
  for (const o of covers) if (o !== c && ((o.y ?? 0) > 0.05 || o.kind === "platform" || o.kind === "step" || o.kind === "block") && Math.abs(o.x - c.x) < (o.w + c.w) / 2 + 0.05 && Math.abs(o.z - c.z) < (o.d + c.d) / 2 + 0.05) return null;
  return todo || dice(c) < SHARE[k] ? k : null;
}

/** Plano de corte: se conserva lo que cumple n·p ≤ d. */
export interface Cut { n: THREE.Vector3; d: number }
/** Recorta un polígono convexo (vértices con todos sus atributos interpolados) por un plano. */
export function clipPoly(poly: number[][], { n, d }: Cut): number[][] {
  let cut = false; for (const a of poly) if (a[0] * n.x + a[1] * n.y + a[2] * n.z > d) { cut = true; break; } if (!cut) return poly; // (entero dentro: lo normal)
  const out: number[][] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = a[0] * n.x + a[1] * n.y + a[2] * n.z - d, db = b[0] * n.x + b[1] * n.y + b[2] * n.z - d;
    if (da <= 0) out.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const s = da / (da - db); out.push(a.map((x, q) => x + (b[q] - x) * s)); }
  }
  return out.length > 2 ? out : [];
}
/** Ruido suave (0–1) con grano de `s` metros: relieve de roca y no de pinchos. */
function rock(x: number, y: number, s: number) { const X = x / s, Y = y / s, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, h = (a: number, b: number) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); }; return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; }
/** Envolvente convexa de puntos 2D (en orden). */
function hull2(p: [number, number][]) {
  p = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const X = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (q: [number, number][]) => { const h: [number, number][] = []; for (const v of q) { while (h.length > 1 && X(h[h.length - 2], h[h.length - 1], v) <= 1e-7) h.pop(); h.push(v); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
/**
 * Cara de rotura: donde el plano corta la pieza, una superficie irregular hundida hacia dentro (cada pieza de la cobertura es
 * convexa: caja, cilindro, losa). Devuelve la geometría en mundo y el radio medio del corte, o null si no la corta.
 */
export function fractureCap(geo: THREE.BufferGeometry, m: THREE.Matrix4, k: Cut, others: Cut[], rough = 0.05): { geo: THREE.BufferGeometry; r: number } | null {
  const P = geo.attributes.position, ix = geo.index, a = new THREE.Vector3(), b = new THREE.Vector3(), n = k.n, count = ix ? ix.count : P.count;
  const ux = new THREE.Vector3(0, 0, 1).cross(n); if (ux.lengthSq() < 0.01) ux.set(1, 0, 0).cross(n); ux.normalize(); const uy = n.clone().cross(ux), pts: [number, number][] = [];
  const at = (i: number, o: THREE.Vector3) => o.fromBufferAttribute(P, ix ? ix.getX(i) : i).applyMatrix4(m);
  for (let t = 0; t + 2 < count; t += 3) for (let e = 0; e < 3; e++) { at(t + e, a); at(t + ((e + 1) % 3), b); const da = a.dot(n) - k.d, db = b.dot(n) - k.d; if (da * db >= 0) continue; a.lerp(b, da / (da - db)); pts.push([a.dot(ux), a.dot(uy)]); }
  if (pts.length < 3) return null;
  let H = hull2(pts); const D = (x: number, y: number, o: Cut) => (o.n.x * (ux.x * x + uy.x * y + n.x * k.d) + o.n.y * (ux.y * x + uy.y * y + n.y * k.d) + o.n.z * (ux.z * x + uy.z * y + n.z * k.d)) - o.d;
  for (const o of others) { const out: [number, number][] = []; for (let i = 0; i < H.length; i++) { const p = H[i], q = H[(i + 1) % H.length], dp = D(p[0], p[1], o), dq = D(q[0], q[1], o); if (dp <= 0) out.push(p); if (dp * dq < 0) { const s = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]); } } H = out; }
  let area = 0; for (let i = 0; i < H.length; i++) { const p = H[i], q = H[(i + 1) % H.length]; area += (p[0] * q[1] - q[0] * p[1]) / 2; } if (H.length < 3 || area < 0.004) return null;
  const rim: [number, number][] = []; let cx = 0, cy = 0; const step = Math.max(0.09, Math.sqrt(area) / 9);
  for (let i = 0; i < H.length; i++) { const p = H[i], q = H[(i + 1) % H.length], c = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); for (let j = 0; j < c; j++) rim.push([p[0] + ((q[0] - p[0]) * j) / c, p[1] + ((q[1] - p[1]) * j) / c]); }
  for (const p of rim) { cx += p[0] / rim.length; cy += p[1] / rim.length; }
  const R = Math.sqrt(area / Math.PI), rings = Math.max(2, Math.min(5, Math.round(R / 0.12))), V: number[] = [], dep = Math.min(rough * 2.4, R * 0.5);
  const node = (i: number, j: number) => { const p = rim[i % rim.length], f = 1 - j / rings, w = j && j < rings ? (rock(p[0] + j, p[1], 0.3) - 0.5) * 0.3 : 0, x = cx + (p[0] - cx) * (f + w * f), y = cy + (p[1] - cy) * (f + w * f), z = k.d - (j ? dep * (0.15 + 0.6 * rock(x, y, 0.34) + 0.35 * rock(x + 9, y, 0.13)) : 0); return [ux.x * x + uy.x * y + n.x * z, ux.y * x + uy.y * y + n.y * z, ux.z * x + uy.z * y + n.z * z]; };
  for (let i = 0; i < rim.length; i++) for (let j = 0; j < rings; j++) { const A = node(i, j), B = node(i + 1, j), C = node(i + 1, j + 1), E = node(i, j + 1); V.push(...A, ...B, ...C); if (j < rings - 1) V.push(...A, ...C, ...E); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(V, 3)); return { geo: g, r: R };
}

/** Malla de origen con el trozo que ocupa en la fundida (lo apunta merge.ts). */
export interface MergeSlot { mesh: THREE.Mesh; start: number; count: number }
interface Chunk { p: THREE.Vector3; v: THREE.Vector3; e: THREE.Euler; w: THREE.Vector3; s: THREE.Vector3; live: boolean; /** Altura del piso al que cae. */ y: number }
interface Src { mesh: THREE.Mesh; m: THREE.Matrix4; box: THREE.Box3; body: boolean }
/** Fragmento: su semilla, sus vecinos (con el plano que los separa), el trozo de superficie que le toca y sus caras de rotura. */
export interface Cell { at: THREE.Vector3; hp: number; live: boolean; /** Sujeto por el suelo o el techo. */ anchor: boolean; /** No se rompe nunca (el resto de la columna, hasta el techo). */ fixed: boolean; near: { to: number; cut: Cut; side: boolean }[]; frag: Map<THREE.Material, number[]>; caps: Map<number, number[]>; x: number; y: number; z: number }
export interface Breakable { kind: BreakKind; c: RaidBox; at: THREE.Vector3; meshes: THREE.Object3D[]; boxes: THREE.Box3[]; bounds: THREE.Box3; cells: Cell[] | null; n: [number, number, number]; src: Src[]; /** Por dentro es madera. */ wood?: boolean; /** Vértices ya repartidos entre los fragmentos (−1 = todos). */ ready: number; g: THREE.Group | null; color: THREE.Color; broken: boolean }
export interface BreakHooks { scene: THREE.Object3D; colliders: THREE.Box3[]; shootables: THREE.Object3D[]; /** Saltan `n` fragmentos alrededor de `at`, dentro de `bounds`: polvo, sonido y sacudida en main. */ onBreak?(at: THREE.Vector3, n: number, kind: BreakKind, bounds: THREE.Box3): void }

export class Breakables {
  /** Otras cosas que se rompen a su manera (los niveles a mano: lugar/rotos.ts) y acusan lo mismo. */ extra: { golpe(p: THREE.Vector3, k: number): boolean; hay(p: THREE.Vector3, m?: number): boolean; onda(en: THREE.Vector3, r: number, k: number): void; corta(en: THREE.Vector3, r: number): void } | null = null;
  readonly list: Breakable[] = [];
  private chunks: Chunk[] = []; private next = 0; private inst: THREE.InstancedMesh | null = null; private moving = 0;
  private core = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x8d8880, roughness: 0.96, flatShading: true }), "concrete", 1.1);
  private guts = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x7d7a74, roughness: 0.92, metalness: 0.05, flatShading: true }), "concrete", 0.8);
  private plank = surfaceMat(new THREE.MeshStandardMaterial({ color: 0xb48a58, roughness: 0.9, flatShading: true }), "wood", 0.6);
  private rod = new THREE.MeshStandardMaterial({ color: 0x5a3a28, roughness: 0.8, metalness: 0.4 });
  constructor(private h: BreakHooks) {}

  /** Da de alta una pieza recién construida: sus mallas (aún sin fundir) y sus cajas. */
  add(kind: BreakKind, c: RaidBox, origin: THREE.Vector3, roots: THREE.Object3D[], boxes: THREE.Box3[]): Breakable | null {
    const meshes: THREE.Object3D[] = []; for (const o of roots) o.traverse((q) => { meshes.push(q); }); // (al fundir la sala se sueltan de su padre: se apuntan todas)
    if (!boxes.length || !meshes.length) return null;
    const at = new THREE.Vector3(origin.x + c.x, (c.y ?? 0) + c.h / 2, origin.z + c.z), bounds = boxes[0].clone(); for (const b of boxes) bounds.union(b);
    const color = new THREE.Color(0x77736c); let best = 0;
    for (const q of meshes) { const m = q as THREE.Mesh, mt = m.material as THREE.MeshStandardMaterial | undefined; if (!m.isMesh || !mt?.isMeshStandardMaterial || mt.emissive.getHex() || mt.transparent) continue; m.geometry.computeBoundingBox(); const s = m.geometry.boundingBox!.getSize(new THREE.Vector3()), v = s.x * s.y * s.z; if (v > best) { best = v; color.copy(mt.color).multiplyScalar(mt.map ? 0.55 : 1); } }
    const it: Breakable = { kind, c, at, meshes, boxes: [...boxes], bounds, cells: null, n: [1, 1, 1], src: [], ready: 0, g: null, color, broken: false };
    this.grid(it); for (const q of meshes) q.userData.onShot = (p: THREE.Vector3, k?: number) => this.hit(it, p, k ?? PUNCH.melee);
    this.list.push(it); return it;
  }
  /** Da de baja una pieza sin tocar las mallas que la construyeron (la arena mueve y hunde sus coberturas). */
  drop(it: Breakable) {
    const k = this.list.indexOf(it); if (k >= 0) this.list.splice(k, 1); for (const q of it.meshes) delete q.userData.onShot;
    if (it.g) { for (const o of it.g.children) { const i = this.h.shootables.indexOf(o); if (i >= 0) this.h.shootables.splice(i, 1); (o as THREE.Mesh).geometry.dispose(); } it.g.removeFromParent(); }
    for (const b of it.boxes) { const i = this.h.colliders.indexOf(b); if (i >= 0) this.h.colliders.splice(i, 1); }
  }
  /** Reparte las semillas en una rejilla con desorden fijo por posición. Es barato: la superficie se reparte al primer trozo. */
  private grid(it: Breakable) {
    const b = it.bounds, w = b.max.x - b.min.x, d = b.max.z - b.min.z, H = b.max.y - b.min.y, pil = it.kind === "pillar" && H > PILLAR_TOP + 0.4, h = pil ? PILLAR_TOP : H;
    const nx = Math.max(1, Math.round(w / CELL)), nz = Math.max(1, Math.round(d / CELL)), ny = Math.max(2, Math.round(h / CELL)) + (pil ? 1 : 0), sy = h / (pil ? ny - 1 : ny);
    it.n = [nx, ny, nz]; const cells: Cell[] = (it.cells = []), J = 0.62;
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const q = (a: number) => (bump(it.at.x + x * 1.7 + a, y * 2.3 + a, it.at.z + z * 1.9) - 0.5) * J, top = pil && y === ny - 1;
      const at = new THREE.Vector3(b.min.x + ((x + 0.5 + q(1)) * w) / nx, b.min.y + (y + 0.5 + q(2) * 0.9) * sy, b.min.z + ((z + 0.5 + q(3)) * d) / nz);
      cells.push({ at, hp: BREAK_HP[it.kind] * (y === 0 ? 1.7 : 1), live: true, anchor: y === 0 || top, fixed: top, near: [], frag: new Map(), caps: new Map(), x, y, z });
    }
  }
  private id(it: Breakable, x: number, y: number, z: number) { const [nx, ny, nz] = it.n; return x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? -1 : (y * nz + z) * nx + x; }
  /** Fragmento vivo más cercano a un punto. */
  private cellAt(it: Breakable, p: THREE.Vector3, max = 0.75): Cell | null { let best: Cell | null = null, bd = max * max; for (const c of it.cells!) { if (!c.live) continue; const d = c.at.distanceToSquared(p); if (d < bd) { bd = d; best = c; } } return best; }

  /** Disparo enemigo que da en una pared: la pieza cuya caja lo contiene. */
  hitAt(p: THREE.Vector3, k: number): boolean {
    if (this.extra?.golpe(p, k)) return true;
    for (const it of this.list) if (!it.broken && p.x > it.bounds.min.x - 0.1 && p.x < it.bounds.max.x + 0.1 && p.z > it.bounds.min.z - 0.1 && p.z < it.bounds.max.z + 0.1 && p.y > it.bounds.min.y - 0.1 && p.y < it.bounds.max.y + 0.1) { this.hit(it, p, k); return true; }
    return false;
  }
  /** ¿Hay algo rompible y en pie a menos de `m` metros de `at`? */
  cerca(at: THREE.Vector3, m = 0.35): boolean { return !!this.extra?.hay(at, m) || this.list.some((it) => !it.broken && it.bounds.distanceToPoint(at) <= m); }
  /** Bala o golpe: castiga el fragmento donde da y resiente un poco a los de al lado (así los boquetes se agrandan). */
  hit(it: Breakable, p: THREE.Vector3, k: number) {
    if (it.broken || !(k > 0)) return; const c = this.cellAt(it, p); if (!c) return; const gone: Cell[] = [];
    if (!c.fixed) { c.hp -= k; if (c.hp <= 0) gone.push(c); }
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) { if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) !== 1) continue; const n = it.cells![this.id(it, c.x + dx, c.y + dy, c.z + dz)]; if (n?.live && !n.fixed) { n.hp -= k * 0.14; if (n.hp <= 0) gone.push(n); } }
    if (gone.length) this.remove(it, gone, p);
  }
  /** Explosión: arranca los fragmentos que quedan cerca, resiente a los demás y empuja los cascotes del suelo. */
  blast(at: THREE.Vector3, r: number, k = 1) {
    this.extra?.onda(at, r, k);
    const q = new THREE.Vector3(), R = Math.min(2.4, 0.5 + r * 0.42); // (contra un muro la onda llega a menos que contra la gente: se lleva un buen bocado, no la pieza entera)
    for (const it of [...this.list]) {
      if (it.broken || it.bounds.distanceToPoint(at) > R) continue; const gone: Cell[] = [];
      for (const c of it.cells!) { if (!c.live || c.fixed) continue; const d = c.at.distanceTo(at); if (d > R) continue; c.hp -= PUNCH.blast * k * (1 - d / R) ** 1.5; if (c.hp <= 0) gone.push(c); }
      if (gone.length) this.remove(it, gone, at, 1);
    }
    for (const c of this.chunks) { const d = c.p.distanceTo(at); if (d < r * 1.3) { c.live = true; c.v.add(q.copy(c.p).sub(at).setY(0).normalize().multiplyScalar(3.4 * (1 - d / (r * 1.3))).setY(2 + Math.random() * 1.5)); this.moving = 1; } }
  }

  /** Corte plano (disco): se lleva la loncha que queda a la altura de `at` en un radio `r`; lo de encima se queda sin apoyo y cae. */
  saw(at: THREE.Vector3, r: number) {
    this.extra?.corta(at, r);
    for (const it of [...this.list]) {
      if (it.broken || it.bounds.distanceToPoint(at) > r) continue;
      const gone = it.cells!.filter((c) => c.live && !c.fixed && c.at.y > at.y - CELL * 0.85 && c.at.y < at.y + CELL && Math.hypot(c.at.x - at.x, c.at.z - at.z) < r); if (gone.length) this.remove(it, gone, at, 0.5);
    }
  }

  /** Quita fragmentos y los que se quedan en el aire, y rehace lo que se ve y las cajas de choque. */
  private remove(it: Breakable, gone: Cell[], from: THREE.Vector3, force = 0) {
    this.split(it); const cells = it.cells!, box = new THREE.Box3(); for (const c of gone) c.live = false;
    // (apoyo: del suelo o del techo hacia fuera; lo que no se alcanza, cae)
    const ok = new Set<Cell>(), todo = cells.filter((c) => c.live && c.anchor); for (const c of todo) ok.add(c);
    while (todo.length) { const c = todo.pop()!; for (const n of c.near) if (n.side) { const o = cells[n.to]; if (o.live && !ok.has(o)) { ok.add(o); todo.push(o); } } }
    for (const c of cells) if (c.live && !ok.has(c)) { c.live = false; gone.push(c); }
    const left = cells.filter((c) => c.live && !c.fixed).length, all = cells.filter((c) => !c.fixed).length;
    if (left / all < 0.16) for (const c of cells) if (c.live && !c.fixed) { c.live = false; gone.push(c); } // (cuatro picos sueltos no son una cobertura)
    const mid = new THREE.Vector3(); for (const c of gone) { box.expandByPoint(c.at); mid.addScaledVector(c.at, 1 / gone.length); } box.expandByScalar(CELL * 0.6);
    it.broken = !cells.some((c) => c.live && !c.fixed);
    this.rebuild(it); this.collide(it); this.spill(it, gone, from, force); this.h.onBreak?.(mid, gone.length, it.kind, box);
  }
  /** Primera vez que salta algo: acaba el reparto si estaba a medias y despega la pieza de la sala. */
  private split(it: Breakable) {
    if (it.g) return; while (!this.prepare(it, 50)) { /* (le han dado antes de acabar de prepararla) */ }
    for (const o of it.meshes) {
      const i = this.h.shootables.indexOf(o); if (i >= 0) this.h.shootables.splice(i, 1); o.removeFromParent(); const slot = o.userData.slot as MergeSlot | undefined;
      if (slot) { const a = slot.mesh.geometry.attributes.position as THREE.BufferAttribute, x = a.getX(slot.start), y = a.getY(slot.start), z = a.getZ(slot.start); for (let i = slot.start; i < slot.start + slot.count; i++) a.setXYZ(i, x, y, z); a.addUpdateRange(slot.start * 3, slot.count * 3); a.needsUpdate = true; }
    }
  }
  /**
   * Reparte la superficie de la pieza entre sus fragmentos, como mucho `ms` milisegundos por llamada (se hace a ratos según
   * se acerca el jugador, para que el primer boquete no dé un tirón). Devuelve si ya está.
   */
  prepare(it: Breakable, ms: number): boolean {
    if (it.ready < 0) return true; const cells = it.cells!, end = performance.now() + ms;
    if (!it.src.length) {
      for (const o of it.meshes) o.updateWorldMatrix(true, false);
      for (const o of it.meshes) {
        const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material) || m.material.visible === false || (m as unknown as THREE.InstancedMesh).isInstancedMesh) continue;
        const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const s = g.boundingBox!.getSize(new THREE.Vector3());
        it.src.push({ mesh: m, m: m.matrixWorld.clone(), box: g.boundingBox!.clone().applyMatrix4(m.matrixWorld), body: Math.min(s.x, s.y, s.z) >= 0.09 && !(m.material as THREE.Material).transparent });
      }
      for (const c of cells) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) for (const dx of [-1, 0, 1]) {
        const to = this.id(it, c.x + dx, c.y + dy, c.z + dz); if (to < 0 || (!dx && !dy && !dz)) continue;
        const o = cells[to].at, n = o.clone().sub(c.at).normalize(); c.near.push({ to, cut: { n, d: (n.dot(o) + n.dot(c.at)) / 2 }, side: Math.abs(dx) + Math.abs(dy) + Math.abs(dz) === 1 });
      }
      for (const c of cells) c.near.sort((a, b) => +b.side - +a.side); // (primero las caras: descartan antes)
    }
    // Reparto de triángulos: cada uno se recorta con los planos de los fragmentos que toca
    const v = new THREE.Vector3(), nm = new THREE.Matrix3(), reach = 0.7; let seen = 0;
    for (const s of it.src) {
      const geo = s.mesh.geometry, p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv, k = geo.attributes.color, ix = geo.index, count = ix ? ix.count : p.count, mat = s.mesh.material as THREE.Material;
      if (seen + count <= it.ready) { seen += count; continue; } nm.getNormalMatrix(s.m);
      const get = (i: number): number[] => {
        const j = ix ? ix.getX(i) : i, o: number[] = []; v.fromBufferAttribute(p, j).applyMatrix4(s.m); o.push(v.x, v.y, v.z);
        if (n) v.fromBufferAttribute(n, j).applyMatrix3(nm).normalize(); else v.set(0, 1, 0); o.push(v.x, v.y, v.z);
        o.push(u ? u.getX(j) : 0, u ? u.getY(j) : 0, k ? k.getX(j) : 1, k ? k.getY(j) : 1, k ? k.getZ(j) : 1); return o;
      };
      for (let t = Math.max(0, it.ready - seen); t + 2 < count; t += 3) {
        if (t % 24 === 0 && performance.now() > end) { it.ready = seen + t; return false; }
        const tri = [get(t), get(t + 1), get(t + 2)], lo = [0, 1, 2].map((a) => Math.min(tri[0][a], tri[1][a], tri[2][a]) - reach), hi = [0, 1, 2].map((a) => Math.max(tri[0][a], tri[1][a], tri[2][a]) + reach);
        for (const c of cells) {
          if (c.at.x < lo[0] || c.at.x > hi[0] || c.at.z < lo[2] || c.at.z > hi[2] || (!c.fixed && c.at.y < lo[1]) || c.at.y > hi[1]) continue;
          let poly = tri; for (const { cut } of c.near) { poly = clipPoly(poly, cut); if (!poly.length) break; } if (!poly.length) continue;
          const l = c.frag.get(mat) ?? c.frag.set(mat, []).get(mat)!; for (let i = 1; i + 1 < poly.length; i++) l.push(...poly[0], ...poly[i], ...poly[i + 1]);
        }
      }
      seen += count;
    }
    it.ready = -1; return true;
  }
  /** Junta los fragmentos que quedan (una malla por material) y las caras de rotura que han quedado a la vista. */
  private rebuild(it: Breakable) {
    if (it.g) { for (const o of it.g.children) { const i = this.h.shootables.indexOf(o); if (i >= 0) this.h.shootables.splice(i, 1); (o as THREE.Mesh).geometry.dispose(); } it.g.removeFromParent(); }
    const g = (it.g = new THREE.Group()), cells = it.cells!, by = new Map<THREE.Material, number[][]>(), raw: number[][] = [], rods: THREE.BufferGeometry[] = []; g.name = "roto"; this.h.scene.add(g);
    for (const c of cells) {
      if (!c.live) continue; for (const [m, l] of c.frag) (by.get(m) ?? by.set(m, []).get(m)!).push(l);
      for (const n of c.near) { const o = cells[n.to]; if (o.live) continue; raw.push(this.cap(it, c, n.to, n.cut)); if (n.side && it.kind !== "crate" && o.y !== c.y && bump(c.at.x, c.at.y, n.to) < 0.7) rods.push(this.stub(c, o)); }
    }
    for (const [mat, L] of by) {
      const n = L.reduce((a, l) => a + l.length / 11, 0); if (!n) continue; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3); let i = 0;
      for (const l of L) for (let q = 0; q < l.length; q += 11, i++) { P.set([l[q], l[q + 1], l[q + 2]], i * 3); N.set([l[q + 3], l[q + 4], l[q + 5]], i * 3); U.set([l[q + 6], l[q + 7]], i * 2); C.set([l[q + 8], l[q + 9], l[q + 10]], i * 3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(N, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(U, 2)); if (mat.vertexColors) geo.setAttribute("color", new THREE.BufferAttribute(C, 3));
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.userData.noMerge = true; g.add(m);
    }
    const n = raw.reduce((a, l) => a + l.length, 0);
    if (n) { const P = new Float32Array(n); let i = 0; for (const l of raw) { P.set(l, i); i += l.length; } const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((n / 3) * 2), 2)); this.put(it, geo, it.wood ? this.plank : it.kind === "crate" ? this.guts : this.core); }
    for (const o of g.children) { o.userData.onShot = (p: THREE.Vector3, k?: number) => this.hit(it, p, k ?? PUNCH.melee); this.h.shootables.push(o); }
    if (rods.length) { const geo = mergeGeometries(rods)!; for (const r of rods) r.dispose(); const m = new THREE.Mesh(geo, this.rod); m.userData.noBlock = m.userData.noMerge = true; g.add(m); }
  }
  /** Cara de rotura de un fragmento hacia un vecino que ya no está (se calcula una vez). */
  private cap(it: Breakable, c: Cell, to: number, cut: Cut): number[] {
    let l = c.caps.get(to); if (l) return l; l = []; const others = c.near.filter((n) => n.to !== to).map((n) => n.cut);
    for (const s of it.src) { if (!s.body || (!c.fixed && s.box.distanceToPoint(c.at) > 0.9)) continue; const q = fractureCap(s.mesh.geometry, s.m, cut, others); if (q) { const V = q.geo.attributes.position.array; for (let i = 0; i < V.length; i++) l.push(V[i]); } }
    c.caps.set(to, l); return l;
  }
  /** Varilla que asoma de un fragmento hacia el hueco, doblada. */
  private stub(c: Cell, o: Cell) {
    const s = Math.sign(o.y - c.y), L = 0.3 + bump(c.at.x, o.at.y, c.at.z) * 0.3, a = bump(c.at.z, c.at.x, 1) * 6.28, b = 0.12 + bump(c.at.z, 5, c.at.x) * 0.16;
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([c.at.clone(), new THREE.Vector3(c.at.x, c.at.y + s * L * 0.9, c.at.z), new THREE.Vector3(c.at.x + Math.cos(a) * b, c.at.y + s * L * 1.5, c.at.z + Math.sin(a) * b)]), 5, 0.011, 5);
  }
  /** Cajas de choque de lo que queda: tramos verticales por casilla, unidos con los vecinos iguales. */
  private collide(it: Breakable) {
    for (const b of it.boxes) { const i = this.h.colliders.indexOf(b); if (i >= 0) this.h.colliders.splice(i, 1); }
    const [nx, ny, nz] = it.n, b = it.bounds, w = (b.max.x - b.min.x) / nx, d = (b.max.z - b.min.z) / nz, pil = it.cells!.some((c) => c.fixed), sy = (pil ? PILLAR_TOP : b.max.y - b.min.y) / (pil ? ny - 1 : ny), used = new Uint8Array(it.cells!.length), out: THREE.Box3[] = [];
    const run = (x: number, z: number, y: number) => { let e = y; while (e < ny && it.cells![this.id(it, x, e, z)].live && !used[this.id(it, x, e, z)]) e++; return e; };
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) for (let y = 0; y < ny; y++) {
      const e = run(x, z, y); if (e === y) continue; let x1 = x + 1, z1 = z + 1; while (x1 < nx && run(x1, z, y) === e) x1++; for (; z1 < nz; z1++) { let all = true; for (let q = x; q < x1; q++) if (run(q, z1, y) !== e) all = false; if (!all) break; }
      for (let q = x; q < x1; q++) for (let r = z; r < z1; r++) for (let k = y; k < e; k++) used[this.id(it, q, k, r)] = 1;
      out.push(new THREE.Box3(new THREE.Vector3(b.min.x + x * w, b.min.y + y * sy, b.min.z + z * d), new THREE.Vector3(b.min.x + x1 * w, e === ny ? b.max.y : b.min.y + e * sy, b.min.z + z1 * d)));
    }
    it.boxes = out; this.h.colliders.push(...out);
  }

  private put(it: Breakable, geo: THREE.BufferGeometry, mat: THREE.Material) {
    geo.computeVertexNormals(); const u = geo.attributes.uv as THREE.BufferAttribute, P = geo.attributes.position, N = geo.attributes.normal; // (UV en metros, por la cara dominante)
    for (let i = 0; i < u.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)); u.setXY(i, ax > ay && ax > az ? P.getZ(i) : P.getX(i), ay > ax && ay > az ? P.getZ(i) : P.getY(i)); }
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.userData.noMerge = true; m.userData.surface = it.wood ? "madera" : "hormigon"; it.g!.add(m);
  }

  // ---------- Trozos ----------
  private pool() {
    if (this.inst) return this.inst;
    const geo = new THREE.BoxGeometry(1, 0.9, 1, 1, 1, 1), P = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = (a: number) => 0.62 + 0.5 * bump(x * 5 + a, y * 5, z * 5); P.setXYZ(i, x * q(0), y * q(3), z * q(7)); }
    geo.computeVertexNormals(); // (cascote: un dado con las esquinas comidas)
    const m = (this.inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), CHUNKS)); m.name = "trozos"; m.count = 0; m.frustumCulled = false; m.receiveShadow = true; this.h.scene.add(m);
    return m;
  }
  /** Cascotes de los fragmentos que han saltado: dos o tres por fragmento, empujados desde el golpe. */
  private spill(it: Breakable, gone: Cell[], from: THREE.Vector3, force: number) {
    const m = this.pool(), col = new THREE.Color(), concrete = it.kind !== "crate", per = gone.length > 24 ? 1 : gone.length > 10 ? 2 : 3;
    for (const c of gone) for (let i = 0; i < per; i++) {
      const s = 0.1 + Math.random() ** 2 * 0.26, p = c.at.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.3)); p.y = Math.max(0.1, p.y);
      const out = force ? p.clone().sub(from).setY(0).normalize() : from.clone().sub(c.at).setY(0).normalize(), f = force ? 1.5 + Math.random() * 3.5 : 0.5 + Math.random() * 1.5; // (la bala escupe cascote hacia quien dispara; la bomba lo lanza lejos)
      const ch: Chunk = { p, v: new THREE.Vector3(out.x * f + (Math.random() - 0.5) * 1.4, (force ? 1.8 : 0.5) + Math.random() * 1.6, out.z * f + (Math.random() - 0.5) * 1.4), e: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(12), s: new THREE.Vector3(s * (0.8 + Math.random() * 0.7), s * (0.5 + Math.random() * 0.5), s * (0.7 + Math.random() * 0.5)), live: true, y: 0 };
      const j = this.next++ % CHUNKS; this.chunks[j] = ch; col.copy(concrete || Math.random() < 0.5 ? this.core.color : it.color).multiplyScalar(0.7 + Math.random() * 0.4); m.setColorAt(j, col);
    }
    m.count = Math.min(CHUNKS, this.chunks.length); if (m.instanceColor) m.instanceColor.needsUpdate = true; this.moving = 1; this.write(true);
  }
  /** Cascotes sueltos de algo que ha saltado entero: `n` trozos dentro de `b`, del color que se diga, que caen al piso `y`. */
  cascotes(b: THREE.Box3, n: number, colores: readonly number[], from: THREE.Vector3, force: number, y: number, fino = false) {
    const m = this.pool(), col = new THREE.Color(), R = Math.random, s3 = b.getSize(new THREE.Vector3());
    for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3(b.min.x + R() * s3.x, Math.max(y + 0.08, b.min.y + R() * s3.y), b.min.z + R() * s3.z), out = p.clone().sub(from).setY(0).normalize(), f = force ? 0.8 + R() ** 2 * 3.6 : 0.2 + R() * 1.1, s = 0.08 + R() ** 2 * 0.3;
      const ch: Chunk = { p, v: new THREE.Vector3(out.x * f + (R() - 0.5) * 1.6, (force ? 1.6 : 0.4) + R() * 1.6, out.z * f + (R() - 0.5) * 1.6), e: new THREE.Euler(R() * 6, R() * 6, R() * 6), w: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(12), s: fino ? new THREE.Vector3(s * 1.1, 0.02, s * (0.5 + R() * 0.8)) : new THREE.Vector3(s * (0.7 + R() * 1.3), s * (0.35 + R() * 0.6), s * (0.6 + R() * 0.8)), live: true, y };
      const j = this.next++ % CHUNKS; this.chunks[j] = ch; col.setHex(colores[Math.floor(R() * colores.length)]).multiplyScalar(0.75 + R() * 0.4); m.setColorAt(j, col);
    }
    m.count = Math.min(CHUNKS, this.chunks.length); if (m.instanceColor) m.instanceColor.needsUpdate = true; this.moving = 1; this.write(true);
  }
  private write(all = false) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), m = this.inst!;
    this.chunks.forEach((c, i) => { if (all || c.live) m.setMatrixAt(i, M.compose(c.p, q.setFromEuler(c.e), c.s)); }); m.instanceMatrix.needsUpdate = true;
  }
  update(dt: number, player?: THREE.Vector3) {
    // Va dejando listas las piezas cercanas, de una en una y con el tiempo medido
    if (player) { let best: Breakable | null = null, bd = 30 * 30; for (const it of this.list) { if (it.ready < 0) continue; const d = it.at.distanceToSquared(player); if (d < bd) { bd = d; best = it; } } if (best) this.prepare(best, 1.2); }
    if (!this.moving || !this.inst) return; dt = Math.min(dt, 0.05); let live = 0;
    for (const c of this.chunks) {
      if (!c.live) continue; live++;
      c.v.y -= 13 * dt; c.p.addScaledVector(c.v, dt); c.e.x += c.w.x * dt; c.e.y += c.w.y * dt; c.e.z += c.w.z * dt;
      const g = c.y + c.s.y * 0.34;
      if (c.p.y < g) { c.p.y = g; if (Math.abs(c.v.y) < 1.1) { c.live = false; c.e.x = Math.round(c.e.x / Math.PI) * Math.PI; c.e.z = Math.round(c.e.z / Math.PI) * Math.PI; this.settle(c); continue; } c.v.y *= -0.32; c.v.x *= 0.55; c.v.z *= 0.55; c.w.multiplyScalar(0.5); }
    }
    this.write(); this.moving = live;
  }
  private settle(c: Chunk) { const i = this.chunks.indexOf(c); this.inst!.setMatrixAt(i, new THREE.Matrix4().compose(c.p, new THREE.Quaternion().setFromEuler(c.e), c.s)); }
  /** Fin del nivel: lo quita todo (las mallas de la sala las libera quien la construyó). */
  clear() {
    for (const it of this.list) { if (it.g) { for (const o of it.g.children) { const i = this.h.shootables.indexOf(o); if (i >= 0) this.h.shootables.splice(i, 1); (o as THREE.Mesh).geometry.dispose(); } it.g.removeFromParent(); }
      for (const b of it.boxes) { const i = this.h.colliders.indexOf(b); if (i >= 0) this.h.colliders.splice(i, 1); } }
    this.list.length = 0; this.chunks = []; this.next = 0; this.moving = 0;
    if (this.inst) { this.inst.removeFromParent(); this.inst.geometry.dispose(); (this.inst.material as THREE.Material).dispose(); this.inst.dispose(); this.inst = null; }
  }
}
/** Ruido barato y fijo por posición, 0–1 (el mismo vértice repetido en dos caras se mueve igual: no se abren grietas). */
function bump(x: number, y: number, z: number) { const s = Math.sin(Math.round(x * 50) * 0.1271 + Math.round(y * 50) * 0.3117 + Math.round(z * 50) * 0.0747) * 43758.5453; return s - Math.floor(s); }
