// Sala de simulación (campo de pruebas): sala modular oscura de paneles, líneas de distancia, luces cálidas de
// mantenimiento con parpadeo, pequeños acentos de neón, niebla, cuadros de datos en pared con tipografía de terminal
// y mensajes del sistema. El terminal de la simulación sustituye al cofre. Estética propia, solo inspirada en el
// planteamiento de una simulación militar (nada copiado de ningún juego).
// Coordenadas: la línea de tiro está en z = 0, hacia -z queda la sala de tiro; detrás (z > 0) la zona de equipo.
import type { Mood } from "./ocio";
import { skyOwner } from "./sky";
import { ALBEDO_CAP, dressPainted, metricUV, paintedTex } from "./paintedtex";
import { dataPanel as holoData, hexFloor, richFloor } from "./simtex";
import { LumBatch } from "./lummesh";
import * as THREE from "three";
import { gateFrame, signMat } from "./gates";
import { coverMeshes } from "./props/mesh";
import type { PropPart } from "./props/catalog";
import { place, roomColumn } from "./arenaparts";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { t, getLang, onLang } from "../i18n";
import { buildNightCity } from "./nightcity";
import { mergeList, mergeStatic } from "./merge";
import { roughnessTexture } from "../weapons/textures";
import { dress } from "./surfmaps";
import { tagPbr } from "./pbrmaterials";
import { loadSalaModel, preloadSalaModels } from "./salamodels";
import { SUPER_IDS } from "./supers";
import { isUnlocked, stageChallenges, stageDone, STAGE_COUNT } from "./campaign";
import type { CampaignState } from "./campaign";
import { settings } from "./settings";
import { HALL_STATIONS, stationCollider } from "./hallcollide";
import { hubAtmosphere, hubZone, type HubZone } from "./hubatmo";
import { buildRangeKit } from "./rangekit";
import { projectUV, surfaceMat } from "./surfmaps";
import { RANGE_DIST, RANGE_LANES, rangePropsLayout, receptionLayout, type RangePropKind, type HallPropKind } from "./rangeprops";

/**
 * Calcomanía: un plano pegado a otra superficie (marcas del suelo, carteles, pantallas). Se adelanta en profundidad
 * con polygonOffset para que no parpadee contra su superficie (z-fighting) a media distancia.
 */
export function decal<T extends THREE.Mesh>(m: T): T {
  for (const mat of ([] as THREE.Material[]).concat(m.material)) { mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -4; }
  return m;
}


export interface Interactable { id: "chest" | "workbench" | "waves" | "storage" | "contracts" | "raid" | "hunt" | "survival" | "defense" | "hack" | "shaft" | "rack" | "radio" | "vending" | "cooler" | "board" | "coffee" | "arcade" | "furniture" | "gallery" | "forge"; position: THREE.Vector3; radius: number; label: string; object: THREE.Object3D }
export interface RangeData { dps: number; ttk: number | null; accuracy: number | null; distance: number | null; message: string }
export interface World {
  colliders: THREE.Box3[]; interactables: Interactable[]; chestLid: THREE.Object3D; chestGlow: THREE.PointLight; wavesRoom: { z0: number; z1: number; x0: number; x1: number }; shootables: THREE.Object3D[]; lanes: number[];
  /** Animación de la sala (parpadeos) y refresco de los cuadros de datos. */
  update(dt: number, data: RangeData): void;
  /** Noche (sala a oscuras con neón) o día (luz de mantenimiento). */
  setNight(on: boolean): void;
  /** Consola de ambiente del hall: tiñe y baja las luces que ya hay mientras el jugador está en el hall (hallocio.ts). */ setMood(m: Mood, bpm?: () => number): void;
  /** Apaga (o enciende) el vestíbulo y el campo de tiro enteros durante una misión. */ duerme(on: boolean): void; readonly dormido: boolean;
  /** En las oleadas, deja a la vista solo la sala de la arena. */ soloSala(on: boolean): void;
  /** Objetos que otros módulos añaden al vestíbulo y que se apagan con él. */ delHall(...os: THREE.Object3D[]): void;
  readonly night: boolean;
  /** Del sistema local del campo de tiro (línea de tiro en z = 0, blancos hacia -z) al mundo (sala de detrás del hall). */
  rangePt(x: number, z: number): THREE.Vector3;
  /** Puerta del hall al campo de tiro: semiancho y z de la pared del fondo (para dibujar los muñecos solo si se ven). */ rangeDoor: { half: number; z: number };
  /** Centro del círculo de pruebas (súper cargada y equipamiento sin coste mientras estás dentro). */ testZone: THREE.Vector3;
  /** Llegada a la arena de supervivencia (se entra desde el ordenador de modos). */
  survivalAt: { pos: THREE.Vector3; yaw: number };
}

