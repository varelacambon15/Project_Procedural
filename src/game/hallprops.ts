// Objetos del hall que dan vida a la zona de inicio (sin luces nuevas: todo lo que brilla es emisivo o aditivo):
//  - Armero de pared: muestra en 3D las 6 primeras armas del almacén; usarlo abre el almacén para elegir cuáles.
//  - Drones de mantenimiento: tres robots pequeños que patrullan, se apartan de tu camino y huyen si les disparas
//    (el asistente sale en su defensa).
//  - Radio: cambia la música (emisoras generadas con Web Audio, la pista de ambiente o apagada).
//  - Máquina de bebidas (bebida energética de pago: más cadencia y velocidad un rato), fuente de agua, tablón de
//    anuncios con consejos y saco de boxeo que se balancea al golpearlo o dispararle.
//  - Decoración: bancos, macetas, cajas, carteles.
import * as THREE from "three";
import { compacta } from "./merge";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { t, onLang } from "../i18n";
import { audio, out, setMusicOn } from "./audio";
import { settings } from "./settings";
import { dressObject } from "./surfmaps";
import type { Item } from "./inventory";
import type { WeaponSpec } from "../weapons/types";
import { isFloorFurniture, type FurnPose, type PlacedFurniture } from "./furnplace";
import { HallOcio, OCIO_IDS, type OcioHooks, type OcioId } from "./hallocio";
import { vistePieza } from "./collect3d";
import { coverMeshes } from "./props/mesh";
import type { PropPart, PropRole } from "./props/catalog";
import { COLLECTIBLES, collectState, nextStory } from "./hallcollect";
import { maquetaLote } from "./hallzonas";
import { ARMERO, ENTREPLANTA_DZ, esLote, type LoteId, PANELES, POSTES_ENTREPLANTA, TIENDA } from "./hallplano";
import { HALL } from "./sitios";
import { BOSS_TROPHIES, emptyHallSummary, formatRecord, sanitiseRecords, trophyState, type HallRecords, type HallSummary } from "./hallreact";

export type HallPropId = "rack" | "radio" | "vending" | "cooler" | "board" | "coffee" | "arcade" | "furniture" | OcioId;
/** Entreplanta comprable: altura de la pisada y escalera (x0, x1, z0 suelo, z1 pisada). */
export const MEZZANINE = { top: 3.4, stair: [-8, -6.6, 20.7 + ENTREPLANTA_DZ, 24 + ENTREPLANTA_DZ] as const };

/** Cajas sólidas de la entreplanta (datos puros: las usan el constructor y el test de solapes). */
export function mezzanineBoxes(): { name: string; box: THREE.Box3 }[] {
  const out: { name: string; box: THREE.Box3 }[] = [];
  const B = (name: string, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    out.push({ name, box: new THREE.Box3(new THREE.Vector3(x0, y0, z0 + D), new THREE.Vector3(x1, y1, z1 + D)) }), D = ENTREPLANTA_DZ; // (medidas del modelo, corridas al fondo)
  const TOP = MEZZANINE.top, RAIL = TOP + 1.1;
  // Pisada: retranqueada de la cara de la pared y de los pilares del kit (los bordes quedan a ras, sin atravesarlos).
  B("mezz_slab_l", -23.08, 3.2, 11, -20, TOP, 27.9);
  for (const [x0, x1] of [[-20, -16.42], [-15.58, -8.42], [-7.58, -5]] as const) B(`mezz_slab_b@${x0}`, x0, 3.2, 24, x1, TOP, 27.9);
  // Barandillas (las esquinas se tocan, no se cruzan)
  B("mezz_rail_l", -20.05, TOP, 11, -19.85, RAIL, 24);
  B("mezz_rail_f", -23.08, TOP, 10.9, -20.05, RAIL, 11);
  B("mezz_rail_s0", -19.85, TOP, 23.85, -8.1, RAIL, 24.05);
  B("mezz_rail_s1", -6.5, TOP, 23.85, -5.15, RAIL, 24.05);
  B("mezz_rail_r", -5.15, TOP, 24, -4.95, RAIL, 27.9);
  // Escalera: peldaños macizos hasta su altura, cada uno en su tramo de z (sin solaparse entre sí)
  const [sx0, sx1] = MEZZANINE.stair, sz0 = MEZZANINE.stair[2] - D, sz1 = MEZZANINE.stair[3] - D, n = 10, run = (sz1 - sz0) / n;
  for (let k = 1; k <= n; k++) B(`mezz_step_${k}`, sx0, 0, sz0 + (k - 1) * run, sx1, k * TOP / n, sz0 + k * run);
  B("mezz_side_l", sx0 - 0.1, 0, sz0, sx0, RAIL, sz1); B("mezz_side_r", sx1, 0, sz0, sx1 + 0.1, RAIL, sz1);
  // Postes
  for (const [x, zz] of POSTES_ENTREPLANTA) { const z = zz - D; B(`mezz_post@${x},${z}`, x - 0.15, 0, z - 0.15, x + 0.15, 3.04, z + 0.15); }
  return out;
}
/** Caja visible del armero (pared izquierda) y del terminal de la tienda, para el test de atrezo. */
export const RACK_ATREZO_BOX = new THREE.Box3(new THREE.Vector3(-23.95, 0.55, ARMERO.z - 2.25), new THREE.Vector3(-23.77, 3.35, ARMERO.z + 2.25));
export const SHOP_COLLIDER_BOX = new THREE.Box3(new THREE.Vector3(TIENDA.x - 0.6, 0, TIENDA.z - 0.35), new THREE.Vector3(TIENDA.x + 0.6, 1.8, TIENDA.z + 0.55));
/** Artículos de Intendencia (la tienda del hall). `shop` es su propio terminal: siempre está y no se vende. */
export type FurnId = "rack" | "shop" | "vending" | "cooler" | "board" | "radio" | "bag" | "benches" | "plants" | "crates" | "posters" | "drones"
  | "aquarium" | "tv" | "dartboard" | "neon" | "rug" | "coffee" | "roomba" | "arcade" | "mezzanine" | LoteId | OcioId;
export type FurnCat = "zone" | "fun" | "util" | "life" | "decor";
/** Catálogo: precio, nivel mínimo y categoría (ocio, utilidad, vida, decoración). */
export const FURNITURE: { id: Exclude<FurnId, "shop">; price: number; level: number; cat: FurnCat }[] = [
  // Conjuntos de cada zona: tienen su sitio (hallplano.ts) y lo llenan al comprarlos
  { id: "waiting", price: 250, level: 1, cat: "zone" }, { id: "library", price: 350, level: 2, cat: "zone" }, { id: "lounge", price: 700, level: 2, cat: "zone" }, { id: "bar", price: 650, level: 3, cat: "zone" },
  { id: "workshop", price: 750, level: 3, cat: "zone" }, { id: "displays", price: 800, level: 4, cat: "zone" }, { id: "gunracks", price: 900, level: 5, cat: "zone" }, { id: "opsdesk", price: 1000, level: 5, cat: "zone" },
  { id: "freight", price: 2200, level: 6, cat: "zone" }, { id: "mech", price: 4000, level: 8, cat: "zone" },
  { id: "plants", price: 150, level: 1, cat: "decor" }, { id: "crates", price: 120, level: 1, cat: "decor" }, { id: "posters", price: 180, level: 1, cat: "decor" },
  { id: "rug", price: 220, level: 1, cat: "decor" }, { id: "benches", price: 250, level: 1, cat: "decor" }, { id: "neon", price: 600, level: 4, cat: "decor" },
  { id: "cooler", price: 150, level: 1, cat: "util" }, { id: "board", price: 200, level: 1, cat: "util" }, { id: "vending", price: 600, level: 3, cat: "util" },
  { id: "coffee", price: 450, level: 2, cat: "util" }, { id: "rack", price: 900, level: 6, cat: "util" },
  { id: "mood", price: 1000, level: 7, cat: "util" },
  { id: "radio", price: 400, level: 1, cat: "fun" }, { id: "bag", price: 350, level: 1, cat: "fun" }, { id: "dartboard", price: 300, level: 2, cat: "fun" },
  { id: "tv", price: 700, level: 3, cat: "fun" }, { id: "arcade", price: 900, level: 5, cat: "fun" },
  { id: "jukebox", price: 700, level: 6, cat: "fun" }, { id: "impact", price: 800, level: 6, cat: "fun" }, { id: "hoop", price: 900, level: 6, cat: "fun" },
  { id: "capsules", price: 900, level: 7, cat: "fun" }, { id: "dancer", price: 1300, level: 8, cat: "fun" },
  { id: "drones", price: 900, level: 3, cat: "life" }, { id: "aquarium", price: 1200, level: 4, cat: "life" }, { id: "roomba", price: 1100, level: 4, cat: "life" },
  { id: "holo", price: 1400, level: 7, cat: "life" }, { id: "dog", price: 1800, level: 8, cat: "life" },
  { id: "mezzanine", price: 5000, level: 6, cat: "life" },
];
interface FItem {
  group: THREE.Group; boxes: THREE.Box3[]; boxLocal: THREE.Box3[]; boxSrc: THREE.Object3D[]; boxWorld: THREE.Box3[];
  shoot: THREE.Object3D[]; props: HallProp[]; propLocal: THREE.Vector3[]; on: boolean;
}
export interface HallProp { id: HallPropId; position: THREE.Vector3; radius: number; label: string; object: THREE.Object3D }
export interface HallHooks {
  assemble(spec: WeaponSpec): Promise<{ group: THREE.Object3D }>;
  /** Las armas del armero (las 6 primeras del almacén). */ rackItems(): (Item | null)[];
  openStorage(): void;
  /** Conjuntos de zona comprados: el mundo monta los suyos. */ viste(tiene: ReadonlySet<string>): void;
  toast(s: string): void;
  /** Cobra `n` créditos (false si no llega). */ spend(n: number): boolean;
  /** Efecto de la bebida energética (segundos). */ drink(sec: number): void;
  /** Un dron ha recibido un tiro (el asistente protesta). */ droneShot(): void;
  /** Café: recarga las cargas del equipamiento. */ coffee(): void;
  /** Frase corta con voz (el robot aspirador). */ say(text: string): void;
  /** Lo que necesitan los juegos y aparatos de ocio (hallocio.ts). */ ocio: Omit<OcioHooks, "jefe">;
  /** Sonido corto sintetizado. */ beep?(f: number, len: number): void;
}

const esOcio = (id: string): id is OcioId => (OCIO_IDS as readonly string[]).includes(id);
const DRINK_PRICE = 15, DRINK_SEC = 60, COFFEE_PRICE = 10;
const STATIONS = ["ambient", "neon", "pulse", "off"] as const;
type Station = (typeof STATIONS)[number];

/** Marco de perfil y tornillos alrededor de un panel de pared, con una tira de luz arriba (material emisivo, sin luz real). */
function marco(g: THREE.Group, w: number, h: number, z: number, d: number) {
  const perfil = new THREE.MeshStandardMaterial({ color: 0x4a525a, metalness: 0.75, roughness: 0.38 }), tornillo = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, metalness: 0.8, roughness: 0.3 });
  const f = z + d / 2, pon = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, zz: number) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, zz); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  for (const s of [-1, 1]) { pon(new THREE.BoxGeometry(w + 0.16, 0.08, d + 0.08), perfil, 0, s * (h / 2 + 0.03), z + 0.04); pon(new THREE.BoxGeometry(0.08, h, d + 0.08), perfil, s * (w / 2 + 0.03), 0, z + 0.04); }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const e = pon(new THREE.BoxGeometry(0.2, 0.2, 0.03), perfil, sx * (w / 2 - 0.04), sy * (h / 2 - 0.04), f + 0.075); void e; pon(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 6).rotateX(Math.PI / 2), tornillo, sx * (w / 2 - 0.04), sy * (h / 2 - 0.04), f + 0.1); }
  pon(new THREE.BoxGeometry(w * 0.7, 0.05, 0.16), perfil, 0, h / 2 + 0.09, f + 0.12); pon(new THREE.BoxGeometry(w * 0.68, 0.014, 0.1), new THREE.MeshBasicMaterial({ color: 0xe8f4ff, toneMapped: false }), 0, h / 2 + 0.058, f + 0.13).castShadow = false;
}

