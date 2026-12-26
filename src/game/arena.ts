// Arena de oleadas: construye las coberturas de arenagen.ts en la sala de oleadas y las cambia con una animación de
// simulación (las nuevas suben del suelo, las que sobran se hunden, las que se mueven se deslizan). Sin luces nuevas:
// el acento de color es emisivo y se cambia en un solo material compartido.
//
// Encargo «arenas con identidad»: además de las coberturas, el tema monta las tres calles (líneas emisivas en el
// suelo), el atrezo de silueta de los laterales y la pieza central (torre rota, pórtico de hangar o transformador).
// En Supervivencia el evento de la oleada añade escombros, niebla en volumen o una boca de metro, siempre con mallas
// aditivas/translúcidas: ni luces reales ni destellos.
import * as THREE from "three";
import type { ArenaBounds, ArenaCenter, ArenaCover, ArenaDressing, ArenaEvent, ArenaLayout } from "./arenagen";
import { layoutArenaProps, type PropAmbience } from "./props/place";
import { coverMeshes, propGroup } from "./props/mesh";
import type { PropPart } from "./props/catalog";
import { centerParts, coverParts, debris, dressingParts, metroParts, place } from "./arenaparts";
import { Breakables, type Breakable, type BreakHooks, type BreakKind } from "./breakables";
import { rng } from "./raidgen";
import { disposeObject3D, share } from "./dispose";

/** Solo para choques y disparos: no se dibuja. */
const INVISIBLE = share(new THREE.MeshBasicMaterial({ visible: false }));
/** Coberturas de la arena que se rompen a trozos (las de chapa de carga y los armarios aguantan siempre). */
const BREAKS: Partial<Record<ArenaCover["kind"], BreakKind>> = { crate: "crate", wall: "barrier", barrier: "barrier", pillar: "pillar" };

const ORIGIN = new THREE.Vector3();
interface Piece { c: ArenaCover; g: THREE.Group; box: THREE.Box3; state: "rise" | "idle" | "sink" | "move"; t: number; from: THREE.Vector3; to: THREE.Vector3; /** Alta en breakables.ts mientras está quieta. */ brk: Breakable | null }

export class WaveArena {
  layout: ArenaLayout | null = null;
  private pieces = new Map<number, Piece>();
  /** Atrezo de la ambientación alrededor del ruedo (decoración, sin colisión). */
  private propG: THREE.Group | null = null;
  private accent = share(new THREE.MeshStandardMaterial({ color: 0xe07a2a, emissive: 0xe07a2a, emissiveIntensity: 0.9 }));
  private themeGroup: THREE.Group | null = null;
  private themeKey = "";
  private extraColliders: THREE.Box3[] = [];
  private extraShootables: THREE.Object3D[] = [];
  private eventGroup: THREE.Group | null = null;
  /** Desde qué caja y qué malla de `extra…` son del evento (y no del tema). */ private eventAt = { c: 0, s: 0 };
  private fog: THREE.Mesh[] = [];
  private time = 0;
  /** Coberturas que se rompen (breakables.ts). */ readonly breakables: Breakables;
  /** Saltan trozos de una cobertura: polvo, sonido y sacudida en main. */ onBreak: BreakHooks["onBreak"];

  constructor(private scene: THREE.Scene, private colliders: THREE.Box3[], private shootables: THREE.Object3D[], readonly bounds: ArenaBounds) {
    this.breakables = new Breakables({ scene, colliders, shootables, onBreak: (...a) => this.onBreak?.(...a) });
  }

