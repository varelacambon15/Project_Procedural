// Modelos 3D de las granadas (24/12: siete diseños de Tripo, uno por familia, pasados por `tools/importar-modelo.mjs`):
// el color del tipo va en su pintura o su núcleo y el de la rareza en el testigo. Dos versiones: 9.000 triángulos para la
// mano y la foto (una sola en pantalla) y `_suelo`, 3.000, para el vuelo y el botín. Sin GLB, una bola del color del tipo.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { GADGET_MODEL_SIZE, loadGadgetModel } from "./gadgetmodel";
import { hacha } from "./hacha";
import { GRENADE_KINDS, GRENADE_RARITY, isGadgetGrenade, type GadgetGrenadeKind, type GrenadeKind, type GrenadeRarity } from "./grenades";
import { isEnergy, type EnergyKind } from "./energiakinds";
import { share, shareGeometry } from "./dispose";
import { gadgetThumb } from "./gadgetthumb";
import { bolts, cone, cyl, cyl2, disc, extrude, hook, palette, put, rarityBase, rbox, sph, torus } from "./iconkit";
import { flatIcon } from "./iconstudio";

/** Marca geometrías y materiales de un GLB base como de caché: las copias comparten las geometrías (`pintar` clona los materiales, propios de cada copia). */
function shareBase(root: THREE.Object3D): void {
  shareGeometry(root);
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) share(x); });
}

/** Centrado en el origen y escalado a 1 de lado mayor (cada copia se escala luego a su tamaño). */
const cargar = (url: string) => new GLTFLoader().loadAsync(url).then((g) => {
  const s = g.scene; s.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(s), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = 1 / Math.max(size.x, size.y, size.z), inner = new THREE.Group(), wrap = new THREE.Group();
  s.position.sub(c); inner.add(s); inner.scale.setScalar(k); wrap.add(inner); shareBase(wrap); return wrap;
}).catch(() => null);

/** Diseño de cada tipo (los de una misma familia lo comparten y se distinguen por el color). */
const DISENO: Partial<Record<GrenadeKind, string>> = {
  frag: "frag", dirfrag: "frag", incendiary: "incendiaria", smoke: "incendiaria", cryo: "incendiaria", ink: "incendiaria", siren: "racimo",
  shock: "electrica", shockchain: "electrica", cluster: "racimo", singularity: "singularidad", sticky: "pegajosa", time: "tiempo",
};
type Uso = "mano" | "suelo";
const listos = new Map<string, THREE.Group>(), cargas = new Map<string, Promise<THREE.Group | null>>();
function disenoDe(kind: GrenadeKind, uso: Uso): Promise<THREE.Group | null> {
  const d = DISENO[kind]; if (!d) return Promise.resolve(null);
  const k = `${d}:${uso}`; let p = cargas.get(k);
  if (!p) cargas.set(k, p = cargar(`./grenade/${d}${uso === "suelo" ? "_suelo" : ""}.glb`).then((m) => { if (m) listos.set(k, m); return m; }));
  return p;
}

/** Modelo de un tipo, para la mano o para el suelo. Sin tipo: deja cargadas las versiones de vuelo de todos. */
export function loadGrenadeModel(kind?: GrenadeKind, uso: Uso = "suelo"): Promise<THREE.Group | null> {
  if (kind) return disenoDe(kind, uso);
  return Promise.all((Object.keys(DISENO) as GrenadeKind[]).map((k) => disenoDe(k, "suelo"))).then(() => null);
}

/** Pintura («tipo») y núcleo («luz») con el color del tipo; el testigo, encendido con el de la rareza. El resto conserva su material. */
function pintar(o: THREE.Object3D, col: THREE.Color, rar: THREE.Color, glow: number) {
  const hechos = new Map<THREE.Material, THREE.Material>();
  o.traverse((n) => {
    const m = n as THREE.Mesh; if (!m.isMesh) return; m.castShadow = true;
    const src = m.material as THREE.MeshStandardMaterial; let c = hechos.get(src) as THREE.MeshStandardMaterial | undefined;
    if (!c) {
      hechos.set(src, c = src.clone());
      if (src.name === "tipo") { c.color = col.clone().multiplyScalar(0.62).lerp(new THREE.Color(0x24272a), 0.22); c.emissive = rar.clone(); c.emissiveIntensity = glow * 0.12; }
      else if (src.name === "luz") { c.color = col.clone().multiplyScalar(0.35); c.emissive = col.clone(); c.emissiveIntensity = 0.85 + glow; }
      else if (src.name === "testigo") { c.color = rar.clone().multiplyScalar(0.3); c.emissive = rar.clone(); c.emissiveIntensity = 0.9; }
    }
    m.material = c;
  });
}

/** Copia del modelo con el color del tipo y el brillo de la rareza, de `height` metros de alto. */
export function grenadeObject(model: THREE.Group | null, kind: GrenadeKind, rarity: GrenadeRarity, height = 0.12): THREE.Object3D {
  // Las reclasificadas desde equipamiento vuelan con su propio GLB (el del equipamiento), no con la piña genérica.
  if (isGadgetGrenade(kind)) return gadgetGrenadeObject(kind, height);
  if (kind === "snare") return enVuelo(snareParts(), height);
  if (kind === "remote") return enVuelo(remoteParts(), height);
  if (isEnergy(kind)) return enVuelo(emisorParts(kind), height);
  model ??= listos.get(`${DISENO[kind]}:suelo`) ?? null;
  const col = new THREE.Color(GRENADE_KINDS[kind].color), rar = new THREE.Color(GRENADE_RARITY[rarity].color);
  const glow = { comun: 0, poco: 0.12, rara: 0.22, epica: 0.35, legendaria: 0.55 }[rarity];
  if (!model) { const m = new THREE.Mesh(new THREE.SphereGeometry(height / 2, 12, 8), new THREE.MeshStandardMaterial({ color: col, emissive: rar, emissiveIntensity: glow })); m.userData.owned = true; return m; } // (bola procedural: geo y material nuevos por llamada)
  const o = model.clone(true); pintar(o, col, rar, glow); o.scale.setScalar(height); o.userData.owned = true; return o; // (geometrías de la base compartida; materiales clonados por `pintar`: propios de la copia)
}

