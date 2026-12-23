// Pintor del atrezo de escenario: convierte las piezas del catálogo en mallas con volumen (biseles, patas, tiradores,
// tubos) reutilizando materiales y una geometría unitaria por forma (caja/cilindro). Sin luces nuevas: el acento es
// emisivo, como en el resto de la incursión. El resultado es decoración: no lleva colisión ni para balas.
import * as THREE from "three";
import { share } from "../dispose";
import { PROP_DEFS, PROP_KINDS, PROP_VARIANTS, type PropKind, type PropRole } from "./catalog";
import type { PropInstance } from "./place";

const boxGeo = share(new THREE.BoxGeometry(1, 1, 1));
const cylGeo = share(new THREE.CylinderGeometry(0.5, 0.5, 1, 14));
const torusGeo = share(new THREE.TorusGeometry(1, 0.16, 6, 20));
const mats = new Map<string, THREE.MeshStandardMaterial>();

function mat(role: PropRole, variant: number, accent: number): THREE.MeshStandardMaterial {
  const key = `${role}:${variant}:${accent}`;
  const hit = mats.get(key); if (hit) return hit;
  const warm = new THREE.Color(accent).lerp(new THREE.Color(0xd9a24a), 0.55).getHex();
  const std = (color: number, metalness = 0.35, roughness = 0.65) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const emi = (color: number, k = 1.1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
  let m: THREE.MeshStandardMaterial;
  switch (role) {
    case "metal": m = std(0x7f8892, 0.55, 0.45); break;
    case "dark": m = std(0x22272e, 0.45, 0.55); break;
    case "pipe": m = std(0x5b6570, 0.65, 0.4); break;
    case "glass": m = new THREE.MeshStandardMaterial({ color: 0x9fdfe8, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.45 }); break;
    case "accent": m = emi(variant ? warm : accent, 0.85); break;
    case "screen": m = emi(new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.15).getHex(), 0.35); break;
    case "glow": m = emi(new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.6).getHex(), 0.8); break;
    case "green": m = std(0x3f7a3a, 0.05, 0.85); break;
    case "warm": m = std(variant ? 0x515a44 : 0x6a5a40, 0.2, 0.8); break;
    case "tint": m = emi(variant ? warm : accent, variant ? 0.9 : 0.5); break;
    case "paper": m = std(0xc9c4b4, 0.02, 0.95); break;
    case "rust": m = std(variant ? 0x4a3a30 : 0x6b4a34, 0.35, 0.75); break;
  }
  mats.set(key, share(m));
  return m;
}

/** Grupo con todas las mallas de una lista de piezas colocadas. `accent` = color del tema/modo. */
export function propGroup(instances: PropInstance[], accent = 0x66d8ff, castShadow = false): THREE.Group {
  const g = new THREE.Group();
  g.name = "atrezo";
  for (const p of instances) {
    const def = PROP_DEFS[p.id]; if (!def) continue;
    const parts = p.variant === 1 && def.alt ? def.alt : def.parts;
    const rot = def.id === "poster" || def.id === "screen" || def.id === "neon" ? 0 : 0; // (el giro propio va por instancia)
    const one = new THREE.Group();
    one.position.set(p.x, 0, p.z); one.rotation.y = p.rot + rot;
    for (const part of parts) {
      let m: THREE.Mesh;
      if (part.shape === "box") {
        m = new THREE.Mesh(boxGeo, mat(part.role, p.variant, accent));
        m.scale.set(part.w ?? 1, part.h ?? 1, part.d ?? 1);
      } else if (part.shape === "cyl") {
        m = new THREE.Mesh(cylGeo, mat(part.role, p.variant, accent));
        m.scale.set((part.r ?? 0.2) * 2, part.h ?? 1, (part.r ?? 0.2) * 2);
      } else {
        m = new THREE.Mesh(torusGeo, mat(part.role, p.variant, accent));
        const r = part.r ?? 0.5;
        m.scale.set(r, r, r);
      }
      m.position.set(part.x, part.y, part.z);
      if (part.rot) m.rotation.set(part.rot[0], part.rot[1], part.rot[2]);
      m.castShadow = castShadow; m.receiveShadow = false; m.userData.noBlock = true;
      one.add(m);
    }
    g.add(one);
  }
  return g;
}

/** Hoja de contacto: una parte del catálogo en una rejilla (dos variantes por celda, una detrás de otra),
 *  mirando a +Z. Las piezas de pared (cartel, pantalla, neón) llevan un panel oscuro detrás para que se vean
 *  montadas y no flotando en el aire. */
export function propGallery(accent = 0x66d8ff, kinds: PropKind[] = PROP_KINDS, spacing = 7, rows = 2): THREE.Group {
  const g = new THREE.Group(); g.name = "atrezo_hoja";
  const perRow = Math.ceil(kinds.length / rows);
  const rowGap = 5.2;
  const back = new THREE.MeshStandardMaterial({ color: 0x151a20, metalness: 0.4, roughness: 0.6 });
  kinds.forEach((id: PropKind, i) => {
    const col = i % perRow, row = Math.floor(i / perRow), def = PROP_DEFS[id];
    const x = (col - (perRow - 1) / 2) * spacing;
    for (let v = 0; v < PROP_VARIANTS; v++) {
      const one = propGroup([{ id, variant: v, x: 0, z: 0, rot: 0 }], accent, false);
      one.position.set(x, 0, (row - (rows - 1) / 2) * rowGap + (v - 0.5) * (def.d + 1));
      if (id === "poster" || id === "screen" || id === "neon") {
        const panel = new THREE.Mesh(boxGeo, back);
        panel.scale.set(def.w + 0.3, 2.5, 0.08);
        panel.position.set(x, 1.1, one.position.z - 0.18);
        g.add(panel);
      }
      g.add(one);
    }
  });
  return g;
}
