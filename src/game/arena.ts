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
import { propGroup } from "./props/mesh";
import { rng } from "./raidgen";
import { disposeObject3D, share } from "./dispose";

interface Piece { c: ArenaCover; g: THREE.Group; box: THREE.Box3; state: "rise" | "idle" | "sink" | "move"; t: number; from: THREE.Vector3; to: THREE.Vector3 }

export class WaveArena {
  layout: ArenaLayout | null = null;
  private pieces = new Map<number, Piece>();
  /** Atrezo de la ambientación alrededor del ruedo (decoración, sin colisión). */
  private propG: THREE.Group | null = null;
  private accent = share(new THREE.MeshStandardMaterial({ color: 0xe07a2a, emissive: 0xe07a2a, emissiveIntensity: 0.9 }));
  private mats = {
    crate: new THREE.MeshStandardMaterial({ color: 0x4a525c, metalness: 0.5, roughness: 0.55 }),
    wall: new THREE.MeshStandardMaterial({ color: 0xb4b9bf, roughness: 0.85 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1f2329, metalness: 0.5, roughness: 0.5 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x3b424a, metalness: 0.65, roughness: 0.42 }),
    rust: new THREE.MeshStandardMaterial({ color: 0x6b4a35, metalness: 0.35, roughness: 0.82 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x6a6e73, roughness: 0.94 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x101820, emissive: 0x24323c, emissiveIntensity: 0.35, roughness: 0.4 }),
  };
  private themeGroup: THREE.Group | null = null;
  private themeKey = "";
  private extraColliders: THREE.Box3[] = [];
  private extraShootables: THREE.Object3D[] = [];
  private eventGroup: THREE.Group | null = null;
  /** Desde qué caja y qué malla de `extra…` son del evento (y no del tema). */ private eventAt = { c: 0, s: 0 };
  private fog: THREE.Mesh[] = [];
  private time = 0;