/** Proyectil de una granada reclasificada: su GLB de equipamiento, a `height` metros (se coloca al llegar). */
function gadgetGrenadeObject(kind: GadgetGrenadeKind | "axe", height: number): THREE.Object3D {
  // El orbe no puede volar como el GLB del equipamiento (un orbe desnudo): lleva carcasa de granada propia.
  if (kind === "orb") return orbGrenadeObject(height);
  const o = new THREE.Group(); o.userData.owned = true; // (se marca ya: el GLB llega en async y `setModel` solo lee la marca al montar; lo de dentro es clon de gadgetmodel o bola nueva)
  void loadGadgetModel(kind).then((model) => {
    if (model) { model.scale.multiplyScalar(height / GADGET_MODEL_SIZE[kind]); o.add(model); }
    else o.add(new THREE.Mesh(new THREE.SphereGeometry(height / 2, 12, 8), new THREE.MeshStandardMaterial({ color: GRENADE_KINDS[kind].color, emissive: GRENADE_KINDS[kind].color, emissiveIntensity: 0.4 })));
  });
  return o;
}

/** Aro con menos sección que el de iconkit: esta pieza se ve también en el juego, no solo en la foto. */
const ring = (r: number, tube: number, seg: number, radial = 6) => new THREE.TorusGeometry(r, tube, radial, seg);

/**
 * Orbe energético como granada (encargo 15-12): carcasa ovalada partida en dos casquetes con rendija ecuatorial por
 * la que se ve el núcleo de energía, anillos de acero en las junturas, cabeza de mecha con piloto y tapa de base.
 * Sin luces dinámicas ni destellos: solo el material emisivo del núcleo (intensidad contenida) y sin cel shading.
 * Piezas en unidades de ~1 m de alto, en el eje Y (la misma convención que los iconos del fichero).
 */
function orbGrenadeParts(g: THREE.Object3D = new THREE.Group()): THREE.Object3D {
  const col = new THREE.Color(GRENADE_KINDS.orb.color);
  // La carcasa, a doble cara: por la rendija tiene que verse el interior del casquete de enfrente, no el fondo.
  const shell = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.14).lerp(new THREE.Color(0x23272e), 0.62), metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide });
  const steel = new THREE.MeshStandardMaterial({ color: 0x5b6570, metalness: 0.9, roughness: 0.26 });
  const core = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.3), emissive: col, emissiveIntensity: 1.4, metalness: 0.2, roughness: 0.3 });
  // Carcasa: dos casquetes polares alargados (ovalados) y abiertos al ecuador, rendija de ±0,13 por donde asoma el núcleo
  for (const a of [0, Math.PI - 1.26]) put(g, new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 8, 0, Math.PI * 2, a, 1.26), shell), 0, 0, 0).scale.y = 1.06;
  // Núcleo de energía, hundido, y aro emisivo en la rendija: se ve desde cualquier giro del vuelo
  put(g, new THREE.Mesh(sph(0.255, 16, 10), core), 0, 0, 0);
  put(g, new THREE.Mesh(ring(0.4, 0.014, 24), core), 0, 0, 0, Math.PI / 2);
  // Anillo ecuatorial: dos bandas de acero sentadas sobre las junturas de la carcasa
  for (const y of [0.128, -0.128]) put(g, new THREE.Mesh(ring(0.384, 0.02, 24), steel), 0, y, 0, Math.PI / 2);
  // Cabeza de mecha (casquete, collar, piloto) y tapa de base: todas montadas dentro de la carcasa, nada flotando
  put(g, new THREE.Mesh(cyl2(0.1, 0.15, 0.13, 12), shell), 0, 0.44, 0);
  put(g, new THREE.Mesh(ring(0.106, 0.014, 14), steel), 0, 0.498, 0, Math.PI / 2);
  put(g, new THREE.Mesh(sph(0.034, 10, 8), core), 0, 0.512, 0);
  put(g, new THREE.Mesh(cyl2(0.15, 0.11, 0.09, 12), shell), 0, -0.4, 0);
  put(g, new THREE.Mesh(ring(0.118, 0.012, 14), steel), 0, -0.445, 0, Math.PI / 2);
  for (const [x, z] of [[0.121, 0], [-0.121, 0], [0, 0.121], [0, -0.121]] as const) put(g, new THREE.Mesh(sph(0.011, 6, 4), steel), x, 0.45, z);
  return g;
}

/** Granada de orbe a `height` metros: centrada y escalada como unidad (la convención de los GLB del fichero). */
const orbGrenadeObject = (height: number) => enVuelo(orbGrenadeParts(), height);
/**
 * Cepo láser: bola blindada de placas con doce troneras (una por haz, en los vértices de un icosaedro), aro central de
 * acero que se abre al subir, cabeza de mecha con palanca y cuatro toberas en la base. Proporciones de una de mano real.
 */
