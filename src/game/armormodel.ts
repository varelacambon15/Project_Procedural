// Modelos de las armaduras: la variante estándar sale de Blender (abajo) y la ligera y la pesada siguen, provisionales,
// por código al estilo de los soldados de la simulación: casco con visor, peto con hombreras y grebas con rodilleras; la
// variante cambia el volumen y la rareza el color del visor y las franjas. También las fotos para tienda e inventario.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ARMOR_RARITY, type ArmorRarity, type ArmorSlot, type ArmorVariant } from "./armor";

/**
 * Piloto 22b: la variante estándar («Mediana») ya tiene modelo de Blender
 * (`.delegaciones/blender/armaduras/armadura_mediana.py`). Cada GLB se centra, se gira a +Z (frente del juego) y se
 * escala a la altura de la pieza por código; el material «visor» se tiñe con el color de la rareza. Mientras carga (o
 * sin red, en los tests) se usa la pieza por código.
 */
const GLB_HEIGHT: Record<ArmorSlot, number> = { head: 0.3, torso: 0.46, legs: 0.48 };
const glbs: Partial<Record<`${ArmorVariant}:${ArmorSlot}`, THREE.Object3D>> = {};
let loading: Promise<void> | null = null;
export function loadArmorModels(): Promise<void> {
  const files: [ArmorVariant, ArmorSlot, string][] = [["standard", "head", "casco"], ["standard", "torso", "torso"], ["standard", "legs", "piernas"]];
  loading ??= Promise.all(files.map(([v, s, f]) => new GLTFLoader().loadAsync(`./armaduras/arm_mediana_${f}.glb`).then((gltf) => {
    const root = gltf.scene; root.rotation.y = -Math.PI / 2; root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = GLB_HEIGHT[s] / size.y, wrap = new THREE.Group(); root.position.sub(c); wrap.add(root); wrap.scale.setScalar(k);
    glbs[`${v}:${s}`] = wrap;
    thumbs.clear();                                   // las fotos hechas con la pieza por código se rehacen
  }).catch(() => { /* sin modelo: pieza por código */ }))).then(() => undefined);
  return loading;
}
const tinted = new Map<string, THREE.Material>();
function glbObject(src: THREE.Object3D, rarity: ArmorRarity): THREE.Group {
  const col = ARMOR_RARITY[rarity].color, o = src.clone(true), g = new THREE.Group(); g.add(o);
  o.traverse((n) => {
    const m = n as THREE.Mesh; if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial; if (Array.isArray(mat) || mat.name !== "visor") return;
    let t = tinted.get(rarity); if (!t) { const c = mat.clone(); c.emissive = new THREE.Color(col); c.color = new THREE.Color(col).multiplyScalar(0.3); tinted.set(rarity, t = c); }
    m.material = t;
  });
  return g;
}

const plate = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.55 });
const glow = (c: string) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: new THREE.Color(c), emissiveIntensity: 1.6 });

export function armorObject(slot: ArmorSlot, variant: ArmorVariant, rarity: ArmorRarity): THREE.Group {
  const glb = glbs[`${variant}:${slot}`]; if (glb) return glbObject(glb, rarity);
  const g = new THREE.Group(), col = ARMOR_RARITY[rarity].color, k = variant === "light" ? 0.88 : variant === "heavy" ? 1.15 : 1;
  const base = plate(variant === "heavy" ? 0x3a414b : variant === "light" ? 0x5a6470 : 0x48505a), dark = plate(0x23272d), lit = glow(col);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  if (slot === "head") {
    add(new THREE.SphereGeometry(0.16 * k, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), base, 0, 0, 0).scale.set(1, 1, 1.1);
    add(new THREE.CylinderGeometry(0.168 * k, 0.168 * k, 0.06, 20, 1, true, -0.85, 1.7), lit, 0, -0.01, 0).scale.set(1.04, 1, 1.1);
    add(new THREE.BoxGeometry(0.2 * k, 0.07, 0.09), dark, 0, -0.08, 0.1);
    if (variant === "heavy") add(new THREE.BoxGeometry(0.06, 0.08, 0.26), base, 0, 0.15, 0);
    if (variant === "light") add(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), dark, 0.11, 0.12, -0.06);
  } else if (slot === "torso") {
    add(new THREE.BoxGeometry(0.46 * k, 0.4, 0.26 * k), base, 0, 0, 0);
    add(new THREE.BoxGeometry(0.44 * k, 0.32, 0.06), dark, 0, 0, 0.15 * k);
    for (const x of [-1, 1]) add(new THREE.BoxGeometry(0.2 * k, 0.09, 0.26), base, x * 0.31 * k, 0.2, 0).rotation.z = -x * 0.25;
    for (const x of [-0.12, 0, 0.12]) add(new THREE.BoxGeometry(0.1, 0.11, 0.07), plate(0x2c3128), x * k, -0.16, 0.17 * k);
    add(new THREE.BoxGeometry(0.3 * k, 0.03, 0.02), lit, 0, 0.12, 0.185 * k);
  } else {
    for (const x of [-1, 1]) {
      add(new THREE.BoxGeometry(0.15 * k, 0.42, 0.16 * k), base, x * 0.11, 0, 0);
      add(new THREE.BoxGeometry(0.14 * k, 0.12, 0.08), dark, x * 0.11, -0.12, 0.1);
      add(new THREE.BoxGeometry(0.02, 0.3, 0.02), lit, x * 0.11 + x * 0.06 * k, 0.02, 0.08);
    }
    add(new THREE.BoxGeometry(0.4 * k, 0.08, 0.22), dark, 0, 0.24, 0);
  }
  return g;
}

