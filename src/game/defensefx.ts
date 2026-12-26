// Defensa del núcleo: el núcleo, las plataformas de construcción y lo que se construye en ellas (mallas por código y
// su comportamiento cada fotograma). Sin luces nuevas: brillos, rayos y proyectiles son mallas aditivas.
import * as THREE from "three";
import { animeFx, esEnergia } from "./animefx";
import type { Dummy, Element } from "./dummies";
import { BUILD, CORE_HP, coreAlerts, type Build } from "./defense";
import { ARENA_THEME_ACCENT, type ArenaCover, type ArenaThemeId } from "./arenagen";
import { container, coverParts, place } from "./arenaparts";
import { coverMeshes } from "./props/mesh";
import type { PropPart } from "./props/catalog";
import { defensa3d, plasma, preparaDefensa3d } from "./defensa3d";
import { disposeLoose } from "./dispose";
import { segmentBlocked } from "./projblock";

export interface DefenseHooks {
  enemies(): Dummy[];
  onHit(d: Dummy, point: THREE.Vector3, dmg: number, element: Element): void;
  sound(kind: "shot" | "boom" | "zap"): void;
}
export interface Placed { b: Build; level: number; hp: number; t: number; aim: THREE.Group | null; root: THREE.Group; beamOn: Dummy | null; last: Dummy | null; beamT: number; armed: number }
export interface Pad { pos: THREE.Vector3; marker: THREE.Mesh; placed: Placed | null }

const add = (c: number, op = 0.85) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
const metal = (c = 0x4a5058) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.6, roughness: 0.45 });
const sphereGeo = new THREE.SphereGeometry(1, 12, 8), boltGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), ringGeo = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
/** Geometrías compartidas a nivel de módulo entre torres y proyectiles: no se liberan al retirar uno. */
const SHARED_GEO = new Set<THREE.BufferGeometry>([sphereGeo, boltGeo, ringGeo, discGeo]);
/** Temporal del módulo para la línea de visión del estallido (segmentBlocked solo la lee, como _va en waves). */
const _va = new THREE.Vector3();
/** Boca de cada cabeza con modelo, respecto al anillo de giro. */
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const BOCA: Record<string, THREE.Vector3[] | undefined> = {
  gatling: [v3(0.5, 0.58, -0.42), v3(-0.5, 0.58, -0.42), v3(0.4, 0.9, -0.3), v3(-0.4, 0.9, -0.3)], cannon: [v3(0, 0.67, -0.74)], laser: [v3(0, 0.53, -0.36)], tesla: [v3(0, 1.36, 0)], flamer: [v3(0, 0.47, -0.32)],
  mortar: [v3(0.12, 1.04, -0.6)], railgun: [v3(0, 0.52, -0.87)], rockets: [v3(0.39, 0.95, -0.34), v3(-0.39, 0.95, -0.34), v3(0.39, 0.55, -0.5), v3(-0.39, 0.55, -0.5)], cryo: [v3(0, 0.46, -0.5)], emp: [v3(0, 0.8, 0)],
};
interface Fx { m: THREE.Mesh; t: number; dur: number; kind: "flash" | "bolt" | "ring" }
interface Shot { m: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; arc: number; target: Dummy | null; dmg: number; splash: number; color: number; homing: boolean }

export class DefenseFx {
  readonly group = new THREE.Group();
  pads: Pad[] = [];
  core = { pos: new THREE.Vector3(), hp: CORE_HP, max: CORE_HP, shield: 0, mesh: null as THREE.Group | null, color: 0x5affe0 };
  /** Umbrales de vida del núcleo ya avisados en esta partida. */ private avisado = new Set<number>();
  private fx: Fx[] = []; private shots: Shot[] = [];
  private time = 0;
  /** Ambientación del núcleo (silueta, coberturas y pieza central). */
  theme: ArenaThemeId = "hangar";
  private extraBoxes: THREE.Box3[] = [];
  private extraShots: THREE.Object3D[] = [];
  private colliders: THREE.Box3[] | null = null;
  private shootables: THREE.Object3D[] | null = null;
  constructor(private scene: THREE.Scene, private hooks: DefenseHooks) { scene.add(this.group); }