function snareParts(g: THREE.Object3D = new THREE.Group()): THREE.Object3D {
  const col = new THREE.Color(GRENADE_KINDS.snare.color);
  const shell = new THREE.MeshStandardMaterial({ color: 0x34383a, metalness: 0.55, roughness: 0.52 }), dark = new THREE.MeshStandardMaterial({ color: 0x17191b, metalness: 0.6, roughness: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x7d858a, metalness: 0.92, roughness: 0.3 }), paint = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.55), metalness: 0.3, roughness: 0.55 });
  const lens = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.4), emissive: col, emissiveIntensity: 1.3, metalness: 0.1, roughness: 0.25 });
  put(g, new THREE.Mesh(sph(0.37, 28, 20), dark), 0, 0, 0);
  for (const a of [0, Math.PI - 1.36]) put(g, new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 12, 0, Math.PI * 2, a, 1.36), shell), 0, 0, 0);
  put(g, new THREE.Mesh(ring(0.388, 0.03, 40, 8), steel), 0, 0, 0, Math.PI / 2); put(g, new THREE.Mesh(ring(0.405, 0.012, 40), paint), 0, 0.052, 0, Math.PI / 2);
  const ico = new THREE.IcosahedronGeometry(1, 0).getAttribute("position"), vistos: THREE.Vector3[] = [], inclina = new THREE.Euler(0.32, 0.2, 0.18);
  for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i).applyEuler(inclina); if (vistos.some((o) => o.distanceTo(v) < 0.1)) continue; vistos.push(v); }
  for (const v of vistos) {
    const t = new THREE.Group(); t.position.copy(v).multiplyScalar(0.385); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
    t.add(new THREE.Mesh(cyl2(0.062, 0.078, 0.05, 16), dark)); const a = new THREE.Mesh(ring(0.052, 0.012, 18), steel); a.rotation.x = Math.PI / 2; a.position.y = 0.026; t.add(a);
    const l = new THREE.Mesh(sph(0.036, 12, 8), lens); l.position.y = 0.016; t.add(l); g.add(t);
  }
  // Cabeza de mecha con palanca y base con toberas
  put(g, new THREE.Mesh(cyl2(0.12, 0.16, 0.14, 20), shell), 0, 0.44, 0); put(g, new THREE.Mesh(ring(0.125, 0.016, 24), steel), 0, 0.505, 0, Math.PI / 2); put(g, new THREE.Mesh(cyl2(0.07, 0.1, 0.08, 16), dark), 0, 0.545, 0);
  put(g, new THREE.Mesh(rbox(0.24, 0.028, 0.1, 0.012), steel), 0.1, 0.57, 0, 0, 0, -0.12); put(g, new THREE.Mesh(rbox(0.026, 0.42, 0.09, 0.012), steel), 0.31, 0.36, 0, 0, 0, 0.42);
  put(g, new THREE.Mesh(cyl2(0.17, 0.13, 0.08, 20), shell), 0, -0.4, 0);
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2; put(g, new THREE.Mesh(cyl2(0.03, 0.042, 0.06, 10), steel), Math.cos(a) * 0.1, -0.46, Math.sin(a) * 0.1); }
  return g;
}
/**
 * Emisor de palma (rayos de energía, 28/12): disco que se lleva sujeto a la palma del guante. Cuerpo mecanizado con bisel,
 * corona de bobinas, lente con el color del rayo y una boquilla distinta para cada uno, que es lo que lo identifica.
 */