  /** Pone una disposición: con `animate`, las piezas aparecen, se hunden o se deslizan; si no, de golpe. `avoid` = jugador. */
  set(layout: ArenaLayout, animate: boolean, avoid?: THREE.Vector3, mode: PropAmbience = "survival") {
    this.layout = layout;
    // Atrezo del modo (refugio asediado): se recoloca con cada disposición para no pisar coberturas nuevas.
    if (this.propG) { this.scene.remove(this.propG); this.propG = null; }
    const props = layoutArenaProps(mode, this.bounds, rng(layout.seed * 71 + layout.stage * 131), layout.covers, avoid ? [{ x: avoid.x, z: avoid.z, r: 2.2 }] : [], 10);
    if (props.length) { this.propG = propGroup(props, layout.accent); this.scene.add(this.propG); }
    const col = new THREE.Color(layout.accent); this.accent.color.copy(col); this.accent.emissive.copy(col);
    const keep = new Set<number>();
    for (const c of layout.covers) {
      if (avoid && Math.abs(avoid.x - c.x) < c.w / 2 + 1 && Math.abs(avoid.z - c.z) < c.d / 2 + 1) continue; // (no encerrar al jugador)
      keep.add(c.id);
      const p = this.pieces.get(c.id);
      // Rota, hundiéndose o de otra forma (las arenas distintas repiten números: se quedaba el dibujo viejo con la caja nueva): se pone otra
      if (p && (p.brk?.g || p.state === "sink" || p.c.kind !== c.kind || p.c.w !== c.w || p.c.d !== c.d || p.c.h !== c.h || p.g.userData.theme !== layout.theme)) this.remove(p);
      else if (p) { if (p.c.x !== c.x || p.c.z !== c.z) { this.unbreak(p); p.from.copy(p.g.position); p.to.set(c.x, 0, c.z); p.state = animate ? "move" : "idle"; p.t = 0; if (!animate) { p.g.position.copy(p.to); this.fit(p); } } p.c = c; if (p.state === "idle") this.breakable(p); continue; }
      const g = this.build(c, layout); g.position.set(c.x, animate ? -c.h - 0.1 : 0, c.z); this.scene.add(g);
      const box = new THREE.Box3(new THREE.Vector3(c.x - c.w / 2, 0, c.z - c.d / 2), new THREE.Vector3(c.x + c.w / 2, c.h, c.z + c.d / 2));
      this.colliders.push(box); g.traverse((o) => { if ((o as THREE.Mesh).isMesh) this.shootables.push(o); });
      const q: Piece = { c, g, box, state: animate ? "rise" : "idle", t: 0, from: g.position.clone(), to: new THREE.Vector3(c.x, 0, c.z), brk: null };
      this.pieces.set(c.id, q); if (!animate) this.breakable(q);
    }
    for (const [id, p] of this.pieces) if (!keep.has(id)) { if (animate) { p.state = "sink"; p.t = 0; this.drop(p); } else this.remove(p); }
    this.clearEvent();
    this.buildTheme(layout);
    this.buildEvent(layout);
  }

  /** Fuera el evento de escenario (niebla, boca de metro y su sólido) sin tocar la disposición: al salir de
   *  Supervivencia no puede quedarse en la sala (la niebla seguiría derivando y el sólido, de pared invisible). */
  dropEvent() { this.clearEvent(); }

  update(dt: number, player?: THREE.Vector3) {
    this.time += dt; this.breakables.update(dt, player);
    for (const p of [...this.pieces.values()]) {
      if (p.state === "idle") continue;
      p.t += dt; const k = Math.min(1, p.t / 1.1), e = k * k * (3 - 2 * k);
      if (p.state === "rise") p.g.position.y = (-p.c.h - 0.1) * (1 - e);
      else if (p.state === "sink") { p.g.position.y = (-p.c.h - 0.1) * e; if (k >= 1) this.remove(p); continue; }
      else { p.g.position.lerpVectors(p.from, p.to, e); this.fit(p); }
      // Destello del acento mientras la pieza se mueve (la simulación «recompila» la arena)
      this.accent.emissiveIntensity = 0.9 + 1.2 * Math.sin(k * Math.PI);
      if (k >= 1) { p.state = "idle"; p.g.position.y = 0; this.breakable(p); }
    }
    // Niebla: se desplaza despacio y vuelve a entrar por el lado opuesto (sin shaders ni luces)
    for (let i = 0; i < this.fog.length; i++) {
      const m = this.fog[i], dir = i % 2 ? 1 : -1;
      m.position.x += dir * dt * 0.35;
      if (m.position.x > this.bounds.x1 + 6) m.position.x = this.bounds.x0 - 6;
      if (m.position.x < this.bounds.x0 - 6) m.position.x = this.bounds.x1 + 6;
      m.rotation.z += dt * 0.02 * dir;
    }
  }

