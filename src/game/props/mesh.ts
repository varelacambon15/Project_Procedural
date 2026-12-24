// Pintor del atrezo de escenario: convierte las piezas del catálogo en mallas (una por material, ver shapes.ts) con textura
// de metal, madera, goma u hormigón, cantos gastados y suciedad cerca del suelo. Sin luces nuevas: el acento es
// emisivo, como en el resto de la incursión. El resultado es decoración: no lleva colisión ni para balas.
import * as THREE from "three";
import { share } from "../dispose";
import { PROP_DEFS, PROP_KINDS, PROP_VARIANTS, type PropKind, type PropPart, type PropRole } from "./catalog";
import type { PropInstance } from "./place";
import { paintedTex } from "../paintedtex";
import { surfaceMat, type SurfKind } from "../surfmaps";
import { partsByRole, propShape } from "./shapes";
import { settings } from "../settings";

propShape.low = settings.quality === "low";
const boxGeo = share(new THREE.BoxGeometry(1, 1, 1));
const mats = new Map<string, THREE.MeshStandardMaterial>();

/** Acabado de cada papel: color, metal, rugosidad, textura (surfmaps.ts / PBR) y metros por repetición. */
const FINISH: Partial<Record<PropRole, readonly [color: number, color2: number, metal: number, rough: number, kind: SurfKind, tile: number]>> = {
  metal: [0x8d959d, 0x868c92, 0.35, 0.5, "steel", 1.1], dark: [0x32383f, 0x32383f, 0.3, 0.6, "steel", 1.1], pipe: [0x707a84, 0x6f6a62, 0.55, 0.45, "steel", 0.6],
  steel: [0xa9afb5, 0xa9afb5, 0.7, 0.38, "steel", 0.5], warm: [0x9a7a54, 0x7d6b4e, 0, 0.88, "concrete", 0.6], paper: [0xd4cfc0, 0xc4beac, 0, 0.95, "concrete", 0.5],
  rust: [0x7a4a30, 0x64422f, 0.25, 0.8, "painted", 0.8], wood: [0xa98254, 0x8d7355, 0, 0.82, "wood", 0.8], rubber: [0x1d1f22, 0x1d1f22, 0, 0.85, "rubber", 0.4],
  concrete: [0x9a968e, 0x87837b, 0, 0.92, "concrete", 0.7], cloth: [0x8a7c5e, 0x77705a, 0, 0.96, "rubber", 0.3], red: [0xa8332a, 0x8c3028, 0.2, 0.5, "steel", 1.1],
  yellow: [0xd2a02c, 0xb48a30, 0.2, 0.55, "steel", 1.1], blue: [0x4d6b83, 0x55707c, 0.25, 0.55, "steel", 1.1], olive: [0x5f6645, 0x575c42, 0.05, 0.8, "steel", 1.1], white: [0xd9dbd8, 0xc9cac4, 0.05, 0.6, "steel", 1.1],
};
const tileOf = (r: PropRole) => FINISH[r]?.[5] ?? (r === "screen" ? 0.5 : 1);
/** Imagen de pantalla: ventanas, gráfico y texto ilegible (va en el emisivo; el color lo pone el tema). */
let screenMap: THREE.Texture | null = null;
const screenTex = () => (screenMap ??= paintedTex((g) => {
  g.fillStyle = "#1c2226"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#5a666e"; g.fillRect(0, 0, 64, 5); g.fillRect(2, 9, 26, 22); g.fillStyle = "#11161a"; g.fillRect(3, 12, 24, 18);
  g.fillStyle = "#ffffff"; for (let i = 0; i < 22; i++) g.fillRect(4 + i, 27 - Math.round(6 + 5 * Math.sin(i * 0.7) + (i * 7) % 4), 1, 2);
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 ? "#8b979e" : "#ffffff"; g.fillRect(32, 10 + i * 5, 10 + ((i * 11) % 19), 2); }
  for (let i = 0; i < 6; i++) { g.fillStyle = "#aab4ba"; g.fillRect(3 + i * 4, 58 - ((i * 5) % 17) - 4, 3, ((i * 5) % 17) + 4); }
}, 64, 64, { repeat: [1, 1] }));

