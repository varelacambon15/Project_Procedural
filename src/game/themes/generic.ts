// Kit genérico: exactamente el aspecto anterior (paneles de pared, suelo hexagonal, techo de placas y tinte de tema).
// Lo usan las etapas que aún no tienen kit propio, así que nada cambia para ellas.
import * as THREE from "three";
import { richFloor } from "../simtex";
import { tagPbr } from "../pbrmaterials";
import type { ThemeKit, ThemePalette } from "./kit";

/** Paneles de pared: placas con juntas, remaches y una banda inferior más oscura (pixelado). */
export function wallPanels(base: string) {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
  g.fillStyle = base; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 260; i++) { const v = Math.random() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.06})`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
  g.fillStyle = "rgba(0,0,0,0.38)"; g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64); g.fillRect(31, 0, 1, 40); g.fillRect(0, 40, 64, 1);
  g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(1, 1, 62, 1); g.fillRect(1, 41, 62, 1);
  g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(0, 41, 64, 23);
  for (const [x, y] of [[4, 4], [27, 4], [35, 4], [59, 4], [4, 36], [59, 36]]) { g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(x, y, 2, 2); g.fillStyle = "rgba(255,255,255,0.15)"; g.fillRect(x, y, 1, 1); }
  for (let x = 6; x < 58; x += 4) { g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x, 50, 2, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function grid(base: string, line: string, rep: [number, number]) {
  const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d")!;
  g.fillStyle = base; g.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 90; i++) { const v = Math.random() > 0.5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.08})`; g.fillRect(Math.floor(Math.random() * 32), Math.floor(Math.random() * 32), 1, 1); }
  g.fillStyle = line; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Tinte del panel de luz (sin luces nuevas: material emisivo). */
export const TINT: Record<string, number> = { datacore: 0xbfe8ff, foundry: 0xffc890, labyrinth: 0xf4f6ff, arena: 0xffb8e0, biolab: 0xc8ffc8, archive: 0xd8e6ff, reactor: 0xffd6a8, skyline: 0xeef4ff, nexus: 0xc8fff0, citadel: 0xffc8c0 };

export function genericKit(pal: ThemePalette, theme: string): ThemeKit {
  const accent = TINT[theme] ?? 0xf4f6ff;
  const accentCss = "#" + new THREE.Color(accent).getHexString();
  const floors = new Map<string, THREE.MeshStandardMaterial>();
  const panelTex = wallPanels(pal.wall), walls = new Map<string, THREE.MeshStandardMaterial>();
  let ceil: THREE.MeshStandardMaterial | null = null;
  return {
    id: "generic",
    heightScale: 1,
    wallModule: 4,
    wallVariants: 1,
    floorVariants: 1,
    tint: accent,
    plain: true,
    floor(_v, w, d) {
      const k = `${w.toFixed(1)}x${d.toFixed(1)}`;
      let m = floors.get(k);
      if (!m) {
        const rf = richFloor(pal.floor, "#20242a", accentCss, [Math.max(1, w / 6.4), Math.max(1, d / 6.4)]);
        m = new THREE.MeshStandardMaterial({ map: rf.map, roughnessMap: rf.rough, roughness: 0.7, metalness: 0.28, emissive: accent, emissiveMap: rf.emissive, emissiveIntensity: 0.3 });
        tagPbr(m, "suelo", [Math.max(1, w / 6.4), Math.max(1, d / 6.4)]); // misma repetición que richFloor (M01)
        floors.set(k, m);
      }
      return m;
    },
    wall(_v, len, h) {
      const k = `${Math.round(len)}x${Math.round(h * 2)}`;
      let m = walls.get(k);
      if (!m) {
        const t = panelTex.clone(); t.repeat.set(Math.max(1, Math.round(len / 4)), Math.max(1, h / 3.2)); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0.15 });
        tagPbr(m, "pared", [Math.max(1, Math.round(len / 4)), Math.max(1, h / 3.2)]); // misma repetición que panelTex (M02)
        walls.set(k, m);
      }
      return m;
    },
    // shortcut: repetición fija [4, 4] porque el techo es un material compartido sin tamaño de sala a la vista,
    // si en alguna sala se ve estirado, crear el material por sala con repeat = tamaño / 2 (como world.ts).
    ceiling() { return ceil ??= (() => { const m = new THREE.MeshStandardMaterial({ color: 0x3c4046, roughness: 1 }); tagPbr(m, "techo", [4, 4]); return m; })(); },
  };
}