export class HallProps {
  readonly props: HallProp[] = [];
  private items = new Map<FurnId, FItem>();
  private shootables: THREE.Object3D[] = [];
  private fish: { m: THREE.Mesh; a: number; r: number; y: number; sp: number }[] = [];
  private tvCv = document.createElement("canvas"); private tvTex: THREE.CanvasTexture | null = null; private tvT = 0;
  private neonMats: THREE.MeshBasicMaterial[] = [];
  private arcadeCv = document.createElement("canvas"); private arcadeTex: THREE.CanvasTexture | null = null;
  private roomba: { g: THREE.Group; brushes: THREE.Object3D[]; led: THREE.MeshBasicMaterial; dir: number; turn: number; hurt: number; dust: { m: THREE.Mesh; t: number }[] } | null = null;
  private dartCenter = new THREE.Vector3();
  /** Sitio del armero sin comprar: anclajes en la pared y su marca en el suelo. */ private hueco = new THREE.Group();
  private rackSlots: { at: THREE.Vector3; uid: number | null; obj: THREE.Object3D | null }[] = [];
  private drones: { g: THREE.Group; eye: THREE.Mesh; target: THREE.Vector3; flee: number; vel: THREE.Vector3; phase: number }[] = [];
  private bag = { pivot: new THREE.Group(), ang: new THREE.Vector2(), vel: new THREE.Vector2() };
  private radioCv = document.createElement("canvas"); private radioTex: THREE.CanvasTexture; private speaker!: THREE.Mesh;
  private station: Station = "ambient"; private beatT = 0; private nextNote = 0; private step = 0; private radioGain: GainNode | null = null;
  private time = 0; private lastPlayer = new THREE.Vector3();
  /** Rótulos dibujados en lienzo: se repintan al cambiar de idioma. */
  private rotulos: (() => void)[] = [];
  private showcaseSlots: { item: THREE.Object3D; name: THREE.Object3D; empty: THREE.Object3D }[] = [];
  private storyCv = document.createElement("canvas"); private storyTex: THREE.CanvasTexture | null = null;
  private storyIds: ReadonlySet<string> = new Set(); private storyId: string | null = null; private storyT = 0;
  private trophySlots: { medal: THREE.Mesh; label: THREE.Mesh; dim: THREE.Mesh }[] = [];
  private boardCv = document.createElement("canvas"); private boardCtx: CanvasRenderingContext2D | null = null; private boardTex: THREE.CanvasTexture | null = null;

