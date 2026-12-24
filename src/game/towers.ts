// Torres lejanas y cuerpos de edificio de los escenarios al aire libre: fachada con huecos, cornisas, azotea con equipos
// y antena, y base que baja hasta perderse en la bruma (niebla por alturas propia). Una malla por sala.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface TowerLook { wall: string; band: string; glass: string; lit: string[]; litK: number; haze: number; /** Altura (m) donde la bruma empieza y donde lo tapa todo. */ fogTop: number; fogBottom: number; glow: number }
export interface Tower { x: number; z: number; w: number; d: number; top: number; bottom: number; seed: number; roof?: boolean }
const BAY = 3.2, FLOOR = 3.4, COLS = 8, ROWS = 16;
const h1 = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;

/** Material de fachada: 8 vanos × 16 plantas por repetición; las encendidas van en el mapa emisivo. */
export function towerMaterial(k: TowerLook): THREE.MeshStandardMaterial {
  const W = 256, H = 512, cw = W / COLS, ch = H / ROWS;
  const draw = (g: CanvasRenderingContext2D, em: boolean) => {
    g.fillStyle = em ? "#000" : k.wall; g.fillRect(0, 0, W, H);
    for (let r = 0; r < ROWS; r++) {
      if (!em) { g.fillStyle = k.band; g.fillRect(0, r * ch, W, 5); g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(0, r * ch + 5, W, 2); }
      for (let c = 0; c < COLS; c++) {
        const x = c * cw + 5, y = r * ch + 9, w = cw - 10, hh = ch - 14, lit = h1(r * 17.3 + c * 5.1 + 3) < k.litK;
        if (em) { if (lit) { g.fillStyle = k.lit[Math.floor(h1(r * 3.7 + c) * k.lit.length)]; g.fillRect(x + 1, y + 1, w - 2, hh - 2); g.fillStyle = "#000"; g.fillRect(x + w / 2 - 1, y, 2, hh); } continue; }
        g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(x - 1, y - 1, w + 2, hh + 2); g.fillStyle = k.glass; g.fillRect(x, y, w, hh);
        g.fillStyle = `rgba(255,255,255,${0.05 + h1(r + c * 9) * 0.16})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.8, y); g.lineTo(x, y + hh * 0.9); g.fill(); // (reflejo del cielo)
        g.fillStyle = k.wall; g.fillRect(x + w / 2 - 1, y, 2, hh);
      }
      if (!em) for (let c = 0; c < COLS; c += 2) { g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(c * cw + 1, r * ch, 2, ch); }
    }
  };
  const make = (em: boolean) => { const c = document.createElement("canvas"); c.width = W; c.height = H; draw(c.getContext("2d")!, em); return new THREE.CanvasTexture(c); };
  const map = make(false), em = make(true);
  for (const t of [map, em]) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  const m = new THREE.MeshStandardMaterial({ map, emissive: 0xffffff, emissiveMap: em, emissiveIntensity: k.glow, roughness: 0.7, metalness: 0.1, vertexColors: true });
  const haze = new THREE.Color(k.haze);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uHz: { value: haze }, uFt: { value: k.fogTop }, uFb: { value: k.fogBottom } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vWY;").replace("#include <project_vertex>", "#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.)).y;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vWY; uniform vec3 uHz; uniform float uFt, uFb;").replace("#include <fog_fragment>", "gl_FragColor.rgb = mix(gl_FragColor.rgb, uHz, smoothstep(uFt, uFb, vWY));\n#include <fog_fragment>");
  };
  m.customProgramCacheKey = () => "torre";
  return m;
}

const tint = (g: THREE.BufferGeometry, k: number) => { const n = g.getAttribute("position").count, c = new Float32Array(n * 3).fill(k); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g; };
/** Caja lisa (sin fachada): todas sus caras toman un punto de pared del mapa. */
const plain = (w: number, h: number, d: number, x: number, y: number, z: number, k: number) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), uv = g.getAttribute("uv") as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.006, 0.985); return tint(g, k); };

export function towerGeometry(list: readonly Tower[]): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const t of list) {
    const H = t.top - t.bottom, k = 0.8 + h1(t.seed) * 0.35, ou = Math.floor(h1(t.seed + 2) * COLS) / COLS, ov = Math.floor(h1(t.seed + 5) * ROWS) / ROWS;
    const body = new THREE.BoxGeometry(t.w, H, t.d).translate(t.x, t.bottom + H / 2, t.z), uv = body.getAttribute("uv") as THREE.BufferAttribute;
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const v = f * 4 + i; if (f === 2 || f === 3) { uv.setXY(v, 0.006, 0.985); continue; } // (cubierta y base, lisas)
      const n = Math.max(1, Math.round((f < 2 ? t.d : t.w) / BAY)); uv.setXY(v, uv.getX(v) * n / COLS + ou, (uv.getY(v) - 1) * H / FLOOR / ROWS + ov);
    }
    parts.push(tint(body, k));
    if (t.roof === false) continue;
    const e = 0.35; // pretil, casetón, equipos y antena
    for (const s of [-1, 1]) { parts.push(plain(t.w + e, 1.1, e, t.x, t.top + 0.45, t.z + s * t.d / 2, k * 1.05), plain(e, 1.1, t.d + e, t.x + s * t.w / 2, t.top + 0.45, t.z, k * 1.05)); }
    const a = h1(t.seed + 9); parts.push(plain(t.w * 0.36, 3.2, t.d * 0.3, t.x + (a - 0.5) * t.w * 0.4, t.top + 1.6, t.z, k * 0.8), plain(t.w * 0.18, 1.5, t.d * 0.18, t.x - (a - 0.5) * t.w * 0.6, t.top + 0.75, t.z + t.d * 0.24, k * 0.65));
    if (a > 0.4) { parts.push(plain(0.28, 9 + a * 6, 0.28, t.x + (a - 0.5) * t.w * 0.4, t.top + 6, t.z, 0.4)); for (const y of [5, 7.5]) parts.push(plain(1.6, 0.14, 0.14, t.x + (a - 0.5) * t.w * 0.4, t.top + y, t.z, 0.4)); }
  }
  const g = mergeGeometries(parts)!; for (const p of parts) p.dispose(); g.computeBoundingSphere(); return g;
}

export const TOWER_LOOKS: Record<"skyline" | "arena", TowerLook> = {
  skyline: { wall: "#2c3642", band: "#3a4653", glass: "#101a24", lit: ["#ffd9a0", "#9fe4ff", "#ff9ad2", "#ffe9c0"], litK: 0.3, haze: 0x23434f, fogTop: 6, fogBottom: -52, glow: 1.05 },
  arena: { wall: "#3b3446", band: "#554a62", glass: "#15121d", lit: ["#ffc27a", "#ffe2b0", "#ff7ac8", "#8fd8ff"], litK: 0.3, haze: 0x3a2044, fogTop: 2, fogBottom: -24, glow: 1.1 },
};
