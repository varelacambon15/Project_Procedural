// Cañones sustitutos (ranura de boca): el ensamblador mide el tramo de cañón que el arma lleva a la vista, lo corta y monta aquí uno
// nuevo del mismo eje. Así el pesado es de verdad más grueso y el ligero más fino, en vez de un tubo pegado en la punta.
import * as THREE from "three";
import { turned, type Axis } from "./detail";

/** Forma de cada cañón: `mas` = lo que asoma por delante de la boca original (m), `g` = grosor respecto al original, `queda` = parte del tramo a la vista que conserva el corto. */
export interface CanonDef { forma: "corto" | "largo" | "pesado" | "ligero" | "match" | "frio" | "mudo" | "lumbreras" | "p-largo" | "p-pesado" | "p-ligero"; len: number; thick: number; /** Recorte de respaldo si el cañón no asoma (m). */ trim?: number }
/** Tramo a la vista: `e` = largo (m) desde la boca hacia atrás, `R` = radio exterior del cañón. */
export interface Tramo { e: number; R: number }
type P2 = [number, number];
const X: Axis = "x", ACERO = "procmetal", HUECO = "Port"; // (procmetal: el acabado lo pinta siempre de metal, no del color del cajón)

/**
 * Mide el cañón a la vista: radio máximo de la malla alrededor del eje en rodajas de 4 mm, desde la boca hacia atrás, y se
 * para donde engorda (guardamanos, bloque de gases, punto de mira). `max` = lo más que se cambia.
 */
export function tramoVisto(objs: THREE.Object3D[], boca: THREE.Vector3, r: number, max = 0.24): Tramo {
  const P = 0.004, N = Math.ceil(max / P) + 2, rad = new Float32Array(N), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), V = [a, b, c];
  for (const o of objs) { o.updateMatrixWorld(true); o.traverse((x) => {
    const m = x as THREE.Mesh; if (!m.isMesh || !m.visible) return; const p = m.geometry.attributes.position, q = m.geometry.index, n = q ? q.count : p.count;
    for (let i = 0; i + 2 < n; i += 3) {
      for (let k = 0; k < 3; k++) V[k].fromBufferAttribute(p, q ? q.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
      const lo = Math.min(a.x, b.x, c.x), hi = Math.max(a.x, b.x, c.x); if (hi < boca.x - max || lo > boca.x + 0.02) continue;
      const R = Math.max(...V.map((v) => Math.hypot(v.y - boca.y, v.z - boca.z))), i0 = Math.max(0, Math.floor((boca.x - hi) / P)), i1 = Math.min(N - 1, Math.floor((boca.x - lo) / P - 1e-6));
      for (let j = i0; j <= i1; j++) if (R > rad[j]) rad[j] = R;
    }
  }); }
  // Con la bocacha de serie puesta (un tramo corto y más gordo en la punta), se cambia entera junto con el cañón que lleva detrás
  let j0 = 0; { let g = 0, i = 1; while (i < 20 && rad[i] > 0.0095 && rad[i] <= 0.0225) g = Math.max(g, rad[i++]); const m = Math.max(rad[i] || 1, rad[i + 1] || 1); if (g && i > 3 && i < 20 && rad[i] <= 0.0095 && m < g * 0.85) j0 = i; }
  const base = Math.max(rad[j0 + 1], rad[j0 + 2]); if (!base || base > Math.max(0.0135, r * 1.75)) return { e: 0, R: r };
  let j = j0; while (j < N && rad[j] > 0 && rad[j] <= Math.max(base * 1.25, base + 0.0015)) j++;
  const e = Math.min(max, j * P - 0.003); return e < 0.02 ? { e: 0, R: base } : { e, R: base };
}

