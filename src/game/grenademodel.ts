// Modelo 3D de las granadas (assets/grenade/grenade.glb, aportado por el usuario): se carga una vez y se clona para
// el lanzamiento, el suelo y las fotos de la tienda y el inventario. Cada tipo tiene su color y proporciones; la
// rareza añade brillo (de nada en común a un resplandor claro en legendaria).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { GADGET_MODEL_SIZE, loadGadgetModel } from "./gadgetmodel";
import { GRENADE_KINDS, GRENADE_RARITY, isGadgetGrenade, type GadgetGrenadeKind, type GrenadeKind, type GrenadeRarity } from "./grenades";
import { gadgetThumb } from "./gadgetthumb";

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
const SHAPE: Record<GrenadeKind, [number, number]> = { frag: [1, 1], incendiary: [0.82, 1.3], shock: [0.95, 1.05], cluster: [1.25, 0.85], singularity: [1.1, 1.1], sticky: [1.05, 0.92], time: [0.98, 0.98], orb: [1, 1], knife: [1, 1], mine: [1, 1], chain: [1, 1], harpoon: [1, 1] };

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
  const o = new THREE.Group();
  void loadGadgetModel(kind).then((model) => {
    if (model) { model.scale.multiplyScalar(height / GADGET_MODEL_SIZE[kind]); o.add(model); }
    else o.add(new THREE.Mesh(new THREE.SphereGeometry(height / 2, 12, 8), new THREE.MeshStandardMaterial({ color: GRENADE_KINDS[kind].color, emissive: GRENADE_KINDS[kind].color, emissiveIntensity: 0.4 })));
  });
  return o;
}

/** Foto de la granada (tienda, inventario): se dibuja una vez por tipo y rareza y se guarda. */
const thumbs = new Map<string, Promise<string>>();
let rr: THREE.WebGLRenderer | null = null;
export function grenadeThumb(kind: GrenadeKind, rarity: GrenadeRarity): Promise<string> {
  // Los 5 reclasificados no son piñas: reutilizan la figura 2D que ya tenían como equipamiento.
  if (isGadgetGrenade(kind)) return gadgetThumb(kind);
  const key = `${kind}:${rarity}`;
  if (!thumbs.has(key)) thumbs.set(key, (kind === "time" ? loadTimeGrenadeModel() : loadGrenadeModel()).then((model) => {
    rr ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    rr.setSize(320, 140); rr.setClearColor(0x000000, 0);
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x404040, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(2, 3, 4); sc.add(d);
    const o = grenadeObject(model, kind, rarity, 1); o.rotation.set(0.15, -0.7, -1.2); sc.add(o); // (de lado, como las fotos de las armas)
    const cam = new THREE.PerspectiveCamera(24, 320 / 140, 0.1, 10); cam.position.set(0, 0.05, 2.9); cam.lookAt(0, 0, 0);
    rr.render(sc, cam); return rr.domElement.toDataURL("image/png");
  }));
  return thumbs.get(key)!;
}
