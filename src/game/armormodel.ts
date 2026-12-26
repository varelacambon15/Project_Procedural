// Modelos de las armaduras (23/12: las nueve piezas salen de Tripo, por `tools/importar-modelo.mjs`, con materiales propios):
// ligera (reconocimiento, coyote), estándar (grafito) y pesada (blindada). La rareza tiñe el visor y los testigos. Las
// piezas por código quedan de respaldo mientras cargan los GLB. También las fotos para tienda e inventario.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ARMOR_RARITY, type ArmorRarity, type ArmorSlot, type ArmorVariant } from "./armor";
import { share, shareGeometry } from "./dispose";
import { bolts, cyl, cyl2, palette, put, rbox, sph, torus } from "./iconkit";
import { renderIcon, flatIcon } from "./iconstudio";

/**
 * Cada pieza tiene dos versiones: la de la foto (8.000 triángulos: se dibuja una sola vez y se guarda) y la del suelo
 * (`_suelo`, 3.000: el tope del equipamiento). Cada GLB se centra, se gira a +Z (frente del juego) y se escala a la altura
 * de la pieza. Mientras carga (o sin red, en los tests) se usa la pieza por código.
 */
const GLB_HEIGHT: Record<ArmorSlot, number> = { head: 0.3, torso: 0.46, legs: 0.48 };
const ARCHIVO: Record<ArmorVariant, string> = { light: "ligera", standard: "mediana", heavy: "pesada" }, PIEZA: Record<ArmorSlot, string> = { head: "casco", torso: "torso", legs: "piernas" };
type Uso = "foto" | "suelo";
const glbs: Partial<Record<`${ArmorVariant}:${ArmorSlot}:${Uso}`, THREE.Object3D>> = {};
let loading: Promise<void> | null = null;
/** Marca geometrías y materiales de un GLB base como de caché: los clones (`glbObject`, `armorHoloObject`) las comparten y no se liberan con ninguno. */
function shareBase(root: THREE.Object3D): void {
  shareGeometry(root);
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) share(x); });
}
export function loadArmorModels(): Promise<void> {
  const una = (v: ArmorVariant, s: ArmorSlot, uso: Uso) => new GLTFLoader().loadAsync(`./armaduras/arm_${ARCHIVO[v]}_${PIEZA[s]}${uso === "suelo" ? "_suelo" : ""}.glb`).then((gltf) => {
    const root = gltf.scene; root.rotation.y = -Math.PI / 2; root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = GLB_HEIGHT[s] / size.y, wrap = new THREE.Group(); root.position.sub(c); wrap.add(root); wrap.scale.setScalar(k);
    shareBase(wrap);                                   // (las geometrías y materiales del GLB base son compartidos: no se disponen por instancia)
    glbs[`${v}:${s}:${uso}`] = wrap;
    if (uso === "foto") thumbs.clear();               // las fotos hechas con la pieza por código se rehacen
  }).catch(() => { /* sin modelo: pieza por código */ });
  const vs: ArmorVariant[] = ["light", "standard", "heavy"], ss: ArmorSlot[] = ["head", "torso", "legs"];
  loading ??= Promise.all(vs.flatMap((v) => ss.flatMap((s) => [una(v, s, "foto"), una(v, s, "suelo")]))).then(() => undefined);
  return loading;
}
const tinted = new Map<string, THREE.Material>();
/** Copia del modelo con el visor (cristal con reflejo del color) y los testigos (encendidos) del color de la rareza. */
function glbObject(src: THREE.Object3D, rarity: ArmorRarity): THREE.Group {
  const col = ARMOR_RARITY[rarity].color, o = src.clone(true), g = new THREE.Group(); g.add(o);
  o.traverse((n) => {
    const m = n as THREE.Mesh; if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial; if (Array.isArray(mat) || (mat.name !== "visor" && mat.name !== "testigo")) return;
    const k = `${mat.name}:${rarity}`; let t = tinted.get(k);
    if (!t) { const c = mat.clone(), v = mat.name === "visor"; c.emissive = new THREE.Color(col); c.emissiveIntensity = v ? 0.12 : 0.9; c.color = new THREE.Color(col).multiplyScalar(v ? 0.08 : 0.3); t = share(c); tinted.set(k, t); }
    m.material = t;
  });
  return g;
}

/** Copia de la pieza buena (la de la foto) para la figura holográfica del inventario; null si aún no ha cargado. */
export const armorHoloObject = (slot: ArmorSlot, variant: ArmorVariant): THREE.Object3D | null => glbs[`${variant}:${slot}:foto`]?.clone(true) ?? null;

const plate = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.55 });
const glow = (c: string) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: new THREE.Color(c), emissiveIntensity: 1.6 });