  private fit(p: Piece) { const c = p.c, x = p.g.position.x, z = p.g.position.z; p.box.min.set(x - c.w / 2, 0, z - c.d / 2); p.box.max.set(x + c.w / 2, c.h, z + c.d / 2); }
  private breakable(p: Piece) {
    const kind = BREAKS[p.c.kind], has = (r: string) => p.g.children.some((m) => m.name === r); if (!kind || p.brk || (kind === "barrier" && !has("concrete") && !has("cloth"))) return; p.g.updateMatrixWorld(true); // (la mampara de acero aguanta)
    p.brk = this.breakables.add(kind, { x: p.c.x, z: p.c.z, w: p.c.w, d: p.c.d, h: p.c.h }, ORIGIN, [p.g], [p.box]); if (p.brk && kind === "crate" && has("wood")) { p.brk.wood = true; p.brk.color.set(0x9a7447); }
  }
  /** Deja de ser rompible (se va a mover o a hundir): si estaba entera, sigue como estaba. */
  private unbreak(p: Piece) { if (p.brk) { if (p.brk.g) for (const o of p.brk.meshes) (o as THREE.Mesh).geometry?.dispose(); this.breakables.drop(p.brk); p.brk = null; if (!this.colliders.includes(p.box)) this.colliders.push(p.box); } }
  /** Quita la colisión enseguida (la pieza que se hunde ya no estorba). */
  private drop(p: Piece) { this.unbreak(p); const i = this.colliders.indexOf(p.box); if (i >= 0) this.colliders.splice(i, 1); p.g.traverse((o) => { o.userData.noBlock = true; }); } // (02/12: la pieza que se hunde tampoco para balas)
  private remove(p: Piece) {
    this.drop(p); this.scene.remove(p.g); this.pieces.delete(p.c.id);
    p.g.traverse((o) => { const i = this.shootables.indexOf(o); if (i >= 0) this.shootables.splice(i, 1); if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
  }

  // ---------- Atrezo del tema (calles, silueta y pieza central) ----------
  private buildTheme(layout: ArenaLayout) {
    const key = `${layout.seed}:${layout.theme}`;
    if (!layout.center || layout.lanes.length === 0) { // (mapa clásico sin tema: nada extra)
      if (this.themeGroup) { this.disposeTheme(); }
      this.themeKey = key; return;
    }
    if (key === this.themeKey && this.themeGroup) return;
    this.disposeTheme(); this.themeKey = key;
    const g = new THREE.Group(); this.scene.add(g); this.themeGroup = g;
    this.buildLanes(g, layout);
    const mid = (this.bounds.x0 + this.bounds.x1) / 2, parts: PropPart[] = [...centerParts(layout.center)];
    for (const d of layout.dressing) { parts.push(...dressingParts(d, mid)); this.solidDressing(g, d); if (d.kind === "hazard") this.hazard(g, d); }
    this.solidCenter(g, layout.center); this.paint(g, parts);
  }

  private buildLanes(g: THREE.Group, layout: ArenaLayout) {
    const z0 = this.bounds.z0 + 9, z1 = this.bounds.z1 - 9, len = z1 - z0;
    const line = new THREE.MeshBasicMaterial({ color: layout.accent, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
    if (layout.pattern && layout.pattern !== "calles") { // (sin calles rectas: un cerco pintado alrededor de la pieza central)
      const c = layout.center!, ring = new THREE.Mesh(new THREE.RingGeometry(7.4, 7.55, 64), line);
      ring.rotation.x = -Math.PI / 2; ring.position.set(c.x, 0.035, c.z); ring.userData.noBlock = true; g.add(ring); return;
    }
    for (const x of layout.lanes) for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, len), line);
      m.position.set(x + sx * 3.1, 0.035, (z0 + z1) / 2); m.userData.noBlock = true; g.add(m);
    }
    // Cruces: el jugador lee tres calles paralelas y los pasos entre ellas.
    for (let z = z0 + 8; z < z1 - 4; z += 17) for (const x of layout.lanes) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.02, 0.08), line);
      m.position.set(x, 0.035, z); m.userData.noBlock = true; g.add(m);
    }
  }

  /** Pinta una lista de piezas: una malla por material (el acento, el de la arena, que late al recompilarse). */
  private paint(g: THREE.Object3D, parts: PropPart[], block = false) {
    for (const m of coverMeshes(parts, this.layout?.accent ?? 0xe07a2a)) {
      const role = m.name; if (role === "accent") m.material = this.accent;
      m.userData.noBlock = !block; m.castShadow = role !== "glass" && role !== "accent" && role !== "glow" && role !== "screen" && role !== "paper"; g.add(m);
    }
  }
  /** Caja de choque de una pieza del atrezo (no se ve: el dibujo va aparte, fundido por material). */
  private solid(g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), INVISIBLE); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); m.updateMatrixWorld(true);
    this.shootables.push(m); this.extraShootables.push(m); const b = new THREE.Box3().setFromObject(m); this.colliders.push(b); this.extraColliders.push(b);
  }
  private solidDressing(g: THREE.Group, d: ArenaDressing) {
    if (d.kind === "facade") this.solid(g, d.w, d.h * 0.58, d.d, d.x, d.h * 0.29, d.z);
    else if (d.kind === "containerstack") this.solid(g, d.w, d.h, d.d, d.x, d.h / 2, d.z);
    else if (d.kind === "pylon") this.solid(g, d.w * 0.8, 0.5, d.d * 0.8, d.x, 0.25, d.z);
    else if (d.kind === "coil") { this.solid(g, d.w, 0.35, d.d, d.x, 0.17, d.z); this.solid(g, d.w * 0.66, 1.25, d.d * 0.66, d.x, 0.92, d.z); } // (la bobina también para: antes se atravesaba)
  }
  /** Bandas de peligro pintadas en el suelo. */
  private hazard(g: THREE.Group, d: ArenaDressing) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xd9a02a, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(d.w / 10, 0.01, d.d), mat); m.position.set(d.x - d.w / 2 + (i + 0.5) * (d.w / 8), d.y, d.z); m.userData.noBlock = true; g.add(m); }
  }
  private solidCenter(g: THREE.Group, c: ArenaCenter) {
    if (c.kind === "tower") {
      this.solid(g, c.w + 0.8, 0.5, c.d + 0.8, c.x, 0.25, c.z);
      this.solid(g, c.w * 0.78, c.h * 0.6, c.d * 0.78, c.x, c.h * 0.3, c.z);
      this.solid(g, c.w * 0.5, c.h * 0.34, c.d * 0.55, c.x + c.w * 0.14, c.h * 0.77, c.z - c.d * 0.06);
    } else if (c.kind === "gantry") {
      for (const sx of [-1, 1]) this.solid(g, 0.9, c.h, 0.9, c.x + sx * (c.w / 2 - 0.6), c.h / 2, c.z);
      this.solid(g, 2.6, 1.2, 1.6, c.x, 0.6, c.z); this.solid(g, 1.6, 1.1, 1.4, c.x, 1.75, c.z);
    } else {
      this.solid(g, c.w, 0.6, c.d, c.x, 0.3, c.z);
      for (let i = -1; i <= 1; i++) this.solid(g, 1.9, 2.6, 1.9, c.x + i * 1.75, 1.9, c.z);
    }
  }

  private disposeTheme() {
    if (this.themeGroup) { disposeObject3D(this.themeGroup); this.themeGroup = null; }
    this.dropExtras(0, 0);
  }

  /** Fuera las cajas y mallas sueltas apuntadas desde esas posiciones (todas, o solo las del evento). */
  private dropExtras(c: number, s: number) {
    for (const b of this.extraColliders.splice(c)) { const i = this.colliders.indexOf(b); if (i >= 0) this.colliders.splice(i, 1); }
    for (const o of this.extraShootables.splice(s)) { const i = this.shootables.indexOf(o); if (i >= 0) this.shootables.splice(i, 1); }
  }

  // ---------- Evento de escenario (solo Supervivencia) ----------
  /** Quita el evento anterior con sus colisiones (antes de tocar el tema: van detrás de las suyas). */
  private clearEvent() {
    if (!this.eventGroup) return;
    disposeObject3D(this.eventGroup); this.eventGroup = null; this.fog = [];
    this.dropExtras(this.eventAt.c, this.eventAt.s);
  }
  private buildEvent(layout: ArenaLayout) {
    this.eventAt = { c: this.extraColliders.length, s: this.extraShootables.length };
    const e = layout.event; if (!e) return;
    const g = new THREE.Group(); this.scene.add(g); this.eventGroup = g;
    if (e.kind === "collapse") this.buildCollapse(g, e);
    else if (e.kind === "fog") this.buildFog(g, e);
    else this.buildMetro(g, e);
  }

  private buildCollapse(g: THREE.Group, e: ArenaEvent) {
    const dust = new THREE.MeshBasicMaterial({ color: 0x9a8f82, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    this.paint(g, place(debris(Math.min(6, e.w), Math.min(6, e.d), 30, e.x + e.z, 1), e.x, 0, e.z));
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(e.w * 0.9, 2.2), dust);
      p.position.set(e.x, 0.9 + i * 0.7, e.z); p.rotation.x = -Math.PI / 2 + i * 0.25; p.userData.noBlock = true; g.add(p);
    }
  }

  private buildFog(g: THREE.Group, e: ArenaEvent) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xc8d2da, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(17 + (i % 3) * 5, 7.5), mat.clone());
      m.position.set(e.x + ((i * 37) % 36) - 18, 1.5 + (i % 4) * 0.9, e.z + ((i * 53) % 44) - 22);
      m.rotation.y = (i % 6) * 0.5; m.userData.noBlock = true; g.add(m); this.fog.push(m);
    }
    const floorMat = new THREE.MeshBasicMaterial({ color: 0xcfd8de, transparent: true, opacity: 0.09, depthWrite: false });
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(8 + i * 1.6, 24).rotateX(-Math.PI / 2), floorMat);
      d.position.set(e.x + (i - 2.5) * 8, 0.05 + i * 0.01, e.z + (i % 2 ? 9 : -9)); d.userData.noBlock = true; g.add(d);
    }
  }

  private buildMetro(g: THREE.Group, e: ArenaEvent) {
    const mid = (this.bounds.x0 + this.bounds.x1) / 2, side = e.x < mid ? -1 : 1, wallX = side < 0 ? this.bounds.x0 + 1.1 : this.bounds.x1 - 1.1;
    this.paint(g, place(metroParts(e.d), wallX, 0, e.z, side < 0 ? 0 : Math.PI)); this.solid(g, 4.2, 0.3, e.d, wallX - side * 2.8, 0.15, e.z);
  }

  /** Cobertura con su base en el origen: una malla por material, y todas paran las balas (también cuando se rompe). */
  private build(c: ArenaCover, layout: ArenaLayout) {
    const g = new THREE.Group(); g.userData.theme = layout.theme; this.paint(g, coverParts(c, layout.theme ?? null), true);
    return g;
  }
}
