// Cacería del clon (contenido 03/12, punto 3, opción A): distrito de ciudad procedural de noche, a lo Blade Runner pero
// con diseño propio, y un clon del jugador (su arma, su gancho y una súper) que le caza mientras él lo caza.
//  - Geometría y grafo: districtgen.ts (puro). Cerebro del clon: cloneai.ts (puro). Aquí, la escena y el bucle.
//  - Sin luces nuevas: emisivos, niebla, aditivos y reflejos falsos (charcos y destellos en el suelo). Mientras dura la
//    cacería se bajan las luces globales que ya hay (hemisférica y principal) y se ponen niebla y fondo de la ciudad;
//    al acabar se restaura todo.
//  - Terminales: mantén la tecla de usar 1,5 s dentro del anillo y revela al clon 8 s (y le da tu posición). El
//    progreso se ve grande en pantalla (anillo + "MANTÉN [tecla]"). Extracción: 3 s en su anillo.
//  - El clon es un enemigo normal para las armas (hitboxes, barra, muerte y ragdoll del Dummy), pero sin persecución
//    propia: su posición, altura (tejados), giro y paso los pone este módulo cada fotograma.
import { LumBatch } from "./lummesh";
import { SKIES, Sky, skyOwner } from "./sky";
import { settings } from "./settings";
import * as THREE from "three";
import { HUMANOID_FOR_KIND } from "./enemymodels";
import { KINDS, type Dummy } from "./dummies";
import { CLONE, CloneBrain, cloneHealth, cloneHitChance, cloneWeapon } from "./cloneai";
import { extractProgress, holdFraction, holdProgress, termPhase, type HuntUi } from "./huntterm";
import { DISTRICT, HOLO_ADS, NEON, SIGN_TEXTS, type District, generateDistrict, insideBuilding, roofAt } from "./districtgen";
import { mergeStatic } from "./merge";
import { segmentBlocked } from "./projblock";
import { rng } from "./raidgen";
import { layoutFaceProps } from "./props/place";
import { propGroup } from "./props/mesh";

export const HUNT_ORIGIN = new THREE.Vector3(-1200, 0, 0);
export const HUNT = {
  /** Niebla (inicio y fin, m), color de la niebla y del cielo. */ fogNear: 10, fogFar: 80, fog: 0x0b1c24, sky: 0x07121a,
  /** Luces globales durante la cacería (multiplicador) y su tinte. */ lightK: 0.22, camLightK: 0.4, tint: 0x6f9ab8,
  /** Terminal: radio del anillo, segundos dentro y segundos de revelado. */ termR: 2.2, termHold: 1.5, reveal: 8,
  /** Extracción: radio y segundos dentro. */ exR: 3, exHold: 3,
  /** Clon: velocidad al andar, de lado y con el gancho (m/s); gravedad. */ walk: 5.2, strafe: 3, zip: 22, gravity: 18,
  /** Lluvia: gotas (alto / bajo rendimiento) y caja alrededor de la cámara. */ rain: 1400, rainLow: 700, rainR: 32, rainH: 24,
} as const;
/** Colores del anillo de terminal (cian libre → verde al hackear → verde cerrado). Sin luces nuevas ni destellos. */
const TERM_COLORS = { idle: 0x36e0ff, run: 0x6ef0b0, done: 0x57e08a } as const;
const _tcRun = new THREE.Color(TERM_COLORS.run); // (scratch: evita un Color nuevo por fotograma y por terminal)

export interface HuntHooks {
  colliders: THREE.Box3[]; shootables: THREE.Object3D[];
  spawn(kind: string, pos: THREE.Vector3): Dummy;
  player(): { pos: THREE.Vector3; eye: THREE.Vector3; vel: THREE.Vector3; grounded: boolean };
  /** Arma del jugador que copia el clon. */ weapon(): { dano: number; cadencia: number; type: string; pellets: number } | null;
  hurt(dmg: number, from: THREE.Vector3): void;
  tracer(a: THREE.Vector3, b: THREE.Vector3, color: string): void;
  shotSound(at: THREE.Vector3, type: string): void;
  toast(msg: string): void;
  t(key: string, v?: Record<string, string | number>): string;
  onWin(): void; onExtract(): void;
  /** Un terminal acaba de hackearse (sonido de confirmación; sin flashes). */
  onHack?(): void;
  /** Bajo rendimiento (menos lluvia y vapor). */ low: boolean;
}