function mat(role: PropRole, variant: number, accent: number): THREE.MeshStandardMaterial {
  const key = FINISH[role] ? `${role}:${variant}` : `${role}:${variant}:${accent}`; // (los acabados no dependen del tema: se comparten)
  const hit = mats.get(key); if (hit) return hit;
  const m = newRoleMat(role, variant, accent);
  m.userData.shared = true; // (los ajustes de brillo por tema de raid.ts no lo tocan)
  mats.set(key, share(m));
  return m;
}
/** Material de un papel recién hecho, sin caché: para quien le añade su propia luz (niveles a mano, lugar/materiales.ts). */
export function newRoleMat(role: PropRole, variant: number, accent: number): THREE.MeshStandardMaterial {
  const f = FINISH[role];
  const warm = new THREE.Color(accent).lerp(new THREE.Color(0xd9a24a), 0.55).getHex();
  const emi = (color: number, k = 1.1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
  let m: THREE.MeshStandardMaterial;
  if (f) { m = surfaceMat(new THREE.MeshStandardMaterial({ color: f[variant ? 1 : 0], metalness: f[2], roughness: f[3], vertexColors: true }), f[4], f[5]); }
  else switch (role) {
    case "glass": m = new THREE.MeshStandardMaterial({ color: 0x9fdfe8, metalness: 0.1, roughness: 0.12, transparent: true, opacity: 0.28, depthWrite: false }); break;
    case "accent": m = emi(variant ? warm : accent, 0.85); break;
    case "screen": { const c = new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.15).getHex(); m = new THREE.MeshStandardMaterial({ color: 0x0c1013, emissive: c, emissiveIntensity: 0.8, emissiveMap: screenTex(), roughness: 0.25 }); break; }
    case "glow": m = emi(new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.6).getHex(), 0.8); break;
    case "tint": m = emi(variant ? warm : accent, variant ? 0.9 : 0.5); break;
    default: m = new THREE.MeshStandardMaterial({ color: role === "wilt" ? 0x8a7442 : 0x4a7d3c, roughness: 0.8, vertexColors: true, side: THREE.DoubleSide }); break; // hojas
  }
  return m;
}

const geoCache = new Map<string, Map<PropRole, THREE.BufferGeometry>>();
/** Geometría de una pieza del catálogo, fundida por material (se calcula una vez y se comparte). */
export function propGeometry(id: PropKind, variant: number): Map<PropRole, THREE.BufferGeometry> {
  const key = `${id}:${variant}`; let g = geoCache.get(key);
  if (!g) { const def = PROP_DEFS[id]; g = partsByRole(variant === 1 && def.alt ? def.alt : def.parts, tileOf); geoCache.set(key, g); }
  return g;
}

/** Grupo con todas las mallas de una lista de piezas colocadas. `accent` = color del tema/modo. */
export function propGroup(instances: PropInstance[], accent = 0x66d8ff, castShadow = false): THREE.Group {
  const g = new THREE.Group();
  g.name = "atrezo";
  for (const p of instances) {
    if (!PROP_DEFS[p.id]) continue;
    const one = new THREE.Group();
    one.position.set(p.x, 0, p.z); one.rotation.y = p.rot;
    for (const [role, geo] of propGeometry(p.id, p.variant)) {
      const m = new THREE.Mesh(geo, mat(role, p.variant, accent));
      m.castShadow = castShadow; m.receiveShadow = false; m.userData.noBlock = true;
      one.add(m);
    }
    g.add(one);
  }
  return g;
}

/** Herrajes de una cobertura (covergear.ts) como mallas por material, con el origen en el centro de su base. */
export function coverMeshes(parts: PropPart[], accent: number): THREE.Mesh[] {
  return [...partsByRole(parts, tileOf)].map(([role, geo]) => { const m = new THREE.Mesh(geo, mat(role, 0, accent)); m.name = role; m.receiveShadow = true; m.userData.noBlock = true; return m; });
}

/** Material de un papel sin tinte de tema (metal, goma, madera…) y sus metros por repetición: lo usan las luminarias. */
export const roleMat = (role: PropRole): THREE.MeshStandardMaterial => mat(role, 0, 0);
export const roleTile = tileOf;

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