/** Foto de una pieza (tienda, inventario, suelo): se dibuja una vez por ranura, variante y rareza y se guarda. */
const thumbs = new Map<string, string>();
let rr: THREE.WebGLRenderer | null = null;
export function armorThumb(slot: ArmorSlot, variant: ArmorVariant, rarity: ArmorRarity): string {
  const key = `${slot}:${variant}:${rarity}`;
  const done = thumbs.get(key); if (done) return done;
  rr ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  rr.setSize(320, 140); rr.setClearColor(0x000000, 0);
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x404040, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(2, 3, 4); sc.add(d);
  const o = armorObject(slot, variant, rarity); o.rotation.set(0.2, -0.6, 0); sc.add(o);
  const cam = new THREE.PerspectiveCamera(24, 320 / 140, 0.1, 10); cam.position.set(0, 0.03, slot === "torso" ? 1.45 : slot === "head" ? 1.0 : 1.5); cam.lookAt(0, 0, 0);
  rr.render(sc, cam); const url = rr.domElement.toDataURL("image/png"); thumbs.set(key, url); return url;
}
/** Pone la foto en sus <img data-armorthumb="ranura:variante:rareza">. */
export function fillArmorThumbs(root: HTMLElement) {
  root.querySelectorAll<HTMLImageElement>("img[data-armorthumb]").forEach((img) => { const [s, v, r] = img.dataset.armorthumb!.split(":") as [ArmorSlot, ArmorVariant, ArmorRarity]; try { img.src = armorThumb(s, v, r); img.classList.add("ready"); } catch { /* sin WebGL */ } });
}

let auraTex: THREE.CanvasTexture | null = null;
/**
 * Brillo de las piezas con efecto (22b): halo de su color detrás de la pieza en el suelo y unas chispas que suben;
 * la legendaria, más grande y con más chispas. Lo anima `animateArmorAura` (sin luces reales).
 */
export function armorAura(color: string, legendary: boolean): THREE.Group {
  if (!auraTex) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(255,255,255,0.9)"); r.addColorStop(0.3, "rgba(255,255,255,0.35)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); auraTex = new THREE.CanvasTexture(c); auraTex.colorSpace = THREE.SRGBColorSpace;
  }
  const grp = new THREE.Group(); grp.name = "aura";
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: auraTex, color, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  halo.scale.setScalar(legendary ? 1.3 : 0.95); grp.add(halo);
  const n = legendary ? 18 : 9, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 0.5, Math.random() * 1.2, (Math.random() - 0.5) * 0.5], i * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: legendary ? 0.05 : 0.04, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  motes.name = "motes"; grp.add(motes);
  return grp;
}
/** Latido del halo y chispas que suben (t = tiempo de juego). */
export function animateArmorAura(aura: THREE.Object3D, t: number, dt: number) {
  const halo = aura.children[0] as THREE.Sprite, motes = aura.getObjectByName("motes") as THREE.Points | undefined;
  halo.material.opacity = 0.5 + 0.25 * Math.sin(t * 3);
  if (motes) { const p = motes.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * 0.5; if (y > 1.2) y = 0; p.setY(i, y); } p.needsUpdate = true; }
}