/** Cañón nuevo: origen en la boca original, hacia +X; con tramo a la vista empieza en −e. `length` = lo que sobresale. */
export function montaCanon(d: CanonDef, r: number, L: number, t: Tramo): { group: THREE.Group; length: number } {
  const g = new THREE.Group(), M: Record<string, THREE.Material> = { [ACERO]: new THREE.MeshStandardMaterial({ name: ACERO, color: 0x1c1d1f, metalness: 0.75, roughness: 0.42 }), [HUECO]: new THREE.MeshBasicMaterial({ name: HUECO, color: 0x050506 }) }, put = (p: P2[], x = 0, mat = ACERO, seg = 24, fl?: [number, number, number, number], y = 0, z = 0) => { const m = turned(p, [x, y, z], mat, seg, X, fl); m.material = M[mat]; g.add(m); };
  const e = t.e, R0 = Math.max(t.R, r, 0.0065), R = d.forma === "mudo" || d.forma === "frio" ? Math.min(R0 * d.thick, Math.max(R0 * 1.15, d.forma === "mudo" ? 0.0175 : 0.0155)) : R0 * d.thick, c = 0.0012, x0 = -e, len = Math.max(d.len, L * d.len * 1.1), anima = Math.max(0.0035, r * 0.5);
  /** Tubo de x0 a x1 con cantos vivos, corona rebajada en la boca y el ánima a la vista. */
  const tubo = (a: number, b: number, q: number, fl?: [number, number, number, number], seg = 28) => put([[a, 0], [a, q - c], [a + c, q], [b - c * 1.5, q], [b, q - c * 1.5], [b, anima + (q - anima) * 0.45], [b - 0.0015, anima], [b - 0.02, anima], [b - 0.02, 0]], 0, ACERO, seg, fl);
  const aro = (x: number, w: number, q: number, seg = 28) => put([[0, 0], [0, q - c * 0.7], [c * 0.7, q], [w - c * 0.7, q], [w, q - c * 0.7], [w, 0]], x, ACERO, seg);
  /** Ranuras o agujeros oscuros alrededor del eje. */
  const hueco = (x: number, w: number, q: number, n: number, giro: number, ancho: number) => { for (let i = 0; i < n; i++) { const a = giro + (i / n) * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.0016, ancho), M[HUECO]); m.position.set(x, Math.cos(a) * q, Math.sin(a) * q); m.rotation.x = a; g.add(m); } };
  /** Rosca con su tapa moleteada: remate de un cañón preparado para bocacha. */
  const tapa = (b: number, q: number) => { for (let i = 0; i < 4; i++) aro(b - 0.017 + i * 0.0017, 0.0011, q * 0.93, 18); put([[0, 0], [0, q * 1.12], [0.0095, q * 1.12], [0.0105, q * 1.02], [0.0105, anima * 1.4], [0.004, anima], [0.004, 0]], b - 0.0105, ACERO, 32, [16, 0.07, 0.0005, 0.009]); };
  let fin = len;
  switch (d.forma) {
    case "largo": aro(x0 - 0.002, 0.012, R0 * 1.22); put([[0, 0], [0, R0 * 1.12], [(e + len) * 0.3, R0 * 1.06], [(e + len) * 0.34, R], [e + len - 0.018, R * 0.94], [e + len - 0.017, 0]], x0); aro(x0 + (e + len) * 0.34, 0.006, R0 * 1.12); tubo(len - 0.03, len - 0.009, R * 0.86); tapa(len, R * 0.92); break;
    case "pesado": aro(x0 - 0.002, 0.014, R * 1.1); tubo(x0, len, R, [6, 0.16, x0 + (e + len) * 0.22, x0 + (e + len) * 0.74]); aro(x0 + (e + len) * 0.8, 0.009, R * 1.09); aro(len - 0.012, 0.008, R * 1.07); break;
    case "ligero": aro(x0 - 0.002, 0.009, R0 * 1.12); tubo(x0, len, R, [5, 0.24, x0 + 0.014, len - 0.022]); aro(len - 0.01, 0.01, R0 * 0.98); break;
    case "match": aro(x0 - 0.002, 0.016, R0 * 1.3); tubo(x0, len, R, [8, 0.2, x0 + 0.03, len - 0.045], 32); aro(len - 0.036, 0.004, R * 1.05); put([[0, 0], [0, R * 1.02], [0.012, R * 1.02], [0.014, R * 0.9], [0.014, anima * 1.8], [0.006, anima], [0.006, 0]], len - 0.014 + 0.002, ACERO, 32); fin = len + 0.002; break;
    case "frio": { // camisa perforada con el cañón dentro
      tubo(x0, len, R0 * 0.96); const a = x0, b = len - 0.022, w = b - a; put([[a, R0 * 0.7], [a, R - c], [a + c, R], [b - c, R], [b, R - c], [b, R0 * 0.7]], 0, ACERO, 32); aro(a - 0.002, 0.01, R * 1.08); aro(b - 0.004, 0.006, R * 1.05);
      const n = Math.max(2, Math.floor((w - 0.02) / 0.02)); for (let i = 0; i < n; i++) hueco(a + 0.014 + ((w - 0.026) * (i + 0.5)) / n, 0.0125, R - 0.0003, 6, (i % 2) * (Math.PI / 6), R * 0.5); break; }
    case "mudo": aro(x0 - 0.002, 0.012, R * 0.9); tubo(x0 + 0.004, len, R, undefined, 32); for (const k of [0.08, 0.5, 0.93]) aro(x0 + (e + len) * k, 0.0055, R * 1.035, 32); hueco(x0 + (e + len) * 0.29, (e + len) * 0.22, R - 0.0003, 6, 0.3, 0.0022); break;
    case "lumbreras": aro(x0 - 0.002, 0.012, R0 * 1.16); tubo(x0, len, R); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.0016, R * 0.55), M[HUECO]); m.position.set(len - 0.018 - i * 0.0105, Math.cos(0.75) * (R - 0.0002), s * Math.sin(0.75) * (R - 0.0002)); m.rotation.x = s * 0.75; g.add(m); } aro(len - 0.008, 0.007, R * 1.06); break;
    case "corto": { const q = e ? Math.max(0.018, e * 0.28) : 0; fin = e ? q - e : len; aro(x0 - 0.002, 0.009, R0 * 1.16); tubo(x0, fin, R); aro(fin - 0.011, 0.0085, R * 1.1); break; }
    case "p-largo": tubo(-0.004, len - 0.006, r * 1.02); tapa(len, r * 1.05); break;
    case "p-pesado": put([[-0.003, 0], [-0.003, r * d.thick], [len - 0.003, r * d.thick], [len, r * d.thick - 0.003], [len, anima * 1.6], [len - 0.002, anima], [len - 0.012, anima], [len - 0.012, 0]], 0, ACERO, 32, [8, 0.1, 0.004, len - 0.006]); break;
    case "p-ligero": tubo(-0.004, len, r * d.thick); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.0016, r * 0.6), M[HUECO]); m.position.set(0.008 + i * 0.0075, Math.cos(0.6) * r * d.thick, s * Math.sin(0.6) * r * d.thick); m.rotation.x = s * 0.6; g.add(m); } break;
  }
  return { group: g, length: fin };
}