  constructor(private scene: THREE.Scene, private colliders: THREE.Box3[], private shootables: THREE.Object3D[], readonly bounds: ArenaBounds) { for (const m of Object.values(this.mats)) share(m); } // (los de la arena se reutilizan siempre)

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
      if (p) { if (p.c.x !== c.x || p.c.z !== c.z) { p.from.copy(p.g.position); p.to.set(c.x, 0, c.z); p.state = animate ? "move" : "idle"; p.t = 0; if (!animate) { p.g.position.copy(p.to); this.fit(p); } } p.c = c; continue; }
      const g = this.build(c); g.position.set(c.x, animate ? -c.h - 0.1 : 0, c.z); this.scene.add(g);
      const box = new THREE.Box3(new THREE.Vector3(c.x - c.w / 2, 0, c.z - c.d / 2), new THREE.Vector3(c.x + c.w / 2, c.h, c.z + c.d / 2));
      this.colliders.push(box); g.traverse((o) => { if ((o as THREE.Mesh).isMesh) this.shootables.push(o); });
      this.pieces.set(c.id, { c, g, box, state: animate ? "rise" : "idle", t: 0, from: g.position.clone(), to: new THREE.Vector3(c.x, 0, c.z) });
    }
    for (const [id, p] of this.pieces) if (!keep.has(id)) { if (animate) { p.state = "sink"; p.t = 0; this.drop(p); } else this.remove(p); }
    this.clearEvent();
    this.buildTheme(layout);
    this.buildEvent(layout);
  }

  update(dt: number) {
    this.time += dt;
    for (const p of [...this.pieces.values()]) {
      if (p.state === "idle") continue;
      p.t += dt; const k = Math.min(1, p.t / 1.1), e = k * k * (3 - 2 * k);
      if (p.state === "rise") p.g.position.y = (-p.c.h - 0.1) * (1 - e);
      else if (p.state === "sink") { p.g.position.y = (-p.c.h - 0.1) * e; if (k >= 1) this.remove(p); continue; }
      else { p.g.position.lerpVectors(p.from, p.to, e); this.fit(p); }
      // Destello del acento mientras la pieza se mueve (la simulación «recompila» la arena)
      this.accent.emissiveIntensity = 0.9 + 1.2 * Math.sin(k * Math.PI);
      if (k >= 1) { p.state = "idle"; p.g.position.y = 0; }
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
  /** Quita la colisión enseguida (la pieza que se hunde ya no estorba). */
  private drop(p: Piece) { const i = this.colliders.indexOf(p.box); if (i >= 0) this.colliders.splice(i, 1); p.g.traverse((o) => { o.userData.noBlock = true; }); } // (02/12: la pieza que se hunde tampoco para balas)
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
    for (const d of layout.dressing) this.buildDressing(g, d);
    this.buildCenter(g, layout.center);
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

  /** Caja sólida del atrezo: registra colisión si toca (`solid`). */
  private box(g: THREE.Group, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, solid = false, ry = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true;
    if (!solid) m.userData.noBlock = true;
    g.add(m); this.shootables.push(m); this.extraShootables.push(m);
    if (solid) { const b = new THREE.Box3().setFromObject(m); this.colliders.push(b); this.extraColliders.push(b); }
    return m;
  }

  private cyl(g: THREE.Group, rt: number, rb: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 12, solid = false) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
    if (!solid) m.userData.noBlock = true;
    g.add(m); this.shootables.push(m); this.extraShootables.push(m);
    if (solid) { const b = new THREE.Box3().setFromObject(m); this.colliders.push(b); this.extraColliders.push(b); }
    return m;
  }

  private buildDressing(g: THREE.Group, d: ArenaDressing) {
    const M = this.mats, inward = d.x < (this.bounds.x0 + this.bounds.x1) / 2 ? 1 : -1;
    if (d.kind === "facade") {
      const lower = d.h * 0.58, seg = d.d / 3;
      this.box(g, d.w, lower, d.d, M.concrete, d.x, lower / 2, d.z, true);
      for (let i = 0; i < 3; i++) this.box(g, d.w * 0.8, d.h * (0.22 + ((i * 37) % 13) / 40), seg * 0.9, M.concrete, d.x, lower + d.h * 0.11, d.z - d.d / 2 + seg * (i + 0.5));
      for (let fy = 0; fy < 2; fy++) for (let i = 0; i < 3; i++) this.box(g, 0.06, 0.7, seg * 0.55, M.glass, d.x + inward * (d.w / 2 + 0.03), 1.4 + fy * 1.8, d.z - d.d / 2 + seg * (i + 0.5));
    } else if (d.kind === "containerstack") {
      this.box(g, d.w, d.h, d.d, M.rust, d.x, d.h / 2, d.z, true);
      for (let i = -3; i <= 3; i++) this.box(g, d.w + 0.06, 0.07, 0.08, M.dark, d.x, d.h * 0.55, d.z + i * (d.d / 7.4));
      this.box(g, d.w + 0.04, 0.16, d.d + 0.04, this.accent, d.x, d.h - 0.2, d.z);
    } else if (d.kind === "rubble") {
      for (let i = 0; i < 5; i++) {
        const w = 0.4 + ((i * 53) % 9) / 10, hh = 0.2 + ((i * 29) % 5) / 12;
        this.box(g, w, hh, w, M.concrete, d.x + ((i * 17) % 7) / 3 - 1, hh / 2, d.z + ((i * 31) % 7) / 3 - 1, false, i * 0.6);
      }
    } else if (d.kind === "truss") {
      this.box(g, d.w, 0.35, 0.35, M.metal, d.x, d.y, d.z);
      this.box(g, d.w, 0.18, 0.18, M.metal, d.x, d.y + 0.55, d.z);
      for (let i = 0; i < 8; i++) this.box(g, 0.14, 0.85, 0.14, M.metal, d.x - d.w / 2 + (i + 0.5) * (d.w / 8), d.y + 0.27, d.z, false, 0.5);
    } else if (d.kind === "pylon") {
      this.box(g, d.w * 0.8, 0.5, d.d * 0.8, M.dark, d.x, 0.25, d.z, true);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box(g, 0.16, d.h, 0.16, M.metal, d.x + sx * 0.6, d.h / 2, d.z + sz * 0.6);
      for (let y = 1.8; y < d.h; y += 1.8) this.box(g, 1.5, 0.1, 1.5, M.metal, d.x, y, d.z);
      this.box(g, 2.2, 0.12, 0.12, this.accent, d.x, d.h - 0.4, d.z);
    } else if (d.kind === "cable") {
      this.box(g, d.w, d.h, d.d, M.dark, d.x, d.y, d.z);
    } else if (d.kind === "coil") {
      this.box(g, d.w, 0.35, d.d, M.dark, d.x, 0.17, d.z, true);
      for (let i = 0; i < 3; i++) this.cyl(g, d.w * 0.3, d.w * 0.33, 0.32, M.rust, d.x, 0.55 + i * 0.38, d.z, 12);
      for (let i = 0; i < 5; i++) this.box(g, d.w * 0.85, 0.05, 0.08, this.accent, d.x, 0.35 + i * 0.28, d.z + d.d * 0.28);
    } else if (d.kind === "hazard") {
      const mat = new THREE.MeshBasicMaterial({ color: 0xd9a02a, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
      for (let i = 0; i < 8; i++) this.box(g, d.w / 10, 0.01, d.d, mat, d.x - d.w / 2 + (i + 0.5) * (d.w / 8), d.y, d.z, false);
    }
  }

  private buildCenter(g: THREE.Group, c: ArenaCenter) {
    const M = this.mats;
    if (c.kind === "tower") {
      this.box(g, c.w + 0.8, 0.5, c.d + 0.8, M.dark, c.x, 0.25, c.z, true);
      this.box(g, c.w * 0.78, c.h * 0.6, c.d * 0.78, M.concrete, c.x, c.h * 0.3, c.z, true);
      this.box(g, c.w * 0.5, c.h * 0.34, c.d * 0.55, M.concrete, c.x + c.w * 0.14, c.h * 0.77, c.z - c.d * 0.06, true, 0.08);
      for (let fy = 0; fy < 4; fy++) this.box(g, c.w * 0.66, 0.22, 0.08, M.glass, c.x, 1.3 + fy * 1.05, c.z + c.d * 0.4);
      this.box(g, c.w * 0.5, 0.12, 0.14, this.accent, c.x, c.h * 0.62, c.z + c.d * 0.41);
      for (let i = 0; i < 7; i++) this.box(g, 0.5 + (i % 3) * 0.2, 0.25, 0.5, M.concrete, c.x - c.w / 2 + i * 1.0, 0.13, c.z + c.d / 2 + 0.5 + (i % 2) * 0.6, false, i * 0.5);
    } else if (c.kind === "gantry") {
      for (const sx of [-1, 1]) this.box(g, 0.9, c.h, 0.9, M.metal, c.x + sx * (c.w / 2 - 0.6), c.h / 2, c.z, true);
      this.box(g, c.w, 0.7, 1.2, M.metal, c.x, c.h - 0.4, c.z);
      this.box(g, c.w, 0.12, 1.24, this.accent, c.x, c.h - 0.8, c.z);
      this.box(g, 0.16, 3.0, 0.16, M.dark, c.x, c.h - 2.0, c.z);
      this.box(g, 0.7, 0.7, 0.7, M.rust, c.x, c.h - 3.5, c.z);
      this.box(g, 2.6, 1.2, 1.6, M.rust, c.x, 0.6, c.z, true);
      this.box(g, 1.6, 1.1, 1.4, M.crate, c.x, 1.75, c.z, true);
      this.box(g, 2.7, 0.1, 1.7, this.accent, c.x, 1.3, c.z);
    } else {
      this.box(g, c.w, 0.6, c.d, M.dark, c.x, 0.3, c.z, true);
      for (let i = -1; i <= 1; i++) {
        this.cyl(g, 0.95, 1.05, 2.6, M.rust, c.x + i * 1.75, 1.9, c.z, 14, true);
        for (let k = 0; k < 5; k++) this.cyl(g, 1.06, 1.06, 0.08, this.accent, c.x + i * 1.75, 1.0 + k * 0.45, c.z, 14);
      }
      for (let i = 0; i < 3; i++) this.box(g, 0.5, 1.4, 0.5, M.metal, c.x - 2.2 + i * 2.2, 1.3, c.z - c.d * 0.34);
      this.box(g, c.w + 1.2, 0.4, 0.3, M.metal, c.x, c.h - 0.5, c.z);
      this.box(g, 0.16, 3.2, 0.16, M.metal, c.x + c.w / 2 - 0.5, c.h - 1.5, c.z + c.d / 2 - 0.5);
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
    const M = this.mats, dust = new THREE.MeshBasicMaterial({ color: 0x9a8f82, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 12; i++) {
      const w = 0.6 + ((i * 47) % 13) / 10, hh = 0.25 + ((i * 31) % 9) / 14;
      this.box(g, w, hh, w * 0.8, M.concrete, e.x + (((i * 17) % 15) / 3 - 2.4), hh / 2, e.z + (((i * 23) % 19) / 4 - 2.2), false, i * 0.7);
    }
    for (let i = 0; i < 4; i++) this.box(g, 2.2, 0.22, 1.2, M.concrete, e.x + i * 1.3 - 2, 0.4 + (i % 2) * 0.5, e.z - 1.5 + i * 0.9, false, 0.25 + i * 0.3);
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
    const M = this.mats, mid = (this.bounds.x0 + this.bounds.x1) / 2, side = e.x < mid ? -1 : 1;
    const wallX = side < 0 ? this.bounds.x0 + 1.1 : this.bounds.x1 - 1.1, inward = -side;
    const rail = new THREE.MeshBasicMaterial({ color: 0xa070ff, transparent: true, opacity: 0.85, toneMapped: false });
    const voidMat = new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 1 });
    // Boca: hueco oscuro en la pared, dintel y jambas (marco, no una pared delante).
    this.box(g, 0.6, 4.4, e.d * 0.7, voidMat, wallX, 2.2, e.z);
    this.box(g, 1.1, 0.9, e.d * 0.78, M.concrete, wallX + inward * 0.5, 4.45, e.z);
    for (const sz of [-1, 1]) this.box(g, 1.1, 4.6, 0.8, M.concrete, wallX + inward * 0.5, 2.3, e.z + sz * (e.d * 0.36));
    // Franjas de acento en el marco (lectura inmediata desde lejos).
    this.box(g, 0.12, 0.22, e.d * 0.72, rail, wallX + inward * 0.1, 3.92, e.z);
    for (const sz of [-1, 1]) this.box(g, 0.12, 4.2, 0.2, rail, wallX + inward * 0.1, 2.1, e.z + sz * (e.d * 0.35));
    this.box(g, 1.7, 0.2, e.d * 0.74, rail, wallX + inward * 0.9, 4.95, e.z);
    // Andén, escalones, vías y túnel.
    this.box(g, 4.2, 0.3, e.d, M.concrete, wallX + inward * 2.8, 0.15, e.z, true);
    for (let i = 0; i < 3; i++) this.box(g, 3.0 - i * 0.4, 0.2, e.d * 0.5, M.concrete, wallX + inward * (1.4 + i * 0.7), 0.1 + i * 0.14, e.z, false);
    this.box(g, 3.6, 0.12, e.d * 0.64, M.dark, wallX + inward * 1.8, 0.18, e.z);
    for (const sz of [-1, 1]) this.box(g, 2.8, 0.08, 0.12, M.metal, wallX + inward * 2.6, 0.34, e.z + sz * 1.1);
    this.box(g, 0.12, 0.05, e.d * 0.95, rail, wallX + inward * 4.9, 0.06, e.z);
  }

  /** Malla de cada tipo de cobertura (estilo de simulación: volúmenes limpios y franjas de acento). */
  private build(c: ArenaCover) {
    const g = new THREE.Group(), M = this.mats;
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; geo.computeBoundingBox(); const bb = geo.boundingBox!; if (bb.max.y - bb.min.y <= 0.12) m.userData.noBlock = true; g.add(m); return m; }; // (02/12: franjas y placas finas no paran las balas)
    const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    if (c.kind === "crate") { add(B(c.w, c.h, c.d), M.crate, 0, c.h / 2, 0); add(B(c.w + 0.03, 0.08, c.d + 0.03), this.accent, 0, c.h * 0.72, 0); add(B(c.w * 0.8, 0.04, c.d * 0.8), M.dark, 0, c.h + 0.02, 0); }
    else if (c.kind === "wall") { add(B(c.w, c.h, c.d), M.wall, 0, c.h / 2, 0); add(B(c.w + 0.03, 0.1, c.d + 0.03), this.accent, 0, c.h - 0.05, 0); add(B(c.w + 0.02, 0.18, c.d + 0.02), M.dark, 0, 0.09, 0); }
    else if (c.kind === "pillar") { add(new THREE.CylinderGeometry(c.w / 2, c.w / 2 + 0.05, c.h, 14), M.wall, 0, c.h / 2, 0); add(new THREE.CylinderGeometry(c.w / 2 + 0.06, c.w / 2 + 0.06, 0.12, 14), this.accent, 0, 1.2, 0); add(B(c.w + 0.3, 0.22, c.d + 0.3), M.dark, 0, 0.11, 0); }
    else if (c.kind === "barrier") { add(B(c.w, c.h, c.d), M.crate, 0, c.h / 2, 0); add(B(c.w + 0.03, 0.06, c.d + 0.03), this.accent, 0, c.h + 0.01, 0); }
    else if (c.kind === "container") {
      add(B(c.w, c.h, c.d), M.rust, 0, c.h / 2, 0);
      for (let i = -1; i <= 1; i++) add(B(c.w + 0.04, 0.1, 0.06), M.dark, 0, c.h * (0.35 + (i + 1) * 0.2), c.d / 2 + 0.02);
      add(B(c.w + 0.05, 0.14, c.d + 0.05), this.accent, 0, c.h - 0.18, 0);
    }
    else { add(B(c.w, c.h, c.d), M.dark, 0, c.h / 2, 0); add(B(c.w * 0.5, c.h * 0.7, c.d + 0.02), this.accent, 0, c.h * 0.45, 0); add(B(c.w + 0.1, 0.1, c.d + 0.1), this.accent, 0, c.h + 0.05, 0); }
    return g;
  }
}
