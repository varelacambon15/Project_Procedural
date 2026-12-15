// Modelo 3D de las granadas (assets/grenade/grenade.glb, aportado por el usuario): se carga una vez y se clona para
// el lanzamiento, el suelo y las fotos de la tienda y el inventario. Cada tipo tiene su color y proporciones; la
// rareza añade brillo (de nada en común a un resplandor claro en legendaria).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { GADGET_MODEL_SIZE, loadGadgetModel } from "./gadgetmodel";
import { GRENADE_KINDS, GRENADE_RARITY, isGadgetGrenade, type GadgetGrenadeKind, type GrenadeKind, type GrenadeRarity } from "./grenades";
import { gadgetThumb } from "./gadgetthumb";
import { bolts, cone, cyl, cyl2, disc, extrude, hook, palette, put, rarityBase, rbox, sph, torus } from "./iconkit";
import { renderIcon, flatIcon } from "./iconstudio";

let base: Promise<THREE.Group | null> | null = null;
/** Carga el modelo (centrado, con 1 de alto y el eje hacia arriba). null si falla: se usa una esfera. */
export function loadGrenadeModel(url = "./grenade/grenade.glb"): Promise<THREE.Group | null> {
  base ??= new GLTFLoader().loadAsync(url).then((g) => {
    const s = g.scene; s.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(s), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    // Centrado en el origen y escalado a 1 de lado mayor (cada copia se escala luego a su tamaño)
    const k = 1 / Math.max(size.x, size.y, size.z), inner = new THREE.Group(), wrap = new THREE.Group();
    s.position.sub(c); inner.add(s); inner.scale.setScalar(k); wrap.add(inner); return wrap;
  }).catch(() => null);
  return base;
}

/** La de tiempo lleva GLB propio (esfera facetada con anillo y lente, hecho a medida: ≤ 600 tri). */
let timeReady: THREE.Group | null = null, timeBase: Promise<THREE.Group | null> | null = null;
export function loadTimeGrenadeModel(url = "./grenade/timegrenade.glb"): Promise<THREE.Group | null> {
  timeBase ??= new GLTFLoader().loadAsync(url).then((g) => {
    const s = g.scene; s.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(s), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = 1 / Math.max(size.x, size.y, size.z), inner = new THREE.Group(), wrap = new THREE.Group();
    s.position.sub(c); inner.add(s); inner.scale.setScalar(k); wrap.add(inner); timeReady = wrap; return wrap;
  }).catch(() => null);
  return timeBase;
}

/** Proporciones por tipo (ancho, alto): piña clásica, incendiaria alargada, racimo achatada… */
const SHAPE: Record<GrenadeKind, [number, number]> = { frag: [1, 1], incendiary: [0.82, 1.3], shock: [0.95, 1.05], cluster: [1.25, 0.85], singularity: [1.1, 1.1], sticky: [1.05, 0.92], time: [0.98, 0.98], orb: [1, 1], knife: [1, 1], mine: [1, 1], chain: [1, 1], harpoon: [1, 1], dirfrag: [1.05, 0.95], smoke: [1.15, 0.9], shockchain: [0.95, 1.1], siren: [0.9, 1.15], cryo: [1, 1.05], ink: [1.1, 0.95] };