export function armorObject(slot: ArmorSlot, variant: ArmorVariant, rarity: ArmorRarity): THREE.Group {
  const glb = glbs[`${variant}:${slot}:suelo`]; if (glb) return glbObject(glb, rarity);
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
  g.userData.owned = true; // (geometrías y materiales creados aquí: propios de la instancia; lootdrop los libera al retirar el drop)
  return g;
}

/**
 * Icono de armadura (solo las fotos de la interfaz): casco con visor, coraza con hombreras y portaplacas, o pareja de
 * piernas con rodillera y bota. La variante cambia volumen y piezas; la rareza tiñe visor y franjas.
 */
export function armorIcon(slot: ArmorSlot, variant: ArmorVariant, rarity: ArmorRarity): THREE.Group {
  const glb = glbs[`${variant}:${slot}:foto`]; if (glb) return glbObject(glb, rarity);
  const p = palette(ARMOR_RARITY[rarity].color);
  const g = new THREE.Group();
  const k = variant === "light" ? 0.9 : variant === "heavy" ? 1.16 : 1;
  const heavy = variant === "heavy", light = variant === "light";

  if (slot === "head") {
    // Casco: casquete, ceja frontal, visera ancha, carrilleras y aro de cuello.
    const shell = put(g, new THREE.Mesh(new THREE.SphereGeometry(0.29 * k, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), p.mid), 0, 0, 0);
    shell.scale.set(1.02, 1.04, 1.12);
    const brow = put(g, new THREE.Mesh(rbox(0.42 * k, 0.12, 0.16, 0.03), p.mid), 0, 0.08, 0.16 * k);
    brow.rotation.x = -0.28;
    const visor = put(g, new THREE.Mesh(new THREE.CylinderGeometry(0.3 * k, 0.3 * k, 0.15, 32, 1, true, -1.05, 2.1), p.glow), 0, -0.035, 0);
    visor.scale.set(1.03, 1, 1.13);
    put(g, new THREE.Mesh(rbox(0.31 * k, 0.07, 0.12, 0.02), p.dark), 0, -0.14, 0.16 * k);
    for (const s of [-1, 1]) {
      put(g, new THREE.Mesh(rbox(0.09 * k, 0.2, 0.19 * k, 0.03), p.dark), s * 0.25 * k, -0.07, 0.09, 0, 0, s * 0.12);
      put(g, new THREE.Mesh(cyl(0.075 * k, 0.05, 18), p.dark), s * 0.29 * k, -0.02, 0, 0, 0, Math.PI / 2);
      put(g, new THREE.Mesh(sph(0.026, 10, 8), p.light), s * 0.32 * k, -0.02, 0);
    }
    put(g, new THREE.Mesh(torus(0.2 * k, 0.02, 40), p.light), 0, -0.22, 0, Math.PI / 2);
    if (heavy) {
      // Cresta, ceja doble y carrilleras grandes.
      put(g, new THREE.Mesh(rbox(0.07, 0.15, 0.48 * k, 0.03), p.mid), 0, 0.28 * k, -0.02);
      put(g, new THREE.Mesh(rbox(0.36 * k, 0.07, 0.1, 0.02), p.light), 0, 0.15 * k, 0.2 * k);
      for (const s of [-1, 1]) put(g, new THREE.Mesh(rbox(0.05, 0.18, 0.3 * k, 0.02), p.mid), s * 0.31 * k, -0.06, 0.02);
      put(g, new THREE.Mesh(cyl(0.018, 0.14, 10), p.light), 0.13, 0.3, 0.12, 0.4, 0, 0.3);
    } else if (light) {
      // Antena y módulo lateral.
      put(g, new THREE.Mesh(cyl(0.008, 0.28, 8), p.light), 0.2, 0.24, -0.08, 0.3, 0, 0.15);
      put(g, new THREE.Mesh(sph(0.022, 8, 6), p.glow), 0.27, 0.37, -0.08);
      put(g, new THREE.Mesh(rbox(0.05, 0.09, 0.13, 0.015), p.dark), 0.29, 0.02, -0.06);
      put(g, new THREE.Mesh(rbox(0.2, 0.05, 0.09, 0.015), p.light), 0, 0.22 * k, 0.16);
    } else {
      put(g, new THREE.Mesh(rbox(0.18, 0.06, 0.26, 0.015), p.mid), 0, 0.24 * k, 0);
      put(g, new THREE.Mesh(rbox(0.16, 0.035, 0.1, 0.01), p.glow), 0, 0.1, 0.27 * k);
    }
  } else if (slot === "torso") {
    // Coraza: peto con placas pectorales, portaplacas, hombreras y correas.
    put(g, new THREE.Mesh(rbox(0.54 * k, 0.52, 0.34 * k, 0.06), p.mid), 0, 0, 0);
    for (const s of [-1, 1]) {
      const pec = put(g, new THREE.Mesh(rbox(0.24 * k, 0.24, 0.07, 0.025), p.light), s * 0.13 * k, 0.07, 0.18 * k);
      pec.rotation.y = s * 0.12;
    }
    put(g, new THREE.Mesh(rbox(0.025, 0.36, 0.05, 0.01), p.dark), 0, 0.02, 0.19 * k);
    put(g, new THREE.Mesh(rbox(0.4 * k, 0.16, 0.08, 0.02), p.dark), 0, -0.16, 0.17 * k);
    for (const x of [-0.13, 0, 0.13]) put(g, new THREE.Mesh(rbox(0.09 * k, 0.1, 0.07, 0.015), p.mid), x * k, -0.13, 0.22 * k);
    put(g, new THREE.Mesh(rbox(0.32 * k, 0.03, 0.025, 0.01), p.glow), 0, 0.16, 0.22 * k);
    for (const s of [-1, 1]) {
      const pa = put(g, new THREE.Mesh(rbox(0.24 * k, 0.14, 0.3 * k, 0.05), p.mid), s * 0.33 * k, 0.2, 0);
      pa.rotation.z = -s * 0.28;
      put(g, new THREE.Mesh(rbox(0.16 * k, 0.04, 0.22 * k, 0.02), p.light), s * 0.33 * k, 0.28, 0);
      put(g, new THREE.Mesh(rbox(0.05, 0.36, 0.04, 0.012), p.dark), s * 0.22 * k, 0.02, 0.19 * k);
    }
    put(g, new THREE.Mesh(cyl2(0.14 * k, 0.16 * k, 0.1, 24), p.dark), 0, 0.28, 0);
    if (heavy) {
      for (const y of [-0.03, -0.17]) put(g, new THREE.Mesh(rbox(0.48 * k, 0.09, 0.05, 0.02), p.light), 0, y, 0.22 * k);
      put(g, new THREE.Mesh(rbox(0.36 * k, 0.3, 0.16, 0.04), p.dark), 0, 0.0, -0.26 * k);
      put(g, new THREE.Mesh(rbox(0.1 * k, 0.42, 0.22 * k, 0.04), p.mid), -0.35 * k, 0.02, 0);
      put(g, new THREE.Mesh(rbox(0.1 * k, 0.42, 0.22 * k, 0.04), p.mid), 0.35 * k, 0.02, 0);
    } else if (light) {
      put(g, new THREE.Mesh(rbox(0.5 * k, 0.05, 0.03, 0.01), p.light), 0, 0.05, 0.23 * k);
      for (const x of [-0.1, 0.1]) put(g, new THREE.Mesh(rbox(0.05, 0.44, 0.03, 0.01), p.dark), x, 0.02, 0.225 * k);
      put(g, new THREE.Mesh(rbox(0.12, 0.16, 0.08, 0.02), p.glow), 0.18, -0.1, 0.24 * k);
      put(g, new THREE.Mesh(cyl2(0.05, 0.08, 0.1, 14), p.mid), 0.2, 0.18, 0.16);
    } else {
      put(g, new THREE.Mesh(rbox(0.46 * k, 0.06, 0.04, 0.015), p.light), 0, -0.17, 0.225 * k);
      put(g, new THREE.Mesh(rbox(0.1, 0.1, 0.06, 0.015), p.glow), -0.18, -0.02, 0.24 * k);
    }
    bolts(g, [[-0.2 * k, 0.17, 0.23 * k], [0.2 * k, 0.17, 0.23 * k], [-0.22 * k, -0.18, 0.23 * k], [0.22 * k, -0.18, 0.23 * k]], 0.013);
  } else {
    // Piernas en pareja: muslo, rodillera, espinillera y bota con puntera. Cada pierna se abre un poco.
    for (const s of [-1, 1]) {
      const leg = new THREE.Group();
      put(g, leg, s * 0.18 * k, 0, 0);
      leg.rotation.z = s * 0.07;
      put(leg, new THREE.Mesh(rbox(0.21 * k, 0.3, 0.23 * k, 0.05), p.mid), 0, 0.21, 0);
      put(leg, new THREE.Mesh(rbox(0.17 * k, 0.19, 0.045, 0.015), p.light), 0, 0.24, 0.11 * k);
      put(leg, new THREE.Mesh(rbox(0.21 * k, 0.09, 0.24 * k, 0.03), p.dark), 0, 0.37, 0);
      put(leg, new THREE.Mesh(rbox(0.23 * k, 0.15, 0.22 * k, 0.04), p.dark), 0, 0.03, 0.02);
      put(leg, new THREE.Mesh(rbox(0.16 * k, 0.03, 0.03, 0.01), p.glow), 0, 0.05, 0.13 * k);
      put(leg, new THREE.Mesh(rbox(0.18 * k, 0.28, 0.19 * k, 0.04), p.mid), 0, -0.17, -0.01);
      put(leg, new THREE.Mesh(rbox(0.05, 0.2, 0.032, 0.01), p.light), 0, -0.17, 0.1 * k);
      put(leg, new THREE.Mesh(rbox(0.2 * k, 0.04, 0.2 * k, 0.01), p.mid), 0, -0.29, 0);
      const boot = put(leg, new THREE.Mesh(rbox(0.21 * k, 0.14, 0.38 * k, 0.045), p.dark), 0, -0.37, 0.1);
      boot.rotation.x = -0.06;
      put(leg, new THREE.Mesh(rbox(0.22 * k, 0.045, 0.39 * k, 0.015), p.light), 0, -0.44, 0.1);
      if (heavy) {
        put(leg, new THREE.Mesh(rbox(0.24 * k, 0.14, 0.18 * k, 0.03), p.light), 0, 0.34, 0.07);
        put(leg, new THREE.Mesh(rbox(0.21 * k, 0.07, 0.04, 0.02), p.glow), 0, -0.06, 0.03);
        put(leg, new THREE.Mesh(rbox(0.23 * k, 0.2, 0.26 * k, 0.03), p.dark), 0, 0.19, -0.11);
        put(leg, new THREE.Mesh(cyl(0.06 * k, 0.05, 16), p.light), s * 0.11 * k, 0.03, 0.02, 0, 0, Math.PI / 2);
      } else if (light) {
        put(leg, new THREE.Mesh(rbox(0.17 * k, 0.04, 0.19 * k, 0.012), p.glow), 0, 0.1, 0);
        put(leg, new THREE.Mesh(rbox(0.16 * k, 0.04, 0.14 * k, 0.012), p.mid), 0, -0.27, 0.06);
      } else {
        put(leg, new THREE.Mesh(rbox(0.19 * k, 0.045, 0.2 * k, 0.015), p.glow), 0, -0.08, 0.02);
      }
    }
    put(g, new THREE.Mesh(rbox(0.52 * k, 0.09, 0.24 * k, 0.03), p.dark), 0, 0.41, -0.02);
    put(g, new THREE.Mesh(rbox(0.16 * k, 0.07, 0.26 * k, 0.02), p.light), 0, 0.41, -0.02);
    bolts(g, [[-0.18 * k, 0.44, 0.06], [0.18 * k, 0.44, 0.06]], 0.012);
  }
  return g;
}

