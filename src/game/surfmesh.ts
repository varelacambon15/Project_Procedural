// Mallas de surfgear.ts: suelo o techo partido en paños (un solo dibujo por variante) y calcomanías de suciedad.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Decal, DecalKind, Patch } from "./surfgear";

/** Plano de `w`×`d` hecho de paños, en el mismo espacio que un PlaneGeometry(w, d): cada paño gira y desfasa el dibujo. `tile` = metros por repetición si las UV van en metros. */
export function patchGeometry(patches: readonly Patch[], w: number, d: number, up: boolean, tile?: number): THREE.BufferGeometry {
  const list = patches.map((p) => {
    const g = new THREE.PlaneGeometry(p.x1 - p.x0, p.z1 - p.z0), s = up ? -1 : 1; g.translate((p.x0 + p.x1) / 2, (s * (p.z0 + p.z1)) / 2, 0);
    const P = g.attributes.position, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      let a = P.getX(i) + w / 2, b = P.getY(i) + d / 2; for (let t = 0; t < p.turn; t++) [a, b] = [-b, a];
      a += p.du; b += p.dv; if (tile) uv.setXY(i, a / tile, b / tile); else uv.setXY(i, a / w, b / d);
    }
    return g;
  });
  const m = mergeGeometries(list)!; for (const g of list) g.dispose(); return m;
}

let decalMat: THREE.MeshBasicMaterial | null = null;
const CELL: Record<DecalKind, [number, number]> = { stain: [0, 0], crack: [1, 0], puddle: [0, 1], scorch: [1, 1], joint: [0, 2] };
/** Lámina 2×3 con mancha, grieta, charco seco, quemado y junta (transparente). */
function decalSheet(): THREE.MeshBasicMaterial {
  if (decalMat) return decalMat;
  const S = 128, c = document.createElement("canvas"); c.width = S * 2; c.height = S * 3; const g = c.getContext("2d")!;
  let a = 7; const r = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const blob = (ox: number, oy: number, n: number, rad: number, col: string, al: number) => { for (let i = 0; i < n; i++) { const t = r() * 6.283, q = r() ** 0.7 * 40, x = ox + S / 2 + Math.cos(t) * q, y = oy + S / 2 + Math.sin(t) * q, R = rad * (0.4 + r()) * (1 - q / 75); const f = g.createRadialGradient(x, y, 0, x, y, R); f.addColorStop(0, `rgba(${col},${al})`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(x - R, y - R, R * 2, R * 2); } };
  blob(0, 0, 46, 17, "10,9,8", 0.13);
  g.lineCap = "round"; // grieta: tronco quebrado con ramas
  const crack = (x: number, y: number, t: number, len: number, wd: number) => { for (let i = 0; i < len; i++) { const j = t + (r() - 0.5) * 1.5, nx = x + Math.cos(j) * 4, ny = y + Math.sin(j) * 4; if (nx < S + 6 || nx > S * 2 - 6 || ny < 6 || ny > S - 6) return; g.strokeStyle = `rgba(6,6,7,${0.75 - i * 0.02})`; g.lineWidth = wd * (1 - (i / len) * 0.7); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; t += (r() - 0.5) * 0.7; if (r() < 0.16 && wd > 0.9) crack(x, y, t + (r() < 0.5 ? 0.9 : -0.9), len * 0.5, wd * 0.6); } };
  crack(S + 14, S * 0.45, 0.1, 27, 2.2); crack(S + S / 2, S * 0.5, 1.9, 13, 1.5); crack(S + S * 0.6, S * 0.45, -1.1, 10, 1.3);
  blob(0, S, 30, 22, "12,16,18", 0.16); blob(0, S, 10, 9, "150,165,170", 0.05); // charco seco con cerco
  blob(S, S, 60, 14, "4,3,3", 0.2); blob(S, S, 16, 26, "40,24,14", 0.08);
  for (let y = 2; y < S - 2; y++) { const k = Math.abs(y - S / 2) / (S / 2), al = k < 0.13 ? 0.82 : k < 0.18 ? 0.5 : 0.2 * (1 - k) ** 2; g.fillStyle = `rgba(8,8,9,${al.toFixed(3)})`; g.fillRect(0, S * 2 + y, S * 2, 1); if (k > 0.15 && k < 0.21 && y > S / 2) { g.fillStyle = "rgba(210,215,220,0.22)"; g.fillRect(0, S * 2 + y, S * 2, 1); } } // (junta: ranura oscura, canto iluminado y suciedad)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  decalMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); decalMat.userData.shared = true; return decalMat;
}
/** Todas las calcomanías de una sala en una malla (origen en el centro de la sala; `H` = altura del techo). */
export function decalMesh(decals: readonly Decal[], H: number): THREE.Mesh | null {
  if (!decals.length) return null;
  const list = decals.map((q, i) => {
    const g = new THREE.PlaneGeometry(q.w, q.d), [cx, cy] = CELL[q.kind], uv = g.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, q.kind === "joint" ? 0.05 + uv.getX(k) * 0.9 : (cx + uv.getX(k)) / 2, 1 - (cy + 1 - uv.getY(k)) / 3);
    g.rotateZ(q.rot).rotateX(q.up ? Math.PI / 2 : -Math.PI / 2).translate(q.x, q.up ? H - 0.012 - i * 0.0004 : 0.013 + i * 0.0004, q.z); return g;
  });
  const m = new THREE.Mesh(mergeGeometries(list)!, decalSheet()); for (const g of list) g.dispose();
  m.userData.noBlock = m.userData.noMerge = true; m.renderOrder = 1; return m;
}

const lifted = new Map<THREE.Material, THREE.MeshStandardMaterial>();
/** Copia algo más clara de un material (emisivo leve de su propio color): lo que cuelga del techo no recibe luz desde abajo y salía negro. */
export function liftMat(m: THREE.MeshStandardMaterial, k = 0.22): THREE.MeshStandardMaterial {
  let c = lifted.get(m); if (c) return c;
  c = new THREE.MeshStandardMaterial({ color: m.color, metalness: Math.min(0.3, m.metalness), roughness: Math.max(0.6, m.roughness), vertexColors: m.vertexColors, map: m.map, normalMap: m.normalMap, emissive: m.color, emissiveMap: m.map, emissiveIntensity: k });
  c.userData.shared = c.userData.dressed = true; lifted.set(m, c); return c;
}