/** Copia del modelo con el color del tipo y el brillo de la rareza, de `height` metros de alto. */
export function grenadeObject(model: THREE.Group | null, kind: GrenadeKind, rarity: GrenadeRarity, height = 0.12): THREE.Object3D {
  // Las reclasificadas desde equipamiento vuelan con su propio GLB (el del equipamiento), no con la piña genérica.
  if (isGadgetGrenade(kind)) return gadgetGrenadeObject(kind, height);
  // La de tiempo también tiene GLB propio; si aún no llegó, la esfera de respaldo
  if (kind === "time") model = timeReady;
  const col = new THREE.Color(GRENADE_KINDS[kind].color), rar = new THREE.Color(GRENADE_RARITY[rarity].color);
  const glow = { comun: 0, poco: 0.12, rara: 0.22, epica: 0.35, legendaria: 0.55 }[rarity];
  if (!model) return new THREE.Mesh(new THREE.SphereGeometry(height / 2, 12, 8), new THREE.MeshStandardMaterial({ color: col, emissive: rar, emissiveIntensity: glow }));
  const o = model.clone(true);
  o.traverse((m) => {
    const mesh = m as THREE.Mesh; if (!mesh.isMesh) return;
    const src = mesh.material as THREE.MeshStandardMaterial, mat = src.clone();
    // El cuerpo toma el color del tipo (sobre su textura); el anillo, el de la rareza
    const ring = /ring/i.test(mesh.name) || /ring/i.test(mesh.parent?.name ?? "");
    if (kind === "time") {
      // Granada de tiempo: metal oscuro para cuerpo/tapa/anilla/palanca, lente cian pequeño
      const name = mesh.name.toLowerCase();
      if (name === "lente") {
        mat.color = new THREE.Color(0x001820); mat.metalness = 0.1; mat.roughness = 0.1;
        mat.emissive = new THREE.Color(0x9ff2ff); mat.emissiveIntensity = 2.0;
      } else if (name === "ring") {
        // Anilla metálica (acero), no color de rareza
        mat.color = new THREE.Color(0x7a8a9a); mat.metalness = 0.95; mat.roughness = 0.15;
        mat.emissive = new THREE.Color(0x000000); mat.emissiveIntensity = 0;
      } else {
        // Cuerpo, botón, palanca: metal oscuro pizarra
        mat.color = new THREE.Color(0x2a323c); mat.metalness = 0.85; mat.roughness = 0.25;
        // Rareza: brillo sutil en el cuerpo (emissive) y anilla más clara en rarezas altas
        const r = glow * 0.4;
        mat.emissive = new THREE.Color(0x3a4a5a); mat.emissiveIntensity = r;
        if (name === "ring" && rarity !== "comun") {
          mat.color = new THREE.Color(0x8a9ab0).lerp(rar, 0.3);
          mat.emissive = rar.clone(); mat.emissiveIntensity = 0.15 + r;
        }
      }
    } else {
      mat.color = ring ? rar.clone() : col.clone().lerp(new THREE.Color(0xffffff), 0.25);
      mat.emissive = ring ? rar.clone() : col.clone(); mat.emissiveIntensity = ring ? 0.25 + glow : glow * 0.6;
    }
    mesh.material = mat; mesh.castShadow = true;
  });
  const [w, h] = SHAPE[kind]; o.scale.set(height * w, height * h, height * w);
  return o;
}

/** Proyectil de una granada reclasificada: su GLB de equipamiento, a `height` metros (se coloca al llegar). */
function gadgetGrenadeObject(kind: GadgetGrenadeKind, height: number): THREE.Object3D {
  // El orbe no puede volar como el GLB del equipamiento (un orbe desnudo): lleva carcasa de granada propia.
  if (kind === "orb") return orbGrenadeObject(height);
  const o = new THREE.Group();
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
function orbGrenadeObject(height: number): THREE.Object3D {
  const parts = orbGrenadeParts();
  parts.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(parts), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  parts.position.sub(c);
  const wrap = new THREE.Group(); wrap.add(parts);
  wrap.scale.setScalar(height / Math.max(size.x, size.y, size.z));
  parts.traverse((m) => { const mesh = m as THREE.Mesh; if (mesh.isMesh) mesh.castShadow = true; });
  return wrap;
}

/**
 * Icono de cada granada: silueta reconocible a 64 px, con volumen (biseles, aros, tornillos) y un único acento emisivo.
 * Solo se usa en las fotos de la interfaz; el modelo del juego sigue siendo `grenadeObject`.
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
  if (!thumbs.has(key)) thumbs.set(key, Promise.resolve().then(() => (flat ? flatIcon(grenadeIcon(kind, rarity), GRENADE_RARITY[rarity].color) : renderIcon(grenadeIcon(kind, rarity)))).catch(() => ""));
  return thumbs.get(key)!;
}