  constructor(private scene: THREE.Object3D, private colliders: THREE.Box3[], shootables: THREE.Object3D[], private hooks: HallHooks) {
    // Cada objeto se construye en su propio grupo (con sus colisiones, blancos y puntos de uso) y solo se añade al hall
    // si está comprado en Intendencia (`apply`).
    let into: THREE.Object3D = scene, cMeshes: THREE.Object3D[] = [], cWorld: THREE.Box3[] = [], cShoot: THREE.Object3D[] = [], cProps: HallProp[] = this.props;
    const begin = (id: FurnId) => {
      const it: FItem = { group: new THREE.Group(), boxes: [], boxLocal: [], boxSrc: [], boxWorld: [], shoot: [], props: [], propLocal: [], on: false };
      this.items.set(id, it); into = it.group; cMeshes = it.boxSrc; cWorld = it.boxWorld; cShoot = it.shoot; cProps = it.props;
    };
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a939c, metalness: 0.6, roughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x23282e, metalness: 0.4, roughness: 0.55 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.8 });
    const glowC = new THREE.MeshBasicMaterial({ color: 0x7fe6ff }), glowA = new THREE.MeshBasicMaterial({ color: 0xffb040 });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent?: THREE.Object3D, collide = false) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; (parent ?? into).add(b);
      if (collide) cMeshes.push(b);
      return b;
    };
    const canvasPlane = (w: number, h: number, px: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, rotula = false) => {
      const cv = document.createElement("canvas"); cv.width = px; cv.height = Math.round((px * h) / w); draw(cv.getContext("2d")!, cv.width, cv.height);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      if (rotula) this.rotulos.push(() => { draw(cv.getContext("2d")!, cv.width, cv.height); tx.needsUpdate = true; }); // (con texto: se repinta al cambiar de idioma)
      return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }));
    };
    const label = (text: () => string, color: string) => canvasPlane(2.2, 0.36, 512, (c, W, H) => { c.fillStyle = "#11161b"; c.fillRect(0, 0, W, H); c.fillStyle = color; c.fillRect(0, 0, W, 6); c.fillStyle = "#e8eef2"; c.font = "bold 44px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text(), W / 2, H / 2 + 3); }, true);

    begin("rack");
    // ---------- Armero (pared izquierda, z ≈ 7,5): panel perforado con 6 huecos; se compra en Intendencia ----------
    {
      const g = new THREE.Group(); g.position.set(ARMERO.x, 0, ARMERO.z); g.rotation.y = ARMERO.yaw; into.add(g); g.updateMatrixWorld(true);
      box(4.4, 2.6, 0.08, 0, 1.95, 0.04, dark, g);
      box(4.6, 0.1, 0.18, 0, 3.3, 0.09, steel, g); box(4.6, 0.1, 0.18, 0, 0.6, 0.09, steel, g);
      box(0.06, 2.6, 0.04, -2.25, 1.95, 0.1, glowC, g); box(0.06, 2.6, 0.04, 2.25, 1.95, 0.1, glowC, g);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        const lx = (c - 1) * 1.42, ly = 2.6 - r * 1.15;
        box(0.9, 0.04, 0.12, lx, ly - 0.32, 0.12, steel, g); // repisa del hueco
        for (const s of [-0.38, 0.38]) box(0.04, 0.12, 0.14, lx + s, ly - 0.26, 0.16, steel, g); // ganchos
        const at = new THREE.Vector3(lx, ly, 0.22); g.localToWorld(at); this.rackSlots.push({ at, uid: null, obj: null });
      }
      this.buildHueco(g, canvasPlane);
      const sg = label(() => t("hb.rack"), "#e0a030"); sg.position.set(0, 3.6, 0.1); g.add(sg); compacta(g); // (estante a estante eran 21 llamadas de dibujo)
      cProps.push({ id: "rack", position: new THREE.Vector3(-22.6, 0, ARMERO.z), radius: 3, label: "rack", object: g });
    }

    // ---------- Pared frontal (z = 0): máquina de bebidas, fuente de agua, tablón y radio ----------
    {
      begin("vending");
      // Máquina de bebidas
      const v = new THREE.Group(); v.position.set(-8, 0, 0.5); into.add(v);
      box(1.3, 2.1, 0.9, 0, 1.05, 0, new THREE.MeshStandardMaterial({ color: 0xb8342e, metalness: 0.3, roughness: 0.5 }), v);
      const front = canvasPlane(1.0, 1.5, 256, (c, W, H) => {
        c.fillStyle = "#0b1218"; c.fillRect(0, 0, W, H); const cols = ["#ff5050", "#40d0ff", "#f2c040", "#7aff8a"];
        for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { c.fillStyle = cols[(r + k) % 4]; c.fillRect(22 + k * 56, 24 + r * 70, 34, 52); c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(26 + k * 56, 28 + r * 70, 6, 44); }
        c.fillStyle = "#f2f2ee"; c.font = "bold 30px monospace"; c.textAlign = "center"; c.fillText(`${DRINK_PRICE} CR`, W / 2, H - 22);
      });
      front.position.set(-0.1, 1.25, 0.46); v.add(front);
      box(0.18, 0.5, 0.04, 0.5, 1.3, 0.46, glowA, v); box(0.8, 0.18, 0.06, -0.1, 0.32, 0.46, dark, v);
      cWorld.push(new THREE.Box3(new THREE.Vector3(-8.7, 0, 0), new THREE.Vector3(-7.3, 2.1, 1)));
      cProps.push({ id: "vending", position: new THREE.Vector3(-8, 0, 1.4), radius: 2, label: "vending", object: v });
      begin("cooler");
      // Fuente de agua
      const w = new THREE.Group(); w.position.set(-5.8, 0, 0.35); into.add(w);
      box(0.5, 1.0, 0.45, 0, 0.5, 0, new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.6 }), w);
      const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 18), new THREE.MeshStandardMaterial({ color: 0x7fc8ff, transparent: true, opacity: 0.55, roughness: 0.1 }));
      jug.position.y = 1.27; w.add(jug);
      cWorld.push(new THREE.Box3(new THREE.Vector3(-6.1, 0, 0), new THREE.Vector3(-5.5, 1.5, 0.6)));
      cProps.push({ id: "cooler", position: new THREE.Vector3(-5.8, 0, 1.2), radius: 1.6, label: "cooler", object: w });
      begin("board");
      // Tablón de anuncios
      const b = new THREE.Group(); b.position.set(0, 0, 0.03); into.add(b);
      box(3.2, 1.7, 0.05, 0, 2.1, 0, wood, b);
      box(3.0, 1.5, 0.02, 0, 2.1, 0.035, new THREE.MeshStandardMaterial({ color: 0xb89466, roughness: 0.95 }), b);
      const notes: [number, number, number, string, string][] = [[-1.05, 2.45, -0.06, "#f8f0c8", t("hb.note.0")], [0, 2.4, 0.04, "#cfe8ff", t("hb.note.1")], [1.0, 2.5, -0.03, "#ffd6d6", t("hb.note.2")], [-0.6, 1.75, 0.05, "#e0ffd8", t("hb.note.3")], [0.7, 1.75, -0.05, "#f8f0c8", t("hb.note.4")]];
      for (const [x, y, rot, col, txt] of notes) {
        const n = canvasPlane(0.78, 0.55, 220, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.fillStyle = "#2a2a2a"; c.font = "bold 20px sans-serif"; c.textAlign = "center"; wrapText(c, txt, W / 2, 34, W - 18, 24); c.fillStyle = "#d33"; c.beginPath(); c.arc(W / 2, 8, 6, 0, Math.PI * 2); c.fill(); });
        n.position.set(x, y, 0.05); n.rotation.z = rot; b.add(n);
      }
      cProps.push({ id: "board", position: new THREE.Vector3(0, 0, 1.4), radius: 2.2, label: "board", object: b });
      begin("radio");
      // Radio sobre una mesita
      const r = new THREE.Group(); r.position.set(8, 0, 0.55); into.add(r);
      box(1.4, 0.06, 0.7, 0, 0.8, 0, wood, r); for (const [x, z] of [[-0.62, -0.28], [0.62, -0.28], [-0.62, 0.28], [0.62, 0.28]]) box(0.05, 0.8, 0.05, x, 0.4, z, steel, r);
      box(0.8, 0.42, 0.3, 0, 1.04, 0, new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.5, roughness: 0.4 }), r);
      this.speaker = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 20), dark); this.speaker.rotation.x = Math.PI / 2; this.speaker.position.set(-0.2, 1.04, 0.16); r.add(this.speaker);
      this.radioCv.width = 192; this.radioCv.height = 64; this.radioTex = new THREE.CanvasTexture(this.radioCv); this.radioTex.colorSpace = THREE.SRGBColorSpace;
      const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), new THREE.MeshBasicMaterial({ map: this.radioTex, toneMapped: false })); disp.position.set(0.17, 1.1, 0.152); r.add(disp);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6), steel); ant.position.set(0.32, 1.5, -0.08); ant.rotation.z = -0.4; r.add(ant);
      cWorld.push(new THREE.Box3(new THREE.Vector3(7.3, 0, 0.2), new THREE.Vector3(8.7, 1.25, 0.9)));
      cProps.push({ id: "radio", position: new THREE.Vector3(8, 0, 1.5), radius: 2, label: "radio", object: r });
      this.drawRadio();
    }

    begin("bag");
    // ---------- Saco de boxeo (colgado del techo, cerca de la puerta sellada) ----------
    {
      const p = this.bag.pivot; p.position.set(-18, 7.3, 24.5); into.add(p);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 4.6), steel); chain.position.y = -2.3; p.add(chain);
      const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 1.35, 20), new THREE.MeshStandardMaterial({ color: 0x8a2a24, roughness: 0.7 }));
      sack.position.y = -5.3; sack.castShadow = true; p.add(sack);
      for (const y of [-4.75, -5.85]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.08, 20), dark); band.position.y = y; p.add(band); }
      sack.userData.onShot = () => this.hitBag(1); cShoot.push(sack);
      cWorld.push(new THREE.Box3(new THREE.Vector3(-18.35, 1.3, 24.15), new THREE.Vector3(-17.65, 2.7, 24.85)));
    }

    // ---------- Decoración: bancos, macetas, cajas y carteles ----------
    begin("benches");
    for (const x of [-1.3, 1.3]) { // (79b: los dos bancos juntos, como un conjunto colocable)
      const g = new THREE.Group(); g.position.set(x, 0, 22.5); into.add(g);
      box(2.4, 0.08, 0.5, 0, 0.46, 0, wood, g); box(2.4, 0.4, 0.06, 0, 0.75, -0.24, wood, g);
      for (const s of [-1, 1]) box(0.06, 0.46, 0.45, s * 1.05, 0.23, 0, steel, g);
      cWorld.push(new THREE.Box3(new THREE.Vector3(x - 1.2, 0, 22.2), new THREE.Vector3(x + 1.2, 0.5, 22.8)));
    }
    begin("plants");
    for (const [x, z] of [[-1.5, -0.6], [-0.5, -0.75], [0.55, -0.6], [1.5, -0.7], [-0.9, 0.6], [0.9, 0.65]]) { // (79b: macetero agrupado)
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.6, 14), new THREE.MeshStandardMaterial({ color: 0x5a5f66, roughness: 0.7 })); pot.position.set(x, 0.3, z); pot.castShadow = true; into.add(pot);
      const leaf = new THREE.MeshStandardMaterial({ color: 0x3f7a42, roughness: 0.8 });
      for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9 + (i % 3) * 0.25, 5), leaf); const a = (i / 7) * Math.PI * 2; l.position.set(x + Math.cos(a) * 0.1, 0.95, z + Math.sin(a) * 0.1); l.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); into.add(l); }
      cWorld.push(new THREE.Box3(new THREE.Vector3(x - 0.35, 0, z - 0.35), new THREE.Vector3(x + 0.35, 0.6, z + 0.35)));
    }
    {
      begin("crates");
      const crate = new THREE.MeshStandardMaterial({ color: 0x55606a, roughness: 0.75 }), strap = new THREE.MeshStandardMaterial({ color: 0xd08a2a, roughness: 0.6 });
      for (const [x, y, z, s] of [[19.6, 0.45, 25.4, 0.9], [20.6, 0.45, 25.6, 0.9], [20.1, 1.25, 25.5, 0.7], [18.6, 0.35, 26.2, 0.7]] as const) {
        box(s, s, s, x, y, z, crate); box(s + 0.01, 0.08, s + 0.01, x, y, z, strap);
        cWorld.push(new THREE.Box3(new THREE.Vector3(x - s / 2, y - s / 2, z - s / 2), new THREE.Vector3(x + s / 2, y + s / 2, z + s / 2)));
      }
    }
    const poster = (title: string, sub: string, col: string, x: number, z: number, ry: number) => {
      const m = canvasPlane(1.4, 2.0, 280, (c, W, H) => {
        const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, col); gr.addColorStop(1, "#10151a"); c.fillStyle = gr; c.fillRect(0, 0, W, H);
        c.strokeStyle = "rgba(255,255,255,.25)"; c.lineWidth = 3; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(W / 2, H * 0.42, 30 + i * 18, 0, Math.PI * 2); c.stroke(); }
        c.fillStyle = "#fff"; c.font = "bold 34px monospace"; c.textAlign = "center"; wrapText(c, title, W / 2, H * 0.74, W - 20, 36);
        c.font = "18px monospace"; c.fillStyle = "rgba(255,255,255,.75)"; wrapText(c, sub, W / 2, H * 0.9, W - 20, 20);
      });
      m.position.set(x, 2.3, z); m.rotation.y = ry; into.add(m);
    };
    begin("posters");
    poster(t("hb.poster.0"), t("hb.poster.0s"), "#2a6a9a", -10.6, 0.10, 0);
    poster(t("hb.poster.1"), t("hb.poster.1s"), "#9a3a2a", 23.90, 20.97, -Math.PI / 2);
    poster(t("hb.poster.2"), t("hb.poster.2s"), "#3a7a4a", -8.2, 0.10, 0);
    poster(t("hb.poster.3"), t("hb.poster.3s"), "#6a3a9a", 2.8, 0.10, 0);

    begin("drones");
    // ---------- Drones de mantenimiento ----------
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.4, roughness: 0.35 }));
      body.scale.y = 0.75; g.add(body);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 24), dark); ring.rotation.x = Math.PI / 2; g.add(ring);
      for (let k = 0; k < 4; k++) { const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 10), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.4 })); const a = (k * Math.PI) / 2; rotor.position.set(Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3); g.add(rotor); }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7fe6ff })); eye.position.set(0, 0, 0.2); g.add(eye);
      const brush = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.4), steel); brush.position.set(0, -0.3, 0); g.add(brush);
      g.position.set((i - 1) * 0.6, 1.4, 18); into.add(g); // (79b: salen juntos de su base y luego vuelan por el hall)
      body.userData.onShot = () => this.droneHit(d); cShoot.push(body);
      const d = { g, eye, target: this.randomSpot(), flee: 0, vel: new THREE.Vector3(), phase: Math.random() * 6 };
      this.drones.push(d);
    }
      this.buildExtras(begin, () => into, (b) => cWorld.push(b), (o) => cShoot.push(o), (p) => cProps.push(p), { steel, dark, wood, box, canvasPlane });
    // Huellas de colisión y puntos de uso en coordenadas locales del grupo (el grupo aún está en el origen).
    for (const [id, it] of this.items) {
      // (79b) Los muebles de suelo se modelaron en coordenadas del hall: se centran en su grupo para que la pose
      //  guardada sea el centro de su huella.
      if (isFloorFurniture(id) && !it.group.userData.centrado) {
        it.group.updateMatrixWorld(true);
        const c = new THREE.Box3().setFromObject(it.group).getCenter(new THREE.Vector3()); c.y = 0;
        for (const ch of it.group.children) ch.position.sub(c);
        for (const b of it.boxWorld) b.translate(c.clone().negate());
        for (const pr of it.props) pr.position.sub(c);
      }
      it.group.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(it.group.matrixWorld).invert();
      it.boxLocal = it.boxSrc.map((m) => new THREE.Box3().setFromObject(m).applyMatrix4(inv));
      it.boxLocal.push(...it.boxWorld.map((b) => b.clone().applyMatrix4(inv)));
      it.boxes = it.boxLocal.map((b) => b.clone().applyMatrix4(it.group.matrixWorld));
      it.propLocal = it.props.map((p) => p.position.clone().applyMatrix4(inv));
    }
    this.shootables = shootables;
    // Atrezo: rugosidad variable y normales suaves también en los objetos del hall (antes eran colores planos).
    for (const it of this.items.values()) dressObject(it.group, 0.8);
    this.apply(new Set());
    this.buildShowcase();
    this.buildHallBoard();
    onLang(() => { this.rotulos.forEach((f) => f()); this.drawStory(); this.drawRecords(this.records); });
  }

  /** Lo que se ve donde irá el armero: dos raíles atornillados con sus seis soportes, el cable de la luz recogido y la marca
   *  de reserva pintada en el suelo. Ocupa el mismo sitio y desaparece al montarlo. */
  private buildHueco(sitio: THREE.Object3D, plano: (w: number, h: number, px: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, rotula?: boolean) => THREE.Mesh) {
    const g = this.hueco, P: PropPart[] = []; g.position.copy(sitio.position); g.rotation.copy(sitio.rotation); g.name = "hueco_armero";
    const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, c = 0.008): PropPart => ({ shape: "box", role, w, h, d, x, y, z, c });
    const T = (x: number, y: number, z: number, r = 0.016): PropPart => ({ shape: "cyl", role: "steel", r, h: 0.018, x, y, z, rot: [Math.PI / 2, 0, 0], seg: 6 });
    for (const y of [2.62, 1.47]) {
      P.push(B("metal", 4.1, 0.09, 0.03, 0, y, 0.015), B("dark", 4.06, 0.026, 0.03, 0, y, 0.034, 0.004)); // (raíl con su ranura)
      for (const x of [-1.42, 0, 1.42]) { P.push(B("metal", 0.17, 0.2, 0.035, x, y, 0.045, 0.014), B("dark", 0.06, 0.05, 0.05, x, y - 0.03, 0.075)); for (const s of [-1, 1]) P.push(T(x + s * 0.055, y + 0.065, 0.066), T(x + s * 0.055, y - 0.072, 0.066)); }
      for (const s of [-1, 1]) P.push(B("dark", 0.05, 0.12, 0.05, s * 2.06, y, 0.025), T(s * 1.86, y, 0.05, 0.02));
    }
    // Caja de la luz del panel, con el cable recogido y la tapa ciega
    P.push(B("metal", 0.22, 0.3, 0.07, 2.32, 2.05, 0.035, 0.014), B("dark", 0.15, 0.19, 0.02, 2.32, 2.07, 0.075), T(2.25, 1.94, 0.074, 0.012), T(2.39, 1.94, 0.074, 0.012),
      { shape: "tube", role: "rubber", r: 0.011, seg: 22, x: 0, y: 0, z: 0, pts: [[2.32, 1.9, 0.05], [2.33, 1.74, 0.07], [2.24, 1.66, 0.07], [2.2, 1.76, 0.06], [2.3, 1.8, 0.075], [2.36, 1.7, 0.06], [2.27, 1.6, 0.05], [2.16, 1.62, 0.03]] });
    for (const m of coverMeshes(P, 0xe0a030)) { m.castShadow = m.name !== "steel"; g.add(m); }
    const marca = plano(4.4, 1.1, 1024, (c, W, H) => {
      c.clearRect(0, 0, W, H); c.strokeStyle = c.fillStyle = "rgba(226,168,64,.85)"; c.lineWidth = 9; const e = 90;
      for (const [x, y, sx, sy] of [[8, 8, 1, 1], [W - 8, 8, -1, 1], [8, H - 8, 1, -1], [W - 8, H - 8, -1, -1]] as const) { c.beginPath(); c.moveTo(x + sx * e, y); c.lineTo(x, y); c.lineTo(x, y + sy * e); c.stroke(); }
      c.font = "600 62px 'Arial Narrow', Arial, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; const txt = t("hb.hueco").split("").join("\u200a"); c.fillText(txt, W / 2, H / 2);
      const w = c.measureText(txt).width / 2 + 26; for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = W / 2 + s * (w + 12 + i * 24); c.beginPath(); c.moveTo(x, H / 2 + 20); c.lineTo(x + 11, H / 2 - 20); c.lineTo(x + 22, H / 2 - 20); c.lineTo(x + 11, H / 2 + 20); c.fill(); }
      c.globalCompositeOperation = "destination-out"; for (let i = 0; i < 900; i++) { c.globalAlpha = Math.random() * 0.7; c.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 9, 1 + Math.random() * 3); } // (pintura pisada)
      c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    }, true);
    const mp = marca.material as THREE.MeshBasicMaterial, luz = new THREE.MeshStandardMaterial({ map: mp.map, transparent: true, roughness: 0.8, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); mp.dispose(); marca.material = luz;
    marca.rotation.x = -Math.PI / 2; marca.position.set(0, 0.014, 1.0); marca.receiveShadow = true; g.add(marca); this.scene.add(g);
  }

  /** Quita de una copia lo que no es parte del objeto: dianas invisibles, hologramas, haces y mallas con esqueleto. */
  private soloVisible(g: THREE.Object3D) { const f: THREE.Object3D[] = []; g.traverse((o) => { if (o.userData.oculto || o.userData.sinIcono || (o as THREE.SkinnedMesh).isSkinnedMesh) f.push(o); }); for (const o of f) o.removeFromParent(); }
  /** Copia del grupo de un mueble para dibujar su silueta en la tienda (no toca el objeto del hall). */
  iconGroup(id: FurnId): THREE.Object3D | null {
    if (esLote(id)) return maquetaLote(id);
    const it = this.items.get(id); if (!it) return null;
    const g = new THREE.Group();
    if (id === "posters") {
      // (carteles: cuatro planos repartidos por todo el hall; el icono enseña uno, centrado y de frente)
      const first = it.group.children[0];
      if (first) { const c = first.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); g.add(c); }
      return g;
    }
    const c = it.group.clone(true); this.soloVisible(c); g.add(c); const st = this.ocio.estampa(id); if (st) { c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); g.add(st); }
    return g;
  }

  /** Vitrina de coleccionables (★3): panel en la pared del fondo, en el tramo sin columnas (x −12, z 27,8), sobre 1,3 m y sin collider
   *  nuevo (no bloquea paso ni puestos). 12 huecos (4×3): poseído muestra la pieza y su nombre; si no, «?». */
  private buildShowcase() {
    const g = new THREE.Group(); g.position.set(PANELES.coleccion.x, 2.6, PANELES.coleccion.z); g.rotation.y = PANELES.coleccion.yaw; this.scene.add(g);
    const dark = new THREE.MeshStandardMaterial({ color: 0x23282e, metalness: 0.4, roughness: 0.55 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a939c, metalness: 0.6, roughness: 0.4 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.6, 0.12), dark); back.castShadow = back.receiveShadow = true; g.add(back); marco(g, 5.4, 2.6, 0, 0.12);
    const plane = (w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void) => {
      const cv = document.createElement("canvas"); cv.width = 512; cv.height = Math.max(32, Math.round(512 * h / w));
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const pinta = () => { draw(cv.getContext("2d")!, cv.width, cv.height); tx.needsUpdate = true; }; pinta(); this.rotulos.push(pinta);
      return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }));
    };
    const head = plane(2.6, 0.36, (c, W, H) => { c.fillStyle = "#11161b"; c.fillRect(0, 0, W, H); c.fillStyle = "#7fe6ff"; c.fillRect(0, 0, W, 4); c.fillStyle = "#e8eef2"; c.font = "bold 50px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t("hc.title"), W / 2, H / 2 + 2); });
    head.position.set(0, 1.05, 0.08); g.add(head);
    const geo = (kind: string) => kind === "cono" ? new THREE.ConeGeometry(0.14, 0.34, 12) : kind === "disco" ? new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20) : kind === "aro" ? new THREE.TorusGeometry(0.15, 0.035, 8, 20) : kind === "ico" ? new THREE.IcosahedronGeometry(0.17, 0) : kind === "caja" ? new THREE.BoxGeometry(0.3, 0.3, 0.18) : new THREE.CylinderGeometry(0.09, 0.09, 0.34, 14);
    COLLECTIBLES.forEach((c, i) => {
      const col = i % 4, row = Math.floor(i / 4), x = (col - 1.5) * 1.32, y = 0.62 - row * 0.72;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.42), steel); shelf.position.set(x, y - 0.28, 0.26); shelf.castShadow = shelf.receiveShadow = true; g.add(shelf);
      const item = new THREE.Mesh(geo(c.kind), new THREE.MeshStandardMaterial({ color: c.color, metalness: 0.3, roughness: 0.5 }));
      item.position.set(x, y, 0.27); item.castShadow = true; if (c.kind === "aro") item.rotation.x = Math.PI / 2; g.add(item); vistePieza(item, c.id, [0.56, 0.44, 0.34], { suelo: y - 0.255, aviva: 0.25 });
      const name = plane(1.15, 0.2, (cc, W, H) => { cc.fillStyle = "#11161b"; cc.fillRect(0, 0, W, H); cc.fillStyle = "#e8eef2"; cc.font = "bold 50px monospace"; cc.textAlign = "center"; cc.textBaseline = "middle"; cc.fillText(t(`hc.${c.id}.name`), W / 2, H / 2 + 2, W - 16); });
      name.position.set(x, y - 0.44, 0.08); g.add(name);
      const empty = plane(0.5, 0.5, (cc, W, H) => { cc.fillStyle = "#3a3f46"; cc.fillRect(0, 0, W, H); cc.fillStyle = "#7fe6ff"; cc.font = "bold 180px monospace"; cc.textAlign = "center"; cc.textBaseline = "middle"; cc.fillText("?", W / 2, H / 2); });
      empty.position.set(x, y, 0.08); g.add(empty);
      this.showcaseSlots.push({ item, name, empty });
    });
    compacta(g);
    // Placa de historias (historias-vitrina): bajo la vitrina, en la misma pared (centro y 0,82; sobre
    // 0,38 m), sin collider nuevo ni tocar puestos/centro. Rotación automática cada 12 s: el punto de
    //  uso «leer historia» exigiría cablear el prompt en main.ts (fuera de esta tarea).
    const pg = new THREE.Group(); pg.position.set(PANELES.coleccion.x, 0.82, PANELES.coleccion.z); pg.rotation.y = PANELES.coleccion.yaw; this.scene.add(pg);
    const pback = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.88, 0.12), dark); pback.castShadow = pback.receiveShadow = true; pg.add(pback);
    this.storyCv.width = 1024; this.storyCv.height = 144;
    this.storyTex = new THREE.CanvasTexture(this.storyCv); this.storyTex.colorSpace = THREE.SRGBColorSpace;
    const splane = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.73), new THREE.MeshBasicMaterial({ map: this.storyTex, toneMapped: false }));
    splane.position.set(0, 0, 0.08); pg.add(splane);
    this.setCollectibles(new Set());
  }
  /** Muestra en la vitrina qué está poseído (el carril A pasará los ids del guardado aquí) y fija la
   *  historia mostrada: si el actual dejó de estar poseído, vuelve al primero poseído o a la vacía. */
  setCollectibles(ids: ReadonlySet<string>) {
    for (const [i, s] of collectState(ids).entries()) { const slot = this.showcaseSlots[i]; if (!slot) continue; slot.item.visible = s.owned; slot.name.visible = s.owned; slot.empty.visible = !s.owned; }
    this.storyIds = new Set(ids);
    if (this.storyId == null || !this.storyIds.has(this.storyId)) this.storyId = collectState(this.storyIds).find((s) => s.owned)?.id ?? null;
    this.storyT = 0;
    this.drawStory();
  }
  /** Repinta la placa: nombre + historia del seleccionado, o título + pista si no hay ninguno. */
  private drawStory() {
    const c = this.storyCv.getContext("2d"); if (!c) return;
    const W = this.storyCv.width, H = this.storyCv.height;
    c.fillStyle = "#11161b"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#7fe6ff"; c.fillRect(0, 0, W, 4);
    c.textAlign = "center"; c.textBaseline = "alphabetic";
    c.fillStyle = "#e8eef2"; c.font = "bold 34px monospace";
    c.fillText(this.storyId ? t(`hc.${this.storyId}.name`) : t("hc.title"), W / 2, 48);
    c.fillStyle = "#cfe3ee"; c.font = "27px sans-serif";
    wrapText(c, this.storyId ? t(`hc.${this.storyId}.story`) : t("hc.hint"), W / 2, 92, W - 96, 34);
    if (this.storyTex) this.storyTex.needsUpdate = true;
  }

  /** Panel que reacciona (★4): trofeos de jefe y marcador de récords en la pared del fondo
   *  (x 12, entre columnas; el mueble tiene fondo para tapar la tira de luz que baja por ahí). Sin collider
   *  nuevo: no toca puestos, paso ni el centro decorable. 10 medallas (2×5) + marcador dinámico. */
  private buildHallBoard() {
    const g = new THREE.Group(); g.position.set(PANELES.honores.x, 2.3, PANELES.honores.z); g.rotation.y = PANELES.honores.yaw; this.scene.add(g);
    const dark = new THREE.MeshStandardMaterial({ color: 0x23282e, metalness: 0.4, roughness: 0.55 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.9, 0.5), dark); back.position.z = -0.19; back.castShadow = back.receiveShadow = true; g.add(back); marco(g, 5.6, 2.9, -0.19, 0.5);
    const plane = (w: number, h: number, px: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void) => {
      const cv = document.createElement("canvas"); cv.width = px; cv.height = Math.max(16, Math.round(px * h / w));
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const pinta = () => { draw(cv.getContext("2d")!, cv.width, cv.height); tx.needsUpdate = true; }; pinta(); this.rotulos.push(pinta);
      return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false }));
    };
    const head = plane(3.2, 0.36, 512, (c, W, H) => { c.fillStyle = "#11161b"; c.fillRect(0, 0, W, H); c.fillStyle = "#d8a84a"; c.fillRect(0, 0, W, 4); c.fillStyle = "#e8eef2"; c.font = "bold 34px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t("hr.title"), W / 2, H / 2 + 2); });
    head.position.set(0, 1.26, 0.08); g.add(head);
    const golds = [0xd8a84a, 0xc0c8d0, 0xb0703a, 0x9a7ab8, 0xd8a84a, 0xc0c8d0, 0x7ac8e8, 0xc0c8d0, 0xb87ad0, 0xd8a84a];
    BOSS_TROPHIES.forEach((tr, i) => {
      const col = i % 5, row = Math.floor(i / 5), x = (col - 2) * 1.08, y = 0.8 - row * 0.66;
      const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20), new THREE.MeshStandardMaterial({ color: golds[i % golds.length], metalness: 0.65, roughness: 0.35 }));
      medal.rotation.x = Math.PI / 2; medal.position.set(x, y, 0.14); medal.castShadow = true; g.add(medal); vistePieza(medal, "medalla-jefe", [0.44, 0.44, 0.2], { tinte: golds[i % golds.length], aviva: 0.12 });
      const label = plane(1.0, 0.18, 512, (c, W, H) => { c.fillStyle = "#11161b"; c.fillRect(0, 0, W, H); c.fillStyle = "#e8eef2"; c.font = "bold 44px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(`${tr.stage.replace("e", "")} · ${t(`dummy.${tr.boss}`)}`.toUpperCase(), W / 2, H / 2 + 2, W - 24); });
      label.position.set(x, y - 0.29, 0.08); g.add(label);
      const dim = plane(0.34, 0.34, 128, (c, W, H) => { c.fillStyle = "#3a3f46"; c.fillRect(0, 0, W, H); c.fillStyle = "#7fe6ff"; c.font = "bold 64px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("?", W / 2, H / 2); });
      dim.position.set(x, y, 0.08); g.add(dim);
      this.trophySlots.push({ medal, label, dim });
    });
    compacta(g);
    this.boardCv.width = 1024; this.boardCv.height = 168;
    this.boardCtx = this.boardCv.getContext("2d");
    this.boardTex = new THREE.CanvasTexture(this.boardCv); this.boardTex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.85), new THREE.MeshBasicMaterial({ map: this.boardTex, toneMapped: false }));
    board.position.set(0, -0.98, 0.08); g.add(board);
    this.setHallSummary(emptyHallSummary());
  }
  private records: HallRecords = sanitiseRecords(undefined);
  private drawRecords(rec: HallRecords) {
    this.records = rec;
    const c = this.boardCtx; if (!c) return;
    const W = this.boardCv.width, H = this.boardCv.height;
    c.fillStyle = "#11161b"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#7fe6ff"; c.fillRect(0, 0, W, 4);
    c.font = "bold 30px monospace"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "#e8eef2"; c.fillText(t("hr.records"), W / 2, 30);
    const cols: [string, number][] = [[t("hr.survival"), rec.survival], [t("hr.defense"), rec.defense], [t("hr.shaft"), rec.shaft], [t("hr.gallery"), rec.gallery]];
    cols.forEach(([name, v], i) => {
      const x = W * (i + 0.5) / 4;
      c.fillStyle = "#9fb2bf"; c.font = "bold 20px monospace"; c.fillText(name, x, 82);
      c.fillStyle = "#ffd0ec"; c.font = "bold 52px monospace"; c.fillText(formatRecord(v), x, 128);
    });
    if (this.boardTex) this.boardTex.needsUpdate = true;
  }
  /** Enciende/apaga los trofeos y repinta el marcador de récords (por defecto, todo apagado). */
  setHallSummary(summary: HallSummary) {
    for (const [i, tr] of trophyState(summary.bosses).entries()) {
      const slot = this.trophySlots[i]; if (!slot) continue;
      slot.medal.visible = tr.owned; slot.label.visible = tr.owned; slot.dim.visible = !tr.owned;
    }
    this.drawRecords(sanitiseRecords(summary.records)); this.jefe = [...trophyState(summary.bosses)].reverse().find((x) => x.owned)?.boss ?? null;
  }


  /** Pone en el hall lo comprado y coloca los muebles de suelo donde diga `placed` (con sus colisiones, blancos y usos).
   *  Los de pared, el armero (sin comprar, se ve su hueco) y la tienda conservan su sitio; un mueble de suelo sin pose queda en el almacén. */

  apply(owned: Set<string>, placed: PlacedFurniture[] = this.placed) {
    this.placed = placed; this.hooks.viste(owned);
    const byId = new Map(placed.map((p) => [p.id, p] as const));
    for (const [id, it] of this.items) {
      const pose = isFloorFurniture(id) ? byId.get(id) : undefined;
      const on = id === "shop" ? true : pose ? true : !isFloorFurniture(id) && owned.has(id);
      if (on !== it.on) {
        it.on = on;
        if (on) { this.scene.add(it.group); this.colliders.push(...it.boxes); this.shootables.push(...it.shoot); }
        else {
          this.scene.remove(it.group);
          for (const b of it.boxes) { const i = this.colliders.indexOf(b); if (i >= 0) this.colliders.splice(i, 1); }
          for (const o of it.shoot) { const i = this.shootables.indexOf(o); if (i >= 0) this.shootables.splice(i, 1); }
          if (id === "radio" && this.station !== "ambient") { this.station = "off"; this.nextStation(true); }
        }
      }
      if (on && pose) this.setPose(it, pose);
    }
    this.hueco.visible = !this.owned("rack"); this.ocio.aplica((id) => this.owned(id));
  }
  private placed: PlacedFurniture[] = [];
  /** Mueve el grupo, recalcula sus colisionadores y desplaza con él sus puntos de uso. */
  private setPose(it: FItem, pose: FurnPose) {
    it.group.position.set(pose.x, 0, pose.z);
    it.group.rotation.y = pose.rot * Math.PI / 180;
    it.group.updateMatrixWorld(true);
    for (let i = 0; i < it.boxLocal.length; i++) it.boxes[i].copy(it.boxLocal[i]).applyMatrix4(it.group.matrixWorld);
    for (let i = 0; i < it.props.length; i++) it.props[i].position.copy(it.propLocal[i]).applyMatrix4(it.group.matrixWorld);
  }
  /** Clon semitransparente de un mueble para el fantasma de colocación (material compartido verde/rojo). */
  makeGhost(id: string): THREE.Object3D | null {
    const it = this.items.get(id as FurnId); if (!it) return null;
    const g = it.group.clone(true); this.soloVisible(g); const st = this.ocio.estampa(id); if (st) g.add(st);
    const mat = new THREE.MeshBasicMaterial({ color: 0x7aff9a, transparent: true, opacity: 0.45, depthWrite: false });
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = mat; });
    g.userData.ghostMat = mat;
    return g;
  }
  owned(id: FurnId) { return !!this.items.get(id)?.on; }
  /** Puntos de uso de lo que está en el hall. */
  activeProps() { const out: HallProp[] = []; for (const it of this.items.values()) if (it.on) out.push(...it.props); return out; }

  /** Juegos y aparatos de ocio. */ private ocio!: HallOcio;
  /** Último jefe de etapa vencido (para el proyector). */ private jefe: string | null = null;
  /** Modelos de ocio listos para dibujar sus siluetas (al abrir la tienda). */ cargaOcio() { return this.ocio.cargaTodo(); }
  /** Has disparado: el perro robot se asusta si está cerca. */ disparo() { this.ocio.disparo(); }

  // ---------- Objetos nuevos de la tienda ----------
  private buildExtras(begin: (id: FurnId) => void, into: () => THREE.Object3D, addBox: (b: THREE.Box3) => void, addShoot: (o: THREE.Object3D) => void, addProp: (p: HallProp) => void,
    k: { steel: THREE.Material; dark: THREE.Material; wood: THREE.Material; box: (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent?: THREE.Object3D) => THREE.Mesh; canvasPlane: (w: number, h: number, px: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, rotula?: boolean) => THREE.Mesh }) {
    const { steel, dark, wood, box, canvasPlane } = k;
    // Terminal de Intendencia (siempre está; pared derecha, cerca de la entrada)
    begin("shop");
    {
      const g = new THREE.Group(); g.position.set(TIENDA.x, 0, TIENDA.z); g.rotation.y = TIENDA.yaw; into().add(g);
      box(1.1, 1.0, 0.6, 0, 0.5, 0, new THREE.MeshStandardMaterial({ color: 0x3a4a3a, roughness: 0.6 }), g);
      // Puesto de trabajo: zócalo, encimera, dos cajoneras con tirador y rejilla, y el pie del monitor
      box(1.14, 0.09, 0.62, 0, 0.045, -0.01, dark, g); box(1.18, 0.05, 0.68, 0, 1.02, 0.02, wood, g); box(0.012, 0.8, 0.012, 0, 0.53, 0.3, dark, g);
      for (const sx of [-0.275, 0.275]) { for (const y of [0.83, 0.62]) { box(0.5, 0.18, 0.02, sx, y, 0.305, steel, g); box(0.2, 0.022, 0.03, sx, y + 0.03, 0.325, dark, g); } for (let i = 0; i < 5; i++) box(0.36, 0.018, 0.015, sx, 0.2 + i * 0.055, 0.303, dark, g); }
      box(0.34, 0.03, 0.2, 0, 1.06, -0.14, dark, g); box(0.07, 0.2, 0.05, 0, 1.12, -0.2, steel, g); box(0.4, 0.02, 0.14, -0.06, 1.055, 0.16, dark, g); box(0.16, 0.05, 0.22, 0.42, 1.07, 0.1, steel, g);
      box(1.0, 0.7, 0.08, 0, 1.4, -0.18, dark, g);
      const sc = canvasPlane(0.9, 0.6, 256, (c, W, H) => { c.fillStyle = "#0e1a12"; c.fillRect(0, 0, W, H); c.fillStyle = "#7aff9a"; c.font = "bold 24px monospace"; c.textAlign = "center"; c.fillText(t("fs.screen1"), W / 2, 50); c.font = "18px monospace"; c.fillText(t("fs.screen2"), W / 2, 90); c.strokeStyle = "#f2c040"; c.lineWidth = 3; // (caja de suministro en isométrica, con su fleje)
        for (const q of [[[-34, 118], [0, 102], [34, 118], [0, 134], [-34, 118], [-34, 148], [0, 164], [34, 148], [34, 118]], [[0, 134], [0, 164]], [[-17, 110], [17, 126], [17, 156]]]) { c.beginPath(); q.forEach(([x, y], i) => (i ? c.lineTo(W / 2 + x, y) : c.moveTo(W / 2 + x, y))); c.stroke(); } }, true);
      sc.position.set(0, 1.4, -0.135); g.add(sc);
      const lab = canvasPlane(2.0, 0.34, 512, (c, W, H) => { c.fillStyle = "#11161b"; c.fillRect(0, 0, W, H); c.fillStyle = "#7aff9a"; c.fillRect(0, 0, W, 6); c.fillStyle = "#e8eef2"; c.font = "bold 44px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t("fs.sign"), W / 2, H / 2 + 3); }, true);
      lab.position.set(0, 2.5, -0.1); g.add(lab); // (por encima del cajón de la persiana)
      addBox(SHOP_COLLIDER_BOX.clone());
      addProp({ id: "furniture", position: new THREE.Vector3(TIENDA.x, 0, TIENDA.z - 1.15), radius: 2, label: "furniture", object: g });
    }
    // Acuario holográfico (pared del fondo, a la izquierda de la puerta del campo de tiro)
    begin("aquarium");
    {
      const g = new THREE.Group(); g.position.set(-10, 0, 27.4); into().add(g);
      box(2.6, 0.8, 0.8, 0, 0.4, 0, wood, g);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.2, 0.7), new THREE.MeshBasicMaterial({ color: 0x2a8ad8, transparent: true, opacity: 0.22, depthWrite: false })); glass.position.y = 1.42; g.add(glass);
      box(2.6, 0.06, 0.8, 0, 2.05, 0, dark, g);
      const sand = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.08, 0.65), new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 1 })); sand.position.y = 0.86; g.add(sand);
      const cols = [0xff9a40, 0x7fe6ff, 0xff5aa0, 0xf2e040, 0x9aff7a];
      for (let i = 0; i < 9; i++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), new THREE.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
        f.rotation.z = Math.PI / 2; g.add(f); this.fish.push({ m: f, a: Math.random() * 6, r: 0.4 + Math.random() * 0.7, y: 1.05 + Math.random() * 0.75, sp: 0.4 + Math.random() * 0.6 });
      }
      for (let i = 0; i < 5; i++) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.4 + Math.random() * 0.3, 4), new THREE.MeshStandardMaterial({ color: 0x3f9a52 })); w.position.set(-1 + i * 0.5, 1.05, -0.15); g.add(w); }
      addBox(new THREE.Box3(new THREE.Vector3(-11.3, 0, 27), new THREE.Vector3(-8.7, 2.1, 27.9)));
    }
    // Televisor con noticias de la simulación (pared del fondo, a la derecha de la puerta)
    begin("tv");
    {
      const g = new THREE.Group(); g.position.set(PANELES.tele.x, PANELES.tele.y, PANELES.tele.z); g.rotation.y = PANELES.tele.yaw; into().add(g);
      box(3.0, 1.75, 0.1, 0, 0, -0.05, dark, g);
      this.tvCv.width = 512; this.tvCv.height = 288; this.tvTex = new THREE.CanvasTexture(this.tvCv); this.tvTex.colorSpace = THREE.SRGBColorSpace;
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 1.6), new THREE.MeshBasicMaterial({ map: this.tvTex, toneMapped: false })); sc.position.z = 0.01; g.add(sc);
    }
    // Diana de dardos (pared izquierda, z = 17): dispara o golpea y te da la puntuación
    begin("dartboard");
    {
      const g = new THREE.Group(); g.position.set(PANELES.diana.x, PANELES.diana.y, PANELES.diana.z); g.rotation.y = PANELES.diana.yaw; into().add(g);
      const face = canvasPlane(0.9, 0.9, 256, (c, W) => {
        const r = W / 2; const rings = ["#1a1a1a", "#e8dcc0", "#c8302a", "#e8dcc0", "#2a8a3a", "#c8302a"];
        for (let i = 0; i < 6; i++) { c.fillStyle = rings[i]; c.beginPath(); c.arc(r, r, r * (1 - i * 0.16), 0, Math.PI * 2); c.fill(); }
        c.strokeStyle = "rgba(0,0,0,.4)"; for (let a = 0; a < 20; a++) { c.beginPath(); c.moveTo(r, r); c.lineTo(r + Math.cos((a * Math.PI) / 10) * r, r + Math.sin((a * Math.PI) / 10) * r); c.stroke(); }
      });
      face.position.z = 0.03; g.add(face);
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 32), wood); back.rotation.x = Math.PI / 2; g.add(back);
      g.updateMatrixWorld(true); this.dartCenter.setFromMatrixPosition(g.matrixWorld);
      face.userData.onShot = (pt?: THREE.Vector3) => this.dart(pt); addShoot(face);
    }
    // Rótulo de neón (pared del fondo, encima del acuario): tubos emisivos que parpadean de vez en cuando
    begin("neon");
    {
      const g = new THREE.Group(); g.position.set(PANELES.neon.x, PANELES.neon.y, PANELES.neon.z); g.rotation.y = PANELES.neon.yaw; into().add(g);
      const sign = canvasPlane(4, 1, 512, (c, W, H) => { c.clearRect(0, 0, W, H); c.font = "bold 84px monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.shadowColor = "#ff3aa0"; c.shadowBlur = 24; c.fillStyle = "#ffd0ec"; c.fillText("PROVING", W / 2, H * 0.32); c.shadowColor = "#3ad8ff"; c.fillStyle = "#d0f6ff"; c.fillText("GROUNDS", W / 2, H * 0.78); });
      const m = sign.material as THREE.MeshBasicMaterial; m.transparent = true; m.blending = THREE.AdditiveBlending; m.depthWrite = false; this.neonMats.push(m); g.add(sign);
    }
    // Alfombra grande en el centro del hall
    begin("rug");
    {
      const rug = canvasPlane(7, 4, 512, (c, W, H) => { c.fillStyle = "#3a2a4a"; c.fillRect(0, 0, W, H); c.strokeStyle = "#d8a84a"; c.lineWidth = 10; c.strokeRect(14, 14, W - 28, H - 28); c.lineWidth = 3; c.strokeRect(34, 34, W - 68, H - 68); c.fillStyle = "#7a4a8a"; for (let i = 0; i < 6; i++) { c.save(); c.translate(W / 2, H / 2); c.rotate((i * Math.PI) / 3); c.fillRect(-6, -90, 12, 180); c.restore(); } c.fillStyle = "#d8a84a"; c.beginPath(); c.arc(W / 2, H / 2, 30, 0, Math.PI * 2); c.fill(); });
      (rug.material as THREE.MeshBasicMaterial).toneMapped = true; rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.034, 18); into().add(rug);
    }
    // Cafetera (pared frontal, junto a la máquina de bebidas): el café recarga el equipamiento al momento
    begin("coffee");
    {
      const g = new THREE.Group(); g.position.set(-11, 0, 0.4); into().add(g);
      box(1.0, 0.95, 0.6, 0, 0.475, 0, wood, g);
      box(0.5, 0.6, 0.4, 0, 1.25, -0.02, new THREE.MeshStandardMaterial({ color: 0x2a2d32, metalness: 0.7, roughness: 0.3 }), g);
      box(0.08, 0.06, 0.04, 0.12, 1.42, 0.2, new THREE.MeshBasicMaterial({ color: 0x7aff8a }), g);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.09, 12), new THREE.MeshStandardMaterial({ color: 0xf2f2ee })); cup.position.set(0, 1.0, 0.1); g.add(cup);
      addBox(new THREE.Box3(new THREE.Vector3(-11.5, 0, 0.1), new THREE.Vector3(-10.5, 1.55, 0.7)));
      addProp({ id: "coffee", position: new THREE.Vector3(-11, 0, 1.4), radius: 1.6, label: "coffee", object: g });
    }
    // Máquina recreativa (pared derecha, al fondo): pantalla con demo animada
    begin("arcade");
    {
      const g = new THREE.Group(); g.position.set(23.4, 0, 21.5); g.rotation.y = -Math.PI / 2; into().add(g);
      box(0.9, 1.9, 0.8, 0, 0.95, 0, new THREE.MeshStandardMaterial({ color: 0x2a3a8a, roughness: 0.5 }), g);
      box(0.92, 0.25, 0.82, 0, 2.0, 0, new THREE.MeshBasicMaterial({ color: 0xff5aa0 }), g);
      box(0.8, 0.12, 0.35, 0, 1.05, 0.5, dark, g);
      this.arcadeCv.width = 160; this.arcadeCv.height = 128; this.arcadeTex = new THREE.CanvasTexture(this.arcadeCv); this.arcadeTex.magFilter = THREE.NearestFilter;
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.53), new THREE.MeshBasicMaterial({ map: this.arcadeTex, toneMapped: false })); sc.position.set(0, 1.5, 0.405); sc.rotation.x = -0.15; g.add(sc);
      addBox(new THREE.Box3(new THREE.Vector3(23, 0, 21), new THREE.Vector3(23.9, 2.1, 22)));
      addProp({ id: "arcade", position: new THREE.Vector3(22.3, 0, 21.5), radius: 1.8, label: "arcade", object: g });
    }
    // Robot aspirador: un disco que recorre el hall aspirando (rebota al tocar algo y cambia de rumbo); si le
    // disparas dice «¡Ay!», da vueltas sobre sí mismo y su luz se pone roja un momento
    begin("roomba");
    {
      const g = new THREE.Group(); g.position.set(-3, 0, 16); into().add(g);
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.09, 28), new THREE.MeshStandardMaterial({ color: 0x2a2d33, metalness: 0.4, roughness: 0.35 })); shell.position.y = 0.06; g.add(shell);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.01, 28), new THREE.MeshStandardMaterial({ color: 0x4a5058, metalness: 0.5, roughness: 0.3 })); top.position.y = 0.11; g.add(top);
      const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.015, 6, 28, Math.PI), new THREE.MeshStandardMaterial({ color: 0x15171a })); bumper.rotation.x = Math.PI / 2; bumper.position.y = 0.06; g.add(bumper);
      const led = new THREE.MeshBasicMaterial({ color: 0x7aff9a }); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 12), led); l.position.set(0, 0.118, 0.1); g.add(l);
      const brushes: THREE.Object3D[] = [];
      for (const s2 of [-1, 1]) { const br = new THREE.Group(); br.position.set(s2 * 0.15, 0.015, 0.15); for (let k2 = 0; k2 < 3; k2++) { const bristle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.005, 0.01), steel); bristle.rotation.y = (k2 * Math.PI) / 3; br.add(bristle); } g.add(br); brushes.push(br); }
      this.roomba = { g, brushes, led, dir: Math.random() * Math.PI * 2, turn: 0, hurt: 0, dust: [] };
      shell.userData.onShot = () => this.roombaHit(); addShoot(shell); top.userData.onShot = () => this.roombaHit(); addShoot(top);
    }
    // Entreplanta en L (03/12): segundo piso transitable sobre la armería (pared izquierda) y la pared del fondo, con
    // escalera junto a la puerta del campo de tiro. Modelo de Blender en coordenadas del hall
    // (`.delegaciones/blender/hall/entreplanta.py`); las colisiones, aquí, con las mismas medidas.
    begin("mezzanine");
    {
      const g = new THREE.Group(); g.position.z = ENTREPLANTA_DZ; into().add(g);
      void new GLTFLoader().loadAsync("./hall/entreplanta.glb").then((gl) => {
        const it = this.items.get("mezzanine")!;
        gl.scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; it.shoot.push(m); if (it.on) this.shootables.push(m); });
        g.add(gl.scene);
      }, () => { /* sin modelo: quedan las colisiones */ });
      for (const { box: b } of mezzanineBoxes()) addBox(b);
    }
    // Ocio (24/12): cada uno en una raíz ya centrada en su huella; lo que se mueve suelto (balón, perro) vive en el hall
    this.ocio = new HallOcio(this.scene, this.colliders, { ...this.hooks.ocio, jefe: () => this.jefe }, (id) => {
      begin(id); const g = into(), raiz = new THREE.Group(); g.userData.centrado = true; g.add(raiz);
      return { raiz, caja: (x0, y0, z0, x1, y1, z1) => addBox(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1))), diana: addShoot, uso: addProp };
    });
  }
  private dart(pt?: THREE.Vector3) {
    if (!pt) return; const d = pt.distanceTo(this.dartCenter), r = 0.45;
    const score = d < r * 0.08 ? 50 : d < r * 0.2 ? 25 : d < r * 0.5 ? 15 : d < r * 0.75 ? 10 : d < r ? 5 : 0;
    this.hooks.toast(score >= 50 ? t("hb.dartBull") : score ? t("hb.dart", { n: score }) : t("hb.dartMiss")); this.hooks.beep?.(score >= 50 ? 1200 : 700, 0.08);
  }

  // ---------- Interacción ----------
  interact(id: HallPropId) {
    if (esOcio(id)) { if (id === "jukebox" && this.station !== "ambient") { this.station = "off"; this.nextStation(true); } this.ocio.interact(id); return; } // (la gramola apaga la radio)
    if (id === "rack") this.hooks.openStorage();
    else if (id === "radio") this.nextStation();
    else if (id === "vending") {
      if (!this.hooks.spend(DRINK_PRICE)) { this.hooks.toast(t("hb.noCredits", { c: DRINK_PRICE })); return; }
      this.hooks.drink(DRINK_SEC); this.hooks.toast(t("hb.drink", { s: DRINK_SEC })); this.hooks.beep?.(520, 0.12);
    } else if (id === "cooler") { this.hooks.toast(t(`hb.water.${Math.floor(Math.random() * 3)}`)); this.hooks.beep?.(300, 0.25); }
    else if (id === "board") this.hooks.toast(t(`hb.tip.${Math.floor(Math.random() * 6)}`));
    else if (id === "coffee") {
      if (!this.hooks.spend(COFFEE_PRICE)) { this.hooks.toast(t("hb.noCredits", { c: COFFEE_PRICE })); return; }
      this.hooks.coffee(); this.hooks.toast(t("hb.coffee")); this.hooks.beep?.(420, 0.2);
    } else if (id === "arcade") this.hooks.toast(t(`hb.arcade.${Math.floor(Math.random() * 3)}`, { n: 1000 + Math.floor(Math.random() * 90) * 100 }));
  }
  prompt(id: HallPropId) { return esOcio(id) ? this.ocio.prompt(id) : t(`hb.use.${id}`, { c: id === "coffee" ? COFFEE_PRICE : DRINK_PRICE, s: t(`hb.st.${this.station}`) }); }
  /** Golpe al saco (puñetazo o tiro): se balancea. */
  hitBag(force: number) {
    const p = this.bag.pivot.getWorldPosition(new THREE.Vector3()), dir = new THREE.Vector2(p.x - this.lastPlayer.x, p.z - this.lastPlayer.z).normalize();
    this.bag.vel.addScaledVector(dir, 0.9 * force);
  }

  update(dt: number, player: THREE.Vector3, inHall: boolean) {
    this.time += dt; this.lastPlayer.copy(player);
    this.syncRack();
    // Saco: péndulo amortiguado (ángulos en x/z)
    const b = this.bag; b.vel.addScaledVector(b.ang, -dt * 4.2); b.vel.multiplyScalar(Math.exp(-dt * 0.7)); b.ang.addScaledVector(b.vel, dt);
    b.pivot.rotation.set(b.ang.y, 0, -b.ang.x);
    // Puñetazo al saco: si el jugador está pegado al saco y le golpea, lo hace main (hitBag)
    if (this.owned("drones")) for (const d of this.drones) this.droneTick(d, dt, player, inHall);
    if (this.owned("aquarium")) for (const f of this.fish) { f.a += dt * f.sp; f.m.position.set(Math.cos(f.a) * f.r, f.y + Math.sin(f.a * 2.3) * 0.05, Math.sin(f.a) * 0.22); f.m.rotation.y = -f.a; }
    if (this.owned("neon")) { const flick = !settings.reduceFlash && Math.random() < 0.01 ? 0.25 : 1; for (const m of this.neonMats) m.opacity = flick * (0.85 + Math.sin(this.time * 3) * 0.05); }
    // Placa de historias: rota cada 12 s al siguiente poseído (12 s: tiempo de leer nombre + 2 líneas)
    if (this.storyId && (this.storyT += dt) >= 12) { this.storyT = 0; const nx = nextStory(this.storyIds, this.storyId); if (nx && nx !== this.storyId) { this.storyId = nx; this.drawStory(); } }
    if (this.owned("tv")) this.drawTv(dt);
    if (this.owned("arcade")) this.drawArcade();
    if (this.owned("roomba") && this.roomba) this.roombaTick(dt);
    this.radioTick(dt); this.ocio.update(dt, player, inHall);
  }
  /** ¿El jugador está junto al saco? (para que los puñetazos lo muevan). */
  nearBag(p: THREE.Vector3) { const q = this.bag.pivot.getWorldPosition(new THREE.Vector3()); return Math.hypot(p.x - q.x, p.z - q.z) < 1.4; }

  // ---------- Televisor, recreativa y mascota ----------
  private drawTv(dt: number) {
    this.tvT += dt; if (!this.tvTex) return; if (Math.floor(this.tvT * 10) === Math.floor((this.tvT - dt) * 10)) return;
    const c = this.tvCv.getContext("2d")!, W = 512, H = 288;
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#0a2a4a"); g.addColorStop(1, "#1a0a3a"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = "#c8302a"; c.fillRect(20, 20, 150, 34); c.fillStyle = "#fff"; c.font = "bold 22px sans-serif"; c.fillText(t("hb.tvLive"), 32, 44);
    const k = Math.floor(this.tvT / 7) % 5; c.font = "bold 30px sans-serif"; c.fillStyle = "#fff"; wrapText(c, t(`hb.news.${k}`), 24, 110, W - 48, 36);
    c.fillStyle = "rgba(0,0,0,.6)"; c.fillRect(0, H - 40, W, 40); c.fillStyle = "#f2c040"; c.font = "bold 20px monospace";
    const tick = t("hb.ticker"), w = c.measureText(tick).width, x = W - ((this.tvT * 90) % (w + W)); c.fillText(tick, x, H - 14);
    this.tvTex.needsUpdate = true;
  }
  private drawArcade() {
    if (!this.arcadeTex || Math.floor(this.time * 12) === Math.floor((this.time - 1 / 60) * 12)) return;
    const c = this.arcadeCv.getContext("2d")!, W = 160, H = 128, tt = this.time;
    c.fillStyle = "#05050c"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#3ad8ff"; for (let i = 0; i < 20; i++) c.fillRect((i * 37 + tt * 40) % W, (i * 53) % H, 1, 1);
    const sx = W / 2 + Math.sin(tt * 1.5) * 50; c.fillStyle = "#7aff8a"; c.fillRect(sx - 6, H - 18, 12, 6); c.fillRect(sx - 2, H - 22, 4, 4);
    c.fillStyle = "#ff5aa0"; for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) c.fillRect(20 + k * 22 + Math.sin(tt * 2) * 8, 14 + r * 14, 10, 8);
    c.fillStyle = "#f2f2ee"; if (Math.floor(tt * 2) % 2) c.fillRect(sx, H - 40 - ((tt * 120) % 60), 1, 6);
    c.font = "8px monospace"; c.fillStyle = "#f2c040"; c.fillText("INSERT CR", W / 2 - 22, H - 2);
    this.arcadeTex.needsUpdate = true;
  }
  private roombaHit() {
    const r = this.roomba; if (!r) return;
    const first = r.hurt <= 0; r.hurt = 1.6; r.turn = 1.6; r.led.color.set(0xff3030); this.hooks.beep?.(1600, 0.06);
    if (first) this.hooks.say(t(`hb.ouch.${Math.floor(Math.random() * 4)}`));
  }
  private roombaTick(dt: number) {
    const r = this.roomba!, pos = r.g.position, pg = r.g.parent, ry = pg ? pg.rotation.y : 0;
    const w = r.g.getWorldPosition(new THREE.Vector3());
    r.hurt = Math.max(0, r.hurt - dt); if (r.hurt <= 0) r.led.color.set(0x7aff9a);
    for (const b of r.brushes) b.rotation.y += dt * 18;
    if (r.turn > 0) { r.turn -= dt; r.g.rotation.y += dt * (r.hurt > 0 ? 9 : 2.4); r.dir = r.g.rotation.y + ry; }
    else {
      // Avanza recto; al chocar (mueble, pared) gira un ángulo al azar, como los de verdad
      const sp = 0.55, nx = w.x + Math.sin(r.dir) * sp * dt, nz = w.z + Math.cos(r.dir) * sp * dt;
      const blocked = nx < -23.2 || nx > 23.2 || nz < 0.8 || nz > HALL.BACK - 0.8 || this.colliders.some((b) => nx > b.min.x - 0.25 && nx < b.max.x + 0.25 && nz > b.min.z - 0.25 && nz < b.max.z + 0.25 && b.min.y < 0.15);
      if (blocked) { r.turn = 0.5 + Math.random() * 1.2; r.dir += Math.PI * (0.5 + Math.random()); }
      else {
        const dx = nx - w.x, dz = nz - w.z, c = Math.cos(ry), s = Math.sin(ry);
        pos.x += c * dx - s * dz; pos.z += s * dx + c * dz; r.g.rotation.y = r.dir - ry;
      }
    }
    // Rastro: marcas limpias en el suelo que se desvanecen (se ve por dónde ha aspirado)
    if (Math.random() < dt * 6) {
      const ww = r.g.getWorldPosition(new THREE.Vector3());
      const m = new THREE.Mesh(this.dustGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(ww.x, 0.013, ww.z); this.scene.add(m); r.dust.push({ m, t: 6 });
    }
    for (const d of [...r.dust]) { d.t -= dt; (d.m.material as THREE.MeshBasicMaterial).opacity = 0.12 * Math.max(0, d.t / 6); if (d.t <= 0) { this.scene.remove(d.m); (d.m.material as THREE.Material).dispose(); r.dust.splice(r.dust.indexOf(d), 1); } }
  }
  private dustGeo = new THREE.CircleGeometry(0.2, 16);

  // ---------- Armero ----------
  private syncRack() {
    const items = this.owned("rack") ? this.hooks.rackItems() : []; // (sin armero no se monta ninguna)
    this.rackSlots.forEach((s, i) => {
      const it = items[i] ?? null, uid = it?.uid ?? null;
      if (uid === s.uid) return;
      s.uid = uid; if (s.obj) { this.scene.remove(s.obj); s.obj = null; }
      if (!it) return;
      void this.hooks.assemble(it.spec).then(({ group }) => {
        if (s.uid !== uid) return;
        const g = new THREE.Group(); g.add(group);
        const bb = new THREE.Box3().setFromObject(group), size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
        const k = 1.3 / Math.max(size.x, size.z, 0.01); group.scale.setScalar(k); group.position.copy(c).multiplyScalar(-k);
        // De lado contra la pared: el cañón a lo largo de la pared (z del mundo) y el costado mirando al hall (+x)
        if (size.x > size.z) g.rotation.y = Math.PI / 2;
        g.position.copy(s.at); this.scene.add(g); s.obj = g;
      }).catch(() => undefined);
    });
  }

  // ---------- Drones ----------
  private randomSpot() {
    for (let i = 0; i < 30; i++) {
      const p = new THREE.Vector3(-20 + Math.random() * 40, 1.2 + Math.random() * 0.8, 2.5 + Math.random() * 23);
      if (!this.colliders.some((b) => p.x > b.min.x - 0.6 && p.x < b.max.x + 0.6 && p.z > b.min.z - 0.6 && p.z < b.max.z + 0.6 && b.max.y > 0.8)) return p;
    }
    return new THREE.Vector3(0, 1.5, 18);
  }
  private droneHit(d: (typeof this.drones)[number]) {
    d.flee = 3.5; d.target = this.spotLocal(d.g.parent); this.hooks.droneShot(); this.hooks.beep?.(1400, 0.08);
    (d.eye.material as THREE.MeshBasicMaterial).color.set(0xff4040);
  }
  /** Un punto libre del hall en coordenadas locales del grupo del dron (el grupo puede estar colocado). */
  private spotLocal(pg: THREE.Object3D | null) { const w = this.randomSpot(); return pg ? pg.worldToLocal(w) : w; }
  private droneTick(d: (typeof this.drones)[number], dt: number, player: THREE.Vector3, inHall: boolean) {
    d.phase += dt; d.flee = Math.max(0, d.flee - dt);
    if (d.flee <= 0) (d.eye.material as THREE.MeshBasicMaterial).color.set(0x7fe6ff);
    const pg = d.g.parent, pl = pg ? pg.worldToLocal(player.clone()) : player;
    const pos = d.g.position, toP = new THREE.Vector3(pos.x - pl.x, 0, pos.z - pl.z), dp = toP.length();
    // Se aparta si el jugador se le acerca mucho (o huye si le han disparado)
    if (inHall && (dp < 2.2 || d.flee > 0) && dp > 0.01) { const away = pos.clone().add(toP.normalize().multiplyScalar(d.flee > 0 ? 6 : 3)); const w = pg ? pg.localToWorld(away.clone()) : away; w.x = THREE.MathUtils.clamp(w.x, -20, 20); w.z = THREE.MathUtils.clamp(w.z, 2.5, 25.5); d.target.copy(pg ? pg.worldToLocal(w) : w); }
    const to = d.target.clone().sub(pos), dist = to.length(), speed = d.flee > 0 ? 4.5 : dp < 2.2 ? 2.4 : 1.1;
    if (dist < 0.3) { if (Math.random() < dt * 0.8) d.target = this.spotLocal(pg); }
    else d.vel.lerp(to.normalize().multiplyScalar(speed), Math.min(1, dt * 2.5));
    if (dist < 0.3) d.vel.multiplyScalar(Math.exp(-dt * 3));
    // Evita meterse en muebles: si el siguiente paso entra en una caja, busca otro destino
    const next = pos.clone().addScaledVector(d.vel, dt), nw = pg ? pg.localToWorld(next.clone()) : next;
    if (this.colliders.some((b) => nw.x > b.min.x - 0.35 && nw.x < b.max.x + 0.35 && nw.z > b.min.z - 0.35 && nw.z < b.max.z + 0.35 && nw.y < b.max.y + 0.3 && nw.y > b.min.y - 0.3)) { d.vel.multiplyScalar(-0.3); d.target = this.spotLocal(pg); }
    else pos.copy(next);
    pos.y += Math.sin(d.phase * 2.2) * 0.003; // flotar
    if (d.vel.lengthSq() > 0.02) d.g.rotation.y = Math.atan2(d.vel.x, d.vel.z);
    d.g.rotation.z = THREE.MathUtils.clamp(-d.vel.x * 0.08, -0.4, 0.4) + (d.flee > 0 ? Math.sin(d.phase * 30) * 0.15 : 0);
  }

  // ---------- Radio: emisoras generadas con Web Audio ----------
  private nextStation(silent = false) {
    this.station = STATIONS[(STATIONS.indexOf(this.station) + 1) % STATIONS.length];
    setMusicOn(this.station === "ambient");
    if (this.radioGain) { const g = this.radioGain; g.gain.setTargetAtTime(0, audio().currentTime, 0.05); this.radioGain = null; setTimeout(() => g.disconnect(), 400); }
    if (this.station === "neon" || this.station === "pulse") { try { const a = audio(); this.radioGain = a.createGain(); this.radioGain.gain.value = 0; this.radioGain.connect(out()); this.nextNote = a.currentTime + 0.1; this.step = 0; } catch { /* sin audio */ } }
    if (!silent) this.hooks.toast(t("hb.station", { s: t(`hb.st.${this.station}`) })); this.drawRadio();
  }
  private drawRadio() {
    const c = this.radioCv.getContext("2d")!, W = 192, H = 64;
    c.fillStyle = "#0a1410"; c.fillRect(0, 0, W, H); c.fillStyle = this.station === "off" ? "#2c4a3a" : "#7aff9a"; c.font = "bold 22px monospace"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(t(`hb.st.${this.station}`).toUpperCase(), W / 2, H / 2); this.radioTex.needsUpdate = true;
  }
  private radioTick(dt: number) {
    this.beatT = Math.max(0, this.beatT - dt * 6);
    this.speaker.scale.set(1 + this.beatT * 0.25, 1, 1 + this.beatT * 0.25);
    const g = this.radioGain; if (!g) return;
    let a: AudioContext; try { a = audio(); } catch { return; }
    g.gain.setTargetAtTime(0.22 * settings.music, a.currentTime, 0.1);
    const pulse = this.station === "pulse", bpm = pulse ? 118 : 82, sixteenth = 60 / bpm / 4;
    // Progresiones: Neón (La m – Fa – Do – Sol, lenta y suave) y Pulso (Re m – Si♭ – Fa – Do, arpegio rápido)
    const prog = pulse ? [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]] : [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
    const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
    while (this.nextNote < a.currentTime + 0.2) {
      const tt = this.nextNote, s = this.step, bar = Math.floor(s / 16) % 4, chord = prog[bar], beat = s % 4 === 0;
      if (s % 16 === 0) for (const m of chord) this.tone(a, g, pulse ? "sawtooth" : "triangle", hz(m), tt, sixteenth * 16, pulse ? 0.035 : 0.05, pulse ? 1400 : 900); // acorde
      if (beat) { this.tone(a, g, "sine", hz(chord[0] - 24), tt, sixteenth * (pulse ? 2 : 3.5), 0.16, 400); if (s % 8 === 0) this.beatT = 1; }
      if (pulse) { this.tone(a, g, "square", hz(chord[s % 3] + 12), tt, sixteenth * 0.8, 0.03, 2600); if (beat) this.kick(a, g, tt); }
      if (s % 2 === 1) this.hat(a, g, tt, pulse ? 0.05 : 0.025);
      this.nextNote += sixteenth; this.step++;
    }
  }
  private tone(a: AudioContext, dest: AudioNode, type: OscillatorType, f: number, t0: number, len: number, vol: number, lp: number) {
    const o = a.createOscillator(), gg = a.createGain(), fl = a.createBiquadFilter(); o.type = type; o.frequency.value = f; fl.type = "lowpass"; fl.frequency.value = lp;
    gg.gain.setValueAtTime(0.0001, t0); gg.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.05, len * 0.2)); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    o.connect(fl); fl.connect(gg); gg.connect(dest); o.start(t0); o.stop(t0 + len + 0.05);
  }
  private kick(a: AudioContext, dest: AudioNode, t0: number) {
    const o = a.createOscillator(), gg = a.createGain(); o.frequency.setValueAtTime(120, t0); o.frequency.exponentialRampToValueAtTime(40, t0 + 0.15);
    gg.gain.setValueAtTime(0.3, t0); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2); o.connect(gg); gg.connect(dest); o.start(t0); o.stop(t0 + 0.25);
  }
  private hatBuf: AudioBuffer | null = null;
  private hat(a: AudioContext, dest: AudioNode, t0: number, vol: number) {
    if (!this.hatBuf) { this.hatBuf = a.createBuffer(1, Math.ceil(a.sampleRate * 0.05), a.sampleRate); const d = this.hatBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), gg = a.createGain(); s.buffer = this.hatBuf; f.type = "highpass"; f.frequency.value = 7000; gg.gain.value = vol;
    s.connect(f); f.connect(gg); gg.connect(dest); s.start(t0);
  }
}

function wrapText(c: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lh: number) {
  let line = "", yy = y;
  for (const w of text.split(" ")) { const s = line ? `${line} ${w}` : w; if (c.measureText(s).width > max && line) { c.fillText(line, x, yy); line = w; yy += lh; } else line = s; }
  if (line) c.fillText(line, x, yy);
}
