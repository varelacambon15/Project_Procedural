// Pintor del atrezo de escenario: convierte las piezas del catálogo en mallas con volumen (biseles, patas, tiradores,
// tubos) reutilizando materiales y una geometría unitaria por forma (caja/cilindro). Sin luces nuevas: el acento es
// emisivo, como en el resto de la incursión. El resultado es decoración: no lleva colisión ni para balas.
import * as THREE from "three";
import { PROP_DEFS, PROP_KINDS, PROP_VARIANTS, type PropKind, type PropRole } from "./catalog";
import type { PropInstance } from "./place";

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const torusGeo = new THREE.TorusGeometry(1, 0.16, 6, 20);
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
  mats.set(key, m);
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
      m.castShadow = castShadow; m.receiveShadow = true; m.userData.noBlock = true;
      one.add(m);
    }
    g.add(one);
  }
  return g;
}

/** Hoja de contacto: todos los objetos del catálogo en dos filas (variantes 0 y 1), mirando a +Z. */
export function propGallery(accent = 0x66d8ff, spacing = 3.4, rows = 6): THREE.Group {
  const g = new THREE.Group(); g.name = "atrezo_hoja";
  const perRow = Math.ceil(PROP_KINDS.length / rows);
  PROP_KINDS.forEach((id: PropKind, i) => {
    const col = i % perRow, row = Math.floor(i / perRow);
    for (let v = 0; v < PROP_VARIANTS; v++) {
      const one = propGroup([{ id, variant: v, x: 0, z: 0, rot: 0 }], accent, false);
      one.position.set((col - perRow / 2) * spacing, 0, (row - rows / 2) * spacing * 1.15 + (v - 0.5) * 1.6);
      g.add(one);
    }
  });
  return g;
}