function emisorParts(kind: EnergyKind, g: THREE.Object3D = new THREE.Group()): THREE.Object3D {
  const col = new THREE.Color(GRENADE_KINDS[kind].color), M = (color: THREE.ColorRepresentation, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const shell = M(0x33383d, 0.6, 0.45), dark = M(0x15181b, 0.55, 0.6), steel = M(0x838c93, 0.92, 0.28), cobre = M(0x9a6238, 0.9, 0.34), paint = M(col.clone().multiplyScalar(0.5), 0.35, 0.5);
  const luz = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.35), emissive: col, emissiveIntensity: 1.5, metalness: 0.1, roughness: 0.25 });
  const R = Math.PI / 2, tubo = (r0: number, r1: number, h: number, n = 40) => cyl2(r0, r1, h, n), en = (o: THREE.Mesh, z: number, x = 0, y = 0) => put(g, o, x, y, z, R);
  // Cuerpo: base, tambor biselado y aro de acero (el eje es Z: mira hacia fuera de la palma)
  en(new THREE.Mesh(tubo(0.40, 0.36, 0.07), dark), -0.15); en(new THREE.Mesh(tubo(0.43, 0.43, 0.10), shell), -0.07); en(new THREE.Mesh(tubo(0.36, 0.43, 0.06), shell), 0.01);
  put(g, new THREE.Mesh(ring(0.43, 0.016, 56, 8), steel), 0, 0, -0.03); put(g, new THREE.Mesh(ring(0.43, 0.012, 56, 8), paint), 0, 0, -0.09); put(g, new THREE.Mesh(ring(0.355, 0.012, 48, 8), steel), 0, 0, 0.042);
  // Bobinas, tornillos y las dos lengüetas de la correa
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(g, new THREE.Mesh(rbox(0.055, 0.075, 0.05, 0.012), i % 3 ? cobre : steel), Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0.045, 0, 0, a); }
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI * 2; en(new THREE.Mesh(tubo(0.02, 0.02, 0.03, 10), steel), 0.02, Math.cos(a) * 0.39, Math.sin(a) * 0.39); }
  for (const s of [-1, 1]) { put(g, new THREE.Mesh(rbox(0.16, 0.24, 0.045, 0.02), dark), s * 0.48, 0, -0.12, 0, s * 0.35, 0); put(g, new THREE.Mesh(rbox(0.03, 0.20, 0.06, 0.012), steel), s * 0.545, 0, -0.10, 0, s * 0.35, 0); }
  put(g, new THREE.Mesh(rbox(0.11, 0.045, 0.03, 0.01), dark), 0, -0.405, 0.02); for (let i = 0; i < 3; i++) put(g, new THREE.Mesh(sph(0.011, 8, 6), luz), -0.032 + i * 0.032, -0.405, 0.038);
  // Boquilla de cada rayo
  const lente = (r: number, z: number) => { en(new THREE.Mesh(tubo(r * 1.22, r * 1.3, 0.05), dark), z - 0.015); put(g, new THREE.Mesh(ring(r * 1.14, 0.014, 40, 8), steel), 0, 0, z + 0.012); const l = put(g, new THREE.Mesh(sph(r, 28, 18), luz), 0, 0, z); l.scale.z = 0.42; };
  if (kind === "ebeam") { lente(0.17, 0.11); for (const z of [0.16, 0.22]) put(g, new THREE.Mesh(ring(0.225 - (z - 0.16) * 0.5, 0.02, 44, 8), steel), 0, 0, z); for (let i = 0; i < 4; i++) { const a = (i + 0.5) * R; put(g, new THREE.Mesh(rbox(0.05, 0.035, 0.17, 0.01), shell), Math.cos(a) * 0.235, Math.sin(a) * 0.235, 0.14, 0, 0, a); } }
  else if (kind === "espread") { lente(0.075, 0.09); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, b = new THREE.Group(); b.position.set(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.08); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 1).normalize()); b.add(new THREE.Mesh(tubo(0.034, 0.045, 0.09, 16), steel)); const l = new THREE.Mesh(sph(0.026, 12, 8), luz); l.position.y = 0.045; b.add(l); g.add(b); } }
  else if (kind === "epulse") { for (const [r, z] of [[0.25, 0.07], [0.18, 0.10], [0.11, 0.13]]) { put(g, new THREE.Mesh(ring(r, 0.022, 48, 8), steel), 0, 0, z); put(g, new THREE.Mesh(ring(r - 0.032, 0.011, 48, 8), luz), 0, 0, z); } en(new THREE.Mesh(tubo(0.06, 0.08, 0.09), shell), 0.12); put(g, new THREE.Mesh(sph(0.04, 14, 10), luz), 0, 0, 0.17); }
  else if (kind === "estream") { en(new THREE.Mesh(tubo(0.09, 0.13, 0.22), shell), 0.13); for (const z of [0.09, 0.14, 0.19]) put(g, new THREE.Mesh(ring(0.118 - (z - 0.09) * 0.25, 0.015, 32, 8), cobre), 0, 0, z); put(g, new THREE.Mesh(ring(0.07, 0.018, 28, 8), steel), 0, 0, 0.245); put(g, new THREE.Mesh(sph(0.055, 16, 12), luz), 0, 0, 0.235); for (const s of [-1, 1]) { put(g, new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.17, 6, 14), luz), s * 0.2, 0, 0.09); for (const y of [-0.075, 0.075]) put(g, new THREE.Mesh(ring(0.04, 0.012, 18, 6), steel), s * 0.2, y, 0.09, R); } }
  else if (kind === "eblade") { put(g, new THREE.Mesh(rbox(0.52, 0.085, 0.09, 0.02), shell), 0, 0, 0.1, 0, 0, -0.32); put(g, new THREE.Mesh(rbox(0.47, 0.022, 0.03, 0.008), luz), 0, 0, 0.15, 0, 0, -0.32); for (const s of [-1, 1]) put(g, new THREE.Mesh(rbox(0.05, 0.12, 0.13, 0.014), steel), s * 0.247, -s * 0.082, 0.1, 0, 0, -0.32); }
  return g;
}
/** Explosivo remoto (28/12): bloque de carga con carcasa a medio cubrir, cinchas, receptor con antena y testigo, y garras para pegarse. */
function remoteParts(g: THREE.Object3D = new THREE.Group()): THREE.Object3D {
  const M = (color: THREE.ColorRepresentation, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const carga = M(0xa89a72, 0.02, 0.85), shell = M(0x2f3437, 0.5, 0.5), dark = M(0x131517, 0.5, 0.62), steel = M(0x868f95, 0.92, 0.3), cincha = M(0x3a3d34, 0.02, 0.9), cable = M(0x7c2018, 0.1, 0.55), cable2 = M(0x22262a, 0.1, 0.55);
  const luz = new THREE.MeshStandardMaterial({ color: 0x5a1408, emissive: GRENADE_KINDS.remote.color, emissiveIntensity: 1.8, roughness: 0.3 }), pant = new THREE.MeshStandardMaterial({ color: 0x0c1a12, emissive: 0x3aff8a, emissiveIntensity: 0.35, roughness: 0.25 });
  luz.name = "testigo_remoto";
  for (const x of [-0.25, 0, 0.25]) put(g, new THREE.Mesh(rbox(0.235, 0.14, 0.5, 0.03), carga), x, 0.02, 0); // (tres barras de explosivo)
  put(g, new THREE.Mesh(rbox(0.82, 0.05, 0.56, 0.02), shell), 0, -0.075, 0); for (const s of [-1, 1]) put(g, new THREE.Mesh(rbox(0.05, 0.15, 0.56, 0.018), shell), s * 0.4, -0.01, 0);
  for (const z of [-0.17, 0.17]) { put(g, new THREE.Mesh(rbox(0.86, 0.018, 0.075, 0.006), cincha), 0, 0.095, z); for (const s of [-1, 1]) put(g, new THREE.Mesh(rbox(0.016, 0.17, 0.075, 0.006), cincha), s * 0.428, 0.012, z); put(g, new THREE.Mesh(rbox(0.09, 0.024, 0.095, 0.008), steel), 0.3, 0.104, z); }
  // Receptor: caja con pantalla, testigo, dos botones y antena
  put(g, new THREE.Mesh(rbox(0.36, 0.09, 0.2, 0.022), dark), -0.06, 0.13, 0); put(g, new THREE.Mesh(rbox(0.17, 0.012, 0.1, 0.006), pant), -0.11, 0.177, -0.01); put(g, new THREE.Mesh(rbox(0.19, 0.008, 0.12, 0.006), steel), -0.11, 0.173, -0.01);
  put(g, new THREE.Mesh(cyl(0.03, 0.03, 18), steel), 0.06, 0.18, -0.04); put(g, new THREE.Mesh(sph(0.024, 14, 10), luz), 0.06, 0.2, -0.04); for (const z of [0.02, 0.06]) put(g, new THREE.Mesh(cyl(0.014, 0.02, 12), steel), 0.06, 0.18, z);
  put(g, new THREE.Mesh(cyl(0.016, 0.06, 12), steel), -0.2, 0.2, 0.06); put(g, new THREE.Mesh(cyl(0.007, 0.3, 8), dark), -0.2, 0.35, 0.06); put(g, new THREE.Mesh(sph(0.013, 8, 6), steel), -0.2, 0.505, 0.06);
  const hilo = (m: THREE.Material, p: [number, number, number][]) => put(g, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), 18, 0.009, 7), m), 0, 0, 0);
  hilo(cable, [[0.11, 0.13, 0.04], [0.19, 0.17, 0.07], [0.25, 0.14, 0.02], [0.25, 0.08, 0]]); hilo(cable2, [[0.11, 0.13, -0.05], [0.2, 0.19, -0.08], [0.31, 0.13, -0.05], [0.29, 0.08, -0.02]]); hilo(cable, [[-0.24, 0.12, -0.04], [-0.3, 0.15, -0.07], [-0.31, 0.12, -0.03], [-0.29, 0.08, -0.01]]);
  for (const [x, z] of [[0.36, 0.25], [-0.36, 0.25], [0.36, -0.25], [-0.36, -0.25]]) { put(g, new THREE.Mesh(cyl2(0.045, 0.06, 0.03, 16), dark), x, -0.11, z); put(g, new THREE.Mesh(rbox(0.05, 0.05, 0.08, 0.012), steel), x * 1.08, -0.085, z * 1.1); }
  return g;
}
/** Piezas a `height` metros: centradas y escaladas como unidad. */
function enVuelo(parts: THREE.Object3D, height: number): THREE.Object3D {
  parts.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(parts), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  parts.position.sub(c);
  const wrap = new THREE.Group(); wrap.add(parts);
  wrap.scale.setScalar(height / Math.max(size.x, size.y, size.z));
  parts.traverse((m) => { const mesh = m as THREE.Mesh; if (mesh.isMesh) mesh.castShadow = true; });
  wrap.userData.owned = true; // (carcasa procedural: geometrías y materiales nuevos por llamada)
  return wrap;
}