/** Textura pixelada (filtro "nearest"), dibujada en un lienzo pequeño. */
/** Mota de polvo: punto redondo de borde suave. */
function motaTex() {
  const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d")!, gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,0.45)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
function pixelTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestMipmapNearestFilter;
  if (repeat) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(...repeat); }
  return tx;
}
function speckle(g: CanvasRenderingContext2D, w: number, h: number, base: string, n: number, a: number) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = Math.random() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`; g.fillRect(Math.floor(Math.random() * w), Math.floor(Math.random() * h), 1, 1); }
}
/** Ambientes de la consola del hall: qué parte queda de la luz general, del cielo, de las lámparas y de los tubos, y su color. */
const MOOD_LUZ: Record<Mood, { clave: number; /** Paneles de las cerchas (muy sobreexpuestos: hay que bajarlos mucho para que se note). */ focos: number; cielo: number; lampara: number; tubos: number; pared: number; color: number; tinte: number; niebla: number }> = {
  normal: { clave: 1, focos: 1, cielo: 1, lampara: 1, tubos: 1, pared: 1, color: 0xfff4e6, tinte: 0, niebla: 0 },
  noche: { clave: 0.16, focos: 0.045, cielo: 0.42, lampara: 0.55, tubos: 0.3, pared: 0.25, color: 0xffc58a, tinte: 0.25, niebla: 0x1a1d26 },
  lluvia: { clave: 0.28, focos: 0.09, cielo: 0.6, lampara: 0.6, tubos: 0.42, pared: 0.4, color: 0x9fc0d8, tinte: 0.6, niebla: 0x2c3842 },
  fiesta: { clave: 0.14, focos: 0.05, cielo: 0.5, lampara: 1.7, tubos: 0.25, pared: 0.2, color: 0xb08ad8, tinte: 0.45, niebla: 0x241c30 },
};
const NEON_CYAN = 0x3fd0d8, NEON_AMBER = 0xe8a040, WARM = 0xffc58a;

export function buildRange(scene: THREE.Scene): World {
  const colliders: THREE.Box3[] = [];
  const shootables: THREE.Object3D[] = [];
  // (ampliado: antes 40 × 86 m; ahora 48 m de ancho, campo de tiro hasta 80 m y vestíbulo más hondo)
  // Hall (zona de inicio) z ∈ [0, BACK]; el campo de tiro va detrás (grupo `rg`, girado 180°): en su sistema local la
  // línea de tiro está en z = 0 y los blancos hacia -z, como antes; en el mundo, la línea queda en z = RF.
  const W = 48, FRONT = -82, BACK = 28, H = 7.5, RF = BACK + 5.5;
  const rg = new THREE.Group(); rg.position.set(0, 0, RF); rg.rotation.y = Math.PI; scene.add(rg);
  const rangePt = (x: number, z: number) => new THREE.Vector3(-x, 0, RF - z);
  const rgMeshes: THREE.Mesh[] = [];
  const lanes = [...RANGE_LANES];

  // Materiales de panel: losas oscuras con juntas y remaches, pixeladas
  // Instalación de pruebas clara y legible: hormigón claro, paneles gris claro con franja de seguridad, techo con
  // paneles de luz. El color fuerte se reserva para lo que importa (muñecos, terminales, carteles).
  // Suelo rico: chapas de distinto tamaño, rejillas, canales, marcas de uso y suciedad en juntas (sustituye la trama plana)
  const hf = richFloor("#9a9ea3", "#6a6e73", "#3fd0d8", [W / 6.4, (BACK - FRONT) / 6.4]);
  // Suelo pulido (baldosa clara con junta rugosa): el entorno se refleja algo en el suelo del hall. Es una superficie
  // muy grande y clara: con la intensidad de entorno normal se quemaba en blanco, así que se atenúa su respuesta
  // (el brillo sigue ahí, pero no inunda el suelo ni alimenta el bloom).
  const floor = new THREE.MeshStandardMaterial({ map: hf.map, roughnessMap: hf.rough, roughness: 0.62, metalness: 0.15 });
  floor.userData.envBoost = 0.15;
  // (E24) Metros que cubre el UV 0..1 con la repetición del material: sin esto, la sala de mando (34 × 30 m) usaba las
  // repeticiones del campo (48 × 110 m) y el suelo salía estirado casi 3 veces; igual las paredes cortas.
  const FLOOR_M = [W, BACK - FRONT] as const, WALL_M = [24 * 3.75, 2 * 3.75] as const;
  const wallTex = paintedTex((g) => { speckle(g, 64, 64, "#b9bdc2", 300, 0.06); g.fillStyle = "#8e9297"; g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64); g.fillStyle = "#c6cacf"; g.fillRect(1, 1, 62, 1); }, 64, 64, { repeat: [24, 2] });
  // Paneles de pared con ligera reflectividad (chapa pintada mate, no cemento seco). Igual atenuación parcial.
  const wall = new THREE.MeshStandardMaterial({ map: wallTex, roughnessMap: roughnessTexture("panel", [24, 2]), roughness: 0.72, metalness: 0.12 });
  wall.userData.envBoost = 0.35; wall.userData.metricUV = WALL_M;
  dressPainted(wall, ALBEDO_CAP.wall); dress(wall, "painted", 24, 2);
  dressPainted(floor, ALBEDO_CAP.floor); dress(floor, "tile", W / 2, (BACK - FRONT) / 2);
  // Materiales PBR KTX2 (main.ts los aplica si no va ?mats=old): se replica la repetición que ya usa cada mapa
  // anterior para que el tamaño aparente del patrón no cambie (suelo: el mapa rico [W/6.4, (BACK-FRONT)/6.4];
  // pared: el [24, 2] de wallTex). El color/emisivo actuales se conservan (ver pbrmaterials.ts).
  tagPbr(floor, "suelo", [W / 6.4, (BACK - FRONT) / 6.4]);
  tagPbr(wall, "pared", [24, 2]);
  // Estética de simulación (Coded Arms): rejilla luminosa fina en el suelo con nodos en los cruces y pistas de
  // circuito en las paredes. Solo brillo (emisivo): no añade luces. De noche se apaga (la ciudad tiene sus neones).
  const floorGrid = paintedTex((g) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#7fe8f0"; g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64);
    g.fillStyle = "#c8fbff"; g.fillRect(0, 0, 3, 3); g.fillStyle = "#2a7a80"; g.fillRect(31, 0, 1, 64); g.fillRect(0, 31, 64, 1);
  }, 64, 64, { emissive: true, srgb: true, repeat: [W / 2, (BACK - FRONT) / 2] });
  floor.emissive.set(0x3fd0d8); floor.emissiveMap = floorGrid; floor.emissiveIntensity = 0.22;
  const wallCircuit = paintedTex((g) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#5fd8e0";
    g.fillRect(0, 44, 64, 1); g.fillRect(10, 44, 1, 10); g.fillRect(10, 54, 22, 1); g.fillRect(32, 54, 1, 10); g.fillRect(46, 30, 1, 14); g.fillRect(46, 30, 18, 1);
    for (const [x, y] of [[10, 44], [32, 54], [46, 44], [46, 30]]) { g.fillStyle = "#c8fbff"; g.fillRect(x - 1, y - 1, 3, 3); g.fillStyle = "#5fd8e0"; }
  }, 64, 64, { emissive: true, srgb: true, repeat: [24, 2] });
  wall.emissive.set(0x3fd0d8); wall.emissiveMap = wallCircuit; wall.emissiveIntensity = 0.28;
  // Estructura de acero: rugosidad variable (mapa cepillado compartido) y metal de verdad, para que el entorno se lea
  const steel = new THREE.MeshStandardMaterial({ color: 0x5d636a, metalness: 0.75, roughness: 0.45, roughnessMap: roughnessTexture("steel") });
  tagPbr(steel, "metalCepillado", [2, 2]); // vigas y estructura: repetición densa (piezas finas y largas)
  const dark = new THREE.MeshStandardMaterial({ color: 0x80868c, roughness: 0.95 });
  const signMats: THREE.MeshStandardMaterial[] = [], boardMats: THREE.MeshBasicMaterial[] = [];
  // Luminarias con carcasa (lummesh.ts): vestíbulo y sala de mando, campo de tiro (solo de día) y sala de oleadas (de noche a media luz)
  const hallLum = new LumBatch(), dayLum = new LumBatch(), waveLum = new LumBatch(), lowQ = settings.quality === "low";
  /** Cartel legible: fondo claro, texto oscuro grande y una barra de color. */
  const sign = (text: string, color: string, w: number, h: number) => {
    const c = document.createElement("canvas"); c.width = 128; c.height = Math.round(128 * h / w);
    const g = c.getContext("2d")!; g.fillStyle = "#f2f2ee"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = color; g.fillRect(0, 0, c.width, Math.max(4, c.height * 0.14));
    g.fillStyle = "#1c1f22"; g.font = `bold ${Math.round(c.height * 0.5)}px monospace`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, c.width / 2, c.height * 0.58, c.width - 8);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.magFilter = THREE.NearestFilter;
    const m = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.25 }); signMats.push(m);
    // (nombre estable: el detector de solapes del encargo «piezas que se atraviesan» busca carteles por aquí)
    const mesh = decal(new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)); mesh.name = `sign:${text}`; return mesh;
  };
  const neonC = new THREE.MeshStandardMaterial({ color: NEON_CYAN, emissive: NEON_CYAN, emissiveIntensity: 1.6 });
  const neonA = new THREE.MeshStandardMaterial({ color: NEON_AMBER, emissive: NEON_AMBER, emissiveIntensity: 1.4 });
  const hazard = new THREE.MeshStandardMaterial({ map: pixelTexture(16, 4, (g) => { for (let x = 0; x < 16; x++) { g.fillStyle = Math.floor(x / 2) % 2 ? "#c99a2e" : "#1c1c1c"; g.fillRect(x, 0, 1, 4); } }, [W, 1]), roughness: 0.7 });

  let into: THREE.Object3D = scene;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, collide = true, shoot = true) => {
    const geo = new THREE.BoxGeometry(w, h, d); if (mat.userData.metricUV) metricUV(geo, mat.userData.metricUV);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; into.add(m);
    if (collide) { if (into === rg) rgMeshes.push(m); else colliders.push(new THREE.Box3().setFromObject(m)); }
    if (shoot) shootables.push(m);
    return m;
  };
  /** Materiales compartidos de la sala: nunca se liberan al retirar primitivas (los siguen usando otras mallas). */
  const sharedMats = new Set<THREE.Material>();
  /** Retira primitivas sustituidas por su GLB: fuera de la escena y de los disparables, liberando geometrías y materiales propios. */
  const retire = (list: THREE.Object3D[]) => {
    for (const o of list) {
      o.parent?.remove(o);
      const si = shootables.indexOf(o as THREE.Mesh); if (si >= 0) shootables.splice(si, 1);
      o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const mm of ([] as THREE.Material[]).concat(m.material)) if (!sharedMats.has(mm)) mm.dispose(); });
    }
  };

  // ---------- Hall (zona de inicio): sala cerrada; detrás, la puerta al campo de tiro ----------
  const fl = new THREE.Mesh(metricUV(new THREE.PlaneGeometry(W, BACK), FLOOR_M), floor);
  fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, BACK / 2); fl.receiveShadow = true; fl.userData.surface = "baldosa"; scene.add(fl); shootables.push(fl); // (tarea 7: suelo de baldosas: pasos e impactos)
  // Pared izquierda continua (la antigua puerta «SELLADA», sin función, se retiró y su hueco se cierra: punto 34)
  box(1, H, BACK, -W / 2 - 0.5, H / 2, BACK / 2, wall);
  // Pared derecha con puerta (4 m) hacia la sala de modos
  const SD0 = 16, SD1 = 20;
  box(1, H, SD0, W / 2 + 0.5, H / 2, SD0 / 2, wall);
  box(1, H, BACK - SD1, W / 2 + 0.5, H / 2, (BACK + SD1) / 2, wall);
  box(1, H - 3.4, SD1 - SD0, W / 2 + 0.5, (H + 3.4) / 2, (SD0 + SD1) / 2, wall, false);
  // Pared del fondo con puerta (4 m) hacia el campo de tiro; delante, pared cerrada
  const DOOR = 2, DOOR_H = 3.2;
  box(W / 2 + 1 - DOOR, H, 1, -(W / 2 + 1 + DOOR) / 2, H / 2, BACK + 0.5, wall);
  box(W / 2 + 1 - DOOR, H, 1, (W / 2 + 1 + DOOR) / 2, H / 2, BACK + 0.5, wall);
  box(DOOR * 2, H - DOOR_H, 1, 0, (H + DOOR_H) / 2, BACK + 0.5, wall, false); // dintel: sin colisión (el jugador choca por planta)
  box(W + 2, H, 1, 0, H / 2, -0.5, wall);
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x3c4046, roughness: 0.95 });
  dress(ceilMat, "ceiling", (W + 2) / 2, (BACK + 2) / 2);
  tagPbr(ceilMat, "techo", [(W + 2) / 2, (BACK + 2) / 2]); // misma repetición que el mapa procedural de techo
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W + 2, BACK + 2), ceilMat); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, BACK / 2); scene.add(ceil);
  const dayOnly: THREE.Object3D[] = [];
  // (13/12, nota del usuario «mira la cantidad de luces arriba») dos filas de luminarias; las cerchas son del kit
  // (un solo sistema de luces: los focos de las cerchas del kit; sin paneles de techo en el hall)
  const cams: { head: THREE.Object3D; base: number; phase: number; rec: THREE.Mesh }[] = [];
  const clockCv = document.createElement("canvas"), clockTex = new THREE.CanvasTexture(clockCv);
  let clockMin = -1;
  const drawClock = () => {
    const d = new Date(), c = clockCv.getContext("2d")!, R = 64; clockMin = d.getMinutes();
    c.fillStyle = "#f2f2ee"; c.fillRect(0, 0, 128, 128); c.strokeStyle = "#222"; c.lineCap = "round";
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.lineWidth = i % 3 ? 2 : 4; c.beginPath(); c.moveTo(R + Math.sin(a) * 50, R - Math.cos(a) * 50); c.lineTo(R + Math.sin(a) * 58, R - Math.cos(a) * 58); c.stroke(); }
    const hand = (a: number, l: number, w: number) => { c.lineWidth = w; c.beginPath(); c.moveTo(R, R); c.lineTo(R + Math.sin(a) * l, R - Math.cos(a) * l); c.stroke(); };
    hand(((d.getHours() % 12) + d.getMinutes() / 60) * (Math.PI / 6), 30, 5); hand(d.getMinutes() * (Math.PI / 30), 46, 3);
    clockTex.needsUpdate = true;
  };
  // ---------- Acabado arquitectónico del hall (sustituye a la franja naranja que cruzaba las puertas) ----------
  // Zócalo, friso inferior con remate metálico, pilastras con tira de luz, moldura en el techo, marcos de puerta y una
  // banda oscura en el suelo junto a las paredes. Todo se corta en los huecos de las puertas. Sin luces nuevas.
  {
    // Caras interiores de las paredes del kit (el relieve va pegado a ellas, no a las paredes antiguas de colisión).
    const FX = W / 2 - 0.08, FZ0 = 0.08, FZ1 = BACK - 0.08;
    const skirt = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.55, metalness: 0.3 });
    const wains = new THREE.MeshStandardMaterial({ color: 0x5d6671, roughnessMap: roughnessTexture("panel"), roughness: 0.62, metalness: 0.22 });
    const cap = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.32, metalness: 0.75, roughnessMap: roughnessTexture("steel") });
    const pil = new THREE.MeshStandardMaterial({ color: 0x8f98a2, roughness: 0.5, metalness: 0.3 });
    const cornice = new THREE.MeshStandardMaterial({ color: 0x3a4048, roughness: 0.55, metalness: 0.35 });
    const strip = new THREE.MeshBasicMaterial({ color: 0x9fe8ff });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x4a525c, roughness: 0.85 });
    // Tramos de una pared, sin los huecos `gaps` ([a, b] a lo largo de la pared)
    const spans = (a0: number, a1: number, gaps: [number, number][]) => { const out: [number, number][] = []; let s0 = a0; for (const [g0, g1] of [...gaps].sort((x, y) => x[0] - y[0])) { if (g0 > s0) out.push([s0, g0]); s0 = Math.max(s0, g1); } if (a1 > s0) out.push([s0, a1]); return out; };
    // Pared a lo largo de z (x fija; `n` = hacia dónde mira el interior) o a lo largo de x (z fija)
    const alongZ = (x: number, n: number, gaps: [number, number][]) => {
      for (const [z0, z1] of spans(0, BACK, gaps)) {
        const L = z1 - z0, zc = (z0 + z1) / 2;
        box(0.06, 0.16, L, x + n * 0.03, 0.08, zc, skirt, false, false);
        box(0.05, 1.1, L, x + n * 0.025, 0.55 + 0.16, zc, wains, false, false);
        box(0.09, 0.05, L, x + n * 0.045, 1.28, zc, cap, false, false);
      }
      box(0.25, 0.3, BACK, x + n * 0.125, H - 0.35, BACK / 2, cornice, false, false);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(0.9, BACK), bandMat); band.rotation.x = -Math.PI / 2; band.position.set(x + n * 0.45, 0.026, BACK / 2); band.receiveShadow = true; scene.add(band);
    };
    const alongX = (z: number, n: number, gaps: [number, number][]) => {
      for (const [x0, x1] of spans(-FX, FX, gaps)) {
        const L = x1 - x0, xc = (x0 + x1) / 2;
        box(L, 0.16, 0.06, xc, 0.08, z + n * 0.03, skirt, false, false);
        box(L, 1.1, 0.05, xc, 0.55 + 0.16, z + n * 0.025, wains, false, false);
        box(L, 0.05, 0.09, xc, 1.28, z + n * 0.045, cap, false, false);
      }
      box(W, 0.3, 0.25, 0, H - 0.35, z + n * 0.125, cornice, false, false);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.9), bandMat); band.rotation.x = -Math.PI / 2; band.position.set(0, 0.026, z + n * 0.45); band.receiveShadow = true; scene.add(band);
    };
    alongZ(-FX, 1, []); alongZ(FX, -1, [[SD0, SD1]]);
    alongX(FZ0, 1, []); alongX(FZ1, -1, [[-DOOR, DOOR]]);
    // Pilastras con una tira de luz vertical (huecos elegidos para no tapar lo que va colgado en las paredes)
    const pilaster = (x: number, z: number, alongWallX: boolean, n: number) => {
      const w = 0.55, d = 0.32;
      if (alongWallX) { box(w, H - 0.5, d, x, (H - 0.5) / 2, z + n * d / 2, pil, false, false); box(0.05, H - 1.6, 0.02, x, 0.9 + (H - 1.6) / 2, z + n * (d + 0.01), strip, false, false); }
      else { box(d, H - 0.5, w, x + n * d / 2, (H - 0.5) / 2, z, pil, false, false); box(0.02, H - 1.6, 0.05, x + n * (d + 0.01), 0.9 + (H - 1.6) / 2, z, strip, false, false); }
    };
    // Pilastras por zonas, entre puestos y sin chocar con los pilares del kit, la entreplanta ni los carteles
    for (const z of [2.75, 20.55]) pilaster(-FX, z, false, 1); // armería (izquierda)
    for (const z of [2.0, 15.0, 25.8]) pilaster(FX, z, false, -1); // tienda / operaciones / fondo (derecha)
    for (const x of [13.5, 19.5]) pilaster(x, FZ1, true, -1); // fondo derecho (el izquierdo queda bajo la entreplanta)
    for (const x of [-18.8, -4, 4, 19.5]) pilaster(x, FZ0, true, 1); // frente: almacén, servicios, tablón y radio
    // Marcos de las puertas: jambas y dintel gruesos con una franja luminosa
    const frame = (cx: number, cz: number, width: number, alongX: boolean, n: number) => {
      const jw = 0.35, jd = 0.45, hh = DOOR_H;
      for (const s of [-1, 1]) {
        if (alongX) box(jw, hh + 0.35, jd, cx + s * (width / 2 + jw / 2), (hh + 0.35) / 2, cz + n * 0.05, pil, false, false);
        else box(jd, hh + 0.35, jw, cx + n * 0.05, (hh + 0.35) / 2, cz + s * (width / 2 + jw / 2), pil, false, false);
      }
      if (alongX) { box(width + jw * 2, 0.35, jd, cx, hh + 0.175, cz + n * 0.05, pil, false, false); box(width, 0.04, 0.02, cx, hh + 0.02, cz + n * 0.28, strip, false, false); }
      else { box(jd, 0.35, width + jw * 2, cx + n * 0.05, hh + 0.175, cz, pil, false, false); box(0.02, 0.04, width, cx + n * 0.28, hh + 0.02, cz, strip, false, false); }
    };
    frame(0, FZ1, DOOR * 2, true, -1);
    frame(FX, (SD0 + SD1) / 2, SD1 - SD0, false, -1);
    // Compuertas del hall, siempre abiertas: el mismo marco con guías, cremallera y motores que las de la incursión
    for (const [x, z, w, ry] of [[0, BACK + 0.5, DOOR * 2, 0], [W / 2 + 0.5, (SD0 + SD1) / 2, SD1 - SD0, Math.PI / 2]] as const) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.add(...coverMeshes(gateFrame(w, DOOR_H), 0));
      for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.3), signMat("open")); m.position.set(0, DOOR_H - 0.2, s * 0.382); if (s < 0) m.rotation.y = Math.PI; g.add(m); }
      scene.add(g);
    }

    // ---------- Techo: casetones (vigas longitudinales que cruzan las transversales), conductos y bandejas de cables ----------
    const duct = new THREE.MeshStandardMaterial({ color: 0xa8b0b8, roughness: 0.45, metalness: 0.65, roughnessMap: roughnessTexture("steel") });
    tagPbr(duct, "chapa", [2, 24]); // conductos cilíndricos de 27,4 m: repeticiones altas a lo largo
    for (const x of [-16, 16]) box(0.25, 0.32, BACK, x, H - 0.16, BACK / 2, steel, false, false);
    for (const x of [-20.5, 20.5]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, BACK - 0.6, 18), duct); c.rotation.x = Math.PI / 2; c.position.set(x, H - 0.75, BACK / 2); scene.add(c);
      for (let z = 2; z < BACK; z += 4) { box(0.05, 0.4, 0.05, x, H - 0.2, z, steel, false, false); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 6, 18), steel); ring.position.set(x, H - 0.75, z); scene.add(ring); }
    }

    // ---------- Suelo: pasarela de rejilla metálica desde la entrada hasta la puerta del campo de tiro ----------
    {
      const grate = pixelTexture(64, 64, (g) => { g.fillStyle = "#4a5058"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#2a2e34"; for (let i = 0; i < 64; i += 8) { g.fillRect(i, 0, 3, 64); g.fillRect(0, i, 64, 3); } g.fillStyle = "#6a727c"; for (let i = 0; i < 64; i += 8) g.fillRect(i + 3, 0, 1, 64); }, [4, 28]);
      const grateMat = new THREE.MeshStandardMaterial({ map: grate, roughness: 0.5, metalness: 0.6 });
      tagPbr(grateMat, "rejilla", [4, 28]); // la repetición actual de la textura de rejilla dibujada
      const walk = new THREE.Mesh(new THREE.PlaneGeometry(3.6, BACK - 4), grateMat); walk.userData.surface = "rejilla";
      walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0.026, 4 + (BACK - 4) / 2); walk.receiveShadow = true; scene.add(walk);
      for (const sx of [-1.85, 1.85]) box(0.1, 0.02, BACK - 4, sx, 0.027, 4 + (BACK - 4) / 2, strip, false, false);
    }

    // ---------- Paredes: tuberías con abrazaderas y válvulas, rejillas de ventilación y extintores ----------
    const pipeMats = [new THREE.MeshStandardMaterial({ color: 0x8a939c, metalness: 0.75, roughness: 0.35, roughnessMap: roughnessTexture("steel") }), new THREE.MeshStandardMaterial({ color: 0x3a6a8a, metalness: 0.55, roughness: 0.4, roughnessMap: roughnessTexture("steel") }), new THREE.MeshStandardMaterial({ color: 0xa8402e, metalness: 0.45, roughness: 0.5, roughnessMap: roughnessTexture("panel") })];
    pipeMats.forEach((m, i) => {
      tagPbr(m, "metalPintado", [1, 40]); // tuberías finas de 47 m: el patrón va a lo largo
      const r = 0.07 + i * 0.015, y = H - 1.35 - i * 0.24, pz = FZ0 + 0.40 + i * 0.11;
      const pp = new THREE.Mesh(new THREE.CylinderGeometry(r, r, W - 1, 12), m); pp.rotation.z = Math.PI / 2; pp.position.set(0, y, pz); scene.add(pp);
      for (let x = -21; x <= 21; x += 6) box(0.06, 0.06, 0.72, x + i, y, FZ0 + 0.36, steel, false, false);
    });
    for (const x of [-12.5, 9.5]) { const v = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 16), new THREE.MeshStandardMaterial({ color: 0xc8302a })); v.position.set(x, H - 1.35, FZ0 + 0.40); v.rotation.y = Math.PI / 2; scene.add(v); }
    const vent = pixelTexture(32, 20, (g) => { g.fillStyle = "#3a4048"; g.fillRect(0, 0, 32, 20); g.fillStyle = "#14171a"; for (let y = 3; y < 18; y += 3) g.fillRect(2, y, 28, 2); });
    const ventMat = new THREE.MeshStandardMaterial({ map: vent, roughness: 0.6, metalness: 0.4 });
    for (const [x, z, ry] of [[-FX + 0.01, 5, Math.PI / 2], [-FX + 0.01, 15.5, Math.PI / 2], [FX - 0.01, 11, -Math.PI / 2], [FX - 0.01, 23, -Math.PI / 2], [-12, FZ1 - 0.01, Math.PI], [11.5, FZ1 - 0.01, Math.PI]] as const) {
      const vm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.85), ventMat); vm.position.set(x, 5.4, z); vm.rotation.y = ry; scene.add(vm);
    }
    const ext = new THREE.MeshStandardMaterial({ color: 0xc8241e, roughness: 0.4, metalness: 0.2 });
    // Extintores pegados a la cara del kit y señal orientada según la pared (uno por zona)
    const extinguisher = (wall: "L" | "R" | "F" | "B", a: number) => {
      const alongZ = wall === "L" || wall === "R";
      const x = wall === "L" ? -FX + 0.1 : wall === "R" ? FX - 0.1 : a;
      const z = wall === "F" ? FZ0 + 0.1 : wall === "B" ? FZ1 - 0.1 : a;
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 12), ext); e.position.set(x, 0.55, z); e.castShadow = true; scene.add(e);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.1, 8), dark); head.position.set(x, 0.85, z); scene.add(head);
      const sx = wall === "L" ? -FX + 0.01 : wall === "R" ? FX - 0.01 : a;
      const sz = wall === "F" ? FZ0 + 0.01 : wall === "B" ? FZ1 - 0.01 : a;
      box(alongZ ? 0.02 : 0.3, 0.3, alongZ ? 0.3 : 0.02, sx, 1.35, sz, new THREE.MeshBasicMaterial({ color: 0xc8241e }), false, false);
    };
    extinguisher("L", 3.6); extinguisher("R", 5.6); extinguisher("F", -17.5); extinguisher("B", -19);

    // ---------- Cámaras de seguridad en las esquinas (giran despacio) y reloj de pared ----------
    for (const [x, z, base] of [[-W / 2 + 0.4, 0.4, Math.PI * 0.75], [W / 2 - 0.4, 0.4, -Math.PI * 0.75], [-W / 2 + 0.4, BACK - 0.4, Math.PI * 0.25], [W / 2 - 0.4, BACK - 0.4, -Math.PI * 0.25]] as const) {
      const g = new THREE.Group(); g.position.set(x, H - 0.9, z); scene.add(g);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, 0.06), dark); arm.position.y = 0.2; g.add(arm);
      const head = new THREE.Group(); g.add(head);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.38), new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.4 })); body.position.z = 0.12; head.add(body);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), dark); lens.rotation.x = Math.PI / 2; lens.position.z = 0.32; head.add(lens);
      const rec = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 })); rec.position.set(0.06, 0.06, 0.3); head.add(rec);
      head.rotation.set(0.35, base, 0); cams.push({ head, base, phase: Math.random() * 6, rec });
    }
    {
      clockCv.width = 128; clockCv.height = 128; clockTex.colorSpace = THREE.SRGBColorSpace;
      const ck = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false })); ck.position.set(0, 4.15, FZ0 + 0.006); scene.add(ck);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 32), steel); rim.position.set(0, 4.15, FZ0 + 0.012); scene.add(rim);
      drawClock();
    }
  }

  // ---------- Campo de tiro (sala de detrás, en el grupo `rg`; coordenadas locales como el campo original) ----------
  into = rg;
  { // (suelo propio: hormigón de galería; con las losas del hall no se leían ni las líneas ni la cinta de distancias)
    const rfMat = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x8d9192, roughness: 0.92, metalness: 0 }), "concrete", 3.2);
    const rf = new THREE.Mesh(projectUV(new THREE.PlaneGeometry(W, 4.5 - FRONT), 3.2), rfMat); rf.userData.surface = "hormigon"; rf.rotation.x = -Math.PI / 2; rf.position.set(0, 0, (4.5 + FRONT) / 2); rf.receiveShadow = true; rg.add(rf); shootables.push(rf); }
  box(1, H, 4.5 - FRONT, -W / 2 - 0.5, H / 2, (4.5 + FRONT) / 2, wall);
  box(1, H, 4.5 - FRONT, W / 2 + 0.5, H / 2, (4.5 + FRONT) / 2, wall);
  box(W + 2, H, 1, 0, H / 2, FRONT - 0.5, wall);
  { // techo del campo: material propio (el `dark` compartido también viste atrezo pequeño) con PBR de techo
    const rcMat = new THREE.MeshStandardMaterial({ color: 0x80868c, roughness: 0.95 });
    tagPbr(rcMat, "techo", [25, 44]); // 50 × 88,5 m: un patrón cada 2 m
    const rc = new THREE.Mesh(new THREE.PlaneGeometry(W + 2, 4.5 - FRONT + 2), rcMat); rc.rotation.x = Math.PI / 2; rc.position.set(0, H, (4.5 + FRONT) / 2); rg.add(rc); dayOnly.push(rc); }
  for (let z = 0; z > FRONT; z -= 8) {
    dayOnly.push(box(W, 0.3, 0.3, 0, H - 0.15, z, steel, false, false));
    for (const x of [-18, -9, 0, 9, 18]) dayLum.put("tubes", { L: 3.2, low: true }, x, H, z - 4, 0, { tint: 0xf4f6ff, k: 0.9, halo: false });
  }

  // Líneas de distancia en el suelo (finas y claras) con su rótulo de terminal en las paredes
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f0, transparent: true, opacity: 0.85 });
  for (const d of RANGE_DIST) {
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(W, d % 25 === 0 || d === 10 ? 0.14 : 0.08), lineMat); ln.rotation.x = -Math.PI / 2; ln.position.set(0, 0.012, -d); rg.add(decal(ln));
    const tex = pixelTexture(64, 24, (g) => { g.fillStyle = "#f2f2ee"; g.fillRect(0, 0, 64, 24); g.fillStyle = "#1c1f22"; g.font = "bold 18px monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(`${d}M`, 32, 14); g.fillStyle = "#e07a2a"; g.fillRect(0, 0, 64, 3); });
    for (const x of [-W / 2 + 0.02, W / 2 - 0.02]) {
      const bm = new THREE.MeshBasicMaterial({ map: tex }); boardMats.push(bm);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), bm);
      s.position.set(x, 2.4, -d); s.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; rg.add(decal(s));
    }
  }

  // Puestos, dianas, cinta métrica, parabalas y zona trasera (rangekit.ts)
  const rangeKit = buildRangeKit(rg, shootables, (x0, x1, y1, z0, z1) => colliders.push(new THREE.Box3().setFromPoints([rangePt(x0, z0), rangePt(x1, z1).setY(y1)])));
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.25), hazard); stripe.rotation.x = -Math.PI / 2; stripe.position.set(0, 0.006, 1.35); rg.add(decal(stripe));

  // Cobertura de prueba: bloques de simulación (cajas de paneles)
  for (const [x, z, w, h] of [[-17, -18, 1.4, 1.1], [-15.6, -18.4, 1, 1.6], [17, -36, 1.4, 1.2], [-4.8, -40, 1.6, 1], [4.9, -22, 1.2, 1.3], [-19, -58, 2, 1.4], [18, -62, 1.6, 2], [-8, -68, 2.4, 1.2], [9, -74, 1.4, 1.6], [0, -60, 1, 2.2]]) box(w, h, w, x, h / 2, z, wall);
  { const m = sign(t("sign.range"), "#3a9ad8", 4, 1); m.position.set(0, DOOR_H + 0.9, BACK - 0.02); m.rotation.y = Math.PI; scene.add(m); }

  // ---------- Atrezo del campo de tiro (06): raíles de blancos en el techo, focos emisivos por calle y línea, paneles
  // acústicos laterales con textura procedural. Solo emisivos y estáticos (sin luces reales): se fusionan en mergeStatic.
  {
    const acustTex = pixelTexture(32, 16, (g) => {
      g.fillStyle = "#2f343a"; g.fillRect(0, 0, 32, 16);
      for (let y = 0; y < 16; y += 4) for (let x = -8; x < 32; x += 8) {
        const ox = (y / 4) % 2 ? 4 : 0;
        g.fillStyle = "#3d444c"; g.beginPath(); g.moveTo(x + ox, y); g.lineTo(x + ox + 7, y + 3); g.lineTo(x + ox, y + 3); g.closePath(); g.fill();
        g.fillStyle = "#1e2227"; g.beginPath(); g.moveTo(x + ox + 7, y); g.lineTo(x + ox + 7, y + 3); g.lineTo(x + ox, y + 3); g.closePath(); g.fill();
      }
    }, [26, 1]);
    const acust = new THREE.MeshStandardMaterial({ map: acustTex, roughness: 0.95, metalness: 0.05 });
    const spotLens = new THREE.MeshStandardMaterial({ color: 0xffe9c8, emissive: 0xffd49a, emissiveIntensity: 1.35 });
    const propMats: Record<RangePropKind, THREE.Material> = { rail: steel, hanger: steel, trolley: dark, spotBody: dark, spotLens, acoustic: acust };
    for (const p of rangePropsLayout()) box(p.w, p.h, p.d, p.x, p.y, p.z, propMats[p.kind], false, false);
  }

  into = scene;
  // ---------- Cuadros de datos y mensajes del sistema (en el campo de tiro) ----------
  const dataCanvas = document.createElement("canvas"); dataCanvas.width = 160; dataCanvas.height = 96;
  const dataTex = new THREE.CanvasTexture(dataCanvas); dataTex.colorSpace = THREE.SRGBColorSpace; dataTex.magFilter = THREE.NearestFilter; dataTex.minFilter = THREE.NearestFilter;
  const dataPanel = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), new THREE.MeshBasicMaterial({ map: dataTex }));
  dataPanel.position.set(-W / 2 + 0.03, 3.8, -6); dataPanel.rotation.y = Math.PI / 2; rg.add(decal(dataPanel));
  const msgCanvas = document.createElement("canvas"); msgCanvas.width = 256; msgCanvas.height = 32;
  const msgTex = new THREE.CanvasTexture(msgCanvas); msgTex.colorSpace = THREE.SRGBColorSpace; msgTex.magFilter = THREE.NearestFilter; msgTex.minFilter = THREE.NearestFilter;
  const msgPanel = new THREE.Mesh(new THREE.PlaneGeometry(16, 2), new THREE.MeshBasicMaterial({ map: msgTex, transparent: true }));
  msgPanel.position.set(0, H - 1.25, FRONT + 0.05); rg.add(decal(msgPanel));
  let dataT = 0, blink = 0;
  const drawData = (d: RangeData) => {
    const g = dataCanvas.getContext("2d")!;
    g.fillStyle = "#0b0e10"; g.fillRect(0, 0, 160, 96);
    g.strokeStyle = "#2a5a60"; g.strokeRect(1.5, 1.5, 157, 93);
    g.fillStyle = "#3fd0d8"; g.fillRect(0, 0, 160, 3);
    g.font = "bold 11px monospace"; g.textBaseline = "top";
    const row = (y: number, k: string, v: string) => { g.fillStyle = "#6f8f93"; g.fillText(k, 8, y); g.fillStyle = "#d8f4f6"; g.textAlign = "right"; g.fillText(v, 152, y); g.textAlign = "left"; };
    g.fillStyle = "#9fe3e8"; g.fillText(t("sim.data"), 8, 8);
    row(26, "DPS", d.dps ? Math.round(d.dps).toString() : "—");
    row(42, t("sim.ttk"), d.ttk != null ? `${d.ttk.toFixed(2)} s` : "—");
    row(58, t("sim.acc"), d.accuracy != null ? `${Math.round(d.accuracy * 100)} %` : "—");
    row(74, t("sim.dist"), d.distance != null ? `${d.distance.toFixed(1)} m` : "—");
    dataTex.needsUpdate = true;
  };
  const drawMsg = (m: string, on: boolean) => {
    const g = msgCanvas.getContext("2d")!; g.clearRect(0, 0, 256, 32);
    g.fillStyle = "rgba(10,14,16,0.85)"; g.fillRect(0, 4, 256, 24);
    g.font = "bold 14px monospace"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = on ? "#e8a040" : "#9a6a2c"; g.fillText(`> ${m}${on ? "_" : " "}`, 128, 17);
    msgTex.needsUpdate = true;
  };

  // ---------- Terminal de la simulación (sustituye al cofre) ----------
  // Puestos del hall por zonas (punto 34): ARMERÍA en la pared izquierda, en línea (rack, banco, terminal y forja);
  // ALMACÉN en la esquina frontal izquierda; OPERACIONES a la derecha, junto a la puerta de la sala de mando (contratos,
  // modos, récords y la esfera quedan así en el mismo lado); ENTRENAMIENTO en el eje del fondo, sin nada que lo tape.
  // Cada puesto mira a la sala; su collider es la caja local girada con el puesto.
  const SP = Object.fromEntries(HALL_STATIONS.map((s) => [s.id, [s.x, s.z, s.yaw] as const])) as Record<string, readonly [number, number, number]>;
  const SPOT = { chest: SP.chest, bench: SP.bench, storage: SP.storage, contracts: SP.contracts, forge: SP.forge } as const;
  const station = (g: THREE.Group, [x, z, yaw]: readonly [number, number, number], hx: number, h: number, hz: number) => {
    g.position.set(x, 0, z); g.rotation.y = yaw; g.updateMatrixWorld(true);
    colliders.push(stationCollider(x, z, yaw, hx, h, hz));
  };
  const chest = new THREE.Group(); // (colocado con `station` al final de su montaje)
  const term = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 0.8), wall); term.position.y = 0.8; term.castShadow = true; chest.add(term);
  const screenCanvas = document.createElement("canvas"); screenCanvas.width = 64; screenCanvas.height = 40;
  const paintScreen = () => { const g = screenCanvas.getContext("2d")!; g.fillStyle = "#081013"; g.fillRect(0, 0, 64, 40); g.fillStyle = "#3fd0d8"; g.font = "bold 9px monospace"; g.fillText(t("zone.armory"), 6, 14, 52); g.fillText(t("sign.shop"), 6, 26, 52); g.fillRect(6, 31, 52, 2); }; paintScreen();
  const screenTex = new THREE.CanvasTexture(screenCanvas); screenTex.magFilter = THREE.NearestFilter; screenTex.colorSpace = THREE.SRGBColorSpace;
  onLang(() => { paintScreen(); screenTex.needsUpdate = true; });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.62), new THREE.MeshBasicMaterial({ map: screenTex })); screen.position.set(0, 1.25, 0.41); chest.add(screen);
  // "Tapa": la bandeja de salida, que se abre al compilar un arma
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.62, 0.4); chest.add(lidPivot);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.3), steel); lid.position.set(0, 0, 0.15); lidPivot.add(lid);
  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 0.03), neonA); glowStrip.position.set(0, 0.58, 0.42); chest.add(glowStrip);
  const chestGlow = new THREE.PointLight(NEON_AMBER, 0, 4); chestGlow.position.set(0, 1.1, 0.6); chest.add(chestGlow);
  // Detalle del terminal: zócalo, columnas laterales con franjas, marco de pantalla, teclado inclinado y copete con rótulo
  { const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.x = rx; b.castShadow = true; chest.add(b); return b; };
    add(1.7, 0.12, 1.0, 0, 0.06, 0, steel);
    for (const sx of [-0.78, 0.78]) { add(0.16, 2.3, 0.9, sx, 1.15, 0, steel); add(0.02, 1.9, 0.02, sx, 1.15, 0.46, neonA); }
    add(1.16, 0.78, 0.06, 0, 1.25, 0.39, dark);
    add(1.0, 0.05, 0.32, 0, 0.98, 0.52, steel, 0.35);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) add(0.14, 0.02, 0.07, -0.33 + i * 0.22, 1.01 + j * 0.03, 0.47 + j * 0.09, wall, 0.35);
    add(1.72, 0.32, 0.5, 0, 2.38, 0.05, steel);
    add(1.5, 0.04, 0.02, 0, 2.24, 0.31, neonA); }
  scene.add(chest);
  station(chest, SPOT.chest, 0.75, 1.6, 0.45);

  // ---------- Banco de trabajo ----------
  const bench = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.1), steel); top.position.y = 0.95; top.castShadow = true; top.receiveShadow = true; bench.add(top);
  for (const [x, z] of [[-1.2, -0.48], [1.2, -0.48], [-1.2, 0.48], [1.2, 0.48]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), steel); leg.position.set(x, 0.47, z); bench.add(leg); }
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.05), wall); board.position.set(0, 1.75, -0.53); bench.add(board);
  const benchLine = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.02, 0.02), neonC); benchLine.position.set(0, 1.0, 0.56); bench.add(benchLine);
  const lamp = new THREE.PointLight(WARM, 3, 4); lamp.position.set(0, 2.2, 0.2); bench.add(lamp);
  // Detalle del banco: tablero perforado con herramientas, monitor de diagnóstico, tornillo de banco, cajonera y flexo
  { const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = true; bench.add(b); return b; };
    for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) add(0.03, 0.03, 0.01, -1.1 + i * 0.27, 1.3 + j * 0.25, -0.5, dark);
    add(0.5, 0.06, 0.03, -0.8, 1.9, -0.49, steel); add(0.06, 0.4, 0.03, -0.45, 1.75, -0.49, steel); add(0.3, 0.3, 0.03, 0.75, 1.7, -0.49, steel);
    add(0.7, 0.42, 0.05, 0.6, 1.3, -0.3, dark, -0.2); add(0.6, 0.32, 0.01, 0.6, 1.3, -0.27, neonC, -0.2); add(0.06, 0.25, 0.06, 0.6, 1.05, -0.36, steel);
    add(0.22, 0.14, 0.2, -1.0, 1.06, 0.2, steel); add(0.3, 0.06, 0.06, -1.0, 1.06, 0.34, steel);
    add(0.7, 0.75, 0.9, 0.85, 0.4, 0, wall); for (const y of [0.2, 0.45, 0.7]) add(0.3, 0.03, 0.02, 0.85, y, 0.46, steel);
    add(0.04, 0.9, 0.04, -1.25, 1.45, -0.3, steel); add(0.35, 0.05, 0.18, -1.08, 1.9, -0.15, steel); add(0.3, 0.02, 0.12, -1.08, 1.87, -0.15, neonC); }
  scene.add(bench);
  station(bench, SPOT.bench, 1.4, 1.0, 0.6);

  // ---------- Consola de oleadas y pedestal de inspección ----------
  // (consola con anillo holográfico: ya no se usa en el hall, se deja para salas futuras)
  const consoleAt = (x: number, label: string, color: THREE.Material, z = 13.2, rotY = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.05, 0.6), wall); ped.position.y = 0.52; g.add(ped);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.7), steel); top.position.y = 1.08; top.rotation.x = -0.25; g.add(top);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.025, 0.025), color); strip.position.set(0, 1.0, 0.33); g.add(strip);
    const c = document.createElement("canvas"); c.width = 64; c.height = 16; const gg = c.getContext("2d")!; gg.fillStyle = "#0b0e10"; gg.fillRect(0, 0, 64, 16); gg.fillStyle = "#9fe3e8"; gg.font = "bold 10px monospace"; gg.textAlign = "center"; gg.fillText(label, 32, 12);
    const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.2), new THREE.MeshBasicMaterial({ map: tx })); sign.position.set(0, 1.4, 0.0); g.add(sign);
    // Anillo y columna de la consola (holograma fijo, sin luz)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 6, 24), color); ring.rotation.x = Math.PI / 2; ring.position.y = 1.7; g.add(ring);
    const ring2 = ring.clone(); ring2.scale.setScalar(0.65); ring2.position.y = 1.85; g.add(ring2);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.8), steel); base.position.y = 0.05; g.add(base);
    scene.add(g); colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.45, 0, z - 0.35), new THREE.Vector3(x + 0.45, 1.1, z + 0.35)));
    return g;
  };
  void consoleAt;
  // ---------- Almacén: taquillas de armas (sustituye al pedestal de inspección; el banco ya enseña el arma) ----------
  const storage = new THREE.Group();
  const locker = new THREE.MeshStandardMaterial({ color: 0x4f7a5c, roughness: 0.6, metalness: 0.35 });
  for (const x of [-0.82, 0, 0.82]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.1, 0.6), locker); door.position.set(x, 1.05, 0); door.castShadow = door.receiveShadow = true; storage.add(door);
    for (const y of [1.75, 1.6]) { const vent = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.01), steel); vent.position.set(x, y, 0.305); storage.add(vent); }
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.04), steel); handle.position.set(x + 0.28, 1.05, 0.32); storage.add(handle);
  }
  const lockerStrip = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.02), neonC); lockerStrip.position.set(0, 2.12, 0.31); storage.add(lockerStrip);
  // Detalle del almacén: marco, zócalo, copete, placas numeradas y panel de acceso
  { const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; storage.add(b); return b; };
    for (const sx of [-1.25, 1.25]) add(0.08, 2.3, 0.7, sx, 1.15, 0, steel);
    add(2.58, 0.12, 0.7, 0, 0.06, 0, steel); add(2.58, 0.2, 0.7, 0, 2.25, 0, steel);
    for (const x of [-0.82, 0, 0.82]) { add(0.22, 0.08, 0.01, x, 1.92, 0.31, wall); add(0.1, 0.1, 0.01, x + 0.28, 1.3, 0.31, neonC); }
    add(0.3, 0.45, 0.08, 1.48, 1.3, 0.1, dark); add(0.2, 0.15, 0.01, 1.48, 1.4, 0.15, neonC); }
  scene.add(storage); station(storage, SPOT.storage, 1.3, 2.1, 0.35);

  // ---------- Carteles de cada puesto (punto 34: mismo formato y misma altura, nunca tapados) ----------
  // Un solo nivel de señalética a 2,95 m (bajo la entreplanta de la armería) pegado a la pared de su puesto.
  const SIGN_Y = 2.95;
  const hang = (text: string, color: string, [x, z, yaw]: readonly [number, number, number], w = 3.2) => {
    const m = sign(text, color, w, 0.8); m.rotation.y = yaw;
    if (Math.abs(yaw - Math.PI / 2) < 1e-6) m.position.set(-23.78, SIGN_Y, z); // pared izquierda
    else if (Math.abs(yaw + Math.PI / 2) < 1e-6) m.position.set(23.78, SIGN_Y, z); // pared derecha
    else if (yaw === 0) m.position.set(x, SIGN_Y, 0.22); // pared frontal
    else m.position.set(x, SIGN_Y, 27.78); // pared del fondo
    scene.add(m);
    return m;
  };
  hang(t("sign.shop"), "#e0a030", SPOT.chest); hang(t("sign.workshop"), "#3a9ad8", SPOT.bench); hang(t("sign.storage"), "#4f9a6c", SPOT.storage, 2.8);
  // Lámpara de cada hueco (emisiva: no añade luces dinámicas)
  const hueLamp = (x: number, z: number, alongX: boolean) => {
    hallLum.put("tubes", { L: 1.05, drop: 0.12, low: lowQ }, x, SIGN_Y + 0.75, z, alongX ? Math.PI / 2 : 0, { tint: WARM, k: 0.9 });
  };
  hueLamp(-22.9, 15.4, true); hueLamp(-22.9, 12.0, true); hueLamp(-22.6, 18.4, true); // armería (terminal, banco, forja)
  hueLamp(-21.5, 1.5, false); // almacén
  hueLamp(22.9, 22.0, true); // contratos / operaciones

  // ---------- Marcas de suelo: tres carriles que llevan a las tres zonas (punto 34) ----------
  {
    const lane = (color: string, w: number, l: number, x: number, z: number, rot = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.62, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, 0.027, z); scene.add(decal(m));
    };
    // Hub en el punto de entrada: un anillo tenue del que salen los tres carriles
    const hub = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.75, 48), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.5, depthWrite: false }));
    hub.rotation.x = -Math.PI / 2; hub.position.set(0, 0.027, 6); scene.add(decal(hub));
    // ARMERÍA (cian): hacia la pared izquierda, a lo largo de la línea de puestos
    lane("#3fd0d8", 0.16, 36, -12, 12.5, Math.PI / 2);
    lane("#3fd0d8", 0.16, 15, -19.2, 12.5);
    // OPERACIONES (ámbar): hacia la puerta de la sala de mando y el tablón de contratos
    lane("#e8a040", 0.16, 34, 12, 18.5, Math.PI / 2);
    lane("#e8a040", 0.16, 10, 19.2, 22);
    // ENTRENAMIENTO (naranja): por el eje hasta la puerta del campo de tiro, sin nada delante
    lane("#e07a2a", 0.14, 22, -4.3, 17);
    lane("#e07a2a", 0.14, 22, 4.3, 17);
    // Nombre de cada zona pintado en el suelo, legible al acercarse
    const zoneLabel = (key: string, color: string, x: number, z: number, rot: number) => {
      const c = document.createElement("canvas"); c.width = 512; c.height = 128;
      const g = c.getContext("2d")!; g.clearRect(0, 0, 512, 128);
      g.fillStyle = color; g.font = "bold 72px monospace"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(t(key), 256, 70, 500);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.magFilter = THREE.NearestFilter;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.8, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, 0.028, z); scene.add(decal(m));
    };
    zoneLabel("zone.armory", "#5fe0e8", -14.5, 12.5, Math.PI / 2);
    zoneLabel("zone.ops", "#f2b45a", 14.5, 18.5, -Math.PI / 2);
    zoneLabel("zone.training", "#ff9a4a", 0, 23, Math.PI);
  }

  // ---------- Recepción del hall (06): mostrador junto a la pared frontal, lejos de puertas y puestos ----------
  {
    const hallPropMats: Record<HallPropKind, THREE.Material> = { counter: dark, counterTrim: steel, counterGlow: neonC, counterScreen: neonC };
    for (const p of receptionLayout()) box(p.w, p.h, p.d, p.x, p.y, p.z, hallPropMats[p.kind], !!p.collide, p.shoot !== false);
  }

  // ---------- Zona de entrenamiento y de pruebas (en el campo de tiro, pasillo lateral pasada la línea de tiro) ----------
  // Tres muñecos (dummies.ts) junto a la pared; delante, un círculo donde la súper se carga sola y el equipamiento no
  // gasta cargas (main.ts: `world.testZone`), para probarlos sin salir a una misión.
  const testZone = rangePt(-18.6, -8.5).setY(0);
  {
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshStandardMaterial({ color: 0x3f5a46, roughness: 0.95 }));
    mat.rotation.x = -Math.PI / 2; mat.position.copy(rangePt(-19.6, -8.5)).setY(0.008); scene.add(decal(mat));
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.55, 48), new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0.85 }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(testZone).setY(0.014); scene.add(decal(ring));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.35, 48), new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.copy(testZone).setY(0.012); scene.add(disc);
    // Carteles colgados del techo sobre la entrada de la zona (de cara a quien llega desde la línea de tiro)
    const hp = rangePt(-19.6, -3.4);
    for (const back of [false, true]) {
      const m = sign(t("sign.training"), "#e07a2a", 3.6, 0.9); m.position.set(hp.x, 4.3, hp.z + (back ? 0.02 : -0.02)); m.rotation.y = back ? 0 : Math.PI; scene.add(m);
      const n = sign(t("sign.testzone"), "#3fb8d8", 4.4, 0.6); n.position.set(hp.x, 3.55, hp.z + (back ? 0.02 : -0.02)); n.rotation.y = back ? 0 : Math.PI; scene.add(n);
    }
    for (const dx of [-1.6, 1.6]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, H - 4.75), new THREE.MeshStandardMaterial({ color: 0x8a939c, metalness: 0.6, roughness: 0.4 })); rod.position.set(hp.x + dx, (H + 4.75) / 2, hp.z); scene.add(rod); }
  }

  // ---------- Sala nueva (sala de mando: 32 × 28 m y 6,5 m de alto, a la derecha del vestíbulo) ----------
  const NX0 = W / 2 + 1, NW = 32, NZ0 = 4, NZ1 = 32, NH = 6.5;
  const HX = NX0 + 16, HZ = 18; // centro de la sala (mesa holográfica)
  // Punto 34: la sala de mando deja de ser «laboratorio blanco»; los paneles del techo se tiñen de cian cálido para
  // compartir el lenguaje industrial del hangar (misma malla, intensidad más baja: no es una luz nueva).
  { const nf = new THREE.Mesh(metricUV(new THREE.PlaneGeometry(NW, NZ1 - NZ0), FLOOR_M), floor); nf.rotation.x = -Math.PI / 2; nf.position.set(NX0 + NW / 2, 0, (NZ0 + NZ1) / 2); nf.receiveShadow = true; scene.add(nf); shootables.push(nf);
    box(NW + 2, NH, 1, NX0 + NW / 2, NH / 2, NZ0 - 0.5, wall); box(NW + 2, NH, 1, NX0 + NW / 2, NH / 2, NZ1 + 0.5, wall);
    box(1, NH, NZ1 - NZ0, NX0 + NW + 0.5, NH / 2, (NZ0 + NZ1) / 2, wall);
    // (pared común con el vestíbulo: lo que sobresale por encima y a los lados del vestíbulo)
    if (NH > H) box(1, NH - H, NZ1 - NZ0, NX0 - 0.5, H + (NH - H) / 2, (NZ0 + NZ1) / 2, wall, false);
    if (NZ1 > BACK + 1) box(1, NH, NZ1 - BACK - 1, NX0 - 0.5, NH / 2, (NZ1 + BACK + 1) / 2, wall);
    // techo de la sala de mando: material propio con PBR de techo (34 × 30 m: un patrón cada 2 m)
    const ncMat = new THREE.MeshStandardMaterial({ color: 0x80868c, roughness: 0.95 });
    tagPbr(ncMat, "techo", [17, 15]);
    const nc = new THREE.Mesh(new THREE.PlaneGeometry(NW + 2, NZ1 - NZ0 + 2), ncMat); nc.rotation.x = Math.PI / 2; nc.position.set(NX0 + NW / 2, NH, (NZ0 + NZ1) / 2); scene.add(nc);
    for (const z of [NZ0 + 4, HZ, NZ1 - 4]) for (const x of [NX0 + 6, HX, NX0 + NW - 6]) {
      const o = { tint: 0xa8e4ea, k: 0.75 }, { at, half } = hallLum.put("slab", { L: 4, low: lowQ }, x, NH, z, 0, o);
      hallLum.pool(at, half, true, 0.03, [{ s0: NX0 + 0.5, s1: NX0 + NW - 0.5, t0: NZ0 + 0.5, t1: NZ1 - 0.5 }], 16, o);
    }
    const m = sign(t("sign.newroom"), "#7a8a9a", 3.2, 0.8); m.position.set(W / 2 - 0.04, 4.2, (SD0 + SD1) / 2); m.rotation.y = -Math.PI / 2; scene.add(m); }
  // ---------- Sala de mando (sala B): mesa holografica, consolas, pantalla de contenido, columnas y techo ----------
  const holo: THREE.Object3D[] = [];
  const mesaPrim = new THREE.Group(); scene.add(mesaPrim);
  {
    preloadSalaModels();
    const plate = new THREE.MeshStandardMaterial({ color: 0x3a424c, roughness: 0.6, metalness: 0.4 });
    const glowB = new THREE.MeshBasicMaterial({ color: 0x7fe6ff }); sharedMats.add(glowB);
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.2, 0.3, 48), plate); dais.position.set(HX, 0.15, HZ); dais.receiveShadow = true; mesaPrim.add(dais);
    colliders.push(new THREE.Box3(new THREE.Vector3(HX - 4.2, 0, HZ - 4.2), new THREE.Vector3(HX + 4.2, 0.3, HZ + 4.2)));
    const edge = new THREE.Mesh(new THREE.TorusGeometry(6.05, 0.03, 6, 64), glowB); edge.rotation.x = Math.PI / 2; edge.position.set(HX, 0.31, HZ); mesaPrim.add(edge);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.0, 1.0, 40), new THREE.MeshStandardMaterial({ color: 0x23282e, roughness: 0.4, metalness: 0.6 })); table.position.set(HX, 0.8, HZ); table.castShadow = true; mesaPrim.add(table);
    colliders.push(new THREE.Box3(new THREE.Vector3(HX - 2.4, 0, HZ - 2.4), new THREE.Vector3(HX + 2.4, 1.3, HZ + 2.4)));
    const top = new THREE.Mesh(new THREE.CircleGeometry(2.3, 48), new THREE.MeshBasicMaterial({ color: 0x0e3a4a })); top.rotation.x = -Math.PI / 2; top.position.set(HX, 1.31, HZ); mesaPrim.add(top);
    const add = (o: THREE.Object3D) => { mesaPrim.add(o); holo.push(o); return o; };
    const hmat = (c: number, op: number) => new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
    add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 2), hmat(0x7fe6ff, 0.55))).position.set(HX, 2.9, HZ);
    for (const [r, tilt, c] of [[1.8, 0.4, 0xf2c040], [2.1, -0.6, 0xa070ff]] as const) { const ring = add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 64), hmat(c, 0.8))); ring.position.set(HX, 2.9, HZ); ring.rotation.set(Math.PI / 2 + tilt, 0, 0); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 1.6, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x8f9bff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.set(HX, 2.1, HZ); mesaPrim.add(beam); // tinte violeta sutil: la mesa es ahora el puesto de Into the ProcNet
    void loadSalaModel("mesa").then((m) => {
      if (!m) return; // si falla el GLB, la mesa y el estrado primitivos siguen visibles
      retire([dais, edge, table, top]);
      m.position.set(HX, 0, HZ); mesaPrim.add(m); // el holograma y su haz no se sustituyen
    });

    const contentCanvas = document.createElement("canvas"); contentCanvas.width = 1024; contentCanvas.height = 512;
    const contentTex = new THREE.CanvasTexture(contentCanvas); contentTex.colorSpace = THREE.SRGBColorSpace;
    const big = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ map: contentTex, toneMapped: false })); big.position.set(NX0 + NW - 0.4, 3.4, HZ); big.rotation.y = -Math.PI / 2; scene.add(big);
    box(0.3, 6.6, 12.6, NX0 + NW - 0.2, 3.4, HZ, dark, false, false);
    const drawContent = () => {
      const g = contentCanvas.getContext("2d")!;
      g.fillStyle = "#02090e"; g.fillRect(0, 0, 1024, 512);
      g.strokeStyle = "rgba(127,230,255,.07)"; g.lineWidth = 1;
      for (let x = 0; x < 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
      for (let y = 0; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
      g.fillStyle = "rgba(25,80,96,.16)"; g.fillRect(24, 94, 556, 394); g.fillRect(604, 94, 396, 394);
      g.strokeStyle = "#2f7c91"; g.lineWidth = 3; g.strokeRect(12, 12, 1000, 488);
      g.beginPath(); g.moveTo(592, 100); g.lineTo(592, 480); g.stroke();
      g.fillStyle = "#aef4ff"; g.font = "bold 60px monospace"; g.fillText(t("sala.content.title"), 32, 70, 960);
      g.fillStyle = "#c39aff"; g.font = "bold 64px monospace"; g.fillText(t("sala.content.into"), 40, 142, 536);
      const gg = (window as unknown as { __game?: { inv?: { progress?: { level?: number; superTokens?: number }; supersOwned?: string[]; records?: { survival?: number; defense?: number } }; camp?: CampaignState } }).__game;
      const camp = gg?.camp;
      g.font = "bold 46px monospace";
      // (04/12: diez etapas en dos columnas de cinco: etapa, desafíos o candado, y ✓ si el jefe ha caído)
      for (let e = 1; e <= STAGE_COUNT; e++) {
        const locked = !camp || !isUnlocked(camp, "e" + e + "-l1");
        const chDone = camp ? stageChallenges(camp, e) : 0;
        const boss = camp ? stageDone(camp, e) : false;
        const x0 = 40 + Math.floor((e - 1) / 5) * 276, y = 200 + ((e - 1) % 5) * 64;
        g.fillStyle = locked ? "#91a5b1" : "#f2fbff"; g.fillText(`E${e}`, x0, y);
        g.fillStyle = locked ? "#91a5b1" : "#ffe38a"; g.fillText(locked ? t("sala.content.locked") : t("sala.content.challenges", { n: chDone }), x0 + 96, y, 128);
        g.fillStyle = boss ? "#7dffc8" : "#5d707b"; g.fillText(boss ? "✓" : "·", x0 + 232, y);
      }
      g.fillStyle = "#aef4ff"; g.font = "bold 64px monospace"; g.fillText(t("sala.content.records"), 628, 142, 344);
      g.fillStyle = "#e9f8ff";
      const rec = gg?.inv?.records;
      g.fillText(t("sala.content.survival", { n: rec?.survival || "—" }), 628, 218, 344);
      g.fillText(t("sala.content.defense", { n: rec?.defense || "—" }), 628, 292, 344);
      g.font = "bold 40px monospace"; g.fillStyle = "#ffe38a";
      g.fillText(t("sala.content.tokens", { n: gg?.inv?.progress?.superTokens ?? 0 }), 628, 338, 344);
      g.font = "bold 64px monospace"; g.fillStyle = "#e9f8ff";
      const supers = gg?.inv?.supersOwned?.length ?? 0;
      g.fillText(t("sala.content.supers", { n: supers, of: SUPER_IDS.length }), 628, 386, 344);
      const level = gg?.inv?.progress?.level ?? 1;
      g.fillText(t("sala.content.level", { n: level }), 628, 458, 344);
      contentTex.needsUpdate = true;
    };
    drawContent();
    (scene as unknown as { __drawContent?: () => void }).__drawContent = drawContent;

    // Bancos de consolas: dos, en la pared del fondo flanqueando la pantalla grande (la sala es más pequeña que antes).
    // Las primitivas son el respaldo si el GLB falla: marcadas noMerge (no se fusionan) y retiradas al llegar el modelo.
    for (const z of [NZ0 + 3.2, NZ1 - 3.2]) {
      const prims: THREE.Object3D[] = [];
      const noMerge = (o: THREE.Object3D) => { o.userData.noMerge = true; prims.push(o); return o; };
      const cv = document.createElement("canvas"); cv.width = 128; cv.height = 64; const cg = cv.getContext("2d")!;
      cg.fillStyle = "#06100c"; cg.fillRect(0, 0, 128, 64); cg.fillStyle = "#7aff9a"; cg.font = "9px monospace"; for (let i = 0; i < 6; i++) cg.fillText(Array.from({ length: 18 }, () => "0123456789ABCDEF"[Math.floor(Math.random() * 16)]).join(""), 4, 12 + i * 9);
      const tx = new THREE.CanvasTexture(cv); tx.magFilter = THREE.NearestFilter;
      noMerge(box(1.0, 0.95, 4.4, NX0 + NW - 0.8, 0.475, z, steel));
      noMerge(box(0.1, 1.1, 4.2, NX0 + NW - 1.2, 1.75, z, dark, false, false));
      for (const dz of [-1.4, 0, 1.4]) { const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); sc.position.set(NX0 + NW - 1.26, 1.75, z + dz); sc.rotation.y = -Math.PI / 2; scene.add(noMerge(sc)); }
      noMerge(box(0.5, 0.03, 4.2, NX0 + NW - 1.3, 0.97, z, glowB, false, false));
      void loadSalaModel("banco").then((m) => { if (!m) return; const c = m.clone(); c.position.set(NX0 + NW - 0.8, 0, z); c.rotation.y = Math.PI; scene.add(c); retire(prims); }); // frente del GLB: +X (girado para que sus pantallas miren al centro)
    }
    // Columnas: cuatro, en las esquinas interiores (lejos del eje de la mesa y de la pantalla: ninguna tapa la esfera).
    for (const [x, z] of [[NX0 + 4, NZ0 + 4], [NX0 + NW - 4, NZ0 + 4], [NX0 + 4, NZ1 - 4], [NX0 + NW - 4, NZ1 - 4]] as const) {
      const prims: THREE.Object3D[] = [];
      const noMerge = (o: THREE.Object3D) => { o.userData.noMerge = true; prims.push(o); return o; };
      noMerge(box(1.1, NH, 1.1, x, NH / 2, z, new THREE.MeshStandardMaterial({ color: 0x8f98a2, roughness: 0.55, metalness: 0.25 })));
      for (const [dx, dz] of [[0.56, 0], [-0.56, 0], [0, 0.56], [0, -0.56]]) noMerge(box(dx ? 0.02 : 0.06, NH - 2, dx ? 0.06 : 0.02, x + dx, NH / 2, z + dz, glowB, false, false));
      void loadSalaModel("columna").then((m) => { if (!m) return; const c = m.clone(); c.scale.setScalar(NH / 9); c.position.set(x, 0, z); scene.add(c); retire(prims); });
    }
    for (let x = NX0 + 8; x < NX0 + NW; x += 12) box(0.3, 0.35, NZ1 - NZ0, x, NH - 0.17, (NZ0 + NZ1) / 2, steel, false, false);
    for (let z = NZ0 + 9; z < NZ1; z += 9) box(NW, 0.35, 0.3, NX0 + NW / 2, NH - 0.17, z, steel, false, false);
    const grate = pixelTexture(64, 64, (gg) => { gg.fillStyle = "#4a5058"; gg.fillRect(0, 0, 64, 64); gg.fillStyle = "#2a2e34"; for (let i = 0; i < 64; i += 8) { gg.fillRect(i, 0, 3, 64); gg.fillRect(0, i, 64, 3); } }, [26, 4]);
    const walkMat = new THREE.MeshStandardMaterial({ map: grate, roughness: 0.5, metalness: 0.6 });
    tagPbr(walkMat, "rejilla", [26, 4]); // misma repetición que la rejilla dibujada
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(HX - 6 - NX0, 4), walkMat); walk.rotation.x = -Math.PI / 2; walk.position.set(NX0 + (HX - 6 - NX0) / 2, 0.007, HZ); walk.receiveShadow = true; walk.userData.surface = "rejilla"; scene.add(walk); shootables.push(walk);
  }

  // ---------- Puestos de modo: huecos contra las paredes laterales (tabla centralizada) ----------
  // Dos paredes × 4 huecos (5 m entre centros); la pantalla de cada uno mira al centro de la sala y el centro queda
  // libre para la mesa. Los 3 modos activos ocupan los huecos más cercanos a la mesa (Incursión al sur;
  // Supervivencia y Defensa al norte); añadir un modo = rellenar un hueco apagado aquí. Into the ProcNet no va en
  // hueco: se lanza desde la mesa holográfica central (panel-atril en su borde, del lado de la entrada).
  const slots: { x: number; z: number; yaw: number; id?: Interactable["id"]; label?: string; color?: string; icon?: (g: CanvasRenderingContext2D, c: string) => void }[] = [];
  for (const [z, yaw] of [[NZ0 + 0.55, -Math.PI / 2], [NZ1 - 0.55, Math.PI / 2]] as const) for (const dx of [-7.5, -2.5, 2.5, 7.5]) slots.push({ x: HX + dx, z, yaw });
  slots[2] = { ...slots[2], id: "raid", label: t("sign.raid"), color: "#3fd0d8", icon: (g, c) => { g.strokeStyle = c; for (let i = 0; i < 6; i++) { const x = 10 + i * 19; g.strokeRect(x, 36 + (i % 2) * 14, 14, 10); if (i) { g.beginPath(); g.moveTo(x - 5, 41 + ((i - 1) % 2) * 14); g.lineTo(x, 41 + (i % 2) * 14); g.stroke(); } } g.fillStyle = "#e8a040"; g.fillRect(105, 50, 14, 10); } };
  slots[5] = { ...slots[5], id: "survival", label: t("sign.survival"), color: "#ff4a6a", icon: (g, c) => { g.strokeStyle = c; for (let r = 6; r <= 22; r += 8) { g.beginPath(); g.arc(64, 54, r, 0, Math.PI * 2); g.stroke(); } g.fillStyle = c; g.fillRect(62, 52, 4, 4); } };
  slots[1] = { ...slots[1], id: "shaft", label: t("sign.shaft"), color: "#ff8a3a", icon: (g, c) => { g.strokeStyle = c; g.strokeRect(46, 28, 36, 52); g.beginPath(); g.moveTo(64, 28); g.lineTo(64, 80); g.stroke(); g.fillStyle = c; g.beginPath(); g.moveTo(56, 90); g.lineTo(72, 90); g.lineTo(64, 100); g.closePath(); g.fill(); } };
  slots[6] = { ...slots[6], id: "defense", label: t("sign.defense"), color: "#f2c040", icon: (g, c) => { g.strokeStyle = c; g.beginPath(); g.moveTo(64, 36); g.lineTo(76, 54); g.lineTo(64, 72); g.lineTo(52, 54); g.closePath(); g.stroke(); g.fillStyle = c; for (const [x, y] of [[30, 44], [98, 44], [30, 64], [98, 64]]) g.fillRect(x, y, 6, 6); } };
  // Cacería del clon: ordenador propio (magenta, dos siluetas espejadas bajo una mira), en el hueco libre pegado a Incursión.
  slots[3] = { ...slots[3], id: "hunt", label: t("sign.hunt"), color: "#ff3fb4", icon: (g, c) => { g.strokeStyle = c; g.lineWidth = 2; for (const [ox, a] of [[-9, 0.5], [9, 1]] as const) { g.globalAlpha = a; g.beginPath(); g.arc(64 + ox, 42, 11, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(64 + ox - 9, 74); g.quadraticCurveTo(64 + ox, 52, 64 + ox + 9, 74); g.stroke(); } g.globalAlpha = 1; g.beginPath(); g.moveTo(64, 24); g.lineTo(64, 34); g.moveTo(64, 50); g.lineTo(64, 60); g.moveTo(50, 42); g.lineTo(58, 42); g.moveTo(70, 42); g.lineTo(78, 42); g.stroke(); } };
  const modeObjs = new Map<string, THREE.Group>();
  const offScr = new THREE.MeshBasicMaterial({ color: 0x05070a }); sharedMats.add(offScr); // pantalla apagada de los huecos libres
  for (const pc of slots) {
    const active = !!pc.id;
    // El frente local del GLB es +X: contra la pared lateral, mira al centro. Las primitivas de respaldo (frente
    // local +Z) van en un cuerpo girado +90° para coincidir con el GLB si este falla.
    const grp = new THREE.Group(); grp.position.set(pc.x, 0, pc.z); grp.rotation.y = pc.yaw;
    const body = new THREE.Group(); body.rotation.y = Math.PI / 2; grp.add(body);
    const prims: THREE.Object3D[] = [];
    const glow = active ? new THREE.MeshStandardMaterial({ color: pc.color, emissive: pc.color, emissiveIntensity: 1.4 }) : dark;
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, mm: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; prims.push(o); body.add(o); return o; };
    add(1.6, 0.95, 0.8, 0, 0.475, 0, steel); add(1.7, 0.06, 0.9, 0, 0.98, 0.02, dark);
    add(0.12, 0.6, 0.12, 0, 1.3, -0.25, steel); add(1.5, 0.9, 0.08, 0, 1.75, -0.22, dark);
    let tx: THREE.CanvasTexture | null = null, txg: THREE.CanvasTexture | null = null;
    { // pantalla: activa = etiqueta e icono; apagada = negro sin texto ni emisión. Dos texturas del mismo lienzo: la del
      // GLB usa la convención glTF (flipY = false) para que el texto se lea derecho desde el frente; la de la primitiva
      // de respaldo, la de three (flipY = true).
      const c = document.createElement("canvas"); c.width = 128; c.height = 80; const g = c.getContext("2d")!;
      if (active) {
        g.fillStyle = "#081014"; g.fillRect(0, 0, 128, 80); g.fillStyle = pc.color!; g.fillRect(0, 0, 128, 4); g.font = "bold 13px monospace"; g.fillText(pc.label!, 8, 22, 112); pc.icon!(g, pc.color!);
        tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.colorSpace = THREE.SRGBColorSpace;
        txg = new THREE.CanvasTexture(c); txg.flipY = false; txg.magFilter = THREE.NearestFilter; txg.colorSpace = THREE.SRGBColorSpace;
      } else { g.fillStyle = "#05070a"; g.fillRect(0, 0, 128, 80); }
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.8), active ? new THREE.MeshBasicMaterial({ map: tx }) : offScr); scr.position.set(0, 1.75, -0.175); prims.push(scr); body.add(decal(scr));
    }
    add(1.5, 0.03, 0.03, 0, 1.0, 0.43, glow);
    if (active) { // franja de suelo de color: solo en los puestos activos
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.4), new THREE.MeshStandardMaterial({ color: pc.color, emissive: pc.color, emissiveIntensity: 1.1, transparent: true, opacity: 0.72, depthWrite: false }));
      strip.rotation.x = -Math.PI / 2; strip.position.set(1.4, 0.018, 0); grp.add(decal(strip));
    }
    scene.add(grp); grp.updateMatrixWorld(true);
    // Collider en espacio local del grupo: applyMatrix4 lo rota con el puesto (AABB del hueco girado)
    colliders.push(new THREE.Box3(new THREE.Vector3(-0.48, 0, -1.08), new THREE.Vector3(0.48, 2.3, 1.08)).applyMatrix4(grp.matrixWorld));
    if (active) {
      const m = sign(pc.label!, pc.color!, pc.id === "hack" ? 4.4 : 3.2, pc.id === "hack" ? 1.05 : 0.8);
      m.position.set(pc.x + Math.cos(pc.yaw) * 0.65, pc.id === "hack" ? 3.55 : 3.4, pc.z - Math.sin(pc.yaw) * 0.65); m.rotation.y = pc.yaw + Math.PI / 2; scene.add(m);
      modeObjs.set(pc.id!, grp);
    }
    void loadSalaModel("puesto").then((base) => {
      if (!base) return;
      const clone = base.clone(true);
      clone.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (mesh.name === "pantalla_principal") {
          mesh.material = active ? new THREE.MeshBasicMaterial({ map: txg, toneMapped: false }) : offScr;
        }
        if (mesh.name === "franja_color") {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat && mat.color) {
            if (active) { mat.color.set(pc.color!); if (mat.emissive) mat.emissive.set(pc.color!); mat.emissiveIntensity = 1.4; }
            else { mat.color.set(0x1a2026); if (mat.emissive) mat.emissive.set(0x000000); mat.emissiveIntensity = 0; }
          }
        }
      });
      retire(prims); // fuera primitivas (libera geometrías y materiales propios; las compartidas se conservan)
      grp.add(clone);
    });
  }

  // ---------- Puesto de Into the ProcNet: panel-atril en el borde de la mesa holográfica ----------
  // La entrada a la sala está en x menor: el jugador llega por la rejilla mirando a +X y se encuentra el panel nada
  // más ver la mesa (el hueco de pared que ocupaba queda apagado, como los libres). El grupo va a modeObjs para que
  // mergeStatic no lo fusione y el interactuable tenga un objeto propio.
  {
    const hackPanel = new THREE.Group();
    hackPanel.position.set(HX - 2.75, 1.25, HZ); // borde de la mesa (radio 2,4) del lado de la puerta
    hackPanel.rotation.y = -Math.PI / 2; // frente local +Z → mundo -X (hacia la entrada)
    const board = new THREE.Group(); board.rotation.x = -0.32; hackPanel.add(board); // atril: la cara mira arriba y hacia la puerta
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.06, 0.08), steel); back.castShadow = true; back.receiveShadow = true; board.add(back);
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 256;
    const g = cv.getContext("2d")!;
    g.fillStyle = "#0b0716"; g.fillRect(0, 0, 512, 256);
    g.fillStyle = "#a070ff"; g.fillRect(0, 0, 512, 8);
    g.strokeStyle = "rgba(160,112,255,.4)"; g.lineWidth = 3; g.strokeRect(10, 10, 492, 236);
    g.fillStyle = "#c9aeff"; g.font = "bold 48px monospace"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(t("sign.hack"), 256, 78, 460); // «INTO THE PROCNET»
    g.save(); g.translate(130, 82); g.scale(2, 2); g.strokeStyle = "#a070ff"; // icono del hack (el mismo del puesto)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.strokeRect(22 + i * 22, 34 + j * 13, 16, 8);
    g.fillStyle = "#a070ff"; g.fillRect(66, 47, 16, 8);
    g.restore();
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.magFilter = THREE.NearestFilter; // flipY por defecto: texto derecho en el plano
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 1.0), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); scr.position.z = 0.045; board.add(scr);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), steel); base.position.set(0, -0.92, 0); base.castShadow = true; hackPanel.add(base); // pie sobre el estrado (cota 0,3)
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), steel); post.position.set(0, -0.45, -0.1); post.castShadow = true; hackPanel.add(post);
    scene.add(hackPanel);
    colliders.push(new THREE.Box3(new THREE.Vector3(HX - 2.98, 0, HZ - 1.2), new THREE.Vector3(HX - 2.52, 1.9, HZ + 1.2)));
    modeObjs.set("hack", hackPanel);
  }

  // ---------- Tablero de contratos (vestíbulo, entre la terminal y el almacén) ----------
  const ctBoard = new THREE.Group();
  { const add = (w: number, h: number, d: number, x: number, y: number, z: number, mm: THREE.Material) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm); b.position.set(x, y, z); b.castShadow = true; ctBoard.add(b); return b; };
    for (const sx of [-1.05, 1.05]) add(0.1, 2.4, 0.12, sx, 1.2, 0, steel);
    add(2.2, 1.3, 0.08, 0, 1.6, 0, dark); add(2.3, 0.1, 0.3, 0, 0.05, 0, steel);
    const c = document.createElement("canvas"); c.width = 128; c.height = 72; const g = c.getContext("2d")!;
    g.fillStyle = "#0b0e10"; g.fillRect(0, 0, 128, 72); g.fillStyle = "#e8a040"; g.fillRect(0, 0, 128, 4); g.font = "bold 12px monospace"; g.fillText(t("sign.contracts"), 8, 20);
    for (let i = 0; i < 4; i++) { g.fillStyle = "#2a5a60"; g.fillRect(8, 30 + i * 10, 112, 5); g.fillStyle = "#3fd0d8"; g.fillRect(8, 30 + i * 10, 20 + i * 22, 5); }
    const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.12), new THREE.MeshBasicMaterial({ map: tx })); scr.position.set(0, 1.6, 0.05); ctBoard.add(decal(scr));
    add(2.0, 0.03, 0.03, 0, 0.92, 0.06, neonA); }
  scene.add(ctBoard); station(ctBoard, SPOT.contracts, 1.2, 2.4, 0.2);
  hang(t("sign.contracts"), "#e8a040", SPOT.contracts, 3);
  // ---------- Forja digital (contenido 03/12, punto 5): bajo la entreplanta, en la línea de la armería ----------
  // (el GLB mira a +X; se gira para que mire a +Z local, que `station` orienta hacia la sala; el anillo y el plato giran en main.ts)
  const forge = new THREE.Group(); forge.name = "forja"; scene.add(forge); station(forge, SPOT.forge, 1.15, 2.35, 0.45);
  void new GLTFLoader().loadAsync("./hall/forja.glb").then((gl) => {
    gl.scene.rotation.y = -Math.PI / 2;
    gl.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = m.receiveShadow = true; shootables.push(m); } });
    forge.add(gl.scene);
    // Una malla por material (rendimiento: ~45 llamadas -> ~8); el anillo y el plato (`mov_*`) giran y quedan aparte
    const live = new Set<THREE.Object3D>(); gl.scene.traverse((o) => { if (o.name.startsWith("mov_")) live.add(o); });
    mergeStatic(gl.scene, live);
  }, () => { /* sin modelo: queda la colisión */ });
  hang(t("sign.forge"), "#5fd7ff", SPOT.forge, 2.6).position.x = -22.05; // por delante de la forja, que sobresale de la pared
  // Vigas del techo del hangar (kit 80c, instanciadas y sin raycast): cajas invisibles con su medida para que las balas
  // y el gancho las toquen (punto de enganche alto del hall para quedar colgado, 03/12)
  { const proxy = new THREE.Mesh(new THREE.BoxGeometry(48, 1.29, 0.5), new THREE.MeshBasicMaterial({ visible: false }));
    for (const z of [8, 16, 24]) { const b = proxy.clone(); b.position.set(0, 7.5 - 0.645, z); b.userData.surface = "metal"; scene.add(b); shootables.push(b); } }

  // ---------- Toques de simulación en el vestíbulo y el campo de tiro (más suaves: siguen siendo claros) ----------
  {
    const core = new THREE.MeshStandardMaterial({ color: 0xbff6ff, emissive: 0x5fe0ff, emissiveIntensity: 1.3 }), shell = new THREE.MeshStandardMaterial({ color: 0xc8d4dc, transparent: true, opacity: 0.3, roughness: 0.2 });
    const cap = new THREE.MeshStandardMaterial({ color: 0x3a414b, metalness: 0.5, roughness: 0.4 });
    for (const [x, z] of [[-W / 2 + 1.2, 1.5], [W / 2 - 1.2, 1.5], [-W / 2 + 1.2, BACK - 1.5], [W / 2 - 1.2, BACK - 1.5]]) {
      const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, H - 1.4, 10), core); c1.position.set(x, H / 2, z); scene.add(c1);
      const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, H - 1.4, 6), shell); c2.position.set(x, H / 2, z); scene.add(c2);
      for (const y of [0.35, H - 0.35]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.7, 6), cap); k.position.set(x, y, z); scene.add(k); }
      colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.55, 0, z - 0.55), new THREE.Vector3(x + 0.55, H, z + 0.55)));
    }
    for (const [i, z] of [-20, -45, -68].entries()) for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), new THREE.MeshBasicMaterial({ map: holoData("#3fc0d0", 40 + i * 5 + sx), transparent: true, opacity: 0.55, depthWrite: false }));
      m.position.set(sx * (W / 2 - 0.04), 4.6, z); m.rotation.y = -sx * Math.PI / 2; rg.add(m); dayOnly.push(m);
    }
  }

  // ---------- Arena de supervivencia (delante del hall, cerrada: se entra desde el ordenador de modos) ----------
  // La entrada (R0) queda al fondo y los enemigos aparecen junto a la pared del hall (R1)
  const RW = 60, R0 = -75.5, R1 = -1.5, RH = 9;
  // Arena con la estética de las referencias (Coded Arms): baldosas hexagonales oscuras con juntas luminosas,
  // paredes de paneles con molduras de neón, columnas de luz y paneles holográficos de datos (todo emisivo: sin luces)
  const hx = hexFloor("#4a505a", "#2a2e35", [RW / 3.2, (R1 - R0) / 5.5]);
  // Baldosa hexagonal pulida (la junta rugosa va en hx.rough): el entorno y el neón se reflejan en el suelo
  const arenaFloor = new THREE.MeshStandardMaterial({ map: hx.map, emissiveMap: hx.emissive, emissive: 0x3fd0d8, emissiveIntensity: 0.45, roughnessMap: hx.rough, roughness: 0.5, metalness: 0.35 });
  if (hx.normal) { arenaFloor.normalMap = hx.normal; arenaFloor.normalScale.set(1, 1); } // (E30) bisel de la baldosa (no en Baja)
  const arenaWall = new THREE.MeshStandardMaterial({ map: wallTex, color: 0x8a909a, roughness: 0.72, metalness: 0.22, roughnessMap: roughnessTexture("panel", [24, 2]), emissive: 0xff4a8a, emissiveMap: wallCircuit, emissiveIntensity: 0.35 });
  arenaWall.userData.metricUV = WALL_M;
  tagPbr(arenaWall, "pared", [24, 2]); // misma repetición que wallTex; el circuito emisivo se conserva
  const neonPink = new THREE.MeshStandardMaterial({ color: 0xff4a8a, emissive: 0xff4a8a, emissiveIntensity: 1.3 });
  const neonCyan = new THREE.MeshStandardMaterial({ color: 0x5fe0ff, emissive: 0x5fe0ff, emissiveIntensity: 1.2 });
  const roomFloor = new THREE.Mesh(new THREE.PlaneGeometry(RW, R1 - R0), arenaFloor);
  roomFloor.rotation.x = -Math.PI / 2; roomFloor.position.set(0, 0, (R0 + R1) / 2); roomFloor.receiveShadow = true; scene.add(roomFloor); shootables.push(roomFloor);
  box(1, RH, R1 - R0, -RW / 2 - 0.5, RH / 2, (R0 + R1) / 2, arenaWall);
  box(1, RH, R1 - R0, RW / 2 + 0.5, RH / 2, (R0 + R1) / 2, arenaWall);
  box(RW + 2, RH, 1, 0, RH / 2, R1 + 0.5, arenaWall);
  box(RW + 2, RH, 1, 0, RH / 2, R0 - 0.5, arenaWall);
  // Molduras de neón (rosa abajo, cian arriba) a lo largo de las paredes
  for (const sx of [-1, 1]) { box(0.06, 0.08, R1 - R0, sx * (RW / 2 - 0.02), 0.45, (R0 + R1) / 2, neonPink, false, false); box(0.06, 0.06, R1 - R0, sx * (RW / 2 - 0.02), RH - 1.4, (R0 + R1) / 2, neonCyan, false, false); }
  box(RW, 0.08, 0.06, 0, 0.45, R1 - 0.02, neonPink, false, false); box(RW, 0.06, 0.06, 0, RH - 1.4, R1 - 0.02, neonCyan, false, false);
  box(RW, 0.08, 0.06, 0, 0.45, R0 + 0.02, neonPink, false, false);
  // Pilares de la sala: acero sobre base de hormigón, con un tubo de luz cálida enrejado por cara (antes, barras amarillas con dados rojos)
  const roomCols: PropPart[] = [];
  for (const z of [R0 + 12, R0 + 36, R0 + 60]) for (const sx of [-1, 1]) {
    const x = sx * (RW / 2 - 1.2); roomCols.push(...place(roomColumn(RH), x, 0, z));
    colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.7, 0, z - 0.7), new THREE.Vector3(x + 0.7, RH, z + 0.7)));
  }
  for (const m of coverMeshes(roomCols, 0xffa04c)) { m.castShadow = false; scene.add(m); }
  // Paneles holográficos de datos en las paredes (como las pantallas de números de la simulación)
  for (const [i, z] of [R0 + 24, R0 + 48].entries()) for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.2), new THREE.MeshBasicMaterial({ map: holoData(i % 2 ? "#ff6aa8" : "#5fe0ff", 7 + i * 3 + sx), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(sx * (RW / 2 - 0.05), 4.2, z); m.rotation.y = -sx * Math.PI / 2; scene.add(m);
  }
  // techo de la arena: material propio con PBR de techo (62 × 74,5 m: un patrón cada 2 m)
  const ceilMatArena = new THREE.MeshStandardMaterial({ color: 0x80868c, roughness: 0.95 });
  tagPbr(ceilMatArena, "techo", [31, 37]);
  const roomCeil = new THREE.Mesh(new THREE.PlaneGeometry(RW + 2, R1 - R0 + 1), ceilMatArena); roomCeil.rotation.x = Math.PI / 2; roomCeil.position.set(0, RH, (R0 + R1) / 2); scene.add(roomCeil);
  for (let z = R0 + 4; z < R1; z += 8) for (const x of [-25, -15, -5, 5, 15, 25]) { // (de noche se atenúan: con la niebla y el resplandor quemaban la sala)
    const o = { tint: 0xf4f6ff, k: 0.9 }, { at, half } = waveLum.put("louver", { L: 3, low: true }, x, RH, z, 0, o); waveLum.pool(at, half, true, 0.03, [{ s0: -RW / 2, s1: RW / 2, t0: R0, t1: R1 }], 12, o);
  }
  // Franja roja a media altura: aquí se recibe daño
  const danger = new THREE.MeshStandardMaterial({ color: 0xc8402e, roughness: 0.7 });
  box(0.04, 0.25, R1 - R0, -RW / 2 + 0.03, 1.1, (R0 + R1) / 2, danger, false, false);
  box(0.04, 0.25, R1 - R0, RW / 2 - 0.03, 1.1, (R0 + R1) / 2, danger, false, false);
  box(RW, 0.25, 0.04, 0, 1.1, R1 - 0.03, danger, false, false);
  // (las coberturas de la arena se generan al azar: arena.ts / arenagen.ts)
  // Cartel del fondo: por ahí entran los enemigos
  { const m = sign(t("sign.spawn"), "#c8402e", 6, 1.2); m.position.set(0, 3.6, R1 - 0.02); m.rotation.y = Math.PI; scene.add(m); }
  // ---------- Luz: cálida de mantenimiento con parpadeo, ambiente oscuro y niebla ligera ----------
  scene.add(new THREE.HemisphereLight(0x8a9aa8, 0x2a241c, 1.1));
  const key = new THREE.DirectionalLight(0xd8e2ec, 1.5);
  key.position.set(-10, 20, 40); key.target.position.set(0, 0, 20);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  // (02/12: rendimiento) la caja de sombra ya no cubre ~200 × 240 m (todo el campo de tiro entraba en el mapa de sombra
  //  desde el hall): sigue al jugador con ±35 m, alineada a la rejilla de texels para que no tiemble, y su centro no sale
  //  de la zona que cubría antes (ningún sitio gana sombras nuevas)
  const SH = 35;
  Object.assign(key.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 260 });
  const keyOff = new THREE.Vector3(), keyAx = new THREE.Matrix4(), _kx = new THREE.Vector3(), _ky = new THREE.Vector3(), _kz = new THREE.Vector3(), _kp = new THREE.Vector3();
  const followShadow = (p: THREE.Vector3) => {
    _kp.set(THREE.MathUtils.clamp(p.x, -90 + SH, 110 - SH), 0, THREE.MathUtils.clamp(p.z, 20 - 120 + SH, 20 + 120 - SH));
    keyAx.lookAt(keyOff, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); keyAx.extractBasis(_kx, _ky, _kz);
    const texel = (2 * SH) / key.shadow.mapSize.x, a = _kp.dot(_kx), b = _kp.dot(_ky);
    _kp.addScaledVector(_kx, Math.round(a / texel) * texel - a).addScaledVector(_ky, Math.round(b / texel) * texel - b);
    key.target.position.copy(_kp); key.position.copy(_kp).add(keyOff); key.target.updateMatrixWorld();
  };
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; // (sin acné de sombra que parpadee al moverse)
  scene.add(key, key.target);
  const lamps: { light: THREE.PointLight; mesh: THREE.Mesh; base: number; phase: number }[] = [];
  const lampMat = () => new THREE.MeshStandardMaterial({ color: WARM, emissive: WARM, emissiveIntensity: 1.6 });
  // 8 luces en total (el número de luces no cambia nunca: cambiarlo recompila todos los shaders)
  for (const [x, z, y] of [[-14, 8, H], [14, 8, H], ...[-8, -30, -52, -72].map((rz) => [0, rangePt(0, rz).z, H]), [-10, -55, RH], [10, -22, RH]]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.3), lampMat()); mesh.position.set(x, y - 0.55, z); scene.add(mesh);
    // Lo que se ve es una lineal colgada con carcasa; la caja de antes se queda sin dibujar (la siguen usando la noche y el titileo)
    (mesh.material as THREE.Material).visible = false; { const day = y === H && x === 0, lb = day ? dayLum : hallLum, q = day ? rg.worldToLocal(new THREE.Vector3(x, y, z)) : mesh.position; lb.put("bar", { L: 2.4, drop: 0.42, low: lowQ }, q.x, y, q.z, 0, { tint: WARM, k: 0.9 }); }
    const light = new THREE.PointLight(WARM, 34, 24, 1.4); light.position.set(x, y - 0.8, z); scene.add(light);
    lamps.push({ light, mesh, base: 34, phase: Math.random() * 10 });
  }
  scene.background = new THREE.Color(0xb9c0c7);
  scene.fog = new THREE.Fog(0xb9c0c7, 90, 200);

  // ---------- Noche: callejón urbano (ver nightcity.ts) ----------
  const city = buildNightCity(rg as unknown as THREE.Scene, { W, FRONT, BACK: 4.5, H });
  const wallDay = wall.map, floorDay = floor.map;

  // ---------- Polvo en suspensión: motas claras y tenues que flotan despacio por las salas (antes, cuadraditos turquesa) ----------
  const N = 700, mp = new Float32Array(N * 3);
  const zones: [number, number, number, number][] = [[-W / 2, W / 2, 0, RF - FRONT], [-30, 30, R0, R1], [W / 2 + 1, W / 2 + 61, -12, 48]];
  for (let i = 0; i < N; i++) { const z = zones[i % 3]; mp[i * 3] = z[0] + Math.random() * (z[1] - z[0]); mp[i * 3 + 1] = Math.random() * 7; mp[i * 3 + 2] = z[2] + Math.random() * (z[3] - z[2]); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: 0xd9d2c4, map: motaTex(), size: 0.05, transparent: true, opacity: 0.5, depthWrite: false }));
  motes.frustumCulled = false; scene.add(motes);
  // ---------- Día y noche ----------
  const hemi = scene.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  const lampHome = lamps.map((l) => l.light.position.clone());
  let night = false, moodPuesto = false;
  // Gradación por zona del hub (17): solo niebla y hemisferio; nunca se crean ni cambian luces.
  let atmoZone: HubZone | null = null;
  const applyAtmo = (zone: HubZone | null) => {
    atmoZone = zone;
    const a = hubAtmosphere(zone, night);
    hemi.color.setHex(a.hemi.sky); hemi.groundColor.setHex(a.hemi.ground); hemi.intensity = a.hemi.intensity;
    if (!skyOwner.on && scene.fog instanceof THREE.Fog) { scene.fog.color.setHex(a.fog.color); scene.fog.near = a.fog.near; scene.fog.far = a.fog.far; }
    aplicaMood();
  };
  // Consola de ambiente: solo cambia intensidad y color de lo que ya alumbra (ni una luz más), y solo dentro del hall
  let mood: Mood = "normal", moodBpm: () => number = () => 0, claveMood: number | null = null, moodT = 0; const cMood = new THREE.Color(); let focoMat: THREE.MeshStandardMaterial | null = null, focoBase = 0, focoBusca = 0;
  const ponFocos = () => { if (focoMat) focoMat.emissiveIntensity = focoBase * (mood !== "normal" && enHall() ? MOOD_LUZ[mood].focos : 1); };
  const claveBase = () => (night ? 1.3 : 3.4), enHall = () => atmoZone === "hall";
  const aplicaMood = () => {
    const m = MOOD_LUZ[mood], on = mood !== "normal" && enHall();
    if (claveMood !== null && key.intensity === claveMood) key.intensity = claveBase(); // (si otro modo la ha cambiado entretanto, es suya)
    claveMood = null; ponFocos(); hallLum.uniforms.uGain.value = on ? m.tubos : 1;
    wall.emissiveIntensity = (night ? 0 : 0.28) * (on ? m.pared : 1); floor.emissiveIntensity = (night ? 0 : 0.32) * (on ? m.pared : 1);
    if (!on) return;
    key.intensity = claveMood = claveBase() * m.clave; hemi.intensity *= m.cielo; hemi.color.lerp(cMood.setHex(m.color), m.tinte);
    if (!skyOwner.on && scene.fog instanceof THREE.Fog) scene.fog.color.lerp(cMood.setHex(m.niebla), 0.75);
  };
  const setNight = (on: boolean) => {
    night = on;
    city.group.visible = on; for (const o of dayOnly) o.visible = !on;
    wall.map = on ? city.wallMap : wallDay; floor.map = on ? city.floorMap : floorDay;
    // Suelo mojado de noche: más liso (recoge los brillos del neón); de día, baldosa pulida
    floor.emissiveIntensity = on ? 0 : 0.32; wall.emissiveIntensity = on ? 0 : 0.28;
    motes.visible = !on;
    // Mojado de noche: muy pulido, pero no un espejo (0.32 quemaba el reflejo del neón con bloom)
    floor.roughness = on ? 0.45 : 0.55; floor.metalness = on ? 0.35 : 0.15; wall.needsUpdate = floor.needsUpdate = true;
    // Ambiente: luna fría y neblina violeta de noche; luz de día clara
    hemi.color.set(on ? 0x8a7ab8 : 0xe8eef4); hemi.groundColor.set(on ? 0x3a2a48 : 0x8a8478); hemi.intensity = on ? 0.85 : 0.95; // (13/12) menos luz plana: el volumen lo dan la clave y la oclusion
    // Noche legible: carteles atenuados (no deslumbran con el resplandor) y sala de oleadas con luz más suave
    for (const m of signMats) { m.emissiveIntensity = on ? 0.06 : 0.25; m.color.setScalar(on ? 0.75 : 1); }
    for (const m of boardMats) m.color.setScalar(on ? 0.55 : 1);
    waveLum.uniforms.uGain.value = on ? 0.75 : 1;
    key.color.set(on ? 0xa0a0e0 : 0xfff6ea); key.intensity = on ? 1.3 : 3.4;
    key.position.set(on ? 20 : -10, on ? 40 : 20, on ? -60 : 12); keyOff.copy(key.position).sub(key.target.position.set(0, 0, 20));
    // Las lámparas de la sala pasan a ser la luz de los rótulos y farolas (mismo número de luces: sin coste extra)
    // (de noche, las cuatro del campo de tiro pasan a ser las luces de la calle; las del hall y la arena siguen)
    lamps.forEach((l, i) => {
      const sp = i >= 2 && i < 6 ? city.keyLights[i - 2] : undefined;
      l.mesh.visible = !on || !sp;
      if (on && sp) { l.light.position.copy(rg.localToWorld(sp.pos.clone())); l.light.color.set(sp.color); l.base = sp.power; l.light.distance = 18; l.light.decay = 1.5; }
      else { l.light.position.copy(lampHome[i]); l.light.color.set(0xfff4e6); l.base = 22; l.light.distance = 24; l.light.decay = 1.4; }
    });
    // (en una partida con cielo y niebla propios no se tocan: antes, cambiar de arma o un ajuste devolvía los del vestíbulo)
    if (skyOwner.on) { applyAtmo(atmoZone); return; }
    const bg = on ? 0x1a1430 : 0xb9c0c7; (scene.background as THREE.Color).set(bg);
    scene.fog = new THREE.Fog(on ? 0x2a1f40 : 0x8b99a6, on ? 35 : 25, on ? 130 : 140); // bruma: separa planos y da profundidad
    applyAtmo(atmoZone); // la zona activa (hall, campo de tiro o sala de mando) ajusta niebla y hemisferio
  };
  rg.updateMatrixWorld(true); for (const m of rgMeshes) colliders.push(new THREE.Box3().setFromObject(m));
  // Rendimiento: lo estático se fusiona por material (cientos de mallas → unas decenas de llamadas de dibujo). Quedan
  // fuera lo que cambia de visibilidad (noche/día, lámparas) y lo animado (la bandeja del terminal); la ciudad se
  // fusiona dentro de su propio grupo, que se enciende y apaga entero
  // Las piezas solo-de-dia (luminarias, vigas, rotulos) se encienden y apagan juntas: se funden por material dentro de
  // su padre (11 filas x 5 paneles + viga: ~66 llamadas de dibujo -> 2) y setNight alterna las fusionadas
  for (const m of [...hallLum.finish(), ...waveLum.finish()]) scene.add(m);
  for (const m of dayLum.finish()) { rg.add(m); dayOnly.push(m); }
  dayOnly.splice(0, dayOnly.length, ...mergeList(dayOnly));
  const camObj = scene.children.find((o) => (o as THREE.Camera).isCamera);
  mergeStatic(scene, new Set<THREE.Object3D>([motes, city.group, lidPivot, mesaPrim, ...modeObjs.values(), ...dayOnly, ...rangeKit.live, ...lamps.map((l) => l.mesh), ...(camObj ? [camObj] : [])]));
  mergeStatic(city.group);
  setNight(true);

  let lastMsg = "";
  let lastSig = "";
  // En una misión el vestíbulo y el campo de tiro no se ven: se apagan enteros, con sus diez luces de punto (que se calculaban en
  // cada píxel del nivel aunque quedaran a cien metros) y sin recalcular sus matrices. El sol y el cielo siguen.
  const hall = new Map<THREE.Object3D, boolean>(); let dormido = false;
  const delHall = (...os: THREE.Object3D[]) => { for (const o of os) hall.set(o, true); };
  delHall(...scene.children.filter((o) => !(o as THREE.DirectionalLight).isDirectionalLight && !(o as THREE.HemisphereLight).isHemisphereLight && !(o as THREE.Camera).isCamera && o !== key.target));
  const duerme = (on: boolean) => {
    if (on === dormido) return; dormido = on;
    for (const [o, v] of hall) { if (on) { hall.set(o, o.visible); o.visible = false; } else o.visible = v; o.matrixWorldAutoUpdate = !on; }
  };
  // Oleadas: la sala está al fondo del complejo; lo que no la toca (vestíbulo, campo de tiro, mostradores) se apaga. Las luces se
  // quedan: quitar una obliga a rehacer los sombreadores.
  let fuera: { o: THREE.Object3D; v: boolean }[] | null = null;
  const soloSala = (on: boolean) => {
    if (on === !!fuera) return;
    if (!on) { for (const { o, v } of fuera!) o.visible = v; fuera = null; return; }
    const sala = new THREE.Box3(new THREE.Vector3(-RW / 2 - 3, -5, R0 - 4), new THREE.Vector3(RW / 2 + 3, 40, R1 + 4)), b = new THREE.Box3(); fuera = [];
    const mira = (o: THREE.Object3D, hondo: number) => {
      if (!o.visible || (o as THREE.Light).isLight || o === motes || o === city.group || o.name === "arena") return; let luz = false; o.traverse((x) => { if ((x as THREE.Light).isLight) luz = true; });
      b.setFromObject(o); if (b.isEmpty()) return; if (!luz && !b.intersectsBox(sala)) { fuera!.push({ o, v: o.visible }); o.visible = false; return; }
      if (hondo > 0) for (const c of [...o.children]) mira(c, hondo - 1);
    };
    for (const o of hall.keys()) mira(o, 3);
  };
  const ponNoche = (on: boolean) => { const d = dormido, f = !!fuera; soloSala(false); duerme(false); setNight(on); duerme(d); soloSala(f); };
  return {
    delHall, duerme, soloSala, get dormido() { return dormido; },
    setNight: ponNoche, get night() { return night; },
    setMood(m: Mood, bpm?: () => number) { if (bpm) moodBpm = bpm; if (m === mood) return; mood = m; applyAtmo(atmoZone); },
    colliders, shootables, lanes, rangeDoor: { half: DOOR, z: BACK }, chestLid: lidPivot, chestGlow, wavesRoom: { z0: R0 - 0.5, z1: R1, x0: -RW / 2, x1: RW / 2 }, rangePt, testZone,
    survivalAt: { pos: new THREE.Vector3(0, 0, R0 + 3), yaw: Math.PI },
    interactables: [
      { id: "chest", position: new THREE.Vector3(SPOT.chest[0] + 0.6, 0, SPOT.chest[1]), radius: 2.2, label: "Terminal", object: chest },
      { id: "workbench", position: new THREE.Vector3(SPOT.bench[0] + 0.6, 0, SPOT.bench[1]), radius: 2.4, label: "Banco", object: bench },
      { id: "storage", position: new THREE.Vector3(SPOT.storage[0], 0, SPOT.storage[1] + 0.6), radius: 2.0, label: "Almacén", object: storage },
      { id: "contracts", position: new THREE.Vector3(SPOT.contracts[0] - 0.6, 0, SPOT.contracts[1]), radius: 2.0, label: "Contratos", object: ctBoard },
      { id: "forge", position: new THREE.Vector3(SPOT.forge[0] + 1.0, 0, SPOT.forge[1]), radius: 2.0, label: "Forja", object: forge },
      ...slots.filter((s) => s.id).map((pc) => ({ id: pc.id!, position: new THREE.Vector3(pc.x, 0, pc.z), radius: 2.0, label: pc.label!, object: modeObjs.get(pc.id!)! })),
      { id: "hack", position: new THREE.Vector3(HX, 0, HZ), radius: 6.0, label: t("sign.hack"), object: modeObjs.get("hack")! }, // mesa holográfica central: se usa desde ~2,5 m de la pantalla, sin pegarse al cerco
    ],
    update(dt: number, data: RangeData) {
      const __g = (window as unknown as { __game?: { player?: { pos: THREE.Vector3 }; camp?: unknown; inv?: { progress?: { level?: number }; supersOwned?: string[]; records?: { survival?: number; defense?: number } } } }).__game;
      const __p = __g?.player?.pos;
      if (__p) followShadow(__p);
      const __zone = hubZone(__p);
      if (__zone !== atmoZone) applyAtmo(__zone);
      if (dormido) return;
      const __inRoom = !!(__p && __p.x > NX0 - 2 && __p.x < NX0 + NW + 2 && __p.z > NZ0 - 2 && __p.z < NZ1 + 2);
      // El panel solo se redibuja al cambiar la firma: nivel, súperes, campaña, récords, idioma o entrar/salir de la sala
      const __sig = JSON.stringify({ l: __g?.inv?.progress?.level, s: __g?.inv?.supersOwned?.length, c: __g?.camp, rec: __g?.inv?.records, lg: getLang(), r: __inRoom });
      if (__inRoom && __sig !== lastSig) { (scene as unknown as { __drawContent?: () => void }).__drawContent?.(); lastSig = __sig; }
      holo.forEach((o, i) => { o.rotation.y += dt * (i === 0 ? 0.25 : 0.12 * (i % 2 ? 1 : -1)); });
      for (const cm of cams) { cm.phase += dt * 0.35; cm.head.rotation.y = cm.base + Math.sin(cm.phase) * 0.6; cm.rec.visible = Math.sin(cm.phase * 6) > -0.2; }
      if (new Date().getMinutes() !== clockMin) drawClock();
      { const p = motes.geometry.attributes.position as THREE.BufferAttribute; const tp = performance.now() / 1000; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * (0.02 + (i % 7) * 0.008); if (y < 0) y = 7; p.setY(i, y); p.setX(i, p.getX(i) + dt * 0.05 * Math.sin(tp * 0.25 + i)); p.setZ(i, p.getZ(i) + dt * 0.05 * Math.cos(tp * 0.21 + i * 1.7)); } p.needsUpdate = true; } // (cae y se mece muy despacio)
      // Parpadeo: la mayoría estables; de vez en cuando una lámpara titila un instante (nunca por debajo de 0.6)
      for (const l of lamps) {
        l.phase += dt;
        const flick = !settings.reduceFlash && Math.sin(l.phase * 0.7) > 0.985 ? 0.6 : 1;
        l.light.intensity = l.base * flick; (l.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6 * flick;
      }
      if (mood !== "normal" && enHall()) { // (las dos lámparas del hall son las dos primeras)
        const m = MOOD_LUZ[mood], bpm = moodBpm() || 92; moodT += dt; const pulso = mood === "fiesta" && !settings.reduceFlash ? 0.8 + 0.2 * Math.pow(0.5 + 0.5 * Math.cos(moodT * (bpm / 60) * Math.PI), 2) : 1;
        for (let i = 0; i < 2; i++) { const l = lamps[i].light; l.intensity = lamps[i].base * m.lampara * pulso; if (mood === "fiesta") l.color.setHSL((moodT * 0.025 + i * 0.42) % 1, 0.62, 0.6); else l.color.setHex(m.color); }
        moodPuesto = true;
        if (!focoMat && (focoBusca -= dt) <= 0) { focoBusca = 1.5; scene.traverse((o) => { const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!focoMat && q?.name === "foco" && q.emissiveIntensity > 4) { focoMat = q; focoBase = q.emissiveIntensity; } }); ponFocos(); } // (la nave de Blender llega más tarde que la sala)
      } else if (moodPuesto) { moodPuesto = false; for (let i = 0; i < 2; i++) lamps[i].light.color.set(0xfff4e6); }
      hallLum.update(dt); waveLum.update(dt); if (night) city.update(dt); else dayLum.update(dt);
      if (__p && __p.z > BACK - 6) rangeKit.update(dt);
      dataT -= dt; blink += dt;
      if (dataT <= 0) { dataT = 0.25; drawData(data); }
      const on = Math.floor(blink * 2) % 2 === 0;
      if (data.message + on !== lastMsg) { lastMsg = data.message + on; drawMsg(data.message, on); }
    },
  };
}