/** Foto de una pieza (tienda, inventario, suelo): se dibuja una vez por ranura, variante y rareza y se guarda. */
const thumbs = new Map<string, string>();
/** Vista frontal (estilo Half-Life): la armadura se mira de frente, no girada a 3/4 como las armas. */
export const ARMOR_THUMB_VIEW = { yaw: 0, pitch: 0.04 } as const;
export function armorThumb(slot: ArmorSlot, variant: ArmorVariant, rarity: ArmorRarity, flat = false): string {
  const key = `${slot}:${variant}:${rarity}:${flat}`;
  const done = thumbs.get(key); if (done) return done;
  const url = flat ? flatIcon(armorIcon(slot, variant, rarity), ARMOR_RARITY[rarity].color, ARMOR_THUMB_VIEW) : renderIcon(armorIcon(slot, variant, rarity), { ...ARMOR_THUMB_VIEW, fill: slot === "legs" ? 1.2 : 1.25 });
  thumbs.set(key, url); return url;
}
/** Pone la foto en sus <img data-armorthumb="ranura:variante:rareza">. */
export function fillArmorThumbs(root: HTMLElement) {
  root.querySelectorAll<HTMLImageElement>("img[data-armorthumb]").forEach((img) => { const [s, v, r] = img.dataset.armorthumb!.split(":") as [ArmorSlot, ArmorVariant, ArmorRarity]; try { img.src = armorThumb(s, v, r, !img.closest(".nadebig")); img.classList.add("ready"); } catch { /* sin WebGL */ } });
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
  // (con el punto difuminado: sin textura cada chispa era un cuadradito)
  const motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: auraTex, color, size: legendary ? 0.08 : 0.065, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  motes.name = "motes"; grp.add(motes);
  return grp;
}
/** Latido del halo y chispas que suben (t = tiempo de juego). */
export function animateArmorAura(aura: THREE.Object3D, t: number, dt: number) {
  const halo = aura.children[0] as THREE.Sprite, motes = aura.getObjectByName("motes") as THREE.Points | undefined;
  halo.material.opacity = 0.5 + 0.25 * Math.sin(t * 3);
  if (motes) { const p = motes.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * 0.5; if (y > 1.2) y = 0; p.setY(i, y); } p.needsUpdate = true; }
}