// ---------- Texturas de lienzo ----------
function canvas(w: number, h: number) { const c = document.createElement("canvas"); c.width = w; c.height = h; return { c, g: c.getContext("2d")! }; }
function tex(c: HTMLCanvasElement, repeat = false) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
/** Fachada: 8 × 8 ventanas por tesela (20,8 × 25,6 m). Devuelve el color y el emisivo (solo las ventanas encendidas). */
function facade(seed: number, lit: number[], pLit: number, fine = false) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const N = fine ? 16 : 8, C = 256 / N, a = canvas(256, 256), e = canvas(256, 256);
  a.g.fillStyle = "#151b21"; a.g.fillRect(0, 0, 256, 256); e.g.fillStyle = "#000"; e.g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i * C + C * 0.2, y = j * C + C * 0.22, w = C * 0.6, h = C * 0.5;
    a.g.fillStyle = "#0a0f14"; a.g.fillRect(x, y, w, h);
    if (rnd() < pLit) { const col = hex(lit[Math.floor(rnd() * lit.length)]); a.g.fillStyle = col; a.g.fillRect(x, y, w, h); e.g.fillStyle = col; e.g.globalAlpha = 0.45 + rnd() * 0.55; e.g.fillRect(x, y, w, h); e.g.globalAlpha = 1; }
    if (!fine && rnd() < 0.25) { a.g.fillStyle = "#1d252d"; a.g.fillRect(i * C, j * C + C - 3, C, 3); } // (cornisas)
  }
  return { map: tex(a.c, true), em: tex(e.c, true) };
}
/** Rótulo de neón: texto en el color sobre fondo oscuro (horizontal o vertical). */
function signTex(text: string, color: number, vertical: boolean) {
  const { c, g } = vertical ? canvas(64, 256) : canvas(256, 64);
  g.fillStyle = "#05080b"; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = hex(color); g.lineWidth = 3; g.strokeRect(4, 4, c.width - 8, c.height - 8);
  g.fillStyle = hex(color); g.textAlign = "center"; g.textBaseline = "middle";
  if (vertical) { g.font = "bold 30px monospace"; const ch = [...text.replace(/[·\s]/g, "")].slice(0, 7); ch.forEach((k, i) => g.fillText(k, 32, 24 + i * (208 / Math.max(1, ch.length - 1 || 1)))); }
  else { g.font = `bold ${text.length > 9 ? 30 : 38}px monospace`; g.fillText(text, 128, 34); }
  return tex(c);
}
/** Anuncio holográfico: logotipo, una forma y líneas de barrido. */
function holoTex(text: string, color: number, kind: number) {
  const { c, g } = canvas(256, 512), col = hex(color);
  g.clearRect(0, 0, 256, 512); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 6;
  if (kind % 3 === 0) { g.beginPath(); g.arc(128, 190, 90, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(128, 190, 50, 0, Math.PI * 2); g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; }
  else if (kind % 3 === 1) { g.beginPath(); g.ellipse(128, 170, 62, 84, 0, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(66, 330); g.quadraticCurveTo(128, 240, 190, 330); g.stroke(); g.fillRect(100, 150, 16, 8); g.fillRect(142, 150, 16, 8); } // (cara)
  else { for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40, 120 + i * 40); g.bezierCurveTo(100, 80 + i * 40, 160, 160 + i * 40, 220, 120 + i * 40); g.stroke(); } }
  g.font = "bold 48px monospace"; g.textAlign = "center"; g.fillText(text, 128, 420);
  g.globalAlpha = 0.25; for (let y = 0; y < 512; y += 6) g.fillRect(0, y, 256, 2); g.globalAlpha = 1;
  return tex(c);
}
/** Mancha redonda suave (vapor y destellos en el suelo). */
function blobTex() { const { c, g } = canvas(64, 64); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

const noHook = (o: THREE.Object3D) => { o.traverse((x) => { x.userData.noHook = true; }); return o; };

export class CloneHunt {
  active = false;
  d: District | null = null;
  private group = new THREE.Group(); private fx = new THREE.Group();
  private boxes: THREE.Box3[] = []; private shoot: THREE.Object3D[] = [];
  private sky: Sky | null = null;
  private saved: { fog: THREE.Scene["fog"]; bg: THREE.Color | THREE.Texture | null; lights: { l: THREE.Light; i: number; c: THREE.Color; g?: THREE.Color }[] } | null = null;
  // Animados
  private signs: { m: THREE.Mesh; halo: THREE.Mesh; t: number; flicker: boolean }[] = [];
  private holos: { m: THREE.Mesh; scan: THREE.Mesh; base: THREE.Vector3; t: number; glitch: number }[] = [];
  private rain: { mesh: THREE.LineSegments; pos: Float32Array; n: number } | null = null;
  private steam: { i: number; v: THREE.Vector3; t: number; life: number }[] = []; private steamMesh: THREE.InstancedMesh | null = null;
  private terms: { at: THREE.Vector3; ring: THREE.Mesh; beam: THREE.Mesh; screen: THREE.MeshBasicMaterial; t: number; used: boolean }[] = [];
  private exit: { at: THREE.Vector3; ring: THREE.Mesh; t: number } | null = null;
  // Clon
  clone: Dummy | null = null; brain: CloneBrain | null = null;
  private cl = { y: 0, vy: 0, zip: null as THREE.Vector3 | null, fireCd: 1, hp0: 0, max: 1, tinted: false, losT: 0, sees: false, rope: null as THREE.Line | null, revealT: 0, shot: false };
  private mark: THREE.Mesh | null = null;
  private weapon = { rate: 3, dmg: 10, type: "rifle" };
  // Estado del "ordenador" que ve el HUD (null = nada activo) y ventana que deja el "completado" un instante.
  private ui: HuntUi | null = null; private uiHold = 0;

  constructor(private scene: THREE.Scene, private hooks: HuntHooks) {}

  /** Monta el distrito y el clon. Devuelve dónde aparece el jugador. */
  start(seed: number): { pos: THREE.Vector3; yaw: number } {
    if (this.active) this.end();
    const d = (this.d = generateDistrict(seed));
    this.group = new THREE.Group(); this.group.position.copy(HUNT_ORIGIN); this.fx = new THREE.Group(); this.fx.position.copy(HUNT_ORIGIN);
    this.scene.add(this.group, this.fx);
    this.build(d);
    this.atmosphere(true);
    this.spawnClone(d);
    this.active = true;
    const p = d.spawn.player;
    return { pos: new THREE.Vector3(p.x, 0, p.z).add(HUNT_ORIGIN), yaw: d.spawn.yaw };
  }

  /** ¿El punto está dentro del distrito? (para el botín y el resumen). */
  contains(p: THREE.Vector3) { return Math.abs(p.x - HUNT_ORIGIN.x) < DISTRICT.size / 2 + 5 && Math.abs(p.z - HUNT_ORIGIN.z) < DISTRICT.size / 2 + 5; }

  end() {
    if (!this.active && !this.d) return;
    this.active = false;
    for (const b of this.boxes) { const i = this.hooks.colliders.indexOf(b); if (i >= 0) this.hooks.colliders.splice(i, 1); }
    for (const o of this.shoot) { const i = this.hooks.shootables.indexOf(o); if (i >= 0) this.hooks.shootables.splice(i, 1); }
    this.boxes = []; this.shoot = [];
    const dispose = (root: THREE.Object3D) => root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.geometry) return; m.geometry.dispose();
      for (const mt of Array.isArray(m.material) ? m.material : [m.material]) { const s = mt as THREE.MeshStandardMaterial; s.map?.dispose(); s.emissiveMap?.dispose(); s.dispose(); }
    });
    this.scene.remove(this.group, this.fx); dispose(this.group); dispose(this.fx);
    if (this.clone) this.clone.group.visible = false; // (el gestor de enemigos lo retira al pararse)
    if (this.mark) { this.scene.remove(this.mark); this.mark = null; }
    if (this.cl.rope) { this.scene.remove(this.cl.rope); this.cl.rope = null; }
    this.clone = null; this.brain = null; this.d = null;
    this.signs = []; this.holos = []; this.rain = null; this.rainOn = false; this.steam = []; this.steamMesh = null; this.terms = []; this.exit = null;
    this.ui = null; this.uiHold = 0;
    this.atmosphere(false);
  }

  /** El jugador ha disparado (el clon lo oye si está cerca). */
  noteShot() { this.cl.shot = true; }

  // ---------- Escena ----------
  private build(d: District) {
    const S = d.size, g = this.group, fx = this.fx;
    // (materiales compartidos por parámetros: así la fusión junta todas las piezas iguales en una llamada de dibujo;
    //  lo que cambia por separado —pantallas, anillos y haces de los terminales— pide uno propio con `own`)
    const cache = new Map<string, THREE.Material>();
    const std = (color: number, rough: number, metal = 0.2) => {
      const k = `s${color}|${rough}|${metal}`;
      return (cache.get(k) ?? cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.08, userData: { envBoost: 0.15 } })).get(k)!) as THREE.MeshStandardMaterial;
    };
    const basic = (color: number, opts: THREE.MeshBasicMaterialParameters = {}, own = false) => {
      if (own) return new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
      const k = `b${color}|${JSON.stringify(opts, (key, v) => (key === "map" ? (v as THREE.Texture).uuid : v))}`;
      return (cache.get(k) ?? cache.set(k, new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts })).get(k)!) as THREE.MeshBasicMaterial;
    };
    const skip = new Set<THREE.Object3D>();
    const add = (m: THREE.Object3D, parent: THREE.Object3D = g) => { parent.add(m); return m; };
    const collide = (x: number, y: number, z: number, w: number, h: number, dd: number) => {
      const b = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - dd / 2), new THREE.Vector3(x + w / 2, y + h, z + dd / 2)).translate(HUNT_ORIGIN);
      this.boxes.push(b); this.hooks.colliders.push(b);
    };
    // Suelo mojado (asfalto) y aceras
    const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(S + 40, S + 40), std(0x0d1317, 0.42, 0.55))) as THREE.Mesh;
    ground.rotation.x = -Math.PI / 2;
    const walkMat = std(0x1b2228, 0.5, 0.2), lineMat = basic(0x5a5e4a), puddleMat = std(0x05080a, 0.04, 0.95);
    for (const f of d.faces) {
      if (d.blds[f.b].tower) continue;
      const w = f.nx ? 2 : f.w, dd = f.nx ? f.w : 2;
      const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, dd), walkMat)); m.position.set(f.x + f.nx, 0.05, f.z + f.nz);
    }
    // Líneas discontinuas en el eje de las calles y charcos
    const dash = new THREE.PlaneGeometry(0.18, 2.2);
    for (const [a, b] of d.streetsX) { const x = (a + b) / 2; for (let z = -S / 2 + 16; z < S / 2 - 16; z += 6) { const m = add(new THREE.Mesh(dash, lineMat)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); } }
    for (const [a, b] of d.streetsZ) { const z = (a + b) / 2; for (let x = -S / 2 + 16; x < S / 2 - 16; x += 6) { const m = add(new THREE.Mesh(dash, lineMat)); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(x, 0.012, z); } }
    let ps = d.seed; const rnd = () => ((ps = (ps * 16807 + 11) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      const s = d.streetsX[Math.floor(rnd() * d.streetsX.length)], t = d.streetsZ[Math.floor(rnd() * d.streetsZ.length)];
      const along = rnd() < 0.5, x = along ? s[0] + rnd() * (s[1] - s[0]) : -S / 2 + 16 + rnd() * (S - 32), z = along ? -S / 2 + 16 + rnd() * (S - 32) : t[0] + rnd() * (t[1] - t[0]);
      if (insideBuilding(d, x, z, 0.5)) continue;
      const m = add(new THREE.Mesh(new THREE.CircleGeometry(0.8 + rnd() * 2.2, 18), puddleMat)); m.rotation.x = -Math.PI / 2; m.scale.set(1, 0.5 + rnd() * 0.8, 1); m.position.set(x, 0.015, z);
    }
    // Edificios: tres fachadas de ventanas (cálida, fría, mezcla) y una más fina para las torres
    const looks = [facade(11, [0xffb070, 0xffd8a0, 0xff8a2a], 0.32), facade(23, [0x9fe6ff, 0x36e0ff, 0xd8f4ff], 0.3), facade(37, [0xffb070, 0x36e0ff, 0xff3fb4, 0xe8e0d0], 0.28), facade(51, [0x9fe6ff, 0xffd8a0, 0xff3fb4], 0.22, true)];
    const mats = looks.map((l) => new THREE.MeshStandardMaterial({ color: 0xffffff, map: l.map, emissive: 0xffffff, emissiveMap: l.em, emissiveIntensity: 1.25, roughness: 0.75, metalness: 0.25, envMapIntensity: 0.08, userData: { envBoost: 0.15 } }));
    d.blds.forEach((b, i) => {
      const geo = new THREE.BoxGeometry(b.w, b.h, b.d), uv = geo.attributes.uv as THREE.BufferAttribute;
      const U = b.tower ? 20.8 / 1.6 : 20.8, V = b.tower ? 25.6 / 1.6 : 25.6, off = rnd() * 4, offV = b.tower ? 0 : -3.2 / V;
      for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
        const vi = f * 4 + k; const u0 = uv.getX(vi), v0 = uv.getY(vi);
        if (f === 2 || f === 3) { uv.setXY(vi, 0.004, 0.004); continue; } // (tejado y base: pared lisa)
        const fw = f < 2 ? b.d : b.w; uv.setXY(vi, u0 * fw / U + off, v0 * b.h / V + offV);
      }
      const m = add(new THREE.Mesh(geo, mats[b.tower ? 3 : i % 3])); m.position.set(b.x, b.h / 2, b.z);
      collide(b.x, 0, b.z, b.w, b.h, b.d);
      if (b.tower) { // (aristas de neón en algunas torres, en los cantos de la cara que mira al distrito)
        const f = d.faces.find((q) => q.b === i);
        if (f && rnd() < 0.45) { const c = NEON[Math.floor(rnd() * 3)], edge = new THREE.BoxGeometry(0.3, b.h * 0.85, 0.3); for (const sx of [-1, 1]) { const e = add(new THREE.Mesh(edge, basic(c))); e.position.set(f.x + (f.nx ? f.nx * 0.15 : sx * (f.w / 2 - 0.15)), b.h * 0.85 / 2, f.z + (f.nz ? f.nz * 0.15 : sx * (f.w / 2 - 0.15))); } }
        return;
      }
      // Tejado: pretil, máquinas de aire, depósito y antena
      const par = std(0x232b33, 0.8, 0.3);
      for (const [px, pz, pw, pd] of [[0, b.d / 2, b.w, 0.25], [0, -b.d / 2, b.w, 0.25], [b.w / 2, 0, 0.25, b.d], [-b.w / 2, 0, 0.25, b.d]] as const) { const m2 = add(new THREE.Mesh(new THREE.BoxGeometry(pw, 0.5, pd), par)); m2.position.set(b.x + px, b.h + 0.25, b.z + pz); }
      const ac = std(0x3a434c, 0.6, 0.5);
      for (let k = 0; k < 1 + Math.floor(rnd() * 3); k++) { const m2 = add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.1), ac)); m2.position.set(b.x + (rnd() - 0.5) * (b.w - 3), b.h + 0.45, b.z + (rnd() - 0.5) * (b.d - 3)); }
      if (rnd() < 0.35) { const tk = add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 12), std(0x2c3238, 0.7, 0.4))); tk.position.set(b.x + (rnd() - 0.5) * (b.w - 4), b.h + 1.1, b.z + (rnd() - 0.5) * (b.d - 4)); }
      if (rnd() < 0.4) { const an = add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 4, 0.08), ac)); an.position.set(b.x + b.w / 2 - 1, b.h + 2, b.z + b.d / 2 - 1); const tip = add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), basic(0xff3a2a)), fx); tip.position.set(b.x + b.w / 2 - 1, b.h + 4.05, b.z + b.d / 2 - 1); }
    });
    // Límite invisible (por si queda algún hueco entre torres)
    const H = S / 2; for (const [x, z, w, dd] of [[0, -H - 1, S + 4, 2], [0, H + 1, S + 4, 2], [-H - 1, 0, 2, S + 4], [H + 1, 0, 2, S + 4]] as const) collide(x, 0, z, w, 60, dd);
    // Escaparates en las caras con calle: banda oscura de cristal y tira de luz encima
    const glass = std(0x0b1820, 0.1, 0.8);
    for (const f of d.faces) {
      if (d.blds[f.b].tower || rnd() < 0.35) continue;
      const w = Math.min(f.w - 2, 4 + rnd() * 6), c = NEON[Math.floor(rnd() * 3)];
      const gl = add(new THREE.Mesh(new THREE.PlaneGeometry(w, 2.4), glass)); gl.position.set(f.x + f.nx * 0.03, 1.4, f.z + f.nz * 0.03); gl.rotation.y = Math.atan2(f.nx, f.nz);
      const st = add(new THREE.Mesh(new THREE.BoxGeometry(f.nx ? 0.06 : w, 0.08, f.nx ? w : 0.06), basic(c))); st.position.set(f.x + f.nx * 0.06, 2.75, f.z + f.nz * 0.06);
      const refl = add(new THREE.Mesh(new THREE.PlaneGeometry(w, 2.6), basic(c, { transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })), fx); noHook(refl);
      refl.rotation.set(-Math.PI / 2, 0, Math.atan2(f.nx, f.nz)); refl.position.set(f.x + f.nx * 1.4, 0.03, f.z + f.nz * 1.4);
    }
    // Rótulos de neón (con halo y reflejo en el suelo mojado)
    const blob = blobTex(), signTexs = new Map<string, THREE.Texture>();
    for (const s of d.signs) {
      const tk = `${s.text}|${s.color}|${s.vertical}`, st = signTexs.get(tk) ?? signTexs.set(tk, signTex(SIGN_TEXTS[s.text], s.color, s.vertical)).get(tk)!;
      const m = add(new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), basic(0xffffff, { map: st })), fx) as THREE.Mesh;
      m.position.set(s.x + s.nx * 0.1, s.y, s.z + s.nz * 0.1); m.rotation.y = Math.atan2(s.nx, s.nz);
      const back = add(new THREE.Mesh(new THREE.BoxGeometry(s.nx ? 0.12 : s.w + 0.15, s.h + 0.15, s.nx ? s.w + 0.15 : 0.12), std(0x0c1014, 0.6, 0.5))); back.position.set(s.x + s.nx * 0.02, s.y, s.z + s.nz * 0.02);
      const halo = add(new THREE.Mesh(new THREE.PlaneGeometry(s.w * 1.8, s.h * 2.2), basic(s.color, { map: blob, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })), fx) as THREE.Mesh;
      halo.position.set(s.x + s.nx * 0.25, s.y, s.z + s.nz * 0.25); halo.rotation.y = m.rotation.y; noHook(halo);
      if (s.y < 9) { const r = add(new THREE.Mesh(new THREE.PlaneGeometry(s.w * 1.2, 3 + s.y * 0.5), basic(s.color, { map: blob, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })), fx); r.rotation.set(-Math.PI / 2, 0, m.rotation.y); r.position.set(s.x + s.nx * (1.6 + s.y * 0.2), 0.035, s.z + s.nz * (1.6 + s.y * 0.2)); noHook(r); }
      const flicker = rnd() < 0.22; if (flicker) { skip.add(m); skip.add(halo); }
      this.signs.push({ m, halo, t: rnd() * 10, flicker });
    }
    // Hologramas gigantes en las torres (aditivos, con barrido y fallos)
    const scanC = canvas(4, 64); for (let y = 0; y < 64; y += 4) { scanC.g.fillStyle = "rgba(255,255,255,0.5)"; scanC.g.fillRect(0, y, 4, 1); }
    const scanT = tex(scanC.c, true);
    d.holos.forEach((h, k) => {
      const mat = basic(h.color, { map: holoTex(HOLO_ADS[h.ad], h.color, k), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }, true);
      const m = add(new THREE.Mesh(new THREE.PlaneGeometry(h.w, h.h), mat), fx) as THREE.Mesh;
      m.position.set(h.x, h.y, h.z); m.rotation.y = Math.atan2(h.nx, h.nz); noHook(m);
      const st = scanT.clone(); st.repeat.set(1, h.h / 2); st.needsUpdate = true;
      const scan = add(new THREE.Mesh(new THREE.PlaneGeometry(h.w, h.h), basic(h.color, { map: st, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }, true)), fx) as THREE.Mesh;
      scan.position.copy(m.position).add(new THREE.Vector3(h.nx * 0.05, 0, h.nz * 0.05)); scan.rotation.y = m.rotation.y; noHook(scan);
      skip.add(m); skip.add(scan); this.holos.push({ m, scan, base: m.position.clone(), t: 2 + rnd() * 4, glitch: 0 });
    });
    // Puestos callejeros: mostrador, toldo de color y tira de luz
    for (const s of d.stalls) {
      const yaw = Math.atan2(s.nx, s.nz), grp = new THREE.Group(); grp.position.set(s.x, 0, s.z); grp.rotation.y = yaw; add(grp);
      const counter = new THREE.Mesh(new THREE.BoxGeometry(s.w, 1.0, 0.9), std(0x2a3038, 0.6, 0.4)); counter.position.set(0, 0.5, 0.2); grp.add(counter);
      const awn = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.6, 0.06, 1.8), std(s.color === NEON[0] ? 0x7a3a18 : s.color === NEON[1] ? 0x14505c : 0x5c1a44, 0.7, 0.1)); awn.position.set(0, 2.5, 0.5); awn.rotation.x = 0.22; grp.add(awn);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.5, 0.06, 0.06), basic(s.color)); strip.position.set(0, 2.33, 1.35); grp.add(strip);
      for (const sx of [-1, 1]) { const pole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.4, 0.06), std(0x3a3f44, 0.5, 0.7)); pole.position.set(sx * s.w / 2, 1.2, 1.3); grp.add(pole); }
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(s.w + 1, 2.4), basic(s.color, { map: blob, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.03, 1.3); noHook(glow); grp.add(glow);
      const c = new THREE.Vector3(0, 0.5, 0.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); collide(s.x + c.x, 0, s.z + c.z, s.nx ? 0.9 : s.w, 1, s.nx ? s.w : 0.9);
    }
    // Atrezo de calle (encargo «mobiliario y decoración según la ambientación»): contenedores, neones apagados,
    // puestos, bidones y escombros pegados a las fachadas, con las bocacalles libres. Decoración sin colisión.
    {
      const faces = d.faces.filter((f) => f.w >= 6 && !d.stalls.some((s) => Math.hypot(s.x - f.x, s.z - f.z) < 4));
      const props = layoutFaceProps(faces, rng(d.seed ^ 0x5a17c3), 30);
      if (props.length) this.group.add(propGroup(props, NEON[1]));
    }
    // Cables colgando entre fachadas
    const cableMat = std(0x0e1012, 0.8, 0.2);
    for (const [a, b] of d.cables) {
      const A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(b.x, b.y, b.z), M = A.clone().lerp(B, 0.5); M.y -= 1 + A.distanceTo(B) * 0.07;
      const m = add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, M, B), 10, 0.035, 4), cableMat)); m.userData.noHook = true;
    }
    // Farolas (poste con registro, cabeza con visera, halo y destello en el suelo)
    const lum = new LumBatch();
    for (const f of d.faces) {
      if (d.blds[f.b].tower || f.w < 12) continue;
      const n = Math.floor(f.w / 16);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n - 0.5, x = f.x + f.nx * 1.7 + (f.nx ? 0 : t * f.w), z = f.z + f.nz * 1.7 + (f.nz ? 0 : t * f.w), c = rnd() < 0.7 ? 0xffb060 : NEON[1];
        lum.put("street", { h: 5, w: 0.9, low: true }, x, 0, z, Math.atan2(f.nx, f.nz), { tint: c, k: 0.95 });
        const gl = add(new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5), basic(c, { map: blob, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })), fx); gl.rotation.x = -Math.PI / 2; gl.position.set(x + f.nx * 0.8, 0.04, z + f.nz * 0.8); noHook(gl);
      }
    }
    // Rejillas de vapor
    const grate = std(0x262c30, 0.5, 0.8);
    for (const v of d.vents) { const m = add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.8), grate)); m.position.set(v.x, 0.03, v.z); }
    // (una malla instanciada: cada bocanada mira a la cámara y se apaga con el color de su instancia, en aditivo)
    const per = this.hooks.low ? 2 : 4, nSteam = d.vents.length * per;
    const steam = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob, color: 0x9fb8c8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), nSteam);
    steam.instanceMatrix.setUsage(THREE.DynamicDrawUsage); steam.frustumCulled = false; noHook(steam); fx.add(steam); skip.add(steam);
    for (let i = 0; i < nSteam; i++) steam.setColorAt(i, new THREE.Color(0, 0, 0));
    d.vents.forEach((v, j) => { for (let k = 0; k < per; k++) this.steam.push({ i: j * per + k, v: new THREE.Vector3(v.x, 0, v.z), t: (k / per) * 3, life: 3 }); });
    this.steamMesh = steam;
    // Terminales: consola, pantalla, anillo y haz vertical que se ve desde lejos
    const ringGeo = new THREE.RingGeometry(HUNT.termR - 0.15, HUNT.termR, 40);
    for (const p of d.terminals) {
      const at = new THREE.Vector3(p.x, 0, p.z);
      const body = add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.5), std(0x232a31, 0.5, 0.6))); body.position.set(p.x, 0.6, p.z);
      const screen = basic(0x36e0ff, {}, true); const sc = add(new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.35), screen)); sc.position.set(p.x, 1.05, p.z + 0.26); skip.add(sc);
      const ring = add(new THREE.Mesh(ringGeo, basic(0x36e0ff, { transparent: true, opacity: 0.7, side: THREE.DoubleSide }, true)), fx) as THREE.Mesh; ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.04, p.z); noHook(ring);
      const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 60, 8, 1, true), basic(0x36e0ff, { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), fx) as THREE.Mesh; beam.position.set(p.x, 30, p.z); noHook(beam);
      skip.add(ring); skip.add(beam);
      collide(p.x, 0, p.z, 0.7, 1.2, 0.5);
      this.terms.push({ at: at.add(HUNT_ORIGIN), ring, beam, screen, t: 0, used: false });
    }
    // Extracción: anillo y haz naranjas
    { const p = d.extract;
      const ring = add(new THREE.Mesh(new THREE.RingGeometry(HUNT.exR - 0.2, HUNT.exR, 48), basic(0xff8a2a, { transparent: true, opacity: 0.75, side: THREE.DoubleSide })), fx) as THREE.Mesh; ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, 0.045, p.z); noHook(ring);
      const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 80, 10, 1, true), basic(0xff8a2a, { transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })), fx); beam.position.set(p.x, 40, p.z); noHook(beam);
      skip.add(ring); skip.add(beam); this.exit = { at: new THREE.Vector3(p.x, 0, p.z).add(HUNT_ORIGIN), ring, t: 0 }; }
    // Lluvia de datos: segmentos cian alrededor de la cámara (algunos más brillantes y largos)
    const n = this.hooks.low ? HUNT.rainLow : HUNT.rain, pos = new Float32Array(n * 6), col = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = (rnd() - 0.5) * 2 * HUNT.rainR, y = rnd() * HUNT.rainH, z = (rnd() - 0.5) * 2 * HUNT.rainR, len = rnd() < 0.08 ? 1.6 : 0.7;
      pos.set([x, y, z, x + 0.05, y + len, z], i * 6);
      const k = len > 1 ? 1 : 0.45; col.set([0.55 * k, 0.9 * k, 1 * k, 0.1, 0.2, 0.25], i * 6);
    }
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); rg.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    rain.frustumCulled = false; noHook(rain); this.scene.add(rain); this.fx.userData.rain = rain;
    this.rain = { mesh: rain, pos, n };
    // Fusión de lo estático (por material) y registro para las balas
    for (const m of lum.finish()) { noHook(m); add(m); }
    mergeStatic(g, skip); mergeStatic(fx, skip);
    noHook(fx);
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && ((m.material as THREE.Material).blending === THREE.AdditiveBlending || m.material === cableMat)) m.userData.noHook = true; });
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.noHook) { this.shoot.push(o); this.hooks.shootables.push(o); } });
  }

  /** Niebla, cielo y luces globales de la ciudad (on) o las de antes (off). */
  private atmosphere(on: boolean) {
    const sc = this.scene;
    if (on) {
      const lights: { l: THREE.Light; i: number; c: THREE.Color; g?: THREE.Color }[] = [];
      // (las globales y también las que cuelgan de la cámara para el arma: esas alumbran el suelo de delante; se bajan menos)
      const all: THREE.Light[] = []; sc.traverse((o) => { if ((o as THREE.Light).isLight && (o.parent === sc || (o.parent as THREE.Camera)?.isCamera)) all.push(o as THREE.Light); });
      for (const l of all) {
        const h = l as THREE.HemisphereLight; lights.push({ l, i: l.intensity, c: l.color.clone(), g: h.groundColor?.clone() });
        l.intensity *= l.parent === sc ? HUNT.lightK : HUNT.camLightK; l.color.lerp(new THREE.Color(HUNT.tint), 0.6); if (h.groundColor) h.groundColor.set(0x0a0806);
      }
      this.saved = { fog: sc.fog, bg: sc.background as THREE.Color | THREE.Texture | null, lights };
      sc.fog = new THREE.Fog(HUNT.fog, HUNT.fogNear, HUNT.fogFar); sc.background = new THREE.Color(HUNT.sky);
      skyOwner.on = true; this.sky = new Sky(sc, SKIES.hunt);
    } else if (this.saved) {
      sc.fog = this.saved.fog; sc.background = this.saved.bg; this.sky?.dispose(); this.sky = null; skyOwner.on = false;
      for (const s of this.saved.lights) { s.l.intensity = s.i; s.l.color.copy(s.c); if (s.g) (s.l as THREE.HemisphereLight).groundColor.copy(s.g); }
      this.saved = null;
      const rain = this.fx.userData.rain as THREE.LineSegments | undefined; if (rain) { this.scene.remove(rain); rain.geometry.dispose(); (rain.material as THREE.Material).dispose(); }
    }
  }

  // ---------- Clon ----------
  private spawnClone(d: District) {
    // Tipo «clon» (se registra aquí: dummies.ts no se toca) con el modelo de soldado y fusil
    const K = KINDS as unknown as Record<string, unknown>;
    if (!K.clone) { K.clone = { key: "clone", health: 2000, level: 20, gun: "rifle", cy: 1.08, top: 1.91 }; (HUMANOID_FOR_KIND as Record<string, string>).clone = "soldado_base"; }
    const w = this.hooks.weapon(), st = w ?? { dano: 30, cadencia: 400, type: "rifle", pellets: 1 };
    const cw = cloneWeapon(st, st.pellets); this.weapon = { rate: cw.rate, dmg: cw.dmg, type: st.type };
    const p = d.spawn.clone, c = this.hooks.spawn("clone", new THREE.Vector3(p.x, 0, p.z).add(HUNT_ORIGIN));
    c.chase = null; c.needsLos = false; c.alwaysBar = true;
    const hp = cloneHealth(st, st.pellets); c.layers[0].value = c.layers[0].max = hp;
    this.clone = c; this.brain = new CloneBrain(d);
    this.cl = { y: 0, vy: 0, zip: null, fireCd: 1.5, hp0: hp, max: hp, tinted: false, losT: 0, sees: false, rope: null, revealT: 0, shot: false };
    const mk = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0).scale(1, 1.6, 1), new THREE.MeshBasicMaterial({ color: 0xff8a2a, depthTest: false, transparent: true, opacity: 0.9, toneMapped: false }));
    mk.renderOrder = 999; mk.visible = false; mk.userData.noHook = true; this.scene.add(mk); this.mark = mk;
  }

  /** Colores del clon: los de los brazos del jugador (paleta grafito: manga #2f2f30, guante #2a2520, piezas duras #17181a, parche #c2601e) y visor cian. */
  private tint(c: Dummy) {
    const root = (c as unknown as { model?: { root: THREE.Object3D } }).model?.root; if (!root) return false;
    root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mt) => {
        const s = (mt as THREE.MeshStandardMaterial).clone();
        if (s.name === "mat_traje") s.color.set(0x2f2f30); else if (s.name === "mat_chaleco") s.color.set(0x2a2520);
        else if (s.name === "mat_acento") s.color.set(0xc2601e); else if (s.name === "mat_oscuro") s.color.set(0x17181a);
        else if (s.name === "mat_visor") { s.color.set(0x041014); s.emissive.set(0x36e0ff); s.emissiveIntensity = 2.2; }
        return s;
      });
      m.material = Array.isArray(m.material) ? mats : mats[0];
    });
    return true;
  }

  update(dt: number, hold = false) {
    if (!this.active || !this.d) return;
    const pl = this.hooks.player(), now = performance.now() / 1000;
    this.sky?.update(dt); this.updateFx(dt, now, pl.eye);
    // Terminales: MANTÉN la tecla de usar dentro del anillo para piratearlos. Sueltas → se desconecta poco a poco.
    let ui: HuntUi | null = null;
    for (const tm of this.terms) {
      if (tm.used) continue;
      const inside = Math.hypot(pl.pos.x - tm.at.x, pl.pos.z - tm.at.z) < HUNT.termR && pl.pos.y < 1.5;
      const prev = tm.t;
      tm.t = holdProgress(prev, inside, hold, dt, HUNT.termHold);
      const frac = holdFraction(tm.t, HUNT.termHold), phase = termPhase(tm.t, HUNT.termHold);
      const ring = tm.ring.material as THREE.MeshBasicMaterial;
      // Anillo sin destello: se rellena (cian → verde) y se encoge con el progreso; fuera del anillo, en reposo.
      ring.color.setHex(TERM_COLORS.idle).lerp(_tcRun, frac);
      ring.opacity = inside ? 0.78 + 0.16 * frac : 0.7;
      tm.ring.scale.setScalar(inside ? 1 - 0.35 * frac : 1);
      if (inside) ui = { kind: "hack", phase, frac };
      if (tm.t >= HUNT.termHold && prev < HUNT.termHold) { // completado (un solo golpe)
        tm.used = true; ring.color.setHex(TERM_COLORS.done); tm.screen.color.setHex(TERM_COLORS.done); tm.beam.visible = false;
        this.cl.revealT = HUNT.reveal; this.brainPing = true;
        const c = this.clone; const dist = c ? Math.round(c.group.position.distanceTo(pl.pos)) : 0;
        this.hooks.toast(this.hooks.t("hu.found", { m: dist })); this.hooks.onHack?.();
        ui = { kind: "hack", phase: "done", frac: 1 }; this.uiHold = 1.3;
      }
    }
    // Ventana "completado": se ve un instante aunque ya no mantengas la tecla (si no estás en otro terminal).
    if (this.uiHold > 0) { this.uiHold -= dt; if (!ui) ui = { kind: "hack", phase: "done", frac: 1 }; }
    if (this.exit) {
      const inside = Math.hypot(pl.pos.x - this.exit.at.x, pl.pos.z - this.exit.at.z) < HUNT.exR && pl.pos.y < 1.5;
      if (inside && this.exit.t === 0) this.hooks.toast(this.hooks.t("hu.extracting"));
      this.exit.t = extractProgress(this.exit.t, inside, dt, HUNT.exHold);
      const frac = holdFraction(this.exit.t, HUNT.exHold);
      this.exit.ring.scale.setScalar(inside ? 1 - 0.4 * frac : 1);
      if (!ui && inside) ui = { kind: "extract", phase: termPhase(this.exit.t, HUNT.exHold), frac };
      if (this.exit.t >= HUNT.exHold) { this.exit.t = 0; this.ui = null; this.uiHold = 0; this.hooks.onExtract(); return; }
    }
    this.ui = ui;
    this.updateClone(dt, pl);
  }
  /** Lo que pinta el HUD del "ordenador" (null = nada a la vista). */
  huntUi(): HuntUi | null { return this.active ? this.ui : null; }
  private brainPing = false; private rainOn = false;

  private updateClone(dt: number, pl: ReturnType<HuntHooks["player"]>) {
    const c = this.clone, b = this.brain, d = this.d!; if (!c || !b) return;
    if (!c.alive) { if (this.mark) this.mark.visible = false; if (this.cl.rope) this.cl.rope.visible = false; this.hooks.onWin(); this.clone = null; return; }
    if (!this.cl.tinted) this.cl.tinted = this.tint(c);
    const L = new THREE.Vector3(), pos = c.group.position, local = { x: pos.x - HUNT_ORIGIN.x, y: this.cl.y, z: pos.z - HUNT_ORIGIN.z };
    const plLocal = { x: pl.pos.x - HUNT_ORIGIN.x, y: pl.pos.y, z: pl.pos.z - HUNT_ORIGIN.z };
    // Vista (cada 0,25 s): distancia y sin paredes en medio
    const eye = c.center.clone().add(new THREE.Vector3(0, 0.55, 0));
    this.cl.losT -= dt;
    if (this.cl.losT <= 0) { this.cl.losT = 0.25; this.cl.sees = eye.distanceTo(pl.eye) < CLONE.sight && !segmentBlocked(eye, pl.eye, this.hooks.colliders); }
    const hp = c.layers[0].value, hurt = hp < this.cl.hp0 - 0.5; this.cl.hp0 = hp;
    const o = b.tick({ pos: local, hp: hp / this.cl.max, sees: this.cl.sees, player: plLocal, shot: this.cl.shot, ping: this.brainPing, hurt }, dt);
    const fromTerm = this.brainPing; this.cl.shot = false; this.brainPing = false;
    if (o.pinged && !hurt && !fromTerm) this.hooks.toast(this.hooks.t("hu.pinged")); // (el del terminal ya avisa con la distancia)
    const rg = b.regen(dt, hp / this.cl.max); if (rg > 0) c.heal(rg * this.cl.max);
    // Movimiento
    let moving = 0; const toPl = L.set(pl.pos.x - pos.x, 0, pl.pos.z - pos.z);
    if (this.cl.zip) { // con el gancho: en línea recta hasta el borde del tejado
      const to = this.cl.zip.clone().sub(new THREE.Vector3(pos.x, this.cl.y, pos.z)), dd = to.length(), st = Math.min(dd, HUNT.zip * dt);
      pos.x += (to.x / dd) * st; pos.z += (to.z / dd) * st; this.cl.y += (to.y / dd) * st; this.cl.vy = 0;
      this.drawRope(c, this.cl.zip);
      if (dd < 0.3) { this.cl.zip = null; if (this.cl.rope) this.cl.rope.visible = false; }
    } else if (o.zip) {
      const onRoof = roofAt(d, local.x, local.y, local.z) >= 0 && Math.abs(local.y - o.zip.y) < 1.2;
      if (onRoof) this.walkTo(o.zip, dt, local) && (moving = 1);
      else { // punto del borde del tejado más cercano (dentro 0,7 m) a la altura del tejado
        const rb = roofAt(d, o.zip.x, o.zip.y, o.zip.z), bl = d.blds[rb];
        const ex = Math.max(bl.x - bl.w / 2 + 0.7, Math.min(bl.x + bl.w / 2 - 0.7, local.x)), ez = Math.max(bl.z - bl.d / 2 + 0.7, Math.min(bl.z + bl.d / 2 - 0.7, local.z));
        this.cl.zip = new THREE.Vector3(ex, bl.h, ez).add(new THREE.Vector3(HUNT_ORIGIN.x, 0, HUNT_ORIGIN.z)); this.hooks.shotSound(c.center, "zip");
      }
    } else if (o.move || o.drop) { if (this.walkTo((o.move ?? o.drop)!, dt, local)) moving = 1; }
    else if (o.strafe) { // de lado respecto al jugador, sin meterse en un edificio ni salirse del tejado
      const side = new THREE.Vector3(toPl.z, 0, -toPl.x).normalize().multiplyScalar(o.strafe * HUNT.strafe * dt);
      if (this.free(local.x + side.x, local.y, local.z + side.z)) { pos.x += side.x; pos.z += side.z; moving = 0.6; }
    }
    // Altura: tejado o calle (cae con gravedad al salir de un tejado)
    if (!this.cl.zip) {
      const lx = pos.x - HUNT_ORIGIN.x, lz = pos.z - HUNT_ORIGIN.z;
      const rb = d.blds.findIndex((q) => q.roof && this.cl.y >= q.h - 0.6 && Math.abs(lx - q.x) < q.w / 2 && Math.abs(lz - q.z) < q.d / 2);
      const ground = rb >= 0 ? d.blds[rb].h : 0;
      if (this.cl.y > ground + 0.01) { this.cl.vy -= HUNT.gravity * dt; this.cl.y = Math.max(ground, this.cl.y + this.cl.vy * dt); } else { this.cl.y = ground; this.cl.vy = 0; }
    }
    pos.y = this.cl.y;
    // Giro y paso (el Dummy no se mueve solo: se le da el reloj del paso y la animación aquí)
    const face = o.fire || o.strafe ? toPl : this.lastDir;
    if (face.lengthSq() > 1e-4) c.group.rotation.y = Math.atan2(face.x, face.z);
    const priv = c as unknown as { walkT: number; animModel?: (dt: number, m: number) => void; model?: unknown; attackT: number; flash: number };
    if (moving) priv.walkT += dt * HUNT.walk * 3.4;
    if (priv.model && priv.animModel) priv.animModel.call(c, dt, moving);
    // Disparo
    this.cl.fireCd -= dt;
    if (o.fire && this.cl.sees && this.cl.fireCd <= 0 && !this.cl.zip) {
      this.cl.fireCd = 1 / (this.weapon.rate * (o.overdrive ? CLONE.superRate : 1));
      priv.attackT = 0.4; priv.flash = 0.1;
      const from = c.center.clone().add(new THREE.Vector3(0, 0.35, 0)).addScaledVector(toPl.clone().normalize(), 0.5);
      const dist = from.distanceTo(pl.eye), speed = Math.hypot(pl.vel.x, pl.vel.z);
      const hit = Math.random() < cloneHitChance(dist, speed, !pl.grounded) * (o.overdrive ? 1.15 : 1);
      const to = pl.eye.clone().add(new THREE.Vector3(0, -0.35, 0));
      if (!hit) to.add(new THREE.Vector3((Math.random() - 0.5) * 2.4, (Math.random() - 0.3) * 1.2, (Math.random() - 0.5) * 2.4));
      this.hooks.tracer(from, to, o.overdrive ? "#ff3fb4" : "#ffd27a"); this.hooks.shotSound(from, this.weapon.type);
      if (hit) this.hooks.hurt(this.weapon.dmg * (o.overdrive ? 1.2 : 1), c.group.position.clone());
    }
    if (o.overdrive && !this.overOn) this.hooks.toast(this.hooks.t("hu.overdrive"));
    this.overOn = o.overdrive;
    // Marca del terminal
    this.cl.revealT = Math.max(0, this.cl.revealT - dt);
    if (this.mark) { this.mark.visible = this.cl.revealT > 0; this.mark.position.copy(c.center).y += 1.5; this.mark.rotation.y += dt * 3; }
  }
  private overOn = false;
  private lastDir = new THREE.Vector3(0, 0, 1);

  /** Anda hacia un punto (local): devuelve si se ha movido. No entra en edificios (a pie de calle). */
  private walkTo(p: { x: number; z: number }, dt: number, local: { x: number; y: number; z: number }) {
    const c = this.clone!, pos = c.group.position, dx = p.x - local.x, dz = p.z - local.z, l = Math.hypot(dx, dz);
    if (l < 0.05) return false;
    const st = Math.min(l, HUNT.walk * dt), nx = local.x + (dx / l) * st, nz = local.z + (dz / l) * st;
    this.lastDir.set(dx, 0, dz);
    if (!this.free(nx, local.y, nz)) { // (atasco contra una esquina: prueba solo en X o solo en Z)
      if (this.free(nx, local.y, local.z)) pos.x += (dx / l) * st; else if (this.free(local.x, local.y, nz)) pos.z += (dz / l) * st; else return false;
      return true;
    }
    pos.x += (dx / l) * st; pos.z += (dz / l) * st;
    return true;
  }
  /** ¿Puede estar ahí? En un tejado, siempre (se cae al salir); en la calle, fuera de los edificios. */
  private free(x: number, y: number, z: number) { return y > 1 || !insideBuilding(this.d!, x, z, 0.35); }

  private drawRope(c: Dummy, to: THREE.Vector3) {
    if (!this.cl.rope) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]); this.cl.rope = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x1a1d20 })); this.cl.rope.userData.noHook = true; this.cl.rope.frustumCulled = false; this.scene.add(this.cl.rope); }
    const r = this.cl.rope; r.visible = true; const a = r.geometry.attributes.position as THREE.BufferAttribute;
    const h = c.center.clone().add(new THREE.Vector3(0, 0.4, 0)); a.setXYZ(0, h.x, h.y, h.z); a.setXYZ(1, to.x, to.y, to.z); a.needsUpdate = true;
  }

  // ---------- Animación del decorado ----------
  private updateFx(dt: number, now: number, eye: THREE.Vector3) {
    for (const s of this.signs) {
      if (!s.flicker) continue;
      s.t -= dt; if (s.t < 0) s.t = 2 + Math.random() * 6;
      const off = !settings.reduceFlash && s.t < 0.25 && Math.sin(s.t * 90) > 0; s.m.visible = !off; s.halo.visible = !off;
    }
    for (const h of this.holos) {
      h.t -= dt; (h.scan.material as THREE.MeshBasicMaterial).map!.offset.y -= dt * 0.25;
      if (h.t < 0) { h.t = 2.5 + Math.random() * 5; h.glitch = 0.18; }
      h.glitch = Math.max(0, h.glitch - dt);
      const g = h.glitch > 0, mt = h.m.material as THREE.MeshBasicMaterial;
      mt.opacity = g ? (Math.random() < 0.5 ? 0.15 : 0.8) : 0.5 + 0.08 * Math.sin(now * 2.3);
      h.m.position.copy(h.base); if (g) h.m.position.x += (Math.random() - 0.5) * 0.8;
      h.m.scale.x = g ? 1 + (Math.random() - 0.5) * 0.08 : 1;
    }
    if (this.steamMesh) {
      const sm = this.steamMesh, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
      for (const s of this.steam) {
        s.t += dt; if (s.t > s.life) s.t -= s.life;
        const k = s.t / s.life; P.set(s.v.x + Math.sin(k * 4 + s.v.z) * 0.3, 0.2 + k * 3.2, s.v.z);
        Q.setFromAxisAngle(up, Math.atan2(eye.x - (P.x + HUNT_ORIGIN.x), eye.z - (P.z + HUNT_ORIGIN.z))); S.setScalar(0.8 + k * 2.6);
        sm.setMatrixAt(s.i, M.compose(P, Q, S)); sm.setColorAt(s.i, C.set(0x9fb8c8).multiplyScalar(0.14 * Math.sin(Math.PI * k)));
      }
      sm.instanceMatrix.needsUpdate = true; if (sm.instanceColor) sm.instanceColor.needsUpdate = true;
    }
    if (this.rain) { // cae y se recicla alrededor de la cámara
      const r = this.rain, P = r.pos, R = HUNT.rainR, fall = 26 * dt, drift = 2.5 * dt, first = !this.rainOn; this.rainOn = true;
      for (let i = 0; i < r.n; i++) {
        const o = i * 6; let y = P[o + 1] - fall;
        let x = P[o] - drift, z = P[o + 2];
        if (first || y < eye.y - 6 || Math.abs(x - eye.x) > R || Math.abs(z - eye.z) > R) { x = eye.x + (Math.random() - 0.5) * 2 * R; z = eye.z + (Math.random() - 0.5) * 2 * R; y = first ? eye.y - 6 + Math.random() * (HUNT.rainH + 6) : eye.y + HUNT.rainH * (0.4 + Math.random() * 0.6); }
        const len = P[o + 4] - P[o + 1];
        P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = x + 0.05; P[o + 4] = y + len; P[o + 5] = z;
      }
      (r.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