  /** Monta el núcleo en `center`, las plataformas y el atrezo de la ambientación. */
  setup(center: THREE.Vector3, radius: number, rnd: () => number = Math.random, avoid: { x: number; z: number; r: number }[] = [], theme: ArenaThemeId = "hangar", colliders?: THREE.Box3[], shootables?: THREE.Object3D[]) {
    this.clear(); this.core.pos.copy(center); this.core.hp = this.core.max = CORE_HP; this.core.shield = 0; this.avisado.clear();
    this.theme = theme; this.colliders = colliders ?? null; this.shootables = shootables ?? null;
    this.core.color = ARENA_THEME_ACCENT[theme];
    const g = new THREE.Group(); g.position.copy(center);
    const crystal = plasma(this.core.color, 0.62); crystal.position.y = 1.6; crystal.name = "crystal"; g.add(crystal);
    const halo = new THREE.Mesh(sphereGeo, add(this.core.color, 0.14)); halo.scale.setScalar(0.95); halo.position.y = 1.6; halo.name = "halo"; g.add(halo);
    const casa = new THREE.Group(); casa.name = "casa"; g.add(casa); const viste = () => {
      casa.clear(); const m = defensa3d("reactor"); if (m) { casa.add(m); return; }
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 0.5, 8), metal(0x2c3036)); base.position.y = 0.25; casa.add(base);
      for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.6, 0.18), metal(0x3a4048)); const a = (i / 4) * Math.PI * 2; p.position.set(Math.cos(a) * 1.15, 1, Math.sin(a) * 1.15); casa.add(p); }
    };
    viste(); void preparaDefensa3d().then(() => { if (this.core.mesh !== g) return; viste(); for (const p of this.pads) if (p.placed) this.mesh(p); });
    // Halo e icono flotante: el icono gira despacio y se ve desde lejos, sin luces reales.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.06, 8, 40).rotateX(Math.PI / 2), add(this.core.color, 0.55)); ring.position.y = 3.1; ring.name = "beacon"; g.add(ring);
    const dia = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), add(this.core.color, 0.9)); dia.position.y = 5.0; dia.name = "beaconDia"; g.add(dia);
    // Columna de luz tenue (dos cilindros aditivos, sin PointLight).
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 26, 18, 1, true), add(this.core.color, 0.055)); col.position.y = 13; col.name = "lightcol"; g.add(col);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 26, 10, 1, true), add(this.core.color, 0.14)); inner.position.y = 13; g.add(inner);
    this.group.add(g); this.core.mesh = g;
    // Anillos de plataformas con número y giro al azar (y sin pisar los obstáculos de la sala)
    const rings: [number, number, number][] = [[radius * (0.28 + rnd() * 0.06), 5 + Math.floor(rnd() * 3), rnd() * Math.PI], [radius * (0.6 + rnd() * 0.06), 8 + Math.floor(rnd() * 4), rnd() * Math.PI], [radius * (0.86 + rnd() * 0.04), 10 + Math.floor(rnd() * 4), rnd() * Math.PI]]; // (tres anillos: la sala es grande)
    for (const [r, n, off] of rings) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + off, pos = center.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      if (avoid.some((c) => Math.hypot(c.x - pos.x, c.z - pos.z) < c.r + 1.6)) continue;
      const marker = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 6).rotateX(-Math.PI / 2), add(0x3fd0d8, 0.6)); marker.position.copy(pos).setY(0.04); this.group.add(marker);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 6), metal(0x24282d)); plate.position.copy(pos).setY(0.03); this.group.add(plate);
      this.pads.push({ pos, marker, placed: null });
    }
    this.ambient(center, radius, rnd, avoid);
  }
  clear() {
    for (const b of this.extraBoxes) { const i = this.colliders?.indexOf(b) ?? -1; if (i >= 0) this.colliders!.splice(i, 1); }
    for (const o of this.extraShots) { const i = this.shootables?.indexOf(o) ?? -1; if (i >= 0) this.shootables!.splice(i, 1); }
    this.extraBoxes = []; this.extraShots = [];
    for (const p of this.pads) if (p.placed) disposeLoose(p.placed.root, SHARED_GEO);
    for (const c of [...this.group.children]) this.group.remove(c);
    for (const s of this.shots) disposeLoose(s.m, SHARED_GEO); for (const f of this.fx) disposeLoose(f.m, SHARED_GEO);
    this.pads = []; this.shots = []; this.fx = []; this.core.mesh = null;
  }
  /** Atrezo de la ambientación de Defensa: silueta en el perímetro y coberturas temáticas entre los anillos. */
  private ambient(center: THREE.Vector3, radius: number, rnd: () => number, avoid: { x: number; z: number; r: number }[]) {
    const th = this.theme, ring = radius + 1.2, g = this.group;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, solid: boolean, ry = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true;
      if (!solid) m.userData.noBlock = true;
      g.add(m);
      if (solid && this.colliders) { const b = new THREE.Box3().setFromObject(m); this.colliders.push(b); this.extraBoxes.push(b); }
      if (this.shootables) { this.shootables.push(m); this.extraShots.push(m); }
      return m;
    };
    /** Caja de choque que no se ve; el dibujo va aparte, fundido por material. */
    const solido = (w: number, h: number, d: number, x: number, y: number, z: number, ry: number) => { box(w, h, d, x, y, z, new THREE.MeshBasicMaterial({ visible: false }), true, ry).castShadow = false; };
    const pinta = (parts: PropPart[], x: number, z: number, ry: number) => { const q = new THREE.Group(); q.position.set(x, 0, z); q.rotation.y = ry; for (const m of coverMeshes(parts, this.core.color)) { m.castShadow = !["glass", "accent", "glow", "screen", "paper"].includes(m.name); q.add(m); } g.add(q); };
    const pieza = (c: Pick<ArenaCover, "kind" | "w" | "d" | "h">, x: number, z: number, ry: number, id: number) => { solido(c.w, c.h, c.d, x, c.h / 2, z, ry); pinta(coverParts({ ...c, x, z, id }, th), x, z, ry); };
    const glow = add(this.core.color, 0.5), metalMat = metal(0x394048), concrete = new THREE.MeshStandardMaterial({ color: 0x63676c, roughness: 0.95 });
    // Silueta perimetral (pegada a las paredes, fuera del anillo de plataformas).
    const n = th === "substation" ? 12 : 14, ry = (a: number) => -a - Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = center.x + Math.cos(a) * ring, z = center.z + Math.sin(a) * ring;
      const segW = Math.max(8, (2 * Math.PI * ring / n) * 1.12);
      if (th === "ruin") {
        box(segW, 5.2 + rnd() * 1.6, 0.75, x, (5.2 + rnd() * 1.2) / 2, z, concrete, false, ry(a));
        for (let k = 0; k < 3; k++) box(1.4, 0.9, 0.1, x + Math.cos(a + Math.PI / 2) * (k - 1) * (segW / 3.2), 2.2 + (k % 2) * 1.6, z + Math.sin(a + Math.PI / 2) * (k - 1) * (segW / 3.2), new THREE.MeshBasicMaterial({ color: 0x0c1014 }), false, ry(a));
        box(segW * 0.8, 0.5, 1.3, x + Math.cos(a + Math.PI / 2) * 1.5, 0.25, z + Math.sin(a + Math.PI / 2) * 1.5, concrete, false, ry(a));
      } else if (th === "hangar") {
        box(segW, 5.8, 0.6, x, 2.9, z, metalMat, false, ry(a));
        box(segW, 0.16, 0.66, x, 4.6, z, glow, false, ry(a));
        for (const s of [-0.5, 0.5]) box(0.55, 6.4, 0.55, x + Math.cos(a + Math.PI / 2) * s * segW, 3.2, z + Math.sin(a + Math.PI / 2) * s * segW, metalMat, false, ry(a));
      } else {
        box(segW, 2.3, 0.22, x, 1.15, z, metalMat, false, ry(a));
        box(segW, 0.1, 0.26, x, 2.1, z, glow, false, ry(a));
        for (const s of [-0.4, 0, 0.4]) box(0.5, 6.4, 0.5, x + Math.cos(a + Math.PI / 2) * s * segW, 3.2, z + Math.sin(a + Math.PI / 2) * s * segW, metalMat, false, ry(a));
      }
    }
    // Coberturas temáticas entre anillos (sólidas y esquivando plataformas y atrezo de la sala).
    const free = (x: number, z: number, r: number) =>
      !this.pads.some((p) => Math.hypot(p.pos.x - x, p.pos.z - z) < 2.6 + r) &&
      !avoid.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + r + 1.6) &&
      Math.hypot(center.x - x, center.z - z) > 7;
    const slots = [0.44, 0.72];
    for (const f of slots) for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rnd() * 0.5 + f, x = center.x + Math.cos(a) * radius * f, z = center.z + Math.sin(a) * radius * f;
      if (!free(x, z, 2.4)) continue;
      const ry = -a, k = i + Math.round(f * 100);
      pieza(th === "ruin" ? { kind: k % 2 ? "wall" : "barrier", w: 3.4, d: 0.7, h: 1.25 } : th === "hangar" ? { kind: "container", w: 3, d: 1.4, h: 2.2 } : { kind: "crate", w: 2.8, d: 1, h: 1.45 }, x, z, ry, k);
    }
    // Hito grande de la ambientación (una sola pieza que se lee desde el núcleo).
    const a = rnd() * Math.PI * 2, x = center.x + Math.cos(a) * radius * 0.56, z = center.z + Math.sin(a) * radius * 0.56;
    if (free(x, z, 4.2)) {
      if (th === "ruin") {
        pieza({ kind: "wall", w: 7, d: 1, h: 4.2 }, x, z, -a, 71);
      } else if (th === "hangar") { // dos contenedores apilados, el de arriba cruzado
        solido(4.4, 2.3, 2.3, x, 1.15, z, -a); solido(4.2, 2.1, 2.1, x, 3.4, z, -a + 0.22);
        pinta([...container(4.4, 2.3, 2.3, 5, "rust"), ...place(container(4.2, 2.1, 2.1, 11, "blue"), 0, 2.32, 0, 0.22)], x, z, -a);
      } else for (let i = -1; i <= 1; i++) pieza({ kind: "pylon", w: 0.9, d: 0.9, h: 2.8 }, x + Math.cos(a) * i * 1.7, z + Math.sin(a) * i * 1.7, -a, 80 + i);
    }
  }
  /** Plataforma más cercana a `p` (a menos de 1,8 m). */
  padNear(p: THREE.Vector3) { return this.pads.find((x) => Math.hypot(x.pos.x - p.x, x.pos.z - p.z) < 1.8) ?? null; }
  /** Torre señuelo en pie (los enemigos van a por ella). */
  get decoyPos(): THREE.Vector3 | null { const d = this.pads.find((p) => p.placed?.b.behavior === "decoy" && p.placed.hp > 0); return d ? d.pos.clone() : null; }

  build(pad: Pad, id: string) {
    const b = BUILD[id]; pad.placed = { b, level: 1, hp: b.hp?.[0] ?? 1, t: 0, aim: null, root: new THREE.Group(), beamOn: null, last: null, beamT: 0, armed: 0 };
    this.mesh(pad); this.ring(pad.pos, b.color, 2.2);
  }
  upgrade(pad: Pad) { const p = pad.placed!; p.level = Math.min(3, p.level + 1); if (p.b.hp) p.hp = p.b.hp[p.level - 1]; this.mesh(pad); this.ring(pad.pos, 0xffffff, 2.6); }
  sell(pad: Pad) { if (pad.placed) disposeLoose(pad.placed.root, SHARED_GEO); pad.placed = null; }

  /** Malla de cada construible (más alta y con más detalle por nivel). */
  private mesh(pad: Pad) {
    const p = pad.placed!; disposeLoose(p.root, SHARED_GEO); const g = new THREE.Group(); g.position.copy(pad.pos); p.root = g; p.aim = null;
    const L = p.level, col = p.b.color, glow = new THREE.MeshBasicMaterial({ color: col, toneMapped: false }), m = metal(), dk = metal(0x23272c);
    const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z = 0, par: THREE.Object3D = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); par.add(o); return o; };
    const cyl = (r: number, h: number, mat: THREE.Material, x: number, y: number, z = 0, par: THREE.Object3D = g, rx = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), mat); o.position.set(x, y, z); o.rotation.x = rx; par.add(o); return o; };
    const beh = p.b.behavior;
    if (p.b.cat === "turret") {
      const B3 = defensa3d("base"), H3 = defensa3d(p.b.id), head = new THREE.Group(); g.add(head); p.aim = head;
      if (B3) g.add(B3); else { cyl(0.5, 0.35, dk, 0, 0.18); cyl(0.18, 0.7 + L * 0.1, m, 0, 0.7); }
      head.position.y = H3 && B3 ? 0.83 : 1.15 + L * 0.1;
      if (H3) { H3.scale.setScalar(0.94 + L * 0.08); head.add(H3); const led = box(0.05, 0.05, 0.02, glow, 0, 0, 0, head); led.visible = false; } else {
      box(0.55, 0.36, 0.6, m, 0, 0, 0, head); box(0.4, 0.06, 0.02, glow, 0, 0.08, -0.31, head);
      const bar = (r: number, len: number, x = 0, y = 0) => cyl(r, len, dk, x, y, -0.3 - len / 2, head, Math.PI / 2);
      if (beh === "gun" && p.b.id === "gatling") for (let i = 0; i < 2 + L; i++) bar(0.035, 0.7, Math.cos(i * 2.1) * 0.07, Math.sin(i * 2.1) * 0.07);
      else if (beh === "gun") bar(0.05, 1.4 + L * 0.15);
      else if (beh === "splash") bar(0.13, 0.7);
      else if (beh === "beam") { bar(0.06, 0.6); const lens = cyl(0.09, 0.04, glow, 0, 0, -0.92, head, Math.PI / 2); void lens; }
      else if (beh === "chain") { cyl(0.04, 0.6, m, 0, 0.45, 0, head); for (let i = 0; i < L + 1; i++) cyl(0.16 - i * 0.03, 0.04, glow, 0, 0.3 + i * 0.13, 0, head); }
      else if (beh === "cone") { bar(0.09, 0.5); box(0.2, 0.2, 0.12, glow, 0, -0.25, 0.2, head); }
      else if (beh === "mortar") { const t = cyl(0.16, 0.7, dk, 0, 0.3, -0.15, head, Math.PI / 4); void t; }
      else if (beh === "missile") for (let i = 0; i < 2 + L; i++) cyl(0.06, 0.5, glow, -0.18 + (i % 3) * 0.18, 0.05 + Math.floor(i / 3) * 0.14, -0.35, head, Math.PI / 2);
      else if (beh === "frost") { bar(0.07, 0.55); cyl(0.14, 0.3, glow, 0, 0.26, 0.1, head); }
      else if (beh === "pulse") { cyl(0.32, 0.08, glow, 0, 0.25, 0, head); cyl(0.22, 0.08, glow, 0, 0.4, 0, head); }
      }
    } else if (beh === "floor") { const d = new THREE.Mesh(discGeo, add(col, 0.35)); d.scale.setScalar(p.b.range[L - 1]); d.position.y = 0.06; g.add(d); for (let i = 0; i < 4; i++) box(0.12, 0.05, p.b.range[L - 1] * 1.6, glow, 0, 0.07, 0).rotation.y = (i / 4) * Math.PI; }
    else if (beh === "blades") { const rot = new THREE.Group(); rot.position.y = 0.45; rot.name = "spin"; g.add(rot); cyl(0.2, 0.6, m, 0, 0.3); for (let i = 0; i < 2 + L; i++) { const bl = box(p.b.range[L - 1] * 1.8, 0.04, 0.16, metal(0xc8d0d8), 0, 0, 0, rot); bl.rotation.y = (i / (2 + L)) * Math.PI; } }
    else if (beh === "mine") { cyl(0.34, 0.12, dk, 0, 0.06); const led = cyl(0.07, 0.05, glow, 0, 0.14); led.name = "led"; }
    else if (beh === "slow") { const d = new THREE.Mesh(discGeo, new THREE.MeshStandardMaterial({ color: 0x1c2a16, roughness: 0.9 })); d.scale.setScalar(p.b.range[L - 1]); d.position.y = 0.05; g.add(d); const r = new THREE.Mesh(ringGeo, add(col, 0.5)); r.scale.setScalar(p.b.range[L - 1]); r.position.y = 0.07; g.add(r); }
    else if (beh === "wall") { for (let i = -1; i <= 1; i++) box(0.9, 1.2 + L * 0.35, 0.35, metal(0x6a7686), i * 0.92, (1.2 + L * 0.35) / 2); box(2.8, 0.06, 0.37, glow, 0, 1.2 + L * 0.35); }
    else if (beh === "decoy") { cyl(0.25, 0.3, dk, 0, 0.15); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 1.5, 10), add(col, 0.45)); h.position.y = 1.05; g.add(h); const hd = new THREE.Mesh(sphereGeo, add(col, 0.5)); hd.scale.setScalar(0.24); hd.position.y = 2.05; g.add(hd); }
    else if (beh === "repair") { cyl(0.4, 0.4, dk, 0, 0.2); box(0.12, 0.6 + L * 0.15, 0.12, glow, 0, 0.7); const c = cyl(0.3, 0.05, glow, 0, 1.1 + L * 0.1); c.name = "spin"; }
    else if (beh === "income") { box(0.9, 0.9 + L * 0.2, 0.9, m, 0, (0.9 + L * 0.2) / 2); for (let i = 0; i < L + 1; i++) box(0.92, 0.05, 0.92, glow, 0, 0.2 + i * 0.25); }
    else if (beh === "buff") { cyl(0.12, 1.6 + L * 0.3, m, 0, (1.6 + L * 0.3) / 2); const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glow); o.position.y = 1.8 + L * 0.3; o.name = "spin"; g.add(o); }
    else if (beh === "shield") { cyl(0.45, 0.3, dk, 0, 0.15); for (let i = 0; i < 3; i++) { const pl = box(0.5, 0.8 + L * 0.15, 0.06, add(col, 0.55), 0, 0.75, 0); pl.rotation.y = (i / 3) * Math.PI * 2; pl.position.set(Math.sin((i / 3) * Math.PI * 2) * 0.35, 0.75, Math.cos((i / 3) * Math.PI * 2) * 0.35); } }
    // Marcas de nivel (pilotos finos en el borde de la base)
    for (let i = 0; i < L; i++) box(0.16, 0.025, 0.05, glow, -0.2 + i * 0.2, 0.13, 0.5);
    this.group.add(g);
  }

  private get anime() { return animeFx(this.scene); }
  private ring(p: THREE.Vector3, c: number, r: number) { this.anime.onda(p.clone(), c, r, "energia"); }
  private flash(p: THREE.Vector3, c: number, r: number, dur = 0.18) { this.anime.impacto(p, c, r * 1.6, Math.min(0.16, dur)); }
  private bolt(a: THREE.Vector3, b: THREE.Vector3, c: number, w = 0.03, dur = 0.08) {
    const m = new THREE.Mesh(boltGeo, add(c)); m.scale.set(w, a.distanceTo(b), w); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    this.scene.add(m); this.fx.push({ m, t: 0, dur, kind: "bolt" });
  }

  /** Daño al núcleo (primero al escudo y a la torre señuelo si la hay); true si cae. */
  hitCore(dmg: number) {
    const dec = this.pads.find((p) => p.placed?.b.behavior === "decoy" && p.placed.hp > 0);
    if (dec) { dec.placed!.hp -= dmg; if (dec.placed!.hp <= 0) { this.flash(dec.pos.clone().setY(1), dec.placed!.b.color, 1.2, 0.4); this.sell(dec); } return false; }
    const s = Math.min(this.core.shield, dmg); this.core.shield -= s; dmg -= s;
    this.core.hp = Math.max(0, this.core.hp - dmg);
    for (const a of coreAlerts(this.core.hp / this.core.max, this.avisado)) { this.avisado.add(a); this.hooks.sound("boom"); }
    return this.core.hp <= 0;
  }
  /** Al empezar cada oleada: escudos del núcleo cargados y minas armadas. */
  waveStart() { this.core.shield = this.pads.reduce((a, p) => a + (p.placed?.b.behavior === "shield" ? p.placed.b.extra[p.placed.level - 1] : 0), 0); }
  /** Créditos de los generadores al acabar una oleada. */
  income() { return this.pads.reduce((a, p) => a + (p.placed?.b.behavior === "income" ? p.placed.b.extra[p.placed.level - 1] : 0), 0); }

  update(dt: number, waveOn: boolean) {
    this.time += dt;
    const cr = this.core.mesh?.getObjectByName("crystal"); if (cr) { const u = ((cr as THREE.Mesh).material as THREE.ShaderMaterial).uniforms; u.t.value = this.time; u.vida.value = this.core.hp / this.core.max; cr.rotation.y += dt * 0.4; cr.position.y = 1.6 + Math.sin(this.time * 2) * 0.08; }
    const ring = this.core.mesh?.getObjectByName("beacon"); if (ring) ring.rotation.z = this.time * 0.6;
    const dia = this.core.mesh?.getObjectByName("beaconDia"); if (dia) { dia.rotation.y = this.time * 1.4; dia.position.y = 5.0 + Math.sin(this.time * 1.6) * 0.18; }
    const halo = this.core.mesh?.getObjectByName("halo"); if (halo) halo.scale.setScalar(0.95 + Math.sin(this.time * 2.2) * 0.05);
    const foes = this.hooks.enemies().filter((d) => d.alive);
    for (const pad of this.pads) {
      const p = pad.placed; pad.marker.visible = !p;
      if (!p) continue;
      p.root.getObjectByName("spin")?.rotateY(dt * (p.b.behavior === "blades" ? 14 : 2));
      if (!waveOn && p.b.behavior !== "repair") continue;
      const L = p.level - 1, b = p.b, buff = 1 + this.buffAt(pad.pos), range = b.range[L], dmg = b.dmg[L] * buff;
      p.t -= dt;
      switch (b.behavior) {
        case "gun": { if (p.t > 0) { if (p.last?.alive) this.face(pad, p, p.last); break; } const d = this.nearest(foes, pad.pos, range, 0, this.muzzle(pad, p, b)); if (!d) break; p.last = d; this.face(pad, p, d); p.t = b.rate[L]; const m = this.muzzle(pad, p, b); this.bolt(m, d.center, b.color, b.id === "railgun" ? 0.08 : 0.025, b.id === "railgun" ? 0.25 : 0.05); this.anime.impacto(m, b.id === "railgun" ? b.color : 0xffc060, 0.3, 0.07); this.anime.impacto(d.center, b.id === "railgun" ? b.color : 0xffc060, 0.24, 0.09); if (b.id === "railgun") { this.anime.haz(m, d.center, b.color, 0.13, 0.35); this.anime.descarga(d.center, b.color); } this.hooks.onHit(d, d.center, dmg, b.id === "railgun" ? "electrico" : null); this.hooks.sound("shot"); break; }
        case "splash": case "mortar": case "missile": {
          if (p.t > 0) { if (p.last?.alive) this.face(pad, p, p.last); break; }
          const from = this.muzzle(pad, p, b); // (una lectura por salva: es la boca de salida de los proyectiles y la que mide la LOS de selección)
          const d = this.nearest(foes, pad.pos, range, b.behavior === "mortar" ? 8 : 0, b.behavior === "mortar" ? undefined : from); if (!d) break; p.last = d; this.face(pad, p, d); p.t = b.rate[L]; // (el mortero conserva la selección sin LOS: dispara en arco por encima de los muros, por diseño)
          const n = b.behavior === "missile" ? b.extra[L] : 1, list = b.behavior === "missile" ? this.inRange(foes, pad.pos, range).filter((e) => !segmentBlocked(from, e.center)) : null; // (la salva del misil se reparte solo entre lo que ve desde la boca, mismo predicado que nearest/cone)
          for (let i = 0; i < n; i++) { const m = new THREE.Mesh(sphereGeo, add(b.color)); m.scale.setScalar(b.behavior === "mortar" ? 0.22 : 0.14); m.position.copy(from); this.scene.add(m);
            const tgt = list ? (list[i % Math.max(1, list.length)] ?? d) : d;
            this.shots.push({ m, from, to: tgt.center.clone(), t: 0, dur: b.behavior === "mortar" ? 1.4 : b.behavior === "missile" ? 0.8 + i * 0.08 : 0.35, arc: b.behavior === "mortar" ? 9 : b.behavior === "missile" ? 2.5 : 0.3, target: tgt, dmg, splash: b.behavior === "missile" ? 1.6 : b.extra[L], color: b.color, homing: b.behavior === "missile" }); }
          this.hooks.sound("shot"); break;
        }
        case "beam": {
          const ob = this.muzzle(pad, p, b); // (boca para la LOS; el haz real se traza con la boca ya encarada más abajo)
          const held = p.beamOn?.alive && p.beamOn.group.position.distanceTo(pad.pos) < range && !segmentBlocked(ob, p.beamOn.center) ? p.beamOn : null;
          const d = held ?? this.nearest(foes, pad.pos, range, 0, ob);
          if (!d) { p.beamOn = null; break; } if (d !== p.beamOn) { p.beamOn = d; p.beamT = 0; } this.face(pad, p, d); p.beamT += dt;
          if (p.t <= 0) { p.t = b.rate[L]; const ramp = 1 + Math.min(b.extra[L], p.beamT); this.bolt(this.muzzle(pad, p, b), d.center, b.color, 0.03 + 0.01 * ramp, b.rate[L] + 0.02); this.hooks.onHit(d, d.center, dmg * ramp * 0.35, "fuego"); }
          break;
        }
        case "chain": { if (p.t > 0) { if (p.last?.alive) this.face(pad, p, p.last); break; } const d = this.nearest(foes, pad.pos, range, 0, this.muzzle(pad, p, b)); if (!d) break; p.last = d; this.face(pad, p, d); p.t = b.rate[L]; let from = this.muzzle(pad, p, b), cur: Dummy | undefined = d; const hit = new Set<Dummy>();
          for (let k = 0; k < b.extra[L] && cur; k++) { hit.add(cur); this.anime.rayo(from, cur.center, b.color, { ancho: 0.07, vida: 0.24, ramas: 3 }); this.hooks.onHit(cur, cur.center, dmg * Math.pow(0.85, k), "electrico"); from = cur.center; const c0: Dummy = cur; cur = foes.filter((x) => !hit.has(x) && x.center.distanceTo(c0.center) < 6).sort((x, y) => x.center.distanceToSquared(c0.center) - y.center.distanceToSquared(c0.center))[0]; }
          this.hooks.sound("zap"); break; }
        case "cone": { if (p.t > 0) { if (p.last?.alive) this.face(pad, p, p.last); break; } const d = this.nearest(foes, pad.pos, range, 0, this.muzzle(pad, p, b)); if (!d) break; p.last = d; this.face(pad, p, d); p.t = b.rate[L]; const m = this.muzzle(pad, p, b), dir = d.center.sub(m).normalize();
          for (const e of this.inRange(foes, pad.pos, range)) { if (segmentBlocked(m, e.center)) continue; const v = e.center.sub(m); if (v.clone().normalize().dot(dir) > 0.82) { this.hooks.onHit(e, e.center, dmg, "fuego"); } }
for (let i = 1; i <= 4; i++) this.anime.llamas(m.clone().addScaledVector(dir, (i / 4) * range * 0.9).setY(Math.max(0.1, m.y - 0.35 * i)), 0xff7a1e, 0.18 + i * 0.16, 0.05, 1.4); break; }
        case "frost": { if (p.t > 0) { if (p.last?.alive) this.face(pad, p, p.last); break; } const d = this.nearest(foes, pad.pos, range, 0, this.muzzle(pad, p, b)); if (!d) break; p.last = d; this.face(pad, p, d); p.t = b.rate[L]; this.anime.haz(this.muzzle(pad, p, b), d.center, b.color, 0.09, 0.16); this.anime.humo(d.center, 0.35, 1, b.color, 0.7, 0.5); this.hooks.onHit(d, d.center, dmg, null); d.slow(1.2, 1 - b.extra[L]); if (Math.random() < 0.06 * (L + 1)) { d.freeze(1.2, 1.2); this.anime.cristales(d.group.position.clone(), b.color, 0.55, 8, 1.2, 0.7); } break; }
        case "pulse": if (p.t <= 0) { const list = this.inRange(foes, pad.pos, range); if (list.length) { p.t = b.rate[L]; for (const e of list) { this.hooks.onHit(e, e.center, dmg, "electrico"); e.freeze(b.extra[L], 1); } this.ring(pad.pos, b.color, range); this.hooks.sound("zap"); } } break;
        case "floor": if (p.t <= 0) { p.t = b.rate[L]; for (const e of this.inRange(foes, pad.pos, range)) this.hooks.onHit(e, e.center, dmg, "electrico"); } break;
        case "blades": if (p.t <= 0) { p.t = b.rate[L]; for (const e of this.inRange(foes, pad.pos, range + 0.4)) { this.hooks.onHit(e, e.center, dmg, null); e.push(e.group.position.clone().sub(pad.pos).setY(0).normalize(), 0.6); } } break;
        case "mine": { p.armed -= dt; const led = p.root.getObjectByName("led"); if (led) led.visible = p.armed > 0 ? false : Math.sin(this.time * 8) > 0;
          if (p.armed <= 0) { const list = this.inRange(foes, pad.pos, range); if (list.length) { p.armed = b.rate[L]; for (const e of this.inRange(foes, pad.pos, b.extra[L])) this.hooks.onHit(e, e.center, dmg, "explosive"); this.anime.explosion(pad.pos.clone().setY(0.5), 0xff8420, b.extra[L] * 0.8); this.hooks.sound("boom"); } } break; }
        case "slow": for (const e of this.inRange(foes, pad.pos, range)) e.slow(0.4, 1 - b.extra[L]); break;
        case "wall": for (const e of this.inRange(foes, pad.pos, 1.8)) { const v = e.group.position.clone().sub(pad.pos).setY(0); e.group.position.addScaledVector(v.normalize(), dt * 3); p.hp -= dt * 40; } if (p.hp <= 0) { this.flash(pad.pos.clone().setY(1), b.color, 1.5, 0.4); this.sell(pad); this.hooks.sound("boom"); } break;
        case "repair": if (waveOn && p.t <= 0) { p.t = 1; this.core.hp = Math.min(this.core.max, this.core.hp + b.extra[L]); this.bolt(pad.pos.clone().setY(1.2), this.core.pos.clone().setY(1.6), b.color, 0.025, 0.3); } break;
        default: break;
      }
    }
    // Proyectiles
    for (const s of [...this.shots]) {
      s.t += dt; if (s.homing && s.target?.alive) s.to.copy(s.target.center);
      const k = Math.min(1, s.t / s.dur), p = s.from.clone().lerp(s.to, k); p.y += Math.sin(k * Math.PI) * s.arc; s.m.position.copy(p);
      this.anime.estela(p, s.color, 0.1, dt);
      if (k >= 1) {
        // (el estallido tampoco pega a través de muros: línea del punto de estallido al centro del enemigo, con la misma
        // retirada de 8 cm hacia él que el blast de waves.ts; el que está EN el punto queda a dist 0, sin muro de por medio, y cobra el daño pleno)
        for (const e of foes) { const d = e.center.distanceTo(s.to); if (e.alive && d < s.splash && !segmentBlocked(_va.copy(s.to).lerp(e.center, 0.08 / Math.max(d, 0.08)), e.center)) this.hooks.onHit(e, e.center, s.dmg * (1 - 0.5 * d / s.splash), "explosive"); }
        this.anime.explosion(s.to.clone(), esEnergia(s.color) ? s.color : 0xff8420, Math.max(1, s.splash * 0.75)); disposeLoose(s.m, SHARED_GEO); this.shots.splice(this.shots.indexOf(s), 1); this.hooks.sound("boom");
      }
    }
    for (const f of [...this.fx]) {
      f.t += dt; const k = f.t / f.dur, mat = f.m.material as THREE.MeshBasicMaterial;
      if (f.kind === "ring") f.m.scale.setScalar((f.m.userData.r ?? 2) * Math.min(1, 0.3 + k));
      mat.opacity = 0.85 * (1 - k);
      if (k >= 1) { this.scene.remove(f.m); mat.dispose(); this.fx.splice(this.fx.indexOf(f), 1); }
    }
  }
  /** Enemigos vivos a menos de `r` de `pos`, en el orden de `foes`. */
  private inRange(foes: Dummy[], pos: THREE.Vector3, r: number) { return foes.filter((d) => d.group.position.distanceTo(pos) < r); }
  /** Enemigo más cercano en [min, r) en una pasada; en empate gana el primero de `foes` (como el sort estable + [0] anterior).
   * Si se pasa `from` (la boca de la torre), solo cuentan los que tengan línea de visión hasta su centro (coberturas sólidas). */
  private nearest(foes: Dummy[], pos: THREE.Vector3, r: number, min = 0, from?: THREE.Vector3) {
    let best: Dummy | undefined, bestSq = Infinity;
    for (const d of foes) {
      const sq = d.group.position.distanceToSquared(pos), dist = Math.sqrt(sq);
      if (dist < r && dist >= min && sq < bestSq && (!from || !segmentBlocked(from, d.center))) { best = d; bestSq = sq; }
    }
    return best;
  }
  private muzzle(pad: Pad, p: Placed, b: Build) { return p.aim ? p.aim.localToWorld(BOCA[b.id] && defensa3d(b.id) ? BOCA[b.id]![(Math.random() * BOCA[b.id]!.length) | 0].clone().multiplyScalar(0.94 + p.level * 0.08) : new THREE.Vector3(0, 0, -0.9)) : pad.pos.clone().setY(1.2); }
  private face(pad: Pad, p: Placed, d: Dummy) { if (p.aim) { const v = d.center.sub(pad.pos); p.aim.rotation.y = Math.atan2(-v.x, -v.z); } }
  /** Potencia de las balizas que alcanzan este punto. */
  private buffAt(p: THREE.Vector3) { let s = 0; for (const x of this.pads) if (x.placed?.b.behavior === "buff" && x.pos.distanceTo(p) < x.placed.b.range[x.placed.level - 1] && x.pos !== p) s += x.placed.b.extra[x.placed.level - 1]; return s; }
}