/**
 * Icono de cada granada: silueta reconocible a 64 px, con volumen (biseles, aros, tornillos) y un único acento emisivo.
 * Respaldo de las fotos: solo se usa si el GLB del tipo no carga (las fotos salen del modelo de la mano).
 */
export function grenadeIcon(kind: GrenadeKind, rarity: GrenadeRarity): THREE.Group {
  const p = palette(GRENADE_KINDS[kind].color);
  const rar = new THREE.Color(GRENADE_RARITY[rarity].color);
  const g = new THREE.Group();
  const copper = new THREE.MeshStandardMaterial({ color: 0x9a6238, metalness: 0.9, roughness: 0.32 });

  const addFuse = () => {
    put(g, new THREE.Mesh(cyl2(0.12, 0.16, 0.08, 20), p.dark), 0, 0.34, 0);
    put(g, new THREE.Mesh(cyl(0.045, 0.14, 16), p.light), 0, 0.44, 0);
    put(g, new THREE.Mesh(torus(0.05, 0.012, 24), p.light), 0, 0.51, 0, Math.PI / 2);
    // Cuchara: palanca lateral con remaches y anilla de seguridad.
    put(g, new THREE.Mesh(rbox(0.055, 0.5, 0.035, 0.012), p.light), 0.17, 0.17, 0.26, 0.1, 0, 0.02);
    put(g, new THREE.Mesh(torus(0.09, 0.02, 24, Math.PI), p.light), 0.08, 0.42, 0.26, 0, Math.PI / 2, 0);
    put(g, new THREE.Mesh(torus(0.07, 0.011, 32), p.light), 0.24, 0.4, 0.18, 0.5, 0.4, 0);
    put(g, new THREE.Mesh(cyl(0.008, 0.14, 8), p.light), 0.27, 0.36, 0.24, 0, 0, Math.PI / 2);
  };

  switch (kind) {
    case "frag": {
      // Cuerpo segmentado (piña facetada) con cuchara, anilla y mecha.
      const body = put(g, new THREE.Mesh(new THREE.IcosahedronGeometry(0.33, 1), p.mid), 0, -0.02, 0);
      body.scale.set(1, 0.98, 1);
      for (const y of [-0.2, 0, 0.2]) put(g, new THREE.Mesh(torus(Math.sqrt(Math.max(0.01, 0.33 ** 2 - y ** 2)) * 0.98, 0.013, 44), p.dark), 0, y, 0, Math.PI / 2);
      addFuse();
      put(g, new THREE.Mesh(torus(0.17, 0.014, 44), p.glow), 0, 0.31, 0, Math.PI / 2);
      bolts(g, [[0.23, 0.1, 0.22], [-0.23, 0.1, 0.22], [0.23, -0.14, 0.22], [-0.23, -0.14, 0.22]]);
      break;
    }
    case "incendiary": {
      // Bote con bandas, tapa roscada y una llama grabada en el frente.
      put(g, new THREE.Mesh(cyl2(0.24, 0.27, 0.62, 32), p.mid), 0, 0, 0);
      put(g, new THREE.Mesh(cyl2(0.27, 0.28, 0.07, 32), p.dark), 0, -0.33, 0);
      put(g, new THREE.Mesh(cyl2(0.19, 0.24, 0.1, 32), p.dark), 0, 0.35, 0);
      put(g, new THREE.Mesh(torus(0.155, 0.02, 36), p.light), 0, 0.4, 0, Math.PI / 2);
      for (const y of [-0.22, -0.02, 0.18]) put(g, new THREE.Mesh(torus(0.262, 0.015, 48), p.glow), 0, y, 0, Math.PI / 2);
      put(g, new THREE.Mesh(rbox(0.028, 0.56, 0.02, 0.006), p.dark), 0, 0, 0.255, 0, 0, 0.02);
      const flame = extrude([[0, 0], [0.035, 0.075], [0.018, 0.12], [0.065, 0.19], [0.02, 0.28], [-0.01, 0.2], [-0.05, 0.25], [-0.045, 0.13], [-0.025, 0.05]], 0.014, 0.005);
      put(g, new THREE.Mesh(flame, p.glow), 0.02, -0.12, 0.265, 0, 0, -0.1);
      bolts(g, [[0.18, 0.32, 0.14], [-0.18, 0.32, 0.14], [0.18, 0.32, -0.14], [-0.18, 0.32, -0.14]], 0.012);
      break;
    }
    case "shock": {
      // Bobinas de cobre alrededor del núcleo y dos electrodos con punta luminosa.
      put(g, new THREE.Mesh(cyl(0.15, 0.52, 24), p.dark), 0, 0, 0);
      put(g, new THREE.Mesh(cyl2(0.21, 0.23, 0.09, 28), p.mid), 0, -0.3, 0);
      put(g, new THREE.Mesh(cyl2(0.13, 0.18, 0.08, 24), p.mid), 0, 0.29, 0);
      for (const y of [-0.15, 0, 0.15]) put(g, new THREE.Mesh(torus(0.2, 0.032, 40), copper), 0, y, 0, Math.PI / 2);
      for (const x of [-0.11, 0.11]) {
        put(g, new THREE.Mesh(cyl(0.018, 0.34, 12), p.light), x, 0.48, 0);
        put(g, new THREE.Mesh(sph(0.045, 14, 10), p.glow), x, 0.67, 0);
        put(g, new THREE.Mesh(cyl(0.035, 0.05, 14), p.dark), x, 0.34, 0);
      }
      put(g, new THREE.Mesh(torus(0.16, 0.012, 36), p.glow), 0, 0.29, 0, Math.PI / 2);
      bolts(g, [[0.16, -0.3, 0.16], [-0.16, -0.3, 0.16], [0.16, -0.3, -0.16], [-0.16, -0.3, -0.16]], 0.012);
      break;
    }
    case "cluster": {
      // Cabeza con haz de submuniciones sujetas por dos correas.
      put(g, new THREE.Mesh(cyl2(0.12, 0.15, 0.46, 24), p.dark), 0, 0, 0);
      put(g, new THREE.Mesh(cone(0.14, 0.14, 20), p.mid), 0, 0.29, 0);
      put(g, new THREE.Mesh(cyl2(0.16, 0.12, 0.08, 24), p.mid), 0, -0.27, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, r = 0.2;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        put(g, new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 4, 12), p.mid), x, -0.02, z, 0, -a, 0);
        put(g, new THREE.Mesh(cone(0.045, 0.08, 12), p.glow), x * 1.08, 0.13, z * 1.08, 0, -a, 0);
      }
      for (const y of [-0.12, 0.12]) put(g, new THREE.Mesh(torus(0.235, 0.02, 40), p.dark), 0, y, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.235, 0.012, 40), p.glow), 0, 0, 0, Math.PI / 2);
      break;
    }
    case "singularity": {
      // Núcleo negro con disco de acreción inclinado y anillos de contención: nada de esfera luminosa.
      put(g, new THREE.Mesh(sph(0.21, 28, 20), new THREE.MeshStandardMaterial({ color: 0x07070d, metalness: 0.9, roughness: 0.14 })), 0, 0, 0);
      put(g, new THREE.Mesh(torus(0.215, 0.01, 56), p.glow), 0, 0, 0, 0.25, 0, 0);
      put(g, new THREE.Mesh(torus(0.33, 0.024, 56), p.glow), 0, 0, 0, 0.35, 0.1, 0.15);
      put(g, new THREE.Mesh(torus(0.4, 0.014, 64), p.light), 0, 0, 0, 1.25, 0.35, 0.5);
      put(g, new THREE.Mesh(torus(0.27, 0.011, 48), p.mid), 0, 0, 0, -0.55, 1.15, 0.2);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        put(g, new THREE.Mesh(sph(0.016, 8, 6), p.glow), Math.cos(a) * 0.36, Math.sin(a) * 0.18, Math.sin(a) * 0.32);
      }
      break;
    }
    case "sticky": {
      // Disco con tres ganchos, correa y piloto encendido.
      put(g, new THREE.Mesh(disc(0.3, 0.1, 36), p.dark), 0, 0, 0);
      put(g, new THREE.Mesh(cyl2(0.22, 0.3, 0.14, 32), p.mid), 0, 0.1, 0);
      put(g, new THREE.Mesh(disc(0.27, 0.03, 36), p.glow), 0, -0.065, 0);
      put(g, new THREE.Mesh(sph(0.04, 12, 8), p.glow), 0, 0.2, 0.08);
      put(g, new THREE.Mesh(torus(0.2, 0.016, 40), p.light), 0, 0.12, 0, Math.PI / 2);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        hook(g, p.light, Math.cos(a) * 0.29, -0.03, Math.sin(a) * 0.29, 0.15, -a, 0, 0.16);
      }
      bolts(g, [[0.15, 0.14, 0.12], [-0.15, 0.14, 0.12], [0.15, 0.14, -0.12], [-0.15, 0.14, -0.12]], 0.011);
      break;
    }
    case "time": {
      // Reloj de arena con aro de cronómetro y esfera de arena luminosa.
      put(g, new THREE.Mesh(disc(0.2, 0.06, 32), p.dark), 0, 0.34, 0);
      put(g, new THREE.Mesh(disc(0.2, 0.06, 32), p.dark), 0, -0.34, 0);
      put(g, new THREE.Mesh(cyl2(0.035, 0.17, 0.3, 24), p.glass), 0, 0.16, 0);
      put(g, new THREE.Mesh(cyl2(0.17, 0.035, 0.3, 24), p.glass), 0, -0.16, 0);
      put(g, new THREE.Mesh(cone(0.12, 0.16, 24), p.glow), 0, -0.05, 0);
      put(g, new THREE.Mesh(cone(0.09, 0.12, 24), p.glow), 0, 0.2, 0, Math.PI, 0, 0);
      for (const y of [0.28, -0.28]) put(g, new THREE.Mesh(torus(0.19, 0.012, 40), p.light), 0, y, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.3, 0.024, 56), p.light), 0, 0, 0);
      for (const a of [0, Math.PI]) put(g, new THREE.Mesh(rbox(0.02, 0.56, 0.02, 0.006), p.mid), Math.cos(a) * 0.3, 0, 0);
      // Esfera del cronómetro, delante del aro, con agujas.
      put(g, new THREE.Mesh(disc(0.105, 0.02, 32), p.dark), 0, 0, 0.03, Math.PI / 2, 0, 0);
      put(g, new THREE.Mesh(rbox(0.012, 0.075, 0.008, 0.003), p.glow), 0, 0.03, 0.045, 0, 0, 0.3);
      put(g, new THREE.Mesh(rbox(0.012, 0.055, 0.008, 0.003), p.light), 0.02, -0.02, 0.045, 0, 0, -1.4);
      break;
    }
    case "orb": {
      // La misma granada que vuela: carcasa partida, anillos y núcleo emisivo (encargo 15-12).
      const o = orbGrenadeParts(); o.scale.setScalar(0.62); g.add(o);
      break;
    }
    case "axe": { const h = hacha(); h.scale.setScalar(2.2); h.rotation.z = -0.5; g.add(h); break; }
    case "knife": {
      // Hoja biselada, guarda, mango con acanaladuras y filo luminoso.
      const blade = extrude([[0, 0.055], [0.36, 0.05], [0.52, 0.015], [0.45, -0.045], [0, -0.05]], 0.028, 0.007);
      put(g, new THREE.Mesh(blade, p.light), 0.04, 0.02, -0.014);
      put(g, new THREE.Mesh(rbox(0.44, 0.016, 0.012, 0.005), p.glow), 0.27, -0.045, 0);
      put(g, new THREE.Mesh(rbox(0.03, 0.15, 0.075, 0.012), p.dark), 0.02, 0.02, 0);
      put(g, new THREE.Mesh(rbox(0.22, 0.1, 0.06, 0.02), p.dark), -0.12, 0.02, 0);
      for (const x of [-0.06, -0.12, -0.18]) put(g, new THREE.Mesh(rbox(0.012, 0.09, 0.065, 0.004), p.mid), x, 0.02, 0);
      put(g, new THREE.Mesh(sph(0.045, 14, 10), p.light), -0.25, 0.02, 0);
      g.rotation.z = 0.42;
      break;
    }
    case "mine": {
      // Disco con patas, sensor central y luz roja de armado.
      put(g, new THREE.Mesh(disc(0.3, 0.09, 36), p.dark), 0, 0, 0);
      put(g, new THREE.Mesh(torus(0.28, 0.022, 48), p.mid), 0, 0.02, 0, Math.PI / 2);
      put(g, new THREE.Mesh(disc(0.2, 0.1, 28), p.mid), 0, 0.08, 0);
      put(g, new THREE.Mesh(sph(0.1, 16, 12), p.glass), 0, 0.16, 0);
      put(g, new THREE.Mesh(sph(0.045, 12, 8), p.glow), 0, 0.2, 0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        put(g, new THREE.Mesh(cyl(0.018, 0.2, 10), p.light), Math.cos(a) * 0.28, -0.08, Math.sin(a) * 0.28, Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
        put(g, new THREE.Mesh(sph(0.03, 10, 8), p.dark), Math.cos(a) * 0.33, -0.18, Math.sin(a) * 0.33);
      }
      bolts(g, [[0.18, 0.05, 0.18], [-0.18, 0.05, 0.18], [0.18, 0.05, -0.18], [-0.18, 0.05, -0.18]], 0.012);
      break;
    }
    case "chain": {
      // Dos masas unidas por eslabones alternos.
      for (const x of [-0.31, 0.31]) {
        put(g, new THREE.Mesh(sph(0.16, 22, 16), p.dark), x, 0, 0);
        put(g, new THREE.Mesh(torus(0.155, 0.016, 36), p.glow), x, 0, 0, Math.PI / 2);
        put(g, new THREE.Mesh(cyl(0.05, 0.1, 14), p.light), x, 0.16, 0);
      }
      for (let i = 0; i < 5; i++) {
        const x = -0.2 + i * 0.1;
        put(g, new THREE.Mesh(torus(0.05, 0.016, 24), i % 2 ? p.mid : p.light), x, 0, 0, i % 2 ? Math.PI / 2 : 0, 0, 0);
      }
      break;
    }
    case "harpoon": {
      // Arpón con lengüetas de retención, cable enrollado y punta luminosa.
      put(g, new THREE.Mesh(cyl(0.018, 0.86, 12), p.light), 0, 0, 0, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(cone(0.065, 0.2, 16), p.light), 0.5, 0, 0, 0, 0, -Math.PI / 2);
      put(g, new THREE.Mesh(sph(0.03, 10, 8), p.glow), 0.62, 0, 0);
      for (const s of [-1, 1]) put(g, new THREE.Mesh(cone(0.045, 0.2, 12), p.glow), 0.32, s * 0.1, 0, 0, 0, s * 1.1);
      put(g, new THREE.Mesh(rbox(0.2, 0.06, 0.06, 0.02), p.dark), -0.2, 0, 0);
      put(g, new THREE.Mesh(torus(0.09, 0.018, 32), p.mid), -0.36, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.07, 0.015, 28), p.mid), -0.42, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.05, 0.012, 24), p.mid), -0.48, 0, 0, Math.PI / 2);
      g.rotation.z = 0.38;
      break;
    }
    case "dirfrag": {
      // Fragmentación dirigida: disco con tres patas y sensor de movimiento (ojo emisivo) al frente.
      put(g, new THREE.Mesh(disc(0.3, 0.1, 36), p.dark), 0, 0, 0);
      put(g, new THREE.Mesh(torus(0.27, 0.022, 48), p.mid), 0, 0.03, 0, Math.PI / 2);
      put(g, new THREE.Mesh(disc(0.16, 0.14, 24), p.mid), 0, 0.11, 0);
      put(g, new THREE.Mesh(sph(0.075, 14, 10), p.glass), 0, 0.14, 0.12);
      put(g, new THREE.Mesh(sph(0.03, 10, 8), p.glow), 0, 0.14, 0.18);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
        put(g, new THREE.Mesh(cyl(0.02, 0.22, 10), p.light), Math.cos(a) * 0.26, -0.1, Math.sin(a) * 0.26, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
        put(g, new THREE.Mesh(sph(0.032, 10, 8), p.dark), Math.cos(a) * 0.32, -0.2, Math.sin(a) * 0.32);
      }
      bolts(g, [[0.16, 0.04, 0.16], [-0.16, 0.04, 0.16], [0.16, 0.04, -0.16], [-0.16, 0.04, -0.16]], 0.011);
      break;
    }
    case "smoke": {
      // Humera: lata con rejillas de ventilación y boquilla, más una nube baja grabada.
      put(g, new THREE.Mesh(cyl2(0.24, 0.26, 0.62, 30), p.mid), 0, 0, 0);
      put(g, new THREE.Mesh(cyl2(0.26, 0.27, 0.08, 30), p.dark), 0, -0.33, 0);
      put(g, new THREE.Mesh(cyl2(0.12, 0.2, 0.12, 24), p.dark), 0, 0.36, 0);
      put(g, new THREE.Mesh(torus(0.1, 0.016, 28), p.glow), 0, 0.42, 0, Math.PI / 2);
      for (const y of [-0.18, 0, 0.18]) for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        put(g, new THREE.Mesh(rbox(0.045, 0.03, 0.02, 0.006), p.dark), Math.cos(a) * 0.245, y, Math.sin(a) * 0.245, 0, -a, 0);
      }
      for (let i = 0; i < 3; i++) put(g, new THREE.Mesh(sph(0.04 + i * 0.012, 12, 8), p.glow), 0.02 + i * 0.05, 0.5 + i * 0.06, 0.02);
      break;
    }
    case "shockchain": {
      // Choque en cadena: tres esferas unidas por arcos eléctricos.
      for (const [x, y] of [[-0.3, -0.1], [0, 0.22], [0.3, -0.1]] as const) {
        put(g, new THREE.Mesh(sph(0.15, 22, 16), p.dark), x, y, 0);
        put(g, new THREE.Mesh(torus(0.145, 0.014, 32), p.glow), x, y, 0, Math.PI / 2);
        put(g, new THREE.Mesh(cyl(0.04, 0.08, 12), p.light), x, y + 0.15, 0);
      }
      put(g, new THREE.Mesh(rbox(0.34, 0.02, 0.02, 0.006), p.glow), -0.15, 0.06, 0, 0, 0, 0.5);
      put(g, new THREE.Mesh(rbox(0.34, 0.02, 0.02, 0.006), p.glow), 0.15, 0.06, 0, 0, 0, -0.5);
      break;
    }
    case "siren": {
      // Señuelo sonoro: bocina con cono, rejilla y ondas de sonido.
      put(g, new THREE.Mesh(cone(0.22, 0.36, 24), p.mid), 0, 0, 0, 0, 0, -Math.PI / 2);
      put(g, new THREE.Mesh(cyl(0.06, 0.22, 16), p.dark), -0.26, 0, 0, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(torus(0.2, 0.018, 32), p.light), 0.18, 0, 0);
      put(g, new THREE.Mesh(sph(0.05, 12, 8), p.glow), -0.38, 0, 0);
      for (let i = 0; i < 2; i++) put(g, new THREE.Mesh(torus(0.14 + i * 0.14, 0.012, 40, Math.PI), p.glow), 0.2, 0, 0, 0, Math.PI / 2, -Math.PI / 2);
      bolts(g, [[0.02, 0.16, 0.16], [0.02, 0.16, -0.16], [0.02, -0.16, 0.16], [0.02, -0.16, -0.16]], 0.011);
      break;
    }
    case "cryo": {
      // Congelación: bomba de gas frío con válvula y cristales de hielo.
      put(g, new THREE.Mesh(cyl2(0.2, 0.22, 0.5, 28), p.mid), 0, -0.02, 0);
      put(g, new THREE.Mesh(sph(0.2, 24, 16), p.mid), 0, 0.22, 0);
      put(g, new THREE.Mesh(cyl2(0.22, 0.24, 0.08, 28), p.dark), 0, -0.3, 0);
      put(g, new THREE.Mesh(cyl(0.05, 0.16, 14), p.light), 0, 0.42, 0);
      put(g, new THREE.Mesh(torus(0.08, 0.014, 28), p.light), 0, 0.5, 0, Math.PI / 2);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        put(g, new THREE.Mesh(rbox(0.02, 0.16, 0.02, 0.006), p.glow), Math.cos(a) * 0.16, -0.05, Math.sin(a) * 0.16, Math.cos(a) * 0.9, -a, Math.sin(a) * 0.9);
      }
      break;
    }
    case "snare": snareParts(g); break;
    case "remote": remoteParts(g); break;
    case "ebeam": case "espread": case "epulse": case "estream": case "eblade": emisorParts(kind, g); break;
    case "ink": {
      // Tinta: frasco redondo con boquilla, goterón y gotitas.
      put(g, new THREE.Mesh(sph(0.27, 26, 18), p.mid), 0, -0.02, 0);
      put(g, new THREE.Mesh(cyl2(0.1, 0.16, 0.16, 22), p.dark), 0, 0.28, 0);
      put(g, new THREE.Mesh(cyl(0.045, 0.12, 14), p.light), 0, 0.4, 0);
      put(g, new THREE.Mesh(torus(0.26, 0.016, 44), p.glow), 0, 0.02, 0, Math.PI / 2);
      put(g, new THREE.Mesh(sph(0.08, 14, 10), p.glass), 0.16, -0.12, 0.18);
      for (let i = 0; i < 3; i++) put(g, new THREE.Mesh(sph(0.025 + i * 0.006, 10, 8), p.glow), 0.34 + i * 0.04, 0.22 - i * 0.08, 0.16);
      break;
    }
  }
  rarityBase(g, rar);
  return g;
}

/** Foto de la granada (tienda, inventario): se dibuja una vez por tipo y rareza y se guarda. */
const thumbs = new Map<string, Promise<string>>();
export function grenadeThumb(kind: GrenadeKind, rarity: GrenadeRarity, flat = false): Promise<string> {
  // Los reclasificados no son piñas: reutilizan la figura 2D que ya tenían como equipamiento. El orbe no: su foto
  // es la granada nueva (encargo 15-12), coherente con el modelo que vuela.
  if (isGadgetGrenade(kind) && kind !== "orb") return gadgetThumb(kind, "rara", flat);
  const key = `${kind}:${rarity}:${flat}`;
  if (!thumbs.has(key)) thumbs.set(key, disenoDe(kind, "mano").then((m) => {
    const g = m ? new THREE.Group() : grenadeIcon(kind, rarity);
    if (m) { const o = grenadeObject(m, kind, rarity, 1); o.rotation.y = -0.5; g.add(o); }
    return flatIcon(g, GRENADE_RARITY[rarity].color, { grande: !flat });
  }).catch(() => ""));
  return thumbs.get(key)!;
}
